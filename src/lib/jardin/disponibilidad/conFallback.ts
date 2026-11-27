/**
 * La disponibilidad que ve el cliente: primero Las Pozas; si falla (o está
 * apagada), el calendario manual, y se avisa. Pura: la base, el correo y el
 * reloj se inyectan (`index.ts` los conecta).
 */
import type { AvailabilityProvider, FuenteDisponibilidad, HorarioJardin } from "./tipos";
import { ErrorSync } from "./tipos";

export interface Resultado<T> { fuente: FuenteDisponibilidad; valor: T; falla?: string }

export interface Ganchos {
  alFallar?: (e: ErrorSync) => Promise<void> | void;
  alFuncionar?: () => Promise<void> | void;
}

export class ConFallback {
  constructor(
    private sync: AvailabilityProvider | null,
    private manual: AvailabilityProvider,
    private ganchos: Ganchos = {},
  ) {}

  fechas(): Promise<Resultado<string[]>> {
    return this.intentar((p) => p.fechas());
  }

  horarios(fecha: string, opciones: { fresco?: boolean } = {}): Promise<Resultado<HorarioJardin[]>> {
    return this.intentar((p) => p.horarios(fecha, opciones));
  }

  private async intentar<T>(fn: (p: AvailabilityProvider) => Promise<T>): Promise<Resultado<T>> {
    if (this.sync) {
      try {
        const valor = await fn(this.sync);
        await Promise.resolve(this.ganchos.alFuncionar?.()).catch(() => {});
        return { fuente: this.sync.fuente, valor };
      } catch (e) {
        const err = e instanceof ErrorSync ? e : new ErrorSync("red", e instanceof Error ? e.message : String(e));
        await Promise.resolve(this.ganchos.alFallar?.(err)).catch(() => {});
        return { fuente: this.manual.fuente, valor: await fn(this.manual), falla: err.message };
      }
    }
    return { fuente: this.manual.fuente, valor: await fn(this.manual) };
  }
}

/**
 * Le quita al cupo lo que ya vendimos y Las Pozas aún no ve (o, en manual, todo
 * lo vendido). Los horarios que se quedan en 0 siguen en la lista (agotados).
 */
export function restarOcupados(horarios: HorarioJardin[], ocupados: Record<string, number>): HorarioJardin[] {
  return horarios.map((h) => ({ ...h, cupo: Math.max(0, h.cupo - (ocupados[h.hora] ?? 0)) }));
}

/** ¿Toca mandar otra alerta? Una cada `cadaMs` como mucho. */
export function tocaAlerta(ultimaAlerta: number | null, ahora: number, cadaMs: number): boolean {
  return ultimaAlerta == null || ahora - ultimaAlerta >= cadaMs;
}
