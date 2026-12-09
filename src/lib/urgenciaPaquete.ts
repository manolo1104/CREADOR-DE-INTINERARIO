/**
 * Las señales de urgencia y escasez de la ficha de un paquete (8 dic 2026).
 *
 * 🔴 Regla: aquí no se inventa nada. Cada frase sale de un dato que ya existe:
 *  · las fechas llenas o casi llenas → `/api/tours/disponibilidad`, la misma
 *    cuenta que pinta el calendario y que vuelve a revisar el cobro;
 *  · la temporada alta que viene → `temporadasProximas.ts`, con sus fechas.
 * Si no hay dato (la base no contestó, no hay nada lleno, no viene temporada),
 * la señal NO se pinta. Nada de relojes que se reinician ni «3 personas viendo».
 *
 * La API nunca dice cuántas personas van un día, solo el estado; esto cuenta
 * DÍAS por estado, que es lo mismo que ya se ve en el calendario.
 */
import type { EstadoDia } from "./cupoTour";
import { TEMPORADAS, fechasDeTemporada, type TemporadaFechada } from "./temporadasProximas";

/** Hasta dónde se mira hacia adelante para decir «en los próximos N días». */
export const VENTANA_DIAS = 45;
/** Con cuánta anticipación se empieza a anunciar una temporada alta. */
export const AVISO_TEMPORADA_DIAS = 75;

const DIA = 86_400_000;
const n = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d) / DIA; };
const iso = (dias: number) => new Date(dias * DIA).toISOString().slice(0, 10);

/** Un día en el que una pareja ya no puede reservar el paquete. */
const SIN_LUGAR: ReadonlySet<EstadoDia> = new Set<EstadoDia>(["sin-cupo", "no-cabe"]);

export interface CuentaFechas { sinLugar: number; casiLlenas: number; dias: number }

/** Cuántos días de `desde` a `hasta` (incluidos) están llenos o casi llenos. */
export function contarFechas(dias: Record<string, EstadoDia>, desde: string, hasta: string): CuentaFechas {
  let sinLugar = 0, casiLlenas = 0, total = 0;
  for (let d = n(desde); d <= n(hasta); d++) {
    const e = dias[iso(d)];
    if (!e) continue;
    total++;
    if (SIN_LUGAR.has(e)) sinLugar++;
    else if (e === "casi-lleno") casiLlenas++;
  }
  return { sinLugar, casiLlenas, dias: total };
}

export interface TemporadaUrgencia {
  temporada: TemporadaFechada;
  enCurso: boolean;
  /** Días que faltan para que empiece (0 si ya empezó). */
  faltan: number;
}

/** La temporada alta en curso o la siguiente, si empieza pronto. */
export function temporadaCercana(hoy: string): TemporadaUrgencia | null {
  const h = n(hoy);
  const t = TEMPORADAS
    .filter((x) => n(x.hasta) >= h)
    .sort((a, b) => n(a.desde) - n(b.desde))[0];
  if (!t) return null;
  const faltan = Math.max(0, n(t.desde) - h);
  if (faltan > AVISO_TEMPORADA_DIAS) return null;
  return { temporada: t, enCurso: faltan === 0, faltan };
}

export interface Senal { id: "temporada" | "fechas" | "apartado"; fuerte: string; texto: string }

/**
 * Las frases que se pintan, en orden. `dias` = lo que contestó la API (vacío
 * si falló: entonces solo salen las que no dependen de la base).
 */
export function senalesDePaquete(dias: Record<string, EstadoDia>, hoy: string, locale: "es" | "en"): Senal[] {
  const en = locale === "en";
  const out: Senal[] = [];
  const pl = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;

  const tc = temporadaCercana(hoy);
  if (tc) {
    const t = tc.temporada;
    const desde = tc.enCurso ? hoy : t.desde;
    const c = contarFechas(dias, desde, t.hasta);
    const llenas = c.sinLugar + c.casiLlenas;
    const cuando = tc.enCurso
      ? (en ? "happening now" : "en curso")
      : (en ? `starts in ${pl(tc.faltan, "day", "days")}` : `faltan ${pl(tc.faltan, "día", "días")}`);
    const detalle = llenas > 0
      ? (en
        ? `${pl(llenas, "date is", "dates are")} already full or nearly full.`
        : `${pl(llenas, "fecha ya está llena o casi llena", "fechas ya están llenas o casi llenas")}.`)
      : (en
        ? (t.afluencia === "muy-alta" ? "The busiest weeks of the year: these dates go first." : "A busy stretch: these dates go first.")
        : (t.afluencia === "muy-alta" ? "Son las semanas de más demanda del año: estas fechas se van primero." : "Son días de mucha demanda: estas fechas se van primero."));
    out.push({
      id: "temporada",
      fuerte: `${t.nombre[locale]} (${fechasDeTemporada(t, locale)}): ${cuando}.`,
      texto: detalle,
    });
  }

  const c = contarFechas(dias, hoy, iso(n(hoy) + VENTANA_DIAS));
  if (c.sinLugar + c.casiLlenas > 0) {
    const partes: string[] = [];
    if (c.sinLugar) partes.push(en ? pl(c.sinLugar, "date with no room left", "dates with no room left") : pl(c.sinLugar, "fecha ya sin lugar", "fechas ya sin lugar"));
    if (c.casiLlenas) partes.push(en ? pl(c.casiLlenas, "almost full", "almost full") : pl(c.casiLlenas, "casi llena", "casi llenas"));
    out.push({
      id: "fechas",
      fuerte: en ? `Next ${VENTANA_DIAS} days:` : `Próximos ${VENTANA_DIAS} días:`,
      texto: `${partes.join(en ? " and " : " y ")}.`,
    });
  }

  out.push({
    id: "apartado",
    fuerte: en ? "Your date isn't held until you pay the deposit." : "Tu fecha no queda apartada hasta que pagas el anticipo.",
    texto: en ? "Until then, it stays open to other travelers." : "Mientras tanto sigue abierta para otros viajeros.",
  });
  return out;
}
