import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { guardarLead, registrarLead, esEmailValido } from "@/lib/leads";
import { prisma } from "@/lib/prisma";
import { sendBrevoEmail } from "@/lib/brevo";
import { construirFicha } from "@/lib/fichaPaquete";
import { cotizarPedido, pedidoInicial } from "@/lib/paqueteCarrito";
import { MAX_PERSONAS_PAQUETE } from "@/lib/paquetePricing";
import { buildCotizacionPaqueteEmail } from "@/lib/cotizacionPaqueteEmail";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FUENTE = "Cotización de paquete";

/**
 * «Mándame esta cotización» del cotizador de la ficha de paquete (6 dic 2026).
 *
 * El cliente manda lo que eligió; los MONTOS se vuelven a calcular aquí con
 * `cotizarPedido` (nunca se confía en un total que llega del navegador). Se le
 * envía UN correo, el que pidió, y queda como prospecto en /leads con su
 * paquete, fecha y grupo para darle seguimiento a mano. No entra a la
 * secuencia automática del recomendador (nace «terminado»): esos correos
 * hablan de un tour de un día, no de este viaje.
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, { key: "cotizacion-paquete", limit: 5, windowMs: 60_000 });
  if (limited) return limited;

  try {
    const b = await req.json();
    const locale = b?.locale === "en" ? "en" : "es";
    const en = locale === "en";
    if (!esEmailValido(b?.email)) {
      return NextResponse.json({ error: en ? "Enter a valid email." : "Escribe un correo válido." }, { status: 400 });
    }
    const email = (b.email as string).trim().toLowerCase();
    const ficha = typeof b?.slug === "string" ? construirFicha(b.slug, locale) : null;
    if (!ficha) return NextResponse.json({ error: "Paquete no encontrado." }, { status: 404 });

    const entero = (v: unknown, min: number, max: number) => (Number.isInteger(v) ? Math.max(min, Math.min(max, v as number)) : min);
    const adultos = entero(b.adultos, 2, MAX_PERSONAS_PAQUETE);
    const ninos = entero(b.childrenSmall, 0, MAX_PERSONAS_PAQUETE);
    const bebes = entero(b.bebes, 0, 6);
    const fecha = typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : "";
    const hab = ficha.habitaciones.find((h) => h.id === b.habitacionId) ?? ficha.habitaciones[0];

    const cot = adultos + ninos > MAX_PERSONAS_PAQUETE
      ? null
      : cotizarPedido({ ...pedidoInicial(ficha.slug), fecha, adultos, childrenSmall: ninos, habitacionId: hab?.id ?? "" }, !!hab?.vistaMontana, false);
    if (!cot) {
      return NextResponse.json({ error: en ? "Ask us on WhatsApp for this group size." : "Para ese grupo pídenos la cotización por WhatsApp." }, { status: 422 });
    }

    const viajeros = [
      en ? `${adultos} adults` : `${adultos} adultos`,
      ninos ? (en ? `${ninos} children (4–7)` : `${ninos} niños (4 a 7)`) : "",
      bebes ? (en ? `${bebes} infants` : `${bebes} bebés`) : "",
    ].filter(Boolean).join(", ");
    const fechaTexto = fecha
      ? new Date(`${fecha}T12:00:00`).toLocaleDateString(en ? "en-US" : "es-MX", { weekday: "short", day: "numeric", month: "long", year: "numeric" })
      : "";

    // Primero queda guardado; un fallo de la hoja o del correo no lo pierde.
    await guardarLead(email, `${FUENTE}: ${ficha.slug}`.slice(0, 40));
    const lead = await registrarLead(email, FUENTE, {
      paquete: ficha.slug,
      grupo: `${viajeros} · $${cot.completo.total.toLocaleString("es-MX")}`.slice(0, 120),
      dias: fecha || null,
    }, 1);
    if (lead?.esNuevo) {
      await prisma.lead.updateMany({ where: { id: lead.id, status: "activo" }, data: { status: "terminado" } });
    }

    const { subject, html } = buildCotizacionPaqueteEmail({
      locale, email, slug: ficha.slug, nombre: ficha.nombre, duracion: ficha.duracion,
      fecha: fechaTexto, viajeros,
      habitacion: `${cot.completo.habitaciones} × ${hab?.nombre ?? ""}`.trim(),
      total: cot.completo.total, hoy: cot.hoy, saldo: cot.saldo, pct: cot.pct,
    });
    await sendBrevoEmail({ to: [{ email }], subject, htmlContent: html });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("cotizacion_paquete_failed", { reason: err instanceof Error ? err.message : "desconocido" });
    return NextResponse.json({ error: "No pudimos enviarla. Intenta de nuevo o escríbenos por WhatsApp." }, { status: 500 });
  }
}
