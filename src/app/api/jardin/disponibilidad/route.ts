import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { fechasJardin, horariosJardin } from "@/lib/jardin/disponibilidad";
import { esFechaValida, esMartes, fechaVendible, horarioPasado } from "@/lib/jardin/reglas";
import { MAX_BOLETOS } from "@/lib/jardin/config";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** ¿Se vende esa fecha? Un martes, solo si el sistema oficial lo abrió. */
async function vendible(fecha: string): Promise<boolean> {
  if (!esMartes(fecha)) return fechaVendible(fecha);
  const r = await fechasJardin();
  return r.fuente === "las-pozas" && r.valor.includes(fecha) && fechaVendible(fecha, new Date(), true);
}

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
      // Un martes solo se vende si lo abrió el sistema OFICIAL (temporada alta).
      const oficial = r.fuente === "las-pozas";
      return NextResponse.json({ fechas: r.valor.filter((f) => fechaVendible(f, new Date(), oficial)) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (!esFechaValida(fecha) || !(await vendible(fecha))) return NextResponse.json({ horarios: [] });
    const r = await horariosJardin(fecha);
    const horarios = r.valor
      .filter((h) => !horarioPasado(fecha, h.hora))
      .map((h) => ({ hora: h.hora, quedan: Math.min(h.cupo, MAX_BOLETOS), guiaIngles: !!h.guiaIngles }));
    // `confirmacion`: el cupo sale del calendario manual (Las Pozas no se pudo leer): el horario lo confirma el equipo al comprarlo.
    return NextResponse.json({ horarios, confirmacion: r.fuente !== "las-pozas" }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    // Ni Las Pozas ni el calendario manual (la base): que el cliente lo sepa.
    logger.error("jardin_dispo_error", { reason: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "No pudimos revisar la disponibilidad. Intenta en un momento." }, { status: 503 });
  }
}
