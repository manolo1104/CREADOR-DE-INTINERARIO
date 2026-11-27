import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { fechasJardin, horariosJardin } from "@/lib/jardin/disponibilidad";
import { esFechaValida, fechaVendible, horarioPasado } from "@/lib/jardin/reglas";
import { MAX_BOLETOS } from "@/lib/jardin/config";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/jardin/disponibilidad            → { fechas: ["AAAA-MM-DD", …] }
 * GET /api/jardin/disponibilidad?fecha=…    → { horarios: [{ hora, quedan, guiaIngles }] }
 *
 * El navegador del cliente NUNCA habla con Las Pozas: pregunta aquí y el
 * servidor lee su sitio (con caché de 10 min) o el calendario manual.
 * `quedan` va topado en 15 (lo más que se puede comprar): no se publica el
 * cupo exacto de cada turno.
 */
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, { key: "jardin-dispo", limit: 40, windowMs: 60_000 });
  if (limited) return limited;

  const fecha = req.nextUrl.searchParams.get("fecha");
  try {
    if (!fecha) {
      const r = await fechasJardin();
      return NextResponse.json({ fechas: r.valor.filter((f) => fechaVendible(f)) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (!esFechaValida(fecha) || !fechaVendible(fecha)) return NextResponse.json({ horarios: [] });
    const r = await horariosJardin(fecha);
    const horarios = r.valor
      .filter((h) => !horarioPasado(fecha, h.hora))
      .map((h) => ({ hora: h.hora, quedan: Math.min(h.cupo, MAX_BOLETOS), guiaIngles: !!h.guiaIngles }));
    return NextResponse.json({ horarios }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    // Ni Las Pozas ni el calendario manual (la base): que el cliente lo sepa.
    logger.error("jardin_dispo_error", { reason: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "No pudimos revisar la disponibilidad. Intenta en un momento." }, { status: 503 });
  }
}
