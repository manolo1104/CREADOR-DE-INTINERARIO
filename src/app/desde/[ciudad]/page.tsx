import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AUTOBUS_CDMX, CIUDADES_ORIGEN, getCiudadOrigen } from "@/lib/ciudadesOrigen";
import { TarjetaViajeCdmx } from "@/components/viajeCdmx/TarjetaViajeCdmx";
import { TOURS_DB, TOURS_DESTACADOS, tourCollage } from "@/lib/tours";
import { PAQUETES_DB, collagePaquete, precioVisible } from "@/lib/paquetes";
import { getTraslado } from "@/lib/traslados";
import { TrasladoTabla } from "@/components/TrasladoTabla";
import { waLink } from "@/lib/whatsapp";
import { SITE } from "@/lib/i18n/config";
import { FotoDeTarjeta, HeroConFoto, TiraDestinos, fotoDestino } from "@/components/cola/Fotos";

/** Los cuatro lugares que más se venden, para «Lo que vas a ver». */
const LUGARES_PORTADA = ["cascada-de-tamul", "las-pozas-jardin-surrealista", "puente-de-dios-tamasopo", "sotano-de-las-golondrinas"];

// Los precios de la promo de temporada baja se apagan solos al terminar (ver
// `TOURS_DB` en lib/tours.ts); esta página estática se regenera cada hora para
// que lo que anuncia no se quede congelado desde el último despliegue.
export const revalidate = 3600;

export function generateStaticParams() {
  return CIUDADES_ORIGEN.map((c) => ({ ciudad: c.slug }));
}

export function generateMetadata({ params }: { params: { ciudad: string } }): Metadata {
  const c = getCiudadOrigen(params.ciudad);
  if (!c) return { title: "Ciudad no encontrada" };

  const url = `${SITE}/desde/${c.slug}`;
  const desde = Math.min(...TOURS_DB.map((t) => t.precio));
  // CDMX tiene salida grupal propia (16 oct 2026; en puentes desde el 8 dic): el título lo dice,
  // porque «huasteca potosina desde cdmx» mezcla al que busca autobús con el
  // que busca quién lo lleve.
  // `metaTitle`/`metaDescription` solo los traen las ciudades nuevas (San Luis
  // Potosí, 10 nov 2026), cuyo nombre no cabe en el armado de abajo: CDMX y
  // Monterrey (congelada) siguen saliendo exactamente igual.
  const title = c.metaTitle ?? (c.slug === "cdmx"
    ? "Huasteca Potosina desde CDMX — Cómo Llegar y Viaje Todo Incluido"
    : `Huasteca Potosina desde ${c.nombre} — Cómo Llegar y Qué Reservar 2026`);
  const description = c.metaDescription ?? (c.slug === "cdmx"
    ? `Cómo llegar desde CDMX en autobús ($${AUTOBUS_CDMX.min}–$${AUTOBUS_CDMX.max}), en auto o en avión, cuántos días necesitas y nuestro viaje grupal en puentes desde el Ángel, todo incluido.`
    : `Cómo llegar desde ${c.nombre}, cuántos días necesitas y qué paquete te queda. Tours desde $${desde.toLocaleString("es-MX")}, apartas con el 30 %.`);

  return {
    title,
    description,
    keywords: [
      `huasteca potosina desde ${c.nombre.toLowerCase()}`,
      `tours huasteca potosina desde ${c.nombre.toLowerCase()}`,
      `como llegar a la huasteca potosina desde ${c.nombre.toLowerCase()}`,
      `viaje a la huasteca desde ${c.nombre.toLowerCase()}`,
    ],
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: "Tours Huasteca Potosina",
      locale: "es_MX",
      type: "website",
      images: [{ url: `${SITE}/imagenes/cascada-de-tamul/hero.jpg`, width: 1600, height: 960, alt: "Cascada de Tamul — Huasteca Potosina" }],
    },
  };
}

export default function DesdeCiudadPage({ params }: { params: { ciudad: string } }) {
  const c = getCiudadOrigen(params.ciudad);
  if (!c) notFound();

  const url = `${SITE}/desde/${c.slug}`;
  const portada = fotoDestino("cascada-de-tamul") ?? { src: "/imagenes/cascada-de-tamul/hero.jpg", alt: "Cascada de Tamul" };
  const paquete = PAQUETES_DB.find((p) => p.slug === c.paqueteSugerido) ?? PAQUETES_DB[0];
  const fotoPaquete = paquete.imagen || collagePaquete(paquete)[0];
  const traslado = getTraslado(c.slug);
  const destacados = TOURS_DESTACADOS.map((s) => TOURS_DB.find((t) => t.slug === s))
    .filter((t): t is (typeof TOURS_DB)[number] => Boolean(t))
    .slice(0, 3);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: SITE },
          { "@type": "ListItem", position: 2, name: `Desde ${c.nombre}`, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: c.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <main id="main-content" className="cola-larga min-h-screen bg-negro">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* ── HERO ── */}
      <HeroConFoto src={portada.src} alt={portada.alt} className="px-6 pt-36 pb-14 text-center">
        <h1 className="font-cormorant font-light text-crema mb-5 leading-tight" style={{ fontSize: "clamp(34px,5.5vw,62px)" }}>
          La Huasteca Potosina desde <span className="text-dorado">{c.nombre}</span>
        </h1>
        <p className="text-crema/70 font-dm text-sm leading-relaxed max-w-2xl mx-auto">
          Todo lo que necesitas resolver antes de reservar: cómo llegar {c.nombreLargo === c.nombre ? `desde ${c.nombre}` : `desde ${c.nombreLargo}`},
          dónde te conviene quedarte y qué alcanzas a ver según los días que tengas.
        </p>
      </HeroConFoto>

      {/* El viaje grupal desde el Ángel: para quien busca cómo ir desde la CDMX, la
          respuesta más corta es que lo llevemos. Va antes de las formas de llegar. */}
      {c.slug === "cdmx" && (
        <div className="px-6 pb-14">
          <TarjetaViajeCdmx
            origen="desde-cdmx"
            titulo="La forma más fácil: el viaje de puente desde el Ángel"
            className="max-w-3xl mx-auto"
          />
        </div>
      )}

      {/* ── CÓMO LLEGAR ── */}
      <section className="px-6 pb-14">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-cormorant font-light text-crema text-2xl mb-6">Cómo llegar</h2>
          <div className="space-y-4">
            {c.llegadas.map((l) => (
              <div key={l.modo} className="rounded-2xl border border-white/10 bg-verde-profundo/25 p-5">
                <p className="text-xs font-dm text-lima/60 mb-2">{l.modo}</p>
                <p className="text-crema/70 font-dm text-sm leading-relaxed">{l.detalle}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-crema/40 font-dm text-xs">
            Horarios y tarifas aproximados: cambian por temporada. Confírmalos al comprar tu boleto.
          </p>

          {/* Traslado propio, si lo hay para esta ciudad. Va justo debajo de las
            formas de llegar porque es la respuesta a la duda que acaban de
            leer: el último tramo son casi dos horas de sierra con curvas y
            neblina, y hasta ahora la única salida era manejarlas uno mismo. */}
          {traslado && (
            <div className="rounded-2xl mt-6 border border-dorado/25 bg-verde-profundo/40 p-5">
              <p className="text-xs font-dm text-dorado/70 mb-3">
                O te llevamos nosotros
              </p>
              <TrasladoTabla ruta={traslado} />
            </div>
          )}
        </div>
      </section>

      {/* ── DÓNDE QUEDARTE ── */}
      <section className="px-6 pb-14">
        <div className="rounded-2xl max-w-3xl mx-auto border border-lima/20 bg-verde-profundo/40 p-6">
          <p className="text-xs font-dm text-lima/60 mb-2">
            Viniendo de {c.nombre}, te conviene
          </p>
          <p className="font-cormorant text-crema text-2xl font-light mb-3">{c.baseRecomendada}</p>
          <p className="text-crema/70 font-dm text-sm leading-relaxed mb-4">{c.razonBase}</p>
          <Link
            href="/xilitla-o-ciudad-valles"
            className="inline-flex items-center gap-2 text-lima font-dm text-sm hover:text-crema transition-colors"
          >
            Ver la comparación completa
          </Link>
        </div>
      </section>

      {/* ── LO QUE VAS A VER ── */}
      <section className="px-6 pb-14">
        <TiraDestinos slugs={LUGARES_PORTADA} locale="es" titulo="Lo que vas a ver" className="max-w-3xl mx-auto" />
      </section>

      {/* ── QUÉ RESERVAR ── */}
      <section className="px-6 pb-14">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-cormorant font-light text-crema text-2xl mb-6">Qué reservar</h2>

          <div className="rounded-2xl overflow-hidden border border-white/10 bg-negro/40 mb-6">
            {fotoPaquete && <FotoDeTarjeta src={fotoPaquete} alt={paquete.nombre} aspecto="aspect-[21/9]" sizes="(max-width: 768px) 100vw, 768px" />}
            <div className="p-6">
            <p className="text-xs font-dm text-lima/60 mb-2">El paquete que te queda</p>
            <div className="flex items-baseline justify-between gap-4 mb-3">
              <Link href={`/paquetes/${paquete.slug}`} className="font-cormorant text-crema text-xl font-light hover:text-lima transition-colors">
                {paquete.nombre} · {paquete.dias} días / {paquete.noches} noches
              </Link>
              <span className="font-dm text-lima whitespace-nowrap">
                ${precioVisible(paquete).toLocaleString("es-MX")}
                <span className="text-crema/35 text-xs"> {paquete.precioLabel}</span>
              </span>
            </div>
            <p className="text-crema/55 font-dm text-sm leading-relaxed">
              Incluye hospedaje en nuestro hotel en Xilitla, desayunos, transporte a cada recorrido,
              entradas y guías certificados.{" "}
              {/* Paridad con /en/from/[city]: el importe de arriba es por persona en cuatro de los
                  cinco paquetes, pero el 30 % se aparta sobre el total de dos. Sin esta frase el
                  visitante calcula el anticipo sobre la mitad. El total sale de `paquete.precio`. */}
              {paquete.precioPorPersona
                ? `Ese precio es por persona; la reserva es para dos, así que el viaje suma $${paquete.precio.toLocaleString("es-MX")} MXN.`
                : "Ese precio cubre a dos personas, no a una."}{" "}
              Apartas con el 30 % y cancelas gratis hasta 48 h antes.
            </p>
            </div>
          </div>

          <p className="text-xs font-dm text-lima/60 mb-3">O arma tu viaje por tours</p>
          <ul className="flex flex-col gap-2 mb-6">
            {destacados.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/tours/${t.slug}`}
                  className="group flex items-center justify-between gap-4 border-b border-white/8 py-2.5 hover:border-lima/40 transition-colors"
                >
                  <span className="flex items-center gap-3">
                    {tourCollage(t)[0] && (
                      <span className="relative h-12 w-16 flex-shrink-0 overflow-hidden rounded-lg">
                        <Image src={tourCollage(t)[0].src} alt={tourCollage(t)[0].alt ?? t.nombre} fill sizes="64px" className="object-cover" />
                      </span>
                    )}
                    <span className="font-dm text-sm text-crema/80 group-hover:text-crema transition-colors">{t.nombre}</span>
                  </span>
                  <span className="font-dm text-sm text-lima whitespace-nowrap">
                    ${t.precio.toLocaleString("es-MX")}
                    <span className="text-crema/35 text-xs">{t.precioUnidad === "vehiculo" ? " /vehículo" : t.precioUnidad === "grupo" ? " /grupo" : " /persona"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/tours"
            className="rounded-xl inline-flex items-center gap-2 border border-lima/40 text-lima font-dm text-sm px-6 py-3 hover:bg-lima/10 transition-colors"
          >
            Ver los {TOURS_DB.length} tours
          </Link>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="px-6 pb-24">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-cormorant font-light text-crema text-2xl mb-5">Preguntas de quien viene de {c.nombre}</h2>
          <div className="space-y-3">
            {c.faqs.map((f) => (
              <details key={f.q} className="border border-white/10 bg-negro/30 group">
                <summary className="px-5 py-4 cursor-pointer text-crema/80 font-dm text-sm hover:text-crema transition-colors list-none flex items-center justify-between gap-3">
                  {f.q}
                  <span className="text-verde-vivo flex-shrink-0 text-lg leading-none group-open:rotate-45 transition-transform motion-reduce:transition-none">+</span>
                </summary>
                <div className="px-5 pb-5 border-t border-white/8 pt-4">
                  <p className="text-crema/55 font-dm text-sm leading-relaxed">{f.a}</p>
                </div>
              </details>
            ))}
          </div>
          <div className="mt-8 text-center">
            <a
              href={waLink(`Hola, vengo desde ${c.nombre} y quiero información para el viaje a la Huasteca.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl inline-flex items-center gap-2 bg-whatsapp text-negro font-dm font-bold text-sm px-8 py-4 hover:brightness-110 transition-[filter] motion-reduce:transition-none"
            >
              Planéalo con nosotros por WhatsApp
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
