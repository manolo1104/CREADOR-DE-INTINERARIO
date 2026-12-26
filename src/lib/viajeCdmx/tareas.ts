/**
 * Lo que corre cada hora para el viaje CDMX–Xilitla (`/api/cron/viaje-cdmx`):
 *  1. soltar los apartados vencidos (cancelando antes su cobro en Stripe)
 *  2. conciliar desde la base: un pago que Stripe confirmó y no tiene reserva
 *  3. las ligas del saldo, unos días antes de que venza, y su recordatorio
 *  4. avisar a la lista de espera cuando hay lugar
 *  5. avisar al equipo de las salidas que van bajo el mínimo cerca del corte
 *
 * Cada paso es independiente: si uno falla, los demás corren.
 */
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { diffDiasYMD, hoyMX } from "@/lib/dates";
import { crearLinkDePago, cancelarLinkDePago, crearSeguimientoUnico } from "@/lib/admin/linksPago";
import { decidirLigaSaldoViaje, tituloViajeSinAnticipo } from "@/lib/admin/ligasReglas";
import { conMeta, metaDe } from "@/lib/admin/reserva";
import { barrerApartados } from "./apartar";
import { confirmarPasaje } from "./confirmar";
import { libres, ocupacionDeVarias } from "./cupo";
import { fechaLarga, rangoCorto, saldoVence, seVende } from "./precio";
import { correoBajoMinimo, correoInvitacionFechas, correoListaEspera, correoLiquidacion, correoRecordatorioSalida, correoSeguimiento } from "./correos";
import { ESPERA_OTRAS_FECHAS, ESTADOS_SECUENCIA, SECUENCIA_ACTIVA, SECUENCIA_DIAS } from "./config";
import { aVista } from "./salidas";
import { VIAJE_NOMBRE } from "./config";

/** Días antes del vencimiento del saldo en que sale la liga. */
export const LIGA_SALDO_DIAS_ANTES = 5;

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function paso<T>(nombre: string, fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn();
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    logger.error(`viaje_cdmx_cron_${nombre}_fallo`, { reason });
    return { error: reason };
  }
}

/** Pagos confirmados por Stripe cuyo apartado no llegó a reserva (reinicio, fallo de la base). */
export async function conciliarDesdeLaBase(ahora: Date = new Date()): Promise<{ revisados: number; creadas: number }> {
  const hace3 = new Date(ahora.getTime() - 3 * 86_400_000);
  const hace14 = new Date(ahora.getTime() - 14 * 86_400_000);
  const apartados = await prisma.apartadoSalida.findMany({
    where: {
      paymentIntentId: { not: null },
      bookingId: null,
      OR: [
        { estado: "activo", metodo: "oxxo" },
        { estado: "activo", expiraEl: { lte: ahora } },
        { estado: "liberado", updatedAt: { gte: hace3 } },
        { estado: "liberado", metodo: "oxxo", updatedAt: { gte: hace14 } },
      ],
    },
    take: 100,
    orderBy: { updatedAt: "desc" },
  });
  let creadas = 0;
  for (const a of apartados) {
    try {
      const pi = await stripe.paymentIntents.retrieve(a.paymentIntentId!);
      if (pi.status !== "succeeded") continue;
      const r = await confirmarPasaje(pi, "conciliacion");
      if (r.estado === "creada") creadas++;
    } catch (e) {
      logger.error("viaje_cdmx_conciliar_fallo", { apartado: a.id, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  return { revisados: apartados.length, creadas };
}

interface LigaSaldo { id: string; url: string; monto: number; enviada: string; recordatorio?: string }

/**
 * La liga del saldo y su recordatorio el día que vence. Lo que se hace con
 * cada lugar lo decide `decidirLigaSaldoViaje` (lote 3, 5 nov 2026): un lugar
 * pagado en línea sin anticipo registrado ya no recibe una liga por el TOTAL,
 * y una liga apagada (al cancelar el lugar) no se le recuerda: se hace otra.
 */
export async function liquidaciones(): Promise<{ ligas: number; recordatorios: number; sinAnticipo: number }> {
  const hoy = hoyMX();
  const reservas = await prisma.tourBooking.findMany({
    where: { salidaId: { not: null }, status: "pending", tourDate: { gte: hoy }, totalAmount: { gt: 0 } },
  });
  if (!reservas.length) return { ligas: 0, recordatorios: 0, sinAnticipo: 0 };
  const salidas = new Map(
    (await prisma.salidaGrupal.findMany({ where: { id: { in: Array.from(new Set(reservas.map((r) => r.salidaId!))) } } }))
      .map((s) => [s.id, s]),
  );
  // En qué quedó cada liga guardada (activa, pagada o apagada).
  const idsLiga = reservas.map((r) => (metaDe(r).ligaSaldo as LigaSaldo | undefined)?.id).filter((x): x is string => !!x);
  const estadoLiga = new Map(
    (idsLiga.length ? await prisma.linkPago.findMany({ where: { id: { in: idsLiga } }, select: { id: true, estado: true } }) : [])
      .map((l) => [l.id, l.estado]),
  );

  let ligas = 0, recordatorios = 0, sinAnticipo = 0;
  for (const r of reservas) {
    const s = salidas.get(r.salidaId!);
    if (!s || s.estado === "cancelada") continue;
    const saldo = r.totalAmount - r.depositoPagado;
    const faltan = diffDiasYMD(hoy, saldoVence(s));
    const guardada = (metaDe(r).ligaSaldo as LigaSaldo | undefined) || undefined;
    const d = decidirLigaSaldoViaje({
      total: r.totalAmount, cobrado: r.depositoPagado, pagoEnLinea: !!r.stripePaymentIntentId,
      correoValido: EMAIL_OK.test(r.customerEmail), faltanDias: faltan, diasAntes: LIGA_SALDO_DIAS_ANTES, hoy,
      liga: guardada ? { monto: guardada.monto, enviada: guardada.enviada, recordatorio: guardada.recordatorio, estado: estadoLiga.get(guardada.id) ?? null } : null,
    });
    try {
      if (d.accion === "sin-anticipo") {
        await crearSeguimientoUnico({
          titulo: tituloViajeSinAnticipo({ folio: r.confirmationNumber, cliente: r.customerName }),
          clave: `viaje-sin-anticipo:${r.id}`, regla: "viaje-sin-anticipo", oportunidadId: r.oportunidadId, creadaPor: "Viaje CDMX",
        });
        sinAnticipo++;
        continue;
      }
      if (d.accion === "crear") {
        // Un pago parcial cambió el saldo: la liga vieja cobraría de más.
        if (d.apagarLaAnterior && guardada) await cancelarLinkDePago(guardada.id, "cambió el saldo del viaje").catch(() => {});
        const nueva = await crearLinkDePago({
          titulo: `Saldo · ${VIAJE_NOMBRE} · ${rangoCorto(s.fechaSalida, s.fechaRegreso)}`,
          detalle: `${r.customerName} · ${r.adults} persona${r.adults === 1 ? "" : "s"} · sale el ${fechaLarga(s.fechaSalida)} · ${r.confirmationNumber}`,
          monto: d.monto,
          cliente: r.customerName,
          reservaId: r.id,
          nota: "Liga automática del saldo del viaje CDMX",
        }, "Sistema");
        const liga: LigaSaldo = { id: nueva.id, url: nueva.url, monto: d.monto, enviada: hoy };
        await correoLiquidacion(r, s, nueva.url, d.monto);
        await prisma.tourBooking.update({ where: { id: r.id }, data: { lineItems: conMeta(r.lineItems, { ligaSaldo: liga }) as never } });
        ligas++;
        continue;
      }
      if (d.accion === "recordar" && guardada) {
        await correoLiquidacion(r, s, guardada.url, saldo);
        await prisma.tourBooking.update({ where: { id: r.id }, data: { lineItems: conMeta(r.lineItems, { ligaSaldo: { ...guardada, recordatorio: hoy } }) as never } });
        recordatorios++;
      }
    } catch (e) {
      logger.error("viaje_cdmx_liquidacion_fallo", { reserva: r.confirmationNumber, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  return { ligas, recordatorios, sinAnticipo };
}

/**
 * Avisa a la lista de espera. `soloSalida` + `todos` es el botón del panel:
 * vuelve a avisar también a quien ya se le avisó.
 */
export async function avisarListaDeEspera(
  opciones: { soloSalida?: string; todos?: boolean; limite?: number } = {},
  ahora: Date = new Date(),
): Promise<{ avisados: number }> {
  const limite = opciones.limite ?? 50;
  const abiertas = (await prisma.salidaGrupal.findMany({
    where: { estado: "publicada", fechaSalida: { gte: hoyMX() }, ...(opciones.soloSalida ? { id: opciones.soloSalida } : {}) },
    orderBy: { fechaSalida: "asc" },
  })).filter((s) => seVende(s, ahora));
  if (!abiertas.length) return { avisados: 0 };
  const occ = await ocupacionDeVarias(abiertas.map((s) => s.id), ahora);
  const conLugar = abiertas
    .map((s) => ({ s, disponibles: libres(s.capacidad, occ.get(s.id)!) }))
    .filter((x) => x.disponibles > 0);
  if (!conLugar.length) return { avisados: 0 };

  const estados = opciones.todos ? ["esperando", "avisado"] : ["esperando"];
  let avisados = 0;
  for (const { s, disponibles } of conLugar) {
    const deEsta = await prisma.listaEspera.findMany({ where: { salidaId: s.id, estado: { in: estados } }, take: limite - avisados });
    for (const e of deEsta) {
      if (await correoListaEspera(e, s, disponibles)) avisados++;
      await prisma.listaEspera.update({ where: { id: e.id }, data: { estado: "avisado", avisadoEl: ahora } });
    }
    if (avisados >= limite) break;
  }
  // Los de «la siguiente que abra»: la primera fecha con lugar.
  if (!opciones.soloSalida && avisados < limite) {
    // Con TODAS las fechas abiertas en un solo correo (8 dic 2026), no solo la primera.
    const vistas = conLugar.map(({ s }) => aVista(s, occ.get(s.id)!, ahora));
    const siguientes = await prisma.listaEspera.findMany({ where: { salidaId: "", estado: "esperando" }, take: limite - avisados });
    for (const e of siguientes) {
      if (await correoInvitacionFechas(e, vistas)) avisados++;
      await prisma.listaEspera.update({ where: { id: e.id }, data: { estado: "avisado", avisadoEl: ahora } });
    }
  }
  // Quien busca OTRA fecha: solo cuando abre una que no existía cuando se anotó.
  if (!opciones.soloSalida && avisados < limite) {
    const otras = await prisma.listaEspera.findMany({ where: { salidaId: ESPERA_OTRAS_FECHAS, estado: "esperando" }, take: limite - avisados });
    for (const e of otras) {
      const nuevas = conLugar.filter(({ s }) => s.createdAt > e.createdAt).map(({ s }) => aVista(s, occ.get(s.id)!, ahora));
      if (!nuevas.length) continue;
      if (await correoInvitacionFechas(e, nuevas)) avisados++;
      await prisma.listaEspera.update({ where: { id: e.id }, data: { estado: "avisado", avisadoEl: ahora } });
    }
  }
  return { avisados };
}

/**
 * La secuencia de seguimiento (9 dic 2026): a quien ya recibió las fechas y no
 * ha apartado, tres correos espaciados (`SECUENCIA_DIAS`). El paso vive en
 * `estado` (avisado → seguimiento1 → 2 → 3) para no migrar la tabla. Se corta
 * sola: quien ya tiene reserva del viaje pasa a `aparto`; quien se dio de baja
 * no recibe nada. 🔴 No corre mientras `SECUENCIA_ACTIVA` sea false.
 */
export async function secuenciaListaDeEspera(ahora: Date = new Date(), limite = 40): Promise<{ enviados: number; apartaron: number }> {
  if (!SECUENCIA_ACTIVA) return { enviados: 0, apartaron: 0 };
  const abiertas = (await prisma.salidaGrupal.findMany({
    where: { estado: "publicada", fechaSalida: { gte: hoyMX() } }, orderBy: { fechaSalida: "asc" },
  })).filter((s) => seVende(s, ahora));
  if (!abiertas.length) return { enviados: 0, apartaron: 0 };
  const occ = await ocupacionDeVarias(abiertas.map((s) => s.id), ahora);
  const vistas = abiertas.map((s) => aVista(s, occ.get(s.id)!, ahora)).filter((v) => v.disponibles > 0);
  if (!vistas.length) return { enviados: 0, apartaron: 0 };

  let enviados = 0, apartaron = 0;
  for (let i = 0; i < SECUENCIA_DIAS.length && enviados < limite; i++) {
    const antes = new Date(ahora.getTime() - SECUENCIA_DIAS[i] * 86_400_000);
    const toca = await prisma.listaEspera.findMany({
      where: { estado: ESTADOS_SECUENCIA[i], avisadoEl: { lte: antes } }, orderBy: { avisadoEl: "asc" }, take: limite - enviados,
    });
    for (const e of toca) {
      const yaAparto = await prisma.tourBooking.count({ where: { salidaId: { not: null }, customerEmail: e.email, status: { notIn: ["cancelled", "borrador"] } } });
      if (yaAparto) {
        await prisma.listaEspera.update({ where: { id: e.id }, data: { estado: "aparto" } });
        apartaron++;
        continue;
      }
      if (await correoSeguimiento((i + 1) as 1 | 2 | 3, e, vistas)) enviados++;
      await prisma.listaEspera.update({ where: { id: e.id }, data: { estado: ESTADOS_SECUENCIA[i + 1], avisadoEl: ahora } });
    }
  }
  return { enviados, apartaron };
}

/**
 * La invitación del 8 dic 2026: al abrir las fechas del viaje nuevo, se invita
 * a TODA la lista de espera —también a quien esperaba una fecha que ya pasó o
 * a quien ya se le había avisado de otra—, una vez por correo. No toca a quien
 * se dio de baja ni a quien ya apartó. Sin `enviar` solo cuenta (ensayo).
 */
export async function invitarListaDeEspera(
  opciones: { enviar?: boolean } = {}, ahora: Date = new Date(),
): Promise<{ fechas: string[]; personas: number; enviados: number; deBaja: number }> {
  const abiertas = (await prisma.salidaGrupal.findMany({
    where: { estado: "publicada", fechaSalida: { gte: hoyMX() } }, orderBy: { fechaSalida: "asc" },
  })).filter((s) => seVende(s, ahora));
  const occ = await ocupacionDeVarias(abiertas.map((s) => s.id), ahora);
  const vistas = abiertas.map((s) => aVista(s, occ.get(s.id)!, ahora)).filter((v) => v.disponibles > 0);
  const lista = await prisma.listaEspera.findMany({ where: { estado: { in: ["esperando", ...ESTADOS_SECUENCIA] } }, orderBy: { createdAt: "asc" } });
  const porCorreo = new Map<string, typeof lista>();
  for (const e of lista) porCorreo.set(e.email, [...(porCorreo.get(e.email) ?? []), e]);
  let enviados = 0, deBaja = 0;
  if (opciones.enviar && vistas.length) {
    for (const filas of Array.from(porCorreo.values())) {
      if (await correoInvitacionFechas(filas[0], vistas)) enviados++; else deBaja++;
      await prisma.listaEspera.updateMany({ where: { id: { in: filas.map((f) => f.id) } }, data: { estado: "avisado", avisadoEl: ahora } });
    }
  }
  return { fechas: vistas.map((v) => v.fechaSalida), personas: porCorreo.size, enviados, deBaja };
}

/** Un aviso al día por cada salida que va bajo el mínimo a 3 días (o menos) de su corte. */
export async function avisosBajoMinimo(ahora: Date = new Date()): Promise<{ avisos: number }> {
  const hoy = hoyMX();
  const salidas = await prisma.salidaGrupal.findMany({ where: { estado: "publicada", fechaSalida: { gte: hoy } } });
  const cerca = salidas.filter((s) => s.fechaCorte.getTime() - ahora.getTime() <= 3 * 86_400_000);
  if (!cerca.length) return { avisos: 0 };
  const occ = await ocupacionDeVarias(cerca.map((s) => s.id), ahora);
  let avisos = 0;
  for (const s of cerca) {
    const o = occ.get(s.id)!;
    if (o.confirmados >= s.minimo) continue;
    const clave = `viaje-cdmx:bajo-minimo:${s.id}`;
    const previo = await prisma.config.findUnique({ where: { key: clave } });
    if (previo?.value === hoy) continue;
    await correoBajoMinimo(s, o.confirmados);
    await prisma.config.upsert({ where: { key: clave }, update: { value: hoy }, create: { key: clave, value: hoy } });
    avisos++;
  }
  return { avisos };
}

/**
 * La invitación de las fechas del viaje nuevo (9 dic 2026), UNA sola vez y
 * desde el servidor (con las llaves reales): la primera corrida del cron que
 * encuentra fechas publicadas invita a TODA la lista y deja la marca en
 * `Config`. Va antes del aviso normal para que nadie reciba dos correos.
 */
const CLAVE_INVITACION = "viaje-cdmx:invitacion-gran-huasteca";
export async function invitacionUnica(ahora: Date = new Date()): Promise<{ enviados: number; ya?: boolean }> {
  if (await prisma.config.findUnique({ where: { key: CLAVE_INVITACION } })) return { enviados: 0, ya: true };
  const ensayo = await invitarListaDeEspera({ enviar: false }, ahora);
  if (!ensayo.fechas.length) return { enviados: 0 };
  // La marca va ANTES de enviar: si algo truena a la mitad, la siguiente hora
  // no vuelve a mandarle a los que ya recibieron (el aviso normal cubre el resto).
  await prisma.config.upsert({ where: { key: CLAVE_INVITACION }, update: { value: "en curso" }, create: { key: CLAVE_INVITACION, value: "en curso" } });
  const r = await invitarListaDeEspera({ enviar: true }, ahora);
  const valor = JSON.stringify({ el: ahora.toISOString(), enviados: r.enviados, personas: r.personas, deBaja: r.deBaja, fechas: r.fechas });
  await prisma.config.upsert({ where: { key: CLAVE_INVITACION }, update: { value: valor }, create: { key: CLAVE_INVITACION, value: valor } });
  return { enviados: r.enviados };
}

/**
 * El recordatorio de la salida de enero (26 dic 2026), UNA sola vez, a toda la
 * lista. Se salta a quien recibió otro correo del viaje en los últimos 2 días,
 * a quien ya apartó y a quien se dio de baja. Va ANTES de la secuencia y deja a
 * la persona en el último paso: este correo sustituye al que le faltaba.
 */
const SALIDA_RECORDATORIO = "2027-01-28";
const CLAVE_RECORDATORIO = `viaje-cdmx:recordatorio:${SALIDA_RECORDATORIO}`;
export async function recordatorioUnico(ahora: Date = new Date()): Promise<{ enviados: number; fallos?: number; saltados?: number; ya?: boolean }> {
  if (await prisma.config.findUnique({ where: { key: CLAVE_RECORDATORIO } })) return { enviados: 0, ya: true };
  const s = await prisma.salidaGrupal.findFirst({ where: { estado: "publicada", fechaSalida: SALIDA_RECORDATORIO } });
  if (!s || !seVende(s, ahora)) return { enviados: 0 };
  const occ = await ocupacionDeVarias([s.id], ahora);
  const vista = aVista(s, occ.get(s.id)!, ahora);
  if (vista.disponibles <= 0) return { enviados: 0 };
  // `create` y no `upsert`: si dos corridas coinciden, la segunda truena aquí y no manda nada.
  await prisma.config.create({ data: { key: CLAVE_RECORDATORIO, value: "en curso" } });

  const lista = await prisma.listaEspera.findMany({ where: { estado: { in: ["esperando", ...ESTADOS_SECUENCIA] } }, orderBy: { createdAt: "asc" } });
  const porCorreo = new Map<string, typeof lista>();
  for (const e of lista) {
    const k = e.email.trim().toLowerCase();
    porCorreo.set(k, [...(porCorreo.get(k) ?? []), e]);
  }
  const hace2 = new Date(ahora.getTime() - 2 * 86_400_000);
  let enviados = 0, fallos = 0, saltados = 0;
  for (const [correo, filas] of Array.from(porCorreo.entries())) {
    try {
      if (filas.some((f) => f.avisadoEl && f.avisadoEl > hace2)) { saltados++; continue; }
      const yaAparto = await prisma.tourBooking.count({ where: { salidaId: { not: null }, customerEmail: { equals: correo, mode: "insensitive" }, status: { notIn: ["cancelled", "borrador"] } } });
      if (yaAparto || !(await correoRecordatorioSalida(filas[0], vista))) { saltados++; continue; }
      enviados++;
      await prisma.listaEspera.updateMany({ where: { id: { in: filas.map((f) => f.id) } }, data: { estado: ESTADOS_SECUENCIA[ESTADOS_SECUENCIA.length - 1], avisadoEl: ahora } });
    } catch (e) {
      fallos++;
      logger.error("viaje_cdmx_recordatorio_fallo", { reason: e instanceof Error ? e.message : String(e) });
    }
  }
  await prisma.config.update({ where: { key: CLAVE_RECORDATORIO }, data: { value: JSON.stringify({ el: ahora.toISOString(), enviados, fallos, saltados }) } });
  return { enviados, fallos, saltados };
}

export async function correrTareas(ahora: Date = new Date()) {
  return {
    apartados: await paso("barrer", () => barrerApartados(ahora, 200)),
    conciliacion: await paso("conciliar", () => conciliarDesdeLaBase(ahora)),
    liquidaciones: await paso("liquidaciones", () => liquidaciones()),
    invitacion: await paso("invitacion_unica", () => invitacionUnica(ahora)),
    recordatorio: await paso("recordatorio_unico", () => recordatorioUnico(ahora)),
    listaEspera: await paso("lista_espera", () => avisarListaDeEspera({}, ahora)),
    secuencia: await paso("secuencia", () => secuenciaListaDeEspera(ahora)),
    bajoMinimo: await paso("bajo_minimo", () => avisosBajoMinimo(ahora)),
  };
}
