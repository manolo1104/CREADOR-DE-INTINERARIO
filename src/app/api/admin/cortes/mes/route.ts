import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sesionActual } from "@/lib/admin/sesion";
import { registrarEnBitacora, pesos } from "@/lib/admin/bitacora";
import { hoyMX } from "@/lib/dates";
import { estadoDelMes, cierreDelMes, congelarMes, gastosDelMes } from "@/lib/admin/estadoMensual";
import { ES_MES, mesAnterior, rangoDelMes, categoriaValida, etiquetaMes } from "@/lib/admin/estadoMes";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET ?mes=YYYY-MM → el estado de resultados del mes (con lo de hoy), lo
 * congelado si ya se congeló, y el mes anterior para comparar.
 */
export async function GET(req: NextRequest) {
  const pedido = req.nextUrl.searchParams.get("mes") ?? "";
  const mes = ES_MES.test(pedido) ? pedido : hoyMX().slice(0, 7);
  try {
    const hoy = hoyMX();
    const estado = await estadoDelMes(mes, hoy);
    const [cierre, cierreAnterior] = await Promise.all([cierreDelMes(mes), cierreDelMes(mesAnterior(mes))]);
    // El mes anterior, para comparar: lo congelado si existe (más barato y es
    // lo que se le mandó a Manolo); si no, solo sus totales en vivo.
    const anterior = cierreAnterior?.resumen
      ?? await estadoDelMes(mesAnterior(mes), hoy).then(({ porTour: _t, semanas: _s, ...r }) => r).catch(() => null);
    return NextResponse.json({ mes, hoy, estado, cierre, anterior });
  } catch (e: any) {
    console.error("admin/cortes/mes GET:", e?.message);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

/**
 * POST { accion, mes, … }
 *   agregar { concepto, categoria, monto } → un gasto fijo del mes
 *   quitar  { id }                         → lo anula (no se borra)
 *   copiar                                 → copia los del mes anterior que falten
 *   congelar                               → congela el mes (lo mismo que la tarea del día 7)
 */
export async function POST(req: NextRequest) {
  let b: any;
  try { b = await req.json(); } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const mes = String(b?.mes ?? "");
  if (!ES_MES.test(mes)) return NextResponse.json({ error: "Mes inválido" }, { status: 400 });
  const sesion = await sesionActual();
  const quien = sesion?.nombre ?? "Desconocido";
  const { desde } = rangoDelMes(mes);

  try {
    switch (b.accion) {
      case "agregar": {
        const concepto = String(b.concepto ?? "").trim().slice(0, 120);
        const monto = Math.round(Number(b.monto));
        const categoria = categoriaValida(b.categoria) ? b.categoria : "otro";
        if (!concepto) return NextResponse.json({ error: "Escribe en qué se gastó." }, { status: 400 });
        if (!Number.isFinite(monto) || monto <= 0 || monto > 10_000_000) {
          return NextResponse.json({ error: "El monto debe ser mayor a cero." }, { status: 400 });
        }
        await prisma.movimiento.create({
          data: { tipo: "gasto", fecha: desde, categoria, concepto, monto, pagado: true, recurrente: false, creadoPor: quien },
        });
        await registrarEnBitacora({ accion: "creó", entidad: "gasto", referencia: mes, resumen: `Gasto fijo de ${etiquetaMes(mes)}: ${concepto} ${pesos(monto)}` });
        break;
      }
      case "quitar": {
        const id = String(b.id ?? "");
        const g = await prisma.movimiento.findFirst({ where: { id, tipo: "gasto", reservaId: null, anulado: false } });
        if (!g) return NextResponse.json({ error: "Ese gasto ya no está." }, { status: 404 });
        await prisma.movimiento.update({
          where: { id },
          data: { anulado: true, anuladoPor: quien, anuladoAt: new Date(), motivoAnulacion: "Quitado del estado de resultados del mes" },
        });
        await registrarEnBitacora({ accion: "eliminó", entidad: "gasto", referencia: mes, resumen: `Quitó el gasto fijo de ${etiquetaMes(mes)}: ${g.concepto} ${pesos(g.monto)}` });
        break;
      }
      case "copiar": {
        const [antes, ahora] = await Promise.all([gastosDelMes(mesAnterior(mes)), gastosDelMes(mes)]);
        const ya = new Set(ahora.map(g => `${g.categoria}|${g.concepto.toLowerCase()}`));
        const faltan = antes.filter(g => !ya.has(`${g.categoria}|${g.concepto.toLowerCase()}`));
        if (faltan.length) {
          await prisma.movimiento.createMany({
            data: faltan.map(g => ({ tipo: "gasto", fecha: desde, categoria: g.categoria, concepto: g.concepto, monto: g.monto, pagado: true, recurrente: false, creadoPor: quien })),
          });
          await registrarEnBitacora({ accion: "creó", entidad: "gasto", referencia: mes, resumen: `Copió ${faltan.length} gasto(s) fijo(s) del mes anterior a ${etiquetaMes(mes)}` });
        }
        return NextResponse.json({ ok: true, copiados: faltan.length });
      }
      case "congelar": {
        const { resumen } = await congelarMes(mes, quien, hoyMX());
        await registrarEnBitacora({
          accion: "modificó", entidad: "corte", referencia: mes,
          resumen: `Congeló el estado de resultados de ${etiquetaMes(mes)} · utilidad neta ${pesos(resumen.utilidadNeta)}${resumen.provisional ? " (provisional)" : ""}`,
        });
        break;
      }
      default:
        return NextResponse.json({ error: "Acción desconocida" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("admin/cortes/mes POST:", e?.message);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
