/**
 * `ManualAvailability`: el calendario que Manolo maneja desde el panel
 * («Boletos Jardín → Calendario manual»). Se usa cuando la sincronización con
 * Las Pozas está apagada o falla.
 *
 * Vive en `Config` (como el cupo manual de los eventos, `cupoEvento.ts`):
 *   horarios base, cupo por horario, fechas cerradas, horarios cerrados por
 *   fecha y cupos especiales por fecha+hora.
 *
 * Martes siempre cerrado y ventana de 60 días, como el jardín.
 */
import { CUPO_MANUAL_POR_DEFECTO, DIAS_VENTANA, HORARIOS_BASE } from "../config";
import { ahoraEnMexico, esFechaValida, esHoraValida, esMartes, horariosDeAgencia } from "../reglas";
import type { AvailabilityProvider, HorarioJardin } from "./tipos";

export const CLAVE_MANUAL = "jardin:disponibilidad-manual";

export interface ConfigManual {
  horarios: string[];
  cupoPorHorario: number;
  fechasCerradas: string[];
  /** fecha → horas cerradas ese día */
  horariosCerrados: Record<string, string[]>;
  /** "YYYY-MM-DD HH:MM" → cupo de ese horario ese día */
  cupos: Record<string, number>;
}

export const MANUAL_VACIO: ConfigManual = {
  horarios: HORARIOS_BASE,
  cupoPorHorario: CUPO_MANUAL_POR_DEFECTO,
  fechasCerradas: [],
  horariosCerrados: {},
  cupos: {},
};

const enteroNoNeg = (n: unknown, def: number) => (Number.isInteger(n) && (n as number) >= 0 ? (n as number) : def);

/** Lo guardado en `Config`, limpio. Lo que no se entiende se ignora. */
export function normalizarManual(raw: unknown): ConfigManual {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const horas = Array.isArray(r.horarios) ? r.horarios.filter((h): h is string => typeof h === "string" && esHoraValida(h)) : [];
  const cerradas = Array.isArray(r.fechasCerradas) ? r.fechasCerradas.filter((f): f is string => typeof f === "string" && esFechaValida(f)) : [];
  const hc: Record<string, string[]> = {};
  if (r.horariosCerrados && typeof r.horariosCerrados === "object") {
    for (const [f, hs] of Object.entries(r.horariosCerrados as Record<string, unknown>)) {
      if (esFechaValida(f) && Array.isArray(hs)) hc[f] = hs.filter((h): h is string => typeof h === "string" && esHoraValida(h));
    }
  }
  const cupos: Record<string, number> = {};
  if (r.cupos && typeof r.cupos === "object") {
    for (const [k, v] of Object.entries(r.cupos as Record<string, unknown>)) {
      const [f, h] = k.split(" ");
      if (esFechaValida(f) && esHoraValida(h ?? "") && Number.isInteger(v) && (v as number) >= 0) cupos[k] = v as number;
    }
  }
  // 11 dic 2026: los horarios ya no se eligen; son siempre los de agencia
  // (`HORARIOS_AGENCIA`). Lo guardado de antes (los 10 del público) se ignora.
  void horas;
  return {
    horarios: MANUAL_VACIO.horarios,
    cupoPorHorario: enteroNoNeg(r.cupoPorHorario, CUPO_MANUAL_POR_DEFECTO),
    fechasCerradas: Array.from(new Set(cerradas)).sort(),
    horariosCerrados: hc,
    cupos,
  };
}

function sumarDias(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Fechas abiertas según el calendario manual: hoy … hoy + 60, sin martes ni cerradas. */
export function fechasManual(cfg: ConfigManual, ahora: Date = new Date()): string[] {
  const hoy = ahoraEnMexico(ahora).fecha;
  const fuera: string[] = [];
  for (let i = 0; i <= DIAS_VENTANA; i++) {
    const f = sumarDias(hoy, i);
    if (!esMartes(f) && !cfg.fechasCerradas.includes(f)) fuera.push(f);
  }
  return fuera;
}

export function horariosManual(cfg: ConfigManual, fecha: string): HorarioJardin[] {
  if (!esFechaValida(fecha) || esMartes(fecha) || cfg.fechasCerradas.includes(fecha)) return [];
  const cerrados = cfg.horariosCerrados[fecha] ?? [];
  // Siempre los de agencia de ese día (8:00 solo sábado y domingo).
  return horariosDeAgencia(fecha)
    .filter((h) => !cerrados.includes(h))
    .map((hora) => ({ hora, cupo: cfg.cupos[`${fecha} ${hora}`] ?? cfg.cupoPorHorario }));
}

/** El proveedor manual, con la lectura de la base inyectada. */
export class ManualAvailability implements AvailabilityProvider {
  readonly fuente = "manual" as const;
  constructor(private leer: () => Promise<ConfigManual>, private ahora: () => Date = () => new Date()) {}
  async fechas() { return fechasManual(await this.leer(), this.ahora()); }
  async horarios(fecha: string) { return horariosManual(await this.leer(), fecha); }
}
