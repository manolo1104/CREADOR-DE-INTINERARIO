import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrarEnBitacora } from "@/lib/admin/bitacora";
import { quienPuede } from "@/lib/jardin/admin";

export const dynamic = "force-dynamic";

/** PATCH { notas?, folioLasPozas? } → anotaciones de la orden. */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  const body = await req.json().catch(() => ({}));
  const data: { notas?: string | null; folioLasPozas?: string | null } = {};
  if (typeof body.notas === "string") data.notas = body.notas.trim().slice(0, 1000) || null;
  if (typeof body.folioLasPozas === "string") data.folioLasPozas = body.folioLasPozas.trim().slice(0, 80) || null;
  if (!Object.keys(data).length) return NextResponse.json({ error: "Nada que guardar" }, { status: 400 });
  const o = await prisma.boletoJardinOrden.update({ where: { id: params.id }, data, select: { folio: true } }).catch(() => null);
  if (!o) return NextResponse.json({ error: "La orden no existe" }, { status: 404 });
  await registrarEnBitacora({ accion: "modificó", entidad: "boletos jardín", referencia: o.folio, resumen: "Editó notas / folio de Las Pozas" });
  return NextResponse.json({ ok: true });
}
