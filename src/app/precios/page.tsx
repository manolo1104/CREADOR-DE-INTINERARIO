import { PCT_NINO } from "@/lib/ninos";
import type { Metadata } from "next";
import Link from "next/link";
import { TarjetaViajeCdmx } from "@/components/viajeCdmx/TarjetaViajeCdmx";
import { headers } from "next/headers";
import { TOURS_DB, tourDurRange, tourDurTexto, PRIVADO_EXTRA_POR_PERSONA, esPorPersona, partesRecogida } from "@/lib/tours";
import { excepcionesSalida } from "@/lib/recogidaTexto";
import { incluyeDesayuno, notaCargoValles, rangoGrupo, rangoPorPersona, recogenEnValles } from "@/lib/catalogoResumen";
import { PAQUETES_DB, precioVisible, type Paquete } from "@/lib/paquetes";
import { waLink } from "@/lib/whatsapp";
import { asLocale, localePath, localeUrl, buildAlternates, SITE, type Locale } from "@/lib/i18n/config";
import { localizeTour } from "@/lib/i18n/localize";
import { getLocalizedPaquetes } from "@/lib/i18n/paquetes.en";
import { buildTourOffer } from "@/lib/jsonld";

// Formato de importe. El agrupado de miles es el mismo en es-MX y en-US para
// estas cifras, así que se usa uno solo: lo que cambia en inglés no es el
// número, es que hay que DECIR que son pesos mexicanos. En inglés, en los DOS
// extremos de cada rango: «between $900 and $1,950 MXN» deja el primero en
// dólares para un lector de EE.UU. (auditoría del 10 nov 2026).
const money = (n: number) => `$${n.toLocaleString("es-MX")}`;

const DIF_LABEL_ES: Record<string, string> = { baja: "Fácil", media: "Moderado", alta: "Avanzado" };
const DIF_LABEL_EN: Record<string, string> = { baja: "Easy", media: "Moderate", alta: "Advanced" };

/**
 * 🔴 Los importes que dependen del precio de HOY. `t.precio` es un getter: vale
 * la promo de temporada baja hasta el 29 oct y el de lista después. Como
 * constantes de módulo se evaluaban UNA vez al arrancar el servidor (Railway
 * corre un proceso largo) y desde el 30 oct esta página —y su meta— habrían
 * seguido anunciando la promo. Ahora se calculan en cada página (`preciosUI`).
 */
function preciosDeHoy() {
  // El rango se calcula del catálogo, no se escribe a mano: el texto decía
  // "$1,300 a $1,850" mientras la tabla de esta misma página llegaba a $1,950
  // (rafting) y bajaba a $900 (Travesía del Café).
  // 🔴 Y filtraba con `!== "vehiculo"`: la tarifa del Edén —del grupo entero—
  // subía el techo a "$2,990 por persona". `rangoPorPersona` usa `esPorPersona`.
  const RANGO = rangoPorPersona();
  const RANGO_MIN = `$${RANGO.min.toLocaleString("es-MX")}`;
  const RANGO_MAX = `$${RANGO.max.toLocaleString("es-MX")}`;
  // Derivado del catálogo: estos importes estaban escritos a mano en la respuesta
  // de abajo y se quedaron viejos en cuanto cambió un paquete.
  //
  // El rango se calcula sobre `precioVisible`, que es el importe que se ANUNCIA
  // —la mitad en los paquetes por persona—, no sobre `p.precio`, que es siempre
  // el total de la pareja que cobra el motor. Mezclar los dos publicaría un rango
  // de $9,800 a $20,500 cuando lo que esta página enseña va de $6,250 a $10,250.
  const PAQ_VISIBLES = PAQUETES_DB.map((p) => ({ p, v: precioVisible(p) }));
  const PAQ_BARATO = PAQ_VISIBLES.reduce((a, b) => (b.v < a.v ? b : a));
  const PAQ_CARO = PAQ_VISIBLES.reduce((a, b) => (b.v > a.v ? b : a));
  const PAQ_MIN = money(PAQ_BARATO.v);
  const PAQ_MAX = money(PAQ_CARO.v);
  const PRIVADO_DESDE = `$${(Math.min(...PRIVADOS.map((t) => t.precio)) + PRIVADO_EXTRA_POR_PERSONA).toLocaleString("es-MX")}`;
  return { RANGO_MIN, RANGO_MAX, PAQ_BARATO, PAQ_CARO, PAQ_MIN, PAQ_MAX, PRIVADO_DESDE };
}

/**
 * La unidad en la que se ANUNCIA un paquete.
 *
 * Sale de `precioPorPersona` y NO de `precioLabel`: la etiqueta es texto suelto
 * que vive por duplicado (catálogo español y `paquetes.en.ts`), y en cuanto una
 * de las dos copias se queda en "per couple" junto a un importe ya dividido
 * entre dos, la página anuncia la mitad de lo que cobra el checkout. La unidad
 * se deriva del mismo campo que usa `precioVisible()` para dividir, así que
 * importe y etiqueta no pueden desincronizarse.
 */
const unidadPaquete = (p: Paquete, locale: Locale) =>
  p.precioPorPersona
    ? locale === "en"
      ? "per person"
      : "por persona"
    : locale === "en"
      ? "per couple"
      : "por pareja";

/**
 * La unidad de un CONJUNTO de paquetes. Solo se puede afirmar una si todos se
 * anuncian igual; si no, la frase deja de afirmar unidad en vez de mentir sobre
 * uno de los extremos del rango.
 */
const unidadComun = (lista: Paquete[], locale: Locale) =>
  lista.length && lista.every((p) => !!p.precioPorPersona === !!lista[0].precioPorPersona)
    ? unidadPaquete(lista[0], locale)
    : locale === "en"
      ? "depending on the package"
      : "según el paquete";
const RZR = TOURS_DB.find((t) => t.precioUnidad === "vehiculo");
const RZR_DESDE = `$${(RZR?.precio ?? 0).toLocaleString("es-MX")}`;
// Techo real del RZR: el vehículo más caro en la ruta más larga. Sale de
// `flota[].precios`, que es donde vive de verdad la tarifa por unidad.
const RZR_PRECIOS = (RZR?.flota ?? []).flatMap((v) => v.precios);
const RZR_MAX = RZR_PRECIOS.length ? Math.max(...RZR_PRECIOS) : (RZR?.precio ?? 0);

// Duración y conteo de los recorridos de un día: para poder decir el dato en
// prosa (una insignia de Tailwind con "9h" dentro no se puede citar).
const N_TOURS_DIA = TOURS_DB.length;
const N_TOURS_PERSONA = TOURS_DB.filter(esPorPersona).length;

// Lo que incluye el precio, CONTADO. La página decía "el precio siempre
// incluye traslado desde Xilitla o Ciudad Valles y desayuno" de los catorce:
// el desayuno lo llevan cinco, cinco recogen solo en Xilitla y el RZR y el
// buceo no llevan traslado.
const GRUPO_TOURS = TOURS_DB.filter((t) => t.precioUnidad === "grupo");
const CON_DESAYUNO = TOURS_DB.filter(incluyeDesayuno);
const N_TRASLADO = TOURS_DB.filter((t) => partesRecogida(t, false).incluyeTraslado).length;
const N_VALLES = recogenEnValles(TOURS_DB).length;
const N_SOLO_XILITLA = TOURS_DB.filter((t) => partesRecogida(t, false).valles).length;
const CON_CANCELACION_PROPIA = TOURS_DB.filter((t) => t.cancelacion);
const HORAS = TOURS_DB.flatMap((t) => tourDurRange(t));
const HRS_MIN = Math.min(...HORAS);
const HRS_MAX = Math.max(...HORAS);

// Días que cubren los paquetes: también del catálogo, y sin la cifra escrita
// en el comentario — la línea pasó de 3 paquetes de 3-5 días a 5 de 3-6.
const DIAS_MIN = Math.min(...PAQUETES_DB.map((p) => p.dias));
const DIAS_MAX = Math.max(...PAQUETES_DB.map((p) => p.dias));
// Cuántos días de recorrido trae un paquete. NO se cuenta `p.tours.length`:
// en «Tu Huasteca» ese campo son dos líneas de explicación ("Cuatro recorridos
// completos, a elegir de una lista de seis"), no la lista de tours, así que
// contarlo diría "2 tours" de un paquete que trae cuatro. El itinerario sí es
// fiable: los cinco paquetes cierran con un único día de tipo `salida`.
const diasDeTour = (p: Paquete) => p.itinerario.filter((d) => d.tipo !== "salida").length;

// Tours con formato privado.
//
// 🔴 28 sep 2026 — esto salía de un `privateMinPrice` por tour ($7,000 a
// $8,500) y se publicaba como «desde X por el GRUPO COMPLETO». No se cobra
// así: es el precio normal del recorrido MÁS $250 por persona. Para Tamul con
// dos personas son $3,600, no $8,500 — el sitio anunciaba más del doble. El
// campo se eliminó del catálogo; aquí se calcula con la regla de verdad.
// 19 nov 2026: los de tarifa PROPIA (Golondrinas) quedan fuera: esta página
// explica la regla de «+ $250 por persona» y su «desde», que a ellos no aplica.
// Su privado lo dicen su ficha y sus preguntas frecuentes.
const PRIVADOS = TOURS_DB.filter((t) => t.privateAvailable && !t.privadoPropio && !t.privadoPorCotizar);
const PRIVADO_EXTRA = `$${PRIVADO_EXTRA_POR_PERSONA.toLocaleString("es-MX")}`;
// Cuántos son, dicho en cada idioma. Era una constante de módulo escrita solo
// en español y se colaba tal cual dentro de la respuesta inglesa ("5 de
// nuestros recorridos can be run privately...").
const PRIVADOS_CUANTOS = (locale: Locale) =>
  locale === "en" ? `${PRIVADOS.length} of our tours` : `${PRIVADOS.length} de nuestros recorridos`;

/**
 * Todo el texto de /precios en los dos idiomas, en un solo sitio.
 *
 * Mismo patrón que `getPaquetesUI` (paquetes.en.ts): la página es UNA y el
 * locale llega por el header `x-locale` del middleware; /en/precios solo
 * reexporta este módulo. Ninguna cifra se escribe aquí: todas entran ya
 * calculadas desde TOURS_DB y PAQUETES_DB.
 *
 * Las respuestas de las preguntas frecuentes son AUTOCONTENIDAS a propósito:
 * cada una se puede citar sola, sin haber leído el resto de la página. Se
 * reutilizan tal cual en el FAQPage del JSON-LD.
 */
function preciosUI(locale: Locale) {
  const { RANGO_MIN, RANGO_MAX, PAQ_BARATO, PAQ_CARO, PAQ_MIN, PAQ_MAX, PRIVADO_DESDE } = preciosDeHoy();
  const en = locale === "en";
  const paquetes = getLocalizedPaquetes(locale);
  /**
   * El paquete más corto, para la consulta "cuánto cuesta un viaje de N días".
   *
   * Antes esto buscaba `p.dias === 3` y devolvía el paquete de 3 días de la
   * escalera por duración. La línea se rehízo: ahora son cinco paquetes
   * ordenados por QUIÉN viaja, y el más corto es el de Luna de Miel. Contestar
   * "¿cuánto cuesta un viaje de 3 días?" con un paquete de luna de miel, a
   * secas, desorienta: esa consulta la teclea cualquiera, no una pareja de
   * recién casados. Así que la respuesta dice las tres cosas —que es el más
   * corto, para quién está hecho, y qué hay al lado— y todas salen del
   * catálogo, ninguna escrita a mano.
   */
  const porDias = [...paquetes].sort((a, b) => a.dias - b.dias || a.precio - b.precio);
  const paqCorto: Paquete | undefined = porDias[0];
  const otros = porDias.slice(1);
  // La unidad de los dos extremos del rango de paquetes (PAQ_MIN–PAQ_MAX).
  const unidadRango = unidadComun([PAQ_BARATO.p, PAQ_CARO.p], locale);
  // Para quién está hecho: sale de `perfiles`, no de una etiqueta escrita aquí.
  const paqCortoPerfiles = (paqCorto?.perfiles ?? [])
    .slice(0, 2)
    .map((x) => x.toLowerCase())
    .join(en ? " and " : " y ");
  // La frase que impide leer el más corto como si fuera la oferta general.
  const otrosDias = otros.map((x) => x.dias);
  const otrosPrecios = otros.map((x) => precioVisible(x));
  const otrosTexto = otros.length
    ? en
      ? ` The rest of the packages are not sorted by length but by who is traveling (${otros.map((x) => x.nombre).join(", ")}): ${Math.min(...otrosDias)} to ${Math.max(...otrosDias)} days, from ${money(Math.min(...otrosPrecios))} MXN to ${money(Math.max(...otrosPrecios))} MXN ${unidadComun(otros, locale)}.`
      : ` Los demás paquetes no se ordenan por duración sino por quién viaja (${otros.map((x) => x.nombre).join(", ")}): de ${Math.min(...otrosDias)} a ${Math.max(...otrosDias)} días y de ${money(Math.min(...otrosPrecios))} a ${money(Math.max(...otrosPrecios))} MXN ${unidadComun(otros, locale)}.`
    : "";
  // Nombre corto del recorrido por vehículo, del catálogo (ya localizado): el
  // nombre completo lleva un subtítulo tras el guion largo que no cabe en prosa.
  const rzrNombre = RZR ? localizeTour(RZR, locale).nombre.split(" — ")[0] : "";
  const nombre = (x: (typeof TOURS_DB)[number]) => localizeTour(x, locale).nombreCorto;
  const lista = (xs: string[]) => new Intl.ListFormat(en ? "en" : "es-MX", { type: "conjunction" }).format(xs);
  // 🔴 Cómo se venden los paquetes, dicho desde `precioPorPersona` y no con una
  // frase fija. Decía «también se anuncian por persona… salvo Inmersión
  // Huasteca, Gran Huasteca, Paquete Aventura, Odisea Huasteca, que se vende
  // por pareja»: desde el catálogo del 24 sep NINGUNO va por persona, así que
  // la "excepción" eran los cuatro y la regla, ninguno. La frase cambia sola si
  // un paquete vuelve a anunciarse por persona.
  const paqPersona = paquetes.filter((p) => p.precioPorPersona).map((p) => p.nombre);
  const paqPareja = paquetes.filter((p) => !p.precioPorPersona).map((p) => p.nombre);
  const paquetesUnidad = !paqPersona.length
    ? en
      ? "Packages with hotel are sold per couple (a base of two adults)"
      : "Los paquetes con hotel se venden por pareja (base de dos adultos)"
    : !paqPareja.length
      ? en
        ? "Packages with hotel are advertised per person, on a base of two adults: the per-person amount is paid for each of the two"
        : "Los paquetes con hotel se anuncian por persona, sobre una base de dos adultos: el importe por persona se paga por cada uno de los dos"
      : en
        ? `Packages with hotel are quoted on a base of two adults: ${lista(paqPersona)} ${paqPersona.length > 1 ? "are" : "is"} advertised per person (paid for each of the two) and ${lista(paqPareja)} per couple`
        : `Los paquetes con hotel se cotizan sobre una base de dos adultos: ${lista(paqPersona)} se ${paqPersona.length > 1 ? "anuncian" : "anuncia"} por persona (se paga por cada uno de los dos) y ${lista(paqPareja)} por pareja`;
  const desayunos = lista(CON_DESAYUNO.map(nombre));
  // Los de tarifa por grupo (el Edén), con sus escalones: "de $2,990 a $4,160".
  const grupoTxt = GRUPO_TOURS.map((x) => {
    const r = rangoGrupo(x);
    return en
      ? `${nombre(x)}, priced per group: ${money(r.min)} MXN to ${money(r.max)} MXN for the whole group depending on its size (${x.groupMin} to ${x.groupMax} people)`
      : `${nombre(x)}, que se cobra por grupo: de ${money(r.min)} a ${money(r.max)} MXN por el grupo completo según cuántos vayan (de ${x.groupMin} a ${x.groupMax} personas)`;
  });
  // 🔴 La respuesta de niños y la nota de la tabla aplicaban el descuento a
  // todos, y el Edén se cobra por grupo: ahí cada niño cuenta como una
  // persona más (`calcTourTotal` → `precioGrupo(adultos + niños)`), y el RZR va
  // por vehículo.
  const ninosOtraUnidad = [
    ...GRUPO_TOURS.map((x) =>
      en
        ? ` On ${nombre(x)} the rate is for the whole group, and each child counts as one more person in it.`
        : ` En ${nombre(x)} la tarifa es del grupo completo y cada niño cuenta como una persona más del grupo.`,
    ),
    RZR ? (en ? ` The ${rzrNombre} is priced per vehicle.` : ` El ${rzrNombre} se cobra por vehículo.`) : "",
  ].join("");
  const cancelPropia = CON_CANCELACION_PROPIA.map((x) =>
    en ? ` The exception is ${nombre(x)}. ${x.cancelacion!.en}` : ` La excepción es ${nombre(x)}. ${x.cancelacion!.es}`,
  ).join("");

  const faqs: { q: string; a: string }[] = en
    ? [
        {
          q: "How much does it cost to visit the Huasteca Potosina?",
          a: `It depends on how many days you stay. A guided day tour in the Huasteca Potosina costs between ${RANGO_MIN} MXN and ${RANGO_MAX} MXN per person (Mexican pesos), and that is the final price: depending on the tour it includes transport from your lodging, entrance fees, a guide and, on ${CON_DESAYUNO.length} of them, breakfast. A full ${DIAS_MIN}-to-${DIAS_MAX}-day trip with hotel and tours runs from ${PAQ_MIN} MXN to ${PAQ_MAX} MXN ${unidadRango} with our packages. On top of that, budget how you get to the region (a bus from Mexico City is roughly $800 MXN to $1,100 MXN each way) plus your lunches and dinners, which are not included.`,
        },
        ...(paqCorto
          ? [
              {
                q: `How much does a ${paqCorto.dias}-day trip to the Huasteca Potosina with hotel cost?`,
                a: `The shortest trip with hotel we run is ${paqCorto.duracion}: the ${paqCorto.nombre} package, built for ${paqCortoPerfiles}, at ${money(precioVisible(paqCorto))} MXN ${unidadPaquete(paqCorto, locale)}. It includes ${paqCorto.noches} nights at Hotel Paraíso Encantado in Xilitla, buffet breakfast on tour days, ${diasDeTour(paqCorto)} days of guided touring, transport from the hotel to each tour and back, entrance fees, NOM-09 SECTUR certified guides and safety gear. It does not include getting to Xilitla, or lunches and dinners.${otrosTexto}`,
              },
            ]
          : []),
        {
          q: "Are tour prices per person?",
          a: `Yes. Every day tour in the Huasteca Potosina is priced per person in Mexican pesos, except the RZR Off-Road Ride in Xilitla, which is priced per vehicle (from ${RZR_DESDE} MXN per unit, seating 2 to 6 people depending on the model, up to ${money(RZR_MAX)} MXN for the largest vehicle on the longest route)${grupoTxt.length ? `, and ${lista(grupoTxt)}` : ""}. ${paquetesUnidad}; from the third traveler on you add their bed and one ticket per tour.`,
        },
        {
          q: "What is included in the price, and what is not?",
          a: `The price you see is the final price. Depending on the tour it includes round-trip transport from your lodging (${N_VALLES} tours pick up in Xilitla or Ciudad Valles and ${N_SOLO_XILITLA} in Xilitla only${notaCargoValles(true, (t) => localizeTour(t, "en").nombreCorto) ? `; ${notaCargoValles(true, (t) => localizeTour(t, "en").nombreCorto)}` : ""}), entrance fees to parks and attractions, a local guide and safety gear; ${CON_DESAYUNO.length} of them also include a regional breakfast (${desayunos}). Every tour includes the photos and video of the trip. Adventure tours (rafting and RZR) include traveler insurance; on the others it's optional: MXN $80 per person (just ask when you book). It does not include getting to the Huasteca (bus or flight to Ciudad Valles or Xilitla), meals the tour does not list, tips, or souvenirs and personal spending. There are no surprise charges on arrival.`,
        },
        {
          q: "How much do you pay when you book?",
          a: "A 30% deposit holds your booking and you settle the rest on the day of the tour, in cash or by card. You can also pay 100% up front if you prefer. Cancellation is free up to 48 hours before the tour." + cancelPropia,
        },
        {
          q: "Is there a discount for children?",
          a: `Yes. On tours priced per person, kids 4–7 pay ${PCT_NINO} %; ages 3 and under ride free (they still take a seat); 8 and up pay the adult price. Tours with a minimum age (8, 11 or 12, shown on each tour page) have no child rate. The discount is applied automatically when you book online.${ninosOtraUnidad}`,
        },
        {
          q: "Can I pay by card, or do I have to pay cash?",
          a: "You can book and pay online by credit or debit card securely, or hold your spot over WhatsApp. We do recommend carrying some cash for souvenirs and local food, because several spots in the mountains have no ATMs.",
        },
        {
          q: "How much does a private tour cost?",
          a: `${PRIVADOS_CUANTOS(locale)} can be run privately for your group. You pay the tour's normal price plus ${PRIVADO_EXTRA} MXN per person, so it starts at ${PRIVADO_DESDE} MXN per person. Message us on WhatsApp and we'll quote you the same day.`,
        },
      ]
    : [
        {
          q: "¿Cuánto cuesta ir a la Huasteca Potosina?",
          a: `Depende de los días y del plan. Un tour guiado de un día en la Huasteca Potosina cuesta entre ${RANGO_MIN} y ${RANGO_MAX} MXN por persona, y ése es el precio final: según el recorrido incluye transporte desde tu hospedaje, entradas, guía y, en ${CON_DESAYUNO.length} de ellos, desayuno. Un viaje completo de ${DIAS_MIN} a ${DIAS_MAX} días con hotel y tours va de ${PAQ_MIN} a ${PAQ_MAX} MXN ${unidadRango} con nuestros paquetes. A eso súmale cómo llegues a la región (autobús desde CDMX ~$800–$1,100 por trayecto) y tus comidas y cenas, que no van incluidas.`,
        },
        ...(paqCorto
          ? [
              {
                q: `¿Cuánto cuesta un viaje de ${paqCorto.dias} días a la Huasteca Potosina con hotel?`,
                a: `El viaje con hotel más corto que armamos es de ${paqCorto.duracion}: el paquete ${paqCorto.nombre}, hecho para ${paqCortoPerfiles}, en ${money(precioVisible(paqCorto))} MXN ${unidadPaquete(paqCorto, locale)}. Incluye ${paqCorto.noches} noches en el Hotel Paraíso Encantado de Xilitla, desayuno buffet los días de tour, ${diasDeTour(paqCorto)} días de recorrido guiado, transporte del hotel al inicio de cada tour y de regreso, entradas, guías certificados NOM-09 SECTUR y equipo de seguridad. No incluye el traslado hasta Xilitla ni las comidas y cenas.${otrosTexto}`,
              },
            ]
          : []),
        {
          q: "¿Los precios de los tours son por persona?",
          a: `Sí, todos los tours de un día se cobran por persona, excepto el Recorrido en RZR por Xilitla, que se cobra por vehículo (desde ${RZR_DESDE} MXN por unidad, para 2 a 6 ocupantes según el modelo, y hasta ${money(RZR_MAX)} MXN en el vehículo más grande de la ruta más larga)${grupoTxt.length ? `, y ${lista(grupoTxt)}` : ""}. ${paquetesUnidad}; desde la tercera persona se suma su lugar para dormir y un boleto de cada tour.`,
        },
        {
          q: "¿Qué incluye el precio del tour y qué no?",
          a: `El precio que ves es el precio final. Según el recorrido incluye traslado redondo desde tu hospedaje (${N_VALLES} recogen en Xilitla o Ciudad Valles y ${N_SOLO_XILITLA} solo en Xilitla${notaCargoValles(false) ? `; ${notaCargoValles(false)}` : ""}), entradas a parques y atracciones, guía local y equipo de seguridad; ${CON_DESAYUNO.length} llevan además desayuno regional (${desayunos}). Todos incluyen las fotos y el video del recorrido. Los tours de aventura (rafting y RZR) incluyen seguro de viajero; en los demás es opcional: $80 por persona (pídelo al reservar). No incluye cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla), las comidas que el recorrido no menciona, las propinas ni los souvenirs y gastos personales. No hay cargos sorpresa al llegar.`,
        },
        {
          q: "¿Cuánto se paga al reservar?",
          a: "Apartas con el 30 % del total y liquidas el resto el día del tour, en efectivo o con tarjeta. También puedes pagar el 100 % desde el principio si prefieres llegar sin pendientes. La cancelación es gratuita hasta 48 horas antes." + cancelPropia,
        },
        {
          q: "¿Hay descuento para niños?",
          a: `Sí. En los recorridos que se cobran por persona, los niños de 4 a 7 años pagan el ${PCT_NINO} %; los de 3 años o menos van gratis (ocupan lugar), y de 8 en adelante pagan como adulto. Los recorridos con edad mínima (8, 11 o 12 años, según su ficha) no tienen tarifa de niño. El descuento se aplica automáticamente al reservar en línea.${ninosOtraUnidad}`,
        },
        {
          q: "¿Puedo pagar con tarjeta o tengo que pagar en efectivo?",
          a: "Puedes reservar y pagar en línea con tarjeta de crédito o débito de forma segura, o apartar por WhatsApp. Te recomendamos llevar algo de efectivo para souvenirs y antojos locales, porque en varios puntos de la sierra no hay cajeros.",
        },
        {
          q: "¿Cuánto cuesta un tour privado?",
          // Decía "casi todos" cuando son 5 de 10, y no daba precio pese a que
          // `privateMinPrice` ya existe en el catálogo para cada uno de esos 5.
          a: `${PRIVADOS_CUANTOS(locale)} se pueden hacer en formato privado para tu grupo. Se cobra el precio normal del recorrido más ${PRIVADO_EXTRA} MXN por persona, así que arranca en ${PRIVADO_DESDE} MXN por persona. Escríbenos por WhatsApp y te cotizamos el mismo día.`,
        },
      ];

  return {
    faqs,
    paquetes,
    dif: en ? DIF_LABEL_EN : DIF_LABEL_ES,

    metaTitle: en
      // ≤60: con "per Person" completo salía de 61 y Google lo corta.
      ? `Huasteca Potosina Tour Prices 2026 · From ${RANGO_MIN} MXN/person`
      : "Precios de Tours en la Huasteca Potosina 2026",
    // ≤155: las dos pasaban de 180 y Google cortaba justo la frase de cierre.
    // Sin "todo incluido": no todos llevan traslado ni desayuno.
    metaDescription: en
      ? `2026 price list in Mexican pesos: day tours from ${RANGO_MIN} MXN per person and ${DIAS_MIN}–${DIAS_MAX} day packages with hotel from ${PAQ_MIN} MXN ${unidadRango}.`
      : `Precios 2026: tours de un día desde ${RANGO_MIN} MXN por persona y paquetes con hotel desde ${PAQ_MIN} MXN ${unidadRango}. Sin costos ocultos y con descuento para niños.`,
    keywords: en
      ? [
          "huasteca potosina tour prices",
          "how much does the huasteca potosina cost",
          "tamul waterfall tour price",
          "huasteca potosina packages price",
          "xilitla tour cost",
        ]
      : [
          "precios tours huasteca potosina",
          "cuánto cuesta la huasteca potosina",
          "cuánto cuesta ir a la huasteca potosina",
          "tour cascada tamul precio",
          "paquetes huasteca potosina precios",
        ],
    ogTitle: en
      ? "Huasteca Potosina Tour Prices 2026 — All Prices in Mexican Pesos"
      : "Precios de Tours en la Huasteca Potosina 2026",
    // Lo que se ve al compartir por WhatsApp: también sin "todo incluido".
    ogDescription: en
      ? "How much a trip to the Huasteca Potosina costs: every tour and package price, each with its unit and no hidden costs. Prices in MXN."
      : "Cuánto cuesta visitar la Huasteca Potosina: precios de todos los tours y paquetes, con su unidad y sin costos ocultos.",
    ogAlt: en ? "Tour prices in the Huasteca Potosina" : "Precios de tours en la Huasteca Potosina",
    twitterDescription: en
      ? "Every tour and package price, each with its unit and no hidden costs. Prices in Mexican pesos."
      : "Precios de todos los tours y paquetes, con su unidad y sin costos ocultos.",

    breadcrumbInicio: en ? "Home" : "Inicio",
    breadcrumbPrecios: en ? "Prices" : "Precios",
    itemListNombre: en
      ? "Huasteca Potosina tour and package prices 2026"
      : "Precios de tours y paquetes en la Huasteca Potosina 2026",
    itemListDescripcion: en
      ? `Full price list: guided day tours priced per person and multi-day packages with hotel priced ${unidadRango}. All amounts in Mexican pesos (MXN).`
      : `Lista completa de precios: tours guiados de un día por persona y paquetes de varios días con hotel ${unidadRango}. Todos los importes en pesos mexicanos (MXN).`,
    unidadPersona: en ? "per person" : "por persona",
    unidadVehiculo: en ? "per vehicle" : "por vehículo",

    // Decía "Todo incluido": no todos llevan traslado ni desayuno.
    eyebrow: en ? "✦ Clear prices · In Mexican pesos · No surprises" : "✦ Precios claros · En pesos mexicanos · Sin sorpresas",
    h1Antes: en ? "Tour Prices in the " : "Precios de Tours en la ",
    h1Em: "Huasteca Potosina",
    heroP: en
      ? `Guided day tours from ${RANGO_MIN} MXN per person and packages with hotel from ${PAQ_MIN} MXN ${unidadRango}. The price you see is the final one, with no hidden costs on arrival: ${N_TRASLADO} tours pick you up at your lodging and ${CON_DESAYUNO.length} include breakfast.`
      : `Tours guiados de un día desde ${RANGO_MIN} MXN por persona y paquetes con hotel desde ${PAQ_MIN} MXN ${unidadRango}. El precio que ves es el final, sin costos ocultos al llegar: ${N_TRASLADO} recorridos pasan por ti a tu hospedaje y ${CON_DESAYUNO.length} incluyen desayuno.`,
    // Cuidado con esta frase: el conteo TOTAL de recorridos y el rango de
    // precio POR PERSONA no son el mismo conjunto. El RZR se cobra por
    // vehículo y no entra en el rango — decir "los 10 cuestan entre $900 y
    // $1,950 por persona" sería falso.
    heroProsa: en
      ? `In short: the ${N_TOURS_DIA} day tours last ${HRS_MIN} to ${HRS_MAX} hours. ${N_TOURS_PERSONA} of them are priced per person, between ${RANGO_MIN} MXN and ${RANGO_MAX} MXN; the ${rzrNombre} is priced per vehicle, from ${RZR_DESDE} MXN${GRUPO_TOURS.map((x) => `, and ${nombre(x)} per group, from ${money(rangoGrupo(x).min)} MXN`).join("")}. The packages with hotel run ${DIAS_MIN} to ${DIAS_MAX} days and cost between ${PAQ_MIN} MXN and ${PAQ_MAX} MXN ${unidadRango}.`
      : `En corto: los ${N_TOURS_DIA} tours de un día duran de ${HRS_MIN} a ${HRS_MAX} horas. ${N_TOURS_PERSONA} se cobran por persona, entre ${RANGO_MIN} y ${RANGO_MAX} MXN; el ${rzrNombre} se cobra por vehículo, desde ${RZR_DESDE} MXN${GRUPO_TOURS.map((x) => `, y ${nombre(x)} por grupo, desde ${money(rangoGrupo(x).min)} MXN`).join("")}. Los paquetes con hotel van de ${DIAS_MIN} a ${DIAS_MAX} días y cuestan entre ${PAQ_MIN} y ${PAQ_MAX} MXN ${unidadRango}.`,
    monedaNota: en
      ? "Every amount on this page is in Mexican pesos (MXN), not US dollars."
      : "Todos los importes de esta página están en pesos mexicanos (MXN).",

    // La tabla trae también el RZR (por vehículo) y el Edén (por grupo): la
    // unidad va en cada celda, no en el encabezado.
    tablaTitulo: en ? "Day tours" : "Tours de un día",
    thTour: en ? "Tour" : "Tour",
    thDuracion: en ? "Duration" : "Duración",
    thDificultad: en ? "Difficulty" : "Dificultad",
    thPrecio: en ? "Price" : "Precio",
    aprox: en ? "approx." : "aprox.",
    desde: en ? "from " : "desde ",
    porVehiculo: en ? " MXN per vehicle" : " MXN por vehículo",
    porGrupo: en ? " MXN per group" : " MXN por grupo",
    personasGrupo: (min: number, max: number) => (en ? `${min}–${max} people` : `${min}–${max} personas`),
    reservar: en ? "Book →" : "Reservar →",
    // 🔴 Terminaba en "Salidas todos los días del año entre 8:00 y 9:00 AM":
    // la Gruta sale a las 7 PM y el Amanecer a las 3 AM. La hora va aparte, en
    // `salidas`, armada del catálogo.
    notaTabla: en
      ? `On per-person tours, kids 4–7 pay ${PCT_NINO} % of the adult price; ages 3 and under ride free (they still take a seat); 8 and up pay the adult price.${GRUPO_TOURS.length ? ` ${lista(GRUPO_TOURS.map(nombre))}: the rate is for the whole group and each child counts as one person.` : ""} Free cancellation up to 48 h before${CON_CANCELACION_PROPIA.length ? ` (except ${lista(CON_CANCELACION_PROPIA.map(nombre))}, non-refundable)` : ""}.`
      : `En los recorridos por persona, niños de 4 a 7 años pagan el ${PCT_NINO} % del precio de adulto; de 3 años o menos van gratis (ocupan lugar), y de 8 en adelante pagan como adulto.${GRUPO_TOURS.length ? ` ${lista(GRUPO_TOURS.map(nombre))}: la tarifa es del grupo completo y cada niño cuenta como una persona.` : ""} Cancelación gratuita con 48 h de anticipación${CON_CANCELACION_PROPIA.length ? ` (salvo ${lista(CON_CANCELACION_PROPIA.map(nombre))}, sin reembolso)` : ""}.`,
    salidas: (en ? "Departure times and pickup: " : "Horarios y recogida: ") + excepcionesSalida(locale),

    paqTitulo: en ? "How much does a full trip cost?" : "¿Cuánto cuesta un viaje completo?",
    paqIntro: en
      ? "If you're staying several days, the packages combine tours + lodging at Hotel Paraíso Encantado in Xilitla, all coordinated. Each amount carries its own unit, and every package is quoted on a base of two adults:"
      : "Si vienes varios días, los paquetes combinan tours + hospedaje en el Hotel Paraíso Encantado de Xilitla, con todo coordinado. Cada importe lleva su unidad y la base de todos los paquetes son dos adultos:",
    // Los mismos precios de las tarjetas, dichos en una frase que se puede citar.
    paqProsa:
      (en ? "In detail: " : "En detalle: ") +
      paquetes
        .map((p) => `${p.nombre}, ${money(precioVisible(p))} MXN ${unidadPaquete(p, locale)} (${p.duracion}, ${diasDeTour(p)} ${en ? "tour days" : "días de recorrido"})`)
        .join("; ") +
      (en
        ? ". All packages include lodging at Hotel Paraíso Encantado in Xilitla, buffet breakfast on tour days, transport, entrance fees and NOM-09 certified guides; they do not include getting to Xilitla, or lunches and dinners."
        : ". Todos los paquetes incluyen hospedaje en el Hotel Paraíso Encantado de Xilitla, desayuno buffet los días de tour, transporte, entradas y guías certificados NOM-09; no incluyen el traslado hasta Xilitla ni las comidas y cenas."),
    paqGrupo: en
      ? "Traveling as a group or a family, or want more nights? We build custom quotes from 2 people. "
      : "¿Grupo, familia o más noches? Armamos cotizaciones a la medida desde 2 personas. ",
    paqCta: en ? "See the full packages →" : "Ver paquetes completos →",

    // Era "El precio SIEMPRE incluye" con el traslado desde las dos ciudades y
    // el desayuno en la lista. Lo que va en todos (las fotos) se dice sin
    // matiz; lo demás, contado o "según el recorrido".
    incluyeTitulo: en ? "What the price includes" : "Qué incluye el precio",
    incluyeItems: en
      ? [
          `Round-trip transport from your lodging on ${N_TRASLADO} of the ${N_TOURS_DIA} tours (Xilitla or Ciudad Valles, or Xilitla only)`,
          `Breakfast with traditional regional dishes on ${CON_DESAYUNO.length} tours`,
          "Entrance fees to parks and attractions, depending on the tour",
          "A guide on every tour (NOM-09 SECTUR certified on most)",
          "Safety gear and first-aid kit, depending on the activity",
          "Photos and video of the trip, on every tour",
          "Traveler insurance on adventure tours (rafting and RZR); optional on the rest: MXN $80 per person",
        ]
      : [
          `Traslado redondo desde tu hospedaje en ${N_TRASLADO} de los ${N_TOURS_DIA} recorridos (Xilitla o Ciudad Valles, o solo Xilitla)`,
          `Desayuno con platillos típicos de la región en ${CON_DESAYUNO.length} recorridos`,
          "Entradas a parques y atracciones, según el recorrido",
          "Guía en todos los recorridos (certificado NOM-09 SECTUR en la mayoría)",
          "Equipo de seguridad y botiquín, según la actividad",
          "Fotos y video del recorrido, en todos",
          "Seguro de viajero en los tours de aventura (rafting y RZR); en los demás es opcional: $80 por persona",
        ],
    noIncluyeTitulo: en ? "Not included" : "No incluye",
    noIncluyeItems: en
      ? [
          "Getting to the Huasteca (bus or flight to Ciudad Valles / Xilitla)",
          "Meals the tour does not list",
          "Tips (optional, always appreciated)",
          "Souvenirs and personal spending",
        ]
      : [
          "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles / Xilitla)",
          "Comidas que el recorrido no menciona",
          "Propinas (opcionales, siempre agradecidas)",
          "Souvenirs y gastos personales",
        ],
    guiaAntes: en ? "Not sure how to get here? We walk you through it step by step in the " : "¿No sabes cómo llegar? Te lo explicamos paso a paso en la ",
    guiaLink: en ? "practical travel guide" : "Guía práctica de viaje",

    faqTitulo: en ? "Frequently asked questions about prices" : "Preguntas frecuentes sobre precios",

    ctaTitulo: en ? "Ready to see the Huasteca?" : "¿Listo para conocer la Huasteca?",
    ctaP: en
      ? "Message us on WhatsApp and we'll help you build the right plan for your dates and your budget — we reply in under an hour."
      : "Escríbenos por WhatsApp y te ayudamos a armar el plan perfecto para tus fechas y tu presupuesto — respondemos en menos de 1 hora.",
    ctaWa: en ? "Get a quote on WhatsApp" : "Cotizar por WhatsApp",
    ctaTours: en ? "See all tours" : "Ver todos los tours",
    waMsg: en
      ? "Hi! I saw your prices page and I'd like a quote for my trip to the Huasteca. Can you help?"
      : "Hola, vi la página de precios y quiero cotizar mi viaje a la Huasteca. ¿Me ayudan?",
  };
}

export function generateMetadata(): Metadata {
  const locale = asLocale(headers().get("x-locale"));
  const t = preciosUI(locale);
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    keywords: t.keywords,
    // hreflang recíproco es-MX / en / x-default: hasta ahora /precios declaraba
    // un canonical suelto porque no tenía gemela en inglés.
    alternates: buildAlternates("/precios", locale),
    openGraph: {
      title: t.ogTitle,
      description: t.ogDescription,
      url: localeUrl("/precios", locale),
      siteName: "Tours Huasteca Potosina",
      locale: locale === "en" ? "en_US" : "es_MX",
      type: "website",
      images: [{ url: `${SITE}/og-image.jpg`, width: 1200, height: 800, alt: t.ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: t.ogTitle,
      description: t.twitterDescription,
      images: [`${SITE}/og-image.jpg`],
    },
  };
}

export default function PreciosPage() {
  const locale = asLocale(headers().get("x-locale"));
  const en = locale === "en";
  const t = preciosUI(locale);
  const lp = (path: string) => localePath(path, locale);
  const tours = TOURS_DB.map((tour) => localizeTour(tour, locale));
  // Solo tours por persona en la tabla principal; el RZR (por vehículo) se muestra aparte.
  // `esPorPersona` y no `!== "vehiculo"`: el Edén (tarifa de grupo) salía en
  // esta tabla bajo "Precio por persona".
  const porPersona = tours.filter(esPorPersona);
  const porVehiculo = tours.filter((x) => x.precioUnidad === "vehiculo");
  const porGrupo = tours.filter((x) => x.precioUnidad === "grupo");
  const paquetes = t.paquetes;

  /**
   * Todos los importes de esta página, legibles por máquina.
   *
   * Hasta ahora /precios era la única página comercial que no le daba a Google
   * ni un solo precio estructurado: los números vivían dentro de la tabla y
   * nada más. Cada `Offer` sale de TOURS_DB / PAQUETES_DB — la misma fuente que
   * pinta la tabla, así que no pueden divergir.
   *
   * El RZR NO lleva un `price` suelto: se cobra por VEHÍCULO y su tarifa es un
   * rango real (`flota[].precios`), así que va como `AggregateOffer` con
   * lowPrice/highPrice. Declararle "$1,600" a secas diría que ese es el precio,
   * y es solo el de la unidad más barata en la ruta más corta.
   *
   * 🔴 La arma `buildTourOffer` (lib/jsonld), la misma que usa /reservar. La
   * versión que vivía aquí dejaba al RZR sin `unitText`: un rango de $1,600 a
   * $7,000 sin decir que es por vehículo se lee por persona.
   */
  const ofertaTour = (x: (typeof tours)[number]) => buildTourOffer(x, locale);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t.breadcrumbInicio, item: `${SITE}${lp("/")}` },
          { "@type": "ListItem", position: 2, name: t.breadcrumbPrecios, item: localeUrl("/precios", locale) },
        ],
      },
      {
        "@type": "ItemList",
        name: t.itemListNombre,
        description: t.itemListDescripcion,
        numberOfItems: tours.length + paquetes.length,
        itemListElement: [
          ...tours.map((x, i) => ({
            "@type": "ListItem",
            position: i + 1,
            item: {
              "@type": "Product",
              name: x.nombre,
              description: x.tagline,
              image: `${SITE}${x.imagen_hero}`,
              url: localeUrl(`/tours/${x.slug}`, locale),
              brand: { "@type": "Brand", name: "Tours Huasteca Potosina" },
              offers: ofertaTour(x),
            },
          })),
          ...paquetes.map((p, i) => ({
            "@type": "ListItem",
            position: tours.length + i + 1,
            item: {
              "@type": "Product",
              name: p.nombre,
              description: `${p.subtitulo} — ${p.duracion}`,
              image: `${SITE}${p.imagen}`,
              url: localeUrl(`/paquetes/${p.slug}`, locale),
              brand: { "@type": "Brand", name: "Tours Huasteca Potosina" },
              // El importe estructurado es el que se ANUNCIA y va siempre con
              // su unidad: `p.precio` es el total de la pareja, y publicarlo
              // junto a un `unitText` "por persona" declararía el doble de lo
              // que cuesta. Al revés —la mitad sin decir que es por persona—
              // declararía la mitad de lo que cobra el checkout.
              offers: {
                "@type": "Offer",
                price: precioVisible(p),
                priceCurrency: "MXN",
                availability: "https://schema.org/InStock",
                url: localeUrl(`/paquetes/${p.slug}`, locale),
                priceSpecification: {
                  "@type": "UnitPriceSpecification",
                  price: precioVisible(p),
                  priceCurrency: "MXN",
                  unitText: unidadPaquete(p, locale),
                },
              },
            },
          })),
        ],
      },
      {
        "@type": "FAQPage",
        inLanguage: en ? "en" : "es-MX",
        mainEntity: t.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <main id="main-content" className="fondo-topografico min-h-screen bg-negro">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* ── HERO ── */}
      <section className="px-6 pt-36 pb-16 text-center">
        <p className="text-[10px] tracking-[4px] uppercase text-verde-vivo mb-4 font-dm">{t.eyebrow}</p>
        <h1 className="font-cormorant font-light text-crema mb-5 leading-tight" style={{ fontSize: "clamp(36px,5.5vw,64px)" }}>
          {t.h1Antes}
          <em className="shimmer-gold italic">{t.h1Em}</em>
        </h1>
        <p className="text-crema/70 font-dm text-sm leading-relaxed max-w-2xl mx-auto">{t.heroP}</p>
        {/* El dato clave también en prosa: un "$900" dentro de una insignia no
            se puede citar; esta frase sí. */}
        <p className="text-crema/55 font-dm text-sm leading-relaxed max-w-2xl mx-auto mt-4">{t.heroProsa}</p>
        <p className="text-crema/40 font-dm text-xs mt-3">{t.monedaNota}</p>
      </section>

      {/* ── TABLA DE TOURS ── */}
      <section className="px-6 pb-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-cormorant font-light text-crema text-3xl mb-6">{t.tablaTitulo}</h2>
          <div className="overflow-x-auto border border-white/10">
            <table className="w-full text-left font-dm text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-white/15 text-[10px] tracking-[2px] uppercase text-crema/50">
                  <th className="px-4 py-3 font-medium">{t.thTour}</th>
                  <th className="px-4 py-3 font-medium">{t.thDuracion}</th>
                  <th className="px-4 py-3 font-medium">{t.thDificultad}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.thPrecio}</th>
                </tr>
              </thead>
              <tbody>
                {porPersona.map((x) => (
                  <tr key={x.slug} className="border-b border-white/5 hover:bg-white/[0.03] transition-colors">
                    <td className="px-4 py-4">
                      <Link href={lp(`/tours/${x.slug}`)} className="text-crema hover:text-dorado transition-colors">
                        {x.nombre}
                      </Link>
                    </td>
                    <td className="px-4 py-4 text-crema/60 whitespace-nowrap">{tourDurTexto(x, " h")} {t.aprox}</td>
                    <td className="px-4 py-4 text-crema/60">{t.dif[x.dificultad]}</td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      {/* El precio es el enlace: quien llega a /precios ya está
                          comparando, y antes tenía que dar dos saltos más para
                          poder reservar. */}
                      <Link href={lp(`/reservar/carrito?agregar=${x.slug}`)} className="group/precio inline-block">
                        <span className="font-cormorant text-dorado text-xl group-hover/precio:text-lima transition-colors">{money(x.precio)}</span>
                        <span className="text-crema/40 text-xs"> MXN {t.unidadPersona}</span>
                        <span className="block text-[9px] tracking-[1.5px] uppercase font-dm text-crema/35 group-hover/precio:text-lima transition-colors">{t.reservar}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
                {porVehiculo.map((x) => (
                  <tr key={x.slug} className="border-b border-white/5 hover:bg-white/[0.03] transition-colors">
                    <td className="px-4 py-4">
                      <Link href={lp(`/tours/${x.slug}`)} className="text-crema hover:text-dorado transition-colors">
                        {x.nombre}
                      </Link>
                    </td>
                    <td className="px-4 py-4 text-crema/60 whitespace-nowrap">
                      {tourDurTexto(x, " h")}
                    </td>
                    <td className="px-4 py-4 text-crema/60">{t.dif[x.dificultad]}</td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <Link href={lp(`/reservar/carrito?agregar=${x.slug}`)} className="group/precio inline-block">
                        <span className="text-crema/50 text-xs">{t.desde}</span>
                        <span className="font-cormorant text-dorado text-xl group-hover/precio:text-lima transition-colors">{money(x.precio)}</span>
                        <span className="text-crema/40 text-xs">{t.porVehiculo}</span>
                        <span className="block text-[9px] tracking-[1.5px] uppercase font-dm text-crema/35 group-hover/precio:text-lima transition-colors">{t.reservar}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
                {porGrupo.map((x) => (
                  <tr key={x.slug} className="border-b border-white/5 hover:bg-white/[0.03] transition-colors">
                    <td className="px-4 py-4">
                      <Link href={lp(`/tours/${x.slug}`)} className="text-crema hover:text-dorado transition-colors">
                        {x.nombre}
                      </Link>
                    </td>
                    <td className="px-4 py-4 text-crema/60 whitespace-nowrap">{tourDurTexto(x, " h")}</td>
                    <td className="px-4 py-4 text-crema/60">{t.dif[x.dificultad]}</td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <Link href={lp(`/reservar/carrito?agregar=${x.slug}`)} className="group/precio inline-block">
                        <span className="text-crema/50 text-xs">{t.desde}</span>
                        <span className="font-cormorant text-dorado text-xl group-hover/precio:text-lima transition-colors">{money(x.precio)}</span>
                        <span className="text-crema/40 text-xs">{t.porGrupo}</span>
                        <span className="block text-[10px] font-dm text-crema/40">{t.personasGrupo(x.groupMin, x.groupMax)}</span>
                        <span className="block text-[9px] tracking-[1.5px] uppercase font-dm text-crema/35 group-hover/precio:text-lima transition-colors">{t.reservar}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-crema/45 font-dm text-xs mt-3">{t.notaTabla}</p>
          <p className="text-crema/45 font-dm text-xs mt-2 leading-relaxed">{t.salidas}</p>
        </div>
      </section>

      {/* ── PAQUETES ── */}
      <section className="px-6 pb-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-cormorant font-light text-crema text-3xl mb-2">{t.paqTitulo}</h2>
          <p className="text-crema/60 font-dm text-sm mb-8 max-w-2xl">{t.paqIntro}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {paquetes.map((p) => (
              <Link
                key={p.slug}
                href={lp(`/paquetes/${p.slug}`)}
                className="rounded-xl border border-white/10 p-6 hover:border-dorado/50 transition-colors group"
              >
                <p className="text-[10px] tracking-[2px] uppercase text-verde-vivo font-dm mb-2">{p.duracion}</p>
                <h3 className="font-cormorant text-crema text-2xl mb-3 group-hover:text-dorado transition-colors">
                  {p.nombre}
                </h3>
                <p className="font-cormorant text-dorado text-3xl">
                  {money(precioVisible(p))}{" "}
                  <span className="font-dm text-crema/40 text-xs">MXN {unidadPaquete(p, locale)}</span>
                </p>
              </Link>
            ))}
          </div>
          {/* Los mismos importes de las tarjetas, en una frase citable. */}
          <p className="text-crema/55 font-dm text-sm leading-relaxed mt-6 max-w-3xl">{t.paqProsa}</p>
          <p className="text-crema/45 font-dm text-xs mt-4">
            {t.paqGrupo}
            <Link href={lp("/paquetes")} className="text-verde-vivo hover:text-dorado transition-colors underline underline-offset-2">
              {t.paqCta}
            </Link>
          </p>
        </div>
      </section>

      {/* El viaje desde la CDMX con transporte: /precios ya sale en «cuánto cuesta ir desde cdmx». */}
      {locale === "es" && (
        <div className="px-6 pb-20">
          <TarjetaViajeCdmx
            origen="precios"
            titulo="¿Sales de la CDMX? Un solo precio con transporte y hotel"
            className="max-w-5xl mx-auto"
          />
        </div>
      )}

      {/* ── QUÉ INCLUYE ── */}
      <section className="px-6 pb-20">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-verde-selva/30 bg-verde-profundo/30 p-7">
            <h2 className="font-cormorant font-light text-crema text-2xl mb-4">{t.incluyeTitulo}</h2>
            <ul className="space-y-2 font-dm text-sm text-crema/75">
              {t.incluyeItems.map((item) => (
                <li key={item}>✓ {item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 p-7">
            <h2 className="font-cormorant font-light text-crema text-2xl mb-4">{t.noIncluyeTitulo}</h2>
            <ul className="space-y-2 font-dm text-sm text-crema/60">
              {t.noIncluyeItems.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
            <p className="font-dm text-xs text-crema/45 mt-4">
              {t.guiaAntes}
              <Link href={lp("/info-practica")} className="text-verde-vivo hover:text-dorado transition-colors underline underline-offset-2">
                {t.guiaLink}
              </Link>.
            </p>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="px-6 pb-20">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-cormorant font-light text-crema text-3xl mb-8">{t.faqTitulo}</h2>
          <div className="space-y-6">
            {t.faqs.map((f) => (
              <div key={f.q} className="border-b border-white/10 pb-6">
                <h3 className="font-dm font-medium text-crema text-sm mb-2">{f.q}</h3>
                <p className="font-dm text-sm text-crema/65 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="px-6 pb-28 text-center">
        <h2 className="font-cormorant font-light text-crema text-3xl mb-4">{t.ctaTitulo}</h2>
        <p className="text-crema/60 font-dm text-sm mb-8 max-w-xl mx-auto">{t.ctaP}</p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a
            href={waLink(t.waMsg)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl inline-flex items-center gap-2 bg-[#25D366] text-negro font-dm font-bold text-xs tracking-[1.5px] uppercase px-8 py-4 hover:brightness-110 transition-all"
          >
            {t.ctaWa}
          </a>
          <Link
            href={lp("/tours")}
            className="rounded-xl inline-flex items-center gap-2 border border-dorado/60 text-dorado font-dm font-bold text-xs tracking-[1.5px] uppercase px-8 py-4 hover:bg-dorado hover:text-negro transition-all"
          >
            {t.ctaTours}
          </Link>
        </div>
      </section>
    </main>
  );
}
