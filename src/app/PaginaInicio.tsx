import type { Locale } from "@/lib/i18n/config";
import "@/components/inicio/inicio.css";
import Link from "next/link";
import Image from "next/image";
import { Metadata } from "next";
import { BadgeCheck, CalendarCheck, CalendarDays, CreditCard, MessageCircle, Star } from "lucide-react";
import { DESTINOS_DB } from "@/lib/destinos";
import { TOURS_DB, partesRecogida, GRUPO_MAX, TOUR_CATEGORIAS, rankTour, tourDurTexto, textoSalida, etiquetaUnidad } from "@/lib/tours";
import { incluyeDesayuno } from "@/lib/catalogoResumen";
import { PAQUETES_DB, precioVisible } from "@/lib/paquetes";
import { getLocalizedPaquetes } from "@/lib/i18n/paquetes.en";
import { GOOGLE_RATING, GOOGLE_RESENAS, GOOGLE_PERFIL_URL } from "@/lib/resenas";
import { RESENAS_REALES } from "@/lib/resenasReales";
import { EQUIPO_INICIO } from "@/lib/guias";
import { ETIQUETAS, etiquetasDeTour } from "@/lib/etiquetasTour";
import { ESTILOS_INICIO, TOURS_SIN_ESTILO } from "@/lib/estilosInicio";
import { waLink, WA_MESSAGES } from "@/lib/whatsapp";
import { fechaInicioTexto } from "@/lib/temporada";
import { proximasTemporadas, fechasDeTemporada } from "@/lib/temporadasProximas";
import { localePath, buildAlternates, SITE } from "@/lib/i18n/config";
import { buildOrganizationJsonLd, buildTourOffer, ORG_REF } from "@/lib/jsonld";
import { localizeTour, localizeDestino } from "@/lib/i18n/localize";
import { urlBlog } from "@/lib/blogDestinoMap";
import { articulosMasLeidos } from "@/lib/blogMasLeidos";
import { getCiudadOrigen } from "@/lib/ciudadesOrigen";
import { getTraslado, etiquetaTramo } from "@/lib/traslados";
import { enAuto, enAutobus } from "@/lib/tiemposDeViaje";
import { HOTEL_PROPIO, horarioRestaurante } from "@/lib/hotelPropio";
import { ANTICIPO_PCT, DESAYUNOS, DIAS, NOCHES, PUNTO_SALIDA, VIAJE_NOMBRE, VIAJE_RUTA } from "@/lib/viajeCdmx/config";
import { rangoLargo, rangoLargoEn } from "@/lib/viajeCdmx/precio";
import { AvatarResena } from "@/components/AvatarResena";
import { BloqueXantolo } from "@/components/BloqueXantolo";
import { FaqInicio } from "@/components/FaqInicio";
import { HeroVideo } from "@/components/HeroVideo";
import { TrackedLink } from "@/components/TrackedLink";
import { proximaSalida } from "@/components/viajeCdmx/BannerViaje";
import { BuscadorInicio, type IdeaBuscable, type TourBuscable } from "@/components/inicio/BuscadorInicio";
import { Experiencias, type GrupoExperiencias } from "@/components/inicio/Experiencias";
import { PrecioTraslado } from "@/components/inicio/PrecioTraslado";

/** Los destinos que enlaza el inicio: los mismos ocho de antes (los del mapa). */
const DESTINOS_INICIO = [
  "cascada-de-tamul", "puente-de-dios-tamasopo", "cascadas-de-micos", "sotano-de-las-huahuas",
  "cascada-el-meco", "cascadas-minas-viejas", "las-pozas-jardin-surrealista", "laguna-media-luna",
];

/** Lo que va después del guion en el nombre completo: los lugares del recorrido. */
const detalleDe = (nombre: string) => nombre.split(" — ").slice(1).join(", ");

const SITE_URL = SITE;

export function metadataPagina(locale: Locale): Metadata {
  // 🔴 El inicio compite por la REGIÓN («huasteca potosina», ~29 mil
  // impresiones al mes) y /tours por la consulta comercial («tours huasteca
  // potosina»). Si los dos títulos vuelven a empezar igual, Google alterna
  // entre ellos y ninguno sube: el de aquí arranca con la región, no con «Tours».
  const title = locale === "en"
    // 27 nov 2026 (Manolo): las salidas son de Ciudad Valles Y de Xilitla, y
    // tiene que quedar claro en todo el sitio, empezando por aquí.
    ? "Huasteca Potosina Tours from Ciudad Valles & Xilitla"
    : "Huasteca Potosina: Tours desde Ciudad Valles y Xilitla";
  const nTours = TOURS_DB.length;
  const desde = `$${Math.min(...TOURS_DB.map((t) => t.precio)).toLocaleString("es-MX")}`;
  const description = locale === "en"
    ? `${nTours} guided tours departing from Ciudad Valles and Xilitla, from ${desde} MXN: Tamul, Las Pozas, waterfalls and sinkholes. NOM-09 certified guides.`
    : `Tours con salida desde Ciudad Valles y Xilitla: Tamul, Las Pozas, cascadas y sótanos. ${nTours} recorridos con guía local desde ${desde}; apartas con el 30 %.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${SITE}${localePath("/", locale)}`,
      siteName: "Tours Huasteca Potosina",
      locale: locale === "en" ? "en_US" : "es_MX",
      type: "website",
      // Sin `images`: la pone `opengraph-image.tsx` de cada raíz (española aquí,
      // inglesa en /en). Declararla aquí las anularía. Ver destinos/page.tsx.
    },
    alternates: buildAlternates("/", locale),
  };
}


/* Aquí vivía `getRandomPosts`: tres artículos AL AZAR, rotados cada día, como
   tres enlaces de texto al final. Desde el 29 oct 2026 el inicio enseña LOS MÁS
   LEÍDOS (`lib/blogMasLeidos.ts`): visitas reales cuando las hay, y el orden de
   Search Console mientras tanto. */

export async function Pagina({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const lp = (p: string) => localePath(p, locale);
  // El blog solo existe en español: en EN no se hace fetch ni se muestra.
  const masLeidos = en ? [] : await articulosMasLeidos(5);
  const tours = TOURS_DB.map((t) => localizeTour(t, locale));
  /* 🔴 Eran tres slugs elegidos a mano: el 80 % del catálogo no existía desde
     la portada. Ahora van los quince, ordenados por `rankTour` —el orden real
     de ventas del panel, no el alfabético— y se filtran en el cliente. */
  const toursOrdenados = [...tours].sort((a, b) => rankTour(a.slug) - rankTour(b.slug));

  /* Los del `ItemList` de datos estructurados. Son seis y no los quince a
     propósito: /tours ya publica el catálogo entero y es la página que compite
     por «tours huasteca potosina»; repetir ahí el mismo ItemList pone a las dos
     a pelearse por la misma consulta. */
  const toursDestacados = toursOrdenados.slice(0, 6);

  /* El catálogo del buscador del hero: lo justo de cada recorrido, armado en el
     servidor para no mandar TOURS_DB al navegador. */
  const dinero = (n: number) => `$${n.toLocaleString("es-MX")}`;
  const toursBuscables: TourBuscable[] = toursOrdenados.map((t) => ({
    slug: t.slug, nombre: t.nombreCorto, lugares: detalleDe(t.nombre) || t.destinos.join(", "),
    foto: t.imagen_hero, precio: dinero(t.precio), max: t.groupMax,
  }));
  /* Solo ideas que /reservar sabe filtrar (`filtroTours.ts`). */
  const ideas: IdeaBuscable[] = [
    ...ETIQUETAS.filter((e) => e.id !== "fotografia" && tours.some((t) => etiquetasDeTour(t).includes(e.id)))
      .map((e) => ({ valor: `tag:${e.id}`, etiqueta: en ? e.labelEn : e.label })),
    ...TOUR_CATEGORIAS.filter((c) => c.id === "extremo").map((c) => ({ valor: `cat:${c.id}`, etiqueta: en ? c.labelEn : c.label })),
  ];

  /* Las 17 experiencias por estilo. Los estilos dicen QUÉ va en cada uno; todo
     lo demás sale del catálogo. */
  const porSlug = new Map(tours.map((t) => [t.slug, t]));
  const nivel = en
    ? { baja: "Easy", media: "Moderate", alta: "Advanced" }
    : { baja: "Fácil", media: "Moderado", alta: "Avanzado" };
  const estilos = ESTILOS_INICIO.map((e, i) => {
    const suyos = [...e.tours, ...(i === 0 ? TOURS_SIN_ESTILO : [])].flatMap((s) => porSlug.get(s) ?? []);
    const porPersona = suyos.filter((t) => !t.precioUnidad || t.precioUnidad === "persona").map((t) => t.precio);
    return { ...e, suyos, desde: Math.min(...(porPersona.length ? porPersona : suyos.map((t) => t.precio))) };
  });
  const grupos: GrupoExperiencias[] = estilos.map((e) => ({
    id: e.id,
    nombre: e.nombre[locale],
    linea: e.linea[locale],
    tours: e.suyos.map((t) => ({
      slug: t.slug,
      href: lp(`/tours/${t.slug}`),
      nombre: t.nombreCorto,
      detalle: detalleDe(t.nombre),
      frase: t.tagline,
      lugares: t.destinos,
      foto: t.imagen_hero,
      fotoPos: t.posicionHero,
      fotoAlt: `${t.nombreCorto}: ${t.destinos[0]}`,
      datos: `${nivel[t.dificultad]}, ${tourDurTexto(t, " h")}`,
      salida: textoSalida(t, en).replace(" · ", ", "),
      precio: dinero(t.precio),
      unidad: etiquetaUnidad(t, en),
      filtros: [
        ...(etiquetasDeTour(t).includes("medio-dia") ? ["medio-dia" as const] : []),
        ...(t.dificultad === "baja" ? ["facil" as const] : []),
        ...(textoSalida(t, false).includes("Ciudad Valles") ? ["valles" as const] : []),
      ],
    })),
  }));

  /* La próxima salida del viaje desde CDMX. Si la base tarda o falla, la
     tarjeta sale sin fecha: mejor sin dato que con uno viejo. */
  const p = await proximaSalida();
  const proxima = p === "sin-datos" ? null : p;
  const paquetes = getLocalizedPaquetes(locale);
  const paqueteMin = paquetes.reduce((a, b) => (precioVisible(b) < precioVisible(a) ? b : a));

  /* Erick sigue como guía (Manolo, 23 dic 2026: «él también opera»): lo que
     dejó el 14 dic fue su puesto en el panel y los correos. */
  const destinosInicio = DESTINOS_INICIO.flatMap((s) => DESTINOS_DB.find((d) => d.slug === s) ?? []).map((d) => localizeDestino(d, locale));
  const guias = EQUIPO_INICIO.flatMap((g) => (g.foto ? [{ ...g, foto: g.foto }] : []));
  const citas = ["jetsay martinez", "Javier Fernández", "Giovana Jimenez"].flatMap((a) => RESENAS_REALES.find((r) => r.autor === a) ?? []);
  const nConTraslado = TOURS_DB.filter((t) => partesRecogida(t, false).incluyeTraslado).length;
  const nConDesayuno = TOURS_DB.filter(incluyeDesayuno).length;
  // Recorridos con política de cancelación propia (hoy el Edén: la Fundación
  // Las Pozas no reembolsa). Toda frase que diga «cancelas gratis» para el
  // catálogo entero los nombra; si no, promete un reembolso que no existe.
  const sinReembolso = tours.filter((t) => t.cancelacion).map((t) => t.nombreCorto);
  const salvoEs = sinReembolso.length ? ` (salvo ${sinReembolso.join(", ")})` : "";
  const salvoEn = sinReembolso.length ? ` (except ${sinReembolso.join(", ")})` : "";

  const websiteSchema = {
    "@context": "https://schema.org", "@type": "WebSite",
    name: "Tours Huasteca Potosina", url: `${SITE_URL}${lp("/")}`,
    description: "Tourism in the Huasteca Potosina, San Luis Potosí, Mexico",
    inLanguage: en ? "en" : "es-MX",
    publisher: ORG_REF,
  };
  // La home publicaba su propia `TouristAgency`, distinta y más pobre que la de
  // /nosotros. Ahora las dos emiten LA MISMA entidad (`ORG_ID`), que es lo que
  // permite a Google y a los buscadores de IA saber que hablan del mismo negocio.
  const agencySchema = buildOrganizationJsonLd(locale);

  // El inicio enseñaba 3 tours y 3 paquetes con su precio a la vista y NINGUNO
  // existía para una máquina: solo emitía WebSite y la ficha de empresa. Estas
  // dos listas son exactamente lo que se ve en pantalla —los mismos 3 y 3,
  // leídos de TOURS_DB y PAQUETES_DB—, así que no pueden quedarse desfasadas.
  // Sin `aggregateRating` a propósito: el único que hay vive en el nodo de
  // empresa y no se copia a los elementos.
  const destacadosItemListSchema = {
    "@context": "https://schema.org", "@type": "ItemList",
    name: en ? "Featured Huasteca Potosina tours" : "Tours destacados de la Huasteca Potosina",
    url: `${SITE_URL}${lp("/")}`,
    inLanguage: en ? "en" : "es-MX",
    numberOfItems: toursDestacados.length,
    itemListElement: toursDestacados.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "TouristTrip",
        name: t.nombre,
        description: t.descripcion,
        url: `${SITE_URL}${lp(`/tours/${t.slug}`)}`,
        image: t.imagen_hero?.startsWith("http") ? t.imagen_hero : `${SITE_URL}${t.imagen_hero}`,
        provider: ORG_REF,
        // La MISMA oferta que /reservar, /precios y la ficha: unidad como dato
        // (`unitText`) y rango cuando lo hay. El ternario vehículo/persona que
        // estaba aquí habría declarado "por persona" al Edén, que es por grupo.
        offers: buildTourOffer(t, locale, `${SITE_URL}${lp(`/tours/${t.slug}`)}`),
      },
    })),
  };

  // Los paquetes solo se pintan en español (la sección va dentro de `!en`), así
  // que la lista tampoco se emite en inglés: declararía algo que no está.
  const paquetesItemListSchema = {
    "@context": "https://schema.org", "@type": "ItemList",
    name: "Paquetes todo incluido de la Huasteca Potosina",
    url: `${SITE_URL}/`,
    inLanguage: "es-MX",
    numberOfItems: PAQUETES_DB.length,
    itemListElement: PAQUETES_DB.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.nombre,
        description: `${p.subtitulo}. ${p.duracion} con tours y hospedaje incluidos.`,
        image: `${SITE_URL}${p.imagen}`,
        url: `${SITE_URL}/paquetes/${p.slug}`,
        brand: { "@type": "Brand", name: "Tours Huasteca Potosina" },
        offers: {
          // 🔴 EXACTAMENTE la misma forma que el `Offer` de /paquetes y de
          // /paquetes/[slug]: las tres páginas describen el MISMO `url` de
          // producto, así que si aquí el `price` fuera el total de la pareja
          // ($12,500) y allí el que se enseña ($6,250), Google vería dos
          // precios distintos para la misma oferta y se quedaría con el que
          // quisiera. El `price` es el importe que se ENSEÑA (`precioVisible`);
          // lo que cobra el motor no se pierde: `priceSpecification` dice a
          // cuánta gente corresponde ese importe y `eligibleQuantity` que la
          // reserva arranca en dos personas, que es justo lo que cobra el
          // checkout. Mismo patrón que /tours con el RZR, que va por vehículo.
          "@type": "Offer",
          price: precioVisible(p),
          priceCurrency: "MXN",
          availability: "https://schema.org/InStock",
          url: `${SITE_URL}/paquetes/${p.slug}`,
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: precioVisible(p),
            priceCurrency: "MXN",
            unitText: p.precioPorPersona ? "por persona" : "por pareja (2 personas)",
          },
          eligibleQuantity: {
            "@type": "QuantitativeValue",
            minValue: 2,
            unitText: "personas",
          },
          description: `$${precioVisible(p).toLocaleString("es-MX")} MXN ${p.precioLabel} · ${p.duracion}`,
        },
      },
    })),
  };

  /* 🔴 Aquí vivían TRES RESEÑAS INVENTADAS («Carlos M.» de Monterrey, «Ana
     González» de CDMX, «Sofía R.» de Guadalajara), con caras de banco de
     imágenes, debajo de un H2 que decía «161 Reseñas · 4.7 estrellas»: la cifra
     real de Google envolviendo citas falsas. Se fueron el 7 oct 2026. Lo que se
     pinta ahora sale de `lib/resenasReales.ts`, que nace VACÍO: hasta que
     Manolo copie las de su perfil, el inicio no muestra ninguna cita. */
  /* ══════════════════════════════════════════════════════════════════════
     🔴 REDISEÑO DEL INICIO (23 dic 2026, brief de Manolo). El orden: qué puedes
     hacer → desde dónde vienes y cuánto cuesta llegar → los 17 recorridos →
     por qué con nosotros → viajes completos → reseñas → cuándo y dudas →
     planear → cierre.
     Salieron del inicio y siguen vivos en su página: el mapa de la región
     (/sobre-la-huasteca-potosina) y el clima (/info-practica).
     🔴 SEO: el párrafo que explica qué es y dónde queda la Huasteca Potosina,
     los enlaces a los destinos y los artículos del blog SE QUEDAN (sección
     «Planea»). El inicio compite por «huasteca potosina» a secas y ese texto
     es el único que responde esa búsqueda. No quitarlos por limpieza.
     La versión anterior: `git show cc07f9a:src/app/PaginaInicio.tsx`.
     ══════════════════════════════════════════════════════════════════════ */
  const tx = (es: string, ingles: string) => (en ? ingles : es);
  const CAJA = "mx-auto max-w-6xl";
  const H2 = "max-w-[22ch] font-cormorant font-light lining-nums leading-[1.05] [text-wrap:balance]";
  const H2_SIZE = { fontSize: "clamp(38px,4.8vw,64px)" };
  const LEAD = "mt-4 max-w-[56ch] font-dm text-base leading-relaxed text-negro/75 sm:text-lg [text-wrap:pretty]";
  const FOCO = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-verde-selva";
  const FOCO_OSCURO = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lima";
  const BOTON = `inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl px-7 font-dm text-base font-medium transition-colors`;
  const ENLACE = `font-dm text-base text-verde-selva underline decoration-verde-selva/30 underline-offset-4 transition-colors hover:decoration-verde-selva ${FOCO}`;
  const rutaTraslado = lp(en ? "/group-transport-and-meals" : "/transporte-y-alimentos-para-grupos");
  const rutaViaje = en ? "/en/huasteca-potosina-from-mexico-city" : VIAJE_RUTA;
  const waGeneral = waLink(tx(WA_MESSAGES.general, "Hi! I'd like to plan a trip to the Huasteca Potosina."));
  const waViaje = waLink(tx(
    "Hola, quiero cotizar mi viaje completo a la Huasteca (traslado, hotel y tours).\n\n· Vengo de:\n· Fechas:\n· Personas:",
    "Hi! I'd like a quote for a complete Huasteca trip (transfer, hotel and tours).\n\n· Coming from:\n· Dates:\n· People:",
  ));
  const origenes = ["tampico", "san-luis-potosi", "cdmx"].flatMap((s) => getTraslado(s) ?? []);
  const temporadas = proximasTemporadas(5);

  return (
    <main id="main-content" className="relative min-h-screen overflow-x-clip bg-crema">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(agencySchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(destacadosItemListSchema) }} />
      {!en && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(paquetesItemListSchema) }} />
      )}

      {/* ── 1 · PORTADA ── `data-hero-inicio` lo lee BarraInferiorMovil. El
          recorte del video vive en su propia caja, no en la sección: el panel
          del buscador cuelga hacia afuera y con `overflow` se cortaría. */}
      <section
        aria-label={tx("Bienvenida a la Huasteca Potosina", "Welcome to the Huasteca Potosina")}
        data-hero-inicio=""
        className="hero-bajo-menu relative z-20 flex min-h-[calc(100svh_-_var(--menu-alto))] flex-col justify-end bg-negro px-6 pb-8 pt-24 md:min-h-[min(calc(100svh_-_var(--menu-alto)),860px)] md:pb-14"
      >
        <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
          <HeroVideo alt={tx("Cascada de Tamul en la Huasteca Potosina", "Tamul Waterfall in the Huasteca Potosina")} />
          <div className="absolute inset-0 bg-gradient-to-b from-negro/30 via-negro/40 to-negro/90" />
        </div>

        <div className={`relative w-full ${CAJA}`}>
          {/* 🔴 El H1 es el de siempre, «La Huasteca Potosina» (Manolo, 23 dic 2026:
              «el SEO no lo muevas»). La frase del rediseño va debajo, fuera de él. */}
          <h1 className="font-cormorant font-light leading-[0.95] tracking-[-0.02em] text-white" style={{ fontSize: "clamp(3.1rem,8vw,7rem)" }}>
            {tx("La Huasteca Potosina", "The Huasteca Potosina")}
          </h1>
          <p className="mt-2 font-cormorant font-light leading-[1.05] text-crema" style={{ fontSize: "clamp(1.75rem,3.4vw,3rem)" }}>
            {tx("Toda, con gente de aquí", "All of it, with people from here")}
          </p>
          <p className="mt-5 max-w-[58ch] font-dm text-base leading-relaxed text-crema/90 sm:text-lg">
            {tx(
              "Tours con salida desde Ciudad Valles y Xilitla. Del aeropuerto a la cascada nos encargamos de todo: traslado, hotel, cocina y guías.",
              "Tours departing from Ciudad Valles and Xilitla. From the airport to the waterfall we handle it all: transfer, hotel, food and guides.",
            )}
          </p>

          <div className="mt-8">
            <BuscadorInicio tours={toursBuscables} ideas={ideas} grupoMax={GRUPO_MAX} en={en} />
          </div>

          <div className="mt-4 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:items-center">
            <TrackedLink
              href={lp("/reservar/calendario")}
              event="CALENDARIO_SALIDAS_CLICK"
              data={{ origen: "hero_inicio" }}
              className={`inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border border-crema/50 bg-negro/40 px-6 font-dm text-base font-medium text-crema backdrop-blur-sm transition-colors hover:border-crema hover:bg-negro/60 ${FOCO_OSCURO}`}
            >
              <CalendarDays className="h-5 w-5 text-lima" aria-hidden="true" />
              {tx("Únete a una salida con grupo", "Join a group already going")}
            </TrackedLink>
            <a href={waGeneral} target="_blank" rel="noopener noreferrer"
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 font-dm text-base text-crema underline decoration-crema/40 underline-offset-4 transition-colors hover:decoration-crema ${FOCO_OSCURO}`}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              {tx("Planear por WhatsApp", "Plan on WhatsApp")}
            </a>
          </div>
        </div>
      </section>

      {/* Las cuatro pruebas de confianza, con las excepciones dichas. */}
      <section aria-label={tx("Por qué reservar con nosotros", "Why book with us")} className="bg-verde-profundo px-6">
        <ul className={`grid grid-cols-1 gap-x-8 py-3 font-dm text-[15px] leading-snug text-crema/85 sm:grid-cols-2 lg:grid-cols-4 lg:py-6 ${CAJA}`}>
          <li className="flex items-center gap-2.5 py-2">
            <Star className="h-5 w-5 shrink-0 fill-dorado text-dorado" aria-hidden="true" />
            <a href={GOOGLE_PERFIL_URL} target="_blank" rel="noopener noreferrer" className={`hover:text-crema hover:underline ${FOCO_OSCURO}`}>
              {tx(`${GOOGLE_RATING} en Google, ${GOOGLE_RESENAS} reseñas`, `${GOOGLE_RATING} on Google, ${GOOGLE_RESENAS} reviews`)}
            </a>
          </li>
          <li className="flex items-center gap-2.5 py-2"><BadgeCheck className="h-5 w-5 shrink-0 text-lima" aria-hidden="true" />{tx("Guías certificados NOM-09", "NOM-09 certified guides")}</li>
          <li className="flex items-center gap-2.5 py-2"><CreditCard className="h-5 w-5 shrink-0 text-lima" aria-hidden="true" />{tx("Aparta tu tour con el 30 % y paga en línea", "Hold your tour with 30%, pay online")}</li>
          <li className="flex items-center gap-2.5 py-2"><CalendarCheck className="h-5 w-5 shrink-0 text-lima" aria-hidden="true" />{tx(`Cancela gratis 48 h antes${salvoEs}`, `Free cancellation up to 48 h${salvoEn}`)}</li>
        </ul>
      </section>

      {/* ── 2 · ELIGE TU HUASTECA ── */}
      <section id="estilos" className="px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <div className="md:flex md:items-end md:justify-between md:gap-12">
            <div>
              <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>{tx("Elige tu Huasteca", "Choose your Huasteca")}</h2>
              <p className={LEAD}>
                {tx(
                  `${TOURS_DB.length} experiencias en cuatro estilos, de medio día o día completo. En ${nConTraslado} de ellas pasamos por ti a tu hospedaje.`,
                  `${TOURS_DB.length} experiences in four styles, half or full day. On ${nConTraslado} of them we pick you up at your lodging.`,
                )}
              </p>
            </div>
            {!en && <Link href="/recomendar" className={`mt-4 inline-block shrink-0 md:mt-0 ${ENLACE}`}>¿No sabes cuál? Descubre tu tour ideal</Link>}
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:h-[660px] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-2">
            {[
              ...estilos.map((e) => ({
                href: `#${e.id}`, nombre: e.nombre[locale], linea: e.linea[locale], foto: e.foto, pos: e.fotoPos, alt: e.fotoAlt[locale],
                precio: tx(`${e.suyos.length} experiencias, desde ${dinero(e.desde)}`, `${e.suyos.length} experiences, from ${dinero(e.desde)} MXN`),
              })),
              {
                href: "#viajes", nombre: tx("Viajes completos", "Complete trips"),
                linea: tx("Hotel, desayunos y tours, de 3 a 5 días.", "Hotel, breakfasts and tours, 3 to 5 days."),
                foto: "/imagenes/hotel-paraiso-encantado/hero.jpg", pos: "50% 50%",
                alt: tx("El patio y la alberca del Hotel Paraíso Encantado, en Xilitla", "The courtyard and pool at Hotel Paraíso Encantado in Xilitla"),
                precio: tx(`Desde ${dinero(precioVisible(paqueteMin))} ${paqueteMin.precioLabel}`, `From ${dinero(precioVisible(paqueteMin))} MXN ${paqueteMin.precioLabel}`),
              },
            ].map((e, i) => (
              <li key={e.href} className={i === 0 ? "sm:col-span-2 lg:col-span-1 lg:row-span-2" : ""}>
                <a href={e.href} className={`group relative flex h-full min-h-[260px] flex-col justify-end overflow-hidden rounded-2xl bg-verde-profundo p-6 text-crema ${i === 0 ? "sm:min-h-[340px]" : ""} ${FOCO}`}>
                  <Image src={e.foto} alt={e.alt} fill loading="lazy" sizes={i === 0 ? "(min-width:1024px) 460px, 100vw" : "(min-width:1024px) 340px, (min-width:640px) 50vw, 100vw"}
                    style={{ objectPosition: e.pos }} className="object-cover transition-transform duration-500 ease-smooth-out group-hover:scale-[1.03] motion-reduce:transition-none" />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-negro/95 via-negro/50 to-transparent" />
                  <h3 className={`relative font-cormorant font-normal leading-none text-white ${i === 0 ? "text-[44px]" : "text-[32px]"}`}>{e.nombre}</h3>
                  <p className="relative mt-2 max-w-[36ch] font-dm text-[15px] leading-snug text-crema">{e.linea}</p>
                  <p className="relative mt-3 font-dm text-[15px] font-medium text-white">{e.precio}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 3 · ¿DESDE DÓNDE VIENES? ── Las tarifas salen de `traslados.ts`, la
          misma fuente de /transporte-y-alimentos-para-grupos. */}
      <section id="transporte" className="scroll-mt-20 bg-arena/40 px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>{tx("¿Desde dónde vienes?", "Where are you coming from?")}</h2>
          <p className={LEAD}>
            {tx(
              "Transporte privado de ida y vuelta a Xilitla, en tu domicilio o en el aeropuerto por la misma tarifa. El precio es por vehículo, no por persona: toca el tuyo y lo pides por WhatsApp.",
              "Private round-trip transport to Xilitla, from your door or the airport at the same rate. Prices are per vehicle, not per person: tap yours to request it on WhatsApp.",
            )}
          </p>
          <ul className="mt-10">
            {origenes.map((o) => {
              const ciudad = o.slug === "cdmx" ? tx("Ciudad de México", "Mexico City") : o.ciudad;
              return (
                <li key={o.slug} className="grid gap-4 border-t border-negro/15 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] md:items-center md:gap-10">
                  <div>
                    <h3 className="font-cormorant text-[34px] font-normal leading-none text-verde-profundo">
                      {!en && getCiudadOrigen(o.slug)
                        ? <Link href={`/desde/${o.slug}`} className={`decoration-1 underline-offset-4 hover:underline ${FOCO}`}>{ciudad}</Link>
                        : ciudad}
                    </h3>
                    <p className="mt-1.5 font-dm text-base text-negro/75">
                      {tx(`A unas ${enAuto(o.slug)} de Xilitla`, `About ${enAuto(o.slug, "xilitla", true)} from Xilitla`)}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    {o.tarifas.map((f) => {
                      const tramo = etiquetaTramo(f, locale);
                      return (
                        <PrecioTraslado key={f.desde} ciudad={o.slug} tramo={tramo} etiqueta={tramo} precio={dinero(f.precio)}
                          aria={tx(`${ciudad}, ${tramo}: ${dinero(f.precio)} MXN por vehículo. Pedir por WhatsApp`, `${ciudad}, ${tramo}: ${dinero(f.precio)} MXN per vehicle. Request on WhatsApp`)}
                          href={waLink(tx(
                            `Hola, quiero el transporte privado de ${ciudad} a Xilitla, ida y vuelta, para ${tramo} (${dinero(f.precio)} MXN por vehículo). ¿Qué fechas tienen?`,
                            `Hi! I'd like the private round-trip transfer from ${ciudad} to Xilitla for ${tramo} (${dinero(f.precio)} MXN per vehicle). Which dates do you have?`,
                          ))} />
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-negro/15 pt-6 font-dm text-base text-negro/75">
            {tx("Precios en MXN. ¿Son más de 12 o vienes de otra ciudad? ", "Prices in MXN. More than 12 of you, or coming from another city? ")}
            <Link href={rutaTraslado} className={ENLACE}>{tx("Lo cotizamos: transporte y alimentos para grupos", "We'll quote it: group transport and meals")}</Link>
          </p>
        </div>
      </section>

      {/* ── 4 · TODAS LAS EXPERIENCIAS ── */}
      <section id="experiencias" className="scroll-mt-20 px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>
            {tx("Todos los tours de la Huasteca Potosina", "Every Huasteca Potosina tour")}
          </h2>
          <Experiencias grupos={grupos} en={en} hrefGrupos={lp("/grupos")} />
          <p className="mt-14 flex flex-wrap gap-x-8 gap-y-3 border-t border-negro/15 pt-6">
            <Link href={lp("/tours")} className={ENLACE}>{tx("Ver el catálogo con itinerarios", "See the catalog with itineraries")}</Link>
            <Link href={lp("/comparar")} className={ENLACE}>{tx("Comparar tours lado a lado", "Compare tours side by side")}</Link>
            <Link href={lp("/precios")} className={ENLACE}>{tx("Lista de precios de tours y paquetes", "Price list for tours and packages")}</Link>
          </p>
        </div>
      </section>

      {/* ── 5 · NOSOTROS NOS ENCARGAMOS ── */}
      <section className="bg-verde-profundo px-6 py-20 text-crema sm:py-28">
        <div className={`grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 ${CAJA}`}>
          <div className="lg:sticky lg:top-32 lg:self-start">
            <h2 className={H2} style={H2_SIZE}>{tx("Nosotros nos encargamos de todo", "We take care of everything")}</h2>
            <p className="mt-4 max-w-[44ch] font-dm text-base leading-relaxed text-crema/80 sm:text-lg">
              {tx("Somos operadora, hotel y restaurante. Desde que llegas hasta que te vas tienes un solo responsable.",
                "We are the operator, the hotel and the restaurant. From arrival to departure, one team answers for your trip.")}
            </p>
            <a href={waViaje} target="_blank" rel="noopener noreferrer" className={`mt-8 border border-crema/40 text-crema hover:border-crema hover:bg-crema/10 ${BOTON} ${FOCO_OSCURO}`}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" />{tx("Cotizar mi viaje completo", "Quote my complete trip")}
            </a>
          </div>
          <ol>
            {[
              {
                v: tx("Llegas", "Arrive"), foto: null,
                t: tx("Te recogemos en tu ciudad o en el aeropuerto. Los tours salen de Xilitla y de Ciudad Valles.", "We pick you up in your city or at the airport. Tours leave from Xilitla and Ciudad Valles."),
              },
              {
                v: tx("Duermes", "Sleep"), foto: "/imagenes/hotel-paraiso-encantado/terraza.jpg",
                alt: tx("Terraza del Hotel Paraíso Encantado con vista a la sierra de Xilitla", "Terrace at Hotel Paraíso Encantado overlooking the Xilitla mountains"),
                t: tx(`${HOTEL_PROPIO.nombre}, a ${HOTEL_PROPIO.metrosALasPozas} m del jardín de Las Pozas: ${HOTEL_PROPIO.minutosCaminando} minutos a pie.`, `${HOTEL_PROPIO.nombre}, ${HOTEL_PROPIO.metrosALasPozas} m from Las Pozas garden: a ${HOTEL_PROPIO.minutosCaminando}-minute walk.`),
              },
              {
                v: tx("Comes", "Eat"), foto: "/imagenes/papan-huasteco/chilaquiles-con-arrachera.jpg",
                alt: tx("Chilaquiles con arrachera y aguacate en El Papán Huasteco", "Chilaquiles with skirt steak and avocado at El Papán Huasteco"),
                t: tx(`${HOTEL_PROPIO.restaurante}, nuestro restaurante de cocina huasteca, dentro del hotel, con tortillas hechas a mano en comal de barro. Además, ${nConDesayuno} tours incluyen desayuno.`, `${HOTEL_PROPIO.restaurante}, our Huastecan restaurant inside the hotel, with tortillas pressed by hand on a clay comal. ${nConDesayuno} tours also include breakfast.`),
              },
              {
                v: tx("Exploras", "Explore"), foto: "/imagenes/puente-de-dios-tamasopo/gallery-15.jpg",
                alt: tx("Viajero con chaleco saltando a la poza turquesa de Puente de Dios, Tamasopo", "Traveler in a life vest jumping into the turquoise pool at Puente de Dios, Tamasopo"),
                t: tx(`Con guía certificado, en grupos de máximo ${GRUPO_MAX} personas o en privado. Las fotos y el video del día van incluidos. Si el río crece, se reagenda sin costo o te devolvemos el dinero.`, `With a certified guide, in groups of ${GRUPO_MAX} at most or in private. Photos and video of the day are included. If the river rises, we reschedule at no cost or refund you.`),
              },
            ].map((paso) => (
              <li key={paso.v} className="grid items-center gap-5 border-t border-crema/20 py-7 sm:grid-cols-[minmax(0,1fr)_220px] sm:gap-10">
                <div>
                  <h3 className="font-cormorant text-[44px] font-light leading-none text-crema">{paso.v}</h3>
                  <p className="mt-3 max-w-[42ch] font-dm text-base leading-relaxed text-crema/80">{paso.t}</p>
                </div>
                {paso.foto ? (
                  <div className="relative aspect-[16/9] overflow-hidden rounded-2xl sm:aspect-[4/3]">
                    <Image src={paso.foto} alt={paso.alt ?? ""} fill loading="lazy" sizes="(min-width:640px) 220px, 100vw" className="object-cover" />
                  </div>
                ) : (
                  <dl className="font-dm text-base text-crema/85">
                    {origenes.map((o) => (
                      <div key={o.slug} className="flex justify-between gap-4 py-1.5"><dt>{o.ciudad}</dt><dd className="tabular-nums text-crema">{enAuto(o.slug, "xilitla", en)}</dd></div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Solo en inglés, como antes: qué incluye y qué no. Sin prometer seguro
          (brief del 23 dic 2026) y sin repetir las tarifas de traslado de arriba. */}
      {en && (
        <section className="bg-white px-6 py-20 sm:py-28">
          <div className={CAJA}>
            <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>What&apos;s included, and what isn&apos;t</h2>
            <div className="mt-10 grid gap-12 font-dm text-base leading-relaxed text-negro/80 md:grid-cols-2 lg:gap-20">
              {[
                { t: "In every tour", l: [
                  "Photos and video of your tour, taken by your guide, already in the price.",
                  "A NOM-09 certified guide, Mexico's federal standard.",
                  `Safety equipment wherever the activity calls for it, and a ride from your lodging on ${nConTraslado} of the ${TOURS_DB.length} tours.`,
                  `Groups capped at ${GRUPO_MAX}. We intend to keep it that way.`,
                ] },
                { t: "Not included", l: [
                  "Airport transfers. They are private, round trip and priced per vehicle: see the rates above.",
                  "Flights, and any meals not listed on your itinerary.",
                  ...(TOURS_DB.length > nConTraslado ? [`Getting to the meeting point on the ${TOURS_DB.length - nConTraslado === 1 ? "one tour that doesn't" : `${TOURS_DB.length - nConTraslado} tours that don't`} pick you up.`] : []),
                ] },
              ].map((c) => (
                <div key={c.t}>
                  <h3 className="font-cormorant text-[30px] leading-tight text-verde-profundo">{c.t}</h3>
                  <ul className="mt-4">{c.l.map((x) => <li key={x} className="border-t border-negro/15 py-3.5">{x}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 6 · GENTE DE AQUÍ ── */}
      <section className="px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>{tx("La gente que te va a llevar", "The people who will take you")}</h2>
          <p className={LEAD}>
            {tx("Son gente de la Huasteca que recorre estas rutas todo el año. La cocina también es de aquí. ", "People from the Huasteca who work these routes all year. The kitchen is from here too. ")}
            <Link href={lp("/nosotros")} className={ENLACE}>{tx("Conócenos", "Meet us")}</Link>
          </p>
          <ul className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {guias.map((g) => (
              <li key={g.nombre}>
                <figure>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-verde-profundo">
                    <Image src={g.foto} alt={g.fotoAlt?.[locale] ?? g.nombre} fill loading="lazy" sizes="(min-width:1024px) 370px, (min-width:640px) 46vw, 100vw" style={{ objectPosition: g.fotoPos }} className="object-cover" />
                  </div>
                  <figcaption className="mt-5">
                    <h3 className="font-cormorant text-[30px] font-normal leading-none text-verde-profundo">{g.apodo ?? g.nombre}</h3>
                    <p className="mt-2 font-dm text-[15px] text-negro/70">{[`${g.oficio?.[locale] ?? tx("Guía", "Guide")}${g.desde ? tx(` desde ${g.desde}`, ` since ${g.desde}`) : ""}`, ...(g.certificaciones?.es.some((c) => c.includes("NOM-09")) ? [tx("certificado NOM-09", "NOM-09 certified")] : [])].join(", ")}</p>
                    {g.frase && <p className="mt-3 max-w-[40ch] font-dm text-base leading-relaxed text-negro/85">“{g.frase[locale]}”</p>}
                  </figcaption>
                </figure>
              </li>
            ))}
            <li>
              <figure>
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-verde-profundo">
                  <Image src="/imagenes/papan-huasteco/fogon-de-lena.jpg" alt={tx("Leña encendida en el fogón de El Papán Huasteco", "Firewood burning in the stove at El Papán Huasteco")} fill loading="lazy" sizes="(min-width:1024px) 370px, 100vw" className="object-cover" />
                </div>
                <figcaption className="mt-5">
                  <h3 className="font-cormorant text-[30px] font-normal leading-none text-verde-profundo">{HOTEL_PROPIO.restaurante}</h3>
                  <p className="mt-2 font-dm text-[15px] text-negro/70">{tx(`Restaurante dentro del hotel, ${horarioRestaurante(false)}`, `Restaurant inside the hotel, ${horarioRestaurante(true)}`)}</p>
                  <p className="mt-3 max-w-[40ch] font-dm text-base leading-relaxed text-negro/85">{tx("Cocina huasteca hecha en fogón de leña.", "Huastecan cooking on a wood-fired stove.")}</p>
                </figcaption>
              </figure>
            </li>
          </ul>
        </div>
      </section>

      {/* ── 7 · VIAJES COMPLETOS ── */}
      <section id="viajes" className="scroll-mt-20 bg-arena/40 px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>{tx("Viajes completos y paquetes todo incluido", "Complete trips and all-inclusive packages")}</h2>
          <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="flex flex-col">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-verde-profundo">
                <Image src="/imagenes/tours/tamul/cascada-de-tamul-arcoiris.jpg" alt={tx("La cascada de Tamul con un arcoíris sobre el río turquesa", "Tamul Waterfall with a rainbow over the turquoise river")} fill loading="lazy" sizes="(min-width:1024px) 540px, 100vw" className="object-cover" />
              </div>
              <h3 className="mt-6 font-cormorant text-[36px] font-normal leading-none text-verde-profundo">{tx(VIAJE_NOMBRE, "Gran Huasteca from Mexico City")}</h3>
              <p className="mt-3 max-w-[52ch] font-dm text-base leading-relaxed text-negro/75">
                {tx(
                  `Salida grupal de ${DIAS} días y ${NOCHES} noches: transporte redondo desde ${PUNTO_SALIDA.nombre}, hotel, ${DESAYUNOS} desayunos y 3 tours. Se aparta con el ${ANTICIPO_PCT} %, no reembolsable.`,
                  `Group departure, ${DIAS} days and ${NOCHES} nights: round-trip transport from Mexico City, hotel, ${DESAYUNOS} breakfasts and 3 tours. A ${ANTICIPO_PCT}% non-refundable deposit holds your spot.`,
                )}
              </p>
              {proxima && (
                <p className="mt-4 font-dm text-base text-negro">
                  {tx(`Próxima salida: ${rangoLargo(proxima.fechaSalida, proxima.fechaRegreso)}.`, `Next departure: ${rangoLargoEn(proxima.fechaSalida, proxima.fechaRegreso)}.`)}{" "}
                  <strong className="font-medium">{dinero(proxima.precioVigente)} MXN</strong> {tx("por persona, en cuarto compartido.", "per person, shared room.")}
                </p>
              )}
              <TrackedLink href={`${rutaViaje}#fechas`} event="VIAJE_BANNER_CLICK" data={{ origen: "inicio", boton: "fechas", salida: proxima?.fechaSalida ?? null }}
                className={`mt-6 self-start bg-verde-selva text-crema hover:bg-verde-bosque ${BOTON} ${FOCO}`}>
                {tx("Ver fechas del viaje", "See trip dates")}
              </TrackedLink>
            </div>

            <div>
              <h3 className="font-cormorant text-[36px] font-normal leading-none text-verde-profundo">{tx("Paquetes con hotel", "Packages with hotel")}</h3>
              <p className="mt-3 max-w-[52ch] font-dm text-base leading-relaxed text-negro/75">
                {tx(`Tus noches en ${HOTEL_PROPIO.nombre}, desayunos y tours, en la fecha que elijas.`, `Your nights at ${HOTEL_PROPIO.nombre}, breakfasts and tours, on the date you choose.`)}
              </p>
              <ul className="mt-6">
                {paquetes.map((q) => (
                  <li key={q.slug} className="border-t border-negro/15">
                    <Link href={lp(`/paquetes/${q.slug}`)} className={`group grid grid-cols-[72px_minmax(0,1fr)] items-center gap-4 py-4 sm:grid-cols-[72px_minmax(0,1fr)_auto] ${FOCO}`}>
                      <Image src={q.imagen} alt="" width={144} height={144} sizes="72px" loading="lazy" className="row-span-2 h-[72px] w-[72px] rounded-xl object-cover sm:row-span-1" />
                      <span className="min-w-0">
                        <span className="block font-cormorant text-[24px] leading-tight text-verde-profundo decoration-1 underline-offset-4 group-hover:underline">{q.nombre}</span>
                        <span className="block font-dm text-[15px] text-negro/70">{tx(`${q.dias} días y ${q.noches} noches`, `${q.dias} days, ${q.noches} nights`)}</span>
                      </span>
                      <span className="col-start-2 font-dm text-[15px] text-negro/70 sm:col-start-3 sm:text-right">
                        <strong className="text-lg font-medium text-negro tabular-nums">{dinero(precioVisible(q))}</strong> MXN<span className="sm:block"> {q.precioLabel}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="border-t border-negro/15 pt-5"><Link href={lp("/paquetes")} className={ENLACE}>{tx("Comparar los paquetes", "Compare the packages")}</Link></p>
            </div>
          </div>
        </div>
      </section>
      {/* Se pinta solo cuando Xantolo está a la venta. */}
      {!en && <BloqueXantolo origen="inicio" />}

      {/* ── 8 · RESEÑAS ── Literales, de `resenasReales.ts`. */}
      <section className="bg-white px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <div className="md:flex md:items-end md:justify-between md:gap-12">
            <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>{tx(`${GOOGLE_RATING} en Google, con ${GOOGLE_RESENAS} reseñas`, `${GOOGLE_RATING} on Google, from ${GOOGLE_RESENAS} reviews`)}</h2>
            <a href={GOOGLE_PERFIL_URL} target="_blank" rel="noopener noreferrer" className={`mt-4 inline-block shrink-0 md:mt-0 ${ENLACE}`}>{tx("Leer todas en Google", "Read them all on Google")}</a>
          </div>
          <ul className="mt-12 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            {citas.map((r, i) => (
              <li key={r.autor} className={i === 0 ? "lg:row-span-2" : "border-t border-negro/15 pt-8 lg:[&:nth-child(2)]:border-t-0 lg:[&:nth-child(2)]:pt-0"}>
                <blockquote lang="es" className={i === 0 ? "font-cormorant text-[28px] font-normal leading-[1.25] text-verde-profundo sm:text-[34px]" : "font-dm text-base leading-relaxed text-negro/85"}>
                  “{r.texto}”
                </blockquote>
                <div className="mt-5 flex items-center gap-3">
                  <AvatarResena autor={r.autor} foto={r.foto} className="h-11 w-11" />
                  <p className="font-dm text-[15px] font-medium text-negro">{r.autor}<span className="block font-normal text-negro/70">{tx(`${r.fecha}, ${r.estrellas} de 5 estrellas`, `${r.fecha}, ${r.estrellas} out of 5 stars`)}</span></p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 9 · CUÁNDO VENIR Y PREGUNTAS ── */}
      <section className="px-6 py-20 sm:py-28">
        <div className={`grid gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 ${CAJA}`}>
          <div data-seccion="proximas-temporadas">
            <h2 className="font-cormorant font-light leading-[1.05] text-verde-profundo" style={{ fontSize: "clamp(34px,3.6vw,48px)" }}>{tx("Cuándo venir", "When to come")}</h2>
            <p className="mt-4 max-w-[44ch] font-dm text-base leading-relaxed text-negro/75">
              {tx(
                `Todo el año. Del ${fechaInicioTexto("es")} a mayo el agua baja clara; de julio a octubre las cascadas van a todo caudal. Estas fechas se llenan primero:`,
                `All year. From ${fechaInicioTexto("en")} through May the water runs clear; July to October the falls are at full flow. These dates fill up first:`,
              )}
            </p>
            <ul className="mt-6">
              {temporadas.map((q) => (
                <li key={q.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 border-t border-negro/15 py-3.5 font-dm text-base">
                  <h3 className="text-negro">{q.guia ? <Link href={q.guia[locale]} className={ENLACE}>{q.nombre[locale]}</Link> : q.nombre[locale]}</h3>
                  <span className="shrink-0 text-right text-negro/75">{fechasDeTemporada(q, locale).replace(/ – /g, tx(" al ", " to "))}</span>
                  <p className="col-span-2 max-w-[52ch] text-[15px] leading-snug text-negro/70">{q.nota[locale]}</p>
                </li>
              ))}
            </ul>
            <a href={waLink(tx("Hola, quiero apartar fecha para la Huasteca Potosina.\n\n· Fechas:\n· Personas:\n· Tours que me interesan:", "Hi! I'd like to hold a date for the Huasteca Potosina.\n\n· Dates:\n· People:\n· Tours I'm interested in:"))}
              target="_blank" rel="noopener noreferrer" className={`mt-6 border border-verde-selva/50 text-verde-selva hover:border-verde-selva hover:bg-verde-selva/10 ${BOTON} ${FOCO}`}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" />{tx("Apartar fecha", "Hold a date")}
            </a>
          </div>
          <FaqInicio locale={locale} />
        </div>
      </section>

      {/* ── 10 · PLANEA TU VIAJE ── 🔴 La parte que sostiene el SEO de la región
          (ver la nota de arriba). Corta a la vista, completa en enlaces. */}
      <section className="border-t border-negro/15 px-6 py-20 sm:py-28">
        <div className={CAJA}>
          <h2 className={`${H2} text-verde-profundo`} style={H2_SIZE}>{tx("Qué es la Huasteca Potosina y cómo llegar", "What the Huasteca Potosina is, and how to get here")}</h2>
          <div className="mt-8 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
            <div>
              {en ? (
                <div className="max-w-[62ch] space-y-4 font-dm text-base leading-relaxed text-negro/80 sm:text-lg">
                  <p>The Huasteca Potosina is a natural region in the northeast of the state of San Luis Potosí, Mexico: Ciudad Valles is its hub city and Xilitla, the Pueblo Mágico where we are based, sits about {enAuto("tampico", "xilitla", true)} from Tampico airport (TAM).</p>
                  <p>{paqueteMin.dias} days, {paqueteMin.noches} nights, the tours and the hotel: ${paqueteMin.precio.toLocaleString("en-US")} MXN for two people. English-speaking guides are available on request, at no extra cost.</p>
                </div>
              ) : (
                <p className="max-w-[62ch] font-dm text-base leading-relaxed text-negro/80 sm:text-lg">
                  La Huasteca Potosina es una región natural del noreste del estado de San Luis Potosí, en México: su ciudad de entrada es Ciudad Valles y su Pueblo Mágico es Xilitla, donde tenemos nuestra base. Se llega en avión a Tampico (TAM), a unas {enAuto("tampico")} de Xilitla, o por carretera desde la Ciudad de México en {enAuto("cdmx")} de auto; en autobús, la salida nocturna desde la Terminal Central del Norte llega a Xilitla a la mañana siguiente.
                </p>
              )}
              {/* Los textos del mapa y de las cifras de la región, que ya estaban en el inicio. */}
              <p className="mt-4 max-w-[62ch] font-dm text-base leading-relaxed text-negro/80 sm:text-lg">
                {tx(
                  "Salimos de Xilitla: Tamul y el Sótano de las Huahuas quedan al norte, Tamasopo y Puente de Dios al poniente, y Las Pozas a cinco minutos caminando del hotel. La cascada de Tamul, la más alta, cae 105 m; el Sótano de las Huahuas baja 478 m.",
                  "We leave from Xilitla: Tamul and Las Huahuas sinkhole are to the north, Tamasopo and Puente de Dios to the west, and Las Pozas is a five-minute walk from the hotel. Tamul, the tallest waterfall, drops 105 m; Las Huahuas goes down 478 m.",
                )}
              </p>
              <h3 className="mt-10 font-cormorant text-[26px] leading-tight text-verde-profundo">{tx("A dónde vamos", "Where we go")}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {destinosInicio.map((d) => (
                  <li key={d.slug}>
                    <Link href={lp(`/destinos/${d.slug}`)} className={`inline-flex min-h-[44px] items-center rounded-full border border-negro/20 px-4 font-dm text-[15px] text-negro/80 transition-colors hover:border-verde-selva hover:text-verde-selva ${FOCO}`}>{d.nombre}</Link>
                  </li>
                ))}
              </ul>
              <p className="mt-5"><Link href={lp("/destinos")} className={ENLACE}>{tx(`Ver los ${DESTINOS_DB.length} destinos`, `See all ${DESTINOS_DB.length} destinations`)}</Link></p>
            </div>
            <div>
              <ul>
                {[
                  { t: tx("Cómo llegar", "Getting here"), href: `${lp("/info-practica")}#como-llegar`, x: tx(
                    `Ciudad Valles es la puerta de entrada: ${enAuto("cdmx", "valles")} en auto desde CDMX, o ${enAutobus("cdmx", "valles")} en autobús ADO.`,
                    `Ciudad Valles is the gateway: ${enAuto("cdmx", "valles", true)} by car from Mexico City, or ${enAutobus("cdmx", "valles", true)} by ADO bus.`) },
                  { t: tx("Mejor época", "Best time to visit"), href: `${lp("/info-practica")}#cuando-viajar`, x: tx(
                    `Todo el año. Del ${fechaInicioTexto("es")} a mayo el agua baja clara; de julio a octubre, cascadas a todo caudal y agua con sedimento.`,
                    `All year. From ${fechaInicioTexto("en")} through May the water runs clear; July to October, waterfalls at full flow and water with sediment.`) },
                  { t: tx("Dónde quedarse", "Where to stay"), href: `${lp("/info-practica")}#hotel-paraiso`, x: tx(
                    `En Xilitla, a ${HOTEL_PROPIO.metrosALasPozas} m de Las Pozas. El hotel es nuestro y tiene su propio restaurante de cocina huasteca.`,
                    `In Xilitla, ${HOTEL_PROPIO.metrosALasPozas} m from Las Pozas. The hotel is ours and has its own Huastecan restaurant.`) },
                ].map((q) => (
                  <li key={q.t} className="border-t border-negro/15 py-5 first:border-t-0 first:pt-0">
                    <h3 className="font-cormorant text-[26px] leading-tight text-verde-profundo"><Link href={q.href} className={`decoration-1 underline-offset-4 hover:underline ${FOCO}`}>{q.t}</Link></h3>
                    <p className="mt-1.5 font-dm text-base leading-relaxed text-negro/75">{q.x}</p>
                  </li>
                ))}
              </ul>
              <ul className="space-y-3 border-t border-negro/15 pt-5">
                {[
                  [lp("/sobre-la-huasteca-potosina"), tx("Mapa y guía de la región", "Map and guide to the region")],
                  [lp("/que-hacer-en-la-huasteca-potosina"), tx("Qué hacer en la Huasteca Potosina", "Things to do in the Huasteca Potosina")],
                  [en ? "/en/huasteca-potosina-waterfalls" : "/cascadas-de-la-huasteca-potosina", tx("Las cascadas, una por una", "The waterfalls, one by one")],
                  [en ? "/en/where-to-stay-in-huasteca-potosina" : "/donde-hospedarse-en-la-huasteca-potosina", tx("Dónde hospedarse", "Where to stay, compared")],
                ].map(([href, texto]) => <li key={href}><Link href={href} className={ENLACE}>{texto}</Link></li>)}
              </ul>
            </div>
          </div>

          {/* Los más leídos del blog: solo en español, como antes. */}
          {masLeidos.length > 0 && (
            <div className="mt-16">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <h3 className="font-cormorant text-[32px] font-normal leading-tight text-verde-profundo">Lo más leído del blog</h3>
                <Link href="/blog" prefetch={false} className={ENLACE}>Ver todos los artículos</Link>
              </div>
              <ul className="mt-6 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
                {masLeidos.map((b) => (
                  <li key={b.slug}>
                    <Link href={urlBlog(b.slug)} prefetch={false} className={`group grid grid-cols-[96px_minmax(0,1fr)] items-start gap-4 sm:block ${FOCO}`}>
                      {/* URLs remotas fuera de `images.remotePatterns`, igual que en /blog. */}
                      {b.coverImageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.coverImageUrl} alt={b.coverImageAlt || b.title} width={320} height={240} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" />
                      )}
                      <h4 className="font-dm text-base font-medium leading-snug text-negro decoration-1 underline-offset-4 group-hover:underline sm:mt-3">{b.title}</h4>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ── 11 · CIERRE ── */}
      <section className="bg-verde-profundo px-6 py-24 sm:py-32">
        <div className={CAJA}>
          <h2 className="max-w-[18ch] font-cormorant font-light leading-[1.02] text-crema [text-wrap:balance]" style={{ fontSize: "clamp(42px,6.4vw,88px)" }}>
            {tx("Tu viaje a la Huasteca empieza aquí", "Your Huasteca trip starts here")}
          </h2>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href={lp("/reservar")} className={`bg-dorado text-negro hover:bg-lima ${BOTON} ${FOCO_OSCURO}`}>{tx("Reservar ahora", "Book now")}</Link>
            <a href={waGeneral} target="_blank" rel="noopener noreferrer" className={`border border-crema/40 text-crema hover:border-crema hover:bg-crema/10 ${BOTON} ${FOCO_OSCURO}`}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" />{tx("Preguntar por WhatsApp", "Ask on WhatsApp")}
            </a>
          </div>
        </div>
      </section>

      {/* El pie de página vive en el shell (SiteFooter). */}
    </main>
  );
}
