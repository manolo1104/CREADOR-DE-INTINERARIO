import { PCT_NINO } from "@/lib/ninos";
import type { Locale } from "./config";
import { PAQUETES_DB, HABITACIONES, LOGISTICA, FAQS_PAQUETES, precioVisible, horasDeTour, galeriaPaquete, type Paquete, type Habitacion } from "@/lib/paquetes";
import { TOURS_DB, esPorPersona } from "@/lib/tours";
import { enAuto, enAutobus, distancia } from "@/lib/tiemposDeViaje";
import { GOOGLE_RESENAS } from "@/lib/resenas";
import { ventanaMejorTemporada, fechaInicioTexto } from "@/lib/temporada";
import { localizeTour } from "./localize";

/**
 * Traducciones al inglés de los PAQUETES y de todo lo que los rodea (hotel,
 * cómo llegar, preguntas frecuentes).
 *
 * Mismo criterio que `tours.en.ts` y `destinos.en.ts`: solo los campos de cara
 * al usuario, indexados por slug, y lo que falte cae al español.
 *
 * ⚠️ Los números (precios, noches, días, suplementos, kilómetros, horarios de
 * autobús) NO se traducen: se copian tal cual del español. Ninguna cifra de este
 * archivo es nueva.
 *
 * Las reseñas inventadas por paquete se borraron el 20 nov 2026; antes no se traducían: no estaban en
 * el perfil de Google, y ponerles palabras en la boca en otro idioma no es
 * traducir, es inventar. Desde el 10 nov 2026 en `/en` ni se enseñan: van las
 * reales de la operadora, traducidas y con el original a un toque
 * (`resenasRealesPara` en `resenasReales.en.ts`).
 */

export interface PaqueteTranslation {
  nombre?: string;
  subtitulo?: string;
  duracion?: string;
  precioLabel?: string;
  badge?: string;
  urgencia?: string;
  perfiles?: string[];
  tours?: string[];
  /** En el MISMO orden que el itinerario español. */
  itinerario?: { titulo?: string; descripcion?: string }[];
  eleccionTour?: { titulo?: string; opciones?: { nombre?: string; nota?: string }[] };
  /** En el MISMO orden que las fotos españolas; la ruta no se traduce. */
  galeriaExtra?: { titulo?: string; texto?: string; alt?: string[] };
  incluye?: string[];
  noIncluye?: string[];
  /** En el MISMO orden; el `precio` es una cifra y no se traduce. */
  valor?: string[];
}

const PAQUETES_EN: Record<string, PaqueteTranslation> = {
  "inmersion-huasteca": {
    nombre: "Huasteca Immersion",
    subtitulo: "The highest waterfall and the strangest garden, in three days",
    duracion: "3 days / 2 nights",
    precioLabel: "per couple",
    badge: "New",
    urgencia: "The two routes everyone comes for, in the shortest trip we run",
    perfiles: ["Couples", "First time in the Huasteca", "Easy pace"],
    tours: [
      "Surrealist Route — Edward James, springs, caves and castle (Day 1)",
      "Tamul Expedition — Tamul, Water Cave and Sinkhole (Day 2)",
    ],
    itinerario: [
      { titulo: "Arrival + Surrealist Route", descripcion: `If you arrive on the morning bus we hand over the room early and head out the same day. Edward James' garden, the Huichihuayán springs, the Quilas Cave and the Castillo de la Salud: ${horasDeTour("ruta-surrealista-edward-james", "en")} hours of walking little and looking a lot, all on the Xilitla side.` },
      { titulo: "Tamul Expedition", descripcion: `The big day: a canoe up the canyon until you are facing the 105-metre falls, the Water Cave and, at dusk, the Huahuas sinkhole. ${horasDeTour("expedicion-tamul", "en")} hours, with an early start.` },
      { titulo: "Departure", descripcion: "Breakfast, check-out and the road home." },
    ],
    incluye: [
      "2 nights at Hotel Paraíso Encantado Xilitla, King room with a jungle view",
      "Breakfast on tour days",
      `Full Tamul Expedition tour (${horasDeTour("expedicion-tamul", "en")} hours)`,
      `Full Surrealist Route tour (${horasDeTour("ruta-surrealista-edward-james", "en")} hours)`,
      "Transport from the hotel to the start of each tour and back",
      "NOM-09 SECTUR certified guides",
      "Entrance fees to every site",
      "Safety gear and life jacket",
      "Photography and video of the trip",
    ],
    noIncluye: [
      "Getting to Xilitla (you arrive on your own; see the 'How to get here' section)",
      "Lunches and dinners (breakfast is included)",
      "Mountain-view room (write to us and we will quote the change)",
      "Traveler insurance: optional, MXN $80 per person (just ask when you book)",
      "Tips and personal expenses",
    ],
    valor: [
      "2 nights at the hotel (2 pax)",
      "Tamul Expedition (2 pax)",
      "Surrealist Route (2 pax)",
    ],
  },
  "gran-huasteca": {
    nombre: "Gran Huasteca Package",
    subtitulo: "The three unmissable routes of the region, in one trip",
    duracion: "4 days / 3 nights",
    precioLabel: "per couple",
    badge: "The big three",
    urgencia: "The three routes people ask for most: Tamul is in 7 out of 10 bookings",
    perfiles: ["Couples", "First time in the Huasteca", "The essentials"],
    tours: [
      "Surrealist Route — Edward James, springs, caves and castle (Day 1)",
      "Tamul Expedition — Tamul, Water Cave and Sinkhole (Day 2)",
      "Cascadas del Meco — Meco, panoramic lookout and El Gran Salto (Day 3)",
    ],
    itinerario: [
      { titulo: "Arrival + Surrealist Route", descripcion: "If you arrive on the morning bus we hand over the room early and head out the same day. This is the route on the Xilitla side — Edward James' garden, the Huichihuayán springs, the Quilas Cave and the Castillo de la Salud — so your arrival day is not spent on the road." },
      { titulo: "Tamul Expedition", descripcion: `The big day: a canoe up the canyon until you are facing the 105-metre falls, the Water Cave on the way back, and the Huahuas sinkhole at dusk, when the parrots pour back in. ${horasDeTour("expedicion-tamul", "en")} hours that end on the best moment of the day.` },
      { titulo: "Cascadas del Meco", descripcion: "We start early on purpose: the water at El Meco is turquoise mid-morning and loses its colour once the sun is high. Panoramic lookout, the pools, and a close at the Cascada del Salto." },
      { titulo: "Departure", descripcion: "Breakfast, check-out and the road home." },
    ],
    incluye: [
      "3 nights at Hotel Paraíso Encantado Xilitla, King room with a jungle view",
      "Breakfast on tour days",
      "Full Surrealist Route tour",
      "Full Tamul Expedition tour",
      "Full Cascadas del Meco tour",
      "Transfers from the hotel to the start of each tour and back",
      "NOM-09 SECTUR certified guides",
      "Entrance fees to every site",
      "Safety gear and life jacket",
      "Photography and video of the trip",
    ],
    noIncluye: [
      "Getting to Xilitla (you arrive on your own; see the 'How to get here' section)",
      "Lunches and dinners (breakfast is included)",
      "Mountain-view room (write to us and we will quote the change)",
      "Traveler insurance: optional, MXN $80 per person (just ask when you book)",
      "Tips and personal expenses",
    ],
    valor: [
      "3 nights at the hotel (2 pax)",
      "Tamul Expedition (2 pax)",
      "Cascadas del Meco (2 pax)",
      "Surrealist Route (2 pax)",
    ],
  },
  "aventura": {
    nombre: "Adventure Package",
    subtitulo: "Rafting, RZR and the waterfall jumps at Micos",
    duracion: "4 days / 3 nights",
    precioLabel: "per couple",
    badge: "Adrenaline",
    urgencia: "Class III rafting and cliff jumps: you need to be fit and comfortable in the water",
    perfiles: ["Adrenaline", "Friends", "Good fitness"],
    tours: [
      "RZR ride — Miradores route, 3 h (Day 1)",
      "Paraíso Escalonado — Minas Viejas, Micos and the Siete Cascadas jump (Day 2)",
      "Rafting on the Tampaón River — Class III rapids (Day 3)",
    ],
    // 🔴 Sin `itinerario`, `localizePaquete` caía al español día por día y
    // /en/paquetes/aventura publicaba «Llegada + RZR por la sierra» en el HTML y
    // en el JSON-LD de una página hreflang="en". Traducido del español de
    // `paquetes.ts`, en su mismo orden y sin añadir nada.
    itinerario: [
      { titulo: "Arrival + RZR through the sierra", descripcion: "The RZR leaves from Xilitla, minutes from the hotel, so it's the only thing that fits on the day you arrive without losing the afternoon on the road. Three hours on the Miradores Route: the highest points of the sierra, Nanacatli Village and jungle as far as the eye can see." },
      { titulo: "Minas Viejas, Micos and the Siete Cascadas jump", descripcion: "The terraces of Minas Viejas in the morning and the seven drops of Micos in the afternoon, where you jump from one pool to the next with a rescue guide in the water. Whether you jump or not is your call at the edge: your place is held either way." },
      { titulo: "Rafting on the Tampaón", descripcion: "Fourteen kilometres of Class III rapids through the Tampaón canyon, including La Tumba, the most technical rapid of the run. You set off early and are back by mid-afternoon, with the evening still ahead so nobody drives off tired." },
      { titulo: "Departure", descripcion: "Breakfast, check-out and the road home." },
    ],
    incluye: [
      "3 nights at Hotel Paraíso Encantado Xilitla, King room with a jungle view",
      "Breakfast on tour days",
      "RZR ride, 3-hour Miradores route (one vehicle for the two of you)",
      "Full Paraíso Escalonado tour",
      "The Siete Cascadas jump at Micos, with a rescue guide in the water",
      "Full Tampaón River rafting, Class III",
      "Transfers from the hotel to the start of each activity and back",
      "NOM-09 SECTUR certified guides",
      "Entrance fees to every site",
      "Safety gear: helmet, life jacket and paddle",
      "Traveler insurance on the RZR and rafting days",
      "Photography and video of the trip",
    ],
    noIncluye: [
      "Getting to Xilitla (you arrive on your own; see the 'How to get here' section)",
      "Lunches and dinners (breakfast is included)",
      "Mountain-view room (write to us and we will quote the change)",
      "Traveler insurance on Minas Viejas and Micos: optional, MXN $80 per person (just ask when you book)",
      "Tips and personal expenses",
    ],
  },
  "odisea-huasteca": {
    nombre: "Huasteca Odyssey",
    subtitulo: "Four tour days without repeating a single place",
    duracion: "5 days / 4 nights",
    precioLabel: "per couple",
    badge: "See it all",
    urgencia: "Four tour days and one suitcase: you sleep in the same hotel every night",
    perfiles: ["See it all", "First time in the Huasteca", "No repeated stops"],
    tours: [
      "Surrealist Route — Edward James, springs, caves and castle (Day 1)",
      "Tamul Expedition — Tamul, Water Cave and Sinkhole (Day 2)",
      "Cascadas del Meco — Meco, panoramic lookout and El Gran Salto (Day 3)",
      "Paraíso Escalonado — Minas Viejas & Cascadas de Micos (Day 4)",
    ],
    // Mismo hueco que en «aventura»: sin esta lista el día por día salía en
    // español en /en/paquetes/odisea-huasteca.
    itinerario: [
      { titulo: "Arrival + Surrealist Route", descripcion: "The route on the Xilitla side, so your arrival day isn't spent on the road: Edward James' garden, the Huichihuayán springs, the Quilas Cave and the Castillo de la Salud." },
      { titulo: "Tamul Expedition", descripcion: "A canoe up the canyon until you are facing the 105-metre falls, the Water Cave on the way back, and the Huahuas sinkhole at dusk, when the parrots pour back in." },
      { titulo: "Cascadas del Meco", descripcion: "We start early on purpose: the water at El Meco is turquoise mid-morning and loses its colour once the sun is high. Panoramic lookout, the pools, and a close at the Cascada del Salto." },
      { titulo: "Minas Viejas and Cascadas de Micos", descripcion: "The calm-water day to close the trip: the terraces of Minas Viejas, natural steps with a pool on every level, and the seven drops of Micos." },
      { titulo: "Departure", descripcion: "Breakfast, check-out and the road home." },
    ],
    incluye: [
      "4 nights at Hotel Paraíso Encantado Xilitla, King room with a jungle view",
      "Breakfast on tour days",
      "Full Surrealist Route tour",
      "Full Tamul Expedition tour",
      "Full Cascadas del Meco tour",
      "Full Paraíso Escalonado tour",
      "Transfers from the hotel to the start of each tour and back",
      "NOM-09 SECTUR certified guides",
      "Entrance fees to every site",
      "Safety gear and life jacket",
      "Photography and video of every tour",
    ],
    noIncluye: [
      "Getting to Xilitla (you arrive on your own; see the 'How to get here' section)",
      "Lunches and dinners (breakfast is included)",
      "Mountain-view room (write to us and we will quote the change)",
      "Traveler insurance: optional, MXN $80 per person (just ask when you book)",
      "Tips and personal expenses",
    ],
  },
};

/** Superpone el inglés sobre el paquete español (fallback a ES campo por campo). */
export function localizePaquete(p: Paquete, locale: Locale): Paquete {
  if (locale === "es") return p;
  const t = PAQUETES_EN[p.slug];
  if (!t) return p;
  return {
    ...p,
    nombre: t.nombre ?? p.nombre,
    subtitulo: t.subtitulo ?? p.subtitulo,
    duracion: t.duracion ?? p.duracion,
    precioLabel: t.precioLabel ?? p.precioLabel,
    badge: t.badge ?? p.badge,
    urgencia: t.urgencia ?? p.urgencia,
    perfiles: t.perfiles ?? p.perfiles,
    tours: t.tours ?? p.tours,
    itinerario: t.itinerario
      ? p.itinerario.map((d, i) => ({
          ...d,
          titulo: t.itinerario![i]?.titulo ?? d.titulo,
          descripcion: t.itinerario![i]?.descripcion ?? d.descripcion,
        }))
      : p.itinerario,
    galeriaExtra: t.galeriaExtra && p.galeriaExtra
      ? {
          ...p.galeriaExtra,
          titulo: t.galeriaExtra.titulo ?? p.galeriaExtra.titulo,
          texto:  t.galeriaExtra.texto  ?? p.galeriaExtra.texto,
          fotos:  p.galeriaExtra.fotos.map((f, i) => ({
            ...f,
            alt: t.galeriaExtra!.alt?.[i] ?? f.alt,
          })),
        }
      : p.galeriaExtra,
    // El día que el cliente elige (el 4.º en la Odisea, los cuatro recorridos
    // de Tu Huasteca) decide a dónde va: si sale en español, elige a ciegas.
    eleccionTour: t.eleccionTour && p.eleccionTour
      ? {
          ...p.eleccionTour,
          titulo: t.eleccionTour.titulo ?? p.eleccionTour.titulo,
          opciones: p.eleccionTour.opciones.map((o, i) => ({
            ...o,
            nombre: t.eleccionTour!.opciones?.[i]?.nombre ?? o.nombre,
            nota: t.eleccionTour!.opciones?.[i]?.nota ?? o.nota,
          })),
        }
      : p.eleccionTour,
    incluye: t.incluye ?? p.incluye,
    noIncluye: t.noIncluye ?? p.noIncluye,
    // Solo se traduce la etiqueta; el importe es una cifra.
    valor: t.valor ? p.valor.map((v, i) => ({ ...v, item: t.valor![i] ?? v.item })) : p.valor,
  };
}

export function getLocalizedPaquetes(locale: Locale): Paquete[] {
  return PAQUETES_DB.map((p) => localizePaquete(p, locale));
}

/**
 * `galeriaPaquete` con los alt en el idioma de la página.
 *
 * 🔴 Por qué (10 nov 2026): `galeriaPaquete` lee los alt de `TOURS_DB`, que
 * están en español, y /en/paquetes los enseñaba tal cual («Cascada del Meco —
 * panga con viajeros…», «Huasteca Immersion, parada 2 de 9»). Aquí se busca
 * la MISMA foto en la galería traducida (`tours.en.ts`, vía `localizeTour`);
 * si no está, el alt genérico va en inglés. En español devuelve lo mismo que
 * `galeriaPaquete`, sin tocar nada.
 *
 * `p` puede venir ya localizado: de él solo se leen `itinerario`, `imagen` y
 * `nombre`, y los dos primeros no se traducen.
 */
export function galeriaPaqueteLocalizada(p: Paquete, locale: Locale): { src: string; alt?: string }[] {
  const fotos = galeriaPaquete(p);
  if (locale === "es") return fotos;
  const altTraducido = new Map<string, string>();
  for (const t of TOURS_DB) {
    const traducidas = localizeTour(t, locale).gallery ?? [];
    // Solo los alt que de verdad cambiaron: si a un tour le falta su
    // traducción, `localizeTour` devuelve el español y no sirve aquí.
    (t.gallery ?? []).forEach((g, i) => {
      const en = traducidas[i]?.alt;
      if (en && en !== g.alt && !altTraducido.has(g.src)) altTraducido.set(g.src, en);
    });
  }
  return fotos.map((f, i) => ({
    src: f.src,
    alt: altTraducido.get(f.src) ?? `${p.nombre}, stop ${i + 1} of ${fotos.length}`,
  }));
}

// ── Hotel ───────────────────────────────────────────────────────────────────

const HABITACIONES_EN: Record<string, { descripcion: string; vista: string }> = {
  "orquideas-2": {
    descripcion: "One of our most requested rooms: quiet and wrapped in the hotel's greenery.",
    vista: "Jungle / garden",
  },
  "bromelias-1": {
    descripcion: "A comfortable room with the jungle feel that defines Paraíso Encantado.",
    vista: "Jungle / garden",
  },
  "lirios-2": {
    descripcion: "A bright, welcoming space to rest after a day of tours.",
    vista: "Jungle / garden",
  },
  "flor-de-liz-2": {
    descripcion: "A terrace looking over the town and a private outdoor spa — the same features as the Jungla.",
    vista: "Mountain",
  },
  jungla: {
    descripcion: "A suite with a private terrace, a straight view of the mountain and an outdoor spa pool — the favorite for waking up to the sierra.",
    vista: "Mountain",
  },
};

/** El NOMBRE de la habitación no se traduce: así la conoce el hotel y así llega la reserva al equipo. */
export function getLocalizedHabitaciones(locale: Locale): Habitacion[] {
  if (locale === "es") return HABITACIONES;
  return HABITACIONES.map((h) => ({ ...h, ...(HABITACIONES_EN[h.id] ?? {}) }));
}

// ── Cómo llegar ─────────────────────────────────────────────────────────────

const LOGISTICA_EN = {
  nota: "Public transport times and fares are approximate and change with the season — confirm them when you book.",
  modos: [
    {
      titulo: "By car",
      puntos: [
        `From Mexico City: ${enAuto("cdmx", "xilitla", true)} (about ${distancia("cdmx", "xilitla", true)}).`,
        "From the city of San Luis Potosí: ~5 hours.",
        "The approach to Xilitla is a mountain road with tight bends and fog: we recommend driving in daylight, slowly and with a full tank.",
      ],
    },
    {
      titulo: "By plane",
      puntos: [
        `The most practical airport is Tampico (TAM): ${enAuto("tampico", "xilitla", true)} to Xilitla and ${enAuto("tampico", "valles", true)} to Ciudad Valles.`,
        `Alternatives: San Luis Potosí (${enAuto("san-luis-potosi", "xilitla", true)}), Querétaro (via Jalpan) or Mexico City / AIFA (further away).`,
        "From the airport it's best to rent a car or take a private transfer, since the buses leave from city terminals, not the airport.",
      ],
    },
    {
      titulo: "By bus",
      puntos: [
        "From Mexico City there's an overnight departure from the Terminal Central del Norte at around 10:15 PM (Servicios Coordinados, Transportes Frontera and ETN).",
        `It reaches Xilitla in the morning (about 6:30 AM); the trip takes ${enAutobus("cdmx", "xilitla", true)}. Fares are roughly $520 MXN to $900 MXN per person.`,
        "If you arrive on that morning bus, we can start the first tour that same day.",
      ],
    },
  ],
  intra:
    "Once you're in the area, our transport takes you from the hotel to the start of each tour and back. For reference: Xilitla is ~40 min from Aquismón and ~1 h 30 from Ciudad Valles; Ciudad Valles is ~50 min from Tamasopo.",
};

export function getLocalizedLogistica(locale: Locale): typeof LOGISTICA {
  if (locale === "es") return LOGISTICA;
  return {
    nota: LOGISTICA_EN.nota,
    // `id` e `icon` se conservan: son claves de código, no texto.
    modos: LOGISTICA.modos.map((m, i) => ({ ...m, ...(LOGISTICA_EN.modos[i] ?? {}) })),
    intra: LOGISTICA_EN.intra,
  };
}

// ── Preguntas frecuentes ────────────────────────────────────────────────────

/**
 * Cifras para las preguntas frecuentes y la introducción: TODAS se calculan
 * desde `PAQUETES_DB` y `TOURS_DB`. Ninguna se escribe a mano, porque una
 * respuesta que cita un precio es justo la que envejece sin que nadie se entere
 * —y es la que copian los buscadores de IA.
 */
export function formatoMXN(n: number, locale: Locale): string {
  return `$${n.toLocaleString(locale === "en" ? "en-US" : "es-MX")}`;
}

const PAQ_ORDENADOS = [...PAQUETES_DB].sort((a, b) => a.dias - b.dias);
const PAQ_CORTO = PAQ_ORDENADOS[0];
const PAQ_LARGO = PAQ_ORDENADOS[PAQ_ORDENADOS.length - 1];
/**
 * El catálogo YA NO se ordena por duración sino por quién viaja, así que el más
 * barato no tiene por qué ser el más corto: se busca por precio, no por
 * posición. Hoy coinciden; el día que dejen de coincidir, el texto sigue bien.
 *
 * 🔴 Se compara por `precioVisible`, que es la cifra ANUNCIADA, no por
 * `p.precio`, que es el total de la pareja. Mezclarlos ordena peras con
 * manzanas: por `precio` el más barato sería la Luna de Miel ($9.800 por
 * pareja) cuando en pantalla el más barato es el Familiar ($6.250 por persona).
 */
const PAQ_BARATO = [...PAQUETES_DB].sort((a, b) => precioVisible(a) - precioVisible(b))[0];
/**
 * Los tours que se cobran por cabeza. Con `esPorPersona` y no con
 * `!== "vehiculo"`: así se colaba la tarifa de GRUPO del Edén y la FAQ decía
 * que un tour de un día costaba hasta $2,990 "por persona".
 */
//
// 🔴 Funciones y no constantes: `t.precio` es un getter que vale la promo hasta
// el 29 oct y el de lista después, y una constante de módulo se evalúa UNA vez
// al arrancar el servidor (Railway corre un proceso largo). Desde el 30 oct las
// FAQ y la meta de /paquetes habrían seguido anunciando la promo.
const preciosTourPersona = () => TOURS_DB.filter(esPorPersona).map((t) => t.precio);
const tourMin = () => Math.min(...preciosTourPersona());
const tourMax = () => Math.max(...preciosTourPersona());
/**
 * La cifra que se ANUNCIA del más barato. `precioVisible` ya divide entre dos
 * cuando el paquete se vende por persona, así que aquí no se vuelve a dividir:
 * hacerlo enseñaría la mitad de la mitad.
 */
const visibleBarato = () => precioVisible(PAQ_BARATO);

/**
 * Los tours de un día con política de cancelación PROPIA (hoy, el Edén, que no
 * reembolsa), para la respuesta de cambio de fecha.
 *
 * 🔴 Esa respuesta atribuía a «los tours de un día» el reembolso del 100 % sin
 * excepción, y el Edén es un tour de un día. Hoy ningún paquete lo lleva, así
 * que basta con nombrarlo y mandar a su ficha, que publica su política (el
 * campo `cancelacion` del catálogo) en vez de copiarla aquí.
 */
function excepcionCancelacion(locale: Locale): string {
  return TOURS_DB.filter((t) => t.cancelacion)
    .map((t) => {
      const nombre = localizeTour(t, locale).nombre.split("—")[0].trim();
      return locale === "en"
        ? ` The exception is ${nombre}, which has its own policy, published on its page.`
        : ` La excepción es ${nombre}, que tiene su propia política, publicada en su ficha.`;
    })
    .join("");
}

/**
 * Un renglón por paquete con lo que dice `PAQUETES_DB`: nombre, duración y
 * precio, en el idioma que toque. Sin artículo delante, para que valga tanto
 * para "Paquete Familiar" como para "Aventura Extrema".
 */
function fichaPaquete(p: Paquete, locale: Locale, conSubtitulo = false): string {
  const l = localizePaquete(p, locale);
  const ficha = `${l.nombre} (${l.duracion}, ${formatoMXN(precioVisible(p), locale)} MXN ${l.precioLabel})`;
  return conSubtitulo ? `${ficha}: ${l.subtitulo}` : ficha;
}

/**
 * La etiqueta del paquete ya traducida («por persona» / «per person»).
 *
 * Va SIEMPRE pegada a `precioVisible()`: escribir «por persona» a mano al lado
 * de una cifra anunciaría el doble el día que un paquete cambie de régimen.
 */
function etiquetaPrecio(p: Paquete, locale: Locale): string {
  return localizePaquete(p, locale).precioLabel;
}

/** "a, b y c" · "a, b and c", en el idioma que toque. */
function listaY(xs: string[], locale: Locale): string {
  return new Intl.ListFormat(locale === "en" ? "en-US" : "es-MX", { type: "conjunction" }).format(xs);
}

/**
 * Cómo se ANUNCIAN los precios, leído de `precioPorPersona` en vez de afirmarlo
 * a mano.
 *
 * 🔴 Estaba escrito: «casi todos por persona; la excepción es la Luna de
 * Miel». La Luna de Miel se retiró el 24 sep 2026 y los cuatro paquetes que
 * quedan se anuncian por pareja, así que la frase era falsa en sus dos mitades
 * —en la meta description, en la FAQ y dentro del JSON-LD de FAQPage—. Armada
 * desde el catálogo, se corrige sola el día que cambie un paquete.
 */
const PAQ_POR_PERSONA = PAQUETES_DB.filter((p) => p.precioPorPersona);
const PAQ_POR_PAREJA  = PAQUETES_DB.filter((p) => !p.precioPorPersona);

function respuestaUnidad(locale: Locale): string {
  const en = locale === "en";
  const nombres = (ps: Paquete[]) => listaY(ps.map((p) => localizePaquete(p, locale).nombre), locale);
  const cola = en
    ? "If more people or kids are coming, you pick how many when booking (up to 12) and the price is worked out for you; for larger groups, message us on WhatsApp."
    : "Si van más personas o niños, al reservar eliges cuántos van (hasta 12) y el precio se calcula solo; para grupos más grandes escríbenos por WhatsApp.";
  if (PAQ_POR_PERSONA.length === 0) {
    return en
      ? `Per couple: each package's figure is the total for two people sharing a room. ${cola}`
      : `Por pareja: la cifra de cada paquete es el total para dos personas que comparten habitación. ${cola}`;
  }
  if (PAQ_POR_PAREJA.length === 0) {
    return en
      ? `Per person: the figure on the card is what one traveller pays, with two people sharing a room. ${cola}`
      : `Por persona: la cifra que ves en la tarjeta es lo que paga un viajero, con dos personas compartiendo habitación. ${cola}`;
  }
  const n = PAQ_POR_PAREJA.length;
  return en
    ? `Most are advertised per person: the figure on the card is what one traveller pays, with two people sharing a room. The exception is ${nombres(PAQ_POR_PAREJA)}, sold per couple. ${cola}`
    : `Casi todos se anuncian por persona: la cifra que ves en la tarjeta es lo que paga un viajero, con dos personas compartiendo habitación. La excepción es ${nombres(PAQ_POR_PAREJA)}, que se vende${n > 1 ? "n" : ""} por pareja. ${cola}`;
}

/**
 * El primer candidato que cabe en `max` caracteres; si ninguno, el último.
 *
 * Los títulos y las metas se arman de mayor a menor en vez de recortarse: un
 * corte a media palabra ("…desayunos, transporte l…") es justo lo que Google
 * enseña cuando la meta se pasa de largo, y una frase a medias no la cita nadie.
 */
function primeroQueQuepa(candidatos: string[], max: number): string {
  return candidatos.find((c) => c.length <= max) ?? candidatos[candidatos.length - 1];
}

/** Los paquetes que no son ni el más barato ni el más largo. */
const PAQ_INTERMEDIOS = PAQUETES_DB.filter((p) => p.slug !== PAQ_BARATO.slug && p.slug !== PAQ_LARGO.slug);

/**
 * Las FAQ decían «hay uno para familias, uno de cuerda y rápidos, uno que
 * armas tú…»: eran los cinco de la línea vieja. Lo que dependa de cómo es un
 * paquete se pregunta al catálogo, no se describe de memoria.
 */
const DIA1_ES_TOUR   = PAQUETES_DB.every((p) => p.itinerario[0]?.tipo === "tour");
const HAY_A_LA_CARTA = PAQUETES_DB.some((p) => p.eleccionTour && p.eleccionTour.dia === undefined);

/**
 * Las preguntas que la gente sí escribe en Google y que esta página no
 * contestaba: cuánto cuesta el viaje, cuántos días hacen falta, los menores, el
 * cambio de fecha y en qué se diferencia del tour suelto.
 *
 * ⚠️ NO se publica ninguna cifra de ahorro frente a comprar suelto. La cuenta
 * que se hizo en su día (precios de `TOURS_DB` × 2 personas + noches a la
 * tarifa de `paquetePricing`, con la 3.ª noche gratis) daba que el paquete
 * salía MÁS CARO que comprado por piezas, y era sobre la línea de paquetes
 * vieja: con la nueva nadie la ha rehecho. Mientras esa cuenta no se rehaga y
 * cuadre, la respuesta dice qué cambia, no cuánto se ahorra.
 *
 * ⚠️ La escalera de cancelación (48 h / 24 h) es la de los TOURS DE UN DÍA: la
 * propia `politica-de-cancelacion` dice que "los paquetes con hospedaje tienen
 * condiciones propias de hotel que te confirmamos al reservar". Por eso la
 * respuesta la atribuye a los tours y no promete esos reembolsos por el
 * paquete: si el sitio dijera lo contrario, hablaría con dos voces.
 *
 * ⚠️ Estas preguntas salen también en /paquetes/[slug], que llama al mismo
 * `getLocalizedFaqs`. Están escritas para leerse en las dos páginas.
 */
function faqsExtra(locale: Locale): { q: string; a: string }[] {
  const m = (n: number) => formatoMXN(n, locale);
  if (locale === "en") {
    return [
      {
        q: "How much does a trip to the Huasteca Potosina cost?",
        a: `An all-inclusive package with hotel starts at ${m(visibleBarato())} MXN ${etiquetaPrecio(PAQ_BARATO, locale)} for ${PAQ_BARATO.dias} days and ${PAQ_BARATO.noches} nights, with lodging, tours, entrance fees, certified guides and breakfasts included. The longest one, ${PAQ_LARGO.dias} days and ${PAQ_LARGO.noches} nights, costs ${m(precioVisible(PAQ_LARGO))} MXN ${etiquetaPrecio(PAQ_LARGO, locale)}. In between sit the rest: ${PAQ_INTERMEDIOS.map((p) => fichaPaquete(p, locale)).join(", ")}. If you only want tours and no lodging, single-day tours run from ${m(tourMin())} MXN to ${m(tourMax())} MXN per person. On top of that you pay your own travel to Xilitla, lunches and dinners, which are not included.`,
      },
      {
        q: "How many days do I need for the Huasteca Potosina?",
        a: `It depends on how much you want to see. These are the packages: ${PAQUETES_DB.map((p) => fichaPaquete(p, locale, true)).join("; ")}. The shortest is ${PAQ_CORTO.dias} days and ${PAQ_CORTO.noches} nights, the longest ${PAQ_LARGO.dias} days and ${PAQ_LARGO.noches} nights${DIA1_ES_TOUR ? `, and none goes below ${PAQ_CORTO.dias} days because the day you arrive already comes with a guided outing of its own` : ""}. In every one of them you sleep at the same hotel in Xilitla, so you unpack once, however long the trip is.`,
      },
      {
        q: "Can I bring children? How much do they pay?",
        a: `Yes. The published package price covers two adults; from the third person on, we add what that person actually uses — a bed and a ticket for each tour. Kids aged 4 to 7 pay ${PCT_NINO} % of each tour ticket, babies 3 and under ride free, and from 8 on they pay as adults — worked out automatically when you book. Up to 4 people sleep in one room; from the fifth on a second room is needed. Groups of more than 12 people we quote by hand on WhatsApp.`,
      },
      {
        q: "Can I change the dates of my package?",
        a: "Date changes are arranged on WhatsApp, and it helps to tell us as soon as you know: a package also holds hotel rooms, so its change and cancellation terms are the hotel's own and we confirm them to you in writing when you book. The policy published on this site covers the one-day tours: cancel 48 hours or more before and you get 100% of what you paid back; between 48 and 24 hours we keep 50%; with less than 24 hours there is no refund, but you can reschedule once at no extra cost within the following 12 months. If we are the ones who cancel — a storm, a weather alert or a site closure — you choose between a 100% refund and rescheduling free of charge." + excepcionCancelacion("en"),
      },
      {
        q: "What is the difference between a package and buying the tours separately?",
        a: `A package puts into a single booking the same guided tours we sell individually, the nights at Hotel Paraíso Encantado in Xilitla, buffet breakfast on tour days and an itinerary already laid out day by day so the tours don't clash${HAY_A_LA_CARTA ? " — laid out with you, in the build-your-own package —" : ","} plus one person coordinating the whole trip. Buying separately, you book and pay for each tour on its own and arrange the hotel yourself, which gives you more freedom over the dates. If you want the two figures side by side for your dates, message us on WhatsApp and we'll do both sums.`,
      },
    ];
  }
  return [
    {
      q: "¿Cuánto cuesta ir a la Huasteca Potosina?",
      a: `Un paquete todo incluido con hotel arranca en ${m(visibleBarato())} MXN ${etiquetaPrecio(PAQ_BARATO, locale)} por ${PAQ_BARATO.dias} días y ${PAQ_BARATO.noches} noches, con hospedaje, tours, entradas, guías certificados y desayunos incluidos. El más largo, de ${PAQ_LARGO.dias} días y ${PAQ_LARGO.noches} noches, cuesta ${m(precioVisible(PAQ_LARGO))} MXN ${etiquetaPrecio(PAQ_LARGO, locale)}. En medio quedan los demás: ${PAQ_INTERMEDIOS.map((p) => fichaPaquete(p, locale)).join(", ")}. Si solo quieres recorridos, sin hospedaje, los tours de un día van de ${m(tourMin())} a ${m(tourMax())} MXN por persona. A eso se suma tu traslado hasta Xilitla, las comidas y las cenas, que no van incluidos.`,
    },
    {
      q: "¿Cuántos días necesito para conocer la Huasteca Potosina?",
      a: `Depende de cuánto quieras ver. Estos son los paquetes: ${PAQUETES_DB.map((p) => fichaPaquete(p, locale, true)).join("; ")}. El más corto son ${PAQ_CORTO.dias} días y ${PAQ_CORTO.noches} noches, el más largo ${PAQ_LARGO.dias} días y ${PAQ_LARGO.noches} noches${DIA1_ES_TOUR ? `, y ninguno baja de ${PAQ_CORTO.dias} días porque el día de llegada ya trae su propio recorrido` : ""}. En todos duermes en el mismo hotel de Xilitla, así que deshaces la maleta una sola vez, dure lo que dure el viaje.`,
    },
    {
      q: "¿Puedo llevar niños? ¿Cuánto pagan los menores?",
      a: `Sí. El precio publicado del paquete cubre a dos adultos; desde la tercera persona se suma lo que de verdad ocupa: su lugar para dormir y un boleto de cada tour. Los niños de 4 a 7 años pagan el ${PCT_NINO} % del boleto de cada recorrido, los bebés de 3 años o menos van gratis y de 8 en adelante pagan como adulto; el descuento se calcula solo al reservar. En una habitación duermen hasta 4 personas; desde la quinta hace falta una segunda habitación. Los grupos de más de 12 personas los cotizamos a mano por WhatsApp.`,
    },
    {
      q: "¿Puedo cambiar la fecha de mi paquete?",
      a: "Los cambios de fecha se piden por WhatsApp y conviene avisarnos en cuanto los sepas: el paquete también aparta habitaciones de hotel, así que sus condiciones de cambio y cancelación son las del hotel y te las confirmamos por escrito al reservar. La política publicada en este sitio cubre los tours de un día: cancelando con 48 horas o más de anticipación te devolvemos el 100 % de lo pagado; entre 48 y 24 horas se retiene el 50 %; con menos de 24 horas no hay reembolso, pero puedes reagendar una vez sin costo dentro de los 12 meses siguientes. Si cancelamos nosotros —por tormenta, alerta meteorológica o cierre del paraje— eliges entre el reembolso del 100 % o reagendar sin costo." + excepcionCancelacion("es"),
    },
    {
      q: "¿En qué se diferencia el paquete de comprar los tours por separado?",
      a: `El paquete reúne en una sola reserva los mismos recorridos guiados que vendemos sueltos, las noches en el Hotel Paraíso Encantado de Xilitla, el desayuno buffet los días de tour y un itinerario ya armado día por día para que los recorridos no se empalmen${HAY_A_LA_CARTA ? " —armado contigo, en el paquete que se elige a la carta—" : ""}, con una sola persona coordinando el viaje completo. Comprando por separado reservas y pagas cada tour por su cuenta y el hotel lo apartas tú, lo que te da más libertad con las fechas. Si quieres las dos cifras lado a lado para tus fechas, escríbenos por WhatsApp y te hacemos las dos cuentas.`,
    },
  ];
}

/**
 * La respuesta española de «¿por persona o por pareja?».
 *
 * 🔴 La de `FAQS_PAQUETES` (en `paquetes.ts`) está escrita a mano, y la unidad
 * de los paquetes ya cambió dos veces (por persona el 12 sep, otra vez por
 * pareja con el catálogo de cuatro del 24 sep). Se sustituye aquí, que es el
 * único sitio por el que pasan las FAQ de los dos idiomas, con la respuesta
 * que arma `respuestaUnidad()` desde el catálogo.
 *
 * Se busca POR SU PREGUNTA, no por su posición: si alguien la reordena o la
 * corrige en el catálogo, el `map` simplemente deja de encontrar nada que
 * cambiar en vez de pisar la respuesta equivocada.
 */
const FAQ_UNIDAD_ES = {
  q: "¿El precio es por persona o por pareja?",
  a: respuestaUnidad("es"),
};

/** `FAQS_PAQUETES` con la unidad del precio ya corregida. */
export const FAQS_PAQUETES_ES = FAQS_PAQUETES.map((f) =>
  f.q === FAQ_UNIDAD_ES.q ? FAQ_UNIDAD_ES : f,
);

/**
 * La respuesta del traslado se arma con los precios reales de `TRASLADOS`, igual
 * que en español: la cifra sale del catálogo, no de aquí.
 */
export function getLocalizedFaqs(
  locale: Locale,
  trasladosTexto: string,
): { q: string; a: string }[] {
  if (locale === "es") return [...FAQS_PAQUETES_ES, ...faqsExtra("es")];
  return [
    {
      q: "Is the price per person or per couple?",
      a: respuestaUnidad("en"),
    },
    {
      q: "How do I get to Xilitla?",
      a: "You can come by car, by plane (Tampico is the most practical airport) or on the overnight bus from Mexico City (Terminal Norte, ~10:15 PM, arriving ~6:30 AM). The 'How to get here' section above explains each option in detail.",
    },
    {
      q: "How do I get to Xilitla from Mexico City?",
      a: "The most practical way is the overnight bus from the Terminal Central del Norte (~10:15 PM, Servicios Coordinados / ETN), which reaches Xilitla around 6:30 AM for about $650 MXN per person. A taxi of roughly $70–80 MXN drops you at the hotel in 7 minutes. Since you arrive at dawn, we give you your room early so you can rest, and your first tour starts that same day: you don't lose Day 1.",
    },
    {
      q: "Can I choose my room?",
      a: "Yes. Hotel Paraíso Encantado has several rooms (Orquídeas, Bromelias, Lirios and Jungla). The jungle-view rooms are included in the price; the Jungla suite, with a mountain view, carries a supplement of $400 MXN per night.",
    },
    {
      q: "Does the price include getting to Xilitla?",
      a: `It isn't included, but we do arrange it separately: we offer private transfers from ${trasladosTexto}. The package price does cover transport from the hotel to the start of each tour and back. If you'd rather make your own way, the 'How to get here' section lists the car, plane and bus options.`,
    },
    {
      q: "How do you confirm availability?",
      a: "When you book you pick your date on the calendar, which already shows each day's availability, and hold it with a 30 % deposit (or pay in full). If you prefer WhatsApp, we confirm the hotel and your dates in under 1 hour.",
    },
    ...faqsExtra("en"),
  ];
}

// ── Interfaz de las páginas /paquetes y /paquetes/[slug] ────────────────────

export interface PaquetesUI {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  ogTitle: string;
  ogDescription: string;
  ogAlt: string;
  breadcrumbInicio: string;
  breadcrumbPaquetes: string;
  productDescripcion: (subtitulo: string, duracion: string) => string;
  // La introducción «Qué es exactamente un paquete» (introEyebrow…introP4) se
  // quitó de la página el 24 sep con el catálogo de cuatro, y sus cadenas se
  // quedaron aquí huérfanas: seguían describiendo la Luna de Miel y un paquete
  // «a la carta» que ya no existen. Se borraron el 28 sep. El HowTo de «cómo
  // llegar desde CDMX» se fue con ellas: Google ya no da resultado enriquecido
  // de HowTo y la sección visible sigue ahí.
  // Hero
  heroEyebrow: string;
  heroH1a: string;
  heroH1b: string;
  heroIntro1: string;
  heroHotel: string;
  heroIntro2: string;
  /** El botón principal del hero: baja al catálogo. */
  heroCta: string;
  /** La salida secundaria del hero: preguntar por WhatsApp. */
  heroCtaWa: string;
  /** El mensaje con el que se abre ese WhatsApp. */
  heroWaMsg: string;
  /** La franja de temporada, justo debajo del hero. */
  bannerTemporada: string;
  bannerTemporadaNota: string;
  googleReviews: string;
  /**
   * «161 reseñas», con el número de `resenas.ts`. La calificación que va al
   * lado la pinta la página con `GOOGLE_RATING`.
   *
   * 🔴 Decía «492 reseñas» con un 4.9 escrito a mano, mientras el JSON-LD de la
   * misma página declaraba 4.7/161. Al lado iba «4.8 · Booking · 180 op.», una
   * cifra sin fuente en ningún archivo (no hay perfil de Booking de Tours): se
   * quitó el 28 sep 2026. Si algún día hay perfil real, lo que falta es el
   * enlace, no un número copiado.
   */
  resenasN: string;
  // Si vienes de CDMX
  cdmxEyebrow: string;
  cdmxH2a: string;
  cdmxH2b: string;
  cdmxIntro: string;
  cdmxPasos: { n: string; t: string; d: string }[];
  cdmxBoletos: string;
  cdmxAutoAvion1: string;
  cdmxComoLlegar: string;
  cdmxAutoAvion2: string;
  // Reseñas
  resenasTitulo: string;
  /** Vacío en español; en inglés dice de dónde salen las reseñas (Google, de la operadora). */
  resenasEnEspanol: string;
  // Nota
  notaWhatsapp: string;
  // Hotel
  hotelEyebrow: string;
  hotelH2: string;
  hotelIntro: string;
  hotelPuntos: string[];
  // FAQ + CTA
  faqTitulo: string;
  faqTituloEm: string;
  ctaH2: string;
  ctaTexto: string;
  ctaBoton: string;
  ctaWa: string;
}

/**
 * La franja de temporada de /paquetes, según el momento del año: la misma
 * ventana y la misma fecha que la banda del inicio (`temporada.ts`).
 *
 * 🔴 Decía «Empieza la mejor temporada» todo el año, también en marzo o en
 * agosto. Por eso es un getter y no un texto fijo: /paquetes se pinta en cada
 * visita (lee `headers()`), así que la franja cambia sola al arrancar la
 * temporada y al terminar.
 */
function textoBannerTemporada(locale: Locale): string {
  const { estado } = ventanaMejorTemporada();
  const fecha = fechaInicioTexto(locale);
  if (locale === "en") {
    if (estado === "dentro") return "We're in the best season to visit the Huasteca";
    if (estado === "cuenta-regresiva") return `The best season to visit the Huasteca starts ${fecha}`;
    return `The best season to visit the Huasteca: ${fecha} through December`;
  }
  if (estado === "dentro") return "Estamos en la mejor temporada para venir a la Huasteca";
  if (estado === "cuenta-regresiva") return `El ${fecha} arranca la mejor temporada para venir a la Huasteca`;
  return `La mejor temporada para venir a la Huasteca: del ${fecha} a diciembre`;
}

/** «3, 4 y 5» / «3, 4 and 5»: las duraciones distintas del catálogo, en orden. */
function DIAS_TITULO(locale: Locale): string {
  const d = Array.from(new Set(PAQUETES_DB.map((p) => p.dias))).sort((a, b) => a - b).map(String);
  if (d.length < 2) return d.join("");
  return `${d.slice(0, -1).join(", ")} ${locale === "en" ? "and" : "y"} ${d[d.length - 1]}`;
}

const UI_ES: PaquetesUI = {
  // Rediseño del 20 nov 2026: los días en el título, que es como se busca
  // («paquetes huasteca potosina 3 días», «4 días»). Salen del catálogo.
  metaTitle: `Paquetes Huasteca Potosina de ${DIAS_TITULO("es")} días con hotel`,
  // Medía 183 y cerraba con «salvo el de Luna de Miel», un paquete retirado.
  // El precio y su unidad salen del catálogo (el más barato, con su etiqueta).
  // 🔴 «Traslados» pegado a los tours y no «transporte» suelto: se leía como
  // transporte desde tu ciudad, y llegar a Xilitla va por tu cuenta (`noIncluye`).
  // Getter: el precio «desde» se lee al pedir la página, no al arrancar.
  get metaDescription() { return primeroQueQuepa([
    `Paquetes de ${PAQ_CORTO.dias} a ${PAQ_LARGO.dias} días en la Huasteca Potosina: tours guiados con traslados, hotel en Xilitla, desayunos y entradas. Desde ${formatoMXN(visibleBarato(), "es")} MXN ${etiquetaPrecio(PAQ_BARATO, "es")}.`,
    `Paquetes de ${PAQ_CORTO.dias} a ${PAQ_LARGO.dias} días en la Huasteca Potosina: tours guiados y hotel en Xilitla. Desde ${formatoMXN(visibleBarato(), "es")} MXN ${etiquetaPrecio(PAQ_BARATO, "es")}.`,
  ], 155); },
  keywords: [
    "paquetes huasteca potosina",
    "paquetes todo incluido huasteca potosina",
    "tour huasteca potosina con hotel",
    "viaje a la huasteca potosina 3 días",
    "paquete xilitla con hospedaje",
  ],
  ogTitle: "Paquetes Todo Incluido — Huasteca Potosina",
  ogDescription: `Tours + Hotel Paraíso Encantado Xilitla. De ${PAQ_CORTO.dias} a ${PAQ_LARGO.dias} días, todo coordinado.`,
  ogAlt: "Paquetes Huasteca Potosina",
  breadcrumbInicio: "Inicio",
  breadcrumbPaquetes: "Paquetes Todo Incluido",
  productDescripcion: (subtitulo, duracion) =>
    `${subtitulo} · ${duracion} · Tours + hotel en Xilitla, todo incluido.`,
  // Las tres cadenas del hero volvieron aquí desde `paquetes/page.tsx`, donde
  // la FASE 1 las dejó en línea porque ese archivo no era suyo: en línea, el
  // español y el inglés se editan por separado y acaban divergiendo.
  heroEyebrow: `✦ Tours + Hotel en Xilitla · De ${PAQ_CORTO.dias} a ${PAQ_LARGO.dias} días`,
  heroH1a: "Paquetes Huasteca Potosina",
  heroH1b: "Todo Incluido",
  heroIntro1:
    `Viajes de ${PAQ_CORTO.dias} a ${PAQ_LARGO.dias} días todo incluido por la Huasteca Potosina: tours guiados, transporte a cada tour y hotel en Xilitla. Te hospedas en el `,
  heroHotel: "Hotel Paraíso Encantado Xilitla",
  heroIntro2: ". Tú solo te preocupas por llegar; del resto nos encargamos nosotros.",
  heroCta: "Ver los paquetes",
  heroCtaWa: "Preguntar por WhatsApp",
  heroWaMsg: "Hola, estoy viendo los paquetes de la Huasteca. ¿Me ayudas a elegir el que me conviene?",
  get bannerTemporada() { return textoBannerTemporada("es"); },
  bannerTemporadaNota:
    "Aparta en línea con el 30 % (o paga todo), o escríbenos por WhatsApp y te confirmamos el hotel en menos de 1 hora.",
  googleReviews: "Google Reviews",
  resenasN: `${GOOGLE_RESENAS} reseñas`,
  cdmxEyebrow: "Si vienes de CDMX",
  cdmxH2a: "Llegas de noche y ",
  cdmxH2b: "tu tour empieza el Día 1",
  cdmxIntro:
    "Con el autobús nocturno desde la Ciudad de México aprovechas el primer día completo: llegas al amanecer, descansas en el hotel y esa misma mañana sales a tu primer tour.",
  cdmxPasos: [
    { n: "1", t: "Autobús nocturno", d: "Sales de la Terminal Central del Norte alrededor de las 10:15 PM (Servicios Coordinados / ETN). Aprox. $650 por persona." },
    { n: "2", t: "Amaneces en Xilitla", d: "Llegas a la central de Xilitla cerca de las 6:30 AM. Un taxi de $70–80 te deja en el hotel en unos 7 minutos." },
    { n: "3", t: "Descansas al llegar", d: "Te entregamos la habitación temprano para que duermas un rato antes de salir. El desayuno ya va incluido en tu tour." },
    { n: "4", t: "Tour completo el Día 1", d: "Esa misma mañana pasa por ti nuestra camioneta y arranca tu primer tour. No pierdes el día de llegada." },
  ],
  cdmxBoletos: "Comprar boletos de autobús →",
  cdmxAutoAvion1: "¿Vienes en auto o avión? En cada paquete tienes la sección ",
  cdmxComoLlegar: "Cómo llegar",
  cdmxAutoAvion2: " con todas las opciones.",
  resenasTitulo: "Lo que dicen quienes ya vivieron la experiencia",
  resenasEnEspanol: "",
  notaWhatsapp:
    "Aparta en línea con el 30 % (o paga todo), o escríbenos por WhatsApp y te confirmamos el hotel en menos de 1 hora.",
  hotelEyebrow: "El hotel de los paquetes",
  hotelH2: "Hotel Paraíso Encantado ",
  hotelIntro:
    "Ubicado a minutos del Jardín Surrealista de Edward James en Xilitla, Pueblo Mágico. Habitaciones con vista a la selva, desayunos con platillos típicos y la mejor base para explorar la Huasteca Potosina.",
  hotelPuntos: [
    "Vista a la selva tropical",
    "Desayunos con platillos típicos",
    "5 min del Jardín de Edward James",
  ],
  faqTitulo: "Preguntas ",
  faqTituloEm: "frecuentes",
  ctaH2: "¿No encuentras el paquete ideal?",
  ctaTexto:
    "Armamos el itinerario exacto que necesitas. Escríbenos y en menos de 1 hora tienes tu propuesta.",
  ctaBoton: "Armar paquete personalizado →",
  ctaWa: "Hola, quisiera un paquete personalizado de tours + hotel en la Huasteca Potosina. ¿Me pueden ayudar?",
};

const UI_EN: PaquetesUI = {
  metaTitle: `Huasteca Potosina Packages: ${DIAS_TITULO("en")}-Day Trips with Hotel`,
  // Getter: el precio «desde» se lee al pedir la página, no al arrancar.
  get metaDescription() { return primeroQueQuepa([
    `${PAQ_CORTO.dias}- to ${PAQ_LARGO.dias}-day Huasteca Potosina packages: guided tours with transfers, a hotel in Xilitla, breakfasts and entrance fees. From ${formatoMXN(visibleBarato(), "en")} MXN ${etiquetaPrecio(PAQ_BARATO, "en")}.`,
    `${PAQ_CORTO.dias}- to ${PAQ_LARGO.dias}-day Huasteca Potosina packages: guided tours and a hotel in Xilitla. From ${formatoMXN(visibleBarato(), "en")} MXN ${etiquetaPrecio(PAQ_BARATO, "en")}.`,
  ], 155); },
  keywords: [
    "huasteca potosina packages",
    "all inclusive huasteca potosina",
    "huasteca potosina tour with hotel",
    "3 day trip to huasteca potosina",
    "xilitla package with accommodation",
  ],
  ogTitle: "All-Inclusive Packages — Huasteca Potosina",
  ogDescription: `Tours + Hotel Paraíso Encantado Xilitla. ${PAQ_CORTO.dias} to ${PAQ_LARGO.dias} days, all arranged.`,
  ogAlt: "Huasteca Potosina Packages",
  breadcrumbInicio: "Home",
  breadcrumbPaquetes: "All-Inclusive Packages",
  productDescripcion: (subtitulo, duracion) =>
    `${subtitulo} · ${duracion} · Tours + hotel in Xilitla, all inclusive.`,
  heroEyebrow: `✦ Tours + Hotel in Xilitla · ${PAQ_CORTO.dias} to ${PAQ_LARGO.dias} days`,
  heroH1a: "Huasteca Potosina Packages",
  heroH1b: "All Inclusive",
  heroIntro1:
    `All-inclusive ${PAQ_CORTO.dias}-to-${PAQ_LARGO.dias}-day trips through the Huasteca Potosina: guided tours, transport to every tour and a hotel in Xilitla. You stay at the `,
  heroHotel: "Hotel Paraíso Encantado Xilitla",
  heroIntro2: ". All you have to worry about is getting here; we take care of the rest.",
  heroCta: "See the packages",
  heroCtaWa: "Ask on WhatsApp",
  heroWaMsg: "Hi, I'm looking at your Huasteca packages. Could you help me pick the right one?",
  get bannerTemporada() { return textoBannerTemporada("en"); },
  bannerTemporadaNota:
    "Book online with a 30 % deposit (or pay in full), or message us on WhatsApp and we'll confirm the hotel in under an hour.",
  googleReviews: "Google Reviews",
  resenasN: `${GOOGLE_RESENAS} reviews`,
  cdmxEyebrow: "Coming from Mexico City",
  cdmxH2a: "You arrive at night and ",
  cdmxH2b: "your tour starts on Day 1",
  cdmxIntro:
    "With the overnight bus from Mexico City you get a full first day: you arrive at dawn, rest at the hotel and set off on your first tour that same morning.",
  cdmxPasos: [
    { n: "1", t: "Overnight bus", d: "You leave the Terminal Central del Norte at around 10:15 PM (Servicios Coordinados / ETN). Roughly $650 MXN per person." },
    { n: "2", t: "You wake up in Xilitla", d: "You reach the Xilitla bus station around 6:30 AM. A taxi of about $70–80 MXN drops you at the hotel in some 7 minutes." },
    { n: "3", t: "You rest on arrival", d: "We give you your room early so you can sleep for a while before heading out. Breakfast is already included in your tour." },
    { n: "4", t: "A full tour on Day 1", d: "That same morning our van picks you up and your first tour begins. You don't lose your arrival day." },
  ],
  cdmxBoletos: "Buy bus tickets →",
  cdmxAutoAvion1: "Coming by car or plane? Every package has a ",
  cdmxComoLlegar: "How to get here",
  cdmxAutoAvion2: " section with all the options.",
  // 🔴 En inglés las citas son las REALES de Google (de la operadora, no de un
  // paquete en concreto), traducidas: el título y la nota lo dicen tal cual.
  resenasTitulo: "What travelers say on Google",
  resenasEnEspanol: "Reviews of our tours in general, translated from Spanish.",
  notaWhatsapp:
    "Book online with a 30 % deposit (or pay in full), or message us on WhatsApp and we'll confirm the hotel in under an hour.",
  hotelEyebrow: "The hotel behind the packages",
  hotelH2: "Hotel Paraíso Encantado ",
  hotelIntro:
    "Minutes from Edward James's Surrealist Garden in Xilitla, a Pueblo Mágico. Rooms looking out over the jungle, breakfasts with regional dishes and the best base for exploring the Huasteca Potosina.",
  hotelPuntos: [
    "Rainforest views",
    "Breakfasts with regional dishes",
    "5 min from Edward James's Garden",
  ],
  faqTitulo: "Frequently asked ",
  faqTituloEm: "questions",
  ctaH2: "Can't find the right package?",
  ctaTexto:
    "We'll build the exact itinerary you need. Message us and you'll have your proposal in under an hour.",
  ctaBoton: "Build a custom package →",
  ctaWa: "Hi, I'd like a custom package of tours + hotel in the Huasteca Potosina. Can you help?",
};

export function getPaquetesUI(locale: Locale): PaquetesUI {
  return locale === "en" ? UI_EN : UI_ES;
}

// ── Interfaz de las tarjetas (PaquetesInteractivo) ──────────────────────────
//
// El quiz de «elige noches y vibra» se fue con la línea vieja: preguntaba por
// 2, 3 o 4 noches para recomendar uno de los tres paquetes de entonces, y los
// cinco de ahora se eligen por viajero, no por duración. Sus cadenas
// (quizEyebrow, nochesOpts, vibeOpts, tuRecomendado…) se borraron aquí porque
// ya no las pide nadie: `PaquetesInteractivo.tsx` no las usa.

export interface PaquetesInteractivoUI {
  toursIncluidos: string;
  queIncluye: string;
  verDesglose: string;
  valorTotal: string;
  precioPaquete: string;
  verDiaPorDia: string;
  reservaFlexible: string;
  /** Lo que se ahorra frente a armar el mismo viaje por su cuenta. */
  ahorroBadge: (monto: string) => string;
  ahorroDetalle: (suelto: string) => string;
  /** Mover el catálogo y las fotos. Van como etiqueta accesible. */
  catalogoAnterior: string;
  catalogoSiguiente: string;
  fotoAnterior: string;
  fotoSiguiente: string;
  reservarLabel: string;
  waPaquete: (nombre: string, precio: string) => string;
}

const INT_ES: PaquetesInteractivoUI = {
  toursIncluidos: "Tours incluidos",
  queIncluye: "Qué incluye",
  verDesglose: "Ver desglose de valor incluido",
  valorTotal: "Valor total",
  precioPaquete: "Precio paquete",
  verDiaPorDia: "Ver el paquete día por día →",
  reservaFlexible: "Te confirmamos disponibilidad antes de pedirte nada. Cancelación flexible.",
  ahorroBadge: (monto) => `Ahorras ${monto}`,
  ahorroDetalle: (suelto) => `Armándolo por tu cuenta: ${suelto}`,
  catalogoAnterior: "Ver el paquete anterior",
  catalogoSiguiente: "Ver el paquete siguiente",
  fotoAnterior: "Foto anterior",
  fotoSiguiente: "Foto siguiente",
  reservarLabel: "Reservar:",
  waPaquete: (nombre, precio) => `Hola, me interesa el ${nombre} (${precio} MXN). ¿Tienen disponibilidad?`,
};

const INT_EN: PaquetesInteractivoUI = {
  toursIncluidos: "Tours included",
  queIncluye: "What's included",
  verDesglose: "See the value breakdown",
  valorTotal: "Total value",
  precioPaquete: "Package price",
  verDiaPorDia: "See the package day by day →",
  reservaFlexible: "We confirm availability before asking you for anything. Flexible cancellation.",
  // 🔴 «MXN» pegado: el importe llega como «$1,510» y en inglés se lee en
  // dólares. `ahorroDetalle` no lo lleva porque la tarjeta ya se lo pone.
  ahorroBadge: (monto) => `You save ${monto} MXN`,
  ahorroDetalle: (suelto) => `Booking it yourself: ${suelto}`,
  catalogoAnterior: "Previous package",
  catalogoSiguiente: "Next package",
  fotoAnterior: "Previous photo",
  fotoSiguiente: "Next photo",
  reservarLabel: "Book:",
  waPaquete: (nombre, precio) => `Hi, I'm interested in the ${nombre} (${precio} MXN). Do you have availability?`,
};

export function getPaquetesInteractivoUI(locale: Locale): PaquetesInteractivoUI {
  return locale === "en" ? INT_EN : INT_ES;
}

// ── Interfaz de la ficha /paquetes/[slug] ──────────────────────────────────

export interface PaqueteDetalleUI {
  noEncontrado: string;
  /** ≤60: con el sufijo completo «Inmersión Huasteca» medía 62 y Google lo cortaba. */
  metaTitle: (nombre: string, duracion: string) => string;
  /**
   * ≤155 y terminando en frase. Medía 240-260: Google la cortaba a media
   * palabra y lo que se veía nunca llegaba al precio. `precio` llega armado
   * con su unidad («$8,699 MXN por pareja»), igual que en el mensaje de WhatsApp.
   */
  metaDescription: (nombre: string, subtitulo: string, duracion: string, precio: string) => string;
  keywords: (nombre: string, dias: number) => string[];
  ogTitle: (nombre: string) => string;
  ogDescription: (duracion: string, subtitulo: string) => string;
  ogAlt: (nombre: string) => string;
  schemaDescripcion: (subtitulo: string, duracion: string) => string;
  offerDescripcion: (precioLabel: string, duracion: string) => string;
  breadcrumbInicio: string;
  breadcrumbPaquetes: string;
  todosLosPaquetes: string;
  ahorras: (monto: string) => string;
  reservarWhatsapp: string;
  waMsg: (nombre: string, duracion: string, precio: string) => string;
  planCompleto: string;
  itinerarioTitulo: string;
  /** Catálogo de recorridos elegibles, en el paquete a la carta. */
  eligeTitulo: string;
  eligeSub: (cuantos: number, total: number) => string;
  eligeHoras: (horas: string) => string;
  llegada: string;
  salida: string;
  diaN: (n: number) => string;
  verTourCompleto: string;
  /** Para un día que visita un lugar suelto, no un recorrido del catálogo. */
  verDestino: string;
  queIncluye: string;
  noIncluye: string;
  tuHospedaje: string;
  hotelTitulo: string;
  hotelIntro: string;
  habitacionAlt: (nombre: string) => string;
  incluida: string;
  porNoche: (monto: number) => string;
  vista: string;
  notaJungla1: string;
  /** Cuando el paquete ya trae la suite de montaña, no hay suplemento que anunciar. */
  notaJunglaIncluida: (habitacion: string) => string;
  /** Cuando la habitación no se elige: viene puesta, y detrás hay un reemplazo. */
  hotelIntroAsignada: (habitacion: string) => string;
  habitacionTuya: string;
  /** Etiqueta del botón que abre la galería del cuarto. */
  verFotos: string;
  habitacionReemplazo: string;
  notaReemplazo: (habitacion: string, alternativa: string) => string;
  notaJunglaHab: string;
  notaJungla2: string;
  notaJunglaPrecio: string;
  notaJungla3: string;
  comoLlegar: string;
  logisticaTitulo: string;
  yaEnLaZona: string;
  reservaTu: (nombre: string) => string;
  sinPagoAnticipado: string;
  loQuePagarias: string;
  valorPorSeparado: string;
  precioDelPaquete: string;
  precioPorPareja: string;
  ahorrasCorto: (monto: string) => string;
  resenasTitulo: string;
  resenasEnEspanol: string;
  faqTitulo: string;
  faqTituloEm: string;
  ctaH2a: string;
  ctaH2b: string;
  ctaTexto: string;
  verOtrosPaquetes: string;
}

const DET_ES: PaqueteDetalleUI = {
  noEncontrado: "Paquete no encontrado — Huasteca Potosina",
  metaTitle: (nombre, duracion) => primeroQueQuepa([
    `${nombre} — ${duracion} | Tours + Hotel Xilitla`,
    `${nombre} — ${duracion} | Tours + Hotel`,
    `${nombre} — ${duracion}`,
  ], 60),
  metaDescription: (nombre, subtitulo, duracion, precio) => primeroQueQuepa([
    `${nombre}: ${subtitulo}. ${duracion} con tours guiados, hotel en Xilitla y desayunos: ${precio}.`,
    `${nombre}: ${subtitulo}. ${duracion} con hotel en Xilitla: ${precio}.`,
    `${nombre}: ${subtitulo}. ${duracion}: ${precio}.`,
    `${nombre}, ${duracion} con hotel en Xilitla: ${precio}.`,
  ], 155),
  keywords: (nombre, dias) => [
    nombre.toLowerCase(),
    "paquetes huasteca potosina",
    `huasteca potosina ${dias} días`,
    "tour huasteca potosina con hotel",
    "viaje a xilitla todo incluido",
  ],
  ogTitle: (nombre) => `${nombre} — Huasteca Potosina`,
  ogDescription: (duracion, subtitulo) => `${duracion} · ${subtitulo}`,
  ogAlt: (nombre) => `${nombre} — Huasteca Potosina`,
  schemaDescripcion: (subtitulo, duracion) =>
    `${subtitulo}. ${duracion} con tours guiados, hospedaje en el Hotel Paraíso Encantado (Xilitla), desayunos, transporte local y guías certificados NOM-09.`,
  offerDescripcion: (precioLabel, duracion) => `Precio ${precioLabel} · ${duracion}`,
  breadcrumbInicio: "Inicio",
  breadcrumbPaquetes: "Paquetes",
  todosLosPaquetes: "Todos los paquetes",
  ahorras: (monto) => `✓ Ahorras ${monto} MXN vs. por separado`,
  reservarWhatsapp: "Reservar por WhatsApp →",
  waMsg: (nombre, duracion, precio) =>
    `Hola, me interesa el ${nombre} (${duracion}, ${precio}). ¿Tienen disponibilidad?`,
  planCompleto: "El plan completo",
  itinerarioTitulo: "Itinerario día por día",
  eligeTitulo: "De aquí salen tus recorridos",
  eligeSub: (cuantos, total) => `Eliges ${cuantos} de estos ${total} al reservar. Cuestan lo mismo dentro del paquete, así que la elección no mueve el precio.`,
  eligeHoras: (horas) => `${horas} h`,
  llegada: "Llegada",
  salida: "Salida",
  diaN: (n) => `Día ${n}`,
  verTourCompleto: "Ver el tour completo →",
  verDestino: "Conocer el lugar →",
  queIncluye: "Qué incluye",
  noIncluye: "No incluye",
  tuHospedaje: "Tu hospedaje",
  hotelTitulo: "Hotel Paraíso Encantado, Xilitla",
  hotelIntro:
    "A minutos del Jardín Surrealista de Edward James, rodeado de naturaleza y con desayunos de platillos típicos. Estas son las habitaciones disponibles para tu paquete:",
  habitacionAlt: (nombre) => `Habitación ${nombre} — Hotel Paraíso Encantado`,
  incluida: "Incluida",
  porNoche: (monto) => `+$${monto}/noche`,
  vista: "Vista:",
  notaJungla1: "Las habitaciones con vista a la selva están incluidas en el precio. La habitación ",
  notaJunglaIncluida: (habitacion) => `Este paquete ya incluye la suite ${habitacion}, con vista a la montaña: no paga suplemento. Si prefieren una de vista a la selva, el precio es el mismo.`,
  hotelIntroAsignada: (habitacion) => `A minutos del Jardín Surrealista de Edward James, rodeado de naturaleza y con desayunos de platillos típicos. En este paquete no hay que elegir habitación: viene la suite ${habitacion}.`,
  habitacionTuya: "Tu habitación",
  verFotos: "ver todas las fotos",
  habitacionReemplazo: "Si no hay fechas",
  notaReemplazo: (habitacion, alternativa) => `La suite ${habitacion} es la que se asigna. Si sus fechas no la tienen libre, entra la ${alternativa}: misma tarifa, misma categoría y las mismas prestaciones —terraza con vista y spa privado al aire libre—. En los dos casos el precio del paquete es el mismo.`,
  notaJunglaHab: "Jungla",
  notaJungla2: ", con vista a la montaña, tiene un suplemento de ",
  notaJunglaPrecio: "$400 MXN por noche",
  notaJungla3: ".",
  comoLlegar: "Cómo llegar",
  logisticaTitulo: "Logística del viaje",
  yaEnLaZona: "Ya en la zona",
  reservaTu: (nombre) => `Reserva tu ${nombre}`,
  sinPagoAnticipado: "Apartas con el 30 % o pagas todo · Disponibilidad a la vista",
  loQuePagarias: "Lo que pagarías por separado",
  valorPorSeparado: "Valor por separado",
  precioDelPaquete: "Precio del paquete",
  precioPorPareja: "Precio por persona, dos por habitación. Grupos y personas adicionales se cotizan aparte.",
  ahorrasCorto: (monto) => `✓ Ahorras ${monto} MXN`,
  resenasTitulo: "Lo que dicen quienes ya hicieron este paquete",
  resenasEnEspanol: "",
  faqTitulo: "Preguntas ",
  faqTituloEm: "frecuentes",
  ctaH2a: "¿Listo para vivir la ",
  ctaH2b: "?",
  ctaTexto: "Escríbenos por WhatsApp con tus fechas y armamos todo. Respuesta en menos de 1 hora.",
  verOtrosPaquetes: "Ver los otros paquetes",
};

const DET_EN: PaqueteDetalleUI = {
  noEncontrado: "Package not found — Huasteca Potosina",
  metaTitle: (nombre, duracion) => primeroQueQuepa([
    `${nombre} — ${duracion} | Tours + Hotel in Xilitla`,
    `${nombre} — ${duracion} | Tours + Hotel`,
    `${nombre} — ${duracion}`,
  ], 60),
  metaDescription: (nombre, subtitulo, duracion, precio) => primeroQueQuepa([
    `${nombre}: ${subtitulo}. ${duracion} with guided tours, a hotel in Xilitla and breakfasts: ${precio}.`,
    `${nombre}: ${subtitulo}. ${duracion} with a hotel in Xilitla: ${precio}.`,
    `${nombre}: ${subtitulo}. ${duracion}: ${precio}.`,
    `${nombre}, ${duracion} with a hotel in Xilitla: ${precio}.`,
  ], 155),
  keywords: (nombre, dias) => [
    nombre.toLowerCase(),
    "huasteca potosina packages",
    `huasteca potosina ${dias} days`,
    "huasteca potosina tour with hotel",
    "all inclusive trip to xilitla",
  ],
  ogTitle: (nombre) => `${nombre} — Huasteca Potosina`,
  ogDescription: (duracion, subtitulo) => `${duracion} · ${subtitulo}`,
  ogAlt: (nombre) => `${nombre} — Huasteca Potosina`,
  schemaDescripcion: (subtitulo, duracion) =>
    `${subtitulo}. ${duracion} with guided tours, a stay at Hotel Paraíso Encantado (Xilitla), breakfasts, local transport and NOM-09 certified guides.`,
  offerDescripcion: (precioLabel, duracion) => `Price ${precioLabel} · ${duracion}`,
  breadcrumbInicio: "Home",
  breadcrumbPaquetes: "Packages",
  todosLosPaquetes: "All packages",
  ahorras: (monto) => `✓ You save ${monto} MXN vs. booking separately`,
  reservarWhatsapp: "Book on WhatsApp →",
  waMsg: (nombre, duracion, precio) =>
    `Hi, I'm interested in the ${nombre} (${duracion}, ${precio}). Do you have availability?`,
  planCompleto: "The full plan",
  itinerarioTitulo: "Day-by-day itinerary",
  eligeTitulo: "Your tours come from this list",
  eligeSub: (cuantos, total) => `You pick ${cuantos} of these ${total} when you book. They cost the same inside the package, so your choice does not change the price.`,
  eligeHoras: (horas) => `${horas} h`,
  llegada: "Arrival",
  salida: "Departure",
  diaN: (n) => `Day ${n}`,
  verTourCompleto: "See the full tour →",
  verDestino: "About this place →",
  queIncluye: "What's included",
  noIncluye: "Not included",
  tuHospedaje: "Where you'll stay",
  hotelTitulo: "Hotel Paraíso Encantado, Xilitla",
  hotelIntro:
    "Minutes from Edward James's Surrealist Garden, surrounded by nature and with breakfasts of regional dishes. These are the rooms available for your package:",
  habitacionAlt: (nombre) => `${nombre} room — Hotel Paraíso Encantado`,
  incluida: "Included",
  // En inglés con «MXN»: «+$400/night» se lee en dólares.
  porNoche: (monto) => `+$${monto} MXN/night`,
  vista: "View:",
  notaJungla1: "The jungle-view rooms are included in the price. The ",
  notaJunglaIncluida: (habitacion) => `This package already includes the ${habitacion} suite, facing the mountain, with no supplement. If you would rather have a jungle-view room, the price is the same.`,
  hotelIntroAsignada: (habitacion) => `Minutes from Edward James' Surrealist Garden, surrounded by nature, with breakfasts of regional dishes. On this package there is no room to choose: you get the ${habitacion} suite.`,
  habitacionTuya: "Your room",
  verFotos: "see every photo",
  habitacionReemplazo: "If dates are taken",
  notaReemplazo: (habitacion, alternativa) => `The ${habitacion} suite is the one assigned. If your dates are already taken, the ${alternativa} steps in: same rate, same category and the same features, a terrace with a view and a private outdoor spa. Either way the package price is the same.`,
  notaJunglaHab: "Jungla",
  notaJungla2: " room, with a mountain view, carries a supplement of ",
  notaJunglaPrecio: "$400 MXN per night",
  notaJungla3: ".",
  comoLlegar: "How to get here",
  logisticaTitulo: "Trip logistics",
  yaEnLaZona: "Once you're in the area",
  reservaTu: (nombre) => `Book your ${nombre}`,
  sinPagoAnticipado: "Hold it with 30 % or pay in full · Availability at a glance",
  loQuePagarias: "What you'd pay separately",
  valorPorSeparado: "Value if booked separately",
  precioDelPaquete: "Package price",
  precioPorPareja: "Price per person, two sharing a room. Groups and extra people are quoted separately.",
  ahorrasCorto: (monto) => `✓ You save ${monto} MXN`,
  // Las reales de la operadora, no de este paquete: así se dice (ver arriba).
  resenasTitulo: "What travelers say on Google",
  resenasEnEspanol: "Reviews of our tours in general, translated from Spanish.",
  faqTitulo: "Frequently asked ",
  faqTituloEm: "questions",
  ctaH2a: "Ready to live the ",
  ctaH2b: "?",
  ctaTexto: "Message us on WhatsApp with your dates and we'll arrange everything. A reply in under an hour.",
  verOtrosPaquetes: "See the other packages",
};

export function getPaqueteDetalleUI(locale: Locale): PaqueteDetalleUI {
  return locale === "en" ? DET_EN : DET_ES;
}

// ── Formulario de consulta del paquete ─────────────────────────────────────

export interface PaqueteFormUI {
  consultaRapida: string;
  tuNombre: string;
  fechaTentativa: string;
  numPersonas: string;
  abriendoWhatsapp: string;
  consultarDisponibilidad: string;
  o: string;
  reservarConTarjeta: string;
  reservarEnLinea: string;
  reservaSegura: string;
  oConsultaAntes: string;
  reservarEstePaquete: string;
  waMsg: (paquete: string, nombre: string, fecha: string, personas: number | string) => string;
  porDefinir: string;
  porConfirmar: string;
}

const FORM_ES: PaqueteFormUI = {
  consultaRapida: "Consulta rápida — respuesta en <1 hora",
  tuNombre: "Tu nombre *",
  fechaTentativa: "Fecha tentativa",
  numPersonas: "# personas",
  abriendoWhatsapp: "✓ Abriendo WhatsApp…",
  consultarDisponibilidad: "Consultar disponibilidad →",
  o: "o",
  // Decían 10 %, y el checkout de paquetes solo ofrece 30, 50 o 100
  // (`PCTS_PAQUETE` en `lib/paquetePricing.ts`). Prometían un anticipo que no
  // existe, tres veces más barato que el mínimo real, en el producto de ticket
  // más alto del sitio.
  reservarConTarjeta: "Reservar con tarjeta (30/50/100%)",
  reservarEnLinea: "Reservar en línea →",
  reservaSegura: "Pago seguro con Stripe · Apple Pay y Google Pay · Aparta desde el 30 %",
  oConsultaAntes: "o consulta antes por WhatsApp",
  reservarEstePaquete: "Reservar este paquete",
  waMsg: (paquete, nombre, fecha, personas) =>
    `Hola, me interesa el ${paquete}.\n• Nombre: ${nombre}\n• Fecha tentativa: ${fecha}\n• Número de personas: ${personas}\n¿Cuál es la disponibilidad y cómo procedo para reservar?`,
  porDefinir: "por definir",
  porConfirmar: "por confirmar",
};

const FORM_EN: PaqueteFormUI = {
  consultaRapida: "Quick enquiry — a reply in <1 hour",
  tuNombre: "Your name *",
  fechaTentativa: "Approximate date",
  numPersonas: "# of people",
  abriendoWhatsapp: "✓ Opening WhatsApp…",
  consultarDisponibilidad: "Check availability →",
  o: "or",
  reservarConTarjeta: "Pay by card (30/50/100%)",
  reservarEnLinea: "Book online →",
  reservaSegura: "Secure payment with Stripe · Apple Pay and Google Pay · Hold it from 30 %",
  oConsultaAntes: "or ask us first on WhatsApp",
  reservarEstePaquete: "Book this package",
  waMsg: (paquete, nombre, fecha, personas) =>
    `Hi, I'm interested in the ${paquete}.\n• Name: ${nombre}\n• Approximate date: ${fecha}\n• Number of people: ${personas}\nWhat's your availability and how do I go about booking?`,
  porDefinir: "to be decided",
  porConfirmar: "to be confirmed",
};

export function getPaqueteFormUI(locale: Locale): PaqueteFormUI {
  return locale === "en" ? FORM_EN : FORM_ES;
}

// ── Checkout de paquete (/reservar-paquete/[slug]) ─────────────────────────

export interface PaqueteCheckoutUI {
  volverAlPaquete: string;
  reservaConfirmada: string;
  tuConfirmacionEs: string;
  detallesPorCorreo: string;
  pagasteParcial: (cobrado: string, pct: number, saldo: string) => string;
  pagaste100: string;
  teContactamos: string;
  verMasPaquetes: string;
  compartirSalida: (fecha: string) => string;
  compartirPersonas: (adultos: number, menores: number) => string;
  compartirHabitacion: (hab: string) => string;
  compartirDia: (dia: number, opcion: string) => string;
  compartirElegidos: (nombres: string) => string;
  compartirNocheExtra: string;
  compartirTotal: (total: string) => string;
  waReservar: (paquete: string) => string;
  // Fecha y personas
  fechaYPersonas: string;
  fechaInicio: string;
  salimosA: string;
  salimosAFuerte: string;
  salimosACola: string;
  numeroPersonas: string;
  menosPersonas: string;
  masPersonas: string;
  paqueteBase: string;
  hotelPorPersonas: (n: number, habs: number) => string;
  toursPorPersonas: (n: number) => string;
  totalDelViaje: string;
  precioCubre2: string;
  ninos610: string;
  ninos610Nota: string;
  menores6: string;
  menores6Nota: string;
  menosDe: (label: string) => string;
  masDe: (label: string) => string;
  bebesNota: string;
  sonMasDe: (max: number) => string;
  cotizamosWhatsapp: string;
  waGrupoGrande: (n: number, paquete: string) => string;
  /** Desde 5 personas: bloque para pedir precio de grupo por WhatsApp. */
  grupoTitulo: string;
  grupoTexto: string;
  grupoCta: string;
  /** El mensaje lleva el desglose para que el equipo cotice sin preguntar. */
  waPaqueteGrupo: (d: { paquete: string; fecha: string; adultos: number; ninos: number; habitacion: string; total: string }) => string;
  // Itinerario
  tuViajeDiaPorDia: string;
  salimosCadaDia: string;
  salimosCadaDiaFuerte: string;
  salimosCadaDiaCola: string;
  pasamosPorTi: string;
  pasamosPorTiFuerte: string;
  pasamosPorTiCola: string;
  nochesEnHotel: (noches: number) => string;
  incluido: string;
  noIncluido: string;
  cadaPersonaSuma: (monto: string, tours: string) => string;
  // Elección de tour
  eleccionDia: (dia: number) => string;
  eleccionElige: string;
  /** Subtítulo cuando el paquete entero es a la carta: "elige 4 de 6". */
  eleccionMultiSub: (cuantos: number, total: number) => string;
  /** Cuántos le faltan por elegir. */
  eleccionMultiFaltan: (n: number) => string;
  // Llegada
  cuandoLlegas: string;
  cuandoLlegasSub: string;
  llegoMismoDia: string;
  llegoMismoDiaSub: string;
  llegoDiaAntes: string;
  llegoDiaAntesSub: string;
  entrasEl: (fecha: string) => string;
  // Habitación
  tuHabitacion: string;
  vistaSelva: string;
  vistaSelvaSub: string;
  vistaMontana: string;
  vistaMontanaSub: string;
  porLasNoches: (monto: string, noches: number) => string;
  laHabitacion: string;
  eligeTuHabitacion: string;
  /** Cuando la habitación viene puesta y la segunda es sólo el reemplazo. */
  tuHabitacionYReemplazo: string;
  elegida: string;
  verFotosDe: (hab: string) => string;
  hastaPersonas: (n: number) => string;
  noCaben: (n: number) => string;
  habitacionApartada: string;
  eligeUnaParaContinuar: string;
  comoSeReparten: string;
  repartoTexto: (total: number, max: number, habs: number) => string;
  habitacionN: (n: number) => string;
  personasN: (n: number) => string;
  menosEnHabitacion: (n: number) => string;
  masEnHabitacion: (n: number) => string;
  precioYaCuenta: string;
  // Hotel
  elHotel: string;
  elHotelSub: string;
  elHotelNota: string;
  // Pago
  cuantoPagarHoy: string;
  cuantoPagarHoySub: string;
  pctOpciones: { label: string; sub: string }[];
  pagasHoy: (pct: number) => string;
  saldoPendiente: string;
  // Contacto
  datosContacto: string;
  nombreCompleto: string;
  nombrePlaceholder: string;
  correo: string;
  correoPlaceholder: string;
  confirmacionSeEnvia: string;
  whatsappTelefono: string;
  telefonoPlaceholder: string;
  notaPlaceholder: string;
  agregarNota: string;
  // Errores y botones
  errNombreCorreo: string;
  errCorreoInvalido: string;
  errHabitacion: string;
  errEleccion: (dia: number) => string;
  errEleccionMulti: (cuantos: number) => string;
  errConexion: string;
  /** El grupo salió del rango que el motor cobra solo. */
  errGrupoNoCotizable: (max: number) => string;
  /** Paquete sin fecha: el servidor también lo rechaza. */
  errFecha: string;
  /** El banco aún no confirma (`processing`): no es un error. */
  pagoEnProceso: string;
  preparandoPago: string;
  continuarPagar: (monto: string) => string;
  cancelacionFlexible: string;
  infoPago: string;
  procesandoPago: string;
  pagar: (monto: string) => string;
  pagoCifrado: string;
  errPago: string;
  errPagoIncompleto: string;
  // Detalle del resumen
  adultos: (n: number) => string;
  ninos610Resumen: (n: number) => string;
  menores6Resumen: (n: number) => string;
  diasNoches: (dias: number, noches: number) => string;
  habJungla: string;
  habSelva: string;
  /**
   * Los extras del paquete, desglosados en el resumen de reserva. Antes todo
   * —gente adicional, noche extra y habitación con vista— iba aplastado en un
   * solo importe y el cliente veía el precio subir sin una línea que lo
   * explicara. Los tres renglones suman EXACTAMENTE el total.
   */
  resumenHotelExtra: (noches: number, habs: number, habitacion: string) => string;
  resumenToursExtra: (personas: number) => string;
  resumenNocheExtra: string;
}

const CHK_ES: PaqueteCheckoutUI = {
  volverAlPaquete: "Volver al paquete",
  reservaConfirmada: "¡Reserva confirmada!",
  tuConfirmacionEs: "Tu confirmación es",
  detallesPorCorreo: "Te enviamos los detalles por correo.",
  pagasteParcial: (cobrado, pct, saldo) => `Pagaste ${cobrado} (${pct}%); el saldo de ${saldo} se cubre después.`,
  pagaste100: "Pagaste el 100%.",
  teContactamos: "Te contactamos por WhatsApp para coordinar.",
  verMasPaquetes: "Ver más paquetes",
  compartirSalida: (fecha) => `Salida: ${fecha}`,
  compartirPersonas: (adultos, menores) =>
    `${adultos} adulto${adultos !== 1 ? "s" : ""}${menores > 0 ? ` · ${menores} menor${menores !== 1 ? "es" : ""}` : ""}`,
  compartirHabitacion: (hab) => `Habitación: ${hab}`,
  compartirDia: (dia, opcion) => `Día ${dia}: ${opcion}`,
  compartirElegidos: (nombres) => `Recorridos elegidos: ${nombres}`,
  compartirNocheExtra: "Con noche extra (llegada la víspera)",
  compartirTotal: (total) => `Total: ${total} MXN`,
  waReservar: (paquete) => `Hola, quiero reservar el ${paquete}.`,
  fechaYPersonas: "Fecha y personas",
  fechaInicio: "Fecha de inicio del tour",
  salimosA: "Salimos a las ",
  salimosAFuerte: "8:30 AM aprox.",
  salimosACola: " del primer día. Pasamos por ti a tu hospedaje.",
  numeroPersonas: "Número de personas",
  menosPersonas: "Menos personas",
  masPersonas: "Más personas",
  paqueteBase: "Paquete base (2 personas)",
  hotelPorPersonas: (n, habs) => `Hotel por ${n} persona${n > 1 ? "s" : ""} más · ${habs} ${habs > 1 ? "habitaciones" : "habitación"}`,
  toursPorPersonas: (n) => `Tours por ${n} persona${n > 1 ? "s" : ""} más`,
  totalDelViaje: "Total del viaje",
  precioCubre2: "El precio publicado cubre a 2 personas. Cada persona más suma su hotel y sus tours, y lo verás desglosado aquí.",
  // Tramo viejo (6–10 al 70 %): solo se ve en un pedido anterior al 17 nov 2026.
  ninos610: "Niños 6–10 años (tarifa anterior)",
  ninos610Nota: "70 % del tour",
  menores6: "Niños de 4 a 7 años",
  menores6Nota: `${PCT_NINO} % del tour`,
  menosDe: (label) => `Menos ${label}`,
  masDe: (label) => `Más ${label}`,
  bebesNota: "Los bebés de 0 a 3 años no pagan tour; de 8 en adelante pagan como adulto. Los menores sí ocupan lugar en la habitación.",
  sonMasDe: (max) => `¿Son más de ${max}?`,
  cotizamosWhatsapp: "Lo cotizamos por WhatsApp",
  waGrupoGrande: (n, paquete) => `Hola, somos ${n} personas y queremos el ${paquete}. ¿Nos lo cotizan?`,
  grupoTitulo: "¿Son 5 o más? Les armamos precio de grupo",
  grupoTexto: "Mándanos tu desglose por WhatsApp y te respondemos con la tarifa para tu grupo. Si prefieres, también puedes seguir y pagar aquí.",
  grupoCta: "Pedir precio de grupo por WhatsApp",
  waPaqueteGrupo: (d) => [
    `Hola, somos un grupo y queremos el ${d.paquete}. ¿Nos dan precio de grupo?`,
    "",
    `· Fecha de inicio: ${d.fecha || "por definir"}`,
    `· Adultos: ${d.adultos}`,
    `· Niños: ${d.ninos}`,
    d.habitacion ? `· Habitación: ${d.habitacion}` : null,
    `· Total en la página: ${d.total} MXN`,
  ].filter((l) => l !== null).join("\n"),
  tuViajeDiaPorDia: "Tu viaje, día por día",
  salimosCadaDia: "Salimos a las ",
  salimosCadaDiaFuerte: "8:30 AM aprox.",
  salimosCadaDiaCola: " cada día de tour.",
  pasamosPorTi: "Pasamos por ti a tu hospedaje en ",
  pasamosPorTiFuerte: "Xilitla o Ciudad Valles",
  pasamosPorTiCola: " y te regresamos al terminar.",
  nochesEnHotel: (noches) => `${noches} noche${noches > 1 ? "s" : ""} en el Hotel Paraíso Encantado, en Xilitla.`,
  incluido: "Incluido",
  noIncluido: "No incluido",
  cadaPersonaSuma: (monto, tours) => `Cada persona adicional suma ${monto} de tours (${tours}).`,
  eleccionDia: (dia) => `Día ${dia} de tu itinerario. Cuesta lo mismo en las dos opciones.`,
  eleccionElige: "Elige uno para poder continuar.",
  eleccionMultiSub: (cuantos, total) => `Elige ${cuantos} de los ${total}. Cuestan lo mismo dentro del paquete, así que la elección no mueve el precio.`,
  eleccionMultiFaltan: (n) => n === 1 ? "Te falta 1 por elegir." : `Te faltan ${n} por elegir.`,
  cuandoLlegas: "¿Cuándo llegas?",
  // Se lee en /reservar-paquete/[slug], o sea también en Luna de Miel, cuyo
  // día 1 es la llegada + Las Pozas y NO sale a las 8:30: por eso la frase
  // habla de los días de tour y no promete que el primero lo sea.
  cuandoLlegasSub: "Tu primer día ya cuenta: los días de tour salimos del hotel entre 8:30 y 9:00 de la mañana.",
  llegoMismoDia: "Llego el mismo día del primer tour",
  llegoMismoDiaSub: "Tienes que estar en el hotel antes de las 9:00 AM. Si vienes de lejos, es salir de madrugada.",
  llegoDiaAntes: "Llego un día antes",
  llegoDiaAntesSub: "Check-in desde las 3:00 PM de la víspera. Duermes ahí y arrancas descansado.",
  entrasEl: (fecha) => `Entras el ${fecha} desde las 3:00 PM — un día antes de tu primer tour.`,
  tuHabitacion: "Tu habitación",
  vistaSelva: "Vista a la selva",
  vistaSelvaSub: "Incluida en el precio del paquete.",
  vistaMontana: "Vista a la montaña",
  vistaMontanaSub: "Para despertar con el paisaje de la sierra.",
  porLasNoches: (monto, noches) => `+${monto} MXN por las ${noches} noches`,
  laHabitacion: "La habitación",
  eligeTuHabitacion: "Elige tu habitación",
  tuHabitacionYReemplazo: "Tu habitación, y su reemplazo si no hay fechas",
  elegida: "Elegida",
  verFotosDe: (hab) => `Ver fotos de ${hab}`,
  hastaPersonas: (n) => `Hasta ${n} persona${n > 1 ? "s" : ""}`,
  noCaben: (n) => `No caben ${n} aquí`,
  habitacionApartada: "Te la apartamos para tus fechas. Si no estuviera disponible te avisamos antes de cobrarte.",
  eligeUnaParaContinuar: "Elige una para continuar.",
  comoSeReparten: "Cómo se reparten",
  repartoTexto: (total, max, habs) =>
    `Son ${total} personas y cada habitación admite hasta ${max}. Necesitas ${habs} habitaciones — dinos cómo quieren dormir.`,
  habitacionN: (n) => `Habitación ${n}`,
  personasN: (n) => `${n} persona${n !== 1 ? "s" : ""}`,
  menosEnHabitacion: (n) => `Menos personas en la habitación ${n}`,
  masEnHabitacion: (n) => `Más personas en la habitación ${n}`,
  precioYaCuenta: "El precio de arriba ya cuenta este reparto.",
  elHotel: "El hotel",
  elHotelSub: "Hotel Paraíso Encantado, en Xilitla. Es nuestro, así que el hospedaje y los recorridos los coordina el mismo equipo.",
  elHotelNota: "No tienes que hospedarte aquí para hacer los tours, pero en este paquete el hotel va incluido. Pasamos por ti en la puerta cada mañana.",
  cuantoPagarHoy: "¿Cuánto quieres pagar hoy?",
  cuantoPagarHoySub: "Tú eliges. El resto se cubre antes o durante tu llegada.",
  pctOpciones: [
    { label: "Aparta tu lugar", sub: "Anticipo del 30 %" },
    { label: "Mitad ahora",     sub: "50% hoy, 50% después" },
    { label: "Pago completo",   sub: "Liquida el 100%" },
  ],
  pagasHoy: (pct) => `Pagas hoy (${pct}%)`,
  saldoPendiente: "Saldo pendiente",
  datosContacto: "Datos de contacto",
  nombreCompleto: "Nombre completo *",
  nombrePlaceholder: "Juan García",
  correo: "Correo electrónico *",
  correoPlaceholder: "juan@correo.com",
  confirmacionSeEnvia: "La confirmación se envía a este correo",
  whatsappTelefono: "WhatsApp / Teléfono",
  telefonoPlaceholder: "+52 489 123 4567",
  notaPlaceholder: "Preferencias de habitación, alergias, necesidades especiales...",
  agregarNota: "+ Agregar una nota",
  errNombreCorreo: "Nombre y correo son obligatorios.",
  errCorreoInvalido: "El correo no tiene un formato válido.",
  errHabitacion: "Elige tu habitación para continuar.",
  errEleccion: (dia) => `Elige el recorrido del día ${dia} para continuar.`,
  errEleccionMulti: (cuantos) => `Elige tus ${cuantos} recorridos para continuar.`,
  errConexion: "Error de conexión. Intenta de nuevo.",
  errGrupoNoCotizable: (max) => `No podemos cotizar ese grupo en línea (máximo ${max} personas). Escríbenos por WhatsApp y lo armamos a tu medida.`,
  errFecha: "Elige la fecha de inicio de tu viaje para continuar.",
  pagoEnProceso: "Tu pago está en proceso. En cuanto el banco lo confirme te llega el correo con tu reserva.",
  preparandoPago: "Preparando pago seguro...",
  continuarPagar: (monto) => `Continuar — pagar ${monto} MXN`,
  cancelacionFlexible: "Cancelación flexible · Te contactamos para coordinar fechas",
  infoPago: "Información de pago",
  procesandoPago: "Procesando pago...",
  pagar: (monto) => `Pagar ${monto} MXN`,
  pagoCifrado: "Pago cifrado con TLS · Procesado por Stripe",
  errPago: "Error al procesar el pago.",
  errPagoIncompleto: "El pago no fue completado. Intenta de nuevo.",
  adultos: (n) => `${n} adulto${n > 1 ? "s" : ""}`,
  ninos610Resumen: (n) => `${n} niño${n > 1 ? "s" : ""} 6–10`,
  menores6Resumen: (n) => `${n} niño${n > 1 ? "s" : ""} de 4 a 7`,
  diasNoches: (dias, noches) => `${dias} días / ${noches} ${noches === 1 ? "noche" : "noches"}`,
  habJungla: "Habitación Jungla",
  habSelva: "Habitación vista a la selva",
  resumenHotelExtra: (noches, habs, habitacion) =>
    `Hotel · ${noches} noche${noches > 1 ? "s" : ""} · ${habs} ${habs > 1 ? "habitaciones" : "habitación"}${habitacion ? ` · ${habitacion}` : ""}`,
  resumenToursExtra: (personas) =>
    `Boletos de tour · ${personas} persona${personas > 1 ? "s" : ""} más`,
  resumenNocheExtra: "noche extra",
};

const CHK_EN: PaqueteCheckoutUI = {
  volverAlPaquete: "Back to the package",
  reservaConfirmada: "Booking confirmed!",
  tuConfirmacionEs: "Your confirmation number is",
  detallesPorCorreo: "We've emailed you the details.",
  pagasteParcial: (cobrado, pct, saldo) => `You paid ${cobrado} (${pct}%); the ${saldo} balance is settled later.`,
  pagaste100: "You paid 100%.",
  teContactamos: "We'll contact you on WhatsApp to arrange everything.",
  verMasPaquetes: "See more packages",
  compartirSalida: (fecha) => `Departure: ${fecha}`,
  compartirPersonas: (adultos, menores) =>
    `${adultos} adult${adultos !== 1 ? "s" : ""}${menores > 0 ? ` · ${menores} child${menores !== 1 ? "ren" : ""}` : ""}`,
  compartirHabitacion: (hab) => `Room: ${hab}`,
  compartirDia: (dia, opcion) => `Day ${dia}: ${opcion}`,
  compartirElegidos: (nombres) => `Tours chosen: ${nombres}`,
  compartirNocheExtra: "With an extra night (arriving the day before)",
  compartirTotal: (total) => `Total: ${total} MXN`,
  waReservar: (paquete) => `Hi, I'd like to book the ${paquete}.`,
  fechaYPersonas: "Date and party",
  fechaInicio: "Start date of the tour",
  salimosA: "We leave at ",
  salimosAFuerte: "8:30 AM approx.",
  salimosACola: " on the first day. We pick you up at your lodging.",
  numeroPersonas: "Number of people",
  menosPersonas: "Fewer people",
  masPersonas: "More people",
  paqueteBase: "Base package (2 people)",
  hotelPorPersonas: (n, habs) => `Hotel for ${n} more ${n > 1 ? "people" : "person"} · ${habs} room${habs > 1 ? "s" : ""}`,
  toursPorPersonas: (n) => `Tours for ${n} more ${n > 1 ? "people" : "person"}`,
  totalDelViaje: "Trip total",
  precioCubre2: "The published price covers 2 people. Each extra person adds their hotel and their tours, and you'll see it itemised here.",
  ninos610: "Children 6–10 (old rate)",
  ninos610Nota: "70 % of the tour",
  menores6: "Kids 4–7",
  menores6Nota: `${PCT_NINO} % of the tour`,
  menosDe: (label) => `Fewer ${label}`,
  masDe: (label) => `More ${label}`,
  bebesNota: "Babies 0–3 don't pay for the tour; 8 and up pay the adult price. Children do take up a place in the room.",
  sonMasDe: (max) => `More than ${max} of you?`,
  cotizamosWhatsapp: "We'll quote it on WhatsApp",
  waGrupoGrande: (n, paquete) => `Hi, there are ${n} of us and we'd like the ${paquete}. Could you quote it?`,
  grupoTitulo: "5 or more of you? We'll put together a group rate",
  grupoTexto: "Send us your breakdown on WhatsApp and we'll reply with the rate for your group. Or keep going and pay here if you prefer.",
  grupoCta: "Ask for a group rate on WhatsApp",
  waPaqueteGrupo: (d) => [
    `Hi, we're a group and we'd like the ${d.paquete}. Could you give us a group rate?`,
    "",
    `· Start date: ${d.fecha || "to be decided"}`,
    `· Adults: ${d.adultos}`,
    `· Children: ${d.ninos}`,
    d.habitacion ? `· Room: ${d.habitacion}` : null,
    `· Total on the website: ${d.total} MXN`,
  ].filter((l) => l !== null).join("\n"),
  tuViajeDiaPorDia: "Your trip, day by day",
  salimosCadaDia: "We leave at ",
  salimosCadaDiaFuerte: "8:30 AM approx.",
  salimosCadaDiaCola: " on every tour day.",
  pasamosPorTi: "We pick you up at your lodging in ",
  pasamosPorTiFuerte: "Xilitla or Ciudad Valles",
  pasamosPorTiCola: " and bring you back at the end.",
  nochesEnHotel: (noches) => `${noches} night${noches > 1 ? "s" : ""} at Hotel Paraíso Encantado, in Xilitla.`,
  incluido: "Included",
  noIncluido: "Not included",
  cadaPersonaSuma: (monto, tours) => `Each additional person adds ${monto} in tours (${tours}).`,
  eleccionDia: (dia) => `Day ${dia} of your itinerary. Both options cost the same.`,
  eleccionElige: "Choose one to continue.",
  eleccionMultiSub: (cuantos, total) => `Pick ${cuantos} of the ${total}. They cost the same inside the package, so your choice does not change the price.`,
  eleccionMultiFaltan: (n) => n === 1 ? "1 left to pick." : `${n} left to pick.`,
  cuandoLlegas: "When do you arrive?",
  cuandoLlegasSub: "Your first day already counts: on tour days we leave the hotel between 8:30 and 9:00 in the morning.",
  llegoMismoDia: "I arrive on the day of the first tour",
  llegoMismoDiaSub: "You need to be at the hotel before 9:00 AM. If you're coming from far away, that means setting off before dawn.",
  llegoDiaAntes: "I arrive the day before",
  llegoDiaAntesSub: "Check-in from 3:00 PM the previous day. You sleep there and start rested.",
  entrasEl: (fecha) => `You check in on ${fecha} from 3:00 PM — the day before your first tour.`,
  tuHabitacion: "Your room",
  vistaSelva: "Jungle view",
  vistaSelvaSub: "Included in the package price.",
  vistaMontana: "Mountain view",
  vistaMontanaSub: "To wake up to the sierra.",
  porLasNoches: (monto, noches) => `+${monto} MXN for the ${noches} nights`,
  laHabitacion: "The room",
  eligeTuHabitacion: "Choose your room",
  tuHabitacionYReemplazo: "Your room, and its replacement if dates are taken",
  elegida: "Selected",
  verFotosDe: (hab) => `See photos of ${hab}`,
  hastaPersonas: (n) => `Up to ${n} ${n > 1 ? "people" : "person"}`,
  noCaben: (n) => `${n} won't fit in here`,
  habitacionApartada: "We hold it for your dates. If it turns out not to be available we'll tell you before charging you.",
  eligeUnaParaContinuar: "Choose one to continue.",
  comoSeReparten: "How you'll split up",
  repartoTexto: (total, max, habs) =>
    `There are ${total} of you and each room sleeps up to ${max}. You need ${habs} rooms — tell us how you'd like to split.`,
  habitacionN: (n) => `Room ${n}`,
  personasN: (n) => `${n} ${n !== 1 ? "people" : "person"}`,
  menosEnHabitacion: (n) => `Fewer people in room ${n}`,
  masEnHabitacion: (n) => `More people in room ${n}`,
  precioYaCuenta: "The price above already accounts for this split.",
  elHotel: "The hotel",
  elHotelSub: "Hotel Paraíso Encantado, in Xilitla. It's ours, so the same team handles both the stay and the tours.",
  elHotelNota: "You don't have to stay here to do the tours, but with this package the hotel is included. We pick you up at the door every morning.",
  cuantoPagarHoy: "How much do you want to pay today?",
  cuantoPagarHoySub: "It's up to you. The rest is settled before or during your arrival.",
  pctOpciones: [
    { label: "Hold your place", sub: "30 % deposit" },
    { label: "Half now",        sub: "50% today, 50% later" },
    { label: "Pay in full",     sub: "Settle 100%" },
  ],
  pagasHoy: (pct) => `You pay today (${pct}%)`,
  saldoPendiente: "Outstanding balance",
  datosContacto: "Contact details",
  nombreCompleto: "Full name *",
  nombrePlaceholder: "Jane Smith",
  correo: "Email address *",
  correoPlaceholder: "jane@email.com",
  confirmacionSeEnvia: "The confirmation goes to this address",
  whatsappTelefono: "WhatsApp / Phone",
  telefonoPlaceholder: "+1 555 123 4567",
  notaPlaceholder: "Room preferences, allergies, special requirements...",
  agregarNota: "+ Add a note",
  errNombreCorreo: "Name and email are required.",
  errCorreoInvalido: "That email address doesn't look valid.",
  errHabitacion: "Choose your room to continue.",
  errEleccion: (dia) => `Choose the tour for day ${dia} to continue.`,
  errEleccionMulti: (cuantos) => `Pick your ${cuantos} tours to continue.`,
  errConexion: "Connection error. Please try again.",
  errGrupoNoCotizable: (max) => `We can't quote that group online (${max} people max). Message us on WhatsApp and we'll put it together for you.`,
  errFecha: "Choose the start date of your trip to continue.",
  pagoEnProceso: "Your payment is processing. As soon as the bank confirms it, you'll get the email with your booking.",
  preparandoPago: "Preparing secure payment...",
  continuarPagar: (monto) => `Continue — pay ${monto} MXN`,
  cancelacionFlexible: "Flexible cancellation · We'll contact you to arrange dates",
  infoPago: "Payment details",
  procesandoPago: "Processing payment...",
  pagar: (monto) => `Pay ${monto} MXN`,
  pagoCifrado: "TLS-encrypted payment · Processed by Stripe",
  errPago: "Something went wrong with the payment.",
  errPagoIncompleto: "The payment wasn't completed. Please try again.",
  adultos: (n) => `${n} adult${n > 1 ? "s" : ""}`,
  ninos610Resumen: (n) => `${n} child${n > 1 ? "ren" : ""} 6–10`,
  menores6Resumen: (n) => `${n} ${n > 1 ? "kids" : "kid"} 4–7`,
  diasNoches: (dias, noches) => `${dias} days / ${noches} ${noches === 1 ? "night" : "nights"}`,
  habJungla: "Jungla room",
  habSelva: "Jungle-view room",
  resumenHotelExtra: (noches, habs, habitacion) =>
    `Hotel · ${noches} night${noches > 1 ? "s" : ""} · ${habs} room${habs > 1 ? "s" : ""}${habitacion ? ` · ${habitacion}` : ""}`,
  resumenToursExtra: (personas) =>
    `Tour tickets · ${personas} more ${personas > 1 ? "people" : "person"}`,
  resumenNocheExtra: "extra night",
};

export function getPaqueteCheckoutUI(locale: Locale): PaqueteCheckoutUI {
  return locale === "en" ? CHK_EN : CHK_ES;
}
