/**
 * Los correos de la venta de boletos del jardín. Los `armar*` son puros
 * (devuelven asunto y HTML) para poder probarlos; los `enviar*` los mandan por
 * Brevo.
 *
 *  · alerta a Manolo en cuanto se paga: todo lo necesario para comprar en Las Pozas.
 *  · al cliente: pago recibido (estamos comprando) → voucher con instrucciones → reembolso.
 */
import type { BoletoJardinOrden } from "@prisma/client";
import { sendBrevoEmail } from "@/lib/brevo";
import { escapeHtml } from "@/lib/escapeHtml";
import { BASE, WA, barra, bajoBoton, boton, filaDato, filaMoney, nota, parrafo, shellCorreo, tabla, titulo } from "@/lib/emailLayout";
import { POZAS_ACCESO } from "@/lib/lasPozasAcceso";
import { correosAlertaJardin } from "./destinatarios";
import { GUIA_EN_TAQUILLA, GUIA_EN_TAQUILLA_OTRO_IDIOMA, RUTA_JARDIN } from "./config";
import { politicas } from "./politicas";

type Orden = Pick<BoletoJardinOrden,
  "id" | "folio" | "fechaVisita" | "horario" | "adultos" | "reducidos" | "menores" | "subtotalBoletos" | "cargoServicio" |
  "total" | "nombre" | "email" | "whatsapp" | "locale" | "politicasAceptadasEn" | "fuenteDisponibilidad"> & { guiaIngles?: boolean };

/** Lo que paga de guía por persona en la taquilla, según el idioma que pidió. */
const precioGuia = (o: { guiaIngles?: boolean }) => (o.guiaIngles ? GUIA_EN_TAQUILLA_OTRO_IDIOMA : GUIA_EN_TAQUILLA);

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function fechaLarga(ymd: string, en = false): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  return en ? `${DAYS[dia]}, ${MONTHS[m - 1]} ${d}, ${y}` : `${DIAS[dia]} ${d} de ${MESES[m - 1]} de ${y}`;
}

export function horaBonita(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const sufijo = h < 12 ? "am" : "pm";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${sufijo}`;
}

const pesos = (n: number) => `$${n.toLocaleString("es-MX")} MXN`;

function boletosTexto(o: Orden, en: boolean): string {
  const partes: string[] = [];
  if (o.adultos) partes.push(en ? `${o.adultos} adult${o.adultos > 1 ? "s" : ""}` : `${o.adultos} adulto${o.adultos > 1 ? "s" : ""}`);
  if (o.reducidos) partes.push(en ? `${o.reducidos} child (6 to 12) / senior` : `${o.reducidos} niño(s) de 6 a 12 / adulto(s) mayor(es)`);
  if (o.menores) partes.push(en ? `${o.menores} under 6 (free)` : `${o.menores} menor(es) de 6 (gratis)`);
  return partes.join(" · ");
}

const nombrePila = (n: string) => escapeHtml((n || "").trim().split(/\s+/)[0] || "");

function tablaOrden(o: Orden, en: boolean): string {
  return tabla([
    filaDato(en ? "Booking code" : "Folio", escapeHtml(o.folio), true),
    filaDato(en ? "Date" : "Fecha", fechaLarga(o.fechaVisita, en)),
    filaDato(en ? "Time slot" : "Horario", horaBonita(o.horario)),
    filaDato(en ? "Tickets" : "Boletos", boletosTexto(o, en)),
    filaDato(en ? "Guide" : "Guía", o.guiaIngles ? (en ? "English" : "En inglés") : (en ? "Spanish" : "En español")),
    filaDato(en ? "Name on booking" : "A nombre de", escapeHtml(o.nombre)),
  ].join(""));
}

function tablaPago(o: Orden, en: boolean): string {
  return tabla([
    filaMoney(en ? "Garden tickets" : "Boletos del jardín", pesos(o.subtotalBoletos), undefined, false, true),
    filaMoney(en ? "Service fee" : "Cargo por servicio", pesos(o.cargoServicio)),
    filaMoney(en ? "Total paid" : "Total pagado", pesos(o.total), "verde", true),
  ].join(""));
}

const wa = (texto: string) => `https://wa.me/${WA}?text=${encodeURIComponent(texto)}`;

// ── A Manolo ────────────────────────────────────────────────────────────────

/** La alerta inmediata: con esto compra en Las Pozas sin abrir el panel. */
export function armarAlertaCompra(o: Orden): { subject: string; html: string } {
  const filas = [
    ["Folio", o.folio],
    ["Fecha", fechaLarga(o.fechaVisita)],
    ["Horario", horaBonita(o.horario)],
    ["Adultos", String(o.adultos)],
    ["Niños de 6 a 12 / adultos mayores 65+", String(o.reducidos)],
    ["Menores de 6 (gratis, se registran)", String(o.menores)],
    ["A nombre de", o.nombre],
    ["Correo", o.email],
    ["WhatsApp", o.whatsapp],
    ["Guía", o.guiaIngles ? "⚠️ EN INGLÉS (elige el turno con guía en inglés)" : "Español"],
    ["Idioma de la página", o.locale === "en" ? "Inglés" : "Español"],
    ["Pagó", `${pesos(o.total)} (boletos ${pesos(o.subtotalBoletos)} + cargo ${pesos(o.cargoServicio)})`],
    ["Cupo leído de", o.fuenteDisponibilidad === "las-pozas" ? "sitio oficial de Las Pozas" : "⚠️ calendario MANUAL (revisa que haya lugar)"],
  ];
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
<p style="font-size:18px"><b>🎟️ Compra estos boletos en Las Pozas</b></p>
<table cellpadding="6" style="border-collapse:collapse">${filas.map(([k, v]) => `<tr><td style="color:#666">${escapeHtml(k)}</td><td><b>${escapeHtml(v)}</b></td></tr>`).join("")}</table>
<p><a href="${POZAS_ACCESO.reservaUrl}" style="background:#3a6b1a;color:#fff;padding:10px 16px;text-decoration:none;display:inline-block">Abrir el sistema de Las Pozas</a>
&nbsp; <a href="${BASE}/admin/boletos-jardin?folio=${encodeURIComponent(o.folio)}">Ver la orden en el panel</a></p>
<p>Cuando tengas el comprobante, súbelo en el panel y dale «Enviar al cliente». Si ya no hay cupo, «Reembolso total».</p></div>`;
  return {
    subject: `🎟️ Comprar en Las Pozas: ${o.adultos + o.reducidos + o.menores} boletos · ${fechaLarga(o.fechaVisita)} ${horaBonita(o.horario)} · ${o.folio}`,
    html,
  };
}

export async function enviarAlertaCompra(o: Orden): Promise<void> {
  const para = correosAlertaJardin();
  if (!para.length) throw new Error("No hay a quién mandar la alerta (JARDIN_ALERTA_EMAIL / ADMIN_EMAIL_TOURS)");
  const { subject, html } = armarAlertaCompra(o);
  await sendBrevoEmail({ to: para, subject, htmlContent: html });
}

// ── Al cliente ──────────────────────────────────────────────────────────────

function instrucciones(en: boolean, o: { guiaIngles?: boolean }): string[] {
  return en
    ? [
      "Show this voucher and a photo ID at the <strong>pre-booking ticket office</strong> at the garden entrance to pick up your printed tickets.",
      `Arrive at least <strong>${POZAS_ACCESO.llegarAntesMin} minutes early</strong>: late arrivals lose their slot.`,
      o.guiaIngles
        ? `Your <strong>English-speaking guide</strong> is paid there: MXN $${GUIA_EN_TAQUILLA_OTRO_IDIOMA} per person.`
        : `The guide is <strong>mandatory</strong> and is paid there: MXN $${GUIA_EN_TAQUILLA} per person.`,
      `Open ${POZAS_ACCESO.abre} to ${POZAS_ACCESO.cierra} (last entry ${POZAS_ACCESO.ultimoAcceso}); closed on Tuesdays.`,
    ]
    : [
      "Presenta este comprobante y una identificación en la <strong>taquilla de pre-reservas</strong> a la entrada del jardín para recoger tus boletos impresos.",
      `Llega al menos <strong>${POZAS_ACCESO.llegarAntesMin} minutos antes</strong>: si llegas tarde, pierdes el turno.`,
      o.guiaIngles
        ? `Tu <strong>guía en inglés</strong> se paga ahí: $${GUIA_EN_TAQUILLA_OTRO_IDIOMA} por persona.`
        : `La guía es <strong>obligatoria</strong> y se paga ahí: $${GUIA_EN_TAQUILLA} por persona.`,
      `Abre de ${POZAS_ACCESO.abre} a ${POZAS_ACCESO.cierra} (último acceso ${POZAS_ACCESO.ultimoAcceso}); cierra los martes.`,
    ];
}

export function armarPagoRecibido(o: Orden): { subject: string; html: string } {
  const en = o.locale === "en";
  const cuerpo = [
    titulo(en ? `Payment received, ${nombrePila(o.nombre)}.` : `Recibimos tu pago, ${nombrePila(o.nombre)}.`),
    parrafo(en
      ? "We are confirming your tickets. You will get a second email with your <strong>voucher</strong>: show it at the pre-booking ticket office to pick up your printed tickets."
      : "Estamos confirmando tus boletos. Te llegará un segundo correo con tu <strong>comprobante</strong>: preséntalo en la taquilla de pre-reservas y recoge tus boletos impresos."),
    tablaOrden(o, en),
    barra(en ? "Your payment" : "Tu pago"),
    tablaPago(o, en),
    nota(en
      ? `Mandatory ${o.guiaIngles ? "English-speaking " : ""}guide paid at the garden: MXN $${precioGuia(o)} per person. We do not issue invoices (facturas). No cancellations, refunds or date changes.`
      : `Guía obligatoria${o.guiaIngles ? " en inglés" : ""} que se paga en el jardín: $${precioGuia(o)} por persona. No emitimos facturas. Sin cancelaciones, reembolsos ni cambios de fecha.`),
    boton(wa(en ? `Hi! Question about my Las Pozas tickets ${o.folio}` : `Hola, tengo una duda de mis boletos de Las Pozas ${o.folio}`), en ? "Questions? WhatsApp" : "¿Dudas? WhatsApp", "whatsapp"),
  ].join("");
  return {
    subject: en ? `Payment received · Las Pozas tickets ${o.folio}` : `Pago recibido · Boletos Las Pozas ${o.folio}`,
    html: shellCorreo({
      locale: en ? "en" : "es",
      preheader: en ? "We are confirming your tickets" : "Estamos confirmando tus boletos",
      eyebrow: en ? "Official distributor · Edward James Garden" : "Distribuidor oficial · Jardín Edward James",
      h1a: en ? "Your tickets" : "Tus boletos",
      h1b: en ? "are on their way" : "van en camino",
      cuerpo,
      origen: en ? "You bought at huasteca-potosina.com" : "Compraste en huasteca-potosina.com",
    }),
  };
}

export async function enviarPagoRecibido(o: Orden): Promise<void> {
  const { subject, html } = armarPagoRecibido(o);
  await sendBrevoEmail({ to: [{ email: o.email, name: o.nombre }], subject, htmlContent: html });
}

export function armarVoucher(o: Orden): { subject: string; html: string } {
  const en = o.locale === "en";
  const cuerpo = [
    titulo(en ? `Here is your voucher, ${nombrePila(o.nombre)}.` : `Aquí está tu comprobante, ${nombrePila(o.nombre)}.`),
    parrafo(en ? "It is attached to this email. Keep it on your phone or print it." : "Va adjunto a este correo. Guárdalo en tu celular o imprímelo."),
    tablaOrden(o, en),
    barra(en ? "At the garden" : "En el jardín"),
    ...instrucciones(en, o).map((t, i) => nota(t, undefined, i === 0 ? "22px 0 0 0" : "12px 0 0 0")),
    barra(en ? "Policies you accepted" : "Políticas que aceptaste"),
    ...politicas(o.locale).map((t, i) => nota(escapeHtml(t), undefined, i === 0 ? "22px 0 0 0" : "10px 0 0 0")),
    boton(`${BASE}/tours-en-xilitla`, en ? "Make the most of Xilitla" : "Aprovecha tu viaje a Xilitla", "dorado"),
    bajoBoton(en ? "Private tours, RZR and the Tamul expedition" : "Recorridos privados, RZR y la Expedición Tamul"),
  ].join("");
  return {
    subject: en ? `Your Las Pozas voucher · ${fechaLarga(o.fechaVisita, true)} ${horaBonita(o.horario)}` : `Tu comprobante de Las Pozas · ${fechaLarga(o.fechaVisita)} ${horaBonita(o.horario)}`,
    html: shellCorreo({
      locale: en ? "en" : "es",
      preheader: en ? "Show it at the ticket office" : "Preséntalo en la taquilla",
      eyebrow: en ? "Official distributor · Edward James Garden" : "Distribuidor oficial · Jardín Edward James",
      h1a: en ? "Ready" : "Listo",
      h1b: en ? "for Las Pozas" : "para Las Pozas",
      cuerpo,
      origen: en ? "You bought at huasteca-potosina.com" : "Compraste en huasteca-potosina.com",
    }),
  };
}

export async function enviarVoucher(o: Orden, adjunto: { nombre: string; datos: Buffer }): Promise<void> {
  const { subject, html } = armarVoucher(o);
  await sendBrevoEmail({
    to: [{ email: o.email, name: o.nombre }],
    subject,
    htmlContent: html,
    attachments: [{ name: adjunto.nombre, content: adjunto.datos.toString("base64") }],
  });
}

export function armarReembolso(o: Orden): { subject: string; html: string } {
  const en = o.locale === "en";
  const cuerpo = [
    titulo(en ? `We refunded your payment, ${nombrePila(o.nombre)}.` : `Te devolvimos tu pago, ${nombrePila(o.nombre)}.`),
    parrafo(en
      ? `We couldn't confirm your time slot, so we refunded <strong>100% (${pesos(o.total)})</strong> to your card. It usually shows up in 5 to 10 business days.`
      : `No pudimos confirmar tu horario, así que te devolvimos el <strong>100 % (${pesos(o.total)})</strong> a tu tarjeta. Suele verse en 5 a 10 días hábiles.`),
    tablaOrden(o, en),
    boton(`${BASE}${en ? "/en/las-pozas-tickets" : RUTA_JARDIN}`, en ? "Pick another date" : "Elegir otra fecha"),
  ].join("");
  return {
    subject: en ? `Refund · Las Pozas tickets ${o.folio}` : `Reembolso · Boletos Las Pozas ${o.folio}`,
    html: shellCorreo({
      locale: en ? "en" : "es",
      preheader: en ? "100% refunded to your card" : "Reembolso del 100 % a tu tarjeta",
      eyebrow: en ? "Official distributor · Edward James Garden" : "Distribuidor oficial · Jardín Edward James",
      h1a: en ? "Refund" : "Reembolso",
      h1b: en ? "issued" : "hecho",
      cuerpo,
    }),
  };
}

export async function enviarReembolso(o: Orden): Promise<void> {
  const { subject, html } = armarReembolso(o);
  await sendBrevoEmail({ to: [{ email: o.email, name: o.nombre }], subject, htmlContent: html });
}
