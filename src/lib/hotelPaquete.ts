import { getHabitacion } from "./habitaciones";
import { estanciaDePaquete, habitacionesOcupadas, hayHabitacion, leerCalendarioHotel } from "./hotelCalendario";
import { habitacionesDePaquete, type Paquete } from "./paquetes";

/**
 * Antes de cobrar: ¿el hotel ya tiene ocupado el cuarto de este pedido?
 * Devuelve el mensaje para el cliente, o `null` si se puede cobrar.
 *
 * `null` también cuando el hotel no contesta (`lib/hotelCalendario.ts`): no se
 * frena una venta por un dato que no se tiene.
 */
export async function paqueteSinHabitacion(
  paquete: Paquete, fecha: string, nocheExtra: boolean, habitacionId: string | undefined, en: boolean,
): Promise<string | null> {
  if (paquete.evento || paquete.noches <= 0) return null;
  const cal = await leerCalendarioHotel();
  if (!cal) return null;
  const ofrecidas = habitacionesDePaquete(paquete);
  const elegida = ofrecidas.find((h) => h.id === habitacionId);
  const { checkin, noches } = estanciaDePaquete(fecha, paquete.noches, nocheExtra);
  if (hayHabitacion(cal, elegida ? [elegida.id] : ofrecidas.map((h) => h.id), checkin, noches) !== false) return null;
  if (en) return `${elegida ? elegida.nombre : "The hotel"} is already taken on some of those nights. Pick another room or another date.`;
  return `${elegida ? `La habitación ${elegida.nombre}` : "El hotel"} ya está ocupada alguna de esas noches. Elige otra habitación u otra fecha.`;
}

/** Lo mismo para el hospedaje suelto del carrito: las habitaciones pedidas que el hotel ya tiene ocupadas. */
export async function hospedajeOcupado(ids: string[], checkin: string, noches: number, en: boolean): Promise<string | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkin) || noches <= 0) return null;
  const cal = await leerCalendarioHotel();
  if (!cal) return null;
  const ocupadas = habitacionesOcupadas(cal, ids, checkin, noches).map((id) => getHabitacion(id)?.nombre ?? id);
  if (!ocupadas.length) return null;
  const lista = ocupadas.join(", ");
  return en
    ? `Already taken on some of those nights: ${lista}. Pick another room or other dates.`
    : `Ya ${ocupadas.length === 1 ? "está ocupada" : "están ocupadas"} alguna de esas noches: ${lista}. Elige otra habitación u otras fechas.`;
}
