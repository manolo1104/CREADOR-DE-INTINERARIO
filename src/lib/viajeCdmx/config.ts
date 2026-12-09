/**
 * El viaje mensual CDMX–Xilitla: TODO lo que el producto dice de sí mismo y no
 * cambia de una salida a otra. Lo que sí cambia por salida (fecha, precio,
 * preventa, plazos, cupo) vive en la base (`SalidaGrupal`) y se edita en el
 * panel, en /admin/salidas.
 *
 * Plan aprobado por Manolo el 15 oct 2026. Las líneas con ⚠️ son valores que
 * puse yo mientras él los confirma: están aquí y en ningún otro lado, así que
 * corregirlas es cambiar UNA línea.
 *
 * Archivo sin dependencias de servidor: lo importan la página, el checkout (en
 * el navegador) y los correos.
 */

export const VIAJE_SLUG = "viaje-cdmx-xilitla";
/**
 * 8 dic 2026 (Manolo): el viaje de 2 días se cambia por el paquete «Gran
 * Huasteca desde CDMX» de 4 días y 3 noches (documento del 4 dic 2026). La
 * dirección de la página no cambia: es la que ya está posicionada.
 */
export const VIAJE_NOMBRE = "Gran Huasteca desde CDMX";
export const VIAJE_RUTA = `/${VIAJE_SLUG}`;
/**
 * Lo que dura (8 dic 2026; antes eran 2 días y 1 noche de viernes a domingo):
 * la cita es el JUEVES a las 11:30 pm, se sale a la medianoche y se viaja de
 * noche; son tres días completos allá —viernes, sábado y domingo— con TRES
 * noches de hotel, y el lunes después de desayunar se regresa para llegar a la
 * CDMX hacia las 8:00 pm. La fecha de salida es el día de la cita (ese jueves);
 * la de regreso, el lunes.
 *
 * Pensado para puentes con lunes festivo: solo cuesta un día de vacaciones. En
 * Semana Santa se recorre un día (miércoles a domingo): por eso los correos
 * sacan el día de la semana de la FECHA de cada salida (`diaDeCita`) y no de
 * aquí; los nombres de día de este archivo son los del formato normal.
 *
 * 🔴 Todo texto que hable de la duración sale de aquí (`NOCHES_TEXTO`,
 * `DESAYUNOS`, `DURACION_TEXTO`…).
 */
export const DIAS = 4;
export const NOCHES: number = 3;
/** Un desayuno por cada mañana allá: de viernes a lunes. */
export const DESAYUNOS = 4;
/** Del jueves de la cita al lunes de regreso. Para proponer el regreso al crear una fecha. */
export const REGRESO_DIAS_DESPUES = 4;
/** «1 noche» · «3 noches» */
export const NOCHES_TEXTO = `${NOCHES} noche${NOCHES === 1 ? "" : "s"}`;
/** «4 días y 3 noches» */
export const DURACION_TEXTO = `${DIAS} días y ${NOCHES_TEXTO}`;
/** Qué noche(s) se duerme en el hotel. */
export const NOCHES_CUALES = "viernes, sábado y domingo";
/** Qué mañanas se desayuna. */
export const DESAYUNOS_CUALES = "de viernes a lunes";

// ── Cupo y reglas de venta ──────────────────────────────────────────────────

/** Asientos de la Urvan. Dos son del guía y del conductor. */
export const ASIENTOS_URVAN = 14;
/** Viajeros por salida: 12 (Urvan de 14 menos guía y conductor). Valor inicial; el panel lo cambia. */
export const CAPACIDAD_INICIAL = 12;
/** Mínimo para que la salida corra: 10 (el equilibrio está en 7 y con 8 apenas deja 9 %). Se edita por salida. */
export const MINIMO_INICIAL = 10;
/**
 * Precio por persona en habitación doble. El documento del 4 dic 2026 sugería
 * $8,590; Manolo lo subió 10 % el 9 dic 2026 ($9,449 → $9,450). Valor inicial de cada salida.
 */
export const PRECIO_INICIAL = 9450;
/** «Últimos lugares» solo con esto o menos libres DE VERDAD. */
export const ULTIMOS_LUGARES = 4;
/** Cuántas personas caben en un solo apartado; más que eso es un grupo y va por el líder o por WhatsApp. */
export const MAX_POR_APARTADO = 8;

/** % del total que se paga al apartar: 10 % (Manolo, 15 oct 2026; el resto del sitio usa 30 %). */
export const ANTICIPO_PCT = 10;
/** Días antes de la salida en que vence el saldo: el mismo día del corte (Manolo, 16 oct 2026). Valor inicial por salida. */
export const SALDO_DIAS_ANTES = 14;
/** Días antes de la salida en que se deja de vender (fecha de corte). Manolo, 16 oct 2026: 14 (antes 21). */
export const CORTE_DIAS_ANTES = 14;
/** La preventa dura esto desde que abre la fecha. */
export const PREVENTA_DIAS = 21;
/** ⚠️ Quien junta y PAGA este número de lugares, viaja gratis. */
export const LIDER_PERSONAS = 7;

// ── Lista de espera y seguimiento (9 dic 2026) ──────────────────────────────

/** Quien busca una fecha que no está abierta: se le avisa cuando abra una NUEVA, no las de hoy. */
export const ESPERA_OTRAS_FECHAS = "otras-fechas";
/**
 * La secuencia de 3 correos a quien ya recibió las fechas y no ha apartado.
 * Prendida el 9 dic 2026: Manolo aprobó los correos de prueba («manda los correos»).
 */
export const SECUENCIA_ACTIVA = true;
/** Días de espera antes de cada correo de la secuencia, contados desde el anterior. */
export const SECUENCIA_DIAS = [3, 4, 7] as const;
/** Los estados de `ListaEspera` de quien sigue recibiendo correos, en orden. */
export const ESTADOS_SECUENCIA = ["avisado", "seguimiento1", "seguimiento2", "seguimiento3"] as const;

// ── Apartado mientras se paga ───────────────────────────────────────────────

/** Minutos que se retiene el lugar mientras alguien llena la tarjeta. */
export const APARTADO_MIN = 20;
/** Minutos que se alarga justo antes de confirmar el pago. */
export const RENOVAR_MIN = 10;

/**
 * OXXO por Stripe SOLO en este viaje (decisión de Manolo, 15 oct 2026).
 * La ficha vence a las 23:59 del día siguiente; Stripe confirma el pago hasta
 * un día hábil después, así que el lugar se queda apartado hasta entonces.
 */
export const OXXO_DIAS_FICHA = 1;
/** Stripe no acepta fichas OXXO de más de $10,000 MXN. */
export const OXXO_MAXIMO = 10_000;
/** Pegado al corte ya no hay tiempo de esperar una ficha: solo tarjeta. */
export const OXXO_HASTA_DIAS_ANTES_DEL_CORTE = 3;

// ── El viaje ────────────────────────────────────────────────────────────────

/**
 * El punto de salida: el Ángel de la Independencia (Manolo, 15 oct 2026).
 * ⚠️ El lado exacto de la glorieta donde se para la camioneta lo confirma Manolo.
 */
export const PUNTO_SALIDA = {
  nombre: "Ángel de la Independencia",
  direccion: "Glorieta del Ángel, Paseo de la Reforma, col. Juárez, CDMX",
  metro: "Insurgentes o Sevilla (Línea 1), a unos 10 minutos caminando",
  mapa: "https://www.google.com/maps/search/?api=1&query=19.42702,-99.16771",
  lat: 19.42702 as number | null,
  lng: -99.16771 as number | null,
};

/** La salida: el jueves a la medianoche. */
export const HORA_SALIDA = "12:00 am";
/** «Jueves a la medianoche» se leía de dos formas (¿al empezar o al acabar el jueves?): se dice con la cita. */
export const SALIDA_TEXTO = "el jueves en la noche (cita a las 11:30 pm)";
/** El día de la cita en el formato normal (en Semana Santa es miércoles: ver `diaDeCita`). */
export const DIA_CITA = "jueves";
/** A qué hora se pide llegar al punto de salida. */
export const HORA_CITA = "11:30 pm";
/** Llegada a Xilitla el viernes. */
export const HORA_LLEGADA = "8:00 am";
/** Salida de regreso el LUNES, después del check-out. */
export const HORA_SALIDA_REGRESO = "12:30 pm";
/** Llegada aproximada al Ángel el LUNES; en lunes de puente puede ser 9:00 pm por el tráfico. */
export const HORA_REGRESO = "8:00 pm";
/** El regreso en una frase. */
export const REGRESO_TEXTO = `el lunes: sales de Xilitla a las ${HORA_SALIDA_REGRESO} y llegas a la CDMX alrededor de las ${HORA_REGRESO}`;

const DIAS_SEMANA_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_SEMANA_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** El día de la semana de la cita de UNA salida («jueves»; «miércoles» en Semana Santa). */
export function diaDeCita(fechaSalida: string, en = false): string {
  const [y, m, d] = fechaSalida.split("-").map(Number);
  const i = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
  return (en ? DIAS_SEMANA_EN : DIAS_SEMANA_ES)[i];
}

export interface Foto {
  src: string;
  alt: string;
}

export interface MomentoItinerario {
  hora?: string;
  texto: string;
  /** Va incluido en el precio: la página lo marca. */
  incluido?: boolean;
}

export interface DiaItinerario {
  dia: number;
  /** «Sábado» */
  diaSemana: string;
  titulo: string;
  momentos: MomentoItinerario[];
  foto: string;
  alt: string;
  /** Las fotos chicas debajo del día: lo que se ve ese día. */
  fotos: Foto[];
}

/**
 * El itinerario, día por día (documento del 4 dic 2026). Lo de los recorridos
 * sale de sus fichas en `tours.ts`: Ruta Surrealista, Expedición Tamul y
 * Cascadas del Meco. El día más largo (Tamul) va el sábado, con el grupo
 * descansado; el Meco, que es fácil, el domingo. Los desayunos son en El Papán
 * Huasteco, el restaurante del hotel. Las horas son aproximadas.
 *
 * Fotos: solo reales, de las que ya usan las fichas. Las `gallery-*` de Tamul
 * no entran: dos traen la ✦ de las imágenes generadas.
 */
export const ITINERARIO: DiaItinerario[] = [
  {
    dia: 1,
    diaSemana: "Viernes",
    titulo: "Llegada a Xilitla y Ruta Surrealista",
    momentos: [
      { hora: `Jue ${HORA_CITA}`, texto: "Nos vemos en el Ángel de la Independencia." },
      { hora: HORA_SALIDA, texto: "Salimos en Urvan con conductor. Viajas de noche: duermes en el camino.", incluido: true },
      { hora: HORA_LLEGADA, texto: "Llegamos a Xilitla, al Hotel Paraíso Encantado. Guardamos tu maleta.", incluido: true },
      { hora: "8:15 am", texto: "Desayuno en El Papán Huasteco, el restaurante del hotel.", incluido: true },
      { hora: "9:45 am", texto: "Las Pozas de Edward James, cerca de hora y media con guía del jardín. Entrada incluida.", incluido: true },
      { hora: "11:45 am", texto: "Nacimiento de Huichihuayán: aquí te metes al agua.", incluido: true },
      { hora: "1:00 pm", texto: "Cueva de las Quilas y, después, el Castillo de la Salud.", incluido: true },
      { hora: "3:30 pm", texto: "Regreso al hotel y check-in. Comida y tarde libres en el Pueblo Mágico." },
    ],
    foto: "/imagenes/tours/edward-james/las-pozas-escalera-al-cielo.jpg",
    alt: "La escalera al cielo de Las Pozas de Edward James, con la sierra de Xilitla al fondo",
    fotos: [
      { src: "/imagenes/tours/edward-james/nacimiento-huichihuayan-entre-arboles.jpg", alt: "Nacimiento de Huichihuayán: la poza turquesa entre los árboles" },
      { src: "/imagenes/tours/edward-james/cueva-quilas-luz-entre-rocas.jpg", alt: "Cueva de las Quilas: el sol entra entre las paredes de roca" },
      { src: "/imagenes/tours/edward-james/castillo-de-la-salud-torres.jpg", alt: "Castillo de la Salud: las torres de colores" },
    ],
  },
  {
    dia: 2,
    diaSemana: "Sábado",
    titulo: "Expedición Tamul",
    momentos: [
      { hora: "7:00 am", texto: "Desayuno en El Papán Huasteco.", incluido: true },
      { hora: "7:45 am", texto: "Salimos rumbo al río Tampaón.", incluido: true },
      { hora: "10:00 am", texto: "Remamos en canoa por el Cañón del Tampaón, cerca de una hora, hasta la cascada de Tamul, la más alta de San Luis Potosí (105 m).", incluido: true },
      { hora: "12:30 pm", texto: "Nado y clavados en la Cueva del Agua, un cenote turquesa.", incluido: true },
      { hora: "2:30 pm", texto: "Comida en el camino (no incluida: eliges dónde y cuánto gastar)." },
      { hora: "5:00 pm", texto: "Sótano de las Huahuas: caminata de 20 minutos al borde de un abismo de 478 m y, al atardecer, miles de aves que vuelven en espiral.", incluido: true },
      { hora: "8:30 pm", texto: "Regreso al hotel. Cena libre en el pueblo." },
    ],
    foto: "/imagenes/tours/tamul/hero.jpg",
    alt: "Dos viajeros frente a la cascada de Tamul",
    fotos: [
      { src: "/imagenes/tours/tamul/cascada-de-tamul-desde-el-rio.jpg", alt: "La cascada de Tamul vista desde el río" },
      { src: "/imagenes/tours/tamul/cueva-del-agua-clavados.jpg", alt: "Clavados en la Cueva del Agua" },
      { src: "/imagenes/tours/tamul/aves-volviendo-al-sotano.jpg", alt: "Las aves vuelven al Sótano de las Huahuas al atardecer" },
    ],
  },
  {
    dia: 3,
    diaSemana: "Domingo",
    titulo: "Cascadas del Meco",
    momentos: [
      { hora: "7:00 am", texto: "Desayuno en El Papán Huasteco.", incluido: true },
      { hora: "7:45 am", texto: "Salimos rumbo a El Naranjo.", incluido: true },
      { hora: "10:30 am", texto: "Cascada del Meco en panga, con nado en el río turquesa.", incluido: true },
      { hora: "12:00 pm", texto: "Caminata corta y plana al Mirador del Meco.", incluido: true },
      { hora: "1:30 pm", texto: "Comida en el camino (no incluida)." },
      { hora: "3:00 pm", texto: "El Salto, la cascada doble.", incluido: true },
      { hora: "8:00 pm", texto: "Regreso al hotel. Última noche en Xilitla." },
    ],
    foto: "/imagenes/tours/meco/meco-vista-aerea.jpg",
    alt: "La cascada del Meco y su río turquesa, vistos desde arriba",
    fotos: [
      { src: "/imagenes/tours/meco/canoa-hacia-el-meco.jpg", alt: "En panga hacia la cascada del Meco" },
      { src: "/imagenes/tours/meco/mirador-del-meco.jpg", alt: "El Mirador del Meco" },
      { src: "/imagenes/tours/meco/rio-turquesa-entre-sabinos.jpg", alt: "El río turquesa entre sabinos" },
    ],
  },
  {
    dia: 4,
    diaSemana: "Lunes",
    titulo: "Mañana libre y regreso",
    momentos: [
      { hora: "8:00 am", texto: "Desayuno en El Papán Huasteco.", incluido: true },
      { hora: "9:00 am", texto: "Mañana libre en el centro de Xilitla. Opcional, con costo: la Travesía del Café (de 8:30 am a 12:00 pm)." },
      { hora: HORA_SALIDA_REGRESO, texto: "Check-out y salida a la CDMX.", incluido: true },
      { hora: "3:00 pm", texto: "Parada para comer en Jalpan (no incluida)." },
      { hora: HORA_REGRESO, texto: "Llegada aproximada al Ángel de la Independencia. En lunes de puente puede ser a las 9:00 pm, por el tráfico de entrada a la ciudad." },
    ],
    foto: "/imagenes/hotel-paraiso-encantado/hero.jpg",
    alt: "El Hotel Paraíso Encantado, con su alberca entre la selva",
    fotos: [],
  },
];

export interface Incluido {
  icono: "bus" | "cama" | "desayuno" | "pozas" | "tamul" | "meco" | "escudo";
  titulo: string;
  detalle: string;
  foto: string;
  alt: string;
}

/** Lo incluido, en tarjetas con foto: lo primero que se ve después del hero. */
export const INCLUIDO: Incluido[] = [
  {
    icono: "bus", titulo: "Transporte redondo",
    detalle: "Urvan con conductor, del Ángel de la Independencia a Xilitla y de regreso. Y todos los traslados a los recorridos.",
    foto: "/imagenes/tours/tamul/recogida-hotel.jpg", alt: "La camioneta del tour frente al hotel en Xilitla",
  },
  {
    icono: "cama", titulo: `${NOCHES_TEXTO} en el Hotel Paraíso Encantado`,
    detalle: `Las de ${NOCHES_CUALES}, en Xilitla, a 5 minutos caminando de Las Pozas.`,
    foto: "/imagenes/hotel-paraiso-encantado/hero.jpg", alt: "El Hotel Paraíso Encantado, con su alberca entre la selva",
  },
  {
    icono: "desayuno", titulo: `${DESAYUNOS} desayunos en El Papán Huasteco`,
    detalle: `${DESAYUNOS_CUALES[0].toUpperCase()}${DESAYUNOS_CUALES.slice(1)}, en el restaurante del hotel, con cocina de fogón.`,
    foto: "/imagenes/papan-huasteco/chilaquiles-con-arrachera.jpg", alt: "Chilaquiles con arrachera de El Papán Huasteco",
  },
  {
    icono: "pozas", titulo: "Ruta Surrealista",
    detalle: "Las Pozas de Edward James, el Nacimiento de Huichihuayán, la Cueva de las Quilas y el Castillo de la Salud, con guía.",
    foto: "/imagenes/tours/edward-james/hero.jpg", alt: "Viajera sentada entre las construcciones de Las Pozas",
  },
  {
    icono: "tamul", titulo: "Expedición Tamul",
    detalle: "Canoa por el Cañón del Tampaón hasta la cascada de Tamul, Cueva del Agua y el Sótano de las Huahuas al atardecer.",
    foto: "/imagenes/tours/tamul/canoa-entre-cascadas.jpg", alt: "Grupo en canoa por el río Tampaón, entre cascadas",
  },
  {
    icono: "meco", titulo: "Cascadas del Meco",
    detalle: "La cascada del Meco en panga, con nado, el Mirador del Meco y El Salto, la cascada doble.",
    foto: "/imagenes/tours/meco/meco-vista-aerea.jpg", alt: "La cascada del Meco y su río turquesa, vistos desde arriba",
  },
  {
    icono: "escudo", titulo: "Guías, entradas y equipo",
    detalle: "Guías certificados NOM-09, todas las entradas de los tres recorridos, chalecos y cascos, y botiquín.",
    foto: "/imagenes/tours/tamul/grupo-con-guia-en-el-rio.jpg", alt: "Grupo con su guía a la orilla del río",
  },
];

/** Qué incluye, renglón por renglón (lista completa, correos y FAQ). */
export const INCLUYE: string[] = [
  `Transporte redondo CDMX–Xilitla en Urvan de ${ASIENTOS_URVAN} lugares con conductor, desde el Ángel de la Independencia`,
  "Todos los traslados del hotel a cada recorrido y de regreso",
  `${NOCHES_TEXTO} en el Hotel Paraíso Encantado (${NOCHES_CUALES}), en habitación doble`,
  `${DESAYUNOS} desayunos en El Papán Huasteco (${DESAYUNOS_CUALES})`,
  "Ruta Surrealista con guía: Las Pozas de Edward James, Nacimiento de Huichihuayán, Cueva de las Quilas y Castillo de la Salud",
  "Expedición Tamul: canoa por el Cañón del Tampaón, cascada de Tamul, Cueva del Agua y Sótano de las Huahuas",
  "Cascadas del Meco: la cascada del Meco en panga, el Mirador del Meco y El Salto",
  "Entradas a todas las atracciones de los tres recorridos",
  "Guías certificados NOM-09 SECTUR",
  "Equipo de seguridad (chalecos y cascos) y botiquín",
];

/** Qué NO incluye. */
export const NO_INCLUYE: string[] = [
  "Comidas y cenas: en los recorridos paramos donde se come bien y cada quien elige",
  "Snacks y bebidas en los paradores",
  "Opcionales, como la Travesía del Café del lunes",
  "Propinas y gastos personales",
];

/** Qué llevar. */
export const QUE_LLEVAR: string[] = [
  `Almohada de viaje para la noche del ${DIA_CITA}`,
  "Traje de baño, toalla, 2 mudas secas y ropa de secado rápido",
  "Aqua shoes o tenis que se puedan mojar",
  "Bloqueador y repelente biodegradables",
  "Chamarra ligera (Xilitla refresca de noche)",
  "INE o pasaporte",
  "Efectivo para comidas y snacks: en los parajes no hay cajeros",
];

// ── Cuartos (Manolo, 16 oct 2026) ───────────────────────────────────────────

/**
 * El precio de cada salida (`SalidaGrupal.precio`) es por persona en HABITACIÓN
 * DOBLE ($9,450). El cuarto privado cuesta esto más, por persona, por las tres
 * noches. Una sola cifra: la página, el cobro y los correos la leen.
 *
 * ⚠️ $1,800 es lo que da el documento para el cuarto sencillo (quien viaja solo
 * paga la habitación completa). El suplemento de cama king para pareja está
 * «por definir con el hotel»: mientras, cobra lo mismo. Que Manolo lo confirme.
 */
// 9 dic 2026: +10 % junto con el precio ($1,800 → $1,980).
export const SUPLEMENTO_PRIVADO = 1980;
export type Cuarto = "compartido" | "privado";
export type CompartirCon = "mujeres" | "hombres";
export const CUARTO_VALIDO = (c: unknown): c is Cuarto => c === "compartido" || c === "privado";
export const COMPARTIR_VALIDO = (c: unknown): c is CompartirCon => c === "mujeres" || c === "hombres";

/** Lo que paga cada persona según el cuarto. */
export function precioCuarto(base: number, cuarto: Cuarto): number {
  return base + (cuarto === "privado" ? SUPLEMENTO_PRIVADO : 0);
}

export const CUARTOS: Record<Cuarto, Record<Locale, { titulo: string; detalle: string }>> = {
  compartido: {
    es: {
      titulo: "Cuarto compartido",
      detalle: "Habitación doble. Si vienen juntos, los acomodamos juntos. Si viajas solo, compartes con alguien de tu mismo género, cada quien en su cama, sin costo extra.",
    },
    en: {
      titulo: "Shared room",
      detalle: "A double room. If you come together, we keep you together. Traveling solo? You share with someone of your same gender, each in your own bed, at no extra cost.",
    },
  },
  privado: {
    es: { titulo: "Cuarto privado con cama king", detalle: "Un cuarto solo para ti, o para ti y tu pareja, con cama king, las tres noches." },
    en: { titulo: "Private room, king bed", detalle: "A room just for you, or for you and your partner, with a king bed, all three nights." },
  },
};

// ── Políticas (Manolo, 16 oct 2026) ─────────────────────────────────────────

/** A partir de estos días antes de la salida ya no hay reembolso: solo cambio de fecha. */
export const CAMBIO_SOLO_DIAS_ANTES = 10;
/** ⚠️ (mío, 16 oct; que Manolo lo confirme) Hasta cuántas horas antes se puede ceder el lugar a otra persona. */
export const CEDER_HORAS_ANTES = 48;

export type Locale = "es" | "en";

/** Las reglas del viaje, a la vista y en el mismo orden en que pasan. */
export function politicas(locale: Locale = "es"): { titulo: string; texto: string }[] {
  if (locale === "en") {
    return [
      { titulo: `Book with ${ANTICIPO_PCT}%`, texto: `The deposit is non-refundable but transferable: if you can't make it, we move it to another date of the trip.` },
      { titulo: `Pay the rest ${SALDO_DIAS_ANTES} days before`, texto: `The balance is due ${SALDO_DIAS_ANTES} days before departure; we email you the payment link. That same day we confirm the departure goes ahead.` },
      { titulo: "If the group doesn't fill", texto: `If there aren't ${MINIMO_INICIAL} travelers ${CORTE_DIAS_ANTES} days before departure, you pick another date or get a 100% refund.` },
      { titulo: "If you cancel", texto: `More than ${CAMBIO_SOLO_DIAS_ANTES} days before departure, we refund what you paid minus the deposit. From ${CAMBIO_SOLO_DIAS_ANTES} days before, there's no refund: only a change of date, if there's space.` },
      { titulo: "Give your spot to someone else", texto: `Free of charge: send us their name on WhatsApp up to ${CEDER_HORAS_ANTES} hours before departure.` },
    ];
  }
  return [
    { titulo: `Apartas con el ${ANTICIPO_PCT} %`, texto: "El anticipo no es reembolsable, pero sí transferible: si no puedes ir, lo pasamos a otra fecha del viaje." },
    { titulo: `Liquidas ${SALDO_DIAS_ANTES} días antes`, texto: `El resto se paga a más tardar ${SALDO_DIAS_ANTES} días antes de la salida; te mandamos la liga de pago por correo. Ese mismo día confirmamos que la salida corre.` },
    { titulo: "Si no se junta el grupo", texto: `Si a ${CORTE_DIAS_ANTES} días de la salida no hay ${MINIMO_INICIAL} viajeros, eliges otra fecha o te devolvemos el 100 % de lo que pagaste.` },
    { titulo: "Si cancelas", texto: `Más de ${CAMBIO_SOLO_DIAS_ANTES} días antes de la salida, te devolvemos lo que pagaste menos el anticipo. A partir de ${CAMBIO_SOLO_DIAS_ANTES} días antes ya no hay devolución: solo cambio de fecha, si hay lugar.` },
    { titulo: "Ceder tu lugar", texto: `Sin costo: mándanos por WhatsApp el nombre de quien va en tu lugar hasta ${CEDER_HORAS_ANTES} horas antes de salir.` },
  ];
}

// ── El viaje de noche (Manolo, 16 oct 2026) ─────────────────────────────────

/**
 * Lo que Manolo confirmó: autopista de cuota hasta Querétaro y luego la Sierra
 * Gorda por Jalpan; la camioneta tiene permiso de turismo y seguro de
 * pasajeros. NO confirmó dos conductores ni pausas fijas: no se prometen.
 * 🔴 Falta una foto REAL de la camioneta: `tours/tamul/recogida-hotel.jpg`
 * parece generada con IA y no se usa aquí como «la camioneta».
 */
export function seguridad(locale: Locale = "es"): { icono: "ruta" | "camioneta" | "conductor" | "seguro" | "horario" | "contacto"; titulo: string; texto: string }[] {
  if (locale === "en") {
    return [
      { icono: "ruta", titulo: "Toll highway to Querétaro", texto: "From Mexico City to Querétaro we take the toll highway. From there, the Sierra Gorda road through Jalpan to Xilitla: the last stretch is a mountain road with curves." },
      { icono: "camioneta", titulo: `A ${ASIENTOS_URVAN}-seat Nissan Urvan`, texto: `Everyone gets their own seat: ${CAPACIDAD_INICIAL} travelers at most per departure, plus the guide and the driver.` },
      { icono: "conductor", titulo: "A professional driver", texto: "A professional driver takes you there and back. You don't drive the mountain road at night, and the return is in daylight." },
      { icono: "seguro", titulo: "Passenger insurance", texto: "The van has a tourism permit and insurance covering every passenger." },
      { icono: "horario", titulo: "The timing", texto: `We leave at ${HORA_SALIDA} and reach Xilitla at ${HORA_LLEGADA}. On the way back we leave on Monday at ${HORA_SALIDA_REGRESO}, in daylight, and arrive at the Angel around ${HORA_REGRESO}.` },
      { icono: "contacto", titulo: "Always in touch", texto: "You have our WhatsApp for the whole trip." },
    ];
  }
  return [
    { icono: "ruta", titulo: "Autopista hasta Querétaro", texto: "De la CDMX a Querétaro vamos por autopista de cuota. De ahí, la carretera de la Sierra Gorda por Jalpan hasta Xilitla: el último tramo es carretera de sierra, con curvas." },
    { icono: "camioneta", titulo: `Urvan de ${ASIENTOS_URVAN} lugares`, texto: `Cada quien en su asiento: máximo ${CAPACIDAD_INICIAL} viajeros por salida, más el guía y el conductor.` },
    { icono: "conductor", titulo: "Conductor profesional", texto: "Un conductor profesional maneja de ida y de vuelta. Tú no manejas la sierra de noche, y el regreso es de día." },
    { icono: "seguro", titulo: "Seguro de pasajeros", texto: "La camioneta tiene permiso de turismo y seguro que cubre a cada pasajero." },
    { icono: "horario", titulo: "Los horarios", texto: `Salimos a las ${HORA_SALIDA} y llegamos a Xilitla a las ${HORA_LLEGADA}. De regreso salimos el lunes a las ${HORA_SALIDA_REGRESO}, de día, y llegamos al Ángel alrededor de las ${HORA_REGRESO}.` },
    { icono: "contacto", titulo: "Siempre en contacto", texto: "Tienes nuestro WhatsApp durante todo el viaje." },
  ];
}

export interface PreguntaFrecuente {
  pregunta: string;
  respuesta: string;
}

/**
 * ⚠️ Preguntas frecuentes. Los números NO van escritos aquí: los pone la
 * página desde las constantes de arriba (anticipo, corte, líder) para que el
 * texto no se quede viejo si cambian.
 */
export function preguntasFrecuentes(locale: Locale = "es"): PreguntaFrecuente[] {
  if (locale === "en") return preguntasFrecuentesEn();
  return [
    {
      pregunta: "¿Qué está incluido?",
      respuesta: `Todo lo que necesitas para el viaje: transporte redondo desde el Ángel de la Independencia, ${NOCHES_TEXTO} en el Hotel Paraíso Encantado, ${DESAYUNOS} desayunos en El Papán Huasteco, la Ruta Surrealista, la Expedición Tamul y las Cascadas del Meco con guías certificados, entradas y equipo de seguridad. Solo pagas aparte tus comidas, cenas y gastos personales.`,
    },
    {
      pregunta: `¿Dónde dormimos el ${DIA_CITA}?`,
      respuesta: `En el camino. Salimos ${SALIDA_TEXTO} y llegamos a Xilitla a las ${HORA_LLEGADA} del viernes, justo para desayunar. Trae una almohada de viaje. Las otras ${NOCHES_TEXTO} son en el hotel.`,
    },
    {
      pregunta: "¿A qué hora regresamos?",
      respuesta: `El lunes: después de desayunar y de una mañana libre, salimos de Xilitla a las ${HORA_SALIDA_REGRESO} y llegamos al Ángel de la Independencia alrededor de las ${HORA_REGRESO}. En lunes de puente puede ser a las 9:00 pm, por el tráfico de entrada a la ciudad.`,
    },
    {
      pregunta: "¿Cómo funciona el anticipo?",
      respuesta: `Apartas tu lugar con el ${ANTICIPO_PCT} % del total. El anticipo no es reembolsable, pero sí transferible: si no puedes ir, lo pasamos a otra fecha del viaje. El resto se liquida a más tardar ${SALDO_DIAS_ANTES} días antes de la salida; te mandamos la liga de pago por correo.`,
    },
    {
      pregunta: "¿Y si no se junta el grupo?",
      respuesta: `Cada salida necesita un mínimo de viajeros. Si a ${CORTE_DIAS_ANTES} días de la salida no se llega, te ofrecemos cambiarte a otra fecha o te devolvemos el 100 % de lo que pagaste. Tú eliges.`,
    },
    {
      pregunta: "¿Puedo cambiar de fecha?",
      respuesta: `Sí, mientras haya lugar en la nueva fecha, aun a ${CAMBIO_SOLO_DIAS_ANTES} días o menos de salir. Escríbenos por WhatsApp y lo movemos.`,
    },
    {
      pregunta: "¿Qué pasa si cancelo?",
      respuesta: `Más de ${CAMBIO_SOLO_DIAS_ANTES} días antes de la salida, te devolvemos lo que pagaste menos el anticipo. A partir de ${CAMBIO_SOLO_DIAS_ANTES} días antes ya no hay devolución, pero puedes cambiar de fecha o ceder tu lugar a otra persona sin costo.`,
    },
    {
      pregunta: "¿Por qué sale en jueves?",
      respuesta: `Porque las fechas son puentes con lunes festivo: sales el ${DIA_CITA} en la noche, tienes viernes, sábado y domingo completos allá y regresas el lunes. Solo pides un día de vacaciones, el viernes. En Semana Santa el viaje se recorre un día: de miércoles a domingo.`,
    },
    {
      pregunta: "¿Qué pasa si llueve o el río viene crecido?",
      respuesta: "Si el río no es seguro el día de Tamul o el del Meco, ese día se cambia por un recorrido de bosque de niebla, sin río (Amanecer de Nubes u Olla de la Luz), y el de río pasa al otro día si el nivel lo permite. La seguridad la decide el guía.",
    },
    {
      pregunta: "¿Cómo son los cuartos?",
      respuesta: `Eliges al apartar. Cuarto compartido: habitación doble, con tu gente o, si viajas solo, con alguien de tu mismo género, cada quien en su cama. Cuarto privado con cama king: para ti o para ti y tu pareja, por $${SUPLEMENTO_PRIVADO} más por persona.`,
    },
    {
      pregunta: "¿Qué tan pesado es?",
      respuesta: "Nivel moderado. El día más largo es el de Tamul: se rema en canoa en equipo (no hace falta experiencia) y se nada con chaleco. El Meco es tranquilo: panga, nado y una caminata corta y plana. Las Pozas y las cuevas tienen escaleras y caminos de piedra. Si tienes una condición de salud, avísanos antes de apartar.",
    },
    {
      pregunta: "¿Puedo ir solo?",
      respuesta: `Sí. Mucha gente viaja sola en salidas grupales. Al apartar eliges: cuarto compartido con alguien de tu mismo género, cada quien en su cama y sin costo extra, o cuarto privado con cama king por $${SUPLEMENTO_PRIVADO} más.`,
    },
    {
      pregunta: "¿Es seguro?",
      respuesta: `Viajas en Urvan de ${ASIENTOS_URVAN} lugares con conductor profesional, por autopista de cuota hasta Querétaro y luego la carretera de la Sierra Gorda. La camioneta tiene permiso de turismo y seguro de pasajeros; los recorridos van con guías certificados NOM-09, y el hotel es nuestro. Tienes nuestro WhatsApp todo el viaje.`,
    },
    {
      pregunta: "¿Cómo pago?",
      respuesta: "Con tarjeta de crédito o débito, Apple Pay o Google Pay. También en efectivo en OXXO (la ficha vence al día siguiente y tu lugar queda apartado mientras tanto). Si prefieres transferencia, escríbenos por WhatsApp.",
    },
  ];
}

/** Las mismas preguntas, para la página en inglés (extranjeros que viven o viajan en la CDMX). */
function preguntasFrecuentesEn(): PreguntaFrecuente[] {
  return [
    {
      pregunta: "What's included?",
      respuesta: `Everything you need: round-trip transport from the Angel of Independence, ${NOCHES === 1 ? "1 night" : `${NOCHES} nights`} at Hotel Paraíso Encantado, ${DESAYUNOS} breakfasts at El Papán Huasteco, the Surrealist Route, the Tamul Expedition and the Meco Waterfalls with certified guides, entry fees and safety gear. You only pay for your lunches, dinners and personal expenses.`,
    },
    {
      pregunta: "Is it guided in English?",
      respuesta: "The tours are guided in Spanish, and our guides help in English with the basics: directions, safety and what you're looking at. If you don't speak Spanish, tell us when you book.",
    },
    {
      pregunta: "Where do we sleep on Thursday night?",
      respuesta: `On the road. We leave late Thursday night (meet at 11:30 pm) and reach Xilitla at ${HORA_LLEGADA} on Friday, right in time for breakfast. Bring a travel pillow. The other ${NOCHES} nights are at the hotel.`,
    },
    {
      pregunta: "When do we get back?",
      respuesta: `On Monday: after breakfast and a free morning we leave Xilitla at ${HORA_SALIDA_REGRESO} and arrive at the Angel of Independence around ${HORA_REGRESO}. Departures are on long weekends, so Monday is a public holiday in Mexico; traffic into the city can push arrival to 9:00 pm.`,
    },
    {
      pregunta: "How does the deposit work?",
      respuesta: `You book with ${ANTICIPO_PCT}% of the total. The deposit is non-refundable but transferable to another date of the trip. The balance is due ${SALDO_DIAS_ANTES} days before departure; we email you the payment link.`,
    },
    {
      pregunta: "What if I cancel?",
      respuesta: `More than ${CAMBIO_SOLO_DIAS_ANTES} days before departure, we refund what you paid minus the deposit. From ${CAMBIO_SOLO_DIAS_ANTES} days before, there's no refund, but you can change dates or give your spot to someone else for free.`,
    },
    {
      pregunta: "What are the rooms like?",
      respuesta: `You choose when you book. Shared room: a double room, with your own group or, if you travel solo, with someone of your same gender, each in your own bed. Private room with a king bed: for you or you and your partner, MX$${SUPLEMENTO_PRIVADO} more per person.`,
    },
    {
      pregunta: "Is it safe?",
      respuesta: `You ride in a ${ASIENTOS_URVAN}-seat Nissan Urvan with a professional driver, on the toll highway to Querétaro and then the Sierra Gorda road. The van has a tourism permit and passenger insurance; the tours have certified NOM-09 guides, and the hotel is ours. You have our WhatsApp the whole trip.`,
    },
    {
      pregunta: "How do I pay? Is it in dollars?",
      respuesta: "You pay in Mexican pesos with any credit or debit card, including foreign cards, Apple Pay or Google Pay. Your bank converts to your currency; the dollar figures on this page are approximate.",
    },
    {
      pregunta: "How hard is it?",
      respuesta: "Moderate. Tamul is the longest day: you paddle a canoe as a team (no experience needed) and swim with a life jacket. Meco is easy: a boat ride, a swim and a short flat walk. Las Pozas and the caves have stairs and stone paths. If you have a health condition, tell us before booking.",
    },
  ];
}

/** Lo que se le manda al WhatsApp, ya con la fecha si la eligió. */
export function mensajeWhatsApp(fechaTexto?: string): string {
  return fechaTexto
    ? `Hola, me interesa el ${VIAJE_NOMBRE} del ${fechaTexto}.`
    : `Hola, me interesa el ${VIAJE_NOMBRE}.`;
}
