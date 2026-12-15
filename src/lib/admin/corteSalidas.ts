// Solo servidor: las tarjetas del corte semanal (una reserva en un tour y día)
// con sus ventas, hospedaje y costos sugeridos. Se movió TAL CUAL desde
// `api/admin/cortes/route.ts` (4 nov 2026) para que el panel calcule utilidades
// con los MISMOS costos que se capturan en el corte (pedido de Manolo).
import type { TourBooking } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { montoCobrado, saldoPendiente } from "@/lib/admin/kpis";
import { conceptosDe } from "@/lib/admin/costos";
import { extrasDe, costoExtras, totalExtras } from "@/lib/admin/extras";
import { lineasDe, grupoDe } from "@/lib/admin/reserva";
import { zonaDeReserva, salidaDeReserva, hospedajeDeReserva } from "@/lib/admin/hospedaje";
import { TOURS_LISTA, cargoVallesDe } from "@/lib/tours";
import { ID_TRASLADO_VALLES } from "@/lib/tourPricing";
import { addDaysYMD } from "@/lib/dates";
import { MARGEN_DIAS, NO_CUENTAN } from "@/lib/cupoTour";
import {
  claveDeTarjeta, ordenTarjetas, repartirExacto, sugerirCostos,
  type SalidaCorte, type CatalogoCostos, type PagoCorte,
} from "@/lib/admin/corteSemanal";

export const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

// La tabla `CorteSemanal` la crea Railway al desplegar (`db push`). Si la base
// todavía no la tiene —o no tiene una columna nueva, como `estado`: P2022—, el
// corte se puede VER pero no guardar.
export const sinTabla = (e: any) => e?.code === "P2021" || e?.code === "P2022";

/**
 * Las tarjetas de una semana: cada reserva se abre en sus tours (`lineItems`,
 * cada uno con su fecha, igual que el Calendario), y cada tour de cada reserva
 * es su propia tarjeta. Ya NO se juntan reservas distintas del mismo tour y día
 * (Manolo, 20 oct 2026): una de Ciudad Valles y una de Xilitla cuestan
 * distinto, y en una sola salida no había dónde anotar la diferencia.
 */
export async function salidasDeLaSemana(lunes: string, domingo: string): Promise<{ salidas: SalidaCorte[]; catalogo: CatalogoCostos }> {
  const [reservas, catalogo] = await Promise.all([
    prisma.tourBooking.findMany({
      // Cuenta la fecha en que se OPERA cada tour (la de su renglón), nunca la
      // fecha en que se hizo la reserva. `tourDate` es solo el primer tour y no
      // siempre va en orden (hay paquetes con un tour un día antes), así que se
      // busca con dos semanas de margen a cada lado y abajo se filtra renglón
      // por renglón.
      // 🔴 Con ±14 días, el 2.º tour de un carrito con fechas separadas no
      // llegaba al corte (ni sus costos): el mismo margen que Salidas del día y
      // el cupo (lote 7, 10 nov 2026), y las que no traen `tourDate`.
      where: {
        status: { notIn: NO_CUENTAN },
        OR: [{ tourDate: { gte: addDaysYMD(lunes, -MARGEN_DIAS), lte: addDaysYMD(domingo, MARGEN_DIAS) } }, { tourDate: "" }],
      },
      orderBy: { tourDate: "asc" },
    }),
    prisma.tourCosto.findMany(),
  ]);
  const costosPorSlug: CatalogoCostos = Object.fromEntries(catalogo.map(c => [c.tourSlug, conceptosDe(c.conceptos)]));
  const pagosPorReserva = await pagosDeReservas(reservas.map(r => r.id));

  // `grupo`: el tamaño del grupo, por si los renglones no traen personas (RZR).
  interface Acumulada extends SalidaCorte { grupo: number }
  const mapa = new Map<string, Acumulada>();

  for (const b of reservas) {
    const zona    = zonaDeReserva(b);
    const hotel   = hotelDe(b);
    const tramos  = tramosDe(b, hotel);
    const cobrado = montoCobrado(b);
    // Los pagos de la reserva en Cobros (11 dic 2026: «que se prellene todo lo
    // pagado por reserva»). El total sigue siendo `montoCobrado` (el espejo de
    // los cobros vivos); los renglones dicen cuándo y cómo, y cuánto fue Stripe.
    const pagos = pagosDe(b, cobrado, pagosPorReserva.get(b.id) ?? []);
    const stripeReserva = Math.min(cobrado, pagos.filter(x => x.stripe).reduce((t, x) => t + x.monto, 0));
    // La parte del hotel es su precio en la proporción de la reserva que ya se
    // cobró: pagada completa, el hotel recibe justo su precio. Un descuento o
    // un extra no le mueven nada al hotel: eso lo absorben los tours.
    const cobradoHotel = hotel > 0 && b.totalAmount > 0
      ? Math.min(cobrado, Math.round((cobrado * hotel) / b.totalAmount))
      : 0;
    const extrasReserva = extrasDe(b.extraItems);
    const extras = costoExtras(extrasReserva);
    const ventaExtras = totalExtras(extrasReserva);
    // Dos renglones del mismo tour el mismo día (un vehículo por renglón) son
    // UNA tarjeta: así se cuenta "entre cuántos tours se reparte".
    const claveDe = (t: { fecha: string; slug: string; nombre: string }) => claveDeTarjeta(t.fecha, b.id, t.slug, t.nombre);
    const numTours = new Set(tramos.map(claveDe)).size;

    // Lo que vale cada tour es lo que dice la reserva: su renglón, y lo demás de
    // la reserva —extras, ajuste de precio, hotel— en el PRIMER tour, que es
    // también donde se carga el costo de los extras. Lo cobrado de las tarjetas
    // ya no se enseña (se escribe a mano en «La semana»), pero con este reparto
    // se separa el hotel y el peso de cada tarjeta en una cuenta junta.
    const iPrimero = tramos.reduce((m, t, i) => (t.fecha < tramos[m].fecha ? i : m), 0);
    const precios  = tramos.map(t => Math.round(t.peso));
    const resto    = b.totalAmount - hotel - precios.reduce((a, x) => a + x, 0);
    let pesosTour  = precios.map((p, i) => p + (i === iPrimero ? resto : 0));
    // Un descuento más grande que el primer tour no cabe en él: se reparte entre
    // todos, en proporción a su precio.
    const descuentoRepartido = pesosTour.some(p => p < 0);
    if (descuentoRepartido) pesosTour = repartirExacto(Math.max(0, b.totalAmount - hotel), precios);
    const pesosConHotel = pesosTour.map((p, i) => p + (i === iPrimero ? hotel : 0));
    // Pagada completa, cada tour recibe justo su peso; con anticipo, la misma
    // proporción. La suma siempre da lo cobrado.
    const cobradoPorTramo = repartirExacto(cobrado, pesosConHotel);
    const stripePorTramo  = repartirExacto(stripeReserva, pesosConHotel);
    const hotelPorTramo   = tramos.map((_, i) => (i === iPrimero ? cobradoHotel : 0));

    tramos.forEach((t, i) => {
      if (t.fecha < lunes || t.fecha > domingo) return;
      const clave = claveDe(t);
      let s = mapa.get(clave);
      if (!s) {
        s = {
          clave, fecha: t.fecha, slug: t.slug, zona,
          rzr: TOURS_LISTA.find(x => x.slug === t.slug)?.precioUnidad === "vehiculo",
          tour: TOURS_LISTA.find(x => x.slug === t.slug)?.nombre ?? (t.nombre || "Sin tour"),
          personas: 0, ventas: 0, stripe: 0, hospedaje: 0, costosSugeridos: [],
          reserva: {
            id: b.id, folio: b.confirmationNumber, cliente: b.customerName.trim(),
            personas: 0, cobrado: 0, hospedaje: 0, cobradoReserva: cobrado, tours: numTours,
            precioTour: 0, totalReserva: b.totalAmount, saldo: saldoPendiente(b), pagos,
          },
          extras: 0, ventaExtras: 0, grupo: grupoDe(b).total,
        };
        mapa.set(clave, s);
      }
      const c = cobradoPorTramo[i];
      const h = hotelPorTramo[i];
      // La misma reserva puede traer dos renglones del mismo tour ese día (un
      // vehículo por renglón en el RZR): se suman en la misma tarjeta.
      s.reserva.personas  += t.personas;
      s.reserva.precioTour += precios[i];
      // La Ruta Surrealista cobra $400 desde Valles: la tarjeta dice de dónde salió.
      const cargo = cargoVallesDe(TOURS_LISTA.find(x => x.slug === t.slug));
      if (cargo > 0) {
        s.cargoValles ??= { salida: salidaDeReserva(b), cargo, cobrado: 0, hospedaje: hospedajeDeReserva(b) };
        s.cargoValles.cobrado += t.trasladoValles;
      }
      s.reserva.cobrado   += c;
      s.reserva.hospedaje += h;
      s.personas  += t.personas;
      s.ventas    += c;
      s.stripe     = (s.stripe ?? 0) + Math.min(c, stripePorTramo[i]);
      s.hospedaje += h;
      // Los extras (comida, transporte) son de la reserva, no de cada tour:
      // se cargan una sola vez, al primero (el mismo que lleva su venta).
      if (i === iPrimero) { s.extras += extras; s.ventaExtras = (s.ventaExtras ?? 0) + ventaExtras; }
    });
  }

  const salidas = Array.from(mapa.values())
    .map(({ grupo, ...s }): SalidaCorte => {
      // 🔴 Un renglón por vehículo (RZR) trae 0 personas. Antes cada renglón
      // valía el grupo entero y al juntarlos se sumaban: 2 vehículos de un
      // grupo de 4 salían 8 personas, y los costos por persona, al doble.
      if (s.personas === 0) { s.personas = grupo; s.reserva.personas = grupo; }
      // Si se le cobró el traslado de Valles (la casilla del panel), salió de
      // Valles aunque la reserva no traiga la zona escrita.
      if (s.cargoValles && !s.cargoValles.salida && s.cargoValles.cobrado > 0) {
        s.cargoValles.salida = "valles";
        s.zona = "valles";
      }
      const tarjeta = s;
      // Lo que propone el Cotizador para esta tarjeta sola. Las reservas del
      // mismo tour y día se juntan en una salida al leer la semana
      // (`juntarPorSalida`, 11 dic 2026) y ahí los fijos van una sola vez.
      return { ...tarjeta, costosSugeridos: sugerirCostos([tarjeta], costosPorSlug) };
    })
    // De lunes a domingo, y el mismo día por cliente (Manolo, 20 oct 2026). La
    // página las agrupa por cliente en el orden en que aparece cada uno —el día
    // de su primer tour—, y la hoja impresa sale en este mismo orden.
    .sort(ordenTarjetas);
  return { salidas, catalogo: costosPorSlug };
}

/** Lo vendido de hotel en la reserva (los renglones de `packageItems`). */
function hotelDe(b: TourBooking): number {
  const raw = b.packageItems;
  if (!Array.isArray(raw)) return 0;
  return raw.reduce((t: number, p: any) => t + Math.max(0, Math.round(Number(p?.subtotal) || 0)), 0);
}

/** Los tours de una reserva con su fecha, su grupo y lo que vale cada uno (su peso). */
function tramosDe(b: TourBooking, hotel: number) {
  const lineas = lineasDe(b).filter(l => l.tourDate);
  if (lineas.length === 0) {
    return [{
      fecha: b.tourDate, slug: b.tourSlug, nombre: (b.tourName || "").trim(),
      personas: grupoDe(b).total, peso: Math.max(1, b.totalAmount - hotel), trasladoValles: 0,
    }];
  }
  return lineas.map(l => {
    // Mismo conteo que el Calendario y el cupo: `children` ya trae los dos tramos.
    const personas = (Number(l.adults) || 0)
      + Math.max(Number(l.children) || 0, (Number(l.childrenMid) || 0) + (Number(l.childrenSmall) || 0));
    return {
      fecha: l.tourDate as string,
      // Un renglón sin tour en un carrito de varios es un concepto (el traslado):
      // no hereda el tour de la reserva.
      slug: l.tourSlug || (lineas.length === 1 ? b.tourSlug : ""),
      nombre: (l.tourName || b.tourName || "").trim(),
      // Crudo, aunque sea 0 (RZR): el respaldo del grupo se pone UNA vez por
      // tarjeta, en `salidasDeLaSemana`, para no sumarlo por cada vehículo.
      personas,
      peso: Math.max(0, Number(l.subtotal) || 0),
      // El cargo de Valles va como add-on del renglón (checkout y panel).
      trasladoValles: (l.addOns ?? [])
        .filter(a => a.id === ID_TRASLADO_VALLES)
        .reduce((t, a) => t + Math.max(0, Math.round(Number(a.subtotal) || 0)), 0),
    };
  });
}

/** Los cobros vivos de unas reservas, por reserva. Si la base no responde, sin renglones: el corte sigue. */
async function pagosDeReservas(ids: string[]): Promise<Map<string, PagoCorte[]>> {
  const out = new Map<string, PagoCorte[]>();
  if (ids.length === 0) return out;
  try {
    const movs = await prisma.movimiento.findMany({
      where: { tipo: "cobro", anulado: false, reservaId: { in: ids } },
      select: { reservaId: true, fecha: true, monto: true, metodoPago: true },
      orderBy: { fecha: "asc" },
    });
    for (const m of movs) {
      if (!m.reservaId) continue;
      const p: PagoCorte = { fecha: m.fecha, monto: m.monto, metodo: m.metodoPago ?? "otro", stripe: m.metodoPago === "stripe" };
      const l = out.get(m.reservaId);
      if (l) l.push(p); else out.set(m.reservaId, [p]);
    }
  } catch (e) {
    console.error("pagos de las reservas del corte:", (e as Error)?.message);
  }
  return out;
}

/**
 * Los pagos de una reserva. Una reserva vieja sin renglones en Cobros (de antes
 * de que existieran) lleva uno solo con lo cobrado: por Stripe si se pagó ahí.
 */
function pagosDe(b: TourBooking, cobrado: number, registrados: PagoCorte[]): PagoCorte[] {
  if (registrados.length > 0 || cobrado <= 0) return registrados;
  const stripe = !!b.stripePaymentIntentId;
  return [{ fecha: b.createdAt.toISOString().slice(0, 10), monto: cobrado, metodo: stripe ? "stripe" : "sin desglose", stripe }];
}
