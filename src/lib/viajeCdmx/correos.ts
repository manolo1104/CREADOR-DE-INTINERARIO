/**
 * Los correos del viaje CDMX–Xilitla. Todos con el lienzo de la marca
 * (`shellCorreo`) y con el texto del cliente escapado.
 *
 * Los números salen de la reserva o de la salida y de `precio.ts`: ningún
 * correo escribe un precio a mano.
 */
import type { ApartadoSalida, LiderGrupo, ListaEspera, SalidaGrupal, TourBooking } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendBrevoEmail, correosEquipo } from "@/lib/brevo";
import { escapeHtml } from "@/lib/escapeHtml";
import { estaDeBaja } from "@/lib/estaDeBaja";
import { telefonoWhatsapp } from "@/lib/reviewRequest";
import {
  BASE, C, WA, barra, boton, bajoBoton, filaDato, filaMoney, nota, parrafo, shellCorreo, tabla, titulo,
} from "@/lib/emailLayout";
import { diaMX, fechaLarga, fechaLargaEn, pesos, pesosEn, rangoLargo, rangoLargoEn, saldoVence } from "./precio";
import type { SalidaVista } from "./salidas";
import {
  ANTICIPO_PCT, CAMBIO_SOLO_DIAS_ANTES, CORTE_DIAS_ANTES, CUARTOS, DESAYUNOS, DIA_CITA, DIAS, ESPERA_OTRAS_FECHAS, ITINERARIO, DURACION_TEXTO, HORA_CITA, HORA_LLEGADA, HORA_REGRESO, NOCHES_TEXTO, diaDeCita, HORA_SALIDA, INCLUYE, LIDER_PERSONAS, PUNTO_SALIDA, QUE_LLEVAR,
  SALIDA_TEXTO, SUPLEMENTO_PRIVADO, VIAJE_NOMBRE, VIAJE_RUTA, mensajeWhatsApp, type Cuarto,
} from "./config";
import { DURACION_TEXTO_EN, INCLUYE_EN, QUE_LLEVAR_EN, VIAJE_NOMBRE_EN, VIAJE_RUTA_EN, mensajeWhatsAppEn } from "./en";
import { metaDe } from "@/lib/admin/reserva";
import { AUTOBUS_CDMX } from "@/lib/ciudadesOrigen";
import { TOUR_MECO, TOUR_SURREALISTA, TOUR_TAMUL } from "./seo";

const URL_VIAJE = `${BASE}${VIAJE_RUTA}`;
const wa = (texto: string) => `https://wa.me/${WA}?text=${encodeURIComponent(texto)}`;
const nombrePila = (n: string) => escapeHtml((n || "").trim().split(/\s+/)[0] || "");

/** El día de la cita sale de la FECHA de la salida: jueves, o miércoles en Semana Santa. */
function puntoDeSalida(en = false, fechaSalida?: string): string {
  const dia = fechaSalida ? diaDeCita(fechaSalida, en) : (en ? "Thursday" : DIA_CITA);
  return en
    ? `Angel of Independence · meet ${dia} at ${HORA_CITA}, we leave at midnight (${HORA_SALIDA})`
    : `${escapeHtml(PUNTO_SALIDA.nombre)} · cita el ${dia} a las ${HORA_CITA}, salida a la medianoche (${HORA_SALIDA})`;
}

async function salidaDe(r: TourBooking): Promise<SalidaGrupal | null> {
  return r.salidaId ? prisma.salidaGrupal.findUnique({ where: { id: r.salidaId } }) : null;
}

// ── Al cliente ──────────────────────────────────────────────────────────────

/**
 * Confirmación del anticipo. Al cliente, con el equipo en copia oculta. En
 * inglés si apartó en la página en inglés (16 oct 2026); el cuarto que eligió
 * va en la tabla.
 */
export async function correoConfirmacion(reservaId: string): Promise<void> {
  const r = await prisma.tourBooking.findUnique({ where: { id: reservaId } });
  if (!r) return;
  const s = await salidaDe(r);
  if (!s) return;
  const meta = metaDe(r);
  const en = meta.locale === "en";
  const cuarto: Cuarto = meta.cuarto === "privado" ? "privado" : "compartido";
  const cuartoTexto = CUARTOS[cuarto][en ? "en" : "es"].titulo + (meta.compartirCon
    ? (en ? ` (shared with ${meta.compartirCon === "mujeres" ? "women" : "men"})` : ` (con ${escapeHtml(String(meta.compartirCon))})`)
    : "");
  const fechas = en ? rangoLargoEn(s.fechaSalida, s.fechaRegreso) : rangoLargo(s.fechaSalida, s.fechaRegreso);
  const saldo = Math.max(0, r.totalAmount - r.depositoPagado);
  const vence = saldoVence(s);
  const $ = en ? pesosEn : pesos;
  const dia = en ? fechaLargaEn : fechaLarga;
  const nombre = en ? VIAJE_NOMBRE_EN : VIAJE_NOMBRE;
  const waTexto = en ? mensajeWhatsAppEn(fechas) : mensajeWhatsApp(fechas);

  const cuerpo = [
    titulo(en ? `Your spot is booked, ${nombrePila(r.customerName)}.` : `Tu lugar está apartado, ${nombrePila(r.customerName)}.`),
    parrafo(en
      ? `See you on <strong>${dia(s.fechaSalida)}</strong>. Keep this email: everything you need is here.`
      : `Nos vemos el <strong>${dia(s.fechaSalida)}</strong>. Guarda este correo: aquí está todo lo que necesitas.`),
    tabla([
      filaDato(en ? "Booking code" : "Folio", escapeHtml(r.confirmationNumber), true),
      filaDato(en ? "Dates" : "Fechas", fechas),
      filaDato(en ? "Travelers" : "Viajeros", en ? `${r.adults} ${r.adults === 1 ? "person" : "people"}` : `${r.adults} persona${r.adults === 1 ? "" : "s"}`),
      filaDato(en ? "Room" : "Cuarto", cuartoTexto),
      filaDato(en ? "Departure" : "Salida", puntoDeSalida(en, s.fechaSalida)),
      filaDato(en ? "Return" : "Regreso", en ? `${fechaLargaEn(s.fechaRegreso)} · arrival at the Angel around ${HORA_REGRESO}` : `${fechaLarga(s.fechaRegreso)} · llegada al Ángel alrededor de las ${HORA_REGRESO}`),
    ].join("")),
    barra(en ? "Your payment" : "Tu pago"),
    tabla([
      filaMoney(en ? "Trip total" : "Total del viaje", $(r.totalAmount), undefined, false, true),
      filaMoney(en ? `Deposit paid (${ANTICIPO_PCT}%)` : `Anticipo pagado (${ANTICIPO_PCT} %)`, $(r.depositoPagado), "verde"),
      filaMoney(en ? "Balance" : "Saldo", $(saldo), saldo > 0 ? "terracota" : undefined, true),
    ].join("")),
    saldo > 0
      ? nota(en
        ? `The balance is due on <strong>${dia(vence)}</strong>. A few days before, we email you the link to pay it by card.`
        : `El saldo vence el <strong>${dia(vence)}</strong>. Unos días antes te mandamos por correo la liga para pagarlo con tarjeta.`)
      : "",
    nota(en
      ? `Your deposit is non-refundable but transferable to another date. If the departure doesn't reach the minimum group, you choose another date or a 100% refund. From ${CAMBIO_SOLO_DIAS_ANTES} days before departure there are no refunds, only date changes.`
      : `Tu anticipo no es reembolsable, pero sí transferible a otra fecha del viaje. Si la salida no junta el mínimo de viajeros, te ofrecemos otra fecha o te devolvemos el 100 %. A partir de ${CAMBIO_SOLO_DIAS_ANTES} días antes de salir ya no hay devoluciones, solo cambio de fecha.`),
    barra(en ? "Your trip includes" : "Tu viaje incluye"),
    parrafo((en ? INCLUYE_EN : INCLUYE).map((x) => `✓ ${escapeHtml(x)}`).join("<br>"), "18px 0 0 0"),
    barra(en ? "What to bring" : "Qué llevar"),
    parrafo((en ? QUE_LLEVAR_EN : QUE_LLEVAR).map((x) => `· ${escapeHtml(x)}`).join("<br>"), "18px 0 0 0"),
    boton(wa(waTexto + (en ? ` My booking code is ${r.confirmationNumber}.` : ` Mi folio es ${r.confirmationNumber}.`)), en ? "Message us on WhatsApp" : "Escríbenos por WhatsApp", "whatsapp"),
    bajoBoton(en ? "For changes, questions or anything special someone in your group needs." : "Para cambios, dudas o si viajas con alguien que necesite algo especial."),
  ].join("");

  await sendBrevoEmail({
    to:  [{ email: r.customerEmail, name: r.customerName }],
    bcc: correosEquipo(),
    subject: en
      ? `Booked · ${nombre} · ${fechas} · ${r.confirmationNumber}`
      : `Lugar apartado · ${nombre} · ${fechas} · ${r.confirmationNumber}`,
    htmlContent: shellCorreo({
      locale: en ? "en" : "es",
      preheader: en ? `Booking code ${r.confirmationNumber}` : `Folio ${r.confirmationNumber}`,
      eyebrow: nombre,
      h1a: en ? "Your spot" : "Tu lugar",
      h1b: en ? "is booked" : "está apartado",
      entradilla: fechas,
      cuerpo,
      pie: en
        ? `Questions? Reply to this email or message us on <a href="${wa(waTexto)}" style="color:${C.verde};">WhatsApp</a>.`
        : `¿Dudas? Contesta este correo o escríbenos por <a href="${wa(waTexto)}" style="color:${C.verde};">WhatsApp</a>.`,
      origen: en ? `Email for your booking ${escapeHtml(r.confirmationNumber)}.` : `Correo de tu reserva ${escapeHtml(r.confirmationNumber)}.`,
    }),
    textContent: en
      ? `Your spot is booked. Code ${r.confirmationNumber}. ${nombre}, ${fechas}. ${r.adults} traveler(s). ${cuartoTexto}. Deposit ${$(r.depositoPagado)} of ${$(r.totalAmount)}. Balance ${$(saldo)}, due ${dia(vence)}.`
      : `Tu lugar está apartado. Folio ${r.confirmationNumber}. ${nombre}, ${fechas}. ${r.adults} persona(s). ${cuartoTexto}. Anticipo ${$(r.depositoPagado)} de ${$(r.totalAmount)}. Saldo ${$(saldo)}, vence el ${dia(vence)}.`,
  });
}

/** La ficha OXXO, para quien cierra la ventana antes de imprimirla. */
export async function correoFichaOxxo(a: ApartadoSalida, voucherUrl: string | null, vence: Date): Promise<void> {
  const s = await prisma.salidaGrupal.findUnique({ where: { id: a.salidaId } });
  if (!s) return;
  const fechas = rangoLargo(s.fechaSalida, s.fechaRegreso);
  const cuerpo = [
    titulo(`${nombrePila(a.nombre)}, tu lugar te espera.`),
    parrafo(`Apartamos <strong>${a.personas} lugar${a.personas === 1 ? "" : "es"}</strong> en el viaje del ${fechas} mientras pagas tu ficha en OXXO.`),
    tabla([
      filaMoney("A pagar en OXXO", pesos(a.anticipo), "verde", true, true),
      filaDato("Paga antes del", `${diaMX(vence)}, 11:59 pm`),
    ].join("")),
    voucherUrl ? boton(voucherUrl, "Ver mi ficha OXXO", "dorado") : "",
    nota("Cuando OXXO nos confirme el pago (puede tardar hasta un día hábil) te llega tu confirmación con el folio. Si la ficha vence sin pagarse, el lugar se libera."),
  ].join("");
  await sendBrevoEmail({
    to: [{ email: a.email, name: a.nombre }],
    subject: `Tu ficha OXXO · ${VIAJE_NOMBRE} · ${fechas}`,
    htmlContent: shellCorreo({ locale: "es", preheader: "Paga tu ficha para confirmar tu lugar", eyebrow: VIAJE_NOMBRE, h1a: "Tu ficha", h1b: "OXXO", entradilla: fechas, cuerpo }),
    textContent: `Tu ficha OXXO por ${pesos(a.anticipo)} para el ${VIAJE_NOMBRE} (${fechas}). Paga antes del ${diaMX(vence)}.${voucherUrl ? ` Ficha: ${voucherUrl}` : ""}`,
  });
}

/** El recordatorio del saldo, con su liga de pago. */
export async function correoLiquidacion(r: TourBooking, s: SalidaGrupal, liga: string, saldo: number): Promise<void> {
  const fechas = rangoLargo(s.fechaSalida, s.fechaRegreso);
  const vence = saldoVence(s);
  const cuerpo = [
    titulo(`Ya casi, ${nombrePila(r.customerName)}.`),
    parrafo(`Tu viaje del <strong>${fechas}</strong> se acerca. Para dejar tu lugar listo, liquida el saldo antes del <strong>${fechaLarga(vence)}</strong>.`),
    tabla([
      filaDato("Folio", escapeHtml(r.confirmationNumber), true),
      filaMoney("Saldo", pesos(saldo), "terracota", true),
    ].join("")),
    boton(liga, "Pagar mi saldo"),
    bajoBoton("Pago seguro con tarjeta a través de Stripe."),
    nota(`¿Prefieres transferencia? Escríbenos por <a href="${wa(`Hola, quiero liquidar mi viaje. Folio ${r.confirmationNumber}.`)}" style="color:${C.verde};">WhatsApp</a>.`),
  ].join("");
  await sendBrevoEmail({
    to:  [{ email: r.customerEmail, name: r.customerName }],
    bcc: correosEquipo(),
    subject: `Tu saldo del ${VIAJE_NOMBRE} · ${fechas} · ${r.confirmationNumber}`,
    htmlContent: shellCorreo({ locale: "es", preheader: `Saldo ${pesos(saldo)}`, eyebrow: VIAJE_NOMBRE, h1a: "Liquida", h1b: "tu viaje", entradilla: fechas, cuerpo, origen: `Correo de tu reserva ${escapeHtml(r.confirmationNumber)}.` }),
    textContent: `Saldo de ${pesos(saldo)} de tu ${VIAJE_NOMBRE} (${fechas}), vence el ${fechaLarga(vence)}. Paga aquí: ${liga}`,
  });
}

/** «Se liberó un lugar» o «abrió la fecha». Solo si no se dio de baja. */
export async function correoListaEspera(e: ListaEspera, s: SalidaGrupal, disponibles: number): Promise<boolean> {
  if (await estaDeBaja(e.email)) return false;
  const fechas = rangoLargo(s.fechaSalida, s.fechaRegreso);
  const cuerpo = [
    titulo(`${nombrePila(e.nombre)}, hay lugar.`),
    parrafo(`En este momento quedan <strong>${disponibles} lugar${disponibles === 1 ? "" : "es"}</strong> en el viaje del <strong>${fechas}</strong>. Te avisamos a todos los de la lista a la vez: el lugar es de quien aparte primero.`),
    boton(`${URL_VIAJE}?fecha=${s.fechaSalida}#fechas`, "Apartar mi lugar", "dorado"),
  ].join("");
  await sendBrevoEmail({
    to: [{ email: e.email, name: e.nombre }],
    subject: `Hay lugar · ${VIAJE_NOMBRE} · ${fechas}`,
    htmlContent: shellCorreo({ locale: "es", preheader: "Te avisamos porque estás en la lista de espera", eyebrow: VIAJE_NOMBRE, h1a: "Hay lugar", entradilla: fechas, cuerpo, paraBaja: e.email, origen: "Te llega porque te anotaste en la lista de espera del viaje." }),
    textContent: `Hay ${disponibles} lugar(es) en el ${VIAJE_NOMBRE} del ${fechas}. Aparta aquí: ${URL_VIAJE}?fecha=${s.fechaSalida}`,
  });
  return true;
}

/** Lo que arma `correoInvitacionFechas`, aparte del envío para poder previsualizarlo. */
export function invitacionFechas(nombre: string, email: string, salidas: SalidaVista[]): { subject: string; htmlContent: string; textContent: string } | null {
  const abiertas = salidas.filter((x) => x.estado === "preventa" || x.estado === "disponible" || x.estado === "ultimos");
  if (!abiertas.length) return null;
  const desde = Math.min(...abiertas.map((x) => x.precioVigente));
  const liga = (f?: string) => `${URL_VIAJE}?${f ? `fecha=${f}&` : ""}utm_source=lista-espera&utm_medium=email&utm_campaign=gran-huasteca-cdmx#fechas`;
  const pila = nombrePila(nombre);
  const cuerpo = [
    titulo(`${pila ? `${pila}, ya` : "Ya"} hay fechas.`),
    parrafo(`Te anotaste en la lista de espera del viaje a la Huasteca desde la CDMX, y te avisamos antes que a nadie: abrimos <strong>${abiertas.length === 1 ? "una fecha" : `${abiertas.length} fechas`}</strong>.`),
    parrafo(`El viaje cambió y queremos decírtelo claro: ya no es de un fin de semana. Ahora son <strong>${DURACION_TEXTO}</strong>, con tres recorridos de día completo: Las Pozas y la Ruta Surrealista, la cascada de Tamul y las Cascadas del Meco.`),
    barra(abiertas.length === 1 ? "La fecha abierta" : "Las fechas abiertas"),
    tabla(abiertas.map((x, i) => filaDato(
      `<a href="${liga(x.fechaSalida)}" style="color:${C.verde};">${rangoLargo(x.fechaSalida, x.fechaRegreso)}</a>`,
      `Quedan ${x.disponibles} de ${x.capacidad} lugares`, i === 0,
    )).join("")),
    nota(`Cada salida lleva máximo ${abiertas[0].capacidad} viajeros. La cita es a las ${HORA_CITA} del primer día en el Ángel de la Independencia: viajas de noche, despiertas en Xilitla y regresas el último día alrededor de las ${HORA_REGRESO}. Son puentes: casi no pides vacaciones.`),
    barra("Precio por persona, todo incluido"),
    tabla([
      filaDato(CUARTOS.compartido.es.titulo, pesos(desde), true),
      filaDato(CUARTOS.privado.es.titulo, pesos(desde + SUPLEMENTO_PRIVADO)),
    ].join("")),
    nota(`Apartas con el ${ANTICIPO_PCT} % (${pesos(Math.round(desde * ANTICIPO_PCT / 100))}) y pagas el resto ${CORTE_DIAS_ANTES} días antes de salir. Si la salida no junta el grupo, eliges otra fecha o te devolvemos el 100 %.`),
    barra("Qué incluye"),
    parrafo([
      "Transporte redondo desde el Ángel, en Urvan con conductor",
      `${NOCHES_TEXTO} en el Hotel Paraíso Encantado, en Xilitla`,
      `${DESAYUNOS} desayunos en El Papán Huasteco`,
      "Ruta Surrealista, Expedición Tamul y Cascadas del Meco, con guía y entradas",
    ].map((x) => `✓ ${escapeHtml(x)}`).join("<br>"), "18px 0 0 0"),
    boton(liga(), "Ver fechas y apartar mi lugar", "dorado"),
    bajoBoton("Te avisamos a toda la lista a la vez: el lugar es de quien aparte primero."),
    boton(wa(mensajeWhatsApp()), "Preguntar por WhatsApp", "whatsapp"),
  ].join("");
  const fechasTexto = abiertas.map((x) => `${rangoLargo(x.fechaSalida, x.fechaRegreso)} (quedan ${x.disponibles})`).join("; ");
  return {
    subject: `Ya hay fechas · ${VIAJE_NOMBRE} · ${DURACION_TEXTO}`,
    htmlContent: shellCorreo({
      locale: "es", preheader: `Te avisamos primero: ${abiertas.length === 1 ? "abrió una fecha" : `abrieron ${abiertas.length} fechas`} desde ${pesos(desde)}`,
      eyebrow: VIAJE_NOMBRE, h1a: "Ya hay", h1b: "fechas", entradilla: `${DURACION_TEXTO}, todo incluido`,
      cuerpo, paraBaja: email, origen: "Te llega porque te anotaste en la lista de espera del viaje.",
    }),
    textContent: `Ya hay fechas del ${VIAJE_NOMBRE} (${DURACION_TEXTO}): ${fechasTexto}. Desde ${pesos(desde)} por persona. Aparta aquí: ${liga()}`,
  };
}

/**
 * La invitación a la lista de espera cuando abren fechas (8 dic 2026): TODAS
 * las fechas abiertas en un solo correo, y dicho con todas sus letras que el
 * viaje cambió de 2 a 4 días. Solo si no se dio de baja.
 */
export async function correoInvitacionFechas(e: Pick<ListaEspera, "nombre" | "email">, salidas: SalidaVista[]): Promise<boolean> {
  if (await estaDeBaja(e.email)) return false;
  const c = invitacionFechas(e.nombre, e.email, salidas);
  if (!c) return false;
  await sendBrevoEmail({ to: [{ email: e.email, name: e.nombre }], ...c });
  return true;
}

/**
 * La secuencia para quien ya recibió las fechas y no ha apartado (9 dic 2026).
 * Tres correos, cada uno con UNA idea y el mismo botón:
 *  1. (día 3)  Cómo son los 4 días, día por día.
 *  2. (día 7)  Las cuentas: por tu cuenta o con el viaje, y qué pasa si algo cambia.
 *  3. (día 14) Cómo van las fechas, con los lugares reales, y despedida.
 * Solo datos de la base y de `config.ts`; se corta sola si aparta o se da de baja.
 */
export function seguimientoViaje(paso: 1 | 2 | 3, nombre: string, email: string, salidas: SalidaVista[]): { subject: string; htmlContent: string; textContent: string } | null {
  const abiertas = salidas.filter((x) => x.estado === "preventa" || x.estado === "disponible" || x.estado === "ultimos");
  if (!abiertas.length) return null;
  const desde = Math.min(...abiertas.map((x) => x.precioVigente));
  const liga = `${URL_VIAJE}?utm_source=lista-espera&utm_medium=email&utm_campaign=gran-huasteca-cdmx-seguimiento-${paso}#fechas`;
  const pila = nombrePila(nombre);
  const hola = (frase: string) => titulo(pila ? `${pila}, ${frase}` : `${frase[0].toUpperCase()}${frase.slice(1)}`);
  const fechasTabla = barra("Fechas abiertas") + tabla(abiertas.map((x, i) => filaDato(
    rangoLargo(x.fechaSalida, x.fechaRegreso), `Quedan ${x.disponibles} de ${x.capacidad} lugares`, i === 0,
  )).join(""));
  const botones = boton(liga, "Ver fechas y apartar", "dorado")
    + bajoBoton(`Apartas con el ${ANTICIPO_PCT} %: ${pesos(Math.round(desde * ANTICIPO_PCT / 100))} por persona.`)
    + boton(wa(mensajeWhatsApp()), "Preguntar por WhatsApp", "whatsapp");

  let subject: string, h1a: string, h1b: string, entradilla: string, cuerpo: string, texto: string;
  if (paso === 1) {
    subject = `Así son tus ${DIAS} días en la Huasteca · ${VIAJE_NOMBRE}`;
    h1a = "Día"; h1b = "por día"; entradilla = `${DURACION_TEXTO}, sin manejar`;
    cuerpo = [
      hola("así se viven los 4 días."),
      parrafo(`Llegas al Ángel de la Independencia a las ${HORA_CITA}, duermes en el camino y despiertas en Xilitla. De ahí en adelante no organizas nada.`),
      ...ITINERARIO.map((d) => barra(`Día ${d.dia} · ${d.diaSemana}`) + parrafo(`<strong>${escapeHtml(d.titulo)}.</strong> ${escapeHtml(d.momentos.filter((m) => m.incluido).slice(-3).map((m) => m.texto).join(" "))}`, "16px 0 0 0")),
      nota(`Duermes las ${NOCHES_TEXTO} en el Hotel Paraíso Encantado, que es nuestro, a 5 minutos caminando de Las Pozas. Los ${DESAYUNOS} desayunos van incluidos.`),
      fechasTabla, botones,
    ].join("");
    texto = `Así son los ${DIAS} días del ${VIAJE_NOMBRE}: ${ITINERARIO.map((d) => `día ${d.dia}, ${d.titulo}`).join("; ")}.`;
  } else if (paso === 2) {
    const busMin = AUTOBUS_CDMX.min * 2, busMax = AUTOBUS_CDMX.max * 2;
    const tours = TOUR_SURREALISTA.precio + TOUR_TAMUL.precio + TOUR_MECO.precio;
    subject = `¿Por tu cuenta o con el viaje? Las cuentas · ${VIAJE_NOMBRE}`;
    h1a = "Las"; h1b = "cuentas"; entradilla = "Por tu cuenta o con el viaje";
    cuerpo = [
      hola("hicimos las cuentas por ti."),
      parrafo("Ir a la Huasteca desde la CDMX por tu cuenta se puede. Esto es lo que cuesta por persona, con precios de lista:"),
      tabla([
        filaDato("Autobús redondo CDMX–Xilitla", `${pesos(busMin)} a ${pesos(busMax)}`, true),
        filaDato("Los 3 recorridos con guía", pesos(tours)),
        filaDato("Suma, sin hotel ni desayunos", `${pesos(busMin + tours)} a ${pesos(busMax + tours)}`),
        filaDato(`${VIAJE_NOMBRE}, con todo`, pesos(desde)),
      ].join("")),
      nota(`A la suma de arriba le faltan ${NOCHES_TEXTO} de hotel, ${DESAYUNOS} desayunos y los traslados a cada recorrido. El viaje ya los trae, y sales del Ángel en vez de la terminal.`),
      barra("Y si algo cambia"),
      parrafo([
        `Apartas con el ${ANTICIPO_PCT} % y pagas el resto ${CORTE_DIAS_ANTES} días antes de salir.`,
        "Si la salida no junta el grupo, eliges otra fecha o te devolvemos el 100 %.",
        "Si no puedes ir, pasas tu anticipo a otra fecha o le cedes tu lugar a alguien, sin costo.",
      ].map((x) => `✓ ${escapeHtml(x)}`).join("<br>"), "18px 0 0 0"),
      fechasTabla, botones,
    ].join("");
    texto = `Por tu cuenta, autobús y 3 recorridos suman ${pesos(busMin + tours)} a ${pesos(busMax + tours)} sin hotel. El viaje cuesta ${pesos(desde)} con todo.`;
  } else {
    const cierra = abiertas[0];
    subject = `Cómo van las fechas · ${VIAJE_NOMBRE}`;
    h1a = "Cómo van"; h1b = "las fechas"; entradilla = "El último aviso de esta serie";
    cuerpo = [
      hola("así van las fechas hoy."),
      parrafo("Es el último correo que te mandamos sobre estas salidas. Los lugares de abajo son los que quedan en este momento; cada salida es una sola camioneta y no se agregan lugares."),
      fechasTabla,
      nota(`La salida del ${rangoLargo(cierra.fechaSalida, cierra.fechaRegreso)} se puede apartar hasta el ${diaMX(cierra.fechaCorte)}.`),
      botones,
      parrafo(`¿Ninguna fecha te acomoda? Contesta este correo con el mes que prefieres: lo tomamos en cuenta para abrir las siguientes.`),
    ].join("");
    texto = `Así van las fechas: ${abiertas.map((x) => `${rangoLargo(x.fechaSalida, x.fechaRegreso)} (quedan ${x.disponibles})`).join("; ")}.`;
  }
  return {
    subject,
    htmlContent: shellCorreo({ locale: "es", preheader: texto.slice(0, 110), eyebrow: VIAJE_NOMBRE, h1a, h1b, entradilla, cuerpo, paraBaja: email, origen: "Te llega porque pediste información del viaje desde la CDMX." }),
    textContent: `${texto} ${liga}`,
  };
}

export async function correoSeguimiento(paso: 1 | 2 | 3, e: Pick<ListaEspera, "nombre" | "email">, salidas: SalidaVista[]): Promise<boolean> {
  if (await estaDeBaja(e.email)) return false;
  const c = seguimientoViaje(paso, e.nombre, e.email, salidas);
  if (!c) return false;
  await sendBrevoEmail({ to: [{ email: e.email, ...(e.nombre ? { name: e.nombre } : {}) }], ...c });
  return true;
}

/**
 * El recordatorio de UNA salida (26 dic 2026, lo pidió Manolo para la de enero).
 * El tercer seguimiento decía «es el último correo que te mandamos sobre estas
 * salidas»: por eso este lo reconoce y explica por qué se escribe otra vez.
 */
export function recordatorioSalida(nombre: string, email: string, s: SalidaVista): { subject: string; htmlContent: string; textContent: string } | null {
  if (!["preventa", "disponible", "ultimos"].includes(s.estado) || s.disponibles <= 0) return null;
  const fechas = rangoLargo(s.fechaSalida, s.fechaRegreso);
  const cierre = diaMX(s.fechaCorte);
  const quedan = `${s.disponibles === 1 ? "Queda" : "Quedan"} ${s.disponibles} de ${s.capacidad} lugares`;
  const liga = `${URL_VIAJE}?fecha=${s.fechaSalida}&utm_source=lista-espera&utm_medium=email&utm_campaign=gran-huasteca-cdmx-recordatorio#fechas`;
  const anticipo = pesos(Math.round(s.precioVigente * ANTICIPO_PCT / 100));
  const pila = nombrePila(nombre);
  const cuerpo = [
    titulo(`${pila ? `${pila}, el` : "El"} viaje sale el ${fechaLarga(s.fechaSalida)}.`),
    parrafo(`Si ya te habíamos escrito, perdona la insistencia: te recordamos esta salida porque <strong>se puede apartar hasta el ${cierre}</strong>.`),
    barra("El viaje"),
    tabla([
      filaDato("Fechas", fechas, true),
      filaDato("Cita", `${HORA_CITA}, Ángel de la Independencia`),
      filaDato("Lugares", quedan),
      filaDato("Por persona, en cuarto compartido", pesos(s.precioVigente)),
      filaDato("Apartas con", anticipo),
    ].join("")),
    barra("Qué incluye"),
    parrafo([
      "Transporte redondo desde la CDMX",
      `${NOCHES_TEXTO} en el Hotel Paraíso Encantado, en Xilitla`,
      `${DESAYUNOS} desayunos`,
      "Las Pozas y la Ruta Surrealista, Tamul y las Cascadas del Meco, con guía y entradas",
    ].map((x) => `✓ ${escapeHtml(x)}`).join("<br>"), "18px 0 0 0"),
    nota(`La salida se hace con un mínimo de ${s.minimo} viajeros. Si no se junta el grupo, eliges otra fecha o te devolvemos el 100 %.`),
    boton(liga, "Apartar mi lugar", "dorado"),
    boton(wa(mensajeWhatsApp()), "Preguntar por WhatsApp", "whatsapp"),
  ].join("");
  return {
    subject: `Recordatorio: ${fechas} · ${VIAJE_NOMBRE}`,
    htmlContent: shellCorreo({
      locale: "es", preheader: `${quedan}. Se puede apartar hasta el ${cierre}.`, eyebrow: VIAJE_NOMBRE,
      h1a: "Nos vemos", h1b: "en enero", entradilla: `${DURACION_TEXTO}, todo incluido`, cuerpo, paraBaja: email,
      origen: "Te llega porque te anotaste en la lista de espera del viaje.",
    }),
    textContent: `${VIAJE_NOMBRE}, ${fechas}. ${quedan}. ${pesos(s.precioVigente)} por persona; apartas con ${anticipo} hasta el ${cierre}. Si no se junta el grupo, eliges otra fecha o te devolvemos el 100 %. ${liga}`,
  };
}

export async function correoRecordatorioSalida(e: Pick<ListaEspera, "nombre" | "email">, s: SalidaVista): Promise<boolean> {
  if (await estaDeBaja(e.email)) return false;
  const c = recordatorioSalida(e.nombre, e.email, s);
  if (!c) return false;
  await sendBrevoEmail({ to: [{ email: e.email, ...(e.nombre ? { name: e.nombre } : {}) }], ...c });
  return true;
}

/**
 * La información del viaje, al momento, para quien dejó su correo en el popup
 * (17 oct 2026): las fechas abiertas con sus lugares, el precio por cuarto, lo
 * que incluye y el botón a la página. Es publicidad que pidió: lleva baja.
 */
export async function correoInfoViaje(email: string, locale: "es" | "en", salidas: SalidaVista[]): Promise<boolean> {
  if (await estaDeBaja(email)) return false;
  const en = locale === "en";
  const $ = en ? pesosEn : pesos;
  const rango = (x: SalidaVista) => (en ? rangoLargoEn(x.fechaSalida, x.fechaRegreso) : rangoLargo(x.fechaSalida, x.fechaRegreso));
  const abiertas = salidas.filter((x) => x.estado === "preventa" || x.estado === "disponible" || x.estado === "ultimos").slice(0, 3);
  const desde = abiertas.length ? Math.min(...abiertas.map((x) => x.precioVigente)) : null;
  const base = en ? `${BASE}${VIAJE_RUTA_EN}` : URL_VIAJE;
  const liga = `${base}?utm_source=popup&utm_medium=email&utm_campaign=viaje-cdmx#fechas`;
  const waTexto = en ? mensajeWhatsAppEn() : mensajeWhatsApp();

  const cuerpo = [
    titulo(en ? "Here's the Mexico City trip." : "Aquí está el viaje desde la CDMX."),
    parrafo(en
      ? `Leave the Angel of Independence late Thursday night (meet at 11:30 pm) and wake up in Xilitla: ${DURACION_TEXTO_EN}, three full-day tours, and back at the Angel on Monday around ${HORA_REGRESO}. Departures are on long weekends, so you only take Friday off.`
      : `Sales del Ángel de la Independencia ${SALIDA_TEXTO} y despiertas en Xilitla: ${DURACION_TEXTO}, tres recorridos de día completo y de vuelta en el Ángel el lunes alrededor de las ${HORA_REGRESO}. Sale en puentes: solo pides el viernes.`),
    abiertas.length
      ? barra(en ? "Next dates" : "Próximas salidas") + tabla(abiertas.map((x, i) => filaDato(rango(x), en ? `${x.disponibles} of ${x.capacidad} spots left` : `Quedan ${x.disponibles} de ${x.capacidad} lugares`, i === 0)).join(""))
      : "",
    desde != null
      ? barra(en ? "Price per person" : "Precio por persona") + tabla([
          filaDato(CUARTOS.compartido[en ? "en" : "es"].titulo, $(desde), true),
          filaDato(CUARTOS.privado[en ? "en" : "es"].titulo, $(desde + SUPLEMENTO_PRIVADO)),
        ].join("")) + nota(en ? `You book with ${ANTICIPO_PCT}% and pay the rest ${CORTE_DIAS_ANTES} days before departure.` : `Apartas con el ${ANTICIPO_PCT} % y pagas el resto ${CORTE_DIAS_ANTES} días antes de salir.`)
      : "",
    barra(en ? "What's included" : "Qué incluye"),
    parrafo((en ? INCLUYE_EN : INCLUYE).map((x) => `✓ ${escapeHtml(x)}`).join("<br>"), "18px 0 0 0"),
    boton(liga, en ? "See dates and book" : "Ver fechas y apartar", "dorado"),
    boton(wa(waTexto), en ? "Ask on WhatsApp" : "Preguntar por WhatsApp", "whatsapp"),
  ].join("");

  await sendBrevoEmail({
    to: [{ email }],
    subject: en
      ? `Huasteca Potosina from Mexico City${desde != null ? ` · from ${pesosEn(desde)}` : ""}`
      : `Viaje a la Huasteca desde CDMX${desde != null ? ` · desde ${pesos(desde)}` : ""}`,
    htmlContent: shellCorreo({
      locale: en ? "en" : "es",
      preheader: en ? "Dates, prices and what's included" : "Fechas, precios y lo que incluye",
      eyebrow: en ? VIAJE_NOMBRE_EN : VIAJE_NOMBRE,
      h1a: en ? "The Huasteca" : "La Huasteca",
      h1b: en ? "from Mexico City" : "desde la CDMX",
      entradilla: en ? `${DURACION_TEXTO_EN}, all included` : `${DURACION_TEXTO}, todo incluido`,
      cuerpo,
      paraBaja: email,
      origen: en ? "You get this because you asked for the trip details on our website." : "Te llega porque pediste la información del viaje en nuestra página.",
    }),
    textContent: (en ? "The Mexico City trip: " : "El viaje desde la CDMX: ") +
      abiertas.map((x) => `${rango(x)} (${x.disponibles})`).join(", ") +
      (desde != null ? (en ? `. From ${pesosEn(desde)} per person.` : `. Desde ${pesos(desde)} por persona.`) : ".") + ` ${liga}`,
  });
  return true;
}

/** Bienvenida al líder, con la liga que va a compartir. */
export async function correoLider(l: LiderGrupo): Promise<void> {
  const liga = `${URL_VIAJE}?lider=${encodeURIComponent(l.codigo)}`;
  const cuerpo = [
    titulo(`Gracias, ${nombrePila(l.nombre)}.`),
    parrafo(`Comparte esta liga con tu grupo. Cada lugar que se aparta con ella cuenta para ti: cuando <strong>${LIDER_PERSONAS} personas</strong> de tu grupo tengan su anticipo pagado, tú viajas gratis.`),
    tabla(filaDato("Tu código", escapeHtml(l.codigo), true)),
    boton(liga, "Mi liga para compartir", "dorado"),
    bajoBoton(escapeHtml(liga)),
    nota("Te escribimos por WhatsApp para ayudarte a armar el grupo y elegir la fecha."),
  ].join("");
  await sendBrevoEmail({
    to: [{ email: l.email, name: l.nombre }],
    bcc: correosEquipo(),
    subject: `Tu liga de líder · ${VIAJE_NOMBRE}`,
    htmlContent: shellCorreo({ locale: "es", preheader: `Código ${l.codigo}`, eyebrow: VIAJE_NOMBRE, h1a: "Arma tu grupo", h1b: "y viaja gratis", cuerpo }),
    textContent: `Tu código de líder es ${l.codigo}. Comparte esta liga: ${liga}. Con ${LIDER_PERSONAS} lugares pagados de tu grupo, viajas gratis.`,
  });
}

// ── Al equipo ───────────────────────────────────────────────────────────────

async function alEquipo(asunto: string, h1: string, cuerpo: string): Promise<void> {
  const to = correosEquipo();
  if (!to.length) return;
  await sendBrevoEmail({
    to,
    subject: asunto,
    htmlContent: shellCorreo({ locale: "es", preheader: "Aviso del sitio", eyebrow: `${VIAJE_NOMBRE} · equipo`, h1a: h1, cuerpo }),
  });
}

export async function correoSobrecupo(reservaId: string): Promise<void> {
  const r = await prisma.tourBooking.findUnique({ where: { id: reservaId } });
  if (!r) return;
  const s = await salidaDe(r);
  await alEquipo(
    `⚠️ SOBRECUPO · ${VIAJE_NOMBRE} · ${s ? rangoLargo(s.fechaSalida, s.fechaRegreso) : r.tourDate}`,
    "Sobrecupo",
    parrafo(`Entró un pago (${escapeHtml(r.confirmationNumber)}, ${escapeHtml(r.customerName)}, ${r.adults} persona${r.adults === 1 ? "" : "s"}) cuando la salida ya estaba llena. La reserva quedó guardada. Muévela a otra fecha desde <a href="${BASE}/admin/salidas" style="color:${C.verde};">Salidas</a> o sube el cupo.`),
  );
}

export async function correoNuevoEnEspera(e: ListaEspera, s: SalidaGrupal | null, preferencia = ""): Promise<void> {
  const tel = telefonoWhatsapp(e.whatsapp);
  await alEquipo(
    `Lista de espera · ${VIAJE_NOMBRE}${s ? ` · ${rangoLargo(s.fechaSalida, s.fechaRegreso)}` : " · siguiente fecha"}`,
    "Lista de espera",
    parrafo(`${escapeHtml(e.nombre)} (${escapeHtml(e.email)}${e.whatsapp ? `, ${escapeHtml(e.whatsapp)}` : ""}) quiere ${e.personas} lugar${e.personas === 1 ? "" : "es"} ${s ? `en el viaje del ${rangoLargo(s.fechaSalida, s.fechaRegreso)}` : "en la siguiente fecha que abra"}.`) +
    (e.salidaId === ESPERA_OTRAS_FECHAS ? nota(`Busca OTRA fecha, no las que están abiertas.${preferencia ? ` Le acomoda: «${escapeHtml(preferencia)}».` : " No dijo cuál."}`) : "") +
    (tel ? boton(`https://wa.me/${tel}`, "Escribirle por WhatsApp", "whatsapp") : ""),
  );
}

export async function correoNuevoLider(l: LiderGrupo): Promise<void> {
  const tel = telefonoWhatsapp(l.whatsapp);
  await alEquipo(
    `Nuevo líder de grupo · ${escapeHtml(l.nombre)} · ~${l.personasEstimadas} personas`,
    "Líder de grupo",
    parrafo(`${escapeHtml(l.nombre)} (${escapeHtml(l.email)}, ${escapeHtml(l.whatsapp)}) quiere armar un grupo de ~${l.personasEstimadas}. Código <strong>${escapeHtml(l.codigo)}</strong>.${l.notas ? `<br>Nota: ${escapeHtml(l.notas)}` : ""}`) +
    (tel ? boton(`https://wa.me/${tel}?text=${encodeURIComponent(`Hola ${l.nombre.split(" ")[0]}, te escribimos de Tours Huasteca por tu grupo para el ${VIAJE_NOMBRE}.`)}`, "Escribirle por WhatsApp", "whatsapp") : ""),
  );
}

export async function correoBajoMinimo(s: SalidaGrupal, confirmados: number): Promise<void> {
  await alEquipo(
    `🔴 Bajo el mínimo · ${VIAJE_NOMBRE} · ${rangoLargo(s.fechaSalida, s.fechaRegreso)}`,
    "Bajo el mínimo",
    parrafo(`La salida del ${rangoLargo(s.fechaSalida, s.fechaRegreso)} lleva <strong>${confirmados} de ${s.minimo}</strong> viajeros y su fecha de corte es el ${diaMX(s.fechaCorte)}. Si no se llega, hay que ofrecer cambio de fecha o reembolso del 100 % a cada pasajero.`) +
    boton(`${BASE}/admin/salidas`, "Abrir Salidas"),
  );
}
