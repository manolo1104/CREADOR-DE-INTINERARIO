/** Un horario de visita con su cupo. */
export interface HorarioJardin {
  /** HH:MM en hora de México. */
  hora: string;
  /** Lugares que quedan. */
  cupo: number;
  /** El id del horario en el sistema de Las Pozas (solo si vino de ahí). */
  idLasPozas?: number;
  /** Las Pozas marca los horarios con guía en inglés. */
  guiaIngles?: boolean;
}

export type FuenteDisponibilidad = "las-pozas" | "manual";

/**
 * De dónde sale la disponibilidad. Dos implementaciones: `LasPozasSync` (lee
 * el sistema oficial) y `ManualAvailability` (calendario del panel).
 */
export interface AvailabilityProvider {
  readonly fuente: FuenteDisponibilidad;
  /** Fechas abiertas (YYYY-MM-DD). */
  fechas(): Promise<string[]>;
  /** Horarios de una fecha. `fresco` salta la caché (antes de cobrar). */
  horarios(fecha: string, opciones?: { fresco?: boolean }): Promise<HorarioJardin[]>;
}

export type MotivoFallaSync = "apagado" | "captcha" | "http" | "formato" | "red" | "sesion";

/** Falla de la sincronización: quien la recibe cae al calendario manual. */
export class ErrorSync extends Error {
  constructor(public motivo: MotivoFallaSync, detalle: string) {
    super(`${motivo}: ${detalle}`);
    this.name = "ErrorSync";
  }
}
