import { temporadaPorId, type TemporadaFechada } from "./temporadasProximas";
import { estadoAguaDe, temporadaDe, type Temporada } from "./temporada";
import {
  TOURS_DB, esPorPersona, precioDeFecha, rankTour, recogidaDeTour, type Tour,
} from "./tours";
import { PAQUETES_DB, paqueteEnFecha, precioVisible, type Paquete } from "./paquetes";
import { localizePaquete } from "./i18n/paquetes.en";
import { localizeTour } from "./i18n/localize";
import { TIEMPOS_DE_VIAJE, MINUTOS_VALLES_XILITLA, type TiempoDesde } from "./tiemposDeViaje";
import { POZAS_ACCESO } from "./destinos";
import { ANTICIPO_PCT } from "./carrito";
import { GRUPO_MAX } from "./tours";
import { EDAD_GRATIS_HASTA, EDAD_NINO_HASTA, FACTOR_NINO } from "./ninos";
import type { Locale } from "./i18n/config";

/**
 * Las guías de temporada (2 dic 2026, Manolo: «prepara páginas para las
 * próximas temporadas, como vacaciones de diciembre y Semana Santa; además,
 * le vamos a dar mucho más peso a que los LLM nos encuentren»).
 *
 * 🔴 Aquí NO se escribe ni una fecha ni un precio. Todo se DERIVA:
 *  · fechas → `TEMPORADAS` (temporadasProximas.ts), la misma lista del inicio;
 *  · el agua y qué recorridos lucen → `estadoAguaDe` / `temporadaDe`
 *    (temporada.ts), la regla de la franja del río;
 *  · precios → el catálogo en la fecha de la temporada (`precioDeFecha`,
 *    `paqueteEnFecha` + `precioVisible`: el `precio` de un paquete es de la
 *    PAREJA);
 *  · tiempos de viaje → tiemposDeViaje.ts; Las Pozas → `POZAS_ACCESO`;
 *    anticipo, niños y tamaño de grupo → sus constantes.
 * Lo que no existe (temperatura del agua, salidas fijas, horarios festivos de
 * los parajes) no se publica.
 *
 * La usan la página (`components/temporadas/GuiaTemporada.tsx`) y llms.txt
 * (`hechosDeTemporada`), para que las dos digan exactamente lo mismo.
 */

/** Cuándo se revisó por última vez el contenido de estas guías (dateModified, sitemap, «Actualizado el»). */
export const GUIAS_REVISADAS = "2026-12-14";

export type GuiaTemporadaId = "vacaciones-diciembre-2026" | "semana-santa-2027";
export const GUIAS_TEMPORADA: GuiaTemporadaId[] = ["vacaciones-diciembre-2026", "semana-santa-2027"];

/** Cuántos recorridos se recomiendan en cada guía. */
const N_RECOMENDADOS = 6;

export interface TourDeTemporada {
  tour: Tour;
  /** Precio por persona en el primer día de la temporada. */
  precio: number;
  /** El recorrido es de los que `temporada.ts` destaca para esa ventana del año. */
  destacado: boolean;
}

export interface DatosGuiaTemporada {
  id: GuiaTemporadaId;
  temporada: TemporadaFechada & { guia: { es: string; en: string } };
  agua: "caudal" | "turquesa" | "clara";
  /** La ventana del año en que arranca (gancho, matiz y recorridos que lucen). */
  ventana: Temporada;
  tours: TourDeTemporada[];
  /** El recorrido por persona más barato del catálogo en esas fechas. */
  desdeMin: { tour: Tour; precio: number };
  /** Tres días: los del primer paquete cuyo itinerario trae exactamente tres recorridos. */
  itinerario: { paquete: Paquete; dias: { dia: number; tour: Tour; precio: number }[] } | null;
  paquetes: { paquete: Paquete; precio: number }[];
  llegar: TiempoDesde[];
  minutosVallesXilitla: number;
  pozas: typeof POZAS_ACCESO;
  anticipoPct: number;
  grupoMax: number;
  ninos: { gratisHasta: number; ninoHasta: number; pct: number };
  /** Cuántos recorridos recogen en tu hospedaje de Xilitla o Ciudad Valles. */
  recogenEnHospedaje: number;
}

const ymd = (iso: string) => iso.split("-").map(Number) as [number, number, number];

export function datosGuiaTemporada(id: GuiaTemporadaId, locale: Locale): DatosGuiaTemporada {
  const t = temporadaPorId(id);
  if (!t || !t.guia) throw new Error(`guiaTemporada: «${id}» ya no está en TEMPORADAS o no tiene guía`);
  const temporada = t as DatosGuiaTemporada["temporada"];
  const [, mes, dia] = ymd(t.desde);
  const ventana = temporadaDe(mes, dia);
  const fecha = t.desde;

  const porPersona = TOURS_DB.filter((x) => esPorPersona(x));
  const precio = (x: Tour) => precioDeFecha(x, fecha);
  const loc = (x: Tour) => localizeTour(x, locale);

  // Primero los que la ventana del año destaca; después, por ventas reales.
  const destacados = ventana.destaca
    .map((s) => porPersona.find((x) => x.slug === s))
    .filter((x): x is Tour => !!x);
  const resto = porPersona
    .filter((x) => !destacados.includes(x))
    .sort((a, b) => rankTour(a.slug) - rankTour(b.slug));
  const tours = [...destacados, ...resto].slice(0, N_RECOMENDADOS).map((x) => ({
    tour: loc(x),
    precio: precio(x),
    destacado: destacados.includes(x),
  }));

  const barato = [...porPersona].sort((a, b) => precio(a) - precio(b))[0];

  const paqueteTres = PAQUETES_DB.find((p) => p.itinerario.filter((d) => d.tourSlug).length === 3);
  const itinerario = paqueteTres
    ? {
        paquete: localizePaquete(paqueteEnFecha(paqueteTres, fecha), locale),
        dias: paqueteTres.itinerario
          .filter((d) => d.tourSlug)
          .map((d, i) => {
            const x = TOURS_DB.find((y) => y.slug === d.tourSlug);
            return x ? { dia: i + 1, tour: loc(x), precio: precio(x) } : null;
          })
          .filter((x): x is { dia: number; tour: Tour; precio: number } => !!x),
      }
    : null;

  const paquetes = PAQUETES_DB.map((p) => {
    const enFecha = paqueteEnFecha(p, fecha);
    return { paquete: localizePaquete(enFecha, locale), precio: precioVisible(enFecha) };
  });

  return {
    id,
    temporada,
    agua: estadoAguaDe(mes, dia),
    ventana,
    tours,
    desdeMin: { tour: loc(barato), precio: precio(barato) },
    itinerario: itinerario && itinerario.dias.length === 3 ? itinerario : null,
    paquetes,
    llegar: TIEMPOS_DE_VIAJE,
    minutosVallesXilitla: MINUTOS_VALLES_XILITLA,
    pozas: POZAS_ACCESO,
    anticipoPct: ANTICIPO_PCT,
    grupoMax: GRUPO_MAX,
    ninos: { gratisHasta: EDAD_GRATIS_HASTA, ninoHasta: EDAD_NINO_HASTA, pct: Math.round(FACTOR_NINO * 100) },
    recogenEnHospedaje: tours.filter((x) => recogidaDeTour(x.tour).tipo === "hospedaje").length,
  };
}

/** La fecha larga de un día de la temporada: «sábado 19 de diciembre de 2026» / «Saturday, December 19, 2026». */
export function fechaLarga(iso: string, locale: Locale, conDia = false): string {
  const [y, m, d] = ymd(iso);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === "en" ? "en-US" : "es-MX", {
    ...(conDia ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Los martes dentro de la temporada: Las Pozas suele cerrar los martes (`dias_abierto` de su ficha); en temporada alta abre algunos (22 y 29 dic 2026). */
export function martesDeTemporada(t: Pick<TemporadaFechada, "desde" | "hasta">): string[] {
  const [y1, m1, d1] = ymd(t.desde);
  const [y2, m2, d2] = ymd(t.hasta);
  const fin = Date.UTC(y2, m2 - 1, d2);
  const out: string[] = [];
  for (let x = Date.UTC(y1, m1 - 1, d1); x <= fin; x += 86_400_000) {
    if (new Date(x).getUTCDay() === 2) out.push(new Date(x).toISOString().slice(0, 10));
  }
  return out;
}

/** «jueves 25 de marzo» / «Thursday, March 25» (sin año). */
export function fechaSinAnio(iso: string, locale: Locale): string {
  const [y, m, d] = ymd(iso);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === "en" ? "en-US" : "es-MX", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  });
}
