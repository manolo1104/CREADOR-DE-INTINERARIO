/** Las ventas de boletos del jardín por periodo, para «Ventas» (servidor). */
import { prisma } from "@/lib/prisma";
import { ESTADOS_COBRADOS } from "./config";
import { resumirJardin, type ResumenJardin } from "./reportes";

export interface VentasJardin { mes: ResumenJardin; año: ResumenJardin; total: ResumenJardin }

const TZ = "America/Mexico_City";
const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/** Por fecha de PAGO (hora de México), como las ventas de tours se cuentan por fecha de venta. */
export async function ventasJardinPorPeriodo(): Promise<VentasJardin> {
  const ordenes = await prisma.boletoJardinOrden.findMany({
    where: { estado: { in: [...ESTADOS_COBRADOS] } },
    select: { estado: true, adultos: true, reducidos: true, menores: true, subtotalBoletos: true, cargoServicio: true, total: true, pagadoEn: true, createdAt: true },
  });
  const hoy = ymd(new Date());
  const delMes = ordenes.filter((o) => ymd(o.pagadoEn ?? o.createdAt).slice(0, 7) === hoy.slice(0, 7));
  const delAño = ordenes.filter((o) => ymd(o.pagadoEn ?? o.createdAt).slice(0, 4) === hoy.slice(0, 4));
  return { mes: resumirJardin(delMes), año: resumirJardin(delAño), total: resumirJardin(ordenes) };
}
