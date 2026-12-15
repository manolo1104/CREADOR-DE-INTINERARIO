// Solo servidor: leer el estado de resultados de un mes, sus gastos fijos y
// congelarlo (11 dic 2026). La cuenta vive en `estadoMes.ts` (pura).
import { prisma } from "@/lib/prisma";
import { tarjetasDeSemana } from "./corteGuardar";
import { resultadoPorTarjeta, fmx } from "./corteSemanal";
import {
  armarEstadoMes, rangoDelMes, semanasDelMes, resumenParaGuardar, etiquetaMes, etiquetaCategoria,
  type EstadoMes, type GastoFijo, type ResumenMes, type SemanaLeida,
} from "./estadoMes";

/** Los gastos fijos de un mes: `Movimiento` tipo «gasto» sin reserva, con fecha en el mes. */
export async function gastosDelMes(mes: string): Promise<GastoFijo[]> {
  const { desde, hasta } = rangoDelMes(mes);
  const movs = await prisma.movimiento.findMany({
    where: { tipo: "gasto", anulado: false, reservaId: null, fecha: { gte: desde, lte: hasta } },
    select: { id: true, concepto: true, categoria: true, monto: true },
    orderBy: [{ categoria: "asc" }, { createdAt: "asc" }],
  });
  return movs.map(m => ({ id: m.id, concepto: m.concepto, categoria: m.categoria, monto: m.monto }));
}

/** El mes con sus semanas, tours y gastos fijos, calculado con lo de hoy. */
export async function estadoDelMes(mes: string, hoy: string): Promise<EstadoMes> {
  const lunes = semanasDelMes(mes);
  // Una a una: cada semana lee reservas, costos y cobros; en paralelo serían
  // cinco o seis lecturas grandes a la vez contra la base de producción.
  const semanas: SemanaLeida[] = [];
  for (const l of lunes) {
    const { salidas, captura, estado } = await tarjetasDeSemana(l);
    semanas.push({ semana: l, estado, salidas, resultados: resultadoPorTarjeta(salidas, captura) });
  }
  return armarEstadoMes(mes, semanas, await gastosDelMes(mes), hoy);
}

export interface CierreMes { resumen: ResumenMes; cerradoPor: string; createdAt: string }

/** Lo congelado de un mes (null: no se ha congelado). */
export async function cierreDelMes(mes: string): Promise<CierreMes | null> {
  const { desde, hasta } = rangoDelMes(mes);
  const c = await prisma.corteCerrado.findUnique({ where: { tipo_desde_hasta: { tipo: "mensual", desde, hasta } } });
  return c ? { resumen: c.resumen as unknown as ResumenMes, cerradoPor: c.cerradoPor, createdAt: c.createdAt.toISOString() } : null;
}

/**
 * Congela el mes en `CorteCerrado` (tipo «mensual», que existía sin uso). Se
 * puede volver a congelar: cuando se hace el corte de una semana que faltaba,
 * el mes deja de ser «provisional».
 */
export async function congelarMes(mes: string, por: string, hoy: string): Promise<{ estado: EstadoMes; resumen: ResumenMes }> {
  const estado = await estadoDelMes(mes, hoy);
  const resumen = resumenParaGuardar(estado);
  const { desde, hasta } = rangoDelMes(mes);
  const nota = resumen.provisional ? `Provisional: faltan los cortes de ${resumen.abiertas.length} semana(s)` : null;
  await prisma.corteCerrado.upsert({
    where: { tipo_desde_hasta: { tipo: "mensual", desde, hasta } },
    create: { tipo: "mensual", desde, hasta, resumen: resumen as any, cerradoPor: por, nota },
    // `createdAt` no se mueve solo: se pone a mano para saber cuándo se congeló por última vez.
    update: { resumen: resumen as any, cerradoPor: por, nota, createdAt: new Date() },
  });
  return { estado, resumen };
}

const esc = (t: string) =>
  t.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] as string));

/** El correo del mes para Manolo: las cifras y la liga a la página. */
export function correoDelMes(e: EstadoMes, liga: string): { asunto: string; html: string } {
  const fila = (t: string, v: number, fuerte = false) =>
    `<tr><td style="padding:4px 0;${fuerte ? "font-weight:600;" : ""}">${esc(t)}</td><td style="padding:4px 0;text-align:right;${fuerte ? "font-weight:600;" : ""}${v < 0 ? "color:#b8413f;" : ""}">${fmx(v)}</td></tr>`;
  const aviso = e.abiertas.length
    ? `<p style="background:#fbf3e6;color:#7a4b0e;padding:10px 12px;border-radius:6px">Provisional: faltan ${e.abiertas.length} corte(s) semanal(es) por hacer. Cuando los hagas, entra a la página y dale «Congelar el mes».</p>`
    : "";
  const gastos = e.gastos.length
    ? e.gastos.map(g => fila(`  ${g.concepto} (${etiquetaCategoria(g.categoria)})`, -g.monto)).join("")
    : `<tr><td colspan="2" style="padding:4px 0;color:#888">Sin gastos fijos capturados</td></tr>`;
  const mes = etiquetaMes(e.mes);
  const html = `<div style="font-family:Arial,sans-serif;color:#16362a;max-width:520px">
<h2 style="font-weight:500">Estado de resultados · ${esc(mes)}</h2>
${aviso}
<table style="width:100%;border-collapse:collapse;font-size:14px">
${fila("Cobrado", e.ventas)}
${e.comisionStripe ? fila("− Comisión Stripe", -e.comisionStripe) : ""}
${e.hospedaje ? fila("− Hotel", -e.hospedaje) : ""}
${fila("− Costos de tours", -e.costos)}
${fila("= Utilidad bruta", e.utilidadBruta, true)}
${gastos}
${fila(`= Utilidad neta (${e.margen} %)`, e.utilidadNeta, true)}
</table>
<p style="color:#666;font-size:13px">${e.reservas} reservas operadas en el mes.</p>
<p><a href="${esc(liga)}" style="color:#1B4332">Ver el mes en el panel</a></p>
</div>`;
  return { asunto: `Estado de resultados de ${mes}: utilidad neta ${fmx(e.utilidadNeta)}${e.abiertas.length ? " (provisional)" : ""}`, html };
}
