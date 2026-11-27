import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { registrarEnBitacora } from "@/lib/admin/bitacora";
import { logger } from "@/lib/logger";
import { puedeHacer, quienPuede } from "@/lib/jardin/admin";
import { enviarReembolso } from "@/lib/jardin/correos";

export const dynamic = "force-dynamic";

/**
 * POST { confirmar: "<folio>" } → reembolso TOTAL en Stripe.
 *
 * Es la excepción de la política (Manolo, 27 nov 2026): Las Pozas se quedó sin
 * cupo entre el pago del cliente y nuestra compra. Se pide escribir el folio
 * para confirmar: no hay vuelta atrás. La comisión de Stripe no se recupera.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  const body = await req.json().catch(() => ({}));
  const o = await prisma.boletoJardinOrden.findUnique({
    where: { id: params.id },
    select: { id: true, folio: true, estado: true, total: true, stripePaymentIntentId: true, email: true, nombre: true, fechaVisita: true, horario: true, adultos: true, reducidos: true, menores: true, guiaIngles: true, subtotalBoletos: true, cargoServicio: true, whatsapp: true, locale: true, politicasAceptadasEn: true, fuenteDisponibilidad: true },
  });
  if (!o) return NextResponse.json({ error: "La orden no existe" }, { status: 404 });
  if (String(body.confirmar ?? "").trim().toUpperCase() !== o.folio) {
    return NextResponse.json({ error: `Escribe el folio ${o.folio} para confirmar el reembolso.` }, { status: 400 });
  }
  const motivo = puedeHacer("reembolsar", o.estado, false);
  if (motivo) return NextResponse.json({ error: motivo }, { status: 409 });
  if (!o.stripePaymentIntentId) return NextResponse.json({ error: "La orden no tiene el pago de Stripe registrado." }, { status: 409 });

  let refundId: string;
  try {
    const r = await stripe.refunds.create(
      { payment_intent: o.stripePaymentIntentId, reason: "requested_by_customer", metadata: { producto: "boletos-jardin", folio: o.folio } },
      { idempotencyKey: `jardin-reembolso-${o.id}` },
    );
    refundId = r.id;
  } catch (e) {
    logger.error("jardin_reembolso_fallo", { orden: o.folio, reason: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: `Stripe no hizo el reembolso: ${e instanceof Error ? e.message : "error"}` }, { status: 502 });
  }

  await prisma.boletoJardinOrden.update({
    where: { id: o.id },
    data: { estado: "reembolsado", reembolsadoEn: new Date(), stripeRefundId: refundId },
  });
  await registrarEnBitacora({ accion: "modificó", entidad: "boletos jardín", referencia: o.folio, resumen: `Reembolso total de $${o.total} (Las Pozas sin cupo)` });
  await enviarReembolso({ ...o, id: o.id }).catch((e) =>
    logger.error("jardin_correo_reembolso_fallo", { orden: o.folio, reason: e instanceof Error ? e.message : String(e) }));
  return NextResponse.json({ ok: true, refundId });
}
