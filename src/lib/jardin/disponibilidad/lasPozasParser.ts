/**
 * Lectura del sistema oficial de apartados de Las Pozas
 * (boletos.laspozasxilitla.org.mx/guest, Laravel + Livewire v2). Funciones
 * puras: reciben el texto que contestó el sitio y sacan lo que nos sirve.
 *
 * Lo que se vio el 27 nov 2026:
 *  · Las FECHAS abiertas vienen en el HTML de la página (`availableDays` dentro
 *    de `wire:initial-data`), ventana de 60 días, sin martes.
 *  · Los HORARIOS con cupo no vienen en el HTML: el navegador los pide al
 *    tocar una fecha con un POST interno de Livewire (`syncInput` de
 *    `selectedDay`). Contesta `availableHours: [{id, time, available, english_guides}]`.
 *
 * 🔴 Solo lectura. Nunca se envía el formulario de apartado ni se resuelve un
 * CAPTCHA: si el sitio pide uno, se marca falla y se usa el calendario manual.
 */
import { ErrorSync, type HorarioJardin } from "./tipos";

export interface SesionLivewire {
  /** Token CSRF que el sitio pone en la página. */
  token: string;
  /** El estado inicial del componente, tal cual: se manda de vuelta con cada clic. */
  fingerprint: Record<string, unknown>;
  serverMemo: Record<string, unknown>;
  /** Fechas abiertas (YYYY-MM-DD), ordenadas. */
  fechas: string[];
}

const decodificarHtml = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** ¿La respuesta es una página de CAPTCHA o de reto anti-bots (SiteGround, Cloudflare…)? */
export function pareceCaptcha(status: number, cuerpo: string): boolean {
  if (status === 202 || status === 429) return true;
  const t = cuerpo.slice(0, 20_000).toLowerCase();
  return /sgcaptcha|captcha|cf-challenge|challenge-platform|are you a robot|verify you are human/.test(t);
}

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Saca token, estado del componente y fechas abiertas del HTML de /guest. */
export function extraerSesion(html: string): SesionLivewire {
  const m = html.match(/wire:initial-data="([^"]+)"/);
  if (!m) throw new ErrorSync(pareceCaptcha(200, html) ? "captcha" : "formato", "la página no trae el componente de boletos");
  let datos: { fingerprint?: Record<string, unknown>; serverMemo?: { data?: Record<string, unknown> } & Record<string, unknown> };
  try {
    datos = JSON.parse(decodificarHtml(m[1]));
  } catch {
    throw new ErrorSync("formato", "el estado del componente no es JSON");
  }
  if (!datos.fingerprint || !datos.serverMemo?.data) throw new ErrorSync("formato", "faltan fingerprint/serverMemo");
  const token = html.match(/livewire_token\s*=\s*'([^']+)'/)?.[1];
  if (!token) throw new ErrorSync("formato", "no hay token de Livewire");
  const dias = datos.serverMemo.data.availableDays;
  if (!Array.isArray(dias)) throw new ErrorSync("formato", "no hay availableDays");
  const fechas = dias.filter((d): d is string => typeof d === "string" && RE_FECHA.test(d)).sort();
  return { token, fingerprint: datos.fingerprint, serverMemo: datos.serverMemo, fechas };
}

/**
 * El cuerpo del POST que hace el navegador cuando alguien toca una fecha en el
 * calendario de su página (flatpickr manda el día a medianoche de México, UTC−6).
 */
export function cuerpoClicDeFecha(sesion: SesionLivewire, fecha: string): string {
  return JSON.stringify({
    fingerprint: sesion.fingerprint,
    serverMemo: sesion.serverMemo,
    updates: [{
      type: "syncInput",
      payload: { id: Math.random().toString(36).slice(2, 6), name: "selectedDay", value: [`${fecha}T06:00:00.000Z`] },
    }],
  });
}

/** Horarios con cupo de la respuesta del clic de fecha. */
export function extraerHorarios(json: unknown, fecha: string): HorarioJardin[] {
  const data = (json as { serverMemo?: { data?: Record<string, unknown> } })?.serverMemo?.data;
  if (!data) throw new ErrorSync("formato", "la respuesta no trae serverMemo.data");
  if (typeof data.visitDate === "string" && data.visitDate !== fecha) {
    throw new ErrorSync("formato", `pedí ${fecha} y contestó ${data.visitDate}`);
  }
  const lista = data.availableHours;
  if (!Array.isArray(lista)) throw new ErrorSync("formato", "no hay availableHours");
  const fuera: HorarioJardin[] = [];
  for (const h of lista as Record<string, unknown>[]) {
    const time = typeof h?.time === "string" ? h.time : "";
    const hora = time.slice(0, 5);
    if (!/^\d{2}:\d{2}$/.test(hora)) continue;
    const cupo = Number(h.available);
    fuera.push({
      hora,
      cupo: Number.isFinite(cupo) ? Math.max(0, Math.floor(cupo)) : 0,
      idLasPozas: Number.isInteger(h.id) ? (h.id as number) : undefined,
      guiaIngles: Number(h.english_guides) > 0,
    });
  }
  return fuera.sort((a, b) => a.hora.localeCompare(b.hora));
}
