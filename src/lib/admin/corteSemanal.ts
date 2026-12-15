// El corte semanal: qué tours se operaron de lunes a domingo, cuánto pagó cada
// reserva, qué costó cada salida y cuánto ganó el negocio.
//
// 🔴 11 dic 2026 (Manolo): ya NO hay reparto. Sin mitad para Martín, sin el
// 10/20/80 del RZR con Erick y sin el 2 % de Railway: toda la ganancia es del
// negocio. Lo cobrado ya no se escribe a mano: cada tarjeta trae lo que pagó su
// reserva según Cobros (`Movimiento`), en la semana en que se OPERA el tour
// (un anticipo de hace un mes cuenta en la semana del tour). Los costos llegan
// propuestos del Cotizador por SALIDA: mismo tour y mismo día van juntos solos
// (`juntarPorSalida`), con los fijos una sola vez.
//
// Este archivo es puro (sin Prisma): lo usan la página para recalcular en vivo,
// la API para recalcular al guardar y el estado de resultados del mes, y así
// nunca discrepan.

import { addDaysYMD, weekdayYMD } from "@/lib/dates";
import type { ConceptoCosto } from "./costos";

/**
 * La primera semana del corte (Manolo, 20 oct 2026). Las de antes NO se
 * enseñan: a petición suya, la API contesta con `ERROR_SEMANA_ANTERIOR` como
 * si fallara. Es a propósito: no es un error de verdad.
 */
export const PRIMERA_SEMANA_CORTE = "2026-10-19";
export const ERROR_SEMANA_ANTERIOR = "Error al cargar. Intenta más tarde.";

/**
 * ¿Ese corte se hizo con el reparto entre socios (antes del 11 dic 2026)? Esos
 * escribían lo cobrado a mano en la columna `cobros`; los de ahora ya no la
 * escriben. Se ven con el formato nuevo, con una nota, y no avisan de
 * «cambios» por eso.
 */
export const conRepartoViejo = (cobros: unknown) => cobros !== null && cobros !== undefined;

/**
 * Quién puede tener en sus manos un cobro (lo pregunta «Registrar cobro» en
 * Reservas). El corte ya no lo usa: vive aquí porque lo importan Cobros.
 */
export type Receptor = "Manolo" | "Martín";
export const RECEPTORES: Receptor[] = ["Manolo", "Martín"];

/** Lo que Stripe se queda de cada cobro con tarjeta: 3.6 % + IVA. */
export const COMISION_STRIPE = 0.036 * 1.16;

/** La comisión que se quedó Stripe de lo que entró por Stripe. */
export function comisionDe(stripe: number): number {
  return Math.round(Math.max(0, Number(stripe) || 0) * COMISION_STRIPE);
}

/** Un pago de la reserva, como está en Cobros. */
export interface PagoCorte { fecha: string; monto: number; metodo: string; stripe: boolean }

export interface ReservaCorte {
  id: string;
  folio: string;
  cliente: string;
  personas: number;
  /** Lo cobrado de esta reserva que le toca a esta salida (incluye su parte de hotel). */
  cobrado: number;
  /** De `cobrado`, lo que es del hotel (pasa a Manolo). */
  hospedaje: number;
  /** Todo lo cobrado de la reserva, para ver de dónde sale la parte. */
  cobradoReserva: number;
  /** Cuántos tours trae la reserva (entre cuántos se reparte). */
  tours: number;
  /** Lo que se registró de ESTE tour en la reserva (su renglón; sin extras ni hotel). */
  precioTour: number;
  /** El total de la reserva, para cuando no es solo este tour. */
  totalReserva: number;
  /** Lo que falta cobrar de la reserva entera (0: pagada). */
  saldo: number;
  /** Los pagos de la reserva entera en Cobros (vivos), del más viejo al más nuevo. */
  pagos?: PagoCorte[];
}

export interface CostoCorte { concepto: string; monto: number }

/**
 * Una reserva en un tour y un día. Se llama «salida» por historia: es una sola
 * reserva a propósito, para que nadie vuelva a juntar clientes en una tarjeta.
 */
export interface SalidaCorte {
  clave: string;            // "YYYY-MM-DD|<id de la reserva>|<slug>" (ver `cortes/route.ts`)
  fecha: string;
  tour: string;
  personas: number;
  reserva: ReservaCorte;
  /** "valles": el cliente sale de Ciudad Valles y sus costos se revisan a mano. */
  zona: "valles" | null;
  /** Recorrido en RZR (cualquier ruta). Solo informativo desde el 11 dic 2026. */
  rzr?: boolean;
  /**
   * Solo en los tours que cobran el traslado desde Valles (la Ruta Surrealista):
   * de dónde salió, lo que se le cobró por ese traslado y, si no se sabe, su
   * hospedaje anotado para decidirlo a ojo.
   */
  cargoValles?: { salida: "valles" | "xilitla" | null; cargo: number; cobrado: number; hospedaje: string | null };
  /** Para volver a proponer costos al juntar tarjetas en una cuenta (`sugerirCostos`). */
  slug: string;
  /** Lo que cuestan los extras de la reserva (solo en su primer tour). */
  extras: number;
  /**
   * Lo que se le COBRA al cliente por esos extras (solo en su primer tour). Si
   * los costos de la tarjeta traen los extras, el ingreso de su salida también
   * (lote 7, 10 nov 2026). Opcional: los cortes congelados de antes no lo traen.
   */
  ventaExtras?: number;
  /**
   * Solo en un corte ya hecho (lote 7, 10 nov 2026): «fuera» = estaba al hacer
   * el corte y ya no está en las reservas (se canceló o cambió de fecha): sigue
   * contando con lo que tenía; «nueva» = llegó después y no cuenta hasta
   * rehacer el corte.
   */
  trasCorte?: "fuera" | "nueva";
  /** Lo cobrado de su reserva que le toca a este tour (con su parte de hotel). */
  ventas: number;
  /** De `ventas`, lo que entró por Stripe (de ahí sale la comisión). */
  stripe?: number;
  /**
   * Solo en un corte hecho: lo que vale `ventas` HOY. Si es más, llegó un pago
   * después de hacer el corte («Llegó $X después del corte»).
   */
  ventasAhora?: number;
  /** De `ventas`, lo que es del hotel. */
  hospedaje: number;
  /** Lo que propone el Cotizador (+ extras) para esta tarjeta sola. */
  costosSugeridos: CostoCorte[];
}

export interface CapturaSalida {
  incluida: boolean;
  costos: CostoCorte[];
  /**
   * La clave de la tarjeta principal de su cuenta junta (la principal se apunta
   * a sí misma). Los costos de la cuenta viven en la principal; las demás solo
   * apuntan a ella. Vacío: la tarjeta lleva su propia cuenta.
   */
  cuenta?: string;
}
export type Captura = Record<string, CapturaSalida>;

/** Los costos del Cotizador por tour (`TourCosto`), para proponer los de una cuenta. */
export type CatalogoCostos = Record<string, ConceptoCosto[]>;

/**
 * "borrador": solo se guardaron los costos («Guardar costos»), el corte sigue
 * pendiente. "cerrado": se hizo el corte. Un cerrado no vuelve a borrador.
 */
export type EstadoCorte = "borrador" | "cerrado";

/** Una cuenta de costos: una tarjeta sola o varias juntas (`cuentasDe`). */
export interface ResultadoSalida {
  clave: string;
  fecha: string;
  /** Los días de sus tarjetas, sin repetir. */
  dias: string[];
  tour: string;
  /** Los tours de la cuenta, sin repetir: su código y color en la hoja impresa. */
  slugs: string[];
  personas: number;
  folio: string;
  cliente: string;
  zona: "valles" | null;
  /** Cuántas tarjetas lleva (1 = no está junta con nada). */
  tarjetas: number;
  /** Lo cobrado de las reservas de la cuenta (su parte en estos tours). */
  ventas: number;
  /** Lo que se quedó Stripe de eso. */
  comisionStripe: number;
  hospedaje: number;
  costos: number;
  detalleCostos: CostoCorte[];
}

export interface ResumenCorte {
  /** Solo las cuentas que entran al corte: una por tarjeta, salvo las juntas. */
  salidas: ResultadoSalida[];
  /** Cuántas tarjetas (reserva en un tour y día) entran al corte. */
  tarjetas: number;
  /** Lo cobrado: lo que pagaron las reservas de los tours operados (su parte). */
  ventas: number;
  /** De `ventas`, lo que entró por Stripe. */
  ventasStripe: number;
  /** Lo que se quedó Stripe (3.6 % + IVA de lo que entró por Stripe). */
  comisionStripe: number;
  /** Lo cobrado de hotel: no es del negocio, se le paga al hotel. */
  hospedaje: number;
  /** Lo que queda de lo cobrado: ventas − Stripe − hotel. */
  quedaReal: number;
  /** Los costos de las salidas. */
  costos: number;
  /** La ganancia: lo que queda − costos. Toda del negocio. */
  utilidad: number;
  /** % de utilidad sobre ventas (0 si no hubo ventas). */
  margen: number;
  /** Lo que falta cobrar de las reservas del corte (cada reserva una vez). */
  porCobrar: number;
  /** Corte hecho: lo que pagaron sus reservas DESPUÉS de hacerlo (no cuenta hasta rehacerlo). */
  pagosTardios: number;
}

// ── Semanas ─────────────────────────────────────────────────────────────────

/** El lunes de la semana de un YYYY-MM-DD. */
export function lunesDe(ymd: string): string {
  return addDaysYMD(ymd, -((weekdayYMD(ymd) + 6) % 7));
}

export function domingoDe(lunes: string): string {
  return addDaysYMD(lunes, 6);
}

function fechaUTC(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

/** "12 – 18 oct 2026" · "29 sep – 5 oct 2026" */
export function etiquetaSemana(lunes: string): string {
  const domingo = domingoDe(lunes);
  const f = (ymd: string, conMes: boolean) =>
    fechaUTC(ymd).toLocaleDateString("es-MX", {
      day: "numeric", ...(conMes ? { month: "short" } : {}), timeZone: "UTC",
    }).replace(".", "");
  const mismoMes = lunes.slice(0, 7) === domingo.slice(0, 7);
  return `${f(lunes, !mismoMes)} – ${f(domingo, true)} ${domingo.slice(0, 4)}`;
}

/**
 * ¿Ya se puede hacer el corte de esa semana? Solo cuando terminó: a partir del
 * lunes siguiente (lote 7, 10 nov 2026). Antes se podía cerrar a media semana
 * y los tours que faltaban se quedaban fuera de un corte «hecho».
 */
export function puedeHacerCorte(lunes: string, hoy: string): boolean {
  return hoy > domingoDe(lunes);
}

/** "lun 13 oct" */
export function diaCorto(ymd: string): string {
  return fechaUTC(ymd)
    .toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .replace(/\./g, "").replace(",", "");
}

/** "$12,400" · "−$350" */
export function fmx(n: number): string {
  const v = Math.round(n);
  return `${v < 0 ? "−" : ""}$${Math.abs(v).toLocaleString("es-MX")}`;
}

// ── Tarjetas ────────────────────────────────────────────────────────────────

const normalizarNombre = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Qué tour es un renglón, para la clave de su tarjeta. Los personalizados
 * comparten slug, así que se distinguen por su nombre: antes dos tours
 * distintos de dos clientes el mismo día (21 oct 2026) salían como una sola
 * salida. Un renglón sin tour (un concepto) también va por su nombre.
 */
export function tourDeTarjeta(slug: string, nombre: string): string {
  return slug && slug !== "__personalizado" ? slug : `${slug || "concepto"}:${normalizarNombre(nombre)}`;
}

/**
 * La clave de una tarjeta del corte: "YYYY-MM-DD|<id de la reserva>|<tour>".
 * La MISMA para el corte y para los costos reales de cada salida (lote 7, 10
 * nov 2026): antes los costos reales se buscaban por día, slug y reserva, y
 * dos personalizados (o dos conceptos) de una reserva el mismo día se sumaban
 * y cada salida se llevaba los costos de las dos.
 */
export function claveDeTarjeta(fecha: string, reservaId: string, slug: string, nombre: string): string {
  return `${fecha}|${reservaId}|${tourDeTarjeta(slug, nombre)}`;
}

/** De lunes a domingo y, el mismo día, por cliente (Manolo, 20 oct 2026). */
export function ordenTarjetas(a: SalidaCorte, b: SalidaCorte): number {
  return a.fecha.localeCompare(b.fecha)
    || a.reserva.cliente.localeCompare(b.reserva.cliente, "es", { sensitivity: "base" })
    || a.tour.localeCompare(b.tour) || a.reserva.folio.localeCompare(b.reserva.folio);
}

/**
 * Las tarjetas con que se calcula un corte (lote 7, 10 nov 2026). Un corte
 * HECHO se calcula con lo que había al hacerlo: cada tarjeta guarda lo que
 * llevaba de ventas y de hotel, y la que ya no está en las reservas (se canceló
 * o cambió de fecha) sigue contando con eso. Las que llegaron después van
 * aparte (`nuevas`) y no cuentan hasta rehacer el corte. Antes el corte hecho
 * se recalculaba con las reservas de hoy: un saldo cobrado después movía el
 * hotel, y una cancelación borraba sus costos de un corte ya pagado.
 * Un borrador, o un corte de antes de esto (sin tarjetas guardadas), usa las de hoy.
 */
export function armarTarjetasDelCorte(
  vivas: SalidaCorte[], congeladas: SalidaCorte[] | null, estado: EstadoCorte | null,
): { salidas: SalidaCorte[]; nuevas: SalidaCorte[] } {
  if (estado !== "cerrado" || !congeladas) return { salidas: vivas, nuevas: [] };
  const porClave = new Map(vivas.map(s => [s.clave, s]));
  const fijas = new Set(congeladas.map(c => c.clave));
  const salidas = congeladas.map((c): SalidaCorte => {
    const v = porClave.get(c.clave);
    if (!v) return { ...c, trasCorte: "fuera" };
    // Lo de Stripe también queda congelado (11 dic 2026). Un corte de antes no
    // lo guardó: se toma lo de hoy, sin pasar de lo congelado.
    const stripe = typeof c.stripe === "number" ? c.stripe : Math.min(c.ventas, v.stripe ?? 0);
    return {
      ...v, ventas: c.ventas, hospedaje: c.hospedaje, stripe, ventasAhora: v.ventas,
      reserva: { ...v.reserva, cobrado: c.reserva.cobrado, hospedaje: c.reserva.hospedaje },
    };
  }).sort(ordenTarjetas);
  const nuevas = vivas.filter(v => !fijas.has(v.clave)).map((v): SalidaCorte => ({ ...v, trasCorte: "nueva" }));
  return { salidas, nuevas };
}

/** Las tarjetas guardadas al hacer el corte (columna `tarjetas`), o null si no hay. */
export function limpiarTarjetas(raw: unknown): SalidaCorte[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .filter((x: any) => x && typeof x === "object" && typeof x.clave === "string" && typeof x.fecha === "string"
      && x.reserva && typeof x.reserva === "object")
    .map((x: any): SalidaCorte => ({
      ...x,
      tour: String(x.tour ?? ""), slug: String(x.slug ?? ""),
      personas: entero(x.personas), extras: entero(x.extras), ventas: entero(x.ventas), hospedaje: entero(x.hospedaje),
      stripe: x.stripe === undefined || x.stripe === null ? undefined : entero(x.stripe),
      costosSugeridos: Array.isArray(x.costosSugeridos) ? x.costosSugeridos : [],
      // Texto siempre (revisión, 10 nov 2026): `ordenTarjetas` compara el cliente y el folio.
      reserva: {
        ...x.reserva, id: String(x.reserva.id ?? ""), folio: String(x.reserva.folio ?? ""), cliente: String(x.reserva.cliente ?? ""),
        cobrado: entero(x.reserva.cobrado), hospedaje: entero(x.reserva.hospedaje),
      },
    }));
}

// ── Captura ─────────────────────────────────────────────────────────────────

// Declarada como función (no flecha) para poderla usar arriba, en `limpiarTarjetas`.
function entero(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** Única puerta de entrada al JSON que llega del navegador o de la base. */
export function limpiarCaptura(raw: unknown): Captura {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Captura = {};
  for (const [clave, v] of Object.entries(raw as Record<string, any>)) {
    if (!v || typeof v !== "object") continue;
    const costos = Array.isArray(v.costos)
      ? v.costos
          .filter((c: any) => c && typeof c === "object")
          .map((c: any) => ({ concepto: String(c.concepto ?? "").trim().slice(0, 120), monto: entero(c.monto) }))
          .filter((c: CostoCorte) => c.concepto !== "" || c.monto > 0)
      : [];
    out[clave] = { incluida: v.incluida !== false, costos };
    if (typeof v.cuenta === "string" && v.cuenta) out[clave].cuenta = v.cuenta.slice(0, 300);
  }
  return out;
}

// ── Guardar por partes (lote 7, 10 nov 2026) ────────────────────────────────
//
// 🔴 Antes «Guardar» mandaba TODA la captura y el servidor la escribía encima:
// si dos personas tenían abierta la misma semana, el segundo en guardar borraba
// sin aviso lo del primero. Ahora la pantalla manda solo las tarjetas que
// cambiaron junto con cómo estaban al abrir; el servidor lo junta con lo
// guardado y solo se niega (409) si el otro cambió ESA misma tarjeta.

/** Lo que cambió desde que se abrió la semana. */
export interface CambiosCorte {
  /** Solo las tarjetas tocadas: su captura nueva, o null si se quitó. */
  captura: Record<string, CapturaSalida | null>;
  /** Cómo estaban esas tarjetas al abrir (null: sin captura). */
  base: Record<string, CapturaSalida | null>;
}

const textoCaptura = (c: CapturaSalida | null | undefined): string =>
  c ? JSON.stringify(limpiarCaptura({ k: c }).k ?? null) : "null";

/** Lo que cambió entre lo que se abrió y lo que hay en pantalla. */
export function cambiosDe(abierto: { captura: Captura }, actual: { captura: Captura }): CambiosCorte {
  const out: CambiosCorte = { captura: {}, base: {} };
  const claves = Array.from(new Set([...Object.keys(abierto.captura), ...Object.keys(actual.captura)]));
  for (const k of claves) {
    if (textoCaptura(abierto.captura[k]) === textoCaptura(actual.captura[k])) continue;
    out.captura[k] = actual.captura[k] ?? null;
    out.base[k] = abierto.captura[k] ?? null;
  }
  return out;
}

/** Si los cambios no traen nada que guardar (para no escribir de balde). */
export const sinCambios = (c: CambiosCorte) => Object.keys(c.captura).length === 0;

/**
 * Junta lo que cambió con lo guardado. Choca (`conflictos`) solo si alguien más
 * cambió la MISMA tarjeta desde que se abrió (con distinto resultado). Choque
 * en una = no se guarda nada.
 */
export function juntarCambios(
  guardado: { captura: Captura },
  cambios: CambiosCorte,
  /** Lo que propone el Cotizador para una tarjeta (la captura de una que nadie ha tocado). */
  sugerida?: (clave: string) => CapturaSalida | null,
): { ok: true; captura: Captura } | { ok: false; conflictos: string[] } {
  const conflictos: string[] = [];
  const captura: Captura = { ...guardado.captura };
  for (const [k, nueva] of Object.entries(cambios.captura ?? {})) {
    const ahora = textoCaptura(guardado.captura[k]);
    const base = cambios.base?.[k] ?? null;
    // Revisión del lote 7 (10 nov 2026): sin tocar al abrir = lo del Cotizador.
    // Si mientras otro HIZO el corte, esa tarjeta quedó escrita con eso mismo:
    // nadie la cambió y no es un choque.
    const comoAlAbrir = ahora === textoCaptura(base) || (!base && !!sugerida && ahora === textoCaptura(sugerida(k)));
    if (!comoAlAbrir && ahora !== textoCaptura(nueva)) { conflictos.push(k); continue; }
    if (nueva) captura[k] = nueva; else delete captura[k];
  }
  return conflictos.length ? { ok: false, conflictos } : { ok: true, captura: limpiarCaptura(captura) };
}

/**
 * Lo que propone el Cotizador para unas tarjetas que salen juntas. Mismo tour
 * y mismo día es una salida: los costos fijos (guía, gasolina, camioneta) van
 * una vez y los de por persona, por todos. Tours distintos llevan cada uno los
 * suyos. Con una sola tarjeta da lo mismo que proponía siempre.
 */
export function sugerirCostos(
  tarjetas: Pick<SalidaCorte, "slug" | "fecha" | "personas" | "extras">[],
  catalogo: CatalogoCostos,
): CostoCorte[] {
  const salidas = new Map<string, { slug: string; personas: number }>();
  for (const t of tarjetas) {
    const k = `${t.fecha}|${t.slug}`;
    const s = salidas.get(k);
    if (s) s.personas += t.personas;
    else salidas.set(k, { slug: t.slug, personas: t.personas });
  }
  const out: CostoCorte[] = [];
  for (const { slug, personas } of Array.from(salidas.values())) {
    for (const c of catalogo[slug] ?? []) {
      out.push(c.tipo === "persona"
        ? { concepto: `${c.concepto} ($${c.monto.toLocaleString("es-MX")} × ${personas})`, monto: c.monto * personas }
        : { concepto: c.concepto, monto: c.monto });
    }
  }
  const extras = tarjetas.reduce((t, x) => t + x.extras, 0);
  // El hotel NO va aquí: no es un costo de la salida, es dinero del hotel y se
  // descuenta aparte (ver `hospedaje`). La comisión de Stripe tampoco: sale de
  // lo que entró por Stripe en cada reserva.
  if (extras > 0) out.push({ concepto: "Extras de las reservas", monto: extras });
  return out;
}

export interface CuentaCorte {
  /** La clave de la tarjeta principal, donde viven los costos. */
  clave: string;
  principal: SalidaCorte;
  tarjetas: SalidaCorte[];
}

/**
 * Las cuentas de costos de la semana (20 oct 2026, Manolo: «juntar tours en una
 * sola cuenta de costos»): cada tarjeta sola, salvo las que se juntaron porque
 * fueron en la misma camioneta o comparten un traslado. Una cuenta solo vale si
 * su principal sigue viva y se apunta a sí misma: si se canceló, cada tarjeta
 * vuelve a llevar la suya.
 */
export function cuentasDe(salidas: SalidaCorte[], captura: Captura): CuentaCorte[] {
  const porClave = new Map(salidas.map(s => [s.clave, s]));
  const cuentas = new Map<string, CuentaCorte>();
  const orden: CuentaCorte[] = [];
  for (const s of salidas) {
    let k = captura[s.clave]?.cuenta;
    if (!k || !porClave.has(k) || captura[k]?.cuenta !== k) k = s.clave;
    let c = cuentas.get(k);
    if (!c) {
      c = { clave: k, principal: porClave.get(k) as SalidaCorte, tarjetas: [] };
      cuentas.set(k, c);
      orden.push(c);
    }
    c.tarjetas.push(s);
  }
  return orden;
}

/**
 * Lo que le toca a cada tarjeta de los costos de su cuenta, en proporción a lo
 * que vale en su reserva (al peso, sin perder ni ganar uno). Sirve para los
 * costos por día: una cuenta junta de dos días se reparte entre los dos.
 */
export function costosPorTarjeta(salidas: SalidaCorte[], captura: Captura): Record<string, { incluida: boolean; costos: number }> {
  const out: Record<string, { incluida: boolean; costos: number }> = {};
  for (const cu of cuentasDe(salidas, captura)) {
    const c = capturaDe(cu.principal, captura);
    const partes = repartirExacto(c.costos.reduce((t, x) => t + entero(x.monto), 0), cu.tarjetas.map(t => Math.max(0, t.ventas)));
    cu.tarjetas.forEach((t, i) => { out[t.clave] = { incluida: c.incluida, costos: partes[i] }; });
  }
  return out;
}

/** Lo capturado de una salida o, si nunca se tocó, lo que propone el Cotizador. */
export function capturaDe(s: SalidaCorte, captura: Captura): CapturaSalida {
  return captura[s.clave] ?? { incluida: true, costos: s.costosSugeridos };
}

/**
 * Las cuentas juntas cuya tarjeta principal ya no está (lote 7, 10 nov 2026).
 * 🔴 Si la principal se cancelaba o cambiaba de fecha, cada tarjeta volvía a
 * «su propia cuenta», que estaba vacía porque los costos vivían en la
 * principal: quedaban en $0, y al guardar se perdían los costos. Ahora la
 * primera tarjeta que sigue viva toma la cuenta con los costos de la que se fue
 * (`heredadas`, para avisar en la pantalla). Si esos costos ya no existen, cada
 * tarjeta vuelve a lo que propone el Cotizador (nunca a $0).
 */
export function normalizarCuentas(salidas: SalidaCorte[], captura: Captura): { captura: Captura; heredadas: string[] } {
  const vivas = new Set(salidas.map(s => s.clave));
  const valida = (k: string) => vivas.has(k) && captura[k]?.cuenta === k;
  const huerfanas = new Map<string, SalidaCorte[]>();
  for (const s of salidas) {
    const k = captura[s.clave]?.cuenta;
    if (!k || k === s.clave || valida(k)) continue;
    const g = huerfanas.get(k);
    if (g) g.push(s); else huerfanas.set(k, [s]);
  }
  if (huerfanas.size === 0) return { captura, heredadas: [] };
  const out: Captura = { ...captura };
  const heredadas: string[] = [];
  for (const [k, ts] of Array.from(huerfanas.entries())) {
    const vieja = !vivas.has(k) && captura[k]?.cuenta === k ? captura[k] : null;
    if (vieja) {
      const cabeza = ts[0].clave;
      const propios = ts.flatMap(t => captura[t.clave]?.costos ?? []);
      out[cabeza] = { incluida: vieja.incluida, costos: [...vieja.costos, ...propios], ...(ts.length > 1 ? { cuenta: cabeza } : {}) };
      for (const t of ts.slice(1)) out[t.clave] = { incluida: vieja.incluida, costos: [], cuenta: cabeza };
      delete out[k];
      heredadas.push(cabeza);
    } else {
      for (const t of ts) {
        const c = captura[t.clave];
        if (c && c.costos.length > 0) out[t.clave] = { incluida: c.incluida, costos: c.costos };
        else delete out[t.clave];
      }
    }
  }
  return { captura: out, heredadas };
}

/**
 * Los costos REALES de cada tarjeta, para la utilidad de cada salida
 * (`costosReales.ts`): solo las capturadas (lote 7, 10 nov 2026). En un corte
 * hecho son todas las que había al hacerlo (se guardan todas); en un borrador,
 * las que se tocaron. Las demás traen lo que propone el Cotizador con los
 * costos fijos COMPLETOS en cada reserva, y pasaban por «costos reales del
 * corte»; ahora esas salidas se estiman con el Cotizador por salida y se
 * marcan «estimado».
 */
export function costosRealesPorTarjeta(
  salidas: SalidaCorte[], captura: Captura,
): Record<string, { incluida: boolean; costos: number; ventaExtras: number }> {
  const { captura: c } = normalizarCuentas(salidas, captura);
  const por = costosPorTarjeta(salidas, c);
  const out: Record<string, { incluida: boolean; costos: number; ventaExtras: number }> = {};
  for (const cu of cuentasDe(salidas, c)) {
    if (!c[cu.clave]) continue;
    for (const t of cu.tarjetas) out[t.clave] = { ...por[t.clave], ventaExtras: t.ventaExtras ?? 0 };
  }
  return out;
}

// ── Costos por salida (11 dic 2026) ─────────────────────────────────────────

/** Un tour «de verdad» (no un personalizado ni un concepto): sus reservas del mismo día son una salida. */
const esTourReal = (slug: string) => !!slug && slug !== "__personalizado";

/**
 * Las reservas del mismo tour el mismo día salen JUNTAS solas, en una sola
 * cuenta de costos con los fijos una vez (Manolo, 11 dic 2026: «los costos por
 * salida»). Solo las que nadie ha tocado: si una ya tiene captura (se escribió
 * un costo, se separó o se juntó a mano), su grupo se respeta tal cual. Así
 * «Separar» dura: la separada lleva su propia captura.
 */
export function juntarPorSalida(salidas: SalidaCorte[], captura: Captura, catalogo: CatalogoCostos): Captura {
  const grupos = new Map<string, SalidaCorte[]>();
  for (const s of salidas) {
    if (!esTourReal(s.slug) || s.trasCorte) continue;
    const k = `${s.fecha}|${s.slug}`;
    const g = grupos.get(k);
    if (g) g.push(s); else grupos.set(k, [s]);
  }
  let out: Captura | null = null;
  for (const g of Array.from(grupos.values())) {
    if (g.length < 2 || g.some(s => captura[s.clave])) continue;
    out ??= { ...captura };
    const cabeza = g[0].clave;
    for (const s of g) out[s.clave] = { incluida: true, costos: [], cuenta: cabeza };
    out[cabeza] = { incluida: true, costos: sugerirCostos(g, catalogo), cuenta: cabeza };
  }
  return out ?? captura;
}

// ── El estado de resultados ─────────────────────────────────────────────────

/**
 * Reparte un entero en partes proporcionales a `pesos` sin perder ni ganar un
 * peso: las partes son enteras y suman exactamente `total`. Si todos los pesos
 * son 0, se reparte en partes iguales.
 */
export function repartirExacto(total: number, pesos: number[]): number[] {
  if (pesos.length === 0) return [];
  const suma = pesos.reduce((a, b) => a + b, 0);
  const base = suma > 0 ? pesos : pesos.map(() => 1);
  const div  = suma > 0 ? suma : pesos.length;
  const crudos  = base.map(p => (total * p) / div);
  const partes  = crudos.map(Math.floor);
  const sobra   = total - partes.reduce((a, b) => a + b, 0);
  const orden   = crudos.map((c, i) => ({ i, r: c - Math.floor(c) })).sort((a, b) => b.r - a.r);
  for (let k = 0; k < sobra; k++) partes[orden[k % orden.length].i]++;
  return partes;
}

/** Lo de cada tarjeta en el corte: con esto se arma la semana y el mes. */
export interface ResultadoTarjeta {
  incluida: boolean;
  ventas: number;
  stripe: number;
  comisionStripe: number;
  hospedaje: number;
  /** Su parte de los costos de su cuenta (al peso de lo cobrado). */
  costos: number;
}

/**
 * Cada tarjeta con su dinero y su parte de los costos de la cuenta. El estado
 * de resultados del mes suma estas por día de tour (una cuenta junta de dos
 * días, o una semana partida entre dos meses, se reparte sin perder un peso).
 */
export function resultadoPorTarjeta(salidas: SalidaCorte[], captura: Captura): Record<string, ResultadoTarjeta> {
  const out: Record<string, ResultadoTarjeta> = {};
  const partes = costosPorTarjeta(salidas, captura);
  for (const t of salidas) {
    const p = partes[t.clave] ?? { incluida: true, costos: 0 };
    const stripe = Math.min(entero(t.stripe), entero(t.ventas));
    out[t.clave] = {
      incluida: p.incluida, ventas: entero(t.ventas), stripe, comisionStripe: comisionDe(stripe),
      hospedaje: entero(t.hospedaje), costos: p.costos,
    };
  }
  return out;
}

export function calcularCorte(salidas: SalidaCorte[], captura: Captura): ResumenCorte {
  const resultado: ResultadoSalida[] = [];
  const unicos = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) === i);
  let ventasStripe = 0, pagosTardios = 0;
  const saldos = new Map<string, number>();
  for (const cu of cuentasDe(salidas, captura)) {
    // La cuenta entra o no entera: manda la casilla de su principal («No se operó»).
    const c = capturaDe(cu.principal, captura);
    if (!c.incluida) continue;
    const ts        = cu.tarjetas;
    const costos    = c.costos.reduce((t, x) => t + entero(x.monto), 0);
    const ventas    = ts.reduce((t, x) => t + entero(x.ventas), 0);
    const stripes   = ts.map(x => Math.min(entero(x.stripe), entero(x.ventas)));
    const hospedaje = ts.reduce((t, x) => t + entero(x.hospedaje), 0);
    ventasStripe   += stripes.reduce((a, b) => a + b, 0);
    for (const t of ts) {
      pagosTardios += Math.max(0, entero(t.ventasAhora ?? t.ventas) - entero(t.ventas));
      saldos.set(t.reserva.id, entero(t.reserva.saldo));
    }
    // El grupo de cada reserva cuenta una vez aunque haga varios tours.
    const grupoPorReserva: Record<string, number> = {};
    for (const t of ts) grupoPorReserva[t.reserva.id] = Math.max(grupoPorReserva[t.reserva.id] ?? 0, t.personas);
    const dias = unicos(ts.map(t => t.fecha).sort());
    resultado.push({
      clave: cu.clave, fecha: dias[0], dias,
      tour: unicos(ts.map(t => t.tour)).join(" + "),
      slugs: unicos(ts.map(t => t.slug)),
      personas: Object.values(grupoPorReserva).reduce((a, b) => a + b, 0),
      folio: unicos(ts.map(t => t.reserva.folio)).join(" + "),
      cliente: unicos(ts.map(t => t.reserva.cliente)).join(" + "),
      zona: ts.some(t => t.zona === "valles") ? "valles" : null,
      tarjetas: ts.length,
      ventas, comisionStripe: stripes.reduce((a, b) => a + comisionDe(b), 0),
      hospedaje, costos,
      detalleCostos: c.costos.filter(x => x.concepto !== "" || x.monto > 0),
    });
  }
  const ventas         = resultado.reduce((t, s) => t + s.ventas, 0);
  const comisionStripe = resultado.reduce((t, s) => t + s.comisionStripe, 0);
  const hospedaje      = resultado.reduce((t, s) => t + s.hospedaje, 0);
  const costos         = resultado.reduce((t, s) => t + s.costos, 0);
  const quedaReal      = ventas - comisionStripe - hospedaje;
  const utilidad       = quedaReal - costos;
  return {
    salidas: resultado, tarjetas: resultado.reduce((t, s) => t + s.tarjetas, 0),
    ventas, ventasStripe, comisionStripe, hospedaje, quedaReal, costos, utilidad,
    margen: ventas > 0 ? Math.round((utilidad / ventas) * 100) : 0,
    porCobrar: Array.from(saldos.values()).reduce((a, b) => a + b, 0),
    pagosTardios,
  };
}

// ── Avisos (lote 7, 10 nov 2026) ────────────────────────────────────────────

export interface DiferenciaCorte { que: string; antes: number; ahora: number; pesos: boolean }

/**
 * Qué cambió entre lo guardado y lo de ahora: lo cobrado, el hotel, los costos,
 * la ganancia y cuántos tours entran.
 */
export function diferenciasDelCorte(
  antes: Partial<ResumenCorte>, ahora: ResumenCorte, opciones: { comoAntes?: boolean } = {},
): DiferenciaCorte[] {
  // Un resumen sin `tarjetas` (de antes del 22 oct) se compara cuenta contra cuenta.
  const cuantos: [string, number | undefined, number, boolean] = typeof antes.tarjetas === "number" && !opciones.comoAntes
    ? ["Tours en el corte", antes.tarjetas, ahora.tarjetas, false]
    : ["Cuentas en el corte", antes.salidas?.length, ahora.salidas.length, false];
  // `comoAntes`: un corte HECHO sin tarjetas guardadas se ve con las reservas de
  // hoy; ahí solo se comparan los costos y cuántas cuentas hay.
  const campos: [string, number | undefined, number, boolean][] = opciones.comoAntes
    ? [["Costos", antes.costos, ahora.costos, true], cuantos]
    : [
        ["Lo cobrado", antes.ventas, ahora.ventas, true],
        ["Hotel", antes.hospedaje, ahora.hospedaje, true],
        ["Costos", antes.costos, ahora.costos, true],
        ["Ganancia", antes.utilidad, ahora.utilidad, true],
        cuantos,
      ];
  return campos
    .filter(([, a, b]) => typeof a === "number" && a !== b)
    .map(([que, a, b, pesos]) => ({ que, antes: a as number, ahora: b, pesos }));
}
