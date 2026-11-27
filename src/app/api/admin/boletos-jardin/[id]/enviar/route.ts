import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrarEnBitacora } from "@/lib/admin/bitacora";
import { logger } from "@/lib/logger";
import { puedeHacer, quienPuede } from "@/lib/jardin/admin";
import { enviarVoucher } from "@/lib/jardin/correos";

export const dynamic = "force-dynamic";

/** POST → manda al cliente el voucher con las instrucciones de taquilla y marca «voucher_enviado». */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  const o = await prisma.boletoJardinOrden.findUnique({ where: { id: params.id } });
  if (!o) return NextResponse.json({ error: "La orden no existe" }, { status: 404 });
  const motivo = puedeHacer("enviar", o.estado, !!o.voucherDatos);
  if (motivo) return NextResponse.json({ error: motivo }, { status: 409 });

  const ext = (o.voucherTipo ?? "").includes("pdf") ? "pdf" : (o.voucherTipo ?? "image/jpeg").split("/")[1] ?? "jpg";
  try {
    await enviarVoucher(o, { nombre: `comprobante-las-pozas-${o.folio}.${ext}`, datos: Buffer.from(o.voucherDatos!) });
  } catch (e) {
    logger.error("jardin_enviar_voucher_fallo", { orden: o.folio, reason: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "No se pudo mandar el correo. Intenta de nuevo." }, { status: 502 });
  }
  const reenvio = o.estado === "voucher_enviado";
  await prisma.boletoJardinOrden.update({ where: { id: o.id }, data: { estado: "voucher_enviado", enviadoEn: new Date() } });
  await registrarEnBitacora({ accion: "envió", entidad: "boletos jardín", referencia: o.folio, resumen: `${reenvio ? "Reenvió" : "Envió"} el voucher a ${o.email}` });
  return NextResponse.json({ ok: true });
}
