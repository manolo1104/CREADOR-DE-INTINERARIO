import { calcKPIs } from "@/lib/admin/kpis";
import { contarClicsWhatsapp } from "@/lib/admin/clicsWhatsapp";
import { sesionActual } from "@/lib/admin/sesion";
import { seccionesDe } from "@/lib/admin/permisos";
import { ventasJardinPorPeriodo } from "@/lib/jardin/ventas";
import IngresosClient from "./IngresosClient";

export const dynamic = "force-dynamic";

export default async function IngresosPage() {
  // Boletos del jardín (27 nov 2026): solo los ve quien tiene su pestaña (de
  // entrada, Manolo; no entran al corte con el socio).
  const sesion = await sesionActual();
  const veJardin = sesion ? (await seccionesDe(sesion)).includes("boletos-jardin") : false;
  const [kpis, clics, jardin] = await Promise.all([
    calcKPIs(),
    contarClicsWhatsapp(),
    veJardin ? ventasJardinPorPeriodo() : Promise.resolve(null),
  ]);
  return <IngresosClient kpis={kpis} clics={clics} jardin={jardin} />;
}
