// Solo servidor. El calendario de salidas abiertas (/reservar/calendario, 22 dic
// 2026): por día, los recorridos que YA tienen reservas y todavía tienen lugar,
// para que el visitante vea a cuál se puede unir. Lo que se enseña es solo una
// cuenta de personas: ni nombres ni nada de quién reservó.
import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";
import { ocupacionAbierta } from "./cupoTour";
import { TOURS_DB, salidaCorta, tourDurTexto, tourEnFecha, partesRecogida, etiquetaUnidad, type Tour } from "./tours";
import { localizeTour } from "./i18n/localize";
import { codigoDeTour, colorDeTour } from "./admin/coloresTour";
import type { Locale } from "./i18n/config";

/** Lo que pinta el calendario de una salida. Serializable: va al componente cliente. */
export interface SalidaAbiertaVista {
  fecha: string;
  slug: string;
  nombre: string;
  codigo: string;
  color: string;
  foto: string;
  /** Personas con reserva. */
  van: number;
  /** Lugares libres (ya descontados los apartados que siguen corriendo). */
  quedan: number;
  precio: number;
  unidad: string;
  duracion: string;
  hora: string | null;
  recogida: string;
  /** El cargo que se ahorra una pareja al unirse en vez de abrir la salida; 0 si el tour no lo lleva. */
  ahorroPareja: number;
}

/**
 * Las salidas que el equipo marcó en «Salidas del día» como privadas o
 * canceladas: aunque tengan gente, nadie más se puede unir. La clave de un
 * recorrido del catálogo es «AAAA-MM-DD|slug» (`claveDeSalida`).
 */
async function salidasNoUnibles(desde: string, hasta: string): Promise<Set<string>> {
  const filas = await prisma.salida.findMany({
    where: { fecha: { gte: desde, lte: hasta }, OR: [{ tipo: "privada" }, { estado: "cancelada" }] },
    select: { fecha: true, tourSlug: true },
  });
  return new Set(filas.map((f) => `${f.fecha}|${f.tourSlug}`));
}

export async function salidasAbiertasEntre(desde: string, hasta: string, locale: Locale): Promise<SalidaAbiertaVista[]> {
  const en = locale === "en";
  const [abiertas, cerradas] = await Promise.all([ocupacionAbierta(desde, hasta), salidasNoUnibles(desde, hasta)]);
  const porSlug = new Map<string, Tour>(TOURS_DB.map((t) => [t.slug, t]));
  return abiertas.flatMap((a) => {
    const base = porSlug.get(a.slug);
    if (!base || cerradas.has(`${a.fecha}|${a.slug}`)) return [];
    const t = localizeTour(tourEnFecha(base, a.fecha), locale);
    return [{
      fecha: a.fecha,
      slug: a.slug,
      nombre: t.nombreCorto || t.nombre,
      codigo: codigoDeTour(a.slug),
      color: colorDeTour(a.slug),
      foto: t.imagen_hero,
      van: a.van,
      quedan: a.quedan,
      precio: t.precio,
      unidad: etiquetaUnidad(t, en),
      duracion: tourDurTexto(t, " h"),
      hora: salidaCorta(t, en),
      recogida: partesRecogida(t, en).lugar,
      ahorroPareja: t.cargoSalidaPrivada ?? 0,
    }];
  });
}

/** De mañana a seis meses: el mismo horizonte que el calendario de la ficha. */
export const DIAS_HORIZONTE = 183;

/** La consulta con caché de 5 minutos, compartida por el calendario y el buscador del inicio. */
export const salidasCacheadas = unstable_cache(
  (desde: string, hasta: string, locale: "es" | "en") => salidasAbiertasEntre(desde, hasta, locale),
  ["salidas-abiertas"],
  { revalidate: 300 },
);
