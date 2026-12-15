import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { DESTINOS_DB } from "@/lib/destinos";
import { altFotoDestino } from "@/lib/altImagenes";
import { localizeDestino } from "@/lib/i18n/localize";
import { localePath, type Locale } from "@/lib/i18n/config";

/*
 * Fotos de las páginas de cola larga (12 dic 2026). /desde, /en/from,
 * /tours-en-xilitla, /tours-en-ciudad-valles y /xilitla-o-ciudad-valles eran
 * solo texto: la única foto que tenían era la de la tarjeta del viaje desde la
 * CDMX, igual en todas. Todas las fotos salen del catálogo (destinos, tours y
 * paquetes), nunca de una ruta escrita a mano, para que si cambia la foto de un
 * lugar cambie también aquí.
 */

/** La primera foto que tenga la ficha de un destino. */
export function fotoDestino(slug: string, locale: Locale = "es"): { src: string; alt: string } | null {
  const d = DESTINOS_DB.find((x) => x.slug === slug);
  const src = d ? d.imagen_hero || d.imagen_galeria[0] || "" : "";
  return d && src ? { src, alt: altFotoDestino(d, src, locale) } : null;
}

/**
 * Hero oscuro con la foto de fondo. La foto va tenue y con degradado hacia el
 * negro de la página: el texto sigue siendo crema sobre oscuro, como antes, y
 * la sección siguiente arranca sin corte.
 */
export function HeroConFoto({
  src,
  alt,
  pos,
  className,
  children,
}: {
  src: string;
  alt: string;
  pos?: string;
  className: string;
  children: ReactNode;
}) {
  return (
    // 12 dic (Manolo): la foto acababa en una línea dura y el título de la
    // sección siguiente quedaba pegado. La foto se desvanece con una máscara
    // (sin borde) y el hero deja aire debajo (`mb-*`) antes de lo que sigue.
    <section className={`relative overflow-hidden mb-10 sm:mb-14 ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        priority
        sizes="100vw"
        className="cola-hero-foto object-cover opacity-70"
        style={pos ? { objectPosition: pos } : undefined}
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-negro/80 via-negro/55 to-negro/0" />
      <div className="cola-hero-texto relative">{children}</div>
    </section>
  );
}

/** Foto de arriba de una tarjeta. La tarjeta debe llevar `overflow-hidden`. */
export function FotoDeTarjeta({
  src,
  alt,
  pos,
  sizes = "(max-width: 640px) 100vw, 400px",
  aspecto = "aspect-[4/3]",
}: {
  src: string;
  alt: string;
  pos?: string;
  sizes?: string;
  aspecto?: string;
}) {
  return (
    <div className={`relative ${aspecto} overflow-hidden bg-verde-profundo/30`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className="object-cover"
        style={pos ? { objectPosition: pos } : undefined}
      />
    </div>
  );
}

/** Tira de lugares con foto, cada uno enlaza a su ficha de /destinos. */
export function TiraDestinos({
  slugs,
  locale,
  titulo,
  className = "",
}: {
  slugs: string[];
  locale: Locale;
  titulo: string;
  className?: string;
}) {
  const lugares = slugs
    .map((slug) => {
      const d = DESTINOS_DB.find((x) => x.slug === slug);
      const src = d ? d.imagen_hero || d.imagen_galeria[0] || "" : "";
      return d && src ? { d: localizeDestino(d, locale), src, alt: altFotoDestino(d, src, locale) } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  if (!lugares.length) return null;

  return (
    <div className={className}>
      <h2 className="font-cormorant font-light text-crema text-2xl mb-6">{titulo}</h2>
      <div className={`grid grid-cols-2 gap-3 ${lugares.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
        {lugares.map(({ d, src, alt }) => (
          <Link
            key={d.slug}
            href={localePath(`/destinos/${d.slug}`, locale)}
            prefetch={false}
            className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-white/10"
          >
            <Image
              src={src}
              alt={alt}
              fill
              sizes="(max-width: 768px) 50vw, 260px"
              className="object-cover"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-negro via-negro/40 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3">
              <p className="text-xs text-verde-vivo font-dm mb-1">{d.zona}</p>
              <p className="font-cormorant text-crema text-lg leading-snug group-hover:text-dorado transition-colors">
                {d.nombre}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
