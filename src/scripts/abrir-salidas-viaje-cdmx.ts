/**
 * abrir-salidas-viaje-cdmx.ts — abre las fechas de «Gran Huasteca desde CDMX»
 * (8 dic 2026, documento del 4 dic): 4 días y 3 noches, $9,450 por persona (el sugerido de $8,590 más 10 %, 9 dic) en
 * habitación doble, 12 viajeros por salida, mínimo 10, sin preventa, a la venta
 * desde hoy, corte y saldo 14 días antes. Las fechas son las que recomienda el
 * documento: los dos puentes con lunes festivo y Semana Santa (recorrida a
 * miércoles–domingo).
 *
 * Hace lo mismo que el formulario de Panel → Viaje CDMX (`crearSalida` /
 * `editarSalida`, con sus mismas validaciones): si la fecha ya existe la
 * actualiza, si no, la crea. Repetirlo no duplica nada (la fecha es única).
 *
 * Uso:
 *   npx tsx src/scripts/abrir-salidas-viaje-cdmx.ts                    ENSAYO: dice qué haría. No escribe ni envía.
 *   npx tsx src/scripts/abrir-salidas-viaje-cdmx.ts --abrir            Abre las fechas.
 *   npx tsx src/scripts/abrir-salidas-viaje-cdmx.ts --abrir --invitar  Abre y manda la invitación a la lista de espera.
 *
 * 🔴 `--invitar` manda correos a clientes: solo con el visto bueno de Manolo.
 * 🔴 Al publicar una fecha, el cron también avisa a quien esperaba «la
 * siguiente que abra», con el mismo correo.
 *
 * La base sale de DATABASE_URL o, si no está, de .env.local. Lo primero que
 * imprime es a qué base va: si dice PRODUCCIÓN, es producción.
 */
import { cargarEnv, describeBase } from "./_env";

cargarEnv();

const SALIDAS = [
  // Puente del 1 de febrero (Día de la Constitución): jueves 28 ene → lunes 1 feb.
  { fechaSalida: "2027-01-28", fechaRegreso: "2027-02-01", fechaCorte: "2027-01-14" },
  // Puente del 15 de marzo (natalicio de Benito Juárez): jueves 11 → lunes 15 mar.
  { fechaSalida: "2027-03-11", fechaRegreso: "2027-03-15", fechaCorte: "2027-02-25" },
  // Semana Santa, recorrida un día: miércoles 24 → domingo 28 mar.
  { fechaSalida: "2027-03-24", fechaRegreso: "2027-03-28", fechaCorte: "2027-03-10" },
];
const COMUN = {
  precio: 9450,
  precioPreventa: null,
  finPreventa: null,
  saldoDiasAntes: 14,
  capacidad: 12,
  minimo: 10,
  estado: "publicada",
};

async function main() {
  const escribir = process.argv.includes("--abrir");
  console.log(`Base: ${describeBase()}`);
  console.log(escribir ? "Modo: ESCRIBE\n" : "Modo: ensayo (no escribe nada; agrega --abrir)\n");

  // Después de cargar el .env: el cliente de Prisma lee DATABASE_URL al crearse.
  const { prisma } = await import("@/lib/prisma");
  const { crearSalida, editarSalida } = await import("@/lib/viajeCdmx/admin");
  const { hoyMX } = await import("@/lib/dates");

  for (const s of SALIDAS) {
    const datos = { ...s, ...COMUN, abreEl: hoyMX() };
    const previa = await prisma.salidaGrupal.findUnique({ where: { fechaSalida: s.fechaSalida } });
    const que = previa ? `actualizar (hoy: $${previa.precio}, regreso ${previa.fechaRegreso}, ${previa.estado})` : "crear";
    console.log(`${s.fechaSalida} → ${s.fechaRegreso} · $${COMUN.precio} · corte ${s.fechaCorte} · abre ${datos.abreEl}: ${que}`);
    if (!escribir) continue;
    const r = previa ? (await editarSalida(previa.id, datos)).despues : await crearSalida(datos);
    console.log(`   ✓ ${r.estado} · id ${r.id}`);
  }

  const { invitarListaDeEspera } = await import("@/lib/viajeCdmx/tareas");
  const invitar = escribir && process.argv.includes("--invitar");
  const r = await invitarListaDeEspera({ enviar: invitar });
  console.log(`\nLista de espera: ${r.personas} correo(s) distintos · fechas con lugar: ${r.fechas.join(", ") || "ninguna todavía"}`);
  console.log(invitar ? `   ✓ invitaciones enviadas: ${r.enviados} · dados de baja (no se les envió): ${r.deBaja}` : "   (no se envió nada; para enviar: --abrir --invitar)");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
