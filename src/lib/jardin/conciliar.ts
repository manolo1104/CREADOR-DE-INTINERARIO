/**
 * Red de seguridad del webhook (corre con `/api/cron/conciliar-pagos`, cada
 * hora): las órdenes que siguen «pendiente_pago» después de 10 minutos se
 * revisan contra Stripe. Si la sesión se pagó y el aviso no llegó, se marca
 * pagada y sale la alerta, igual que con el webhook.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { manejarEventoJardin } from "./webhook";
import { depsWebhookJardin } from "./webhookDeps";

export interface ResultadoConciliacionJardin { revisadas: number; pagadas: number; canceladas: number; errores: number }

export async function conciliarJardin(opciones: { dry?: boolean } = {}): Promise<ResultadoConciliacionJardin> {
  const ahora = Date.now();
  const ordenes = await prisma.boletoJardinOrden.findMany({
    where: {
      estado: "pendiente_pago",
      stripeSessionId: { not: null },
      createdAt: { gte: new Date(ahora - 72 * 3_600_000), lte: new Date(ahora - 10 * 60_000) },
    },
    select: { id: true, stripeSessionId: true },
    take: 100,
  });
  const r: ResultadoConciliacionJardin = { revisadas: ordenes.length, pagadas: 0, canceladas: 0, errores: 0 };
  for (const o of ordenes) {
    try {
      const s = await stripe.checkout.sessions.retrieve(o.stripeSessionId!);
      const tipo = s.payment_status === "paid" ? "checkout.session.completed" : s.status === "expired" ? "checkout.session.expired" : null;
      if (!tipo || opciones.dry) continue;
      const res = await manejarEventoJardin({ type: tipo, data: { object: s } } as unknown as Stripe.Event, depsWebhookJardin);
      if (res === "pagado") r.pagadas++;
      if (res === "cancelado") r.canceladas++;
    } catch (e) {
      r.errores++;
      logger.error("jardin_conciliar_fallo", { orden: o.id, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  return r;
}
