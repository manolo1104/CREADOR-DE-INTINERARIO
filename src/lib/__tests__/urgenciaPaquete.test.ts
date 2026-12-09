import { describe, it, expect } from "vitest";
import { contarFechas, temporadaCercana, senalesDePaquete } from "../urgenciaPaquete";
import type { EstadoDia } from "../cupoTour";

describe("señales de urgencia del paquete", () => {
  const dias: Record<string, EstadoDia> = {
    "2026-12-10": "libre", "2026-12-11": "casi-lleno", "2026-12-12": "sin-cupo",
    "2026-12-20": "no-cabe", "2026-12-21": "casi-lleno", "2026-12-22": "cerrada",
  };

  it("cuenta días llenos y casi llenos, sin contar los cerrados", () => {
    expect(contarFechas(dias, "2026-12-09", "2026-12-31")).toEqual({ sinLugar: 2, casiLlenas: 2, dias: 6 });
    expect(contarFechas(dias, "2026-12-19", "2026-12-31")).toEqual({ sinLugar: 1, casiLlenas: 1, dias: 3 });
  });

  it("anuncia la temporada que viene y la que está en curso", () => {
    const antes = temporadaCercana("2026-12-08");
    expect(antes?.temporada.id).toBe("vacaciones-diciembre-2026");
    expect(antes?.faltan).toBe(11);
    expect(temporadaCercana("2026-12-25")?.enCurso).toBe(true);
  });

  it("sin datos de la base no inventa fechas llenas", () => {
    const s = senalesDePaquete({}, "2026-12-08", "es");
    expect(s.map((x) => x.id)).toEqual(["temporada", "apartado"]);
    expect(s[0].texto).not.toMatch(/\d/);
  });

  it("con datos dice cuántas fechas quedan fuera", () => {
    const s = senalesDePaquete(dias, "2026-12-08", "es");
    expect(s.map((x) => x.id)).toEqual(["temporada", "fechas", "apartado"]);
    expect(s[0].fuerte).toContain("faltan 11 días");
    expect(s[0].texto).toContain("2 fechas");
    expect(s[1].texto).toBe("2 fechas ya sin lugar y 2 casi llenas.");
  });
});
