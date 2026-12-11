/**
 * Las reglas de la venta de boletos del jardín, puras (sin base ni red) para
 * poder probarlas: cuánto se cobra y si un pedido se puede vender.
 *
 * Ejemplo (Manolo, 27 nov 2026): 2 adultos + 1 niño de 8 + 1 bebé
 *   boletos 2×$180 + $120 = $480 · cargo 3×$40 = $120 · total $600.
 */
import {
  CARGO_SERVICIO_POR_BOLETO, DIA_CERRADO, DIAS_VENTANA, HORARIOS_AGENCIA, HORARIO_SOLO_FIN_DE_SEMANA, MAX_BOLETOS, PRECIOS_BOLETO,
} from "./config";

export interface Cantidades {
  adultos: number;
  reducidos: number;
  menores: number;
}

export interface Desglose {
  /** Boletos que se pagan (adultos + reducidos). */
  boletosPagados: number;
  /** Todos los boletos, menores incluidos. */
  boletosTotales: number;
  subtotalAdultos: number;
  subtotalReducidos: number;
  /** Lo que se le paga al jardín. */
  subtotalBoletos: number;
  /** Nuestro margen bruto (antes de la comisión de Stripe). */
  cargoServicio: number;
  total: number;
}

const entero = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 ? (n as number) : NaN);

/** Normaliza lo que llega del navegador. NaN si algo no es un entero ≥ 0. */
export function leerCantidades(raw: unknown): Cantidades {
  const r = (raw ?? {}) as Record<string, unknown>;
  return { adultos: entero(r.adultos), reducidos: entero(r.reducidos), menores: entero(r.menores) };
}

export function calcularTotal(c: Cantidades): Desglose {
  const boletosPagados = c.adultos + c.reducidos;
  const subtotalAdultos = c.adultos * PRECIOS_BOLETO.adulto;
  const subtotalReducidos = c.reducidos * PRECIOS_BOLETO.reducido;
  const subtotalBoletos = subtotalAdultos + subtotalReducidos;
  const cargoServicio = boletosPagados * CARGO_SERVICIO_POR_BOLETO;
  return {
    boletosPagados,
    boletosTotales: boletosPagados + c.menores,
    subtotalAdultos,
    subtotalReducidos,
    subtotalBoletos,
    cargoServicio,
    total: subtotalBoletos + cargoServicio,
  };
}

// ── Fechas y horas en México ────────────────────────────────────────────────

const TZ = "America/Mexico_City";

/** YYYY-MM-DD y HH:MM de un instante, en hora de México. */
export function ahoraEnMexico(ahora: Date = new Date()): { fecha: string; hora: string } {
  const fecha = ahora.toLocaleDateString("en-CA", { timeZone: TZ });
  const hora = ahora.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  return { fecha, hora };
}

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function esFechaValida(ymd: string): boolean {
  if (!RE_FECHA.test(ymd)) return false;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function esHoraValida(hhmm: string): boolean {
  return RE_HORA.test(hhmm);
}

/** Día de la semana (0 = domingo) de un YYYY-MM-DD. */
export function diaDeSemana(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

export function esMartes(ymd: string): boolean {
  return diaDeSemana(ymd) === DIA_CERRADO;
}

/**
 * Los horarios que se venden ese día: los de la plataforma de agencias
 * (`HORARIOS_AGENCIA`); el de 8:00 solo sábado y domingo (11 dic 2026).
 */
export function horariosDeAgencia(ymd: string): string[] {
  const finDeSemana = [0, 6].includes(diaDeSemana(ymd));
  return HORARIOS_AGENCIA.filter((h) => finDeSemana || h !== HORARIO_SOLO_FIN_DE_SEMANA);
}

export function esHorarioDeAgencia(ymd: string, hora: string): boolean {
  return horariosDeAgencia(ymd).includes(hora);
}

function diasEntre(desde: string, hasta: string): number {
  const a = desde.split("-").map(Number);
  const b = hasta.split("-").map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86_400_000);
}

/**
 * ¿La fecha cae dentro de lo que vende el jardín (hoy … hoy + 60) y no es
 * martes? `martesAbierto`: el sistema OFICIAL abrió ese martes (temporada
 * alta: el 22 y 29 de dic 2026 vienen abiertos). Sin esa confirmación, martes
 * cerrado siempre.
 */
export function fechaVendible(ymd: string, ahora: Date = new Date(), martesAbierto = false): boolean {
  if (!esFechaValida(ymd) || (esMartes(ymd) && !martesAbierto)) return false;
  const dias = diasEntre(ahoraEnMexico(ahora).fecha, ymd);
  return dias >= 0 && dias <= DIAS_VENTANA;
}

/**
 * ¿El horario ya pasó? Manolo (27 nov): se vende el mismo día mientras el
 * sitio oficial tenga cupo; solo se oculta el horario que ya empezó.
 */
export function horarioPasado(fecha: string, hora: string, ahora: Date = new Date()): boolean {
  const mx = ahoraEnMexico(ahora);
  if (fecha !== mx.fecha) return diasEntre(mx.fecha, fecha) < 0;
  return hora <= mx.hora;
}

// ── El pedido completo ─────────────────────────────────────────────────────

export interface PedidoJardin {
  fecha: string;
  hora: string;
  cantidades: Cantidades;
  nombre: string;
  email: string;
  whatsapp: string;
  aceptaPoliticas: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Revisa un pedido antes de cobrar. Devuelve el motivo (para mostrarlo tal
 * cual al cliente) o null si se puede vender. La disponibilidad del horario
 * se revisa aparte, contra el jardín.
 */
export function validarPedido(p: PedidoJardin, ahora: Date = new Date(), martesAbierto = false): string | null {
  const { adultos, reducidos, menores } = p.cantidades;
  if ([adultos, reducidos, menores].some((n) => !Number.isInteger(n) || n < 0)) return "Revisa la cantidad de boletos.";
  if (adultos + reducidos < 1) return "Elige al menos un boleto de adulto, niño (6 a 12) o adulto mayor.";
  if (adultos + reducidos + menores > MAX_BOLETOS) return `El máximo son ${MAX_BOLETOS} boletos por compra, contando a los menores de 6.`;
  if (!esFechaValida(p.fecha)) return "Elige una fecha.";
  if (esMartes(p.fecha) && !martesAbierto) return "El jardín cierra los martes.";
  if (!fechaVendible(p.fecha, ahora, martesAbierto)) return `Solo se venden boletos de hoy a ${DIAS_VENTANA} días.`;
  if (!esHoraValida(p.hora)) return "Elige un horario.";
  if (!esHorarioDeAgencia(p.fecha, p.hora)) return "Ese horario no está a la venta. Elige otro.";
  if (horarioPasado(p.fecha, p.hora, ahora)) return "Ese horario ya pasó. Elige otro.";
  if (p.nombre.trim().length < 3) return "Escribe el nombre de quien recoge los boletos.";
  if (!EMAIL_RE.test(p.email.trim()) || p.email.length > 200) return "Revisa tu correo electrónico.";
  if (p.whatsapp.replace(/\D/g, "").length < 10) return "Revisa tu WhatsApp (10 dígitos).";
  if (!p.aceptaPoliticas) return "Para pagar tienes que aceptar las políticas.";
  return null;
}

/**
 * ¿Le sirve ese horario? Quien pide guía en inglés solo puede tomar un
 * horario que la tenga (Las Pozas la marca por horario).
 */
export function horarioSirve(h: { guiaIngles?: boolean }, quiereGuiaIngles: boolean): boolean {
  return !quiereGuiaIngles || !!h.guiaIngles;
}

/** Lo que el grupo paga de guía en la taquilla (no se cobra aquí). */
export function guiaEnTaquilla(personas: number, ingles: boolean, precios: { espanol: number; ingles: number }): number {
  return personas * (ingles ? precios.ingles : precios.espanol);
}

/** Folio corto para el cliente: «BJ» + base 36 del momento + 2 al azar. */
export function nuevoFolio(ahora: Date = new Date(), azar: () => number = Math.random): string {
  const extra = Math.floor(azar() * 36 * 36).toString(36).padStart(2, "0");
  return `BJ${ahora.getTime().toString(36).toUpperCase()}${extra.toUpperCase()}`;
}
