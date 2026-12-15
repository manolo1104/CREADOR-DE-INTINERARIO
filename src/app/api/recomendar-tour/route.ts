import { NextRequest, NextResponse } from "next/server";
import { TOURS_DB } from "@/lib/tours";
import { PAQUETES_DB, precioVisible, type Paquete } from "@/lib/paquetes";
import { TOUR_ACTIVITIES } from "@/lib/tourActivities";
import { rateLimit } from "@/lib/rateLimit";
// alias: en este archivo `actividad` ya es el nivel de actividad del formulario
import { actividad as logActividad, nombreCorto } from "@/lib/logger";
import { guardarLead, esEmailValido } from "@/lib/leads";
import { arrancarSecuenciaRecomendador, FUENTE_RECOMENDADOR } from "@/lib/leadSequenceStart";
import { recordarRazon } from "@/lib/razonesRecomendador";

export const runtime = "nodejs";

// id del tour → nombre legible (corto) para el log
const nombreDe = (id: string): string =>
  nombreCorto(TOURS_DB.find((t) => t.id === id)?.nombre) || id;

// id del tour → slug (la secuencia de correos trabaja con slugs)
const slugDe = (id: string): string | null =>
  TOURS_DB.find((t) => t.id === id)?.slug ?? null;

/**
 * Arranca la secuencia con la recomendación que se acaba de calcular.
 *
 * Se llama en las TRES salidas de la ruta —IA, sin llave de IA y respaldo por
 * error—, no solo en la buena. Antes vivía únicamente en la salida de la IA:
 * si Anthropic se caía o se acababa la cuota, la persona veía su recomendación
 * en pantalla y no recibía NADA, ni al instante ni después, porque el lead
 * quedaba sin registrar. Un fallo del proveedor no puede costar el lead.
 *
 * Se espera (`await`) a propósito. Lanzarlo al aire ahorra medio segundo sobre
 * una espera que ya duró varios por la IA, y a cambio nadie se entera si el
 * envío falla. Los errores se quedan dentro: nunca puede tumbar la respuesta.
 */
async function mandarPropuesta(
  email: unknown,
  ctx: {
    origen?: unknown; grupo?: unknown; intereses?: unknown; dias?: unknown;
    primaryId: string; secondaryId: string; paquete: Paquete | null;
    /** La redacción de la IA para el tour principal, si la hubo: el correo la usa de entrada. */
    razonIA: string | null;
  },
) {
  await arrancarSecuenciaRecomendador(email, {
    grupo:          typeof ctx.grupo  === "string" ? ctx.grupo  : null,
    dias:           typeof ctx.dias   === "string" ? ctx.dias   : null,
    origen:         typeof ctx.origen === "string" ? ctx.origen : null,
    intereses:      Array.isArray(ctx.intereses) ? ctx.intereses.map(String) : [],
    tourPrincipal:  slugDe(ctx.primaryId),
    tourSecundario: slugDe(ctx.secondaryId),
    paquete:        ctx.paquete?.slug ?? null,
    razonIA:        ctx.razonIA,
  });
}

/**
 * Selección DETERMINÍSTICA del paquete (la IA solo redacta el porqué): con
 * menos de 3 días no se ofrece —van tours sueltos— y a partir de ahí gana el
 * paquete MÁS LARGO que quepa en sus días, sin pasarse. Nada de slugs a mano:
 * todo sale de `PAQUETES_DB` y de sus `perfiles`.
 *
 * 🔴 El desempate viejo buscaba un paquete «familiar» que ya no existe (se
 * retiró en septiembre), así que TODO el que pedía 4 días —incluidas familias
 * con niños— recibía el de adrenalina (rafting Clase III, RZR, saltos), y el
 * otro de 4 días no se podía recomendar nunca. Ahora, en empate de días, el
 * de adrenalina solo gana si el perfil lo pide (actividad "Intenso" o interés
 * en "Aventura extrema") y NUNCA para una "Familia con niños"; el criterio se
 * lee de los `perfiles` del catálogo, no de una lista pegada aquí.
 */
function paqueteForDias(
  dias: string | undefined,
  grupo?: unknown,
  actividad?: unknown,
  intereses?: unknown,
): Paquete | null {
  if (!dias) return null;
  const n = parseInt(dias, 10);
  if (!Number.isFinite(n) || n < 3) return null;
  // Paquete con `dias` más cercano sin pasarse; 5+ cae al más largo.
  const sorted = [...PAQUETES_DB].sort((a, b) => a.dias - b.dias);
  let mejor = sorted[0];
  for (const p of sorted) if (p.dias <= n) mejor = p;

  const empatados = sorted.filter((p) => p.dias === mejor.dias && p.dias <= n);
  if (empatados.length > 1) {
    const esExtremo = (p: Paquete) => p.perfiles.some((x) => /adrenalina|extrem/i.test(x));
    const extremo  = empatados.find(esExtremo);
    const general  = empatados.find((p) => !esExtremo(p));
    const loQuiere =
      actividad === "Intenso" ||
      (Array.isArray(intereses) && intereses.includes("Aventura extrema"));
    const esFamilia = grupo === "Familia con niños";
    return (loQuiere && !esFamilia ? extremo : general) ?? general ?? mejor;
  }
  return mejor;
}

/** Pulls clean JSON out of a model response that may include ```json fences or prose. */
function extractJson(raw: string): string {
  let s = raw.trim();
  // Drop leading/trailing markdown code fences if present.
  s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const first = s.indexOf("{");
  const last  = s.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    return s.slice(first, last + 1);
  }
  return s;
}

const RAPPELES_SOTANOS_IDS = ["tour-rappel-cepillo", "tour-rappel-huahuas", "tour-rappel-golondrinas"];

function fallbackMatch(intereses: string[], grupo: string, actividad: string, destino: string) {
  const scores: Record<string, number> = {
    "tour-rzr-xilitla":  0,
    "tour-rappel-tamul": 0,
    "tour-rafting-tampaon": 0,
    "tour-tamul":        0,
    "tour-edward-james": 0,
    "tour-meco":         0,
    "tour-minas-micos":  0,
    "tour-puente-dios":  0,
    "tour-buceo-media-luna": 0,
    "tour-eden-jardin":  0,
    "tour-travesia-cafe": 0,
    "tour-gruta-xilo":   0,
    "tour-amanecer-nubes": 0,
    "tour-golondrinas":  0,
    "tour-olla-de-la-luz": 0,
    "tour-huasteca-instagrameable": 0,
    "tour-rappel-cepillo":     0,
    "tour-rappel-huahuas":     0,
    "tour-rappel-golondrinas": 0,
  };
  // 27 nov 2026: los tres rappeles en sótanos se mueven juntos; el de Tamul
  // sigue siendo la puerta de entrada (más barato y más corto).
  const sotanos = (n: number) => { for (const id of RAPPELES_SOTANOS_IDS) scores[id] += n; };

  if (intereses.some((i) => ["Fotografía perfecta", "Cascadas turquesas"].includes(i))) {
    scores["tour-meco"]         += 3;
    scores["tour-minas-micos"]  += 2;
    scores["tour-rappel-tamul"] += 1;
    scores["tour-rafting-tampaon"] += 1;
    scores["tour-buceo-media-luna"] += 1;
    scores["tour-amanecer-nubes"] += 3;   // amanecer sobre el mar de nubes
    scores["tour-olla-de-la-luz"] += 2;   // el haz de luz en la gruta
    scores["tour-golondrinas"]  += 2;     // las aves saliendo del abismo
  }
  // Instagrameable solo entra con "Fotografía perfecta" dicho a propósito, no con
  // "Cascadas turquesas": es el único recorrido cuyo producto SON las fotos,
  // pero cuesta más y no es lo que busca quien solo quiere agua bonita.
  if (intereses.includes("Fotografía perfecta")) {
    scores["tour-huasteca-instagrameable"] += 5;
  }
  if (intereses.includes("Aventura extrema")) {
    scores["tour-rappel-tamul"] += 4;
    scores["tour-rafting-tampaon"] += 4;
    scores["tour-tamul"]        += 3;
    scores["tour-rzr-xilitla"]  += 3;
    scores["tour-puente-dios"]  += 2;
    scores["tour-gruta-xilo"]   += 2;   // caminata nocturna en gruta
    sotanos(3);
  }
  if (intereses.some((i) => ["Arte y cultura"].includes(i))) {
    scores["tour-edward-james"] += 3;
    scores["tour-eden-jardin"]  += 2;   // Las Pozas en privado
    scores["tour-travesia-cafe"] += 2;  // finca cafetalera y tradición
  }
  if (intereses.includes("Relax total")) {
    scores["tour-minas-micos"]  += 2;
    scores["tour-meco"]         += 1;
    scores["tour-buceo-media-luna"] += 2;
    scores["tour-travesia-cafe"] += 2;
    scores["tour-eden-jardin"]  += 1;
    scores["tour-rappel-tamul"] -= 2;
    scores["tour-rafting-tampaon"] -= 2;
    scores["tour-rzr-xilitla"]  -= 1;
    sotanos(-3);
  }
  if (grupo === "Familia con niños") {
    scores["tour-minas-micos"]  += 2;
    scores["tour-rzr-xilitla"]  += 2;
    scores["tour-meco"]         += 1;
    scores["tour-travesia-cafe"] += 1;
    scores["tour-tamul"]        -= 1;
    scores["tour-rappel-tamul"] -= 3;
    sotanos(-4);                           // desde 12 años, hasta 100 kg
    scores["tour-rafting-tampaon"] -= 2;
    scores["tour-buceo-media-luna"] -= 2;  // edad mínima 10 años
    scores["tour-gruta-xilo"]   -= 1;      // caminata nocturna
  }
  if (grupo === "Con amigos") {
    scores["tour-rzr-xilitla"]  += 3;
    scores["tour-rafting-tampaon"] += 3;
    scores["tour-rappel-tamul"] += 2;
    scores["tour-tamul"]        += 2;
    scores["tour-puente-dios"]  += 1;
  }
  if (grupo === "En pareja") {
    scores["tour-huasteca-instagrameable"] += 2;
    scores["tour-edward-james"] += 1;
    scores["tour-meco"]         += 1;
    scores["tour-rappel-tamul"] += 1;
    scores["tour-rzr-xilitla"]  += 1;
    scores["tour-buceo-media-luna"] += 2;
    scores["tour-eden-jardin"]  += 2;      // experiencia privada por grupo
    scores["tour-amanecer-nubes"] += 1;
  }
  if (grupo === "Solo/Sola") {
    scores["tour-rappel-tamul"] += 1;
    scores["tour-buceo-media-luna"] += 2;
  }
  if (actividad === "Intenso") {
    scores["tour-rappel-tamul"] += 3;
    sotanos(2);
    scores["tour-rafting-tampaon"] += 3;
    scores["tour-rzr-xilitla"]  += 2;
    scores["tour-tamul"]        += 2;
    scores["tour-puente-dios"]  += 1;
  }
  if (actividad === "Moderado") {
    scores["tour-rzr-xilitla"]  += 1;
    scores["tour-buceo-media-luna"] += 1;
  }
  if (actividad === "Tranquilo") {
    scores["tour-minas-micos"]  += 2;
    scores["tour-edward-james"] += 1;
    scores["tour-buceo-media-luna"] += 2;
    scores["tour-travesia-cafe"] += 2;
    scores["tour-eden-jardin"]  += 1;
    scores["tour-amanecer-nubes"] += 1;
    scores["tour-rappel-tamul"] -= 2;
    scores["tour-rafting-tampaon"] -= 2;
    scores["tour-rzr-xilitla"]  -= 1;
    sotanos(-3);
  }
  // Bonus for matching destino
  if (destino.includes("RZR") || destino.includes("off-road") || destino.includes("Nanacatli")) scores["tour-rzr-xilitla"] += 4;
  if (destino.includes("Tamul"))                                  { scores["tour-tamul"] += 4; scores["tour-rappel-tamul"] += 3; }
  if (destino.includes("Tampaón") || destino.toLowerCase().includes("rafting")) scores["tour-rafting-tampaon"] += 4;
  // 19 nov 2026: Golondrinas ya tiene recorrido propio; Huahuas sigue dentro de Tamul.
  if (destino.includes("Huahuas"))                                 { scores["tour-tamul"] += 4; scores["tour-rappel-huahuas"] += 3; }
  if (destino.includes("Cepillo"))                                 scores["tour-rappel-cepillo"] += 5;
  if (destino.toLowerCase().includes("rappel") && destino.toLowerCase().includes("sótano")) sotanos(4);
  if (destino.includes("Golondrinas") || destino.toLowerCase().includes("aves")) scores["tour-golondrinas"] += 4;
  if (destino.includes("Golondrinas"))                             scores["tour-rappel-golondrinas"] += 2;
  if (destino.includes("Pozas") || destino.includes("Edward"))     scores["tour-edward-james"]+= 4;
  if (destino.includes("Meco"))                                    scores["tour-meco"]        += 4;
  if (destino.includes("Minas") || destino.includes("Micos"))      scores["tour-minas-micos"] += 4;
  if (destino.includes("Puente") || destino.includes("Tamasopo"))  scores["tour-puente-dios"] += 4;
  if (destino.includes("Media Luna") || destino.toLowerCase().includes("buceo") || destino.includes("Rioverde")) scores["tour-buceo-media-luna"] += 4;
  if (destino.includes("Edén"))                                    scores["tour-eden-jardin"]   += 4;
  if (destino.toLowerCase().includes("café") || destino.toLowerCase().includes("cafe")) scores["tour-travesia-cafe"] += 4;
  if (destino.includes("Xilo") || destino.toLowerCase().includes("gruta")) scores["tour-gruta-xilo"] += 4;
  if (destino.toLowerCase().includes("amanecer") || destino.toLowerCase().includes("nubes")) scores["tour-amanecer-nubes"] += 4;
  if (destino.includes("Olla") || destino.includes("Hoya"))        scores["tour-olla-de-la-luz"] += 4;
  if (/foto|instagram|reel|contenido|creador/i.test(destino))      scores["tour-huasteca-instagrameable"] += 4;

  // Solo lo que está en el catálogo: los retirados (`TOURS_RETIRADOS`) siguen
  // sumando puntos arriba, pero no se recomiendan.
  const vigentes = new Set(TOURS_DB.map((t) => t.id));
  const sorted = Object.entries(scores).filter(([id]) => vigentes.has(id)).sort((a, b) => b[1] - a[1]);
  return { primaryId: sorted[0][0], secondaryId: sorted[1][0] };
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, { key: "recomendar-tour", limit: 15, windowMs: 60_000 });
  if (limited) return limited;

  // 🔴 Antes se desestructuraba `req.json()` sin validar y medio handler vivía
  // fuera de todo `try`: un cuerpo raro (origen sin `.includes`, intereses sin
  // `.join`) era un 500 y en pantalla, una página en blanco. Ahora la entrada
  // se valida y recorta aquí y lo inválido es un 400 limpio.
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }
  const texto = (v: unknown, max: number): string =>
    typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  const origen    = texto(body.origen, 60);
  const grupo     = texto(body.grupo, 30);
  const actividad = texto(body.actividad, 20);
  const destino   = texto(body.destino, 80);
  const dias      = texto(body.dias, 20);
  /** Lo que el viajero escribió con sus palabras (paso nuevo, opcional). */
  const notas     = texto(body.notas, 300);
  const intereses = Array.isArray(body.intereses)
    ? body.intereses.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 40)).slice(0, 6)
    : [];
  const email = body.email;
  if (!origen || !grupo || !actividad || intereses.length === 0) {
    return NextResponse.json({ error: "Faltan datos del formulario" }, { status: 400 });
  }

  // La libreta de Manolo. Antes la escribía el propio formulario llamando a
  // `/api/guardar-email`, y esa llamada era justo la que rompía el envío al
  // instante: creaba la fila del lead con la fuente "Recomendador" y con un
  // tour de relleno, así que cuando esta ruta llegaba con la recomendación de
  // verdad ya no la veía como nueva y se callaba. Ahora el recomendador es el
  // ÚNICO dueño de su lead, y la hoja se escribe aquí.
  //
  // Sin `await`: es la libreta, no el producto. Va antes del trabajo de la IA
  // para que el correo quede anotado aunque lo de abajo se tuerza.
  if (esEmailValido(email)) void guardarLead(email, FUENTE_RECOMENDADOR);

  const paquete = paqueteForDias(dias, grupo, actividad, intereses);
  // Texto de respaldo del paquete (se usa si no hay IA o si la IA no redacta el suyo).
  const paqueteFallback = paquete
    ? {
        slug:   paquete.slug,
        reason: `${paquete.subtitulo}. Con ${dias} te alcanza perfecto para este plan: ${paquete.duracion} con hospedaje en el Hotel Paraíso Encantado de Xilitla, tours guiados y transporte coordinado — tú solo te preocupas por llegar.`,
      }
    : null;

  const toursInfo = TOURS_DB.map(
    (t) =>
      `ID: ${t.id}
  Nombre: ${t.nombre}
  Tipo: ${t.tipo} | Dificultad: ${t.dificultad} | Duración: ${t.duracion_hrs}h | Precio: $${t.precio} MXN ${t.precioUnidad === "vehiculo" ? "POR VEHÍCULO (desde; según ruta y unidad)" : t.tarifaGrupo?.length ? `POR EL GRUPO COMPLETO, no por persona (desde ${t.precio} y hasta ${t.tarifaGrupo[t.tarifaGrupo.length - 1]} MXN según cuántos van, máximo ${t.groupMax})` : "por persona"}
  Destinos: ${t.destinos.join(", ")}
  Incluye: ${t.incluye.join("; ")}
  ${TOUR_ACTIVITIES[t.id] ?? ""}`
  ).join("\n\n---\n\n");

  const destinoLine = destino && destino !== "Sin preferencia — sorpréndeme"
    ? `- Destino que no se puede perder: ${destino}`
    : "- Abierto a cualquier destino";

  // Contextual nudge based on origin
  const origenNudge =
    origen.includes("CDMX") || origen.includes("Ciudad de México")
      ? "Para alguien de CDMX, la Huasteca funciona como el escape perfecto al verde, al agua y al silencio — lo opuesto a la ciudad."
      : origen.includes("Monterrey")
        ? "Para alguien de Monterrey, la Huasteca es el destino natural más cercano con agua cristalina de verdad."
        : origen.includes("Guadalajara")
          ? "Para alguien de Guadalajara, la Huasteca ofrece una naturaleza completamente diferente a lo conocido — selva tropical, ríos turquesa y cañones."
          : `Para alguien que viene desde ${origen}, la Huasteca representa una naturaleza que no existe en ningún otro lugar de México.`;

  const prompt = `Eres el mejor asesor de ventas de experiencias en la Huasteca Potosina. Tu misión es crear una recomendación tan personal y vivid que el viajero sienta que este tour fue diseñado exactamente para él.

PERFIL COMPLETO DEL VIAJERO:
- Origen: ${origen}
- Viaja: ${grupo}
- Días disponibles para el viaje: ${dias || "no especificado"}
- Le emociona: ${intereses.join(", ")}
- Nivel de actividad: ${actividad}
${destinoLine}
${notas ? `
LO QUE EL VIAJERO ESCRIBIÓ CON SUS PALABRAS (pésalo tanto como el destino: si
contradice a los botones —marcó "Intenso" pero escribe que le teme al agua—,
manda lo escrito. Tenlo en cuenta al ELEGIR y al REDACTAR: miedos, condición
física, ocasión especial, movilidad, niños o adultos mayores. Haz que la
"reason" demuestre que lo leíste, sin repetirlo textual ni entre comillas):
«${notas}»
` : ""}
CONTEXTO DE VENTA:
${origenNudge}

TOURS DISPONIBLES (con actividades específicas):
${toursInfo}
${paquete ? `
PAQUETE RECOMENDADO PARA SUS DÍAS (ya seleccionado, NO lo cambies):
- Nombre: ${paquete.nombre} (${paquete.duracion})
- Slug: ${paquete.slug}
- Precio: $${precioVisible(paquete).toLocaleString("es-MX")} MXN ${paquete.precioLabel} (cifra ANUNCIADA; cítala tal cual, con su etiqueta, y no la multipliques ni la dividas)
- Incluye: ${paquete.incluye.slice(0, 6).join("; ")}
- Itinerario: ${paquete.itinerario.map((d, i) => `Día ${i + 1}: ${d.titulo}`).join(" · ")}
- Hospedaje: Hotel Paraíso Encantado, Xilitla` : ""}

REGLAS DE SELECCIÓN (haz esto ANTES de redactar):
- Si el viajero mencionó un DESTINO específico que "no se puede perder" (es decir, distinto de "Abierto a cualquier destino"), el tour PRINCIPAL DEBE ser el que cubra ese destino. Esto manda por encima de todo lo demás. La única excepción es la seguridad: nunca pongas una experiencia de dificultad alta o aventura extrema como principal para una "Familia con niños"; en ese caso elige la alternativa segura más parecida y explícalo.
- Solo cuando NO haya un destino específico, elige el tour cuya combinación de tipo, dificultad, destinos y actividades encaje mejor con el perfil, ponderando con fuerza los INTERESES.
- En ausencia de destino, si le emociona la "Aventura extrema" o su nivel es "Intenso", prioriza la experiencia más adrenalínica que encaje (p. ej. el rappel frente a la Cascada de Tamul o el recorrido en RZR) por encima de los tours contemplativos.
- NUNCA recomiendes una experiencia de dificultad alta o de aventura extrema como opción principal para una "Familia con niños"; para familias prioriza tours seguros y aptos para todos.
- El catálogo mezcla tours de día completo y actividades enfocadas (como el rappel). Sé HONESTO con lo que cada una incluye: si una experiencia NO incluye transporte o alimentos, no la describas como "todo incluido" ni prometas traslados o comidas que no existen. Apóyate en el campo "Incluye".

REGLAS DE REDACCIÓN:
1. La "reason" debe tener 5-7 oraciones. ESTRUCTURA OBLIGATORIA:
   - Oración 1: Conecta su origen + grupo con el tour ("Para [grupo] que viene de [ciudad], este tour es...")
   - Oración 2-3: Describe 2-3 momentos específicos del tour usando los detalles de actividades (sótano, canoa, clavados, agua turquesa, etc.) con lenguaje sensorial — colores, sonidos, sensaciones físicas.
   - Oración 4: Justifica por qué encaja con sus INTERESES específicos (si le gustan las fotos, menciona el ángulo perfecto; si le gusta aventura, el clavado; si relax, las pozas tranquilas).
   - Oración 5: Si mencionó un destino, confirma que el tour lo cubre o explica por qué esta alternativa es igual o mejor.
   - Oración 6-7: Cierre emocional + invitación honesta a reservar ("reservar con anticipación te asegura la fecha que quieres"). Nunca inventes escasez ni digas que se llena.
2. El "highlight" es una frase de máximo 10 palabras que capture POR QUÉ es perfecto PARA ELLOS.
3. Para el tour secundario: 2-3 oraciones explicando qué lo diferencia y por qué también encaja.
4. Tono: cálido, experto, como un amigo local — no un folleto turístico. Nada genérico.${paquete ? `
5. Como el viajero tiene ${dias}, TAMBIÉN redacta "paqueteReason": 3-4 oraciones vendiendo el paquete indicado arriba como EL plan completo para sus días — conecta su perfil (grupo, intereses, origen) con el itinerario día por día y el hospedaje en Xilitla, y menciona que todo va coordinado (tours + hotel + transporte local). Sé honesto con el precio: la cifra de arriba es ${paquete.precioLabel} y así hay que decirla. Los tours primary/secondary deben ser los que más encajen con su perfil DE ENTRE los incluidos en el itinerario del paquete cuando sea posible.` : ""}

Responde ÚNICAMENTE con JSON válido (sin markdown, sin texto antes ni después):
{
  "primary": {
    "tourId": "<id exacto del tour>",
    "reason": "<5-7 oraciones siguiendo la estructura — personal y vívido, sin urgencia inventada>",
    "highlight": "<frase de impacto ≤10 palabras>"
  },
  "secondary": {
    "tourId": "<id del segundo mejor tour>",
    "reason": "<2-3 oraciones diferenciando y conectando con su perfil>"
  }${paquete ? `,
  "paqueteReason": "<3-4 oraciones vendiendo el paquete como plan completo para sus días>"` : ""}
}`;

  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    const { primaryId, secondaryId } = fallbackMatch(intereses, grupo, actividad, destino ?? "");
    const primary   = TOURS_DB.find((t) => t.id === primaryId)!;
    const secondary = TOURS_DB.find((t) => t.id === secondaryId)!;
    await mandarPropuesta(email, { origen, grupo, intereses, dias, primaryId, secondaryId, paquete, razonIA: null });
    return NextResponse.json({
      primary: {
        tourId:    primaryId,
        reason:    primary.descripcionLarga?.split("\n\n")[0] ?? primary.descripcion,
        highlight: primary.tagline,
      },
      secondary: {
        tourId: secondaryId,
        reason: secondary.descripcion,
      },
      paquete: paqueteFallback,
    });
  }

  try {
    // Sin timeout, una IA colgada dejaba al visitante mirando la pantalla de
    // carga para siempre; con 25 s se cae al respaldo y la persona ve algo.
    const corte = AbortSignal.timeout(25_000);
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: corte,
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:      "claude-haiku-4-5-20251001",
        max_tokens: 1200,
        messages:   [
          { role: "user",      content: prompt },
          // Prefill the assistant turn with "{" so the model is forced to
          // continue valid JSON instead of wrapping it in ```json fences.
          { role: "assistant", content: "{" },
        ],
      }),
    });

    if (!res.ok) throw new Error(`Anthropic ${res.status}`);

    const data   = await res.json();
    // Re-add the prefilled "{" and strip any stray markdown fences, then
    // slice from the first "{" to the last "}" before parsing — robust to
    // models that occasionally add prose or code fences around the JSON.
    const raw    = "{" + (data.content?.[0]?.text ?? "");
    const result = JSON.parse(extractJson(raw));

    // La IA a veces alucina IDs (p. ej. "tour-micos" en vez de "tour-minas-micos").
    // Se validan contra TOURS_DB: exacto → corrección difusa → respaldo por puntajes.
    const fb = fallbackMatch(intereses, grupo, actividad, destino ?? "");
    const resolveTourId = (id: unknown, respaldo: string): string => {
      if (typeof id !== "string" || !id) return respaldo;
      if (TOURS_DB.some((t) => t.id === id)) return id;
      const stem = id.replace(/^tour-/, "");
      const fuzzy = TOURS_DB.find((t) => t.id.includes(stem) || stem.includes(t.id.replace(/^tour-/, "")));
      return fuzzy?.id ?? respaldo;
    };
    const primaryId = resolveTourId(result?.primary?.tourId, fb.primaryId);
    let secondaryId = resolveTourId(result?.secondary?.tourId, fb.secondaryId);
    if (secondaryId === primaryId) secondaryId = fb.secondaryId !== primaryId ? fb.secondaryId : fb.primaryId;

    // 🔴 Cuando `resolveTourId` corrige el ID, la redacción de la IA puede
    // estar describiendo OTRO tour (canoa en la ficha del RZR). La regla:
    // el texto de la IA solo se usa si su ID coincidió con el resuelto y
    // vino no vacío; si no, ese campo cae al respaldo del catálogo.
    const lleno = (v: unknown): string | null =>
      typeof v === "string" && v.trim() ? v.trim() : null;
    const primaryTour   = TOURS_DB.find((t) => t.id === primaryId)!;
    const secondaryTour = TOURS_DB.find((t) => t.id === secondaryId)!;
    const iaPrimaria    = result?.primary?.tourId === primaryId;
    const iaSecundaria  = result?.secondary?.tourId === secondaryId;
    const primaryReason =
      (iaPrimaria && lleno(result?.primary?.reason)) ||
      primaryTour.descripcionLarga?.split("\n\n")[0] || primaryTour.descripcion;
    const primaryHighlight =
      (iaPrimaria && lleno(result?.primary?.highlight)) || primaryTour.tagline;
    const secondaryReason =
      (iaSecundaria && lleno(result?.secondary?.reason)) || secondaryTour.descripcion;

    // El slug del paquete lo decide el servidor (determinístico por días);
    // la IA solo aporta la redacción personalizada.
    logActividad(
      "✨  RECOMENDACIÓN LISTA",
      grupo,
      origen ? `desde ${origen}` : undefined,
      dias,
      `quiere: ${intereses.join(", ")}`,
      actividad,
      notas ? "escribió sus detalles" : undefined,
      `→ ${nombreDe(primaryId)}`,
      `(2º ${nombreDe(secondaryId)})`,
      paquete ? `+ ${paquete.nombre}` : undefined,
      // El correo NO va al log en claro; basta saber si lo dejó.
      esEmailValido(email) ? "con correo" : "sin correo",
    );

    // Lo único que `/api/recomendar-tour/enviar` acepta como redacción: lo que
    // la IA escribió aquí (ver `lib/razonesRecomendador.ts`).
    if (iaPrimaria) recordarRazon(lleno(result?.primary?.reason));

    // Guarda al lead CON su recomendación y le manda la propuesta al momento.
    await mandarPropuesta(email, { origen, grupo, intereses, dias, primaryId, secondaryId, paquete, razonIA: iaPrimaria ? lleno(result?.primary?.reason) : null });

    return NextResponse.json({
      primary:   { tourId: primaryId,   reason: primaryReason, highlight: primaryHighlight },
      secondary: { tourId: secondaryId, reason: secondaryReason },
      paquete: paquete
        ? { slug: paquete.slug, reason: lleno(result?.paqueteReason) || paqueteFallback!.reason }
        : null,
    });
  } catch (err) {
    console.error("recomendar-tour: usando respaldo —", err);
    const { primaryId, secondaryId } = fallbackMatch(intereses, grupo, actividad, destino ?? "");
    const primary   = TOURS_DB.find((t) => t.id === primaryId)!;
    const secondary = TOURS_DB.find((t) => t.id === secondaryId)!;
    // También aquí. Que la IA se caiga es un problema nuestro; la persona dio
    // su correo y ve una recomendación en pantalla, así que le toca recibirla.
    await mandarPropuesta(email, { origen, grupo, intereses, dias, primaryId, secondaryId, paquete, razonIA: null });
    logActividad(
      "✨  RECOMENDACIÓN LISTA (respaldo)",
      grupo,
      origen ? `desde ${origen}` : undefined,
      dias,
      `quiere: ${intereses.join(", ")}`,
      actividad,
      `→ ${nombreDe(primaryId)}`,
      `(2º ${nombreDe(secondaryId)})`,
      paquete ? `+ ${paquete.nombre}` : undefined,
      esEmailValido(email) ? "con correo" : "sin correo",
    );
    return NextResponse.json({
      primary: {
        tourId:    primaryId,
        reason:    primary.descripcionLarga?.split("\n\n")[0] ?? primary.descripcion,
        highlight: primary.tagline,
      },
      secondary: {
        tourId: secondaryId,
        reason: secondary.descripcion,
      },
      paquete: paqueteFallback,
    });
  }
}
