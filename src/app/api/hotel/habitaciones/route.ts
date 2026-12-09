import { NextRequest, NextResponse } from "next/server";
import { HABITACIONES_HOTEL } from "@/lib/habitaciones";
import { habitacionesOcupadas, leerCalendarioHotel } from "@/lib/hotelCalendario";
import { hoyMX } from "@/lib/dates";
import { rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/hotel/habitaciones?checkin=AAAA-MM-DD&noches=3
 *   → { estado: "ok" | "sin-verificar", ocupadas: ["jungla", …] }
 *
 * Qué habitaciones del Hotel Paraíso Encantado tienen ocupada alguna noche de
 * esa estancia, según el calendario del propio hotel (`lib/hotelCalendario.ts`).
 * Solo libre/ocupado, que es lo mismo que ya publica el hotel.
 *
 * `sin-verificar` = el hotel no contestó: no se marca nada como ocupado.
 */
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, { key: "hotel-habitaciones", limit: 60, windowMs: 60_000 });
  if (limited) return limited;

  const q = req.nextUrl.searchParams;
  const checkin = q.get("checkin") ?? "";
  const noches = Math.floor(Number(q.get("noches")) || 0);
  if (!FECHA.test(checkin) || noches < 1 || noches > 30) {
    return NextResponse.json({ error: "checkin (AAAA-MM-DD) y noches (1 a 30)." }, { status: 400 });
  }
  const sinVerificar = NextResponse.json({ estado: "sin-verificar", ocupadas: [] }, { headers: { "Cache-Control": "no-store" } });
  if (checkin < hoyMX()) return sinVerificar;

  const cal = await leerCalendarioHotel();
  if (!cal) return sinVerificar;
  return NextResponse.json(
    { estado: "ok", ocupadas: habitacionesOcupadas(cal, HABITACIONES_HOTEL.map((h) => h.id), checkin, noches) },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
  );
}
