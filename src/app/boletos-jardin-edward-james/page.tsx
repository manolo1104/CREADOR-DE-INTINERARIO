import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowUpRight, BadgeCheck, CalendarX2, ChevronDown, Clock3, CreditCard, Footprints, IdCard, Mail, MapPin, MessageCircle, ReceiptText, Star, Sunrise, Ticket, Users } from "lucide-react";

import { asLocale, localePath, SITE, type Locale } from "@/lib/i18n/config";
import { localizeTour } from "@/lib/i18n/localize";
import { TOURS_DB, etiquetaUnidad } from "@/lib/tours";
import { DESTINOS_DB } from "@/lib/destinos";
import { POZAS_ACCESO } from "@/lib/lasPozasAcceso";
import { buildBreadcrumbNode, ORG_REF } from "@/lib/jsonld";
import { GOOGLE_PERFIL_URL, GOOGLE_RATING, GOOGLE_RESENAS } from "@/lib/resenas";
import { waLink } from "@/lib/whatsapp";
import { CARGO_SERVICIO_POR_BOLETO, DIAS_VENTANA, GUIA_EN_TAQUILLA, GUIA_EN_TAQUILLA_OTRO_IDIOMA, MAX_BOLETOS, PRECIOS_BOLETO, RUTA_JARDIN, RUTA_JARDIN_EN } from "@/lib/jardin/config";
import CompraBoletosJardin, { type ExtraJardin } from "@/components/jardin/CompraBoletosJardin";

/**
 * /boletos-jardin-edward-james y /en/las-pozas-tickets (27 nov 2026).
 * Venta de boletos del Jardín Escultórico Edward James como DISTRIBUIDOR
 * OFICIAL. Rediseño del mismo día con /taste-skill y /ui-styling:
 *  · Manolo: «no quiero que menciones procesos del jardín y nosotros, solo lo
 *    que le interesa al cliente de cómo va a recibir sus boletos».
 *  · Manolo: logos de Las Pozas y de la Fundación Pedro y Elena Hernández (el
 *    convenio lo permite, confirmado en el chat) y más sellos de confianza.
 *    Los logos salen de su portada oficial (PNG blancos de 200 px).
 *
 * Una plantilla, dos idiomas (`x-locale`), slug distinto por idioma y hreflang
 * a mano. La compra es una isla cliente; todo lo demás es servidor.
 */

const URL_ES = `${SITE}${RUTA_JARDIN}`;
const URL_EN = `${SITE}${RUTA_JARDIN_EN}`;
const DIR = "/imagenes/las-pozas-jardin-surrealista";
const FOTO_HERO = `${DIR}/hero.jpg`;
const FOTO_ENTREGA = `${DIR}/gallery-8.jpg`;

const FOTO_JARDIN = `${DIR}/arcos.jpg`;

/**
 * Lo que la gente busca junto a «boletos Las Pozas» (7 dic 2026): los dos
 * artículos del blog que hoy reciben esa búsqueda y la ficha del jardín. La
 * página de compra los enlaza y ellos la enlazan a ella (`blogSeo.ts`,
 * `SeccionesGuia`), para que Google entienda cuál es la de comprar.
 */
const BLOG_BOLETOS = { es: "/blog/boletos-las-pozas-preguntas-frecuentes-sobre-el-jardin-de-edward-james", en: "/en/blog/las-pozas-tickets-prices-hours-faq" };
const BLOG_GUIA = { es: "/blog/las-pozas-xilitla-las-pozas-de-edward-james-todo-lo-que-nece", en: "/en/blog/las-pozas-xilitla-edward-james-surrealist-garden-guide" };
const TOUR_CON_ENTRADA = "ruta-surrealista-edward-james";

/** Los extras que se ofrecen antes de pagar (Manolo: guía, RZR y Tamul). */
const EXTRAS = ["eden-en-el-jardin", "rzr-xilitla", "expedicion-tamul"];

const idioma = (): Locale => asLocale(headers().get("x-locale"));

export function generateMetadata(): Metadata {
  const en = idioma() === "en";
  const title = en
    ? "Las Pozas tickets, Edward James Garden | Official distributor"
    : "Boletos Las Pozas, Jardín Edward James | Distribuidor oficial";
  const description = en
    ? `Book your Las Pozas tickets online: pick day and time, pay by card and pick up your tickets at the ticket office. Adult $${PRECIOS_BOLETO.adulto} MXN + $${CARGO_SERVICIO_POR_BOLETO} service fee.`
    : `Compra tus boletos de Las Pozas en línea: elige día y horario, paga con tarjeta y recógelos en taquilla. Adulto $${PRECIOS_BOLETO.adulto} + $${CARGO_SERVICIO_POR_BOLETO} de servicio.`;
  const url = en ? URL_EN : URL_ES;
  return {
    title,
    description,
    alternates: { canonical: url, languages: { "es-MX": URL_ES, en: URL_EN, "x-default": URL_ES } },
    openGraph: {
      title: en ? "Las Pozas tickets · official distributor" : "Boletos Las Pozas · distribuidor oficial",
      description,
      url,
      siteName: en ? "Huasteca Potosina Tours" : "Tours Huasteca Potosina",
      locale: en ? "en_US" : "es_MX",
      type: "website",
      images: [{ url: `${SITE}${FOTO_HERO}`, alt: en ? "Las Pozas, Edward James Sculpture Garden in Xilitla" : "Las Pozas, Jardín Escultórico Edward James en Xilitla" }],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function BoletosJardinPage() {
  const locale = idioma();
  const en = locale === "en";
  const lp = (p: string) => localePath(p, locale);
  const url = en ? URL_EN : URL_ES;
  const $ = (n: number) => `$${n.toLocaleString(en ? "en-US" : "es-MX")}`;
  const pozas = DESTINOS_DB.find((d) => d.slug === "las-pozas-jardin-surrealista");

  const extras: ExtraJardin[] = EXTRAS.map((slug) => TOURS_DB.find((t) => t.slug === slug))
    .filter((t): t is (typeof TOURS_DB)[number] => !!t)
    .map((t) => {
      const l = localizeTour(t, locale);
      return {
        slug: t.slug,
        nombre: l.nombreCorto || l.nombre,
        tagline: l.tagline,
        precio: `${en ? "From" : "Desde"} $${t.precio.toLocaleString(en ? "en-US" : "es-MX")} ${etiquetaUnidad(t, en)}`,
        href: lp(`/tours/${t.slug}`),
        imagen: t.imagenTarjeta || t.imagen_hero,
      };
    });

  const precioCliente = (base: number) => base + CARGO_SERVICIO_POR_BOLETO;

  // ── Preguntas frecuentes (7 dic 2026). Cada número sale de la misma
  // constante que cobra: si cambia una tarifa, la respuesta la sigue. Van en
  // la página Y en el JSON-LD con el mismo texto (Google exige que coincidan).
  const faqs: { q: string; a: string }[] = en
    ? [
      { q: "How much are Las Pozas tickets?", a: `Adults pay ${$(PRECIOS_BOLETO.adulto)} MXN; children 6 to 12 and seniors 65+ pay ${$(PRECIOS_BOLETO.reducido)} MXN; children under 6 are free but still need a ticket. Buying here adds a ${$(CARGO_SERVICIO_POR_BOLETO)} MXN service fee per paid ticket, so an adult ticket comes to ${$(precioCliente(PRECIOS_BOLETO.adulto))} MXN.` },
      { q: "Can I buy Las Pozas tickets online?", a: "Yes. On this page you pick your day and time slot, pay by card and receive a voucher by email. With that voucher you pick up your tickets at the garden." },
      { q: "How do I get my tickets?", a: "After paying we email your voucher to the address you enter. On the day of your visit, show it with a photo ID at the pre-booking ticket office at the garden entrance and you get your printed tickets." },
      { q: "What days and hours is Las Pozas open?", a: `Wednesday to Monday, ${POZAS_ACCESO.abre} to ${POZAS_ACCESO.cierra}, with last entry at ${POZAS_ACCESO.ultimoAcceso}. It closes on Tuesdays, except some holiday Tuesdays: if a date shows up in the calendar, it is open.` },
      { q: "What time slots can I book?", a: "Four: 8:00 a.m. (Saturdays and Sundays only), 11:30 a.m., 1:00 p.m. and 2:00 p.m. The garden organizes its guided groups by these times, so please be on time." },
      { q: "How far in advance can I buy?", a: `Up to ${DIAS_VENTANA} days ahead, and also on the same day while the time slot still has places. Weekends and holidays sell out first, so book early for those dates.` },
      { q: "Is the guide included in the ticket?", a: `No. The visit is guided and the guide is mandatory; it is paid at the garden: ${$(GUIA_EN_TAQUILLA)} MXN per person in Spanish or ${$(GUIA_EN_TAQUILLA_OTRO_IDIOMA)} MXN in English. English guides are only available at some time slots; choose English before picking your time and you will only see those.` },
      { q: "Can I cancel or change my date?", a: "No. There are no cancellations, refunds, or date or time changes. The only exception: if we can't confirm your time slot, we refund 100% to your card." },
      { q: "What happens if I arrive late?", a: `Arrive at least ${POZAS_ACCESO.llegarAntesMin} minutes before your time slot. Late arrivals lose their slot and there is no refund.` },
      { q: "How long does the visit take?", a: "The guided tour of the garden takes about an hour and a half, in groups of up to 25 people. The quietest slot is the first one: 8:00 a.m. on weekends, 11:30 a.m. on weekdays." },
      { q: "How many tickets can I buy at once?", a: `Up to ${MAX_BOLETOS} tickets per purchase, counting children under 6. For larger groups, message us on WhatsApp.` },
    ]
    : [
      { q: "¿Cuánto cuestan los boletos de Las Pozas?", a: `El adulto paga ${$(PRECIOS_BOLETO.adulto)}; niños de 6 a 12 años y adultos de 65 o más, ${$(PRECIOS_BOLETO.reducido)}; los menores de 6 entran gratis, pero llevan boleto. Al comprarlos aquí se suman ${$(CARGO_SERVICIO_POR_BOLETO)} de cargo por servicio por cada boleto pagado: un adulto queda en ${$(precioCliente(PRECIOS_BOLETO.adulto))}.` },
      { q: "¿Puedo comprar los boletos de Las Pozas en línea?", a: "Sí. En esta página eliges día y horario, pagas con tarjeta y recibes tu comprobante por correo. Con ese comprobante recoges tus boletos en el jardín." },
      { q: "¿Cómo recibo mis boletos?", a: "Después de pagar te mandamos tu comprobante al correo que nos dejes. El día de tu visita lo presentas con una identificación en la taquilla de pre-reservas, a la entrada del jardín, y ahí te entregan tus boletos impresos." },
      { q: "¿Qué días y a qué hora abre Las Pozas?", a: `De miércoles a lunes, de ${POZAS_ACCESO.abre} a ${POZAS_ACCESO.cierra}, con último acceso a las ${POZAS_ACCESO.ultimoAcceso}. Cierra los martes, salvo algunos martes de temporada: si la fecha aparece en el calendario, ese día abre.` },
      { q: "¿Qué horarios puedo comprar?", a: "Cuatro: 8:00 am (solo sábado y domingo), 11:30 am, 1:00 pm y 2:00 pm. El jardín organiza sus grupos con guía por estos horarios, así que llega puntual." },
      { q: "¿Con cuánta anticipación puedo comprar?", a: `Hasta ${DIAS_VENTANA} días antes, y también el mismo día mientras el horario tenga lugares. Fines de semana, puentes y vacaciones se llenan primero: para esas fechas compra con tiempo.` },
      { q: "¿La guía está incluida en el boleto?", a: `No. La visita es guiada y la guía es obligatoria; se paga en el jardín: ${$(GUIA_EN_TAQUILLA)} por persona en español o ${$(GUIA_EN_TAQUILLA_OTRO_IDIOMA)} en inglés. La guía en inglés solo sale en algunos horarios; si la eliges antes de escoger la hora, verás solo esos.` },
      { q: "¿Puedo cancelar o cambiar la fecha?", a: "No. No hay cancelaciones, reembolsos ni cambios de fecha u horario. La única excepción: si no podemos confirmar tu horario, te devolvemos el 100 % a tu tarjeta." },
      { q: "¿Qué pasa si llego tarde?", a: `Llega al menos ${POZAS_ACCESO.llegarAntesMin} minutos antes de tu horario. Quien llega tarde pierde su turno y no hay reembolso.` },
      { q: "¿Cuánto dura la visita a Las Pozas?", a: "El recorrido guiado del jardín dura cerca de hora y media, en grupos de hasta 25 personas. El horario más tranquilo es el primero: 8:00 los sábados y domingos, 11:30 entre semana." },
      { q: "¿Cuántos boletos puedo comprar a la vez?", a: `Hasta ${MAX_BOLETOS} boletos por compra, contando a los menores de 6. Para grupos más grandes, escríbenos por WhatsApp.` },
    ];

  // Lo que es el jardín, en cuatro datos de la ficha (`destinos.ts`).
  const jardin = en
    ? [
      { Icon: Footprints, t: "A guided walk of about 1.5 hours", d: "Stairs to nowhere, concrete arches and natural pools, with a garden guide in groups of up to 25." },
      { Icon: Sunrise, t: "Best early", d: "8:00 a.m. on weekends or 11:30 a.m. on weekdays: fewer people and softer light for photos. November to March is the most comfortable season." },
      { Icon: MapPin, t: "In Xilitla, San Luis Potosí", d: "About 1 h 30 min by car from Ciudad Valles. You pick up your tickets at the garden entrance." },
      { Icon: BadgeCheck, t: "What to bring", d: "Non-slip shoes (the paths are wet stone) and biodegradable insect repellent." },
    ]
    : [
      { Icon: Footprints, t: "Recorrido guiado de hora y media", d: "Escaleras que no llevan a ningún lado, arcos de concreto y pozas naturales, con guía del jardín en grupos de hasta 25." },
      { Icon: Sunrise, t: "Mejor temprano", d: "A las 8:00 en fin de semana o a las 11:30 entre semana: hay menos gente y mejor luz para fotos. De noviembre a marzo es la temporada más cómoda." },
      { Icon: MapPin, t: "En Xilitla, San Luis Potosí", d: "A 1 h 30 min en auto desde Ciudad Valles. Tus boletos los recoges en la entrada del jardín." },
      { Icon: BadgeCheck, t: "Qué llevar", d: "Calzado antiderrapante (los caminos son de piedra mojada) y repelente biodegradable." },
    ];

  const tourEntrada = TOURS_DB.find((t) => t.slug === TOUR_CON_ENTRADA);
  const tourEntradaL = tourEntrada ? localizeTour(tourEntrada, locale) : null;
  const sigue = [
    { t: en ? "Las Pozas tickets: prices, hours and FAQ" : "Boletos de Las Pozas: precio, horario y dudas", d: en ? "Every fare and how entry works, in detail." : "Todas las tarifas y cómo funciona la entrada, a detalle.", href: en ? BLOG_BOLETOS.en : BLOG_BOLETOS.es },
    { t: en ? "Guide to visiting Las Pozas" : "Guía para visitar Las Pozas", d: en ? "What to see inside and the story of Edward James." : "Qué ver adentro y la historia de Edward James.", href: en ? BLOG_GUIA.en : BLOG_GUIA.es },
    { t: en ? "Las Pozas: location and how to get there" : "Las Pozas: ubicación y cómo llegar", d: en ? "Map, routes from Ciudad Valles and what is nearby." : "Mapa, rutas desde Ciudad Valles y qué hay cerca.", href: lp("/destinos/las-pozas-jardin-surrealista") },
    ...(tourEntrada && tourEntradaL
      ? [{ t: tourEntradaL.nombreCorto || tourEntradaL.nombre, d: en ? "Prefer to go with a guide? Tour with transport, guide and the garden entrance included." : "¿Prefieres ir con guía? Tour con transporte, guía y la entrada al jardín incluida.", href: lp(`/tours/${tourEntrada.slug}`) }]
      : []),
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TouristAttraction",
        "@id": `${url}#jardin`,
        name: en ? "Las Pozas, Edward James Sculpture Garden" : "Las Pozas, Jardín Escultórico Edward James",
        url,
        image: `${SITE}${FOTO_HERO}`,
        address: { "@type": "PostalAddress", streetAddress: "Camino Paseo Las Pozas s/n", addressLocality: "Xilitla", addressRegion: "San Luis Potosí", postalCode: "79902", addressCountry: "MX" },
        ...(pozas ? { geo: { "@type": "GeoCoordinates", latitude: pozas.lat, longitude: pozas.lng } } : {}),
        openingHoursSpecification: [{
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
          opens: POZAS_ACCESO.abre.padStart(5, "0"),
          closes: POZAS_ACCESO.cierra,
        }],
        isAccessibleForFree: false,
        offers: [
          { tipo: en ? "Adult ticket" : "Boleto adulto", precio: precioCliente(PRECIOS_BOLETO.adulto) },
          { tipo: en ? "Child (6 to 12) or senior (65+) ticket" : "Boleto niño (6 a 12) o adulto mayor (65+)", precio: precioCliente(PRECIOS_BOLETO.reducido) },
        ].map((o) => ({
          "@type": "Offer",
          name: o.tipo,
          price: o.precio,
          priceCurrency: "MXN",
          description: en ? `Ticket price + MXN $${CARGO_SERVICIO_POR_BOLETO} service fee` : `Precio del boleto + $${CARGO_SERVICIO_POR_BOLETO} de cargo por servicio`,
          availability: "https://schema.org/InStock",
          url,
          seller: ORG_REF,
        })),
      },
      buildBreadcrumbNode([{ name: en ? "Las Pozas tickets" : "Boletos Las Pozas", path: en ? "/las-pozas-tickets" : RUTA_JARDIN }], locale),
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  // Cómo recibe sus boletos: lo único del proceso que le importa al cliente.
  const entrega = en
    ? [
      { Icon: CreditCard, t: "Pay online", d: "Pick your day, time and tickets, and pay securely by card." },
      { Icon: Mail, t: "Get your voucher by email", d: "It arrives at the email you enter. Keep it on your phone or print it." },
      { Icon: IdCard, t: "Pick up your tickets", d: "Show the voucher and an ID at the pre-booking ticket office at the garden entrance." },
    ]
    : [
      { Icon: CreditCard, t: "Pagas en línea", d: "Eliges día, horario y boletos, y pagas seguro con tarjeta." },
      { Icon: Mail, t: "Te llega tu comprobante", d: "Al correo que nos dejes. Guárdalo en tu celular o imprímelo." },
      { Icon: IdCard, t: "Recoges tus boletos", d: "Presentas el comprobante y una identificación en la taquilla de pre-reservas, a la entrada del jardín." },
    ];

  const precios = [
    { k: en ? "Adult" : "Adulto", d: en ? "13 to 64" : "13 a 64 años", v: $(PRECIOS_BOLETO.adulto) },
    { k: en ? "Child or senior" : "Niño o adulto mayor", d: en ? "6 to 12, or 65+" : "6 a 12 años, o 65 y más", v: $(PRECIOS_BOLETO.reducido) },
    { k: en ? "Under 6" : "Menor de 6", d: en ? "Needs a ticket" : "Lleva boleto", v: en ? "Free" : "Gratis" },
  ];

  const saber = en
    ? [
      { Icon: Clock3, t: `Open ${POZAS_ACCESO.abre} to ${POZAS_ACCESO.cierra}`, d: `Last entry at ${POZAS_ACCESO.ultimoAcceso}. Arrive ${POZAS_ACCESO.llegarAntesMin} minutes early: late arrivals lose their slot.` },
      { Icon: CalendarX2, t: "Closed on Tuesdays", d: "Some holiday Tuesdays open; if a date shows up in the calendar, it's available." },
      { Icon: Users, t: "Guided visit", d: `The guide is mandatory and is paid at the garden: ${$(GUIA_EN_TAQUILLA)} per person in Spanish, ${$(GUIA_EN_TAQUILLA_OTRO_IDIOMA)} in English (only at some time slots).` },
      { Icon: ReceiptText, t: "No changes or invoices", d: "No cancellations, refunds or date changes. We do not issue invoices (facturas)." },
    ]
    : [
      { Icon: Clock3, t: `Abre de ${POZAS_ACCESO.abre} a ${POZAS_ACCESO.cierra}`, d: `Último acceso a las ${POZAS_ACCESO.ultimoAcceso}. Llega ${POZAS_ACCESO.llegarAntesMin} minutos antes: si llegas tarde, pierdes tu turno.` },
      { Icon: CalendarX2, t: "Cierra los martes", d: "Algunos martes de temporada abre; si la fecha aparece en el calendario, está disponible." },
      { Icon: Users, t: "Visita con guía", d: `La guía es obligatoria y se paga en el jardín: ${$(GUIA_EN_TAQUILLA)} por persona en español, ${$(GUIA_EN_TAQUILLA_OTRO_IDIOMA)} en inglés (solo en algunos horarios).` },
      { Icon: ReceiptText, t: "Sin cambios ni facturas", d: "No hay cancelaciones, reembolsos ni cambios de fecha. No emitimos facturas." },
    ];

  const sellos = en
    ? [
      { Icon: Star, t: `${GOOGLE_RATING} on Google`, d: `${GOOGLE_RESENAS} reviews`, href: GOOGLE_PERFIL_URL },
      { Icon: CreditCard, t: "Secure payment", d: "Card, via Stripe" },
      { Icon: Ticket, t: "Confirmed time slot", d: "Or a 100% refund" },
      { Icon: MessageCircle, t: "WhatsApp help", d: "From Xilitla", href: waLink("Hi! I have a question about Las Pozas tickets") },
    ]
    : [
      { Icon: Star, t: `${GOOGLE_RATING} en Google`, d: `${GOOGLE_RESENAS} reseñas`, href: GOOGLE_PERFIL_URL },
      { Icon: CreditCard, t: "Pago seguro", d: "Tarjeta, vía Stripe" },
      { Icon: Ticket, t: "Horario confirmado", d: "O te devolvemos el 100 %" },
      { Icon: MessageCircle, t: "Ayuda por WhatsApp", d: "Desde Xilitla", href: waLink("Hola, tengo una duda sobre los boletos de Las Pozas") },
    ];

  return (
    <main className="bg-negro text-crema">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* ── Hero: texto a la izquierda, foto a la derecha ─────────────────── */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-24 sm:px-6 md:pt-28 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-14">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-dorado/40 bg-dorado/[0.08] px-3.5 py-1.5 font-dm text-[13px] font-medium text-dorado">
            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            {en ? "Official distributor" : "Distribuidor oficial"}
          </p>
          <h1 className="mt-5 font-cormorant font-light leading-[1.05] text-crema" style={{ fontSize: "clamp(40px,5.4vw,68px)" }}>
            {en ? "Tickets for Las Pozas" : "Boletos para Las Pozas"}
          </h1>
          <p className="mt-5 max-w-[46ch] font-dm text-[17px] leading-relaxed text-crema/75">
            {en
              ? "Edward James Sculpture Garden, Xilitla. Pick your day and time, pay online and pick up your tickets with your voucher."
              : "Jardín Escultórico Edward James, Xilitla. Elige día y horario, paga en línea y recoge tus boletos con tu comprobante."}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="#comprar" className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-dorado px-7 font-dm text-[16px] font-medium text-negro transition-[background-color,transform] duration-200 ease-out hover:bg-lima active:scale-[0.98]">
              <Ticket className="h-4 w-4" aria-hidden="true" />
              {en ? "Choose your date" : "Elegir fecha"}
            </a>
            <p className="font-dm text-[15px] text-crema/70">
              {en ? "From" : "Desde"} <span className="font-cormorant text-[26px] text-crema">{$(PRECIOS_BOLETO.reducido)}</span> MXN
            </p>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-crema/10 lg:aspect-[5/4]">
          <Image src={FOTO_HERO} alt={en ? "Concrete sculptures among the jungle at Las Pozas, Xilitla" : "Esculturas de concreto entre la selva en Las Pozas, Xilitla"} fill priority sizes="(min-width:1024px) 540px, 100vw" className="object-cover" />
        </div>
      </section>

      {/* ── Sellos de confianza: logos oficiales + reseñas, pago, cupo, WhatsApp ── */}
      <section aria-label={en ? "Why book here" : "Por qué comprar aquí"} className="border-y border-crema/10 bg-verde-profundo/30">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
          <div className="flex items-center gap-5">
            <Image src={`${DIR}/logo-las-pozas-edward-james-blanco.png`} alt="Jardín Escultórico Edward James, Las Pozas" width={150} height={33} className="h-auto w-[130px] opacity-90 sm:w-[150px]" />
            <span className="h-10 w-px bg-crema/15" aria-hidden="true" />
            <Image src={`${DIR}/logo-fundacion-pedro-y-elena-blanco.png`} alt="Fundación Pedro y Elena Hernández" width={100} height={45} className="h-auto w-[86px] opacity-90 sm:w-[100px]" />
            <p className="hidden font-dm text-[12.5px] leading-snug text-crema/60 sm:block lg:max-w-[16ch]">
              {en ? "Official ticket distributor" : "Distribuidor oficial de boletos"}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {sellos.map(({ Icon, t, d, href }) => {
              const cuerpo = (
                <>
                  <Icon className="h-5 w-5 shrink-0 text-dorado" aria-hidden="true" />
                  <span>
                    <span className="block font-dm text-[14px] font-medium text-crema">{t}</span>
                    <span className="block font-dm text-[12.5px] text-crema/60">{d}</span>
                  </span>
                </>
              );
              return (
                <li key={t}>
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2.5 transition-opacity hover:opacity-80">{cuerpo}</a>
                  ) : (
                    <span className="flex items-start gap-2.5">{cuerpo}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── La compra ─────────────────────────────────────────────────────── */}
      <section id="comprar" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 lg:py-16">
        <CompraBoletosJardin locale={locale} extras={extras} />
      </section>

      {/* ── Cómo recibes tus boletos: foto + línea de tiempo ─────────────── */}
      <section className="border-t border-crema/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16 lg:py-20">
          <div className="relative order-2 aspect-[4/5] max-h-[520px] overflow-hidden rounded-2xl border border-crema/10 lg:order-1">
            <Image src={FOTO_ENTREGA} alt={en ? "Visitor climbing the stairs among the arches of Las Pozas" : "Visitante subiendo las escaleras entre los arcos de Las Pozas"} fill sizes="(min-width:1024px) 460px, 100vw" className="object-cover" />
          </div>
          <div className="order-1 lg:order-2">
            <h2 className="font-cormorant font-light leading-[1.1]" style={{ fontSize: "clamp(32px,3.8vw,46px)" }}>
              {en ? "How you get your tickets" : "Así recibes tus boletos"}
            </h2>
            <ol className="relative mt-8 space-y-8 before:absolute before:bottom-3 before:left-[19px] before:top-3 before:w-px before:bg-crema/15">
              {entrega.map(({ Icon, t, d }) => (
                <li key={t} className="relative flex gap-5">
                  <span className="relative z-[1] flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dorado/40 bg-negro text-dorado">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div className="pt-1.5">
                    <p className="font-dm text-[17px] font-medium text-crema">{t}</p>
                    <p className="mt-1 max-w-[48ch] font-dm text-[15px] leading-relaxed text-crema/65">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── Precios y lo que debes saber ─────────────────────────────────── */}
      <section className="border-t border-crema/10 bg-verde-profundo/25">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:gap-14 lg:py-20">
          <div>
            <h2 className="font-cormorant font-light leading-[1.1]" style={{ fontSize: "clamp(32px,3.8vw,46px)" }}>{en ? "Prices" : "Precios"}</h2>
            <dl className="mt-6 rounded-2xl border border-crema/10 bg-negro/40 px-5">
              {precios.map((p, i) => (
                <div key={p.k} className={`flex items-baseline justify-between gap-4 py-4 ${i ? "border-t border-crema/10" : ""}`}>
                  <dt>
                    <span className="block font-dm text-[16px] text-crema">{p.k}</span>
                    <span className="block font-dm text-[13px] text-crema/55">{p.d}</span>
                  </dt>
                  <dd className="font-cormorant text-[28px] text-crema">{p.v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 font-dm text-[13.5px] leading-relaxed text-crema/60">
              {en
                ? `MXN. Plus a $${CARGO_SERVICIO_POR_BOLETO} service fee per paid ticket. Up to ${MAX_BOLETOS} tickets per purchase.`
                : `Pesos mexicanos. Más $${CARGO_SERVICIO_POR_BOLETO} de cargo por servicio por boleto pagado. Hasta ${MAX_BOLETOS} boletos por compra.`}
            </p>
          </div>
          <div>
            <h2 className="font-cormorant font-light leading-[1.1]" style={{ fontSize: "clamp(32px,3.8vw,46px)" }}>{en ? "Before you go" : "Antes de ir"}</h2>
            <ul className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {saber.map(({ Icon, t, d }) => (
                <li key={t} className="flex gap-3.5">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-dorado" aria-hidden="true" />
                  <div>
                    <p className="font-dm text-[16px] font-medium text-crema">{t}</p>
                    <p className="mt-1 font-dm text-[14px] leading-relaxed text-crema/65">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-8 font-dm text-[14px] text-crema/70">
              <Link href={lp("/destinos/las-pozas-jardin-surrealista")} className="text-dorado underline decoration-dorado/40 underline-offset-4 hover:text-lima">
                {en ? "Full guide to visiting Las Pozas" : "Guía completa para visitar Las Pozas"}
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* ── El jardín: qué es y cómo es la visita (7 dic 2026) ───────────── */}
      <section className="border-t border-crema/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16 lg:py-20">
          <div>
            <h2 className="font-cormorant font-light leading-[1.1]" style={{ fontSize: "clamp(32px,3.8vw,46px)" }}>
              {en ? "What you will see at Las Pozas" : "Qué vas a ver en Las Pozas"}
            </h2>
            <p className="mt-5 max-w-[56ch] font-dm text-[16px] leading-relaxed text-crema/70">
              {en
                ? "Las Pozas is the surrealist garden that the English poet Edward James built in the jungle of Xilitla: concrete sculptures among waterfalls and tropical forest, on what was once an orchid plantation."
                : "Las Pozas es el jardín surrealista que el poeta inglés Edward James levantó en la selva de Xilitla: esculturas de concreto entre cascadas y bosque tropical, en lo que antes fue una plantación de orquídeas."}
            </p>
            <ul className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {jardin.map(({ Icon, t, d }) => (
                <li key={t} className="flex gap-3.5">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-dorado" aria-hidden="true" />
                  <div>
                    <p className="font-dm text-[16px] font-medium text-crema">{t}</p>
                    <p className="mt-1 font-dm text-[14px] leading-relaxed text-crema/65">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative aspect-[4/5] max-h-[520px] overflow-hidden rounded-2xl border border-crema/10">
            <Image src={FOTO_JARDIN} alt={en ? "Concrete arches of the Edward James garden among the jungle of Xilitla" : "Arcos de concreto del jardín de Edward James entre la selva de Xilitla"} fill sizes="(min-width:1024px) 460px, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      {/* ── Preguntas frecuentes (mismo texto que el JSON-LD) ─────────────── */}
      <section id="preguntas" className="scroll-mt-20 border-t border-crema/10 bg-verde-profundo/25">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:py-20">
          <h2 className="font-cormorant font-light leading-[1.1]" style={{ fontSize: "clamp(32px,3.8vw,46px)" }}>
            {en ? "Las Pozas tickets: frequent questions" : "Boletos de Las Pozas: preguntas frecuentes"}
          </h2>
          <div className="mt-8 divide-y divide-crema/10 border-y border-crema/10">
            {faqs.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 font-dm text-[16px] font-medium text-crema transition-colors hover:text-dorado [&::-webkit-details-marker]:hidden">
                  <h3 className="font-dm text-[16px] font-medium">{f.q}</h3>
                  <ChevronDown className="h-5 w-5 shrink-0 text-dorado transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pb-5 pr-8 font-dm text-[15px] leading-relaxed text-crema/70">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="#comprar" className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-dorado px-7 font-dm text-[16px] font-medium text-negro transition-[background-color,transform] duration-200 ease-out hover:bg-lima active:scale-[0.98]">
              <Ticket className="h-4 w-4" aria-hidden="true" />
              {en ? "Choose your date" : "Elegir fecha"}
            </a>
            <a href={waLink(en ? "Hi! I have a question about Las Pozas tickets" : "Hola, tengo una duda sobre los boletos de Las Pozas")} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 font-dm text-[15px] text-crema/75 underline decoration-crema/30 underline-offset-4 hover:text-crema">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {en ? "Ask us on WhatsApp" : "Pregúntanos por WhatsApp"}
            </a>
          </div>
        </div>
      </section>

      {/* ── Sigue planeando: guías del blog, la ficha y el tour con entrada ── */}
      <section className="border-t border-crema/10">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <h2 className="font-cormorant font-light leading-[1.1]" style={{ fontSize: "clamp(32px,3.8vw,46px)" }}>
            {en ? "Keep planning your visit" : "Sigue planeando tu visita"}
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sigue.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="group flex h-full flex-col justify-between gap-6 rounded-2xl border border-crema/10 bg-verde-profundo/25 p-5 transition-colors hover:border-dorado/50">
                  <span>
                    <span className="block font-dm text-[16px] font-medium leading-snug text-crema">{s.t}</span>
                    <span className="mt-2 block font-dm text-[14px] leading-relaxed text-crema/60">{s.d}</span>
                  </span>
                  <ArrowUpRight className="h-5 w-5 text-dorado transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
