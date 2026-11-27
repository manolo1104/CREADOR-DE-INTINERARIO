/** Las dependencias reales del webhook del jardín: Prisma y Brevo. */
import { prisma } from "@/lib/prisma";
import { logger, actividad, mxn } from "@/lib/logger";
import { registrarEnBitacora, SISTEMA } from "@/lib/admin/bitacora";
import type { DepsWebhookJardin, OrdenWebhook } from "./webhook";
import { enviarAlertaCompra, enviarPagoRecibido } from "./correos";

const SEL = { id: true, folio: true, total: true, estado: true, alertaEnviadaEn: true } as const;

async function ordenCompleta(id: string) {
  const o = await prisma.boletoJardinOrden.findUnique({ where: { id }, select: { id: true, folio: true, fechaVisita: true, horario: true, adultos: true, reducidos: true, menores: true, guiaIngles: true, subtotalBoletos: true, cargoServicio: true, total: true, nombre: true, email: true, whatsapp: true, locale: true, politicasAceptadasEn: true, fuenteDisponibilidad: true } });
  if (!o) throw new Error(`orden ${id} no existe`);
  return o;
}

export const depsWebhookJardin: DepsWebhookJardin = {
  async marcarPagada(ordenId, { sessionId, paymentIntentId, montoCentavos }) {
    // Atómico: solo pasa si seguía pendiente (o se había cancelado por expirar
    // y aun así Stripe la cobró: el dinero manda).
    const r = await prisma.boletoJardinOrden.updateMany({
      where: { id: ordenId, estado: { in: ["pendiente_pago", "cancelado"] } },
      data: { estado: "pagado", pagadoEn: new Date(), stripeSessionId: sessionId, stripePaymentIntentId: paymentIntentId, canceladoEn: null },
    });
    if (r.count !== 1) return null;
    const o = await prisma.boletoJardinOrden.findUnique({ where: { id: ordenId }, select: SEL });
    if (o) {
      actividad("🎟️  BOLETOS JARDÍN PAGADOS", mxn(montoCentavos / 100), o.folio);
      await registrarEnBitacora({ actor: SISTEMA, accion: "modificó", entidad: "boletos jardín", referencia: o.folio, resumen: `Pagó ${mxn(montoCentavos / 100)} en línea` }).catch(() => {});
    }
    return o as OrdenWebhook | null;
  },
  async buscar(ordenId) {
    return prisma.boletoJardinOrden.findUnique({ where: { id: ordenId }, select: SEL });
  },
  async reclamarAlerta(ordenId) {
    const r = await prisma.boletoJardinOrden.updateMany({ where: { id: ordenId, alertaEnviadaEn: null }, data: { alertaEnviadaEn: new Date() } });
    return r.count === 1;
  },
  async soltarAlerta(ordenId) {
    await prisma.boletoJardinOrden.update({ where: { id: ordenId }, data: { alertaEnviadaEn: null } });
  },
  async marcarCancelada(ordenId, sessionId) {
    const r = await prisma.boletoJardinOrden.updateMany({
      where: { id: ordenId, stripeSessionId: sessionId, estado: "pendiente_pago" },
      data: { estado: "cancelado", canceladoEn: new Date(), notas: "La sesión de pago expiró sin pagar" },
    });
    return r.count === 1;
  },
  async marcarReembolsada(paymentIntentId, refundId) {
    const o = await prisma.boletoJardinOrden.findUnique({ where: { stripePaymentIntentId: paymentIntentId }, select: SEL });
    if (!o || o.estado === "reembolsado") return null;
    await prisma.boletoJardinOrden.update({
      where: { id: o.id },
      data: { estado: "reembolsado", reembolsadoEn: new Date(), ...(refundId ? { stripeRefundId: refundId } : {}) },
    });
    return { ...o, estado: "reembolsado" };
  },
  async alertarManolo(ordenId) {
    await enviarAlertaCompra(await ordenCompleta(ordenId));
  },
  async avisarCliente(ordenId) {
    await enviarPagoRecibido(await ordenCompleta(ordenId));
  },
  log(evento, datos) {
    logger.warn(evento, datos);
  },
};
