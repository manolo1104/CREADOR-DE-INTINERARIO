import { prisma } from "@/lib/prisma";
import { ESTADOS_ORDEN } from "@/lib/jardin/config";
import { resumirJardin } from "@/lib/jardin/reportes";
import { leerEstadoSync, leerManual } from "@/lib/jardin/disponibilidad";
import { syncEncendida } from "@/lib/jardin/disponibilidad/ajustes";
import BoletosJardinClient, { type OrdenFila } from "./BoletosJardinClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Boletos Jardín — Admin" };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * «Boletos Jardín» (27 nov 2026): las órdenes de boletos de Las Pozas, el
 * voucher, el envío y el reembolso; y el calendario manual que se usa cuando
 * la lectura del sitio oficial falla.
 */
export default async function BoletosJardinPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const estado = ESTADOS_ORDEN.includes(searchParams.estado as never) ? searchParams.estado! : "";
  const desde = FECHA.test(searchParams.desde ?? "") ? searchParams.desde! : "";
  const hasta = FECHA.test(searchParams.hasta ?? "") ? searchParams.hasta! : "";
  const folio = (searchParams.folio ?? "").trim().toUpperCase().slice(0, 40);
  const vista = searchParams.vista === "calendario" ? "calendario" : "ordenes";

  const where = {
    ...(estado ? { estado } : { estado: { not: "pendiente_pago" } }),
    ...(desde || hasta ? { fechaVisita: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}),
    ...(folio ? { folio: { contains: folio } } : {}),
  };
  const [filas, manual, sync] = await Promise.all([
    prisma.boletoJardinOrden.findMany({
      where,
      orderBy: [{ fechaVisita: "asc" }, { horario: "asc" }],
      take: 300,
      // Sin los bytes del voucher: la lista no los necesita.
      select: {
        id: true, folio: true, estado: true, fechaVisita: true, horario: true, horarioIdLasPozas: true, fuenteDisponibilidad: true,
        adultos: true, reducidos: true, menores: true, guiaIngles: true, subtotalBoletos: true, cargoServicio: true, total: true,
        nombre: true, email: true, whatsapp: true, locale: true, politicasAceptadasEn: true, politicasVersion: true,
        pagadoEn: true, compradoEn: true, enviadoEn: true, reembolsadoEn: true, folioLasPozas: true, voucherNombre: true, voucherBytes: true, notas: true, createdAt: true,
      },
    }),
    leerManual(),
    leerEstadoSync(),
  ]);

  const ordenes: OrdenFila[] = filas.map((o) => ({
    ...o,
    politicasAceptadasEn: o.politicasAceptadasEn?.toISOString() ?? null,
    pagadoEn: o.pagadoEn?.toISOString() ?? null,
    compradoEn: o.compradoEn?.toISOString() ?? null,
    enviadoEn: o.enviadoEn?.toISOString() ?? null,
    reembolsadoEn: o.reembolsadoEn?.toISOString() ?? null,
    createdAt: o.createdAt.toISOString(),
  }));

  return (
    <BoletosJardinClient
      ordenes={ordenes}
      resumen={resumirJardin(filas)}
      filtros={{ estado, desde, hasta, folio }}
      vista={vista}
      manual={manual}
      sync={{ ...sync, encendida: syncEncendida() }}
      dominioEntrante={process.env.JARDIN_CORREO_ENTRANTE_DOMINIO?.trim() || null}
    />
  );
}
