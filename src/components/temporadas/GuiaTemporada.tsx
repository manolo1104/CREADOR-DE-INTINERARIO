/* GuiaTemporada — la página de una temporada alta (Server Component) */
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Droplets, MessageCircle } from "lucide-react";

import { localePath, SITE, type Locale } from "@/lib/i18n/config";
import { fmtMoney } from "@/lib/i18n/format";
import { buildBreadcrumbNode, ORG_REF } from "@/lib/jsonld";
import { waLink } from "@/lib/whatsapp";
import { etiquetaUnidad } from "@/lib/tours";
import { CATALOGO_ACTUALIZADO } from "@/lib/catalogoFecha";
import { GUIAS_REVISADAS, datosGuiaTemporada, fechaLarga, fechaSinAnio, type GuiaTemporadaId } from "@/lib/guiaTemporada";
import { getGuiaTemporada, RUTAS_GUIA } from "@/lib/i18n/guiaTemporada.en";
import { getCiudadOrigen } from "@/lib/ciudadesOrigen";
import { getCiudadOrigenEn } from "@/lib/ciudadesOrigenEn";
import { IlustracionTemporada } from "@/components/temporadas/IlustracionTemporada";

/**
 * Guías de temporada alta (2 dic 2026): vacaciones de diciembre y Semana
 * Santa, en español y en inglés. UNA plantilla para las cuatro páginas; cada
 * `page.tsx` solo dice qué temporada es (el idioma llega por `x-locale`).
 *
 * Tema OSCURO de punta a punta (regla de Manolo, 13 nov: nada de islas claras
 * dentro de lo oscuro): tarjetas `bg-white/5` con borde sutil, no blancas.
 * Formas del 19 nov: tarjetas rounded-2xl, botones y bloques rounded-xl,
 * chips rounded-full.
 *
 * Todo dato sale de `guiaTemporada.ts`; los textos, de
 * `i18n/guiaTemporada.en.ts`. El FAQ que se ve es el mismo del FAQPage.
 */

const actualizado = () => (GUIAS_REVISADAS > CATALOGO_ACTUALIZADO ? GUIAS_REVISADAS : CATALOGO_ACTUALIZADO);

/** El fondo del héroe, con los colores de la tarjeta de esa fecha en el inicio. */
const FONDO: Record<GuiaTemporadaId, string> = {
  "vacaciones-diciembre-2026": "linear-gradient(165deg,#1d3a27 0%,#0e1710 100%)",
  "semana-santa-2027": "linear-gradient(165deg,#0f3b3a 0%,#0e1710 100%)",
};

const H2 = "font-cormorant font-light leading-[1.1] text-crema";
const H2_SIZE = { fontSize: "clamp(28px,3.4vw,42px)" } as const;
const PARRAFO = "font-dm text-[15px] leading-relaxed text-crema/70 sm:text-base";
const CAJA = "rounded-2xl bg-white/5 p-6 ring-1 ring-white/10 sm:p-7";
const SECCION = "border-t border-white/10 py-14 sm:py-20";
const CONTENEDOR = "mx-auto max-w-6xl px-4 sm:px-6";
const ENLACE = "text-lima underline decoration-lima/30 underline-offset-4 transition-colors hover:text-dorado";
const BOTON_DORADO =
  "inline-flex min-h-[48px] items-center justify-center rounded-xl bg-dorado px-6 font-dm text-[15px] font-medium text-negro transition-[background-color,transform] duration-200 ease-out hover:bg-lima active:scale-[0.98]";
const BOTON_LINEA =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-crema/40 px-6 font-dm text-[15px] font-medium text-crema transition-colors hover:bg-crema/10";

const urlDe = (id: GuiaTemporadaId, locale: Locale) => `${SITE}${locale === "en" ? RUTAS_GUIA[id].en : RUTAS_GUIA[id].es}`;

export function metadataGuiaTemporada(id: GuiaTemporadaId, locale: Locale): Metadata {
  const en = locale === "en";
  const d = datosGuiaTemporada(id, locale);
  const t = getGuiaTemporada(id, locale);
  const url = urlDe(id, locale);
  const description = t.metaDescription(d);
  const foto = d.tours[0]?.tour.imagenTarjeta || d.tours[0]?.tour.imagen_hero;
  return {
    title: t.metaTitle,
    description,
    alternates: {
      canonical: url,
      languages: { "es-MX": urlDe(id, "es"), en: urlDe(id, "en"), "x-default": urlDe(id, "es") },
    },
    openGraph: {
      title: t.h1,
      description,
      url,
      siteName: en ? "Huasteca Potosina Tours" : "Tours Huasteca Potosina",
      locale: en ? "en_US" : "es_MX",
      type: "website",
      images: foto ? [{ url: `${SITE}${foto}`, alt: d.tours[0].tour.nombreCorto }] : undefined,
    },
    twitter: { card: "summary_large_image", title: t.metaTitle, description },
  };
}

export function GuiaTemporada({ id, locale }: { id: GuiaTemporadaId; locale: Locale }) {
  const en = locale === "en";
  const lp = (p: string) => localePath(p, locale);
  const d = datosGuiaTemporada(id, locale);
  const t = getGuiaTemporada(id, locale);
  const url = urlDe(id, locale);
  const faqs = t.faq(d);
  const consejos = t.consejos(d);
  const fechaAct = fechaLarga(actualizado(), locale);
  const fotoTour = (x: (typeof d.tours)[number]["tour"]) => x.imagenTarjeta || x.imagen_hero;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: t.h1,
        description: t.metaDescription(d),
        inLanguage: en ? "en" : "es-MX",
        dateModified: actualizado(),
        publisher: ORG_REF,
        about: { "@type": "TouristDestination", name: "Huasteca Potosina", address: { "@type": "PostalAddress", addressRegion: "San Luis Potosí", addressCountry: "MX" } },
        temporalCoverage: `${d.temporada.desde}/${d.temporada.hasta}`,
        abstract: t.respuesta(d),
      },
      {
        "@type": "ItemList",
        "@id": `${url}#tours`,
        name: t.toursTitulo,
        numberOfItems: d.tours.length,
        itemListElement: d.tours.map((x, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "TouristTrip",
            name: x.tour.nombreCorto,
            description: x.tour.tagline,
            url: `${SITE}${lp(`/tours/${x.tour.slug}`)}`,
            ...(fotoTour(x.tour) ? { image: `${SITE}${fotoTour(x.tour)}` } : {}),
            provider: ORG_REF,
            offers: {
              "@type": "Offer",
              price: x.precio,
              priceCurrency: "MXN",
              availability: "https://schema.org/InStock",
              url: `${SITE}${lp(`/reservar-tour/${x.tour.slug}`)}`,
              validFrom: d.temporada.desde,
              validThrough: d.temporada.hasta,
            },
          },
        })),
      },
      {
        "@type": "FAQPage",
        inLanguage: en ? "en" : "es-MX",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      buildBreadcrumbNode([{ name: t.breadcrumb, path: en ? RUTAS_GUIA[id].enSinPrefijo : RUTAS_GUIA[id].es }], locale),
    ],
  };

  return (
    <main id="main-content" className="min-h-screen bg-negro text-crema">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* ── HÉROE: la pregunta como H1 y la respuesta en la primera pantalla ── */}
      <section
        className="px-4 pb-12 pt-[calc(var(--navbar-alto,64px)+20px)] sm:px-6 sm:pb-16 sm:pt-[calc(var(--navbar-alto,64px)+36px)]"
        style={{ background: FONDO[id] }}
      >
        <div className="mx-auto max-w-6xl">
          <nav aria-label={en ? "Breadcrumb" : "Ruta"} className="mb-6 font-dm text-[13px] text-crema/50">
            <Link href={lp("/")} prefetch={false} className="transition-colors hover:text-lima">{en ? "Home" : "Inicio"}</Link>
            <span className="mx-2">/</span>
            <span className="text-crema/70">{t.breadcrumb}</span>
          </nav>
          <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
            <div className="min-w-0">
              <p className="mb-3 font-dm text-[13px] font-medium text-dorado">{t.eyebrow(d)}</p>
              <h1 className="font-cormorant font-light leading-[1.05] text-crema" style={{ fontSize: "clamp(38px,5.2vw,64px)" }}>
                {t.h1}
              </h1>
              <div className="mt-6 rounded-2xl border border-dorado/40 bg-dorado/10 p-5 sm:p-6">
                <p className="mb-1.5 font-dm text-[15px] font-medium text-dorado">{t.respuestaEtiqueta}</p>
                <p className="font-dm text-[15px] leading-relaxed text-crema/85 sm:text-base">{t.respuesta(d)}</p>
              </div>
              <p className="mt-3 font-dm text-[13px] text-crema/50">
                <time dateTime={actualizado()}>{t.actualizado(fechaAct)}</time>
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link href={lp("/reservar")} prefetch={false} className={BOTON_DORADO}>{t.ctaReservar}</Link>
                <a href={waLink(t.waMensaje(d))} target="_blank" rel="noopener noreferrer" data-seccion="guia-temporada" className={BOTON_LINEA}>
                  <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {t.ctaWhatsApp}
                </a>
              </div>
            </div>
            <div className="relative aspect-[2/1] overflow-hidden rounded-2xl ring-1 ring-white/10">
              <IlustracionTemporada tema={d.temporada.tema} />
            </div>
          </div>
        </div>
      </section>

      {/* ── FECHAS CLAVE Y AGUA ── */}
      <section className={SECCION}>
        <div className={`${CONTENEDOR} grid gap-6 lg:grid-cols-2`}>
          {d.temporada.diasClave?.length ? (
            <div className={CAJA}>
              <h2 className="mb-4 flex items-center gap-2 font-cormorant text-[28px] font-light text-crema">
                <CalendarDays className="h-5 w-5 text-dorado" strokeWidth={1.75} aria-hidden="true" />
                {t.diasClaveTitulo}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {d.temporada.diasClave.map((x) => (
                  <li key={x.fecha} className="rounded-full bg-white/10 px-3 py-1.5 font-dm text-[13px] text-crema/85">
                    <strong className="font-medium text-crema">{en ? x.en : x.es}</strong>
                    {" · "}
                    <time dateTime={x.fecha}>{fechaSinAnio(x.fecha, locale)}</time>
                  </li>
                ))}
              </ul>
              {t.escolaresTexto(d) && <p className="mt-4 font-dm text-sm text-crema/60">{t.escolaresTexto(d)}</p>}
            </div>
          ) : null}
          <div className={CAJA}>
            <h2 className="mb-4 flex items-center gap-2 font-cormorant text-[28px] font-light text-crema">
              <Droplets className="h-5 w-5 text-agua" strokeWidth={1.75} aria-hidden="true" />
              {t.aguaTitulo}
            </h2>
            <p className={PARRAFO}>{t.agua(d)}</p>
          </div>
        </div>
      </section>

      {/* ── QUÉ HACER: los recorridos, con su precio en la temporada ── */}
      <section className={SECCION}>
        <div className={CONTENEDOR}>
          <h2 className={`mb-3 ${H2}`} style={H2_SIZE}>{t.toursTitulo}</h2>
          <p className={`mb-8 max-w-[65ch] ${PARRAFO}`}>{t.toursIntro}</p>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {d.tours.map((x) => {
              const foto = fotoTour(x.tour);
              return (
                <li key={x.tour.slug} className="flex flex-col overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10">
                  {foto && (
                    <div className="relative aspect-[16/10] bg-white/5">
                      <Image src={foto} alt={x.tour.nombreCorto} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px" className="object-cover" />
                      {x.destacado && (
                        <span className="absolute left-3 top-3 rounded-full bg-negro/80 px-2.5 py-1 font-dm text-[11px] font-medium text-lima">
                          {t.destacadoEtiqueta}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-cormorant text-[26px] font-light leading-tight text-crema">{x.tour.nombreCorto}</h3>
                    <p className="mt-2 font-dm text-sm leading-relaxed text-crema/65">{x.tour.tagline}</p>
                    <div className="mt-auto pt-5">
                      <p className="whitespace-nowrap font-dm text-[15px] text-crema">
                        <strong className="font-semibold">{fmtMoney(x.precio, locale)}</strong>{" "}
                        <span className="text-crema/60">{etiquetaUnidad(x.tour, en)}</span>
                      </p>
                      <Link href={lp(`/tours/${x.tour.slug}`)} prefetch={false} className={`mt-3 w-full ${BOTON_DORADO}`}>
                        {t.verTour}
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── ITINERARIO DE 3 DÍAS ── */}
      {d.itinerario && (
        <section className={SECCION}>
          <div className={CONTENEDOR}>
            <h2 className={`mb-3 ${H2}`} style={H2_SIZE}>{t.itinerarioTitulo}</h2>
            <p className={`mb-8 max-w-[65ch] ${PARRAFO}`}>{t.itinerarioIntro(d)}</p>
            <ol className="grid gap-4 md:grid-cols-3">
              {d.itinerario.dias.map((x) => (
                <li key={x.dia} className={CAJA}>
                  <p className="font-dm text-[13px] font-medium text-dorado">{t.dia(x.dia)}</p>
                  <h3 className="mt-1 font-cormorant text-[26px] font-light leading-tight text-crema">
                    <Link href={lp(`/tours/${x.tour.slug}`)} prefetch={false} className="hover:text-lima">{x.tour.nombreCorto}</Link>
                  </h3>
                  <p className="mt-2 font-dm text-sm leading-relaxed text-crema/65">{x.tour.tagline}</p>
                  <p className="mt-3 whitespace-nowrap font-dm text-sm text-crema/80">
                    {fmtMoney(x.precio, locale)} {etiquetaUnidad(x.tour, en)}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-5 font-dm text-sm text-crema/70">{t.itinerarioTotal(d)}</p>
            <Link href={lp(`/paquetes/${d.itinerario.paquete.slug}`)} prefetch={false} className={`mt-2 inline-block font-dm text-sm ${ENLACE}`}>
              {t.verPaquete(d.itinerario.paquete.nombre)} →
            </Link>
          </div>
        </section>
      )}

      {/* ── PAQUETES CON HOTEL ── */}
      {d.paquetes.length > 0 && (
        <section className={SECCION}>
          <div className={CONTENEDOR}>
            <h2 className={`mb-3 ${H2}`} style={H2_SIZE}>{t.paquetesTitulo}</h2>
            <p className={`mb-8 max-w-[65ch] ${PARRAFO}`}>{t.paquetesIntro}</p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {d.paquetes.map(({ paquete: p, precio }) => (
                <li key={p.slug} className={`${CAJA} flex flex-col`}>
                  <h3 className="font-cormorant text-[24px] font-light leading-tight text-crema">{p.nombre}</h3>
                  <p className="mt-1 font-dm text-[13px] text-dorado">{p.duracion}</p>
                  <p className="mt-2 font-dm text-sm leading-relaxed text-crema/65">{p.subtitulo}</p>
                  <div className="mt-auto pt-4">
                    <p className="whitespace-nowrap font-dm text-[15px] text-crema">
                      <strong className="font-semibold">{fmtMoney(precio, locale)}</strong>{" "}
                      <span className="text-crema/60">{p.precioLabel}</span>
                    </p>
                    <Link href={lp(`/paquetes/${p.slug}`)} prefetch={false} className={`mt-3 w-full ${BOTON_LINEA}`}>
                      {t.verTour}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── CONSEJOS ── */}
      <section className={SECCION}>
        <div className={CONTENEDOR}>
          <h2 className={`mb-8 ${H2}`} style={H2_SIZE}>{t.consejosTitulo}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {consejos.map((c) => (
              <div key={c.titulo} className={CAJA}>
                <h3 className="font-dm text-[16px] font-semibold text-crema">{c.titulo}</h3>
                <p className={`mt-2 ${PARRAFO}`}>{c.texto}</p>
                {c.enlace && (
                  <Link href={c.enlace.href} prefetch={false} className={`mt-3 inline-block font-dm text-sm ${ENLACE}`}>
                    {c.enlace.texto} →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CÓMO LLEGAR ── */}
      {d.llegar.length > 0 && (
        <section className={SECCION}>
          <div className={CONTENEDOR}>
            <h2 className={`mb-3 ${H2}`} style={H2_SIZE}>{t.llegarTitulo}</h2>
            <p className={`mb-6 ${PARRAFO}`}>{t.llegarIntro(d)}</p>
            <div className="overflow-x-auto rounded-2xl bg-white/5 px-4 py-2 ring-1 ring-white/10 sm:px-7">
              <table className="w-full min-w-[560px] border-collapse font-dm text-sm">
                <thead>
                  <tr className="border-b border-white/15">
                    {t.llegarCabeceras.map((c) => (
                      <th key={c} scope="col" className="py-3 pr-4 text-left align-bottom font-medium text-crema last:pr-0">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.llegar.map((x) => (
                    <tr key={x.slug} className="border-b border-white/10 last:border-0">
                      <th scope="row" className="py-3 pr-4 text-left font-normal text-crema">
                        {(en ? getCiudadOrigenEn(x.slug) : getCiudadOrigen(x.slug)) ? (
                          <Link href={en ? `/en/from/${x.slug}` : `/desde/${x.slug}`} prefetch={false} className={ENLACE}>
                            {en ? x.ciudadEn : x.ciudad}
                          </Link>
                        ) : (
                          en ? x.ciudadEn : x.ciudad
                        )}
                      </th>
                      <td className="whitespace-nowrap py-3 pr-4 text-crema/70">{en ? x.autoXilitlaEn : x.autoXilitla}</td>
                      <td className="whitespace-nowrap py-3 pr-4 text-crema/70">{en ? x.autoVallesEn : x.autoValles}</td>
                      <td className="whitespace-nowrap py-3 text-crema/70">{(en ? x.busVallesEn : x.busValles) ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ── FAQ: lo mismo que va al FAQPage, a la vista ── */}
      <section className={SECCION}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className={`mb-6 ${H2}`} style={H2_SIZE}>{t.faqTitulo}</h2>
          <div className="space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-white/5 ring-1 ring-white/10">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-dm text-[15px] text-crema">
                  {f.q}
                  <span className="text-lg leading-none text-lima transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className={`px-5 pb-5 ${PARRAFO}`}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CIERRE ── */}
      <section className="px-4 pb-20 pt-6 sm:px-6">
        <div className="mx-auto max-w-4xl rounded-2xl bg-verde-profundo px-6 py-10 ring-1 ring-white/10 sm:px-10 sm:py-14">
          <h2 className={H2} style={H2_SIZE}>{t.ctaTitulo}</h2>
          <p className="mt-3 max-w-[55ch] font-dm text-[15px] leading-relaxed text-crema/70">{t.ctaTexto}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href={lp("/reservar")} prefetch={false} className={BOTON_DORADO}>{t.ctaReservar}</Link>
            <a href={waLink(t.waMensaje(d))} target="_blank" rel="noopener noreferrer" data-seccion="guia-temporada" className={BOTON_LINEA}>
              <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {t.ctaWhatsApp}
            </a>
          </div>
          <p className="mt-8 font-dm text-[13px] text-crema/60">{en ? "Keep reading" : "Sigue leyendo"}</p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link href={t.otraTemporada.href} prefetch={false} className="font-dm text-sm text-crema underline decoration-crema/30 underline-offset-4 hover:text-dorado">
                {t.otraTemporada.texto}
              </Link>
            </li>
            <li>
              <Link href={en ? "/en/huasteca-potosina-waterfalls" : "/cascadas-de-la-huasteca-potosina"} prefetch={false} className="font-dm text-sm text-crema underline decoration-crema/30 underline-offset-4 hover:text-dorado">
                {en ? "Huasteca Potosina waterfalls, compared" : "Cascadas de la Huasteca Potosina, comparadas"}
              </Link>
            </li>
            <li>
              <Link href={en ? "/en/where-to-stay-in-huasteca-potosina" : "/donde-hospedarse-en-la-huasteca-potosina"} prefetch={false} className="font-dm text-sm text-crema underline decoration-crema/30 underline-offset-4 hover:text-dorado">
                {en ? "Where to stay in Huasteca Potosina" : "Dónde hospedarse en la Huasteca Potosina"}
              </Link>
            </li>
            <li>
              <Link href={lp("/precios")} prefetch={false} className="font-dm text-sm text-crema underline decoration-crema/30 underline-offset-4 hover:text-dorado">
                {en ? "All tour and package prices" : "Precios de todos los tours y paquetes"}
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </main>
  );
}
