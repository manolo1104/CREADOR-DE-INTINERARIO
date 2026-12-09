import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import type Stripe from "stripe";

import { asLocale, localePath } from "@/lib/i18n/config";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { manejarEventoJardin } from "@/lib/jardin/webhook";
import { depsWebhookJardin } from "@/lib/jardin/webhookDeps";
import { fechaLarga, horaBonita } from "@/lib/jardin/correos";
import { GUIA_EN_TAQUILLA, GUIA_EN_TAQUILLA_OTRO_IDIOMA, RUTA_JARDIN } from "@/lib/jardin/config";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return { title: "Gracias · Boletos Las Pozas", robots: { index: false, follow: false } };
}

/**
 * La página a la que vuelve Stripe. Si el pago ya está hecho y el webhook aún
 * no llegó, aquí mismo se registra (es la misma función, de una sola vez), para
 * que la alerta a Manolo no espere al aviso de Stripe.
 */
export default async function GraciasJardin({ searchParams }: { searchParams: { folio?: string; session_id?: string } }) {
  const en = asLocale(headers().get("x-locale")) === "en";
  const folio = String(searchParams.folio ?? "").slice(0, 40);
  let orden = folio
    ? await prisma.boletoJardinOrden.findUnique({
      where: { folio },
      select: { id: true, folio: true, estado: true, fechaVisita: true, horario: true, adultos: true, reducidos: true, menores: true, guiaIngles: true, total: true, email: true, stripeSessionId: true },
    })
    : null;

  if (orden && orden.estado === "pendiente_pago" && orden.stripeSessionId && searchParams.session_id === orden.stripeSessionId) {
    try {
      const s = await stripe.checkout.sessions.retrieve(orden.stripeSessionId);
      if (s.payment_status === "paid" && s.metadata?.ordenId === orden.id) {
        await manejarEventoJardin({ type: "checkout.session.completed", data: { object: s } } as unknown as Stripe.Event, depsWebhookJardin);
        orden = { ...orden, estado: "pagado" };
      }
    } catch (e) {
      logger.warn("jardin_gracias_stripe", { reason: e instanceof Error ? e.message : String(e) });
    }
  }

  const pagado = orden && ["pagado", "comprado_en_las_pozas", "voucher_enviado"].includes(orden.estado);
  const volver = localePath(en ? "/las-pozas-tickets" : RUTA_JARDIN, en ? "en" : "es");

  return (
    <main className="min-h-[70vh] bg-negro px-4 pb-20 pt-32 text-crema sm:px-6">
      <div className="mx-auto max-w-xl">
        {!orden ? (
          <>
            <h1 className="font-cormorant text-[40px] font-light">{en ? "We couldn't find that order" : "No encontramos esa orden"}</h1>
            <Link href={volver} className="mt-6 inline-block text-dorado underline">{en ? "Back to tickets" : "Volver a los boletos"}</Link>
          </>
        ) : pagado ? (
          <>
            <p className="font-dm text-[12px] uppercase tracking-[0.18em] text-dorado">{en ? "Payment received" : "Pago recibido"} · {orden.folio}</p>
            <h1 className="mt-2 font-cormorant text-[42px] font-light leading-tight">{en ? "Thank you! We're confirming your tickets." : "¡Gracias! Estamos confirmando tus boletos."}</h1>
            <p className="mt-4 font-dm text-[15px] leading-relaxed text-crema/75">
              {en
                ? <>We'll email your <strong>voucher</strong> to {orden.email}. Show it with an ID at the pre-booking ticket office.</>
                : <>Te mandaremos el <strong>comprobante</strong> a {orden.email}. Preséntalo con una identificación en la taquilla de pre-reservas.</>}
            </p>
            <dl className="mt-6 space-y-2 rounded-2xl border border-crema/10 p-5 font-dm text-[14px] text-crema/80">
              <div className="flex justify-between"><dt>{en ? "Date" : "Fecha"}</dt><dd>{fechaLarga(orden.fechaVisita, en)}</dd></div>
              <div className="flex justify-between"><dt>{en ? "Time slot" : "Horario"}</dt><dd>{horaBonita(orden.horario)}</dd></div>
              <div className="flex justify-between"><dt>{en ? "Tickets" : "Boletos"}</dt><dd>{orden.adultos + orden.reducidos + orden.menores}</dd></div>
              <div className="flex justify-between"><dt>{en ? "Paid" : "Pagado"}</dt><dd>${orden.total.toLocaleString("es-MX")} MXN</dd></div>
            </dl>
            <p className="mt-4 font-dm text-[13px] text-crema/60">
              {orden.guiaIngles
                ? (en ? `Remember: your English-speaking guide ($${GUIA_EN_TAQUILLA_OTRO_IDIOMA} per person) is paid at the garden.` : `Recuerda: tu guía en inglés ($${GUIA_EN_TAQUILLA_OTRO_IDIOMA} por persona) se paga en el jardín.`)
                : (en ? `Remember: the mandatory guide ($${GUIA_EN_TAQUILLA} per person) is paid at the garden.` : `Recuerda: la guía obligatoria ($${GUIA_EN_TAQUILLA} por persona) se paga en el jardín.`)}
            </p>
            <Link href={localePath("/tours-en-xilitla", en ? "en" : "es")} className="mt-8 inline-flex min-h-[48px] items-center rounded-full bg-dorado px-6 font-dm text-[15px] font-medium text-negro hover:bg-lima">
              {en ? "Tours in Xilitla" : "Tours en Xilitla"}
            </Link>
          </>
        ) : (
          <>
            <h1 className="font-cormorant text-[40px] font-light">{en ? "Your payment is not confirmed yet" : "Tu pago aún no está confirmado"}</h1>
            <p className="mt-4 font-dm text-[15px] text-crema/75">
              {en ? "If you completed it, you'll get a confirmation email in a few minutes." : "Si lo completaste, te llegará un correo de confirmación en unos minutos."}
            </p>
            <Link href={volver} className="mt-6 inline-block text-dorado underline">{en ? "Back to tickets" : "Volver a los boletos"}</Link>
          </>
        )}
      </div>
    </main>
  );
}
