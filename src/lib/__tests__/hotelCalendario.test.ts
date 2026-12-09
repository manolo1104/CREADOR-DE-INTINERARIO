import { describe, expect, it } from "vitest";
import { estanciaDePaquete, habitacionLibre, habitacionesOcupadas, hayHabitacion, SUITE_DEL_HOTEL } from "../hotelCalendario";
import { HABITACIONES_HOTEL } from "../habitaciones";

const bit = (id: string) => 1 << (SUITE_DEL_HOTEL[id] - 1);
const TODAS = 8191;
// 10 dic todo libre · 11 dic sin Jungla · 12 dic lleno · 13 dic todo libre
const cal = { desde: "2026-12-10", libres: [TODAS, TODAS & ~bit("jungla"), 0, TODAS] };

describe("calendario del hotel", () => {
  it("cada habitación del catálogo tiene su suite del hotel, sin repetir", () => {
    const suites = HABITACIONES_HOTEL.map((h) => SUITE_DEL_HOTEL[h.id]);
    expect(suites.every((n) => n >= 1 && n <= 13)).toBe(true);
    expect(new Set(suites).size).toBe(HABITACIONES_HOTEL.length);
  });

  it("una habitación está libre solo si lo está TODAS las noches", () => {
    expect(habitacionLibre(cal, "jungla", "2026-12-10", 1)).toBe(true);
    expect(habitacionLibre(cal, "jungla", "2026-12-10", 2)).toBe(false);
    expect(habitacionLibre(cal, "lirios-1", "2026-12-10", 2)).toBe(true);
    expect(habitacionLibre(cal, "lirios-1", "2026-12-10", 3)).toBe(false);
  });

  it("fuera del calendario o sin suite conocida no se sabe (no bloquea)", () => {
    expect(habitacionLibre(cal, "jungla", "2026-12-13", 2)).toBeNull();
    expect(habitacionLibre(cal, "jungla", "2026-12-09", 1)).toBeNull();
    expect(habitacionLibre(cal, "no-existe", "2026-12-10", 1)).toBeNull();
  });

  it("dice cuáles están ocupadas y si queda alguna para arrancar", () => {
    expect(habitacionesOcupadas(cal, ["jungla", "lirios-1"], "2026-12-10", 2)).toEqual(["jungla"]);
    expect(hayHabitacion(cal, ["jungla", "lirios-1"], "2026-12-10", 2)).toBe(true);
    expect(hayHabitacion(cal, ["jungla"], "2026-12-10", 2)).toBe(false);
    expect(hayHabitacion(cal, ["jungla", "lirios-1"], "2026-12-11", 2)).toBe(false);
    expect(hayHabitacion(cal, ["jungla"], "2026-12-13", 3)).toBeNull();
  });

  it("con la noche extra se entra la víspera", () => {
    expect(estanciaDePaquete("2026-12-12", 3, false)).toEqual({ checkin: "2026-12-12", noches: 3 });
    expect(estanciaDePaquete("2026-12-12", 3, true)).toEqual({ checkin: "2026-12-11", noches: 4 });
  });
});
