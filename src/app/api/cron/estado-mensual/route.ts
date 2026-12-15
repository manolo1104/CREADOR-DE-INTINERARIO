import { NextRequest, NextResponse } from "next/server";
import { sendBrevoEmail, correosEquipo } from "@/lib/brevo";
import { registrarEnBitacora, pesos, SISTEMA } from "@/lib/admin/bitacora";
import { hoyMX } from "@/lib/dates";
import { SITE } from "@/lib/i18n/config";
import { congelarMes, correoDelMes, estadoDelMes } from "@/lib/admin/estadoMensual";
import { ES_MES, mesAnterior, etiquetaMes } from "@/lib/admin/estadoMes";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/cron/estado-mensual
 *
 * El estado de resultados del mes, solo (Manolo, 11 dic 2026). Se dispara el
 * día 7 a las 10:00: para entonces ya terminó la semana que cruza el fin de
 * mes y su corte se pudo hacer el lunes. Congela el mes ANTERIOR en
 * `CorteCerrado` y le manda el resumen a Manolo. Si falta algún corte semanal,
 * el mes queda «provisional» y el correo lo dice.
 *
 * El correo va a `CORREO_ESTADO_MENSUAL` o, si no está, SOLO al primer buzón
 * de `ADMIN_EMAIL_TOURS` (el de Manolo): son números del negocio y el segundo
 * buzón es el del celular del equipo.
 *
 * `?mes=YYYY-MM` fuerza un mes; `?dry=1` calcula sin congelar ni enviar.
 * Protegido por Bearer <CRON_SECRET o BLOG_AGENT_SECRET>.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET || process.env.BLOG_AGENT_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pedido = req.nextUrl.searchParams.get("mes") ?? "";
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const hoy = hoyMX();
  const mes = ES_MES.test(pedido) ? pedido : mesAnterior(hoy.slice(0, 7));

  try {
    if (dry) {
      const e = await estadoDelMes(mes, hoy);
      return NextResponse.json({ ok: true, dry: true, mes, utilidadNeta: e.utilidadNeta, abiertas: e.abiertas });
    }
    const { estado, resumen } = await congelarMes(mes, "Automático", hoy);
    await registrarEnBitacora({
      actor: SISTEMA, accion: "creó", entidad: "corte", referencia: mes,
      resumen: `Estado de resultados de ${etiquetaMes(mes)} congelado solo · utilidad neta ${pesos(resumen.utilidadNeta)}${resumen.provisional ? " (provisional)" : ""}`,
    });

    const destino = (process.env.CORREO_ESTADO_MENSUAL ?? "").trim() || correosEquipo()[0]?.email;
    let enviado = false;
    if (destino) {
      const { asunto, html } = correoDelMes(estado, `${SITE}/admin/cortes/mes?mes=${mes}`);
      try {
        await sendBrevoEmail({ to: [{ email: destino }], subject: asunto, htmlContent: html });
        enviado = true;
      } catch (e: any) {
        console.error("cron/estado-mensual correo:", e?.message);
      }
    }
    return NextResponse.json({ ok: true, mes, utilidadNeta: resumen.utilidadNeta, provisional: resumen.provisional, enviado });
  } catch (e: any) {
    console.error("cron/estado-mensual:", e?.message);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
