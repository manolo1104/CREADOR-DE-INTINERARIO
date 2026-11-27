import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";

import { asLocale, localePath, SITE, type Locale } from "@/lib/i18n/config";
import { localizeTour } from "@/lib/i18n/localize";
import { TOURS_DB, etiquetaUnidad } from "@/lib/tours";
import { DESTINOS_DB } from "@/lib/destinos";
import { POZAS_ACCESO } from "@/lib/lasPozasAcceso";
import { buildBreadcrumbNode, ORG_REF } from "@/lib/jsonld";
import { CARGO_SERVICIO_POR_BOLETO, GUIA_EN_TAQUILLA, MAX_BOLETOS, PRECIOS_BOLETO, RUTA_JARDIN, RUTA_JARDIN_EN } from "@/lib/jardin/config";
import CompraBoletosJardin, { type ExtraJardin } from "@/components/jardin/CompraBoletosJardin";

/**
 * /boletos-jardin-edward-james y /en/las-pozas-tickets (27 nov 2026).
 * Venta de boletos del Jardín Escultórico Edward James como DISTRIBUIDOR
 * OFICIAL (convenio con Las Pozas). Nuestra marca vendiendo sus boletos: sin su
 * logo y sin imitar su sitio.
 *
 * Una plantilla, dos idiomas (`x-locale`), slug distinto por idioma y hreflang
 * a mano, como /cascadas-de-la-huasteca-potosina. La compra es una isla
 * cliente (`CompraBoletosJardin`); todo lo demás es servidor.
 */

const URL_ES = `${SITE}${RUTA_JARDIN}`;
const URL_EN = `${SITE}${RUTA_JARDIN_EN}`;
const FOTO = "/imagenes/las-pozas-jardin-surrealista/hero.webp";
const FOTO_OG = "/imagenes/las-pozas-jardin-surrealista/hero.jpg";

/** Los extras que se ofrecen antes de pagar (Manolo: guía, RZR y Tamul). */
const EXTRAS = ["eden-en-el-jardin", "rzr-xilitla", "expedicion-tamul"];

const idioma = (): Locale => asLocale(headers().get("x-locale"));

export function generateMetadata(): Metadata {
  const en = idioma() === "en";
  const title = en
    ? "Las Pozas tickets (Edward James Garden), official distributor | Huasteca Potosina Tours"
    : "Boletos Las Pozas (Jardín Edward James), distribuidor oficial | Tours Huasteca Potosina";
  const description = en
    ? `Buy your Edward James Sculpture Garden tickets online: official price (adult $${PRECIOS_BOLETO.adulto}, child/senior $${PRECIOS_BOLETO.reducido} MXN) + $${CARGO_SERVICIO_POR_BOLETO} service fee. Live availability, pick up at the ticket office.`
    : `Compra tus boletos del Jardín Escultórico Edward James en línea: precio oficial (adulto $${PRECIOS_BOLETO.adulto}, niño/adulto mayor $${PRECIOS_BOLETO.reducido}) + $${CARGO_SERVICIO_POR_BOLETO} de servicio. Cupo real por horario y recoges en taquilla.`;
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
      images: [{ url: `${SITE}${FOTO_OG}`, alt: en ? "Las Pozas, Edward James Sculpture Garden in Xilitla" : "Las Pozas, Jardín Escultórico Edward James en Xilitla" }],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function BoletosJardinPage() {
  const locale = idioma();
  const en = locale === "en";
  const lp = (p: string) => localePath(p, locale);
  const url = en ? URL_EN : URL_ES;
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
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TouristAttraction",
        "@id": `${url}#jardin`,
        name: en ? "Las Pozas – Edward James Sculpture Garden" : "Las Pozas – Jardín Escultórico Edward James",
        url,
        image: `${SITE}${FOTO_OG}`,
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
          { tipo: en ? "Child (6–12) or senior (65+) ticket" : "Boleto niño (6–12) o adulto mayor (65+)", precio: precioCliente(PRECIOS_BOLETO.reducido) },
        ].map((o) => ({
          "@type": "Offer",
          name: o.tipo,
          price: o.precio,
          priceCurrency: "MXN",
          description: en ? `Official price + MXN $${CARGO_SERVICIO_POR_BOLETO} service fee` : `Precio oficial + $${CARGO_SERVICIO_POR_BOLETO} de cargo por servicio`,
          availability: "https://schema.org/InStock",
          url,
          seller: ORG_REF,
        })),
      },
      buildBreadcrumbNode([{ name: en ? "Las Pozas tickets" : "Boletos Las Pozas", path: en ? "/las-pozas-tickets" : RUTA_JARDIN }], locale),
    ],
  };

  const pasos = en
    ? [
      ["Pay here", "Pick date, time slot and tickets. Live availability from the garden's system."],
      ["We book them", "We buy your tickets with the garden and email you the voucher."],
      ["Pick them up", "Show the voucher and an ID at the pre-booking ticket office and enjoy."],
    ]
    : [
      ["Pagas aquí", "Eliges fecha, horario y boletos. El cupo sale del sistema oficial del jardín."],
      ["Los compramos", "Compramos tus boletos con el jardín y te mandamos el comprobante por correo."],
      ["Los recoges", "Presentas el comprobante y una identificación en la taquilla de pre-reservas."],
    ];

  return (
    <main className="bg-negro text-crema">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <Image src={FOTO} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-negro/40 via-negro/70 to-negro" />
        <div className="mx-auto max-w-4xl px-4 pb-10 pt-28 sm:px-6 sm:pt-36">
          <p className="inline-flex rounded-full border border-dorado/50 px-3 py-1 font-dm text-[12px] font-medium tracking-wide text-dorado">
            {en ? "Official distributor of the Edward James Sculpture Garden" : "Distribuidor oficial del Jardín Escultórico Edward James"}
          </p>
          <h1 className="mt-4 font-cormorant font-light leading-[1.05]" style={{ fontSize: "clamp(38px,5.6vw,66px)" }}>
            {en ? "Las Pozas tickets, Xilitla" : "Boletos para Las Pozas, Xilitla"}
          </h1>
          <p className="mt-4 max-w-2xl font-dm text-[16px] leading-relaxed text-crema/75">
            {en
              ? `Official price — adult $${PRECIOS_BOLETO.adulto}, child 6–12 or senior 65+ $${PRECIOS_BOLETO.reducido}, under 6 free — plus a $${CARGO_SERVICIO_POR_BOLETO} MXN service fee per paid ticket. Up to ${MAX_BOLETOS} tickets per purchase.`
              : `Precio oficial —adulto $${PRECIOS_BOLETO.adulto}, niño de 6 a 12 o adulto mayor $${PRECIOS_BOLETO.reducido}, menores de 6 gratis— más $${CARGO_SERVICIO_POR_BOLETO} de cargo por servicio por boleto pagado. Hasta ${MAX_BOLETOS} boletos por compra.`}
          </p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-dm text-[13.5px] text-crema/70">
            <li>✓ {en ? "Live availability by time slot" : "Cupo real por horario"}</li>
            <li>✓ {en ? "Pick up at the ticket office" : "Recoges en taquilla"}</li>
            <li>✓ {en ? `Mandatory guide paid there ($${GUIA_EN_TAQUILLA}/person)` : `Guía obligatoria se paga allá ($${GUIA_EN_TAQUILLA} por persona)`}</li>
            <li>✓ {en ? "No invoices (facturas) issued" : "No emitimos facturas"}</li>
          </ul>
        </div>
      </section>

      {/* Compra */}
      <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6" id="comprar">
        <CompraBoletosJardin locale={locale} extras={extras} />
      </section>

      {/* Cómo funciona */}
      <section className="border-t border-crema/10 bg-verde-profundo/40">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <h2 className="font-cormorant font-light leading-tight" style={{ fontSize: "clamp(28px,3.4vw,42px)" }}>
            {en ? "How it works" : "Cómo funciona"}
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {pasos.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-crema/10 p-5">
                <span className="font-cormorant text-[34px] leading-none text-dorado">{i + 1}</span>
                <p className="mt-2 font-dm text-[15px] font-medium">{t}</p>
                <p className="mt-1 font-dm text-[13.5px] leading-relaxed text-crema/65">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 space-y-3 font-dm text-[14px] leading-relaxed text-crema/70">
            <p>
              {en
                ? `The garden opens ${POZAS_ACCESO.abre}–${POZAS_ACCESO.cierra} (last entry ${POZAS_ACCESO.ultimoAcceso}) and is closed on Tuesdays. Arrive ${POZAS_ACCESO.llegarAntesMin} minutes before your slot. English-speaking guides are available at some time slots (marked in the calendar).`
                : `El jardín abre de ${POZAS_ACCESO.abre} a ${POZAS_ACCESO.cierra} (último acceso ${POZAS_ACCESO.ultimoAcceso}) y cierra los martes. Llega ${POZAS_ACCESO.llegarAntesMin} minutos antes de tu horario. Algunos horarios tienen guía en inglés (vienen marcados).`}
            </p>
            <p>
              {en
                ? "We are an official distributor under agreement with the garden. You can also book directly with the garden; buying here, we handle the booking and send you the voucher."
                : "Somos distribuidor oficial por convenio con el jardín. También puedes apartar directo con el jardín; comprando aquí, nosotros hacemos el trámite y te mandamos el comprobante."}
            </p>
            <p>
              <Link href={lp("/destinos/las-pozas-jardin-surrealista")} className="text-dorado underline underline-offset-4 hover:text-lima">
                {en ? "Visitor guide to Las Pozas" : "Guía para visitar Las Pozas"}
              </Link>
              {" · "}
              <Link href={lp("/tours-en-xilitla")} className="text-dorado underline underline-offset-4 hover:text-lima">
                {en ? "Tours in Xilitla" : "Tours en Xilitla"}
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
