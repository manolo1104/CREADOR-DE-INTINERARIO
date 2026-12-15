import { describe, expect, it } from "vitest";
import {
  calcularCorte, comisionDe, etiquetaSemana, juntarPorSalida, lunesDe, repartirExacto, resultadoPorTarjeta,
  cuentasDe, type Captura, type CatalogoCostos, type SalidaCorte,
} from "../corteSemanal";
import { armarEstadoMes, rangoDelMes, semanasDelMes, resumenParaGuardar } from "../estadoMes";

/** Una tarjeta del corte con lo mínimo que el motor necesita. */
function tarjeta(clave: string, ventas: number, extra: Partial<SalidaCorte> = {}): SalidaCorte {
  const [fecha, id, slug] = clave.split("|");
  return {
    clave, fecha, tour: slug, personas: 2, slug, zona: null, extras: 0, ventas, stripe: 0, hospedaje: 0, costosSugeridos: [],
    reserva: { id, folio: `HP-M-${id}`, cliente: id, personas: 2, cobrado: ventas, hospedaje: 0, cobradoReserva: ventas, tours: 1, precioTour: ventas, totalReserva: ventas, saldo: 0 },
    ...extra,
  };
}

const CATALOGO: CatalogoCostos = {
  "ruta-surrealista-edward-james": [
    { concepto: "Guía", monto: 800, tipo: "fijo" },
    { concepto: "Gasolina", monto: 600, tipo: "fijo" },
    { concepto: "Entradas", monto: 100, tipo: "persona" },
  ],
};

// Los ejemplos que Manolo aprobó con el plan (11 dic 2026).
describe("el corte sin socios: los ejemplos del plan", () => {
  it("tour normal: dos reservas de la misma salida, anticipo por Stripe de otra semana", () => {
    // Ana (4 p.) pagó $5,600: $2,000 de anticipo con tarjeta (Stripe) y $3,600 en efectivo.
    // Luis (2 p.) pagó $2,800 por transferencia.
    const ana  = tarjeta("2026-12-12|ana|ruta-surrealista-edward-james", 5600, { personas: 4, stripe: 2000 });
    const luis = tarjeta("2026-12-12|luis|ruta-surrealista-edward-james", 2800, { personas: 2 });
    const captura = juntarPorSalida([ana, luis], {}, CATALOGO);
    // Van juntas solas, con los fijos una vez: guía 800 + gasolina 600 + entradas 100 × 6.
    expect(cuentasDe([ana, luis], captura)).toHaveLength(1);
    const r = calcularCorte([ana, luis], captura);
    expect(r.ventas).toBe(8400);
    expect(r.comisionStripe).toBe(84);
    expect(r.costos).toBe(2000);
    expect(r.utilidad).toBe(6316);
  });

  it("RZR: toda la ganancia es del negocio (ya no hay 10 % de Erick ni 80 % de Martín)", () => {
    const rzr = tarjeta("2026-12-13|beto|rzr-xilitla", 4000, { rzr: true });
    const r = calcularCorte([rzr], { [rzr.clave]: { incluida: true, costos: [{ concepto: "Gasolina y lo del Cotizador", monto: 700 }] } });
    expect(r.utilidad).toBe(3300);
    expect(r).not.toHaveProperty("socios");
    expect(r).not.toHaveProperty("liquidacion");
  });

  it("paquete con hotel: la parte del hotel se resta", () => {
    const t = tarjeta("2026-12-12|eva|expedicion-tamul", 6000, { hospedaje: 1500 });
    const r = calcularCorte([t], { [t.clave]: { incluida: true, costos: [{ concepto: "Guía", monto: 1000 }] } });
    expect(r.quedaReal).toBe(4500);
    expect(r.utilidad).toBe(3500);
  });
});

describe("solo los tours operados y lo que falta cobrar", () => {
  it("«No se operó» saca lo cobrado y los costos; el saldo cuenta una vez por reserva", () => {
    const a = tarjeta("2026-12-08|ra|expedicion-tamul", 3000, { reserva: { ...tarjeta("x|ra|y", 3000).reserva, saldo: 1000, tours: 2 } });
    const a2 = tarjeta("2026-12-09|ra|gruta-de-xilo", 2000, { reserva: { ...tarjeta("x|ra|y", 2000).reserva, saldo: 1000, tours: 2 } });
    const b = tarjeta("2026-12-10|rb|cascadas-del-meco", 2500);
    const captura: Captura = {
      [a.clave]: { incluida: true, costos: [{ concepto: "Guía", monto: 500 }] },
      [a2.clave]: { incluida: true, costos: [] },
      [b.clave]: { incluida: false, costos: [{ concepto: "Guía", monto: 900 }] },
    };
    const r = calcularCorte([a, a2, b], captura);
    expect(r.ventas).toBe(5000);
    expect(r.costos).toBe(500);
    expect(r.porCobrar).toBe(1000);
  });
});

describe("costos por salida (juntarPorSalida)", () => {
  const a = tarjeta("2026-12-12|ana|ruta-surrealista-edward-james", 5600, { personas: 4 });
  const b = tarjeta("2026-12-12|luis|ruta-surrealista-edward-james", 2800);
  it("si una ya se tocó (separada o con costos escritos), su salida se respeta", () => {
    const separada: Captura = { [a.clave]: { incluida: true, costos: [] } };
    expect(juntarPorSalida([a, b], separada, CATALOGO)).toBe(separada);
  });
  it("una reserva sola, un personalizado o días distintos no se juntan", () => {
    const otroDia = tarjeta("2026-12-13|luis|ruta-surrealista-edward-james", 2800);
    const p1 = tarjeta("2026-12-12|r1|__personalizado:micos", 900, { slug: "__personalizado" });
    const p2 = tarjeta("2026-12-12|r2|__personalizado:tirolesa", 900, { slug: "__personalizado" });
    expect(juntarPorSalida([a, otroDia, p1, p2], {}, CATALOGO)).toEqual({});
  });
});

describe("piezas", () => {
  it("repartirExacto no pierde ni gana un peso", () => {
    const partes = repartirExacto(1000, [1, 1, 1]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(1000);
  });
  it("comisión de Stripe: 3.6 % + IVA", () => {
    expect(comisionDe(10000)).toBe(418);
    expect(comisionDe(0)).toBe(0);
  });
  it("las semanas van de lunes a domingo", () => {
    expect(lunesDe("2026-10-25")).toBe("2026-10-19");
    expect(etiquetaSemana("2026-10-19")).toBe("19 – 25 oct 2026");
  });
});

describe("estado de resultados del mes", () => {
  it("la semana partida (28 dic – 3 ene) reparte sus tours por día; la cuenta junta reparte sus costos", () => {
    expect(semanasDelMes("2026-12")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(rangoDelMes("2026-02")).toEqual({ desde: "2026-02-01", hasta: "2026-02-28" });
    const dic = tarjeta("2026-12-30|ra|expedicion-tamul", 3000);
    const ene = tarjeta("2027-01-02|ra|gruta-de-xilo", 1000);
    // Fueron en una sola cuenta de costos ($800): se reparte al peso de lo cobrado.
    const captura: Captura = {
      [dic.clave]: { incluida: true, costos: [{ concepto: "Camioneta", monto: 800 }], cuenta: dic.clave },
      [ene.clave]: { incluida: true, costos: [], cuenta: dic.clave },
    };
    const semana = { semana: "2026-12-28", estado: "cerrado" as const, salidas: [dic, ene], resultados: resultadoPorTarjeta([dic, ene], captura) };
    const gastos = [{ id: "g1", concepto: "Google Ads", categoria: "marketing", monto: 1000 }];
    const d = armarEstadoMes("2026-12", [semana], gastos, "2027-01-07");
    const e = armarEstadoMes("2027-01", [semana], [], "2027-01-07");
    expect([d.ventas, d.costos, d.utilidadBruta, d.utilidadNeta]).toEqual([3000, 600, 2400, 1400]);
    expect([e.ventas, e.costos]).toEqual([1000, 200]);
    expect(d.abiertas).toEqual([]);
  });
  it("una semana terminada sin corte deja el mes provisional", () => {
    const t = tarjeta("2026-12-08|ra|expedicion-tamul", 3000);
    const semana = { semana: "2026-12-07", estado: "borrador" as const, salidas: [t], resultados: resultadoPorTarjeta([t], {}) };
    const e = armarEstadoMes("2026-12", [semana], [], "2027-01-07");
    expect(e.abiertas).toEqual(["2026-12-07"]);
    expect(resumenParaGuardar(e).provisional).toBe(true);
    // Mientras la semana sigue en curso no falta nada.
    expect(armarEstadoMes("2026-12", [semana], [], "2026-12-10").abiertas).toEqual([]);
    // Las semanas de antes del primer corte (19 oct) nunca se pudieron cortar: no faltan.
    const vieja = tarjeta("2026-10-07|rv|expedicion-tamul", 3000);
    const antes = { semana: "2026-10-05", estado: null, salidas: [vieja], resultados: resultadoPorTarjeta([vieja], {}) };
    expect(armarEstadoMes("2026-10", [antes], [], "2026-12-11").abiertas).toEqual([]);
  });
});
