import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { sendBrevoEmail } from "@/lib/brevo";
import { registrarEnBitacora, SISTEMA } from "@/lib/admin/bitacora";
import { MAX_BYTES_EVIDENCIA, TIPOS_OK, tipoDeArchivo } from "@/lib/admin/evidencia";
import { enviarVoucher } from "@/lib/jardin/correos";
import { correosAlertaJardin } from "@/lib/jardin/destinatarios";
import { elegirComprobante, escaparHtml, folioDelCorreo, vieneDeLasPozas, type CorreoBrevo } from "@/lib/jardin/correoEntrante";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/jardin/correo-entrante — el webhook de correo ENTRANTE de Brevo.
 *
 * Llega cada correo escrito a `<folio>@JARDIN_CORREO_ENTRANTE_DOMINIO`. Si es
 * de Las Pozas y trae el comprobante adjunto, se guarda en la orden («comprado»)
 * y, salvo `JARDIN_ENVIO_AUTOMATICO=0`, se le manda al cliente («enviado»).
 * SIEMPRE se reenvía al equipo (esas direcciones no tienen buzón: si no, nadie
 * vería lo que manda Las Pozas).
 *
 * Seguridad: Brevo manda el encabezado `x-hpt-token` (se configura al crear el
 * webhook) = `JARDIN_CORREO_ENTRANTE_TOKEN`. Sin las dos variables, 503.
 * Contesta 200 aunque algo falle por dentro, para que Brevo no repita el envío
 * en bucle; lo que falla se avisa en el reenvío al equipo.
 */
export async function POST(req: NextRequest) {
  const dominio = process.env.JARDIN_CORREO_ENTRANTE_DOMINIO?.trim();
  const token = process.env.JARDIN_CORREO_ENTRANTE_TOKEN?.trim();
  if (!dominio || !token) return NextResponse.json({ error: "Correo entrante apagado" }, { status: 503 });

  const llegó = Buffer.from(req.headers.get("x-hpt-token") ?? "");
  const esperado = Buffer.from(token);
  if (llegó.length !== esperado.length || !crypto.timingSafeEqual(llegó, esperado)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: { items?: CorreoBrevo[] };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "JSON inválido" }, { status: 400 }); }

  const resultados: string[] = [];
  for (const c of Array.isArray(body.items) ? body.items : []) {
    let resultado: string;
    try {
      resultado = await procesar(c, dominio);
    } catch (e) {
      resultado = `⚠️ Error al procesarlo: ${e instanceof Error ? e.message : String(e)}`;
      logger.error("jardin_correo_entrante_error", { reason: resultado });
    }
    resultados.push(resultado);
    await reenviarAlEquipo(c, resultado).catch((e) =>
      logger.error("jardin_correo_entrante_reenvio", { reason: e instanceof Error ? e.message : String(e) }));
  }
  return NextResponse.json({ ok: true, resultados });
}

async function procesar(c: CorreoBrevo, dominio: string): Promise<string> {
  const folio = folioDelCorreo(c, dominio);
  if (!folio) return "No es la dirección de ninguna orden.";
  const o = await prisma.boletoJardinOrden.findUnique({ where: { folio } });
  if (!o) return `La orden ${folio} no existe.`;
  if (!vieneDeLasPozas(c)) return `Correo para la orden ${folio}, pero NO viene de Las Pozas: no se tocó nada.`;
  if (o.voucherDatos) return `La orden ${folio} ya tenía comprobante: no se cambió. Revisa si este es otro.`;
  if (!["pagado", "comprado_en_las_pozas"].includes(o.estado)) return `La orden ${folio} está «${o.estado}»: no se guardó el comprobante.`;

  const adj = elegirComprobante(c.Attachments);
  if (!adj?.DownloadToken) return `⚠️ Correo de Las Pozas para ${folio} SIN comprobante adjunto: súbelo a mano en el panel.`;

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return "⚠️ Falta BREVO_API_KEY: no se pudo bajar el adjunto.";
  const r = await fetch(`https://api.brevo.com/v3/inbound/attachments/${encodeURIComponent(adj.DownloadToken)}`, { headers: { "api-key": apiKey } });
  if (!r.ok) return `⚠️ Brevo no dio el adjunto (${r.status}): súbelo a mano en el panel.`;
  const datos = Buffer.from(await r.arrayBuffer());
  if (!datos.length || datos.length > MAX_BYTES_EVIDENCIA) return `⚠️ El adjunto pesa ${(datos.length / 1024 / 1024).toFixed(1)} MB: súbelo a mano.`;
  const tipo = tipoDeArchivo(adj.Name ?? "comprobante", adj.ContentType ?? "");
  if (!TIPOS_OK.has(tipo)) return `⚠️ El adjunto es ${tipo}, no PDF ni imagen: súbelo a mano.`;

  // Atómico: solo la primera llamada guarda (Brevo puede repetir el aviso).
  const guardado = await prisma.boletoJardinOrden.updateMany({
    where: { id: o.id, voucherBytes: null },
    data: {
      voucherDatos: datos, voucherNombre: (adj.Name ?? "comprobante").slice(0, 200), voucherTipo: tipo, voucherBytes: datos.length,
      ...(o.estado === "pagado" ? { estado: "comprado_en_las_pozas", compradoEn: new Date() } : {}),
    },
  });
  if (!guardado.count) return `La orden ${folio} ya tenía comprobante (llegó dos veces).`;
  await registrarEnBitacora({ actor: SISTEMA, accion: "modificó", entidad: "boletos jardín", referencia: folio, resumen: "Comprobante de Las Pozas recibido por correo" });

  if (process.env.JARDIN_ENVIO_AUTOMATICO === "0") return `✅ Comprobante guardado en ${folio}. Envío automático APAGADO: mándalo desde el panel.`;
  const ext = tipo.includes("pdf") ? "pdf" : tipo.split("/")[1] ?? "jpg";
  try {
    await enviarVoucher(o, { nombre: `comprobante-las-pozas-${folio}.${ext}`, datos });
  } catch (e) {
    return `⚠️ Comprobante guardado en ${folio}, pero NO se pudo mandar al cliente (${e instanceof Error ? e.message : e}): presiona «Enviar al cliente» en el panel.`;
  }
  await prisma.boletoJardinOrden.update({ where: { id: o.id }, data: { estado: "voucher_enviado", enviadoEn: new Date() } });
  await registrarEnBitacora({ actor: SISTEMA, accion: "envió", entidad: "boletos jardín", referencia: folio, resumen: `Envió solo el comprobante a ${o.email}` });
  return `✅ Comprobante de ${folio} guardado y enviado a ${o.email}.`;
}

async function reenviarAlEquipo(c: CorreoBrevo, resultado: string) {
  const cuerpo = c.RawHtmlBody || `<pre style="white-space:pre-wrap">${escaparHtml(c.RawTextBody ?? "(sin texto)")}</pre>`;
  const adjuntos = (c.Attachments ?? []).map((a) => escaparHtml(a.Name ?? "?")).join(", ") || "ninguno";
  await sendBrevoEmail({
    to: correosAlertaJardin(),
    subject: `${resultado.startsWith("⚠️") ? "⚠️ " : "📩 "}Las Pozas · ${c.Subject ?? "(sin asunto)"}`.slice(0, 200),
    htmlContent:
      `<div style="font-family:sans-serif;font-size:14px;padding:12px;background:#f6f5f1;border-radius:8px;margin-bottom:16px">` +
      `<p style="margin:0 0 6px"><strong>${escaparHtml(resultado)}</strong></p>` +
      `<p style="margin:0;color:#555">De: ${escaparHtml(c.From?.Address ?? "?")} · Adjuntos: ${adjuntos}</p></div>` + cuerpo,
  });
}
