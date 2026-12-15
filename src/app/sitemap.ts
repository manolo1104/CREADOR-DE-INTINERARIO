import type { MetadataRoute } from "next";
import { GUIAS_REVISADAS, GUIAS_TEMPORADA } from "@/lib/guiaTemporada";
import { RUTAS_GUIA } from "@/lib/i18n/guiaTemporada.en";
import { TOURS_DB } from "@/lib/tours";
import { DESTINOS_DB } from "@/lib/destinos";
import { guiaDe } from "@/lib/destinosGuia";
import { prisma } from "@/lib/prisma";
import { PAQUETES_DB, paginasDeEventoALaVenta } from "@/lib/paquetes";
import { normalizaSlugBlog } from "@/lib/blogDestinoMap";
import { listPostsEn, slugEnDe, urlBlogEn } from "@/lib/blogEn";
import { fechaActualizado, seoDeBlog } from "@/lib/blogSeo";
import { CIUDADES_ORIGEN } from "@/lib/ciudadesOrigen";
import { CIUDADES_ORIGEN_EN } from "@/lib/ciudadesOrigenEn";
import { CATALOGO_ACTUALIZADO } from "@/lib/catalogoFecha";

// El sitemap consulta los artículos del blog (BD) en cada request. Si fuera
// estático, el build lo "congela" sin posts (justo lo que pasaba: 0 artículos
// en el sitemap de producción). Dinámico garantiza que SIEMPRE incluya todos
// los artículos publicados.
export const dynamic = "force-dynamic";

const BASE = "https://www.huasteca-potosina.com";

// OJO: el campo `images` de MetadataRoute.Sitemap NO lo emite Next 14 (se ignora
// en silencio; verificado en producción: 0 etiquetas <image:image>). Las imágenes
// se publican en un sitemap aparte: /sitemap-imagenes.xml (ver esa ruta y robots.ts).
function absImg(path: string): string {
  if (!path) return "";
  return path.startsWith("http") ? path : `${BASE}${path}`;
}

type BlogFila = { slug: string; updatedAt: Date; coverImageUrl: string | null; title: string };

async function getBlogPosts(): Promise<BlogFila[]> {
  try {
    return await prisma.blogPost.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true, coverImageUrl: true, title: true },
    });
  } catch {
    return [];
  }
}

// `lastmod` de un artículo = la fecha más reciente entre la fila y la
// corrección hecha por código en `blogSeo.ts` (que no toca la base, así que no
// mueve `updatedAt`). Es la misma que declara el `dateModified` del artículo.
function fechaDeBlog(p: BlogFila): Date {
  const corregido = fechaActualizado(seoDeBlog(p.slug));
  return corregido && corregido > p.updatedAt ? corregido : p.updatedAt;
}

// SOBRE `lastModified`: solo lo llevan las URLs con una fecha REAL. Las rutas
// estáticas lo tenían puesto a `new Date()`, y como el sitemap es
// `force-dynamic` eso significaba que 150 de las 190 URLs decían "modificada
// hace un segundo" en CADA petición. Un sitemap que afirma que todo cambió
// siempre no informa de nada: Google deja de creerle y acaba ignorando el
// campo en todo el archivo, incluidos los artículos donde la fecha sí era buena.
//
// Hay dos fechas reales:
//  - Blog: `updatedAt` de la base (o la corrección de `blogSeo.ts`, abajo).
//  - Catálogo: `CATALOGO_ACTUALIZADO` (src/lib/catalogoFecha.ts), una sola
//    fecha para todas las páginas que pintan TOURS_DB, PAQUETES_DB o
//    DESTINOS_DB. Antes se descartó "una constante escrita a mano por sección"
//    porque envejece en cuanto nadie la sube; se cambió de idea el 28 sep 2026
//    porque sin ella 149 páginas que cambian con cada precio o recogida nuevos
//    no avisaban de nada, e IndexNow necesita saber qué cambió. Para que no
//    envejezca en silencio es UNA sola constante (no una por sección) y el
//    script de IndexNow se niega a enviar si ve commits del catálogo más
//    nuevos que ella.
// Las demás (legales, /nosotros, /contacto, /press, /creditos…) siguen sin
// `lastmod`: es opcional y "sin dato" es mejor que "dato falso".
//
// Rutas bilingües (es en raíz, en bajo /en): genera 2 entradas (es + en) con
// hreflang recíprocos (es-MX, en, x-default) en cada una.
function bilingual(
  path: string,
  opts: { changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number; lastModified?: Date | string; images?: string[] },
): MetadataRoute.Sitemap {
  const esUrl = path === "/" ? `${BASE}/` : `${BASE}${path}`;
  const enUrl = path === "/" ? `${BASE}/en` : `${BASE}/en${path}`;
  const languages = { "es-MX": esUrl, en: enUrl, "x-default": esUrl };
  const common = {
    // Sin fecha real no se escribe `lastModified`: ver la nota de arriba.
    ...(opts.lastModified ? { lastModified: opts.lastModified } : {}),
    changeFrequency: opts.changeFrequency,
    priority: opts.priority,
    images: opts.images,
  };
  return [
    { url: esUrl, ...common, alternates: { languages } },
    { url: enUrl, ...common, alternates: { languages } },
  ];
}

/** Gemelas con slug DISTINTO en cada idioma: dos entradas con el mismo par hreflang. */
function parDeSlugs(
  es: string,
  en: string,
  opts: { changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number; lastModified?: Date | string },
): MetadataRoute.Sitemap {
  const languages = { "es-MX": `${BASE}${es}`, en: `${BASE}${en}`, "x-default": `${BASE}${es}` };
  return [
    { url: `${BASE}${es}`, ...opts, alternates: { languages } },
    { url: `${BASE}${en}`, ...opts, alternates: { languages } },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const blogPosts = await getBlogPosts();

  // Fecha del catálogo para las páginas que lo pintan (ver la nota de arriba).
  // Se escribe tal cual ("AAAA-MM-DD"): es formato W3C válido para <lastmod>.
  const CAT = { lastModified: CATALOGO_ACTUALIZADO };

  // Páginas bilingües (tienen versión /en).
  // 🔴 Si se añade una aquí, añadirla también a `ES_CON_EN` en
  // src/components/nav/Navbar.tsx, o el botón "English" de esa página
  // mandará al inicio en inglés en vez de a su pareja.
  const bilingualStatic: MetadataRoute.Sitemap = [
    ...bilingual("/",                 { changeFrequency: "weekly",  priority: 1.0, ...CAT }),
    ...bilingual("/tours",            { changeFrequency: "weekly",  priority: 0.9, ...CAT }),
    // /viaje-septiembre salió del sitemap el 11 oct 2026 y desde el 15 oct
    // redirige al viaje desde CDMX (que es solo en español: va abajo).
    ...bilingual("/destinos",         { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    // El catálogo del motor. Es de conversión, no un paso del checkout: tiene
    // canonical y metadata propios en los dos idiomas. El carrito y la
    // confirmación NO entran — son transaccionales.
    ...bilingual("/reservar",         { changeFrequency: "weekly",  priority: 0.9, ...CAT }),
    ...bilingual("/paquetes",         { changeFrequency: "monthly", priority: 0.6, ...CAT }),
    // Estaba en `esOnlyStatic` como dos URLs sueltas, así que el sitemap no
    // declaraba el par hreflang que el HTML sí declara.
    ...bilingual("/precios",          { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    // El comparador de recorridos y paquetes (2 oct 2026). Sale del catálogo,
    // así que su fecha es la del catálogo.
    ...bilingual("/comparar",         { changeFrequency: "monthly", priority: 0.6, ...CAT }),
    ...bilingual("/nosotros",         { changeFrequency: "monthly", priority: 0.6 }),
    ...bilingual("/info-practica",    { changeFrequency: "monthly", priority: 0.7, ...CAT }),
    // Traducidas el 14 ago 2026: hasta entonces vivían en `esOnlyStatic`.
    ...bilingual("/preguntas-frecuentes", { changeFrequency: "monthly", priority: 0.7 }),
    ...bilingual("/experiencias",         { changeFrequency: "monthly", priority: 0.6, ...CAT }),
    ...bilingual("/contacto",             { changeFrequency: "yearly",  priority: 0.6 }),
    // Traducidas el 10 nov 2026 (antes en `esOnlyStatic`).
    ...bilingual("/grupos",                       { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    ...bilingual("/politica-de-cancelacion",      { changeFrequency: "yearly",  priority: 0.6 }),
    ...bilingual("/sustentabilidad-y-conservacion", { changeFrequency: "yearly", priority: 0.4 }),
    ...bilingual("/terminos",                     { changeFrequency: "yearly",  priority: 0.3 }),
    ...bilingual("/aviso-de-privacidad",          { changeFrequency: "yearly",  priority: 0.3 }),
    ...bilingual("/creditos",                     { changeFrequency: "yearly",  priority: 0.2 }),
    ...bilingual("/que-hacer-en-la-huasteca-potosina", { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    ...bilingual("/sobre-la-huasteca-potosina",        { changeFrequency: "monthly", priority: 0.7 }),
    ...bilingual("/tours-en-xilitla",                  { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    ...bilingual("/tours-en-ciudad-valles",            { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    ...bilingual("/xilitla-o-ciudad-valles",           { changeFrequency: "monthly", priority: 0.8, ...CAT }),
  ];

  // Páginas SOLO en inglés, sin equivalente español (ni previsto).
  // La sala de prensa se dirige a periodistas estadounidenses: un editor que
  // busca "huasteca potosina press" tiene que encontrarla, así que va indexada.
  const enOnlyStatic: MetadataRoute.Sitemap = [
    { url: `${BASE}/en/press`, changeFrequency: "monthly", priority: 0.5 },
    // Landings de origen para EE.UU. No tienen espejo español a propósito: un
    // lector mexicano no busca "cómo llegar desde Houston".
    ...CIUDADES_ORIGEN_EN.map((c) => ({
      url: `${BASE}/en/from/${c.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      ...CAT,
    })),
  ];

  // Páginas solo en español (aún sin versión /en).
  // Regla: toda página pública e indexable debe estar aquí. Se excluyen a propósito
  // las transaccionales (/reservar-*, /guia/descarga, /confirmacion-tour), el panel
  // /admin y /planear (ya no bloqueada en robots.ts, pero marcada `noindex` en
  // su propia página mientras el generador de itinerarios siga devolviendo 503).
  // El índice del blog cambia cuando cambia su artículo más reciente: se usa
  // esa fecha (la misma que declara el artículo), no una inventada.
  const blogMasReciente = blogPosts.reduce<Date | undefined>((max, p) => {
    const f = fechaDeBlog(p);
    return !max || f > max ? f : max;
  }, undefined);

  // El índice del blog en inglés solo entra cuando tiene artículos (vacío va
  // en `noindex`, ver `src/app/en/blog/page.tsx`).
  const hayBlogEn = listPostsEn().length > 0;
  const blogIndices: MetadataRoute.Sitemap = hayBlogEn
    ? bilingual("/blog", { changeFrequency: "daily", priority: 0.8, ...(blogMasReciente ? { lastModified: blogMasReciente } : {}) })
    : [{ url: `${BASE}/blog`, changeFrequency: "daily", priority: 0.8, ...(blogMasReciente ? { lastModified: blogMasReciente } : {}) }];

  const esOnlyStatic: MetadataRoute.Sitemap = [
    ...blogIndices,
    // /recomendar salió el 10 nov 2026: 43 palabras visibles (el recomendador
    // se arma en el navegador) = contenido delgado; ahora va en `noindex`.
    // /precios y /en/precios pasaron a `bilingualStatic` (28 sep 2026).
    // 🔴 /en/precios se creó en la fase 2 y se quedó fuera del sitemap y sin
    // un solo enlace entrante: 0 impresiones en 117 días. Una página que nadie
    // declara y nadie enlaza no existe para Google.
    { url: `${BASE}/guia`,          changeFrequency: "monthly", priority: 0.7 },
    // El viaje desde CDMX (15 oct 2026). Sin `CAT`: sus precios y
    // lugares cambian en cada visita, no con el catálogo.
    // Con su gemela en inglés (16 oct 2026), con otro slug: se declaran juntas.
    {
      url: `${BASE}/viaje-cdmx-xilitla`, changeFrequency: "daily", priority: 0.9,
      alternates: { languages: { "es-MX": `${BASE}/viaje-cdmx-xilitla`, en: `${BASE}/en/huasteca-potosina-from-mexico-city`, "x-default": `${BASE}/viaje-cdmx-xilitla` } },
    },
    {
      url: `${BASE}/en/huasteca-potosina-from-mexico-city`, changeFrequency: "daily", priority: 0.8,
      alternates: { languages: { "es-MX": `${BASE}/viaje-cdmx-xilitla`, en: `${BASE}/en/huasteca-potosina-from-mexico-city`, "x-default": `${BASE}/viaje-cdmx-xilitla` } },
    },
    // Guías nuevas del 10 nov 2026 (Search Console: búsquedas de hoteles y de
    // «cascadas de la huasteca» sin página propia). Slug distinto en cada idioma.
    ...parDeSlugs("/donde-hospedarse-en-la-huasteca-potosina", "/en/where-to-stay-in-huasteca-potosina", { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    ...parDeSlugs("/cascadas-de-la-huasteca-potosina", "/en/huasteca-potosina-waterfalls", { changeFrequency: "monthly", priority: 0.8, ...CAT }),
    // Guías de temporada alta (2 dic 2026): diciembre y Semana Santa. Rutas de
    // `RUTAS_GUIA`; lastModified = la última revisión de su contenido.
    ...GUIAS_TEMPORADA.flatMap((id) =>
      parDeSlugs(RUTAS_GUIA[id].es, RUTAS_GUIA[id].en, { changeFrequency: "weekly", priority: 0.8, lastModified: GUIAS_REVISADAS }),
    ),
    // Transporte privado, guías y comida para grupos (Manolo, 12 nov 2026). Enseña
    // las tarifas de traslados.ts: por eso lleva la fecha del catálogo.
    ...parDeSlugs("/transporte-y-alimentos-para-grupos", "/en/group-transport-and-meals", { changeFrequency: "monthly", priority: 0.7, ...CAT }),
    // Venta de boletos del Jardín Edward James como distribuidor oficial (27 nov 2026).
    ...parDeSlugs("/boletos-jardin-edward-james", "/en/las-pozas-tickets", { changeFrequency: "weekly", priority: 0.8 }),
    ...CIUDADES_ORIGEN.map((c) => ({
      url: `${BASE}/desde/${c.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      ...CAT,
    })),
  ];

  const tourPages: MetadataRoute.Sitemap = TOURS_DB.flatMap((t) =>
    bilingual(`/tours/${t.slug}`, {
      changeFrequency: "monthly",
      priority: 0.9,
      ...CAT,
      images: t.imagen_hero ? [absImg(t.imagen_hero)] : undefined,
    }),
  );

  // `lastmod` de cada ficha: la fecha REAL en que se revisó su guía
  // (`destinosGuia.ts`), y si no tiene guía, la del catálogo (20 nov 2026).
  const destinoPages: MetadataRoute.Sitemap = DESTINOS_DB.flatMap((d) =>
    bilingual(`/destinos/${d.slug}`, {
      changeFrequency: "monthly",
      priority: 0.7,
      lastModified: guiaDe(d.slug)?.revisado ?? CATALOGO_ACTUALIZADO,
      images: d.imagen_hero ? [absImg(d.imagen_hero)] : undefined,
    }),
  );

  // 17 slugs de la base todavía arrastran el sufijo de año y `next.config.mjs`
  // los redirige (308) a la versión sin año. Publicarlos tal cual mandaba a
  // Google a rastrear URLs que redirigen; se listan ya normalizados.
  // `lastmod`: ver `fechaDeBlog`. Blog NO usa `CATALOGO_ACTUALIZADO`.
  // Con traducción (`src/content/blog-en`, desde el 10 nov 2026) el artículo
  // sale dos veces, cada una con el par explícito: el slug en inglés es OTRO,
  // así que `bilingual()` (misma ruta en los dos idiomas) no sirve.
  const blogPages: MetadataRoute.Sitemap = blogPosts.flatMap((p) => {
    const es = `${BASE}/blog/${normalizaSlugBlog(p.slug)}`;
    const slugEn = slugEnDe(p.slug);
    const comun = {
      lastModified: fechaDeBlog(p),
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: p.coverImageUrl ? [absImg(p.coverImageUrl)] : undefined,
    };
    if (!slugEn) return [{ url: es, ...comun }];
    const en = `${BASE}${urlBlogEn(slugEn)}`;
    const languages = { "es-MX": es, en, "x-default": es };
    return [
      { url: es, ...comun, alternates: { languages } },
      { url: en, ...comun, priority: 0.7, alternates: { languages } },
    ];
  });

  const paquetePages: MetadataRoute.Sitemap = PAQUETES_DB.flatMap((p) =>
    bilingual(`/paquetes/${p.slug}`, {
      changeFrequency: "monthly",
      priority: 0.7,
      ...CAT,
      images: p.imagen ? [absImg(p.imagen)] : undefined,
    }),
  );

  // Paquetes de evento (Xantolo): solo en español y solo mientras se venden.
  // Pasada la fecha la página se queda con `noindex` y sale de aquí sola.
  const eventoPages: MetadataRoute.Sitemap = paginasDeEventoALaVenta().map((p) => ({
    url: `${BASE}${p.evento!.pagina}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: 0.8,
    images: [absImg(p.imagen)],
  }));

  return [...bilingualStatic, ...enOnlyStatic, ...esOnlyStatic, ...tourPages, ...destinoPages, ...blogPages, ...paquetePages, ...eventoPages];
}
