import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrarEnBitacora } from "@/lib/admin/bitacora";
import { MAX_BYTES_EVIDENCIA, TIPOS_OK, tipoDeArchivo } from "@/lib/admin/evidencia";
import { puedeHacer, quienPuede } from "@/lib/jardin/admin";

export const dynamic = "force-dynamic";

type ArchivoSubido = { name: string; type: string; size: number; arrayBuffer(): Promise<ArrayBuffer> };
// 🔴 Sin `instanceof File`: Railway corre Node 18 (ver la evidencia de reservas).
const esArchivo = (v: FormDataEntryValue | null): v is ArchivoSubido & FormDataEntryValue =>
  !!v && typeof v !== "string" && typeof (v as unknown as ArchivoSubido).arrayBuffer === "function";

/** GET → el voucher, para verlo o bajarlo desde el panel. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  const o = await prisma.boletoJardinOrden.findUnique({ where: { id: params.id }, select: { voucherDatos: true, voucherTipo: true, voucherNombre: true } });
  if (!o?.voucherDatos) return NextResponse.json({ error: "Sin voucher" }, { status: 404 });
  return new NextResponse(new Uint8Array(o.voucherDatos), {
    headers: {
      "Content-Type": o.voucherTipo ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(o.voucherNombre ?? "voucher")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * POST (multipart: `archivo`, opcional `folioLasPozas`) → guarda el voucher
 * (imagen o PDF, 5 MB) y marca la orden «comprado_en_las_pozas».
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  const o = await prisma.boletoJardinOrden.findUnique({ where: { id: params.id }, select: { id: true, folio: true, estado: true } });
  if (!o) return NextResponse.json({ error: "La orden no existe" }, { status: 404 });
  const motivo = puedeHacer("subir-voucher", o.estado, false);
  if (motivo) return NextResponse.json({ error: motivo }, { status: 409 });

  const form = await req.formData();
  const archivo = form.get("archivo");
  const folioLasPozas = String(form.get("folioLasPozas") ?? "").trim().slice(0, 80) || null;
  if (!esArchivo(archivo) || archivo.size === 0) return NextResponse.json({ error: "No llegó ningún archivo" }, { status: 400 });
  if (archivo.size > MAX_BYTES_EVIDENCIA) {
    return NextResponse.json({ error: `El archivo pesa ${(archivo.size / 1024 / 1024).toFixed(1)} MB. El máximo son 5 MB.` }, { status: 413 });
  }
  const tipo = tipoDeArchivo(archivo.name, archivo.type);
  if (!TIPOS_OK.has(tipo)) return NextResponse.json({ error: "Solo PDF o imágenes (JPG, PNG, WEBP, HEIC)." }, { status: 415 });

  await prisma.boletoJardinOrden.update({
    where: { id: o.id },
    data: {
      voucherDatos: Buffer.from(await archivo.arrayBuffer()),
      voucherNombre: archivo.name.slice(0, 200) || "voucher",
      voucherTipo: tipo,
      voucherBytes: archivo.size,
      ...(folioLasPozas ? { folioLasPozas } : {}),
      // Si ya se había enviado, se queda «enviado» (es un reemplazo del archivo).
      ...(o.estado === "pagado" ? { estado: "comprado_en_las_pozas", compradoEn: new Date() } : {}),
    },
  });
  await registrarEnBitacora({ accion: "modificó", entidad: "boletos jardín", referencia: o.folio, resumen: `Subió el voucher de Las Pozas${folioLasPozas ? ` (folio ${folioLasPozas})` : ""}` });
  return NextResponse.json({ ok: true });
}
