import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { minBookingDate } from "@/lib/tourBooking";
import { addDaysYMD } from "@/lib/dates";
import { DIAS_HORIZONTE, salidasCacheadas } from "@/lib/salidasAbiertas";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/tours/salidas-abiertas?en=1 → { salidas: [{ fecha, slug, nombre, codigo, color, quedan }] }
 *
 * Los días que ya tienen grupo, para el calendario del buscador del inicio. Es
 * lo mismo que enseña /reservar/calendario, sin cuántas personas van. Se pide
 * al ABRIR el calendario, no al cargar el inicio (el hero es el LCP). Si la
 * base falla contesta vacío: el calendario se queda sin marcas y sigue sirviendo.
 */
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, { key: "salidas-abiertas", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const desde = minBookingDate();
  try {
    const salidas = await salidasCacheadas(desde, addDaysYMD(desde, DIAS_HORIZONTE), req.nextUrl.searchParams.get("en") === "1" ? "en" : "es");
    return NextResponse.json({
      salidas: salidas.map(({ fecha, slug, nombre, codigo, color, quedan }) => ({ fecha, slug, nombre, codigo, color, quedan })),
    });
  } catch (e) {
    console.error("[salidas-abiertas]", e);
    return NextResponse.json({ salidas: [] });
  }
}
