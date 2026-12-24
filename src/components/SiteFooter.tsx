"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DESTINOS_DB } from "@/lib/destinos";
import { localizeDestino } from "@/lib/i18n/localize";
import { asLocale, localePath, type Locale } from "@/lib/i18n/config";
import { CONTACTO } from "@/lib/contacto";
import { CIUDADES_ORIGEN } from "@/lib/ciudadesOrigen";
import { CIUDADES_ORIGEN_EN } from "@/lib/ciudadesOrigenEn";
import { MapPin } from "lucide-react";
import { trackTourEvent } from "@/lib/tourTracker";
import { GOOGLE_MAPS_TOURS_URL } from "@/lib/resenas";
import { IconoInstagram } from "@/components/IconoInstagram";
import { MiniMapaPie } from "@/components/MiniMapaPie";
import { FloatingLeaves } from "@/components/FloatingLeaves";
import { getDict } from "@/lib/i18n/messages";
import { EVENTO_ABRIR_COOKIES } from "@/lib/cookiesPrefs";

/**
 * Pie de página del sitio público. Vive en el shell (no en la home) para que
 * las 43 páginas lo tengan: hasta agosto de 2026 solo existía dentro de
 * `app/page.tsx`, lo que dejaba a /tours, /precios, las 41 fichas de destino y
 * los 36 blogs sin aviso de privacidad, sin contacto y sin enlaces internos
 * (por eso /preguntas-frecuentes era una página huérfana).
 */
export function SiteFooter() {
  const pathname = usePathname();
  const locale: Locale = asLocale(pathname === "/en" || pathname.startsWith("/en/") ? "en" : "es");
  const en = locale === "en";
  const lp = (path: string) => localePath(path, locale);

  // En inglés solo enlazamos las rutas que existen bajo /en; mandar a /en/precios
  // sería mandar a un 404.
  const explora = en
    ? [
        { label: "Book a tour", href: lp("/reservar") },
        { label: "All-inclusive packages", href: lp("/paquetes") },
        { label: "Las Pozas tickets", href: "/en/las-pozas-tickets" },
        // The trip from Mexico City, in English (16 oct 2026).
        { label: "Long-weekend trip from Mexico City", href: "/en/huasteca-potosina-from-mexico-city" },
        { label: "Tours", href: lp("/tours") },
        { label: "Tour prices 2026", href: lp("/precios") },
        { label: "Compare tours and packages", href: lp("/comparar") },
        { label: "Destinations", href: lp("/destinos") },
        { label: "Things to do", href: lp("/experiencias") },
        { label: "About us", href: lp("/nosotros") },
        { label: "Travel guide", href: lp("/info-practica") },
        { label: "FAQ", href: lp("/preguntas-frecuentes") },
        // Traducidas el 10 nov 2026.
        { label: "Things to do in Huasteca Potosina", href: lp("/que-hacer-en-la-huasteca-potosina") },
        { label: "Huasteca Potosina waterfalls", href: "/en/huasteca-potosina-waterfalls" },
        { label: "Christmas & New Year in Huasteca Potosina", href: "/en/huasteca-potosina-christmas-new-year" },
        { label: "Holy Week & Easter in Huasteca Potosina", href: "/en/huasteca-potosina-holy-week-easter" },
        { label: "Where to stay in Huasteca Potosina", href: "/en/where-to-stay-in-huasteca-potosina" },
        { label: "Where is Huasteca Potosina?", href: lp("/sobre-la-huasteca-potosina") },
        { label: "Tours in Xilitla", href: lp("/tours-en-xilitla") },
        { label: "Tours in Ciudad Valles", href: lp("/tours-en-ciudad-valles") },
        { label: "Xilitla or Ciudad Valles? Where to stay", href: lp("/xilitla-o-ciudad-valles") },
        { label: "Group and school trips", href: lp("/grupos") },
        { label: "Private transport and group meals", href: "/en/group-transport-and-meals" },
        { label: "Travel blog", href: lp("/blog") },
        { label: "Sustainability", href: lp("/sustentabilidad-y-conservacion") },
      ]
    : [
        // El pie inglés enlazaba Tours y Paquetes desde el principio; el español
        // no, y son las dos páginas que más lo necesitan (/tours en posición
        // 18,7 y /paquetes en 14,5). Multiplicado por las ~190 páginas del
        // sitio son ~380 enlaces internos con ancla descriptiva que no existían.
        // Las anclas dicen de qué va el destino a propósito: "Tours" a secas no
        // le enseña nada a Google ni al lector.
        { label: "Reservar un tour", href: "/reservar" },
        { label: "Tours en la Huasteca Potosina", href: "/tours" },
        { label: "Paquetes todo incluido con hotel", href: "/paquetes" },
        // Venta de boletos del Jardín Edward James (7 dic 2026): el ancla es la búsqueda.
        { label: "Boletos Las Pozas (Jardín Edward James)", href: "/boletos-jardin-edward-james" },
        // El viaje grupal desde CDMX (16 oct 2026): sin esto solo lo enlazaban
        // el inicio y /paquetes. El ancla es como lo busca la gente.
        { label: "Viaje a la Huasteca desde CDMX", href: "/viaje-cdmx-xilitla" },
        { label: "Cómo llegar desde CDMX", href: "/desde/cdmx" },
        { label: "Precios de los tours 2026", href: "/precios" },
        { label: "Comparar tours y paquetes", href: "/comparar" },
        // Escuelas, empresas y agencias: se cotizan aparte, no pasan por el
        // motor de reservas. Entra al pie para que no nazca huérfana.
        { label: "Viajes de grupo y escolares", href: "/grupos" },
        // Transporte, guías y comida para grupos, sueltos (12 nov 2026).
        { label: "Transporte privado y comida para grupos", href: "/transporte-y-alimentos-para-grupos" },
        // Existía la landing de Ciudad Valles —donde operan los competidores—
        // y no la de Xilitla, que es donde está la empresa y el hotel.
        { label: "Tours y paquetes en Xilitla", href: "/tours-en-xilitla" },
        // Publicada y en cero clics y cero impresiones en cuatro meses: nada
        // del sitio la enlazaba.
        { label: "¿Xilitla o Ciudad Valles? Dónde hospedarte", href: "/xilitla-o-ciudad-valles" },
        { label: "Preguntas frecuentes", href: "/preguntas-frecuentes" },
        { label: "Qué hacer en la Huasteca", href: "/que-hacer-en-la-huasteca-potosina" },
        { label: "Cascadas de la Huasteca Potosina", href: "/cascadas-de-la-huasteca-potosina" },
        // Guías de temporada alta (2 dic 2026).
        { label: "Vacaciones de diciembre en la Huasteca", href: "/vacaciones-de-diciembre-huasteca-potosina" },
        { label: "Semana Santa en la Huasteca Potosina", href: "/semana-santa-huasteca-potosina" },
        { label: "Dónde hospedarse en la Huasteca Potosina", href: "/donde-hospedarse-en-la-huasteca-potosina" },
        { label: "Tours en Ciudad Valles", href: "/tours-en-ciudad-valles" },
        { label: "Cómo llegar a la Huasteca Potosina", href: "/info-practica" },
        { label: "¿Qué tour es para mí?", href: "/recomendar" },
        // 🔴 Entra el 7 oct 2026. Ese día se quitó del inicio el bloque que
        // regalaba la guía PDF a cambio del correo (decisión de Manolo: que solo
        // el recomendador junte correos), y con él se fue la única entrada a
        // /guia que había en una página que la gente visita: ni el menú ni el
        // pie la enlazaban. Sin esto, `public/guia-huasteca-potosina.pdf`
        // quedaba inalcanzable salvo desde /experiencias.
        { label: "Guía gratuita de la Huasteca Potosina", href: "/guia" },
        { label: "Blog", href: "/blog" },
        { label: "Sobre la Huasteca", href: "/sobre-la-huasteca-potosina" },
        { label: "Sustentabilidad", href: "/sustentabilidad-y-conservacion" },
      ];

  const legales = en
    ? [
        // `lp()` y no "/contacto" a secas: sin el prefijo, el pie del sitio
        // inglés devolvía al visitante al sitio español justo en la página
        // donde iba a escribir.
        { label: "Contact", href: lp("/contacto") },
        { label: "Press room", href: "/en/press" },
        // Las legales en inglés existen desde el 10 nov 2026 (traducción de
        // cortesía; manda la versión en español, y cada una lo dice arriba).
        { label: "Terms and conditions", href: lp("/terminos") },
        { label: "Cancellation policy", href: lp("/politica-de-cancelacion") },
        { label: "Privacy Policy", href: lp("/aviso-de-privacidad") },
        { label: "Photo credits", href: lp("/creditos") },
      ]
    : [
        { label: "Contacto", href: "/contacto" },
        { label: "Términos y condiciones", href: "/terminos" },
        { label: "Política de cancelación", href: "/politica-de-cancelacion" },
        { label: "Aviso de Privacidad", href: "/aviso-de-privacidad" },
        { label: "Créditos de fotos", href: "/creditos" },
      ];

  // 🔴 Todos los <Link> de aquí van con `prefetch={false}`. Las páginas son
  // dinámicas (el idioma se lee con headers()), así que cada precarga es un
  // render completo en el servidor; el pie trae ~25 enlaces que se precargaban
  // solos en cuanto asomaba, y la auditoría externa (oct 2026) vio 503 justo
  // en esas precargas (/tours?_rsc=…). Al hacer clic la página carga igual. El
  // menú (Navbar) sí conserva su precarga: ahí sí se navega.
  return (
    <footer className="relative bg-verde-profundo border-t border-white/8 py-16 px-6 overflow-hidden">
      <FloatingLeaves count={16} />
      <div className="relative z-10 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          <div>
            {/* Logo «versión E» apilado, reverso (fondo verde), 11 nov 2026. Antes
                era el nombre escrito con la fuente. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/huasteca-potosina-tours-reverso.svg" alt="Huasteca Potosina Tours" width={516} height={382} loading="lazy" className="mb-5 w-40 h-auto" />
            <p className="text-crema/75 text-xs font-dm leading-relaxed mb-4">
              {en
                ? "Local tour operator with departures from Ciudad Valles and Xilitla, San Luis Potosí. Our own hotel and restaurant in Xilitla, NOM-09 certified guides, daily departures."
                : "Operadora local con salidas desde Ciudad Valles y Xilitla, San Luis Potosí. Hotel y restaurante propios en Xilitla, guías certificados NOM-09, salidas todos los días."}
            </p>
            <a
              href={CONTACTO.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xs text-lima hover:text-crema transition-colors font-dm mb-2"
            >
              WhatsApp: {CONTACTO.telefonoDisplay}
            </a>
            <a
              href={`mailto:${CONTACTO.email}`}
              className="block text-xs text-crema/75 hover:text-crema transition-colors font-dm"
            >
              {CONTACTO.email}
            </a>
            {/* El Instagram de la empresa, la dirección y el mapa (Manolo, 23 dic
                2026: «ya puedes poner el ig… y dirección con un mini mapa»). */}
            <a
              href={CONTACTO.instagram}
              onClick={() => trackTourEvent("INSTAGRAM_CLICK", { origen: "pie" })}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2.5 font-dm text-sm text-crema/85 transition-colors hover:text-crema"
            >
              <IconoInstagram className="h-5 w-5 shrink-0 text-lima" />
              @huasteca_potosina_tours_
            </a>
            <a
              href={GOOGLE_MAPS_TOURS_URL}
              onClick={() => trackTourEvent("MAPA_PIE_CLICK", { origen: "pie" })}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-4 mt-1 flex max-w-[320px] items-start gap-2.5 font-dm text-sm leading-relaxed text-crema/85 transition-colors hover:text-crema"
            >
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-lima" aria-hidden="true" />
              {CONTACTO.direccion}
            </a>
            <MiniMapaPie en={en} />
          </div>

          <div>
            <h3 className="text-[10px] tracking-[3px] uppercase text-crema/70 font-dm mb-5">
              {en ? "Destinations" : "Destinos"}
            </h3>
            <ul className="space-y-3">
              {DESTINOS_DB.slice(0, 4).map((base) => {
                const d = localizeDestino(base, locale);
                return (
                  <li key={d.slug}>
                    <Link
                      href={lp(`/destinos/${d.slug}`)}
                      prefetch={false}
                      className="text-crema/55 hover:text-crema text-sm font-dm transition-colors flex items-center gap-2"
                    >
                      <span className="text-lima text-xs" aria-hidden="true">→</span>
                      {d.nombre}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="text-[10px] tracking-[3px] uppercase text-crema/70 font-dm mb-5">
              {en ? "Explore" : "Explora"}
            </h3>
            <ul className="space-y-3">
              {explora.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="text-crema/55 hover:text-crema text-sm font-dm transition-colors flex items-center gap-2"
                  >
                    <span className="text-lima text-xs" aria-hidden="true">→</span>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[10px] tracking-[3px] uppercase text-crema/70 font-dm mb-5">
              {en ? "Company" : "Empresa"}
            </h3>
            <ul className="space-y-3 mb-6">
              {legales.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="text-crema/55 hover:text-crema text-sm font-dm transition-colors flex items-center gap-2"
                  >
                    <span className="text-lima text-xs" aria-hidden="true">→</span>
                    {link.label}
                  </Link>
                </li>
              ))}
              {/* Sin esto, quien ya eligió no tenía forma de cambiar de opinión:
                  el aviso sólo sale la primera vez. */}
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_COOKIES))}
                  className="text-crema/55 hover:text-crema text-sm font-dm transition-colors flex items-center gap-2 text-left"
                >
                  <span className="text-lima text-xs" aria-hidden="true">→</span>
                  {getDict(locale).cookies.enlacePie}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Landings de origen. Sin enlaces internos son páginas huérfanas: el
            sitemap las declara, pero nada del sitio las respalda. El bloque se
            pintaba SOLO en inglés, así que eso era exactamente lo que les
            pasaba a /desde/cdmx y /desde/monterrey: cero enlaces internos, y
            Monterrey ya estaba en posición 5,81 sin ningún apoyo. */}
        <div className="border-t border-white/8 pt-8 pb-8 mb-2">
          <h3 className="text-[10px] tracking-[3px] uppercase text-crema/70 font-dm mb-4">
            {en ? "Traveling from" : "Viajando desde"}
          </h3>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {(en
              ? CIUDADES_ORIGEN_EN.map((c) => ({
                  slug: c.slug,
                  href: `/en/from/${c.slug}`,
                  label: c.nombre,
                }))
              : CIUDADES_ORIGEN.map((c) => ({
                  slug: c.slug,
                  href: `/desde/${c.slug}`,
                  // Ancla descriptiva, no el nombre pelado: es la frase que se
                  // busca ("la huasteca potosina desde cdmx").
                  label: `La Huasteca Potosina desde ${c.nombre}`,
                }))
            ).map((c) => (
              <li key={c.slug}>
                <Link
                  href={c.href}
                  prefetch={false}
                  className="text-crema/55 hover:text-crema text-sm font-dm transition-colors flex items-center gap-2"
                >
                  <span className="text-lima text-xs" aria-hidden="true">→</span>
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-white/8 pt-8 flex flex-col md:flex-row justify-between items-center gap-3 text-xs text-crema/70 font-dm tracking-wide">
          <span>
            © {new Date().getFullYear()} {CONTACTO.nombreComercial} ·{" "}
            {en ? "All rights reserved" : "Todos los derechos reservados"}
          </span>
          <span>{CONTACTO.ubicacionCorta}</span>
        </div>
      </div>
    </footer>
  );
}
