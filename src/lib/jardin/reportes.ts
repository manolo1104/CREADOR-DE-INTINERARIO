/**
 * Cuánto dejan los boletos del jardín, separado: lo que se le paga a Las Pozas
 * (costo de los boletos) y nuestro cargo por servicio (margen). Puro.
 * NO entra al corte con el socio (Manolo, 27 nov 2026).
 */
import { COMISION_STRIPE } from "@/lib/admin/corteSemanal";
import { ESTADOS_COBRADOS } from "./config";

export interface OrdenParaReporte {
  estado: string;
  adultos: number;
  reducidos: number;
  menores: number;
  subtotalBoletos: number;
  cargoServicio: number;
  total: number;
}

export interface ResumenJardin {
  ordenes: number;
  boletos: number;
  /** Cobrado a clientes (boletos + cargo). */
  ventas: number;
  /** Lo que pasa a Las Pozas. */
  costoBoletos: number;
  /** Nuestro margen bruto. */
  cargoServicio: number;
  /** Estimada: 3.6 % + IVA sobre lo cobrado (como en el corte). */
  comisionStripe: number;
  /** Cargo − comisión de Stripe. */
  margenNeto: number;
  /** Pagadas que aún no se compran en Las Pozas. */
  porComprar: number;
  /** Compradas que aún no se mandan al cliente. */
  porEnviar: number;
}

export function resumirJardin(ordenes: OrdenParaReporte[]): ResumenJardin {
  const cobradas = ordenes.filter((o) => (ESTADOS_COBRADOS as readonly string[]).includes(o.estado));
  const ventas = cobradas.reduce((s, o) => s + o.total, 0);
  const costoBoletos = cobradas.reduce((s, o) => s + o.subtotalBoletos, 0);
  const cargoServicio = cobradas.reduce((s, o) => s + o.cargoServicio, 0);
  const comisionStripe = Math.round(ventas * COMISION_STRIPE);
  return {
    ordenes: cobradas.length,
    boletos: cobradas.reduce((s, o) => s + o.adultos + o.reducidos + o.menores, 0),
    ventas,
    costoBoletos,
    cargoServicio,
    comisionStripe,
    margenNeto: cargoServicio - comisionStripe,
    porComprar: ordenes.filter((o) => o.estado === "pagado").length,
    porEnviar: ordenes.filter((o) => o.estado === "comprado_en_las_pozas").length,
  };
}
