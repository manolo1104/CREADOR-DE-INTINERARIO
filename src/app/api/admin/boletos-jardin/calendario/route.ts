import { NextRequest, NextResponse } from "next/server";
import { registrarEnBitacora } from "@/lib/admin/bitacora";
import { quienPuede } from "@/lib/jardin/admin";
import { guardarManual, leerEstadoSync, leerManual } from "@/lib/jardin/disponibilidad";
import { syncEncendida } from "@/lib/jardin/disponibilidad/ajustes";
import { normalizarManual } from "@/lib/jardin/disponibilidad/manual";

export const dynamic = "force-dynamic";

/** GET → el calendario manual y el estado de la sincronización con Las Pozas. */
export async function GET() {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  return NextResponse.json({ manual: await leerManual(), sync: await leerEstadoSync(), syncEncendida: syncEncendida() });
}

/** PUT { horarios, cupoPorHorario, fechasCerradas, horariosCerrados, cupos } → guarda el calendario manual. */
export async function PUT(req: NextRequest) {
  const q = await quienPuede();
  if ("error" in q) return q.error;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  const guardado = await guardarManual(normalizarManual(body));
  await registrarEnBitacora({
    accion: "modificó", entidad: "boletos jardín",
    resumen: `Calendario manual: ${guardado.horarios.length} horarios, cupo ${guardado.cupoPorHorario}, ${guardado.fechasCerradas.length} fecha(s) cerrada(s)`,
  });
  return NextResponse.json({ manual: guardado });
}
