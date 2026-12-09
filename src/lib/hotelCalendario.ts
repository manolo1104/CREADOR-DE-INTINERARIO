import { addDaysYMD, diffDiasYMD } from "./dates";

/**
 * Las noches que de verdad tiene libres el Hotel Paraíso Encantado.
 *
 * El hotel publica su calendario en `/api/calendario` (`~/Desktop/mi-hotel`,
 * `lib/calendario.ts`): un número por noche a partir de `desde`, con un bit por
 * suite (bit = id de la suite − 1; 1 = libre). Es lo mismo que pinta el
 * buscador de paraisoencantado.com, así que una noche ocupada allá —por una
 * reserva, un bloqueo o Booking— sale ocupada aquí.
 *
 * Hasta el 8 dic 2026 este sitio no lo leía: el checkout de paquetes dejaba
 * elegir cualquier fecha y cualquier cuarto, y el equipo se enteraba al llegar
 * la reserva de que esa habitación ya estaba tomada.
 *
 * 🔴 Si el hotel no contesta NO se bloquea nada (`null` = «no se sabe»): se
 * vende como antes y el equipo acomoda. Un calendario caído no debe apagar la
 * venta de paquetes.
 *
 * 🔴 Esto LEE el calendario del hotel; no escribe en él. Un paquete pagado aquí
 * no aparta la habitación allá: la sigue apartando el equipo al recibirlo.
 */

/** Cada habitación de `habitaciones.ts` y su suite en el motor del hotel (`BOOKING_ROOMS`). */
export const SUITE_DEL_HOTEL: Record<string, number> = {
  "flor-de-liz-2": 2,
  "lindavista": 3,
  "jungla": 4,
  "lirios-1": 6,
  "lirios-2": 7,
  "orquideas-2": 8,
  "bromelias-1": 11,
  "helechos-1": 12,
  "helechos-2": 13,
};

export interface CalendarioHotel {
  /** Primera noche de `libres` (AAAA-MM-DD, hora de México). */
  desde: string;
  /** Una máscara por noche. */
  libres: number[];
}

const URL_CALENDARIO = process.env.HOTEL_CALENDARIO_URL || "https://www.paraisoencantado.com/api/calendario";
/** El hotel guarda su copia 3 min; aquí uno más corto para no sumar dos esperas. */
const VIGENCIA_MS = 2 * 60_000;
/** Si el hotel falla, la última copia buena sirve este rato. */
const COPIA_VIEJA_MS = 20 * 60_000;
const ESPERA_MS = 4000;

let copia: { datos: CalendarioHotel; en: number } | null = null;
let enVuelo: Promise<CalendarioHotel | null> | null = null;

function valido(d: unknown): d is CalendarioHotel {
  const x = d as CalendarioHotel | null;
  return !!x && typeof x.desde === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.desde)
    && Array.isArray(x.libres) && x.libres.length > 0 && x.libres.every((n) => Number.isInteger(n) && n >= 0);
}

async function pedir(): Promise<CalendarioHotel | null> {
  const ctrl = new AbortController();
  const tope = setTimeout(() => ctrl.abort(), ESPERA_MS);
  try {
    const r = await fetch(URL_CALENDARIO, { signal: ctrl.signal, cache: "no-store", headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const d = await r.json();
    // `libres: null` es el hotel diciendo «no pude leer mi hoja»: no se sabe.
    return valido(d) ? { desde: d.desde, libres: d.libres } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(tope);
  }
}

/** El calendario del hotel, o `null` si no se pudo saber. Solo servidor. */
export async function leerCalendarioHotel(): Promise<CalendarioHotel | null> {
  if (copia && Date.now() - copia.en < VIGENCIA_MS) return copia.datos;
  if (!enVuelo) {
    enVuelo = pedir()
      .then((datos) => {
        if (datos) copia = { datos, en: Date.now() };
        return datos;
      })
      .finally(() => { enVuelo = null; });
  }
  const datos = await enVuelo;
  if (datos) return datos;
  return copia && Date.now() - copia.en < COPIA_VIEJA_MS ? copia.datos : null;
}

/**
 * ¿La habitación está libre TODAS las noches de la estancia?
 * `null` = no se sabe (habitación sin suite conocida o noche fuera del
 * calendario del hotel): quien llama no debe bloquear por eso.
 */
export function habitacionLibre(cal: CalendarioHotel, habitacionId: string, checkin: string, noches: number): boolean | null {
  const suite = SUITE_DEL_HOTEL[habitacionId];
  if (!suite || noches <= 0) return null;
  const bit = 1 << (suite - 1);
  const i0 = diffDiasYMD(cal.desde, checkin);
  for (let i = i0; i < i0 + noches; i++) {
    if (i < 0 || i >= cal.libres.length) return null;
    if ((cal.libres[i] & bit) === 0) return false;
  }
  return true;
}

/** De estas habitaciones, las que tienen ocupada alguna noche de la estancia. */
export function habitacionesOcupadas(cal: CalendarioHotel, ids: string[], checkin: string, noches: number): string[] {
  return ids.filter((id) => habitacionLibre(cal, id, checkin, noches) === false);
}

/**
 * ¿Hay cuarto para arrancar el paquete ese día? Con habitación elegida cuenta
 * solo esa; sin elegir, basta con que quede libre una de las que ofrece.
 * `null` = no se sabe.
 */
export function hayHabitacion(cal: CalendarioHotel, ids: string[], checkin: string, noches: number): boolean | null {
  let seSabe = false;
  for (const id of ids) {
    const libre = habitacionLibre(cal, id, checkin, noches);
    if (libre) return true;
    if (libre === false) seSabe = true; else return null;
  }
  return seSabe ? false : null;
}

/** La noche en que se entra: el día 1 del viaje, o la víspera con la noche extra. */
export function estanciaDePaquete(fechaInicio: string, nochesPaquete: number, nocheExtra: boolean): { checkin: string; noches: number } {
  return { checkin: nocheExtra ? addDaysYMD(fechaInicio, -1) : fechaInicio, noches: nochesPaquete + (nocheExtra ? 1 : 0) };
}
