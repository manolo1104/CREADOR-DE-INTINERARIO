import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extraerHorarios, extraerSesion, pareceCaptcha, cuerpoClicDeFecha } from "../jardin/disponibilidad/lasPozasParser";
import { LasPozasSync } from "../jardin/disponibilidad/lasPozasSync";
import { ConFallback, restarOcupados, tocaAlerta } from "../jardin/disponibilidad/conFallback";
import { ManualAvailability, fechasManual, horariosManual, normalizarManual } from "../jardin/disponibilidad/manual";
import { ErrorSync } from "../jardin/disponibilidad/tipos";

const FIX = join(__dirname, "fixtures", "laspozas");
const HTML = readFileSync(join(FIX, "guest.html"), "utf-8");
const HORARIOS = JSON.parse(readFileSync(join(FIX, "horarios-2026-12-05.json"), "utf-8"));

describe("lectura de la página de Las Pozas (respuesta real del 27 nov 2026)", () => {
  it("saca token, componente y 55 fechas sin martes", () => {
    const s = extraerSesion(HTML);
    expect(s.token).toBe("TOKEN_DE_PRUEBA");
    expect((s.fingerprint as { name: string }).name).toBe("tickets.guest");
    expect(s.fechas).toHaveLength(55);
    expect(s.fechas[0]).toBe("2026-11-27");
    expect(s.fechas).not.toContain("2026-12-01");
    expect(s.fechas).not.toContain("2026-12-08");
  });

  it("saca los horarios con cupo y guía en inglés", () => {
    const hs = extraerHorarios(HORARIOS, "2026-12-05");
    expect(hs.map((h) => h.hora)).toEqual(["08:00", "09:00", "09:30", "10:00", "11:00", "12:00", "13:30", "15:00", "15:30", "16:00"]);
    expect(hs.find((h) => h.hora === "13:30")?.cupo).toBe(48);
    expect(hs.find((h) => h.hora === "10:00")).toMatchObject({ cupo: 50, guiaIngles: true, idLasPozas: 4 });
    expect(hs.find((h) => h.hora === "09:00")?.guiaIngles).toBe(false);
  });

  it("si contesta otra fecha, es error de formato", () => {
    expect(() => extraerHorarios(HORARIOS, "2026-12-06")).toThrow(ErrorSync);
  });

  it("una página sin el componente es formato; con captcha, captcha", () => {
    expect(() => extraerSesion("<html><body>Hola</body></html>")).toThrow(/formato/);
    expect(() => extraerSesion("<html><script src='/.well-known/sgcaptcha/'></script></html>")).toThrow(/captcha/);
  });

  it("reconoce retos anti-bots", () => {
    expect(pareceCaptcha(200, HTML)).toBe(false);
    expect(pareceCaptcha(202, "")).toBe(true);
    expect(pareceCaptcha(200, "<div class='g-recaptcha'>")).toBe(true);
  });

  it("el clic de fecha manda solo selectedDay (no toca el formulario)", () => {
    const cuerpo = JSON.parse(cuerpoClicDeFecha(extraerSesion(HTML), "2026-12-05"));
    expect(cuerpo.updates).toHaveLength(1);
    expect(cuerpo.updates[0].payload.name).toBe("selectedDay");
    expect(cuerpo.updates[0].payload.value).toEqual(["2026-12-05T06:00:00.000Z"]);
  });
});

// Un sitio falso que contesta como Las Pozas.
function sitioFalso(opciones: { status?: number; html?: string; horarios?: unknown; statusPost?: number[] } = {}) {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const posts = [...(opciones.statusPost ?? [])];
  const fetchFalso = vi.fn(async (url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    if (init.method === "GET") {
      return new Response(opciones.html ?? HTML, {
        status: opciones.status ?? 200,
        headers: { "set-cookie": "boletos_session=abc; path=/; httponly" },
      });
    }
    const st = posts.shift() ?? 200;
    return new Response(st === 200 ? JSON.stringify(opciones.horarios ?? HORARIOS) : "", { status: st });
  });
  return { fetchFalso: fetchFalso as unknown as typeof fetch, llamadas };
}

function reloj() {
  let t = 1_000_000;
  const esperas: number[] = [];
  return {
    ahora: () => t,
    esperar: async (ms: number) => { esperas.push(ms); t += ms; },
    avanzar: (ms: number) => { t += ms; },
    esperas,
  };
}

describe("LasPozasSync", () => {
  it("pide la página una vez, luego el clic, con nuestro User-Agent, cookie y token", async () => {
    const { fetchFalso, llamadas } = sitioFalso();
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    const hs = await s.horarios("2026-12-05");
    expect(hs).toHaveLength(10);
    expect(llamadas).toHaveLength(2);
    const [get, post] = llamadas;
    expect(get.url).toMatch(/\/guest$/);
    expect((get.init.headers as Record<string, string>)["User-Agent"]).toMatch(/HuastecaPotosinaTours/);
    expect(post.url).toMatch(/\/livewire\/message\/tickets\.guest$/);
    expect((post.init.headers as Record<string, string>)["X-CSRF-TOKEN"]).toBe("TOKEN_DE_PRUEBA");
    expect((post.init.headers as Record<string, string>).Cookie).toBe("boletos_session=abc");
  });

  it("deja 10 s entre petición y petición (sin ráfagas)", async () => {
    const { fetchFalso } = sitioFalso();
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    await s.horarios("2026-12-05");
    expect(r.esperas).toEqual([10_000]);
  });

  it("caché de 10 minutos: la misma fecha no se vuelve a pedir", async () => {
    const { fetchFalso, llamadas } = sitioFalso();
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    await s.horarios("2026-12-05");
    r.avanzar(9 * 60_000);
    await s.horarios("2026-12-05");
    await s.fechas();
    expect(llamadas).toHaveLength(2);
    r.avanzar(2 * 60_000);
    await s.horarios("2026-12-05");
    expect(llamadas).toHaveLength(4); // página nueva + clic nuevo
  });

  it("«fresco» (antes de cobrar) salta la caché de horarios", async () => {
    const { fetchFalso, llamadas } = sitioFalso();
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    await s.horarios("2026-12-05");
    await s.horarios("2026-12-05", { fresco: true });
    expect(llamadas).toHaveLength(3);
  });

  it("dos clientes con la misma fecha comparten una sola petición", async () => {
    const { fetchFalso, llamadas } = sitioFalso();
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    await Promise.all([s.horarios("2026-12-05"), s.horarios("2026-12-05")]);
    expect(llamadas).toHaveLength(2);
  });

  it("una fecha que el jardín no abre (martes) no se pide", async () => {
    const { fetchFalso, llamadas } = sitioFalso();
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    expect(await s.horarios("2026-12-01")).toEqual([]);
    expect(llamadas).toHaveLength(1);
  });

  it("token vencido (419): una página nueva y un reintento", async () => {
    const { fetchFalso, llamadas } = sitioFalso({ statusPost: [419, 200] });
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    expect(await s.horarios("2026-12-05")).toHaveLength(10);
    expect(llamadas.map((l) => l.init.method)).toEqual(["GET", "POST", "GET", "POST"]);
  });

  it("CAPTCHA → ErrorSync captcha, sin reintentar", async () => {
    const { fetchFalso, llamadas } = sitioFalso({ status: 202, html: "<html>sgcaptcha</html>" });
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    await expect(s.fechas()).rejects.toMatchObject({ motivo: "captcha" });
    expect(llamadas).toHaveLength(1);
  });

  it("error 500 → ErrorSync http", async () => {
    const { fetchFalso } = sitioFalso({ statusPost: [500] });
    const r = reloj();
    const s = new LasPozasSync({ fetch: fetchFalso, ahora: r.ahora, esperar: r.esperar });
    await expect(s.horarios("2026-12-05")).rejects.toMatchObject({ motivo: "http" });
  });

  it("sin red → ErrorSync red", async () => {
    const s = new LasPozasSync({ fetch: (async () => { throw new Error("timeout"); }) as unknown as typeof fetch });
    await expect(s.fechas()).rejects.toMatchObject({ motivo: "red" });
  });
});

describe("caída al calendario manual", () => {
  const manualCfg = normalizarManual({ horarios: ["10:00", "12:00"], cupoPorHorario: 7 });
  const manual = new ManualAvailability(async () => manualCfg, () => new Date("2026-11-27T18:00:00Z"));

  it("si Las Pozas falla, sale el manual y se avisa", async () => {
    const alFallar = vi.fn();
    const rota = { fuente: "las-pozas" as const, fechas: async () => { throw new ErrorSync("captcha", "x"); }, horarios: async () => { throw new ErrorSync("captcha", "x"); } };
    const d = new ConFallback(rota, manual, { alFallar });
    const r = await d.horarios("2026-12-05");
    expect(r.fuente).toBe("manual");
    // 5 dic 2026 es sábado: los 4 de agencia (lo guardado de antes, 10:00 y 12:00, ya no manda).
    expect(r.valor).toEqual(["08:00", "11:30", "13:00", "14:00"].map((hora) => ({ hora, cupo: 7 })));
    expect(alFallar).toHaveBeenCalledOnce();
    expect(alFallar.mock.calls[0][0].motivo).toBe("captcha");
  });

  it("si funciona, sale Las Pozas y no se avisa", async () => {
    const alFallar = vi.fn();
    const buena = { fuente: "las-pozas" as const, fechas: async () => ["2026-12-05"], horarios: async () => [{ hora: "09:00", cupo: 50 }] };
    const r = await new ConFallback(buena, manual, { alFallar }).horarios("2026-12-05");
    expect(r.fuente).toBe("las-pozas");
    expect(alFallar).not.toHaveBeenCalled();
  });

  it("apagada (null) → manual directo", async () => {
    expect((await new ConFallback(null, manual).fechas()).fuente).toBe("manual");
  });

  it("una alerta cada 6 h como mucho", () => {
    const h6 = 6 * 3_600_000;
    expect(tocaAlerta(null, 0, h6)).toBe(true);
    expect(tocaAlerta(0, h6 - 1, h6)).toBe(false);
    expect(tocaAlerta(0, h6, h6)).toBe(true);
  });

  it("al cupo se le resta lo ya vendido", () => {
    expect(restarOcupados([{ hora: "09:00", cupo: 5 }, { hora: "10:00", cupo: 2 }], { "09:00": 3, "10:00": 4 }))
      .toEqual([{ hora: "09:00", cupo: 2 }, { hora: "10:00", cupo: 0 }]);
  });
});

describe("calendario manual", () => {
  const ahora = new Date("2026-11-27T18:00:00Z");
  it("61 días sin martes ni fechas cerradas", () => {
    const cfg = normalizarManual({ fechasCerradas: ["2026-12-25"] });
    const fs = fechasManual(cfg, ahora);
    expect(fs[0]).toBe("2026-11-27");
    expect(fs).not.toContain("2026-12-01");
    expect(fs).not.toContain("2026-12-25");
    expect(fs.every((f) => new Date(f + "T12:00:00Z").getUTCDay() !== 2)).toBe(true);
  });
  it("horarios cerrados y cupos especiales (siempre los de agencia, 11 dic 2026)", () => {
    const cfg = normalizarManual({
      horarios: ["09:00", "10:00", "basura"], cupoPorHorario: 10,
      horariosCerrados: { "2026-12-05": ["08:00", "13:00"] },
      cupos: { "2026-12-05 11:30": 3, "malo": 9 },
    });
    expect(cfg.horarios).toEqual(["08:00", "11:30", "13:00", "14:00"]);
    // Sábado 5 dic: sin las cerradas, 11:30 con su cupo especial.
    expect(horariosManual(cfg, "2026-12-05")).toEqual([{ hora: "11:30", cupo: 3 }, { hora: "14:00", cupo: 10 }]);
    // Lunes 7 dic: sin las 8:00.
    expect(horariosManual(cfg, "2026-12-07")).toEqual(["11:30", "13:00", "14:00"].map((hora) => ({ hora, cupo: 10 })));
    expect(horariosManual(cfg, "2026-12-01")).toEqual([]); // martes
  });
  it("lo guardado roto vuelve a lo de fábrica", () => {
    expect(normalizarManual("nada").horarios.length).toBeGreaterThan(3);
  });
});
