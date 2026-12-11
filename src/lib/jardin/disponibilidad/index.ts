/**
 * `disponibilidadJardin()`: lo que usan la página, el cobro y el panel.
 * Conecta la sincronización y el calendario manual con la base y el correo.
 * Solo servidor.
 */
import { prisma } from "@/lib/prisma";
import { sendBrevoEmail } from "@/lib/brevo";
import { correosAlertaJardin } from "../destinatarios";
import { logger } from "@/lib/logger";
import { escapeHtml } from "@/lib/escapeHtml";
import { ALERTA_CADA_MS, syncEncendida } from "./ajustes";
import { ConFallback, restarOcupados, tocaAlerta } from "./conFallback";
import { LasPozasSync } from "./lasPozasSync";
import { CLAVE_MANUAL, ManualAvailability, horariosManual, normalizarManual, type ConfigManual } from "./manual";
import { esHorarioDeAgencia } from "../reglas";
import type { ErrorSync, HorarioJardin } from "./tipos";
import { RUTA_JARDIN } from "../config";

export type { HorarioJardin } from "./tipos";

export const CLAVE_ESTADO_SYNC = "jardin:sync-estado";

export interface EstadoSync {
  ultimaOk?: string;
  ultimaFalla?: string;
  motivo?: string;
  alertadoEn?: string;
}

// Una sola instancia por proceso (Railway corre un servidor Node): así la
// caché y la fila de peticiones se comparten entre todos los clientes.
const g = globalThis as unknown as { __lasPozasSync?: LasPozasSync };
function sync(): LasPozasSync {
  return (g.__lasPozasSync ??= new LasPozasSync());
}

export async function leerManual(): Promise<ConfigManual> {
  const fila = await prisma.config.findUnique({ where: { key: CLAVE_MANUAL } });
  try { return normalizarManual(fila ? JSON.parse(fila.value) : null); } catch { return normalizarManual(null); }
}

export async function guardarManual(cfg: ConfigManual): Promise<ConfigManual> {
  const limpio = normalizarManual(cfg);
  const value = JSON.stringify(limpio);
  await prisma.config.upsert({ where: { key: CLAVE_MANUAL }, update: { value }, create: { key: CLAVE_MANUAL, value } });
  return limpio;
}

export async function leerEstadoSync(): Promise<EstadoSync> {
  const fila = await prisma.config.findUnique({ where: { key: CLAVE_ESTADO_SYNC } });
  try { return fila ? (JSON.parse(fila.value) as EstadoSync) : {}; } catch { return {}; }
}

async function guardarEstadoSync(e: EstadoSync) {
  const value = JSON.stringify(e);
  await prisma.config.upsert({ where: { key: CLAVE_ESTADO_SYNC }, update: { value }, create: { key: CLAVE_ESTADO_SYNC, value } });
}


// La última vez que se guardó «funcionó», para no escribir en la base en cada consulta.
let ultimoOkGuardado = 0;

async function alFuncionar() {
  if (Date.now() - ultimoOkGuardado < 10 * 60_000) return;
  ultimoOkGuardado = Date.now();
  const e = await leerEstadoSync();
  await guardarEstadoSync({ ...e, ultimaOk: new Date().toISOString() });
}

async function alFallar(err: ErrorSync) {
  logger.warn("jardin_sync_falla", { motivo: err.motivo, reason: err.message });
  const e = await leerEstadoSync();
  const ahora = Date.now();
  const nuevo: EstadoSync = { ...e, ultimaFalla: new Date(ahora).toISOString(), motivo: err.message };
  const ultima = e.alertadoEn ? Date.parse(e.alertadoEn) : null;
  // 🔴 «apagado» no alerta: lo apagó Manolo a propósito.
  if (err.motivo !== "apagado" && tocaAlerta(ultima, ahora, ALERTA_CADA_MS)) {
    nuevo.alertadoEn = new Date(ahora).toISOString();
    const para = correosAlertaJardin();
    if (para.length) {
      const captcha = err.motivo === "captcha";
      await sendBrevoEmail({
        to: para,
        subject: captcha
          ? "⚠️ Las Pozas pidió CAPTCHA: boletos con calendario manual"
          : "⚠️ No se pudo leer la disponibilidad de Las Pozas: boletos con calendario manual",
        htmlContent: `<p>La venta de boletos del jardín está usando el <b>calendario manual</b> del panel porque la lectura del sitio oficial falló.</p>
<p><b>Motivo:</b> ${escapeHtml(err.message)}</p>
${captcha ? "<p>El hosting de Las Pozas bloquea a nuestro servidor con su verificación anti-bots. <b>No se evade</b>: pídele a Las Pozas que ponga en lista blanca a «HuastecaPotosinaTours-Distribuidor/1.0» o un acceso a la disponibilidad dentro del convenio.</p>" : ""}
<p><b>Mientras tanto la venta sigue:</b> cada compra pagada llega al panel; cómprala en el sistema oficial y manda el comprobante. Si ese horario ya está lleno, reembólsala al 100 % (lo dicen las políticas). La página le avisa al cliente que el horario se confirma después del pago.</p>
<p>Revisa el cupo en el panel: <a href="https://www.huasteca-potosina.com/admin/boletos-jardin?vista=calendario">Boletos Jardín → Calendario manual</a>. Este aviso se repite como mucho una vez al día.</p>
<p style="color:#888">Página afectada: ${RUTA_JARDIN}</p>`,
      }).catch((x) => logger.error("jardin_alerta_falla", { reason: x instanceof Error ? x.message : String(x) }));
    }
  }
  await guardarEstadoSync(nuevo);
}

function proveedor(): ConFallback {
  const manual = new ManualAvailability(leerManual);
  const conSync = syncEncendida() ? sync() : null;
  return new ConFallback(conSync, manual, { alFallar, alFuncionar });
}

/** Lo que ya vendimos para esa fecha y que hay que restar al cupo, por hora. */
async function ocupadosDe(fecha: string, fuente: "las-pozas" | "manual"): Promise<Record<string, number>> {
  const hace35 = new Date(Date.now() - 35 * 60_000);
  // Las Pozas ya descuenta lo que Manolo compró; el manual no sabe nada de nada.
  const vendidos = fuente === "las-pozas" ? ["pagado"] : ["pagado", "comprado_en_las_pozas", "voucher_enviado"];
  const ordenes = await prisma.boletoJardinOrden.findMany({
    where: {
      fechaVisita: fecha,
      OR: [
        { estado: { in: vendidos } },
        // Quien está pagando ahora mismo aparta su lugar 35 min (la sesión de Stripe dura 31).
        { estado: "pendiente_pago", createdAt: { gte: hace35 } },
      ],
    },
    select: { horario: true, adultos: true, reducidos: true, menores: true },
  });
  const fuera: Record<string, number> = {};
  for (const o of ordenes) fuera[o.horario] = (fuera[o.horario] ?? 0) + o.adultos + o.reducidos + o.menores;
  return fuera;
}

export async function fechasJardin() {
  return proveedor().fechas();
}

/**
 * Los horarios de un día: SIEMPRE los de agencia, del calendario manual.
 *
 * 🔴 11 dic 2026 (2.ª vuelta, Manolo: «solo me aparecen horarios a las 8am»):
 * la lectura del sitio oficial es la del PÚBLICO (8:00, 9:00, 10:00…), y los
 * de agencia 11:30, 13:00 y 14:00 no existen ahí. Cruzarlas dejaba solo las
 * 8:00 los fines de semana cuando la lectura funcionaba. Ahora el sitio
 * oficial solo decide QUÉ DÍAS abre (`fechasJardin`); la hora y el cupo los
 * pone el calendario de agencia, y el horario se confirma al comprarlo.
 * `opciones` se conserva por compatibilidad (el cobro pide «fresco»).
 */
export async function horariosJardin(fecha: string, _opciones: { fresco?: boolean } = {}) {
  const r = { fuente: "manual" as "manual" | "las-pozas", valor: horariosManual(await leerManual(), fecha).filter((h) => esHorarioDeAgencia(fecha, h.hora)) };
  const ocupados = await ocupadosDe(fecha, r.fuente);
  return { ...r, valor: restarOcupados(r.valor, ocupados) as HorarioJardin[] };
}
