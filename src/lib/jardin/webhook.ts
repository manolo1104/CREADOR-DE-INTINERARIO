/**
 * Lo que hace el webhook de Stripe con los cobros de boletos del jardín.
 * Puro: la base y los correos se inyectan (`webhookDeps.ts` los conecta).
 *
 *  · checkout.session.completed (pagada) → la orden pasa de pendiente_pago a
 *    pagado UNA sola vez (paso atómico), se avisa a Manolo y al cliente.
 *  · checkout.session.expired → cancelado (si seguía pendiente).
 *  · charge.refunded (total) de una orden nuestra → reembolsado.
 *
 * Si algo falla, lanza: la ruta contesta 500 y Stripe reintenta. Reintentar es
 * seguro: el paso a «pagado» solo ocurre una vez y la alerta lleva su marca.
 */
import type Stripe from "stripe";
import { PRODUCTO_STRIPE } from "./config";

export interface OrdenWebhook {
  id: string;
  folio: string;
  total: number;
  estado: string;
  alertaEnviadaEn: Date | null;
}

export interface DepsWebhookJardin {
  /** pendiente_pago → pagado, atómico. Devuelve la orden si ESTA llamada la cambió; null si ya estaba pagada o no existe. */
  marcarPagada(ordenId: string, datos: { sessionId: string; paymentIntentId: string | null; montoCentavos: number }): Promise<OrdenWebhook | null>;
  /** La orden, como esté (para reintentos de la alerta). */
  buscar(ordenId: string): Promise<OrdenWebhook | null>;
  /** Marca la alerta como enviada; false si otro ya la había marcado. */
  reclamarAlerta(ordenId: string): Promise<boolean>;
  soltarAlerta(ordenId: string): Promise<void>;
  marcarCancelada(ordenId: string, sessionId: string): Promise<boolean>;
  /** Por PaymentIntent; null si no es nuestra o ya estaba reembolsada. */
  marcarReembolsada(paymentIntentId: string, refundId: string | null): Promise<OrdenWebhook | null>;
  alertarManolo(ordenId: string): Promise<void>;
  avisarCliente(ordenId: string): Promise<void>;
  log?(evento: string, datos: Record<string, unknown>): void;
}

export type ResultadoJardin = "ignorado" | "pagado" | "ya-pagado" | "cancelado" | "reembolsado";

/** ¿Este cobro es de boletos del jardín? Solo por la metadata que pone nuestro checkout. */
export function esCobroDelJardin(meta: Stripe.Metadata | null | undefined): boolean {
  return meta?.producto === PRODUCTO_STRIPE && !!meta?.ordenId;
}

const idDe = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? null);

export async function manejarEventoJardin(event: Stripe.Event, deps: DepsWebhookJardin): Promise<ResultadoJardin> {
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (!esCobroDelJardin(s.metadata)) return "ignorado";
    if (s.payment_status !== "paid") return "ignorado";
    const ordenId = s.metadata!.ordenId;
    const montoCentavos = s.amount_total ?? 0;
    const cambio = await deps.marcarPagada(ordenId, { sessionId: s.id, paymentIntentId: idDe(s.payment_intent), montoCentavos });
    const orden = cambio ?? (await deps.buscar(ordenId));
    if (!orden) throw new Error(`orden ${ordenId} no existe`);
    if (orden.total * 100 !== montoCentavos) {
      deps.log?.("jardin_monto_distinto", { orden: orden.folio, esperado: orden.total * 100, cobrado: montoCentavos });
    }
    // La alerta a Manolo es lo que no se puede perder: se reclama, se manda y,
    // si falla, se suelta y se lanza para que Stripe reintente.
    if (!orden.alertaEnviadaEn && (await deps.reclamarAlerta(orden.id))) {
      try {
        await deps.alertarManolo(orden.id);
      } catch (e) {
        await deps.soltarAlerta(orden.id).catch(() => {});
        throw e;
      }
      // El correo al cliente va junto con la alerta (una sola vez). Si falla, no se reintenta todo por él.
      await deps.avisarCliente(orden.id).catch((e) =>
        deps.log?.("jardin_correo_cliente_fallo", { orden: orden.folio, reason: e instanceof Error ? e.message : String(e) }));
    }
    return cambio ? "pagado" : "ya-pagado";
  }

  if (event.type === "checkout.session.expired") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (!esCobroDelJardin(s.metadata)) return "ignorado";
    return (await deps.marcarCancelada(s.metadata!.ordenId, s.id)) ? "cancelado" : "ignorado";
  }

  if (event.type === "charge.refunded") {
    const c = event.data.object as Stripe.Charge;
    const pi = idDe(c.payment_intent);
    if (!pi || !c.refunded) return "ignorado"; // solo reembolsos totales
    const refundId = c.refunds?.data?.[0]?.id ?? null;
    return (await deps.marcarReembolsada(pi, refundId)) ? "reembolsado" : "ignorado";
  }

  return "ignorado";
}
