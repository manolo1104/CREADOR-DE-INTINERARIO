/**
 * Venta de boletos del Jardín Escultórico Edward James (Las Pozas, Xilitla).
 * Distribuidor oficial por convenio escrito (27 nov 2026).
 *
 * Cómo funciona: el cliente paga aquí (boletos + cargo por servicio), Manolo
 * aparta/compra en el sistema oficial y le manda el comprobante para recoger
 * los boletos en la taquilla de pre-reservas.
 *
 * 🔴 Los PRECIOS DEL JARDÍN no se escriben aquí: salen de `POZAS_ACCESO`
 * (`lib/lasPozasAcceso.ts`), la misma constante que usan la ficha y el blog.
 * Si el jardín cambia una tarifa, se cambia allá y la venta la sigue.
 *
 * Este archivo lo importa también la página pública: nada de servidor aquí.
 */
import { POZAS_ACCESO } from "@/lib/lasPozasAcceso";

export type TipoBoleto = "adulto" | "reducido" | "menor";

/** MXN por boleto, por tipo. El menor de 6 entra gratis pero se registra. */
export const PRECIOS_BOLETO: Record<TipoBoleto, number> = {
  adulto: POZAS_ACCESO.adulto,
  reducido: POZAS_ACCESO.reducida,
  menor: 0,
};

/** MXN que cobramos por cada boleto PAGADO (los de menores de 6 no lo llevan). Decisión de Manolo, 27 nov 2026. */
export const CARGO_SERVICIO_POR_BOLETO = 40;

/** Lo mismo que permite el sistema oficial por compra. Cuenta también a los menores de 6. */
export const MAX_BOLETOS = 15;

/** Hasta cuántos días adelante vende el jardín. */
export const DIAS_VENTANA = POZAS_ACCESO.reservaHastaDias;

/** Guía obligatoria: se paga en la taquilla de Las Pozas, NO aquí. */
export const GUIA_EN_TAQUILLA = POZAS_ACCESO.guiaEspanol;
export const GUIA_EN_TAQUILLA_OTRO_IDIOMA = POZAS_ACCESO.guiaOtroIdioma;

/** Martes = 2 (0 = domingo). El jardín cierra los martes. */
export const DIA_CERRADO = 2;

/**
 * Los únicos horarios que se venden (Manolo, 11 dic 2026: «solo vende los 4
 * horarios que yo puedo vender»): los de la plataforma de AGENCIAS de Las
 * Pozas, según su correo. 8:00 solo sábado y domingo; 11:30, 13:00 y 14:00
 * todos los días que abre el jardín. Antes se vendían los 10 turnos del
 * público (8:00 … 16:00), que la agencia no puede comprar.
 */
export const HORARIOS_AGENCIA = ["08:00", "11:30", "13:00", "14:00"] as const;
/** El horario de 8:00 solo existe sábado y domingo. */
export const HORARIO_SOLO_FIN_DE_SEMANA = "08:00";
/** Los horarios del calendario manual: los de agencia. */
export const HORARIOS_BASE: string[] = [...HORARIOS_AGENCIA];

/** Cupo de respaldo por horario cuando se usa el calendario manual sin cupo puesto. */
export const CUPO_MANUAL_POR_DEFECTO = 20;

/** Ruta pública (español / inglés). */
export const RUTA_JARDIN = "/boletos-jardin-edward-james";
export const RUTA_JARDIN_EN = "/en/las-pozas-tickets";

/** Lo que va en la metadata de Stripe para reconocer el cobro. SIN `tourId`: así el flujo de tours lo ignora. */
export const PRODUCTO_STRIPE = "boletos-jardin";

/**
 * Versión del texto de políticas que el cliente aceptó. Si cambia el texto en
 * `politicas.ts`, se sube la versión: cada orden guarda cuál aceptó.
 */
export const VERSION_POLITICAS = "2026-11-27";

/** Minutos que vive la sesión de pago de Stripe (el mínimo que permite Stripe son 30). */
export const MINUTOS_SESION_PAGO = 30;

/** Estados de una orden, en orden de avance (más reembolsado y cancelado). */
export const ESTADOS_ORDEN = [
  "pendiente_pago",
  "pagado",
  "comprado_en_las_pozas",
  "voucher_enviado",
  "reembolsado",
  "cancelado",
] as const;
export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

/** Los estados en que la venta cuenta como dinero cobrado. */
export const ESTADOS_COBRADOS: readonly EstadoOrden[] = ["pagado", "comprado_en_las_pozas", "voucher_enviado"];

export const ETIQUETA_ESTADO: Record<EstadoOrden, string> = {
  pendiente_pago: "Pendiente de pago",
  pagado: "Pagado · falta comprar",
  comprado_en_las_pozas: "Comprado · falta enviar",
  voucher_enviado: "Voucher enviado",
  reembolsado: "Reembolsado",
  cancelado: "Cancelado",
};
