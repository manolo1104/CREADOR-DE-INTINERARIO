/**
 * previsualizar-invitacion-cdmx.ts — escribe en un archivo el correo de
 * invitación a la lista de espera del viaje desde CDMX, con las tres fechas
 * del 8 dic 2026 y datos de ejemplo. No toca la base ni manda nada.
 *
 * Uso: npx tsx src/scripts/previsualizar-invitacion-cdmx.ts <archivo.html>
 */
import { writeFileSync } from "node:fs";
import { invitacionFechas } from "@/lib/viajeCdmx/correos";
import type { SalidaVista } from "@/lib/viajeCdmx/salidas";

const fecha = (fechaSalida: string, fechaRegreso: string, corte: string): SalidaVista => ({
  id: fechaSalida, fechaSalida, fechaRegreso, capacidad: 12, minimo: 10, estado: "disponible", disponibles: 12, enPago: 0, confirmados: 0,
  precioVigente: 9450, precio: 9450, precioPreventa: null, enPreventa: false, abreEl: new Date().toISOString(), finPreventa: null,
  fechaCorte: `${corte}T23:59:59-06:00`, saldoDiasAntes: 14, saldoVence: corte, estadoBase: "publicada",
});

const c = invitacionFechas("María Ejemplo", "maria@example.com", [
  fecha("2027-01-28", "2027-02-01", "2027-01-14"),
  fecha("2027-03-11", "2027-03-15", "2027-02-25"),
  fecha("2027-03-24", "2027-03-28", "2027-03-10"),
]);
if (!c) throw new Error("Sin fechas abiertas no hay correo.");
const destino = process.argv[2];
if (!destino) throw new Error("Falta el archivo de salida.");
writeFileSync(destino, c.htmlContent);
console.log(`Asunto: ${c.subject}\n${c.textContent}\n→ ${destino}`);
