/** @type {import('next').NextConfig} */
/**
 * La política de contenido (13 nov 2026). Compatible con las páginas en caché
 * (ISR): un nonce obligaría a armar cada página en cada visita, así que los
 * scripts en línea de Next, GA4 y Clarity van con 'unsafe-inline' y lo que se
 * cierra es DE DÓNDE se carga todo lo demás. Orígenes sacados del código:
 * GA4/GTM, Clarity (+ c.bing.com), Stripe (js, api, hooks, m.stripe.network),
 * mapas de Google y YouTube en iframes, OSRM del planeador, Google Fonts en los
 * PDF del panel (ventanas nuevas heredan esta política). Imágenes de cualquier
 * https: las portadas del blog vienen de la base.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://*.clarity.ms https://js.stripe.com https://*.js.stripe.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com https://api.stripe.com https://*.stripe.com https://*.stripe.network https://router.project-osrm.org",
  "frame-src 'self' https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://www.google.com https://www.youtube.com https://www.youtube-nocookie.com https://www.googletagmanager.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
  "report-uri /api/csp-report",
].join("; ");

const nextConfig = {
  // `src/instrumentation.ts`: el reloj de los recordatorios de seguimiento (3 nov 2026).
  experimental: {
    instrumentationHook: true,
    // El PDF del panel (27 nov 2026): react-pdf se carga tal cual en el servidor,
    // sin pasar por el empaquetador (trae su motor de acomodo en WebAssembly).
    serverComponentsExternalPackages: ["@react-pdf/renderer"],
  },
  transpilePackages: ["leaflet", "react-leaflet"],
  compress: true,
  images: {
    // AVIF/WebP reducen peso de imágenes ~30-50% → mejor LCP (factor de ranking).
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    remotePatterns: [
      { protocol: 'https', hostname: '**.unsplash.com' },
      { protocol: 'https', hostname: '**.githubusercontent.com' },
    ],
  },
  async headers() {
    return [
      {
        // Cabeceras de seguridad/rendimiento para todo el sitio.
        source: "/:path*",
        headers: [
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "origin-when-cross-origin" },
          // ── Seguridad (13 nov 2026, auditoría: «añade HSTS y CSP») ──
          // HSTS: el navegador ya nunca entra por http. Un año y subdominios
          // (revisado con dig: solo existe www; el correo es MX, no web). Sin
          // preload: esa lista no tiene marcha atrás rápida.
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: 'camera=(), microphone=(), geolocation=(self), payment=(self "https://js.stripe.com")' },
          // CSP: lo que la página puede cargar. Sale en «solo reporte» mientras
          // no se vean los reportes de producción (/api/csp-report, en los logs
          // de Railway): un origen olvidado bloquearía el pago de Stripe. Con la
          // variable CSP_APLICAR=1 al construir, se aplica de verdad.
          { key: process.env.CSP_APLICAR === "1" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only", value: CSP },
        ],
      },
      {
        // Caché agresiva e inmutable para imágenes estáticas (1 año).
        source: "/imagenes/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Video del hero: pesa 2–4 MB, que no se vuelva a bajar en cada
        // visita. Inmutable porque el nombre lleva versión (-v2, -v3…): un video
        // nuevo se sube con otro nombre, nunca encima (ver HeroVideo.tsx).
        source: "/video/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Vídeos de portada: pesan 1-3 MB y hoy se servían con `max-age=0`, así
        // que cada visita del mismo teléfono se los volvía a bajar.
        //
        // 🔴 Inmutable porque el nombre lleva versión (`-v1`): un vídeo nuevo se
        // sube con otro nombre, NUNCA encima del anterior. Sobrescribir dejaría
        // a quien ya visitó el sitio viendo el viejo durante un año — es el
        // mismo problema que ya pasó con las imágenes de next/image.
        source: "/videos/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Caché para logos y favicon.
        source: "/logos/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
  // Cada tour en Markdown para asistentes de IA (4 dic 2026): /tours/<slug>.md
  // la sirve src/app/tours/[slug]/md/route.ts. Es la convención de llms.txt
  // (la misma URL de la página, terminada en .md).
  async rewrites() {
    return [
      { source: "/tours/:slug.md", destination: "/tours/:slug/md" },
      { source: "/en/tours/:slug.md", destination: "/en/tours/:slug/md" },
    ];
  },
  async redirects() {
    return [
      // ── Paquetes al checkout del carrito (13 nov 2026) ──────────────────
      // «Pasa los paquetes al mismo checkout que los tours»: la página vieja
      // de pago de paquetes manda al carrito con el paquete. Con `?recuperar`
      // (enlaces de correos de rescate ya enviados) se queda la vieja, que
      // sigue sabiendo restaurar su carrito.
      {
        source: "/reservar-paquete/:slug",
        missing: [{ type: "query", key: "recuperar" }],
        destination: "/reservar/carrito?paquete=:slug",
        permanent: false,
      },
      {
        source: "/en/reservar-paquete/:slug",
        missing: [{ type: "query", key: "recuperar" }],
        destination: "/en/reservar/carrito?paquete=:slug",
        permanent: false,
      },
      // ── Ligas cortas de la campaña del curso ────────────────────────────
      // Van a mano en mensajes de WhatsApp y en 26 correos: /taller se teclea
      // y se dicta mucho mejor que /curso/webinar. Son redirects y no
      // rewrites a propósito: el navbar del sitio se apaga con
      // `pathname.startsWith("/curso")`, y con un rewrite la URL seguiría
      // siendo /taller, así que el navbar volvería a aparecer encima del
      // embudo.
      { source: "/taller", destination: "/curso/webinar", permanent: false },
      { source: "/calculadora", destination: "/curso/calculadora", permanent: false },

      // El cuaderno de la noche 1 estuvo unas horas colgado en su ruta
      // estática, que Next sirve sin pasar por ningún código: por ahí no había
      // nada que contar. Ahora vive en /curso/workbook/1, que sí anota la
      // descarga. Este redirect existe por si esa primera liga alcanzó a
      // salir a algún lado.
      { source: "/curso/workbook-noche-1.pdf", destination: "/curso/workbook/1", permanent: false },

      // ── Paquetes viejos → paquetes por tipo de viajero ───────────────────
      // El 10 sep 2026 los tres paquetes dejaron de ordenarse por duración
      // (aventura / completo / gran-huasteca) y pasaron a ordenarse por quién
      // viaja. Sus direcciones llevaban meses indexadas y salían en enlaces de
      // WhatsApp y correos, así que se redirigen al equivalente más cercano en
      // vez de dejarlas en 404. Permanentes (301) porque no van a volver.
      // El emparejamiento lo fijó Manolo el 11 sep: Gran Huasteca es hoy la
      // Odisea, y el Completo es Tu Huasteca. No se deduce del código.
      // ── 24 sep 2026: catálogo nuevo ──────────────────────────────────────
      // El Familiar pasa a llamarse Gran Huasteca, "Aventura Extrema" se
      // convierte en "Paquete Aventura" y "Tu Huasteca" se retira. Las
      // redirecciones viejas de `gran-huasteca` y `aventura` SE QUITAN porque
      // esas direcciones ya tienen dueño: si se dejaran, los paquetes serían
      // inalcanzables, porque las redirecciones se evalúan antes que las
      // páginas y nada avisa de ello.
      // El viaje de septiembre (16-19 sep 2026) fue el primero desde CDMX; su
      // lugar lo toma la salida mensual. Conserva lo que traía de Google.
      { source: "/viaje-septiembre",             destination: "/viaje-cdmx-xilitla",          permanent: true },
      { source: "/en/viaje-septiembre",          destination: "/viaje-cdmx-xilitla",          permanent: true },
      // La dirección corta del cartel de grupos de Facebook y WhatsApp (16 oct
      // 2026): se dicta y se teclea fácil, y deja en GA4 de dónde vino la visita.
      // Temporal a propósito: la página que cuenta para Google es la del viaje.
      { source: "/cdmx", destination: "/viaje-cdmx-xilitla?utm_source=cartel&utm_medium=grupos&utm_campaign=viaje-cdmx", permanent: false },
      { source: "/paquetes/completo",            destination: "/paquetes/gran-huasteca",      permanent: true },
      { source: "/en/paquetes/completo",         destination: "/en/paquetes/gran-huasteca",   permanent: true },
      { source: "/paquetes/familiar",            destination: "/paquetes/gran-huasteca",      permanent: true },
      { source: "/en/paquetes/familiar",         destination: "/en/paquetes/gran-huasteca",   permanent: true },
      { source: "/paquetes/aventura-extrema",    destination: "/paquetes/aventura",           permanent: true },
      { source: "/en/paquetes/aventura-extrema", destination: "/en/paquetes/aventura",        permanent: true },
      // La Luna de Miel se retiró el 24 sep 2026. Para quien la buscaba, el
      // paquete de pareja del catálogo es la Inmersión Huasteca (3 días).
      { source: "/paquetes/luna-de-miel",        destination: "/paquetes/inmersion-huasteca",    permanent: true },
      { source: "/en/paquetes/luna-de-miel",     destination: "/en/paquetes/inmersion-huasteca", permanent: true },
      // Dos recorridos retirados del catálogo el 29 oct 2026 (Manolo). El buceo
      // manda a la página del lugar; el de fotos, al catálogo.
      { source: "/tours/buceo-media-luna",           destination: "/destinos/laguna-media-luna",    permanent: true },
      { source: "/en/tours/buceo-media-luna",        destination: "/en/destinos/laguna-media-luna", permanent: true },
      { source: "/tours/huasteca-instagrameable",    destination: "/tours",                         permanent: true },
      { source: "/en/tours/huasteca-instagrameable", destination: "/en/tours",                      permanent: true },
      // "Tu Huasteca" se retiró: el que más se le parece es el Odisea.
      { source: "/paquetes/tu-huasteca",         destination: "/paquetes/odisea-huasteca",    permanent: true },
      { source: "/en/paquetes/tu-huasteca",      destination: "/en/paquetes/odisea-huasteca", permanent: true },

      // ── Apex sin www → www ───────────────────────────────────────────────
      // Todo el sitio se declara canónico en `www` (canonical, hreflang y
      // sitemap), así que el apex NO debe servir una segunda copia: redirige.
      //
      // Hasta el 16 ago 2026 el apex apuntaba al redireccionador de URL de
      // Namecheap (192.64.119.2), que SOLO habla HTTP: en el puerto 443 no
      // había nada escuchando y `connect` daba timeout. Como Chrome y Safari
      // prueban HTTPS primero, quien tecleaba "huasteca-potosina.com" a secas
      // veía una página colgada, y cualquier enlace al apex moría ahí.
      //
      // Este redirect solo entra en juego cuando el apex apunte a Railway
      // (registro ALIAS en Namecheap + el dominio dado de alta en Railway).
      // Mientras tanto es inofensivo: nadie llega con ese Host.
      {
        source: "/:path*",
        has: [{ type: "host", value: "huasteca-potosina.com" }],
        destination: "https://www.huasteca-potosina.com/:path*",
        permanent: true,
      },

      // ── Tour slug fixes ──────────────────────────────────────────────────
      { source: "/tours/ruta-surrealista",  destination: "/tours/ruta-surrealista-edward-james",    permanent: true },
      { source: "/tours/paraiso-escalonado",destination: "/tours/paraiso-escalonado-minas-micos",   permanent: true },
      { source: "/tours/ruta-acuatica",     destination: "/tours/ruta-acuatica-puente-de-dios",     permanent: true },

      // ── Blog: redirige URLs con año (/blog/slug-2026 → /blog/slug) ──────
      // Patrones genéricos para cualquier año 202x o 203x
      {
        source: "/blog/:slug(.*)-2026",
        destination: "/blog/:slug",
        permanent: true,
      },
      {
        source: "/blog/:slug(.*)-2025",
        destination: "/blog/:slug",
        permanent: true,
      },
      {
        source: "/blog/:slug(.*)-2027",
        destination: "/blog/:slug",
        permanent: true,
      },
      // Slugs publicados específicos (por si el patrón genérico no captura)
      { source: "/blog/comida-tipica-la-historia-detras-del-zacahuil-el-platillo-gi-2026",     destination: "/blog/comida-tipica-la-historia-detras-del-zacahuil-el-platillo-gi",     permanent: true },
      { source: "/blog/restaurantes-en-xilitla-gastronomia-potosina-los-mejores-pla-2026",     destination: "/blog/restaurantes-en-xilitla-gastronomia-potosina-los-mejores-pla",     permanent: true },
      { source: "/blog/itinerario-xilitla-itinerario-perfecto-de-3-dias-en-xilitla-2026",      destination: "/blog/itinerario-xilitla-itinerario-perfecto-de-3-dias-en-xilitla",      permanent: true },
      { source: "/blog/xilitla-con-ninos-actividades-para-ninos-en-xilitla-viajando-2026",     destination: "/blog/xilitla-con-ninos-actividades-para-ninos-en-xilitla-viajando",     permanent: true },
      { source: "/blog/opiniones-resena-lo-que-dicen-nuestros-huespedes-de-paraiso-2026",      destination: "/blog/opiniones-resena-lo-que-dicen-nuestros-huespedes-de-paraiso",      permanent: true },

      // ── Blog: URLs viejas que Google sigue mostrando ─────────────────────
      // Search Console (9 ago–8 nov 2026): esta URL daba 404 y aun así salía
      // 651 veces en el puesto 2.2. Es el artículo #1 del sitio con otro slug.
      { source: "/blog/mejor-epoca-visitar-la-huasteca-potosina", destination: "/blog/mejor-epoca-para-visitar-la-huasteca-potosina", permanent: true },
    ];
  },
};

export default nextConfig;
