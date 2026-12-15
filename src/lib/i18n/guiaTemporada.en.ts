import type { Locale } from "./config";
import { fmtMoney } from "./format";
import {
  fechaLarga, martesDeTemporada, type DatosGuiaTemporada, type GuiaTemporadaId,
} from "../guiaTemporada";
import { REGLA_NINOS } from "../ninos";
import { horasEnPalabras } from "../tiemposDeViaje";
import { etiquetaUnidad } from "../tours";

/**
 * Textos de las guías de temporada (2 dic 2026), en los dos idiomas:
 *  · /vacaciones-de-diciembre-huasteca-potosina ↔ /en/huasteca-potosina-christmas-new-year
 *  · /semana-santa-huasteca-potosina ↔ /en/huasteca-potosina-holy-week-easter
 *
 * 🔴 Ninguna fecha ni cifra escrita a mano: las frases son funciones que
 * reciben `DatosGuiaTemporada` (guiaTemporada.ts). Lo único fijo aquí es la
 * redacción. La «Respuesta corta» está escrita para que un asistente de IA la
 * pueda citar tal cual (40–70 palabras, con fecha, demanda y precio).
 *
 * En inglés todo importe lleva «MXN» (lo pone `fmtMoney`).
 */

export const RUTAS_GUIA: Record<GuiaTemporadaId, { es: string; en: string; enSinPrefijo: string }> = {
  "vacaciones-diciembre-2026": {
    es: "/vacaciones-de-diciembre-huasteca-potosina",
    en: "/en/huasteca-potosina-christmas-new-year",
    enSinPrefijo: "/huasteca-potosina-christmas-new-year",
  },
  "semana-santa-2027": {
    es: "/semana-santa-huasteca-potosina",
    en: "/en/huasteca-potosina-holy-week-easter",
    enSinPrefijo: "/huasteca-potosina-holy-week-easter",
  },
};

/** La guía que corresponde a una ruta (las páginas comparten componente). */
export function guiaDeRuta(ruta: string): GuiaTemporadaId | null {
  for (const [id, r] of Object.entries(RUTAS_GUIA)) if (r.es === ruta || r.en === ruta) return id as GuiaTemporadaId;
  return null;
}

export interface Faq { q: string; a: string }

export interface GuiaTemporadaTextos {
  metaTitle: string;
  metaDescription: (d: DatosGuiaTemporada) => string;
  breadcrumb: string;
  eyebrow: (d: DatosGuiaTemporada) => string;
  h1: string;
  respuestaEtiqueta: string;
  respuesta: (d: DatosGuiaTemporada) => string;
  actualizado: (fecha: string) => string;
  diasClaveTitulo: string;
  escolaresTexto: (d: DatosGuiaTemporada) => string;
  aguaTitulo: string;
  agua: (d: DatosGuiaTemporada) => string;
  toursTitulo: string;
  toursIntro: string;
  destacadoEtiqueta: string;
  desde: (monto: string, unidad: string) => string;
  verTour: string;
  itinerarioTitulo: string;
  itinerarioIntro: (d: DatosGuiaTemporada) => string;
  dia: (n: number) => string;
  itinerarioTotal: (d: DatosGuiaTemporada) => string;
  verPaquete: (nombre: string) => string;
  paquetesTitulo: string;
  paquetesIntro: string;
  consejosTitulo: string;
  consejos: (d: DatosGuiaTemporada) => { titulo: string; texto: string; enlace?: { href: string; texto: string } }[];
  llegarTitulo: string;
  llegarIntro: (d: DatosGuiaTemporada) => string;
  llegarCabeceras: [string, string, string, string];
  faqTitulo: string;
  faq: (d: DatosGuiaTemporada) => Faq[];
  ctaTitulo: string;
  ctaTexto: string;
  ctaReservar: string;
  ctaWhatsApp: string;
  waMensaje: (d: DatosGuiaTemporada) => string;
  otraTemporada: { texto: string; href: string };
}

// ── Piezas comunes ──────────────────────────────────────────────────────────

const lista = (xs: string[], locale: Locale, tipo: "conjunction" | "disjunction" = "conjunction") =>
  new Intl.ListFormat(locale === "en" ? "en-US" : "es-MX", { type: tipo }).format(xs);

/** «sábado 19 de diciembre» / «Saturday, December 19» (sin año). */
function diaCorto(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === "en" ? "en-US" : "es-MX", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  });
}

const precioDe = (d: DatosGuiaTemporada, slug: string) => d.tours.find((x) => x.tour.slug === slug);

/** El paquete más barato, en su unidad («por pareja» / «per couple»). */
function paqueteBarato(d: DatosGuiaTemporada) {
  return [...d.paquetes].sort((a, b) => a.precio - b.precio)[0];
}

function itinerarioTotal(d: DatosGuiaTemporada): number {
  return d.itinerario ? d.itinerario.dias.reduce((s, x) => s + x.precio, 0) : 0;
}

// ── ESPAÑOL ─────────────────────────────────────────────────────────────────

function aguaEs(d: DatosGuiaTemporada): string {
  if (d.agua === "turquesa") {
    return "Es temporada seca: de marzo a mayo el agua de ríos y cascadas suele verse en su turquesa más intenso, y por eso también es cuando más gente hay. El color depende del río y del clima de cada día, así que no se puede garantizar.";
  }
  if (d.agua === "caudal") {
    return "Es temporada de lluvias: las cascadas van a todo caudal y el agua puede bajar con sedimento en vez de turquesa. Si el río crece, reprogramamos sin costo.";
  }
  return "Ya pasaron las lluvias: el agua de ríos y cascadas baja clara. El turquesa más intenso llega de marzo a mayo; el color depende del río y del clima de cada día, así que no se puede garantizar.";
}

function consejosEs(d: DatosGuiaTemporada): ReturnType<GuiaTemporadaTextos["consejos"]> {
  const martes = martesDeTemporada(d.temporada).map((x) => diaCorto(x, "es"));
  return [
    {
      titulo: "Aparta con tiempo",
      texto: `Son fechas de muy alta demanda y cada salida es de máximo ${d.grupoMax} personas. Apartas con el ${d.anticipoPct} % y el resto se paga el día del recorrido. Cancelar es gratis hasta 48 horas antes.`,
      enlace: { href: "/politica-de-cancelacion", texto: "Política de cancelación y clima" },
    },
    {
      titulo: "Las Pozas suele cerrar los martes",
      texto:
        `El Jardín Surrealista de Edward James abre de ${d.pozas.abre} a ${d.pozas.cierra} (último acceso ${d.pozas.ultimoAcceso}) y suele cerrar los martes` +
        (martes.length ? ` (en estas fechas, el ${lista(martes, "es")}), aunque en temporada alta abre algunos: si la fecha aparece en nuestro calendario de boletos, hay lugar` : "") +
        `. Si vas por tu cuenta, reserva tu turno sin costo hasta ${d.pozas.reservaHastaDias} días antes y llega ${d.pozas.llegarAntesMin} minutos antes. En la Ruta Surrealista la entrada ya va incluida.`,
      enlace: { href: "/destinos/las-pozas-jardin-surrealista", texto: "Ficha de Las Pozas" },
    },
    {
      titulo: "Hospédate en Xilitla o en Ciudad Valles",
      texto: `En temporada alta los hoteles se llenan primero. ${d.recogenEnHospedaje} de los ${d.tours.length} recorridos de esta guía pasan por ti a tu hospedaje en Xilitla o Ciudad Valles; entre las dos hay ${horasEnPalabras(d.minutosVallesXilitla)} de sierra.`,
      enlace: { href: "/xilitla-o-ciudad-valles", texto: "¿Xilitla o Ciudad Valles?" },
    },
    {
      titulo: "Sal temprano",
      texto: `Con más gente en la carretera y en los parajes, la mañana rinde más. ${d.ventana.matiz}`,
    },
  ];
}

function faqEs(d: DatosGuiaTemporada, nombre: string): Faq[] {
  const t = d.temporada;
  const tamul = precioDe(d, "expedicion-tamul");
  const paq = paqueteBarato(d);
  const martes = martesDeTemporada(t).map((x) => diaCorto(x, "es"));
  const cdmx = d.llegar.find((x) => x.slug === "cdmx");
  const out: Faq[] = [
    {
      q: nombre === "diciembre"
        ? "¿Cuándo son las vacaciones de diciembre en la Huasteca Potosina?"
        : "¿Cuándo es Semana Santa en la Huasteca Potosina?",
      a:
        `La temporada alta va del ${fechaLarga(t.desde, "es")} al ${fechaLarga(t.hasta, "es")}.` +
        (t.escolares ? ` Las vacaciones escolares son del ${fechaLarga(t.escolares.desde, "es")} al ${fechaLarga(t.escolares.hasta, "es")} (calendario SEP 2026-2027).` : "") +
        (t.diasClave?.length ? ` Días clave: ${lista(t.diasClave.map((x) => `${x.es} (${diaCorto(x.fecha, "es")})`), "es")}.` : ""),
    },
    {
      q: "¿Cuánto cuesta un tour en la Huasteca Potosina en esas fechas?",
      a:
        `Los recorridos con guía cuestan desde ${fmtMoney(d.desdeMin.precio, "es")} por persona (${d.desdeMin.tour.nombreCorto})` +
        (tamul ? `; la Expedición Tamul, el más reservado, cuesta ${fmtMoney(tamul.precio, "es")} por persona` : "") +
        (paq ? `. Los paquetes con hotel empiezan en ${fmtMoney(paq.precio, "es")} ${paq.paquete.precioLabel} (${paq.paquete.nombre}, ${paq.paquete.duracion})` : "") +
        ".",
    },
    {
      q: "¿Cómo sé si hay lugar en las fechas que quiero?",
      a: `El calendario de cada recorrido en la página de reserva muestra el cupo real día por día. Cada salida es de máximo ${d.grupoMax} personas; si una fecha ya no tiene lugar, escríbenos por WhatsApp y te proponemos otra.`,
    },
    { q: `¿Cómo está el agua de las cascadas en ${nombre}?`, a: aguaEs(d) },
    ...(d.itinerario
      ? [{
          q: "¿Cuántos días necesito y qué hago en cada uno?",
          a: `Con tres días ves lo esencial: ${lista(d.itinerario.dias.map((x) => `día ${x.dia}, ${x.tour.nombreCorto}`), "es")}. Son ${fmtMoney(itinerarioTotal(d), "es")} por persona en recorridos sueltos; con hotel incluido está el paquete ${d.itinerario.paquete.nombre}.`,
        }]
      : []),
    {
      q: "¿Dónde me conviene hospedarme, en Xilitla o en Ciudad Valles?",
      a: `Pasamos por ti en las dos: ${d.recogenEnHospedaje} de los ${d.tours.length} recorridos recomendados recogen en tu hospedaje de Xilitla o Ciudad Valles. Ciudad Valles queda más cerca de las cascadas; Xilitla, de Las Pozas. Entre las dos hay ${horasEnPalabras(d.minutosVallesXilitla)} de carretera de sierra.`,
    },
    {
      q: "¿Cómo se aparta y qué pasa si cancelo?",
      a: `Apartas con el ${d.anticipoPct} % en línea (tarjeta) o por transferencia, y el resto se paga el día del recorrido. Cancelar es gratis hasta 48 horas antes, con reembolso completo; entre 48 y 24 horas se retiene el 50 %, y con menos de 24 horas no hay reembolso, pero puedes reagendar una vez sin costo. Si cancelamos nosotros por clima o seguridad, eliges reembolso o nueva fecha.`,
    },
    { q: "¿Cuánto pagan los niños?", a: REGLA_NINOS.es },
    {
      q: "¿Las Pozas abre en esas fechas?",
      a:
        `Abre de miércoles a lunes, de ${d.pozas.abre} a ${d.pozas.cierra}, y suele cerrar los martes` +
        (martes.length ? ` (en esta temporada: ${lista(martes, "es")}), aunque en temporada alta abre algunos: revisa el calendario de boletos antes de ir` : "") +
        `. El turno se reserva sin costo hasta ${d.pozas.reservaHastaDias} días antes y se pierde si llegas tarde. En nuestra Ruta Surrealista la entrada ya va incluida.`,
    },
    ...(cdmx
      ? [{
          q: "¿Cómo llego desde la Ciudad de México?",
          a: `En auto son ${cdmx.autoXilitla} a Xilitla y ${cdmx.autoValles} a Ciudad Valles` + (cdmx.busXilitla ? `; en autobús, ${cdmx.busXilitla} a Xilitla` : "") + (cdmx.busValles ? ` y ${cdmx.busValles} a Ciudad Valles` : "") + ".",
        }]
      : []),
  ];
  return out;
}

function respuestaEs(d: DatosGuiaTemporada, nombre: string, queLlena: string, plural: boolean): string {
  const t = d.temporada;
  const tamul = precioDe(d, "expedicion-tamul");
  return (
    `${nombre} en la Huasteca Potosina ${plural ? "van" : "va"} del ${fechaLarga(t.desde, "es")} al ${fechaLarga(t.hasta, "es")} y ${plural ? "son" : "es"} de muy alta demanda: ${queLlena} se llenan primero. ` +
    `${d.agua === "turquesa" ? "El agua suele estar en su turquesa más intenso" : "El agua de las cascadas baja clara"}. ` +
    `Los tours con guía cuestan desde ${fmtMoney(d.desdeMin.precio, "es")} por persona` +
    (tamul ? ` (Expedición Tamul, ${fmtMoney(tamul.precio, "es")})` : "") +
    ` y se apartan con el ${d.anticipoPct} %.`
  );
}

function textosEs(id: GuiaTemporadaId): GuiaTemporadaTextos {
  const dic = id === "vacaciones-diciembre-2026";
  const nombre = dic ? "Las vacaciones de diciembre" : "Semana Santa";
  const nombreFaq = dic ? "diciembre" : "Semana Santa";
  const queLlena = dic ? "Navidad y Año Nuevo" : "Jueves y Viernes Santo";
  return {
    metaTitle: dic ? "Huasteca Potosina en diciembre 2026: tours y precios" : "Semana Santa 2027 en la Huasteca Potosina: tours y precios",
    metaDescription: (d) =>
      `${dic ? "Vacaciones de diciembre" : "Semana Santa"} en la Huasteca Potosina, del ${fechaLarga(d.temporada.desde, "es")} al ${fechaLarga(d.temporada.hasta, "es")}: qué tours hacer, desde ${fmtMoney(d.desdeMin.precio, "es")} por persona, itinerario de 3 días, paquetes con hotel y cómo apartar.`,
    breadcrumb: dic ? "Vacaciones de diciembre" : "Semana Santa",
    eyebrow: (d) => `${dic ? "Navidad y Año Nuevo" : "Semana Santa y Pascua"} · ${fechaLarga(d.temporada.desde, "es")} – ${fechaLarga(d.temporada.hasta, "es")}`,
    h1: dic ? "Vacaciones de diciembre en la Huasteca Potosina" : "Semana Santa en la Huasteca Potosina",
    respuestaEtiqueta: "Respuesta corta",
    respuesta: (d) => respuestaEs(d, nombre, queLlena, dic),
    actualizado: (f) => `Actualizado el ${f}`,
    diasClaveTitulo: "Fechas clave",
    escolaresTexto: (d) =>
      d.temporada.escolares
        ? `Vacaciones escolares SEP: del ${fechaLarga(d.temporada.escolares.desde, "es")} al ${fechaLarga(d.temporada.escolares.hasta, "es")}.`
        : "",
    aguaTitulo: "Cómo viene el agua",
    agua: aguaEs,
    toursTitulo: `Qué hacer en ${dic ? "diciembre" : "Semana Santa"}`,
    toursIntro: "Los recorridos con guía que más lucen en estas fechas y los más reservados, con su precio por persona en la temporada. Todos incluyen guía, transporte desde tu hospedaje y entradas.",
    destacadoEtiqueta: "Luce en esta temporada",
    desde: (monto, unidad) => `${monto} ${unidad}`,
    verTour: "Ver fechas y detalles",
    itinerarioTitulo: "Itinerario sugerido de 3 días",
    itinerarioIntro: () => "Los tres imperdibles de la región, uno por día. Puedes reservarlos sueltos o en paquete con hotel.",
    dia: (n) => `Día ${n}`,
    itinerarioTotal: (d) => `Total en recorridos sueltos: ${fmtMoney(itinerarioTotal(d), "es")} por persona.`,
    verPaquete: (n) => `Verlo como paquete con hotel: ${n}`,
    paquetesTitulo: "Paquetes con hotel en Xilitla",
    paquetesIntro: "Recorridos y hospedaje en el Hotel Paraíso Encantado, en Xilitla. En temporada alta dependen de que haya cuarto: confirma disponibilidad antes de pagar.",
    consejosTitulo: "Consejos para temporada alta",
    consejos: consejosEs,
    llegarTitulo: "Cómo llegar",
    llegarIntro: (d) => `Tiempos aproximados en auto y autobús. Entre Ciudad Valles y Xilitla hay ${horasEnPalabras(d.minutosVallesXilitla)} de sierra.`,
    llegarCabeceras: ["Desde", "En auto a Xilitla", "En auto a Ciudad Valles", "En autobús a Ciudad Valles"],
    faqTitulo: `Preguntas frecuentes de ${dic ? "diciembre" : "Semana Santa"}`,
    faq: (d) => faqEs(d, nombreFaq),
    ctaTitulo: dic ? "¿Armamos tu viaje de fin de año?" : "¿Armamos tu Semana Santa?",
    ctaTexto: "Dinos tus fechas, cuántos son y dónde te hospedas, y te decimos qué recorridos tienen lugar.",
    ctaReservar: "Ver fechas y reservar",
    ctaWhatsApp: "Escríbenos por WhatsApp",
    waMensaje: (d) =>
      `Hola, queremos ir a la Huasteca Potosina en ${dic ? "las vacaciones de diciembre" : "Semana Santa"} (${fechaLarga(d.temporada.desde, "es")} – ${fechaLarga(d.temporada.hasta, "es")}).\n\n· Fechas exactas:\n· Número de personas:\n· Me hospedo en:\n· Tours que nos interesan:`,
    otraTemporada: dic
      ? { texto: "Semana Santa en la Huasteca Potosina", href: RUTAS_GUIA["semana-santa-2027"].es }
      : { texto: "Vacaciones de diciembre en la Huasteca Potosina", href: RUTAS_GUIA["vacaciones-diciembre-2026"].es },
  };
}

// ── ENGLISH ─────────────────────────────────────────────────────────────────

function aguaEn(d: DatosGuiaTemporada): string {
  if (d.agua === "turquesa") {
    return "It's the dry season: from March to May the rivers and waterfalls usually show their most intense turquoise, which is also why it's the busiest time. The color depends on the river and the weather each day, so it can't be guaranteed.";
  }
  if (d.agua === "caudal") {
    return "It's the rainy season: the waterfalls run at full flow and the water can carry sediment instead of turquoise. If the river rises, we reschedule at no cost.";
  }
  return "The rains are over: the rivers and waterfalls run clear. The most intense turquoise comes from March to May; the color depends on the river and the weather each day, so it can't be guaranteed.";
}

/** El matiz de temporada.ts está escrito en español; aquí, su traducción. */
function matizEn(d: DatosGuiaTemporada): string {
  if (d.agua === "turquesa") return "Puente de Dios has a daily visitor cap, and on long weekends it pays to arrive before 10 am.";
  return "The most intense turquoise comes from March to May; now the water is clearing. And in December the end-of-year dates fill up first: if you're coming then, book ahead.";
}

function consejosEn(d: DatosGuiaTemporada): ReturnType<GuiaTemporadaTextos["consejos"]> {
  const martes = martesDeTemporada(d.temporada).map((x) => diaCorto(x, "en"));
  return [
    {
      titulo: "Book ahead",
      texto: `These are the busiest dates and every departure is capped at ${d.grupoMax} people. A ${d.anticipoPct}% deposit holds your spot and the balance is paid on the day of the tour. Free cancellation up to 48 hours before.`,
      enlace: { href: "/en/politica-de-cancelacion", texto: "Cancellation and weather policy" },
    },
    {
      titulo: "Las Pozas usually closes on Tuesdays",
      texto:
        `Edward James' surrealist garden opens ${d.pozas.abre}–${d.pozas.cierra} (last entry ${d.pozas.ultimoAcceso}) and usually closes on Tuesdays` +
        (martes.length ? ` (during these dates, ${lista(martes, "en")}), although some high-season Tuesdays open: if the date shows up in our ticket calendar, it is available` : "") +
        `. On your own, book your free time slot up to ${d.pozas.reservaHastaDias} days ahead and arrive ${d.pozas.llegarAntesMin} minutes early. On our Surrealist Route the entrance is already included.`,
      enlace: { href: "/en/destinos/las-pozas-jardin-surrealista", texto: "Las Pozas guide" },
    },
    {
      titulo: "Stay in Xilitla or Ciudad Valles",
      texto: `In high season hotels fill up first. ${d.recogenEnHospedaje} of the ${d.tours.length} tours in this guide pick you up at your lodging in Xilitla or Ciudad Valles; the two towns are ${d.minutosVallesXilitla / 60} hours apart over the mountains.`,
      enlace: { href: "/en/xilitla-o-ciudad-valles", texto: "Xilitla or Ciudad Valles?" },
    },
    { titulo: "Start early", texto: `With more people on the road and at the sites, mornings go further. ${matizEn(d)}` },
  ];
}

function faqEn(d: DatosGuiaTemporada, nombre: string): Faq[] {
  const t = d.temporada;
  const tamul = precioDe(d, "expedicion-tamul");
  const paq = paqueteBarato(d);
  const martes = martesDeTemporada(t).map((x) => diaCorto(x, "en"));
  const cdmx = d.llegar.find((x) => x.slug === "cdmx");
  return [
    {
      q: `When is ${nombre} in the Huasteca Potosina?`,
      a:
        `High season runs from ${fechaLarga(t.desde, "en")} to ${fechaLarga(t.hasta, "en")}.` +
        (t.escolares ? ` Mexican schools are off from ${fechaLarga(t.escolares.desde, "en")} to ${fechaLarga(t.escolares.hasta, "en")} (SEP 2026-2027 calendar).` : "") +
        (t.diasClave?.length ? ` Key dates: ${lista(t.diasClave.map((x) => `${x.en} (${diaCorto(x.fecha, "en")})`), "en")}.` : ""),
    },
    {
      q: "How much does a tour cost during those dates?",
      a:
        `Guided tours start at ${fmtMoney(d.desdeMin.precio, "en")} per person (${d.desdeMin.tour.nombreCorto})` +
        (tamul ? `; the Tamul Expedition, our most booked tour, is ${fmtMoney(tamul.precio, "en")} per person` : "") +
        (paq ? `. Packages with hotel start at ${fmtMoney(paq.precio, "en")} ${paq.paquete.precioLabel} (${paq.paquete.nombre}, ${paq.paquete.duracion})` : "") +
        ".",
    },
    {
      q: "How do I know if there's space on my dates?",
      a: `Each tour's booking calendar shows real availability day by day. Every departure is capped at ${d.grupoMax} people; if a date is full, message us on WhatsApp and we'll suggest another.`,
    },
    { q: `What is the waterfall water like during ${nombre}?`, a: aguaEn(d) },
    ...(d.itinerario
      ? [{
          q: "How many days do I need, and what should I do each day?",
          a: `Three days cover the essentials: ${lista(d.itinerario.dias.map((x) => `day ${x.dia}, ${x.tour.nombreCorto}`), "en")}. That's ${fmtMoney(itinerarioTotal(d), "en")} per person as separate tours; with hotel included there's the ${d.itinerario.paquete.nombre} package.`,
        }]
      : []),
    {
      q: "Should I stay in Xilitla or Ciudad Valles?",
      a: `We pick up in both: ${d.recogenEnHospedaje} of the ${d.tours.length} recommended tours collect you at your lodging in Xilitla or Ciudad Valles. Ciudad Valles is closer to the waterfalls; Xilitla, to Las Pozas. The mountain road between them takes ${d.minutosVallesXilitla / 60} hours.`,
    },
    {
      q: "How do I book, and what if I cancel?",
      a: `A ${d.anticipoPct}% deposit online (card) or by bank transfer holds your booking; the balance is paid on the day of the tour. Cancellation is free up to 48 hours before, with a full refund; between 48 and 24 hours 50% is retained; under 24 hours there's no refund, but you can reschedule once at no cost. If we cancel for weather or safety, you choose a refund or a new date.`,
    },
    { q: "How much do children pay?", a: REGLA_NINOS.en },
    {
      q: "Is Las Pozas open during those dates?",
      a:
        `It opens Wednesday to Monday, ${d.pozas.abre}–${d.pozas.cierra}, and usually closes on Tuesdays` +
        (martes.length ? ` (this season: ${lista(martes, "en")}), although some high-season Tuesdays open: check the ticket calendar before you go` : "") +
        `. Time slots are free to book up to ${d.pozas.reservaHastaDias} days ahead and are lost if you arrive late. On our Surrealist Route the entrance is already included.`,
    },
    ...(cdmx
      ? [{
          q: "How do I get there from Mexico City?",
          a: `By car it's ${cdmx.autoXilitlaEn} to Xilitla and ${cdmx.autoVallesEn} to Ciudad Valles` + (cdmx.busXilitlaEn ? `; by bus, ${cdmx.busXilitlaEn} to Xilitla` : "") + (cdmx.busVallesEn ? ` and ${cdmx.busVallesEn} to Ciudad Valles` : "") + ".",
        }]
      : []),
  ];
}

function textosEn(id: GuiaTemporadaId): GuiaTemporadaTextos {
  const dic = id === "vacaciones-diciembre-2026";
  const nombre = dic ? "Christmas and New Year's" : "Holy Week and Easter";
  const queLlena = dic ? "Christmas and New Year's" : "Holy Thursday and Good Friday";
  return {
    metaTitle: dic ? "Huasteca Potosina at Christmas & New Year: Tours" : "Holy Week & Easter 2027 in Huasteca Potosina: Tours",
    metaDescription: (d) =>
      `${nombre} in the Huasteca Potosina, ${fechaLarga(d.temporada.desde, "en")} to ${fechaLarga(d.temporada.hasta, "en")}: which tours to do, from ${fmtMoney(d.desdeMin.precio, "en")} per person, a 3-day itinerary, hotel packages and how to book.`,
    breadcrumb: dic ? "Christmas & New Year" : "Holy Week & Easter",
    eyebrow: (d) => `${nombre} · ${fechaLarga(d.temporada.desde, "en")} – ${fechaLarga(d.temporada.hasta, "en")}`,
    h1: dic ? "Christmas and New Year's in the Huasteca Potosina" : "Holy Week and Easter in the Huasteca Potosina",
    respuestaEtiqueta: "Short answer",
    respuesta: (d) => {
      const t = d.temporada;
      const tamul = precioDe(d, "expedicion-tamul");
      return (
        `${dic ? "The December holidays in the Huasteca Potosina run" : "Holy Week in the Huasteca Potosina runs"} from ${fechaLarga(t.desde, "en")} to ${fechaLarga(t.hasta, "en")}, the busiest time of year: ${queLlena} fill up first. ` +
        `${d.agua === "turquesa" ? "The water is usually at its most turquoise" : "The waterfalls run clear"}. ` +
        `Guided tours start at ${fmtMoney(d.desdeMin.precio, "en")} per person` +
        (tamul ? ` (Tamul Expedition, ${fmtMoney(tamul.precio, "en")})` : "") +
        ` and a ${d.anticipoPct}% deposit holds your spot.`
      );
    },
    actualizado: (f) => `Updated ${f}`,
    diasClaveTitulo: "Key dates",
    escolaresTexto: (d) =>
      d.temporada.escolares
        ? `Mexican school break (SEP): ${fechaLarga(d.temporada.escolares.desde, "en")} to ${fechaLarga(d.temporada.escolares.hasta, "en")}.`
        : "",
    aguaTitulo: "What the water is like",
    agua: aguaEn,
    toursTitulo: dic ? "What to do over the holidays" : "What to do over Holy Week",
    toursIntro: "The guided tours that shine at this time of year and our most booked ones, with their per-person price for the season. All include a guide, pickup at your lodging and entrance fees.",
    destacadoEtiqueta: "Shines this season",
    desde: (monto, unidad) => `${monto} ${unidad}`,
    verTour: "See dates and details",
    itinerarioTitulo: "Suggested 3-day itinerary",
    itinerarioIntro: () => "The region's three must-dos, one per day. Book them separately or as a package with hotel.",
    dia: (n) => `Day ${n}`,
    itinerarioTotal: (d) => `Total as separate tours: ${fmtMoney(itinerarioTotal(d), "en")} per person.`,
    verPaquete: (n) => `See it as a package with hotel: ${n}`,
    paquetesTitulo: "Packages with hotel in Xilitla",
    paquetesIntro: "Tours plus lodging at Hotel Paraíso Encantado in Xilitla. In high season they depend on room availability: confirm before you pay.",
    consejosTitulo: "High-season tips",
    consejos: consejosEn,
    llegarTitulo: "Getting there",
    llegarIntro: (d) => `Approximate driving and bus times. Ciudad Valles and Xilitla are ${d.minutosVallesXilitla / 60} hours apart over the mountains.`,
    llegarCabeceras: ["From", "By car to Xilitla", "By car to Ciudad Valles", "By bus to Ciudad Valles"],
    faqTitulo: dic ? "Holiday FAQ" : "Holy Week FAQ",
    faq: (d) => faqEn(d, nombre),
    ctaTitulo: dic ? "Shall we plan your holiday trip?" : "Shall we plan your Holy Week?",
    ctaTexto: "Tell us your dates, how many of you there are and where you're staying, and we'll tell you which tours have space.",
    ctaReservar: "See dates and book",
    ctaWhatsApp: "Message us on WhatsApp",
    waMensaje: (d) =>
      `Hi! We'd like to visit the Huasteca Potosina over ${nombre} (${fechaLarga(d.temporada.desde, "en")} – ${fechaLarga(d.temporada.hasta, "en")}).\n\n· Exact dates:\n· Number of people:\n· Staying in:\n· Tours we're interested in:`,
    otraTemporada: dic
      ? { texto: "Holy Week and Easter in the Huasteca Potosina", href: RUTAS_GUIA["semana-santa-2027"].en }
      : { texto: "Christmas and New Year's in the Huasteca Potosina", href: RUTAS_GUIA["vacaciones-diciembre-2026"].en },
  };
}

export function getGuiaTemporada(id: GuiaTemporadaId, locale: Locale): GuiaTemporadaTextos {
  return locale === "en" ? textosEn(id) : textosEs(id);
}

/** «$900 MXN por persona» con la unidad del recorrido. */
export function precioConUnidad(precio: number, tour: Parameters<typeof etiquetaUnidad>[0], locale: Locale): string {
  return `${fmtMoney(precio, locale)} ${etiquetaUnidad(tour, locale === "en")}`;
}

/**
 * El párrafo de hechos que va a llms.txt / llms-full.txt (y que un asistente
 * puede citar): la misma «respuesta corta» de la página + días clave, los
 * recorridos con su precio y la URL. Una sola fuente para la página y el archivo.
 */
export function hechosDeTemporada(d: DatosGuiaTemporada, locale: Locale): string {
  const t = getGuiaTemporada(d.id, locale);
  const en = locale === "en";
  const tours = d.tours.map((x) => `${x.tour.nombreCorto} ${precioConUnidad(x.precio, x.tour, locale)}`);
  const claves = d.temporada.diasClave?.map((x) => `${en ? x.en : x.es} ${x.fecha}`) ?? [];
  return [
    t.respuesta(d),
    t.escolaresTexto(d),
    claves.length ? `${en ? "Key dates" : "Fechas clave"}: ${claves.join("; ")}.` : "",
    `${en ? "Recommended tours (price per person for the season)" : "Recorridos recomendados (precio de la temporada)"}: ${tours.join("; ")}.`,
    martesDeTemporada(d.temporada).length
      ? en
        ? `Las Pozas (Edward James' garden) usually closes on Tuesdays (${martesDeTemporada(d.temporada).join(", ")}); some high-season Tuesdays open.`
        : `Las Pozas (jardín de Edward James) suele cerrar los martes (${martesDeTemporada(d.temporada).join(", ")}); en temporada alta abre algunos.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
