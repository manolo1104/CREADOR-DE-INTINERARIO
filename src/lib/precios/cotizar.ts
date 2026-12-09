/**
 * `cotizar(tour, personas, abreSalida)`: el desglose de la política de precios
 * por persona (7 dic 2026), listo para pintar en la ficha, el carrito, el PDF,
 * el correo y Tének.
 *
 * 🔴 NO hace su propia cuenta: el total sale de `totalRecorrido`
 * (`tourBooking.ts`), que es con lo que cobra Stripe y con lo que cotiza el
 * panel. Esto solo lo parte en renglones (regular, descuento, cargo). Si
 * alguien calcula un total por fuera, la ficha enseña una cifra y el cobro otra.
 */
import { TOURS_DB, tourEnFecha, precioPorCabeza, type Tour } from "../tours";
import { totalRecorrido, cargoSalidaPrivadaDe } from "../tourBooking";
import { ANTICIPO_PCT } from "../carrito";
import {
  CARGO_SALIDA_PRIVADA, CONFIRMA_SALIDA_PRIVADA, MAX_PERSONAS_EN_LINEA, PERSONAS_SALIDA_PRIVADA,
  TOURS_ESCALA_GRUPO,
} from "./reglas";

export interface Cotizacion {
  tourSlug: string;
  tourNombre: string;
  personas: number;
  /** Más personas de las que se venden en línea: no hay precio automático. */
  cotizacionEspecial: false;
  /** Precio regular por persona (el de la fecha, sin escala). */
  precioBase: number;
  /** Lo que paga cada persona con el descuento por grupo. */
  precioPorPersona: number;
  descuentoPorPersona: number;
  descuentoTotal: number;
  /** personas × precio regular. */
  subtotalSinDescuento: number;
  /** Cargo por grupo cuando 2 personas abren la salida (0 si no aplica). */
  cargoSalidaPrivada: number;
  total: number;
  anticipoPct: number;
  anticipo: number;
  saldo: number;
  /** Lo que queda por pagar si la salida privada pasa a compartida. */
  saldoSiSeComparte: number;
  /** Una persona: va sumada a una salida con gente. */
  viajeroSolo: boolean;
  /** La política que aplica a esta reserva, en una frase (o `null`). */
  nota: string | null;
}

export type CotizacionEspecial = {
  tourSlug: string; tourNombre: string; personas: number; cotizacionEspecial: true; nota: string;
};

type Idioma = "es" | "en";
const $ = (n: number, en: boolean) => `$${n.toLocaleString(en ? "en-US" : "es-MX")}`;

/** ¿Este recorrido sigue la política por persona del 7 dic 2026? */
export function llevaPolitica(tour: Pick<Tour, "slug">): boolean {
  return (TOURS_ESCALA_GRUPO as readonly string[]).includes(tour.slug);
}

/** Las frases de la política, para que la ficha, el PDF, el correo y Tének digan lo mismo. */
export function textosPolitica(locale: Idioma = "es", cargo = CARGO_SALIDA_PRIVADA) {
  const en = locale === "en";
  const hora = CONFIRMA_SALIDA_PRIVADA.horaTexto[locale];
  return {
    dos: en
      ? `Two of you? If you open the departure, it runs as a private tour with a ${$(cargo, true)} MXN charge per group. If someone else joins, it becomes a shared departure and we take the ${$(cargo, true)} off your balance. The day before at ${hora} we confirm how it ended up.`
      : `¿Son 2? Si abren la salida, va como recorrido privado con un cargo de ${$(cargo, false)} por grupo. Si se suma alguien más, se vuelve compartida y te descontamos los ${$(cargo, false)} del saldo. Un día antes a las ${hora} te confirmamos cómo quedó.`,
    dosSinCargo: en
      ? "This date already has travelers: you join a shared departure, with no private-departure charge."
      : "Esta fecha ya tiene viajeros: se suman a una salida compartida, sin cargo de salida privada.",
    uno: en
      ? "Traveling solo? We add you to a departure that already has travelers at the regular price. Want it private? Ask us for a quote on WhatsApp."
      : "¿Vas solo? Te sumamos a una salida con gente al precio normal. ¿La quieres en privado? Cotízala por WhatsApp.",
    especial: en
      ? `More than ${MAX_PERSONAS_EN_LINEA} people: special quote. Message us on WhatsApp.`
      : `Más de ${MAX_PERSONAS_EN_LINEA} personas: cotización especial. Escríbenos por WhatsApp.`,
  };
}

/**
 * El desglose de una reserva de `personas` (todas pagando precio de adulto).
 *
 * `abreSalida`: nadie más ha reservado ese día ese recorrido. Lo sabe quien
 * tiene la ocupación (el servidor al cobrar, el calendario al pintar).
 * `fecha` (AAAA-MM-DD) resuelve el precio de esa fecha (promos de temporada).
 */
export function cotizar(
  tourId: string,
  personas: number,
  abreSalida = false,
  { fecha = null, locale = "es" }: { fecha?: string | null; locale?: Idioma } = {},
): Cotizacion | CotizacionEspecial | null {
  const delCatalogo = TOURS_DB.find((t) => t.id === tourId || t.slug === tourId);
  if (!delCatalogo) return null;
  const tour = tourEnFecha(delCatalogo, fecha);
  const n = Math.max(1, Math.floor(Number(personas) || 1));
  const textos = textosPolitica(locale, tour.cargoSalidaPrivada ?? CARGO_SALIDA_PRIVADA);

  if (n > Math.min(tour.groupMax, MAX_PERSONAS_EN_LINEA)) {
    return { tourSlug: tour.slug, tourNombre: tour.nombre, personas: n, cotizacionEspecial: true, nota: textos.especial };
  }

  const precioBase = tour.precio;
  const precioPorPersona = precioPorCabeza(tour, n);
  const descuentoPorPersona = precioBase - precioPorPersona;
  const cargo = cargoSalidaPrivadaDe(tour, n, abreSalida);
  const total = totalRecorrido(tour, n, 0, 0, 0, null, 0, abreSalida);
  const anticipo = Math.round((total * ANTICIPO_PCT) / 100);
  const saldo = total - anticipo;

  const nota =
    cargo > 0 ? textos.dos
    : n === PERSONAS_SALIDA_PRIVADA && tour.cargoSalidaPrivada ? textos.dosSinCargo
    : n === 1 && llevaPolitica(tour) ? textos.uno
    : null;

  return {
    tourSlug: tour.slug,
    tourNombre: tour.nombre,
    personas: n,
    cotizacionEspecial: false,
    precioBase,
    precioPorPersona,
    descuentoPorPersona,
    descuentoTotal: descuentoPorPersona * n,
    subtotalSinDescuento: precioBase * n,
    cargoSalidaPrivada: cargo,
    total,
    anticipoPct: ANTICIPO_PCT,
    anticipo,
    saldo,
    saldoSiSeComparte: saldo - cargo,
    viajeroSolo: n === 1,
    nota,
  };
}
