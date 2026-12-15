// El estado de resultados del mes (Manolo, 11 dic 2026: «que cada mes se haga
// el estado de resultados de forma automática»). Puro, sin Prisma: lo usan la
// página del mes, la ruta y la tarea del día 7.
//
// Se arma con las MISMAS tarjetas del corte semanal (`resultadoPorTarjeta`),
// contadas por el DÍA del tour: una semana partida entre dos meses (28 dic – 3
// ene) reparte sus tours entre los dos (decisión de Manolo). Debajo de la
// utilidad bruta van los gastos fijos del mes, que se escriben a mano (Google
// Ads, sueldos, Railway…).

import { addDaysYMD } from "@/lib/dates";
import { lunesDe, domingoDe, PRIMERA_SEMANA_CORTE, type EstadoCorte, type ResultadoTarjeta, type SalidaCorte } from "./corteSemanal";

export const ES_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Las categorías de un gasto fijo (las de `Movimiento.categoria`). */
export const CATEGORIAS_GASTO = [
  { id: "marketing",      label: "Publicidad" },
  { id: "administracion", label: "Sueldos y administración" },
  { id: "hosting",        label: "Hosting" },
  { id: "software",       label: "Software" },
  { id: "telefonia",      label: "Teléfono e internet" },
  { id: "contabilidad",   label: "Contabilidad" },
  { id: "otro",           label: "Otro" },
] as const;
export type CategoriaGasto = (typeof CATEGORIAS_GASTO)[number]["id"];
export const categoriaValida = (c: unknown): c is CategoriaGasto =>
  CATEGORIAS_GASTO.some(x => x.id === c);
export const etiquetaCategoria = (c: string) => CATEGORIAS_GASTO.find(x => x.id === c)?.label ?? "Otro";

export interface GastoFijo { id: string; concepto: string; categoria: string; monto: number }

/** Una semana que toca el mes, con lo que aporta AL MES (solo sus días del mes). */
export interface SemanaDelMes {
  semana: string; hasta: string;
  /** null: nunca se guardó. */
  estado: EstadoCorte | null;
  reservas: number; ventas: number; costos: number; utilidad: number;
}

export interface TourDelMes { slug: string; tour: string; reservas: number; ventas: number; costos: number; utilidad: number }

export interface EstadoMes {
  mes: string; desde: string; hasta: string;
  ventas: number; ventasStripe: number; comisionStripe: number; hospedaje: number;
  quedaReal: number; costos: number; utilidadBruta: number;
  gastos: GastoFijo[]; gastosTotal: number;
  utilidadNeta: number; margen: number;
  reservas: number; noOperadas: number;
  porTour: TourDelMes[];
  semanas: SemanaDelMes[];
  /**
   * Semanas que ya terminaron, tienen tours del mes y su corte no está hecho.
   * Las de antes del primer corte (`PRIMERA_SEMANA_CORTE`) no cuentan: nunca
   * se pudieron cortar y van con lo que propone el Cotizador.
   */
  abiertas: string[];
}

/** Primer y último día de un mes «YYYY-MM». */
export function rangoDelMes(mes: string): { desde: string; hasta: string } {
  const desde = `${mes}-01`;
  const [y, m] = mes.split("-").map(Number);
  const siguiente = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return { desde, hasta: addDaysYMD(siguiente, -1) };
}

export function mesAnterior(mes: string): string {
  const [y, m] = mes.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export function mesSiguiente(mes: string): string {
  const [y, m] = mes.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** «diciembre 2026». */
export function etiquetaMes(mes: string): string {
  const [y, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Los lunes de las semanas que tocan el mes. */
export function semanasDelMes(mes: string): string[] {
  const { desde, hasta } = rangoDelMes(mes);
  const out: string[] = [];
  for (let l = lunesDe(desde); l <= hasta; l = addDaysYMD(l, 7)) out.push(l);
  return out;
}

/** Una semana leída: sus tarjetas, lo de cada una y si su corte está hecho. */
export interface SemanaLeida {
  semana: string;
  estado: EstadoCorte | null;
  salidas: SalidaCorte[];
  resultados: Record<string, ResultadoTarjeta>;
}

/**
 * Suma el mes con las tarjetas de sus semanas cuyo DÍA de tour cae en el mes.
 * Lo que no se operó («No se operó») no cuenta. `hoy` decide qué semanas ya
 * debían tener su corte hecho.
 */
export function armarEstadoMes(mes: string, semanas: SemanaLeida[], gastos: GastoFijo[], hoy: string): EstadoMes {
  const { desde, hasta } = rangoDelMes(mes);
  let ventas = 0, ventasStripe = 0, comisionStripe = 0, hospedaje = 0, costos = 0, reservas = 0, noOperadas = 0;
  const porTour = new Map<string, TourDelMes>();
  const filas: SemanaDelMes[] = [];
  const abiertas: string[] = [];
  for (const w of semanas) {
    const fila: SemanaDelMes = { semana: w.semana, hasta: domingoDe(w.semana), estado: w.estado, reservas: 0, ventas: 0, costos: 0, utilidad: 0 };
    for (const s of w.salidas) {
      if (s.fecha < desde || s.fecha > hasta) continue;
      const r = w.resultados[s.clave];
      if (!r) continue;
      if (!r.incluida) { noOperadas++; continue; }
      const util = r.ventas - r.comisionStripe - r.hospedaje - r.costos;
      ventas += r.ventas; ventasStripe += r.stripe; comisionStripe += r.comisionStripe;
      hospedaje += r.hospedaje; costos += r.costos; reservas++;
      fila.reservas++; fila.ventas += r.ventas; fila.costos += r.costos; fila.utilidad += util;
      const k = s.slug || s.tour;
      const t = porTour.get(k) ?? { slug: s.slug, tour: s.tour, reservas: 0, ventas: 0, costos: 0, utilidad: 0 };
      t.reservas++; t.ventas += r.ventas; t.costos += r.costos; t.utilidad += util;
      porTour.set(k, t);
    }
    filas.push(fila);
    if (fila.reservas > 0 && w.estado !== "cerrado" && hoy > fila.hasta && w.semana >= PRIMERA_SEMANA_CORTE) abiertas.push(w.semana);
  }
  const quedaReal = ventas - comisionStripe - hospedaje;
  const utilidadBruta = quedaReal - costos;
  const gastosTotal = gastos.reduce((t, g) => t + Math.max(0, Math.round(g.monto) || 0), 0);
  const utilidadNeta = utilidadBruta - gastosTotal;
  return {
    mes, desde, hasta,
    ventas, ventasStripe, comisionStripe, hospedaje, quedaReal, costos, utilidadBruta,
    gastos, gastosTotal, utilidadNeta,
    margen: ventas > 0 ? Math.round((utilidadNeta / ventas) * 100) : 0,
    reservas, noOperadas,
    porTour: Array.from(porTour.values()).sort((a, b) => b.ventas - a.ventas),
    semanas: filas, abiertas,
  };
}

/** Lo que se congela del mes (en `CorteCerrado`, tipo «mensual»). */
export type ResumenMes = Omit<EstadoMes, "porTour" | "semanas"> & { provisional: boolean };

export function resumenParaGuardar(e: EstadoMes): ResumenMes {
  const { porTour: _t, semanas: _s, ...resto } = e;
  return { ...resto, provisional: e.abiertas.length > 0 };
}
