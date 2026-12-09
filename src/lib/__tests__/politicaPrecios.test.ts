import { describe, expect, it } from "vitest";
import { cotizar, type Cotizacion } from "../precios/cotizar";
import { descuentoEscala, ESCALA_GRUPO, tramosDeEscala, CARGO_SALIDA_PRIVADA } from "../precios/reglas";

// Fecha lejana: fuera de cualquier promo de temporada.
const F = { fecha: "2027-03-10" };
const c = (slug: string, n: number, abre = false) => cotizar(slug, n, abre, F) as Cotizacion;

describe("política de precios por persona (7 dic 2026)", () => {
  it("la escala: 1–3 base, −50 en 4, 6, 8, 10 y 12, tope 250", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(descuentoEscala))
      .toEqual([0, 0, 0, 50, 50, 100, 100, 150, 150, 200, 200, 250, 250, 250]);
    expect(ESCALA_GRUPO).toEqual([
      { desde: 4, menos: 50 }, { desde: 6, menos: 100 }, { desde: 8, menos: 150 }, { desde: 10, menos: 200 }, { desde: 12, menos: 250 },
    ]);
    expect(tramosDeEscala().map((t) => `${t.desde}-${t.hasta}`)).toEqual(["1-3", "4-5", "6-7", "8-9", "10-11", "12-12"]);
  });

  it("el cargo de salida privada es de $600", () => {
    expect(CARGO_SALIDA_PRIVADA).toBe(600);
  });

  it("Tamul, 2 personas que abren salida: 3,700 · anticipo 1,110 · saldo 2,590 · compartida 1,990", () => {
    const r = c("expedicion-tamul", 2, true);
    expect(r.cargoSalidaPrivada).toBe(600);
    expect(r.total).toBe(3700);
    expect(r.anticipo).toBe(1110);
    expect(r.saldo).toBe(2590);
    expect(r.saldoSiSeComparte).toBe(1990);
    expect(r.nota).toContain("$600");
  });

  it("Tamul, 2 personas que se suman a una salida: 3,100 sin cargo", () => {
    const r = c("expedicion-tamul", 2, false);
    expect(r.cargoSalidaPrivada).toBe(0);
    expect(r.total).toBe(3100);
  });

  it("Tamul, 6 personas: 1,450 c/u, total 8,700, ahorran 600", () => {
    const r = c("expedicion-tamul", 6, true);
    expect(r.precioPorPersona).toBe(1450);
    expect(r.total).toBe(8700);
    expect(r.descuentoTotal).toBe(600);
    expect(r.cargoSalidaPrivada).toBe(0);
  });

  it("Tamul, 12 personas (tope en línea): 1,300 c/u, total 15,600, ahorran 3,000", () => {
    const r = c("expedicion-tamul", 12);
    expect(r.precioPorPersona).toBe(1300);
    expect(r.total).toBe(15600);
    expect(r.descuentoTotal).toBe(3000);
  });

  it("Cascadas del Meco, 11 personas: 1,500 c/u; Paraíso Escalonado, 3: base", () => {
    expect(c("cascadas-del-meco", 11).precioPorPersona).toBe(1500);
    expect(c("cascadas-del-meco", 11).total).toBe(16500);
    expect(c("paraiso-escalonado-minas-micos", 3).precioPorPersona).toBe(1600);
  });

  it("una persona: precio base, sumada a una salida, sin cargo aunque abra", () => {
    const r = c("expedicion-tamul", 1, true);
    expect(r.total).toBe(1550);
    expect(r.cargoSalidaPrivada).toBe(0);
    expect(r.viajeroSolo).toBe(true);
    expect(r.nota).toContain("WhatsApp");
  });

  it("más de 12 personas: cotización especial, sin precio", () => {
    const r = cotizar("expedicion-tamul", 13, false, F);
    expect(r?.cotizacionEspecial).toBe(true);
    expect(r && "total" in r).toBe(false);
  });

  it("los cinco recorridos y sus precios base", () => {
    const base = (s: string) => c(s, 1).precioBase;
    expect(base("expedicion-tamul")).toBe(1550);
    expect(base("ruta-surrealista-edward-james")).toBe(1500);
    expect(base("cascadas-del-meco")).toBe(1700);
    expect(base("paraiso-escalonado-minas-micos")).toBe(1600);
    expect(base("ruta-acuatica-puente-de-dios")).toBe(1600);
  });

  it("los demás recorridos no llevan cargo de salida privada", () => {
    const r = c("travesia-del-cafe", 2, true);
    expect(r.cargoSalidaPrivada).toBe(0);
  });
});
