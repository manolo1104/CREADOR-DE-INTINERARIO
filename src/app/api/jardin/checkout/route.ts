import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { logger, actividad, mxn } from "@/lib/logger";
import { fechasJardin, horariosJardin } from "@/lib/jardin/disponibilidad";
import { calcularTotal, esMartes, horarioSirve, leerCantidades, nuevoFolio, validarPedido, type PedidoJardin } from "@/lib/jardin/reglas";
import {
  CARGO_SERVICIO_POR_BOLETO, MINUTOS_SESION_PAGO, PRECIOS_BOLETO, PRODUCTO_STRIPE, RUTA_JARDIN, RUTA_JARDIN_EN, VERSION_POLITICAS,
} from "@/lib/jardin/config";
import { metadataDelEquipo } from "@/lib/equipoInterno";
import { peticionDelEquipo } from "@/lib/serverTrack";
import type Stripe from "stripe";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/jardin/checkout — crea la orden y la sesión de pago de Stripe.
 *
 * El precio lo decide EL SERVIDOR (`calcularTotal`). Justo antes de crear la
 * sesión se vuelve a preguntar la disponibilidad SIN caché: si el horario ya
 * no tiene cupo para todos los boletos, 409 y no se cobra nada.
 *
 * La metadata lleva `producto=boletos-jardin` y NO lleva `tourId`: así el
 * webhook de tours, la conciliación de tours y el panel de reservas la ignoran.
 */
export async function POST(req: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) {
    logger.error("jardin_checkout_error", { reason: "STRIPE_SECRET_KEY missing" });
    return NextResponse.json({ error: "Pagos no disponibles temporalmente." }, { status: 503 });
  }
  const limited = rateLimit(req, { key: "jardin-checkout", limit: 8, windowMs: 60_000 });
  if (limited) return limited;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 }); }

  const en = body.locale === "en";
  const pedido: PedidoJardin = {
    fecha: String(body.fecha ?? ""),
    hora: String(body.hora ?? ""),
    cantidades: leerCantidades(body.cantidades),
    nombre: String(body.nombre ?? "").trim().slice(0, 120),
    email: String(body.email ?? "").trim().toLowerCase().slice(0, 200),
    whatsapp: String(body.whatsapp ?? "").trim().slice(0, 30),
    aceptaPoliticas: body.aceptaPoliticas === true,
  };
  const guiaIngles = body.guiaIngles === true;
  // Un martes solo se vende si el sistema OFICIAL lo abrió (temporada alta).
  let martesAbierto = false;
  if (esMartes(pedido.fecha)) {
    const f = await fechasJardin().catch(() => null);
    martesAbierto = !!f && f.fuente === "las-pozas" && f.valor.includes(pedido.fecha);
  }
  const motivo = validarPedido(pedido, new Date(), martesAbierto);
  if (motivo) return NextResponse.json({ error: motivo }, { status: 400 });

  const d = calcularTotal(pedido.cantidades);

  // ── Disponibilidad fresca, justo antes de cobrar ─────────────────────────
  let fuente: "las-pozas" | "manual";
  let idLasPozas: number | undefined;
  try {
    const r = await horariosJardin(pedido.fecha, { fresco: true });
    const h = r.valor.find((x) => x.hora === pedido.hora);
    if (h && !horarioSirve(h, guiaIngles)) {
      return NextResponse.json({
        error: en
          ? "That time slot has no English-speaking guide. Please choose one marked with an English guide."
          : "Ese horario no tiene guía en inglés. Elige uno marcado con guía en inglés.",
        sinCupo: true,
      }, { status: 409 });
    }
    if (!h || h.cupo < d.boletosTotales) {
      return NextResponse.json({
        error: en
          ? "That time slot no longer has room for all your tickets. Please choose another one."
          : "Ese horario ya no tiene lugar para todos tus boletos. Elige otro.",
        sinCupo: true,
      }, { status: 409 });
    }
    fuente = r.fuente;
    idLasPozas = h.idLasPozas;
  } catch (e) {
    logger.error("jardin_checkout_dispo", { reason: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "No pudimos confirmar la disponibilidad. Intenta en un momento." }, { status: 503 });
  }

  const orden = await prisma.boletoJardinOrden.create({
    data: {
      folio: nuevoFolio(),
      fechaVisita: pedido.fecha,
      horario: pedido.hora,
      horarioIdLasPozas: idLasPozas ?? null,
      fuenteDisponibilidad: fuente,
      adultos: pedido.cantidades.adultos,
      reducidos: pedido.cantidades.reducidos,
      menores: pedido.cantidades.menores,
      guiaIngles,
      precioAdulto: PRECIOS_BOLETO.adulto,
      precioReducido: PRECIOS_BOLETO.reducido,
      cargoPorBoleto: CARGO_SERVICIO_POR_BOLETO,
      subtotalBoletos: d.subtotalBoletos,
      cargoServicio: d.cargoServicio,
      total: d.total,
      nombre: pedido.nombre,
      email: pedido.email,
      whatsapp: pedido.whatsapp,
      locale: en ? "en" : "es",
      // El momento en que aceptó: la casilla es obligatoria para llegar aquí.
      politicasAceptadasEn: new Date(),
      politicasVersion: VERSION_POLITICAS,
    },
  });

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const ruta = en ? RUTA_JARDIN_EN : RUTA_JARDIN;
  const metadata: Record<string, string> = {
    source: "huasteca-potosina.com",
    producto: PRODUCTO_STRIPE,
    ordenId: orden.id,
    folio: orden.folio,
    fechaVisita: pedido.fecha,
    horario: pedido.hora,
    guiaIngles: guiaIngles ? "1" : "0",
    ...metadataDelEquipo(peticionDelEquipo()),
  };
  const fechaTxt = `${pedido.fecha} ${pedido.hora}`;
  const menoresTxt = pedido.cantidades.menores
    ? (en ? ` · ${pedido.cantidades.menores} under 6 (free)` : ` · ${pedido.cantidades.menores} menor(es) de 6 (gratis)`)
    : "";

  const renglones: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  if (pedido.cantidades.adultos > 0) renglones.push({
    quantity: pedido.cantidades.adultos,
    price_data: { currency: "mxn", unit_amount: PRECIOS_BOLETO.adulto * 100, product_data: {
      name: en ? "Edward James Garden ticket · Adult" : "Boleto Jardín Edward James · Adulto",
      description: `${fechaTxt}${menoresTxt}`,
    } },
  });
  if (pedido.cantidades.reducidos > 0) renglones.push({
    quantity: pedido.cantidades.reducidos,
    price_data: { currency: "mxn", unit_amount: PRECIOS_BOLETO.reducido * 100, product_data: {
      name: en ? "Edward James Garden ticket · Child 6–12 / Senior 65+" : "Boleto Jardín Edward James · Niño 6–12 / Adulto mayor 65+",
      description: fechaTxt,
    } },
  });
  renglones.push({
    quantity: d.boletosPagados,
    price_data: { currency: "mxn", unit_amount: CARGO_SERVICIO_POR_BOLETO * 100, product_data: {
      name: en ? "Service fee (per paid ticket)" : "Cargo por servicio (por boleto pagado)",
    } },
  });

  try {
    // 11 dic 2026 (Manolo: «el pago ahí mismo en mi página», con Apple Pay):
    // Checkout INCRUSTADO en una ventana de la página. Sigue siendo una sesión
    // de Checkout, así que el webhook, la conciliación y /gracias no cambian.
    // Apple Pay y Google Pay salen dentro de «card» cuando el dominio está
    // registrado en Stripe (ya lo usan los otros cobros del sitio).
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      mode: "payment",
      payment_method_types: ["card"],
      locale: en ? "en" : "es",
      line_items: renglones,
      customer_email: pedido.email,
      client_reference_id: orden.id,
      expires_at: Math.floor(Date.now() / 1000) + MINUTOS_SESION_PAGO * 60 + 60,
      metadata,
      payment_intent_data: {
        metadata,
        description: `Boletos Jardín Edward James ${orden.folio} · ${fechaTxt}`,
      },
      custom_text: {
        submit: {
          message: en
            ? "No invoices (facturas) are issued. No cancellations, refunds or date changes. The mandatory guide is paid at the Las Pozas ticket office."
            : "No emitimos facturas. Sin cancelaciones, reembolsos ni cambios de fecha. La guía obligatoria se paga en la taquilla de Las Pozas.",
        },
      },
      return_url: `${appUrl}${ruta}/gracias?folio=${encodeURIComponent(orden.folio)}&session_id={CHECKOUT_SESSION_ID}`,
    }, { idempotencyKey: `jardin-checkout-${orden.id}` });

    await prisma.boletoJardinOrden.update({ where: { id: orden.id }, data: { stripeSessionId: session.id } });
    actividad("🎟️  CHECKOUT JARDÍN", mxn(d.total), `${d.boletosTotales} boletos`, fechaTxt, fuente);
    return NextResponse.json({ clientSecret: session.client_secret, folio: orden.folio });
  } catch (e) {
    await prisma.boletoJardinOrden.update({
      where: { id: orden.id },
      data: { estado: "cancelado", canceladoEn: new Date(), notas: "No se pudo crear la sesión de Stripe" },
    }).catch(() => {});
    logger.error("jardin_checkout_error", { reason: e instanceof Error ? e.message : "unknown" });
    return NextResponse.json({ error: "No pudimos iniciar el pago. Intenta de nuevo." }, { status: 500 });
  }
}
