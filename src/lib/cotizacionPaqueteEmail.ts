// Correo «tu cotización del paquete» (6 dic 2026).
//
// Base del sitio, 11 nov–6 dic 2026: 57 personas empezaron a armar un paquete
// en la ficha y 2 reservaron; en celular, 0 de 30. Un viaje de $12,000 no se
// decide en una visita: quien lo estaba armando se iba sin dejar cómo
// escribirle. Este correo es lo que PIDE desde el cotizador: sus números, tal
// como los vio, y dos formas de seguir (reservar en línea o WhatsApp).
//
// Los montos los calcula el servidor con `cotizarPedido` (la misma función que
// cobra): aquí solo se pintan.

import type { Locale } from "./i18n/config";
import { BASE, WA, bajoBoton, boton, filaDato, filaMoney, parrafo, shellCorreo, tabla } from "./emailLayout";

export interface CotizacionPaqueteEmail {
  locale: Locale;
  email: string;
  slug: string;
  nombre: string;
  duracion: string;
  /** Ya escrita («mié 23 de diciembre de 2026») o vacía si no eligió. */
  fecha: string;
  viajeros: string;
  habitacion: string;
  total: number;
  hoy: number;
  saldo: number;
  pct: number;
}

export function buildCotizacionPaqueteEmail(d: CotizacionPaqueteEmail): { subject: string; html: string } {
  const en = d.locale === "en";
  const m = (n: number) => `$${n.toLocaleString(en ? "en-US" : "es-MX")} MXN`;
  const ficha = `${BASE}${en ? "/en" : ""}/paquetes/${d.slug}`;
  const wa = `https://wa.me/${WA}?text=${encodeURIComponent(
    en
      ? `Hi, I got my quote for the ${d.nombre} package${d.fecha ? ` (${d.fecha})` : ""}, ${d.viajeros}. I have a question:`
      : `Hola, recibí mi cotización del paquete ${d.nombre}${d.fecha ? ` (${d.fecha})` : ""}, ${d.viajeros}. Tengo una duda:`,
  )}`;

  const cuerpo = [
    parrafo(en
      ? "Here is the trip you put together on our site, with the same numbers you saw."
      : "Aquí está el viaje que armaste en la página, con los mismos números que viste."),
    tabla([
      filaDato(en ? "Package" : "Paquete", `${d.nombre} · ${d.duracion}`, true),
      filaDato(en ? "Start date" : "Fecha de inicio", d.fecha || (en ? "To be decided" : "Por definir")),
      filaDato(en ? "Travelers" : "Viajeros", d.viajeros),
      filaDato(en ? "Room" : "Habitación", d.habitacion),
    ].join("")),
    `<div style="height:14px;line-height:14px;">&nbsp;</div>`,
    tabla([
      filaMoney(en ? "Trip total" : "Total del viaje", m(d.total), undefined, true, true),
      filaMoney(en ? `Deposit to hold it (${d.pct}%)` : `Anticipo para apartar (${d.pct} %)`, m(d.hoy), "verde"),
      filaMoney(en ? "Balance on arrival" : "Saldo al llegar", m(d.saldo)),
    ].join("")),
    boton(`${ficha}#cotizador`, en ? "Book this trip" : "Reservar este viaje", "dorado"),
    bajoBoton(en
      ? "Prices and availability are confirmed when you book. Nothing has been charged."
      : "El precio y la disponibilidad se confirman al reservar. No se ha cobrado nada."),
    boton(wa, en ? "Ask on WhatsApp" : "Preguntar por WhatsApp", "whatsapp"),
  ].join("");

  const html = shellCorreo({
    locale: d.locale,
    preheader: en
      ? `Your ${d.nombre} quote: ${m(d.total)}, held with ${m(d.hoy)}.`
      : `Tu cotización de ${d.nombre}: ${m(d.total)}, se aparta con ${m(d.hoy)}.`,
    eyebrow: en ? "Your quote" : "Tu cotización",
    h1a: d.nombre,
    h1b: d.duracion,
    cuerpo,
    origen: en
      ? "You received this because you asked for this quote on huasteca-potosina.com."
      : "Recibes este correo porque pediste esta cotización en huasteca-potosina.com.",
    paraBaja: d.email,
  });
  return { subject: en ? `Your quote: ${d.nombre}` : `Tu cotización: ${d.nombre}`, html };
}
