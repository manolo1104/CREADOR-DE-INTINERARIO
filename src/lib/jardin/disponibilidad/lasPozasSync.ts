/**
 * `LasPozasSync`: la disponibilidad real, leída del sistema oficial.
 *
 * Reglas (Manolo, 27 nov 2026):
 *  · Solo desde el servidor, solo lectura, nunca un formulario ni un CAPTCHA.
 *  · Caché de 10 minutos, timeout corto, User-Agent que nos identifica.
 *  · Sin ráfagas: una petición a la vez y al menos 10 s entre una y otra (su
 *    robots.txt pide `Crawl-delay: 10`). Dos clientes que piden la misma fecha
 *    comparten la misma petición.
 *  · Los horarios se piden solo de la fecha que un cliente eligió.
 *
 * Todo lo externo (fetch, reloj, espera) se inyecta para poder probarlo.
 */
import { CACHE_MS, LAS_POZAS_BASE, PAUSA_ENTRE_PETICIONES_MS, TIMEOUT_MS, USER_AGENT } from "./ajustes";
import { cuerpoClicDeFecha, extraerHorarios, extraerSesion, pareceCaptcha, type SesionLivewire } from "./lasPozasParser";
import { ErrorSync, type AvailabilityProvider, type HorarioJardin } from "./tipos";

type Fetch = typeof fetch;

export interface DependenciasSync {
  fetch?: Fetch;
  ahora?: () => number;
  esperar?: (ms: number) => Promise<void>;
  pausaMs?: number;
  cacheMs?: number;
}

interface EnCache<T> { en: number; valor: T }

export class LasPozasSync implements AvailabilityProvider {
  readonly fuente = "las-pozas" as const;
  private fetch: Fetch;
  private ahora: () => number;
  private esperar: (ms: number) => Promise<void>;
  private pausaMs: number;
  private cacheMs: number;

  private sesion: EnCache<SesionLivewire> | null = null;
  /** Cookies de la sesión de Laravel (sin ellas el token no vale). */
  private cookies = "";
  private horariosCache = new Map<string, EnCache<HorarioJardin[]>>();
  private enVuelo = new Map<string, Promise<unknown>>();
  /** La fila: cada petición espera a la anterior y a la pausa. */
  private fila: Promise<void> = Promise.resolve();
  private ultimaPeticion = 0;

  constructor(dep: DependenciasSync = {}) {
    this.fetch = dep.fetch ?? fetch;
    this.ahora = dep.ahora ?? Date.now;
    this.esperar = dep.esperar ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.pausaMs = dep.pausaMs ?? PAUSA_ENTRE_PETICIONES_MS;
    this.cacheMs = dep.cacheMs ?? CACHE_MS;
  }

  async fechas(): Promise<string[]> {
    return (await this.sesionVigente(false)).fechas;
  }

  async horarios(fecha: string, opciones: { fresco?: boolean } = {}): Promise<HorarioJardin[]> {
    const c = this.horariosCache.get(fecha);
    if (!opciones.fresco && c && this.ahora() - c.en < this.cacheMs) return c.valor;
    return this.unaVez(`horarios:${fecha}:${opciones.fresco ? "f" : "c"}`, async () => {
      const sesion = await this.sesionVigente(false);
      if (!sesion.fechas.includes(fecha)) {
        this.horariosCache.set(fecha, { en: this.ahora(), valor: [] });
        return [];
      }
      let lista: HorarioJardin[];
      try {
        lista = await this.clicDeFecha(sesion, fecha);
      } catch (e) {
        // Token o sesión vencidos (419): una sola vez, sesión nueva y otra vez.
        if (!(e instanceof ErrorSync) || e.motivo !== "sesion") throw e;
        lista = await this.clicDeFecha(await this.sesionVigente(true), fecha);
      }
      this.horariosCache.set(fecha, { en: this.ahora(), valor: lista });
      return lista;
    });
  }

  // ── Internas ─────────────────────────────────────────────────────────────

  private async sesionVigente(forzar: boolean): Promise<SesionLivewire> {
    if (!forzar && this.sesion && this.ahora() - this.sesion.en < this.cacheMs) return this.sesion.valor;
    return this.unaVez(`sesion:${forzar}`, async () => {
      const r = await this.pedir(`${LAS_POZAS_BASE}/guest`, { method: "GET", headers: { Accept: "text/html" } });
      const html = await r.text();
      if (pareceCaptcha(r.status, html)) throw new ErrorSync("captcha", `GET /guest → ${r.status}`);
      if (!r.ok) throw new ErrorSync("http", `GET /guest → ${r.status}`);
      this.cookies = leerCookies(r);
      const sesion = extraerSesion(html);
      this.sesion = { en: this.ahora(), valor: sesion };
      return sesion;
    });
  }

  private async clicDeFecha(sesion: SesionLivewire, fecha: string): Promise<HorarioJardin[]> {
    const nombre = String((sesion.fingerprint as { name?: string }).name ?? "tickets.guest");
    const r = await this.pedir(`${LAS_POZAS_BASE}/livewire/message/${encodeURIComponent(nombre)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/html, application/xhtml+xml",
        "X-Livewire": "true",
        "X-CSRF-TOKEN": sesion.token,
        Referer: `${LAS_POZAS_BASE}/guest`,
        ...(this.cookies ? { Cookie: this.cookies } : {}),
      },
      body: cuerpoClicDeFecha(sesion, fecha),
    });
    const texto = await r.text();
    if (r.status === 419) throw new ErrorSync("sesion", "token vencido (419)");
    if (pareceCaptcha(r.status, texto)) throw new ErrorSync("captcha", `POST horarios → ${r.status}`);
    if (!r.ok) throw new ErrorSync("http", `POST horarios → ${r.status}`);
    let json: unknown;
    try { json = JSON.parse(texto); } catch { throw new ErrorSync("formato", "los horarios no son JSON"); }
    return extraerHorarios(json, fecha);
  }

  /** Una petición a la vez, con pausa, timeout y nuestro User-Agent. */
  private pedir(url: string, init: RequestInit): Promise<Response> {
    const turno = this.fila.then(async () => {
      const falta = this.ultimaPeticion + this.pausaMs - this.ahora();
      if (this.ultimaPeticion > 0 && falta > 0) await this.esperar(falta);
      this.ultimaPeticion = this.ahora();
      try {
        return await this.fetch(url, {
          ...init,
          headers: { "User-Agent": USER_AGENT, ...(init.headers as Record<string, string>) },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
          redirect: "manual",
        });
      } catch (e) {
        throw new ErrorSync("red", e instanceof Error ? e.message : String(e));
      }
    });
    this.fila = turno.then(() => undefined, () => undefined);
    return turno;
  }

  /** Si ya hay una petición igual en camino, se comparte. */
  private unaVez<T>(clave: string, fn: () => Promise<T>): Promise<T> {
    const ya = this.enVuelo.get(clave);
    if (ya) return ya as Promise<T>;
    const p = fn().finally(() => this.enVuelo.delete(clave));
    this.enVuelo.set(clave, p);
    return p;
  }
}

/** `Set-Cookie` → `Cookie` (solo nombre=valor). */
function leerCookies(r: Response): string {
  const h = r.headers as Headers & { getSetCookie?: () => string[] };
  const lista = typeof h.getSetCookie === "function" ? h.getSetCookie() : (h.get("set-cookie") ?? "").split(/,(?=\s*[A-Za-z0-9_-]+=)/);
  return lista.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}
