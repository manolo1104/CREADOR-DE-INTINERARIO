import { describe, expect, it } from "vitest";
import { calcularTotal, esHorarioDeAgencia, esMartes, horariosDeAgencia, fechaVendible, guiaEnTaquilla, horarioPasado, horarioSirve, leerCantidades, nuevoFolio, validarPedido, type PedidoJardin } from "../jardin/reglas";
import { CARGO_SERVICIO_POR_BOLETO, GUIA_EN_TAQUILLA, GUIA_EN_TAQUILLA_OTRO_IDIOMA, MAX_BOLETOS, PRECIOS_BOLETO } from "../jardin/config";

describe("guía en inglés", () => {
  it("quien pide guía en inglés solo toma horarios que la tienen", () => {
    expect(horarioSirve({ guiaIngles: true }, true)).toBe(true);
    expect(horarioSirve({ guiaIngles: false }, true)).toBe(false);
    expect(horarioSirve({}, true)).toBe(false);
    expect(horarioSirve({ guiaIngles: false }, false)).toBe(true);
  });
  it("guía en taquilla: $30 en español, $60 en inglés, por persona", () => {
    expect(GUIA_EN_TAQUILLA).toBe(30);
    expect(GUIA_EN_TAQUILLA_OTRO_IDIOMA).toBe(60);
    const precios = { espanol: GUIA_EN_TAQUILLA, ingles: GUIA_EN_TAQUILLA_OTRO_IDIOMA };
    expect(guiaEnTaquilla(4, false, precios)).toBe(120);
    expect(guiaEnTaquilla(4, true, precios)).toBe(240);
  });
});
import { POZAS_ACCESO } from "../lasPozasAcceso";

// Mediodía del jueves 27 nov 2026 en México (UTC−6).
const AHORA = new Date("2026-11-27T18:00:00Z");

const pedido = (p: Partial<PedidoJardin> = {}): PedidoJardin => ({
  fecha: "2026-12-05",
  hora: "14:00",
  cantidades: { adultos: 2, reducidos: 1, menores: 1 },
  nombre: "Ana López",
  email: "ana@ejemplo.com",
  whatsapp: "481 123 4567",
  aceptaPoliticas: true,
  ...p,
});

describe("precios del jardín", () => {
  it("salen de POZAS_ACCESO (una sola fuente)", () => {
    expect(PRECIOS_BOLETO.adulto).toBe(POZAS_ACCESO.adulto);
    expect(PRECIOS_BOLETO.reducido).toBe(POZAS_ACCESO.reducida);
    expect(PRECIOS_BOLETO.menor).toBe(0);
    expect(CARGO_SERVICIO_POR_BOLETO).toBe(40);
  });

  it("el ejemplo de Manolo: 2 adultos + 1 niño + 1 bebé = $600", () => {
    const d = calcularTotal({ adultos: 2, reducidos: 1, menores: 1 });
    expect(d.subtotalBoletos).toBe(480);
    expect(d.cargoServicio).toBe(120);
    expect(d.total).toBe(600);
    expect(d.boletosPagados).toBe(3);
    expect(d.boletosTotales).toBe(4);
  });

  it("los menores de 6 no pagan boleto ni cargo", () => {
    const d = calcularTotal({ adultos: 1, reducidos: 0, menores: 3 });
    expect(d.subtotalBoletos).toBe(180);
    expect(d.cargoServicio).toBe(40);
    expect(d.total).toBe(220);
  });

  it("solo reducidos (niños y adultos mayores)", () => {
    expect(calcularTotal({ adultos: 0, reducidos: 2, menores: 0 }).total).toBe(2 * 120 + 2 * 40);
  });

  it("leerCantidades rechaza lo que no es entero ≥ 0", () => {
    const c = leerCantidades({ adultos: 1.5, reducidos: -1, menores: "2" });
    expect(c.adultos).toBeNaN();
    expect(c.reducidos).toBeNaN();
    expect(c.menores).toBeNaN();
    expect(leerCantidades({ adultos: 2, reducidos: 0, menores: 0 })).toEqual({ adultos: 2, reducidos: 0, menores: 0 });
  });
});

describe("máximo de 15 boletos", () => {
  it("15 se vende", () => {
    expect(validarPedido(pedido({ cantidades: { adultos: 10, reducidos: 3, menores: 2 } }), AHORA)).toBeNull();
  });
  it("16 no, y cuentan los menores de 6", () => {
    expect(MAX_BOLETOS).toBe(15);
    expect(validarPedido(pedido({ cantidades: { adultos: 15, reducidos: 0, menores: 1 } }), AHORA)).toMatch(/máximo son 15/);
    expect(validarPedido(pedido({ cantidades: { adultos: 16, reducidos: 0, menores: 0 } }), AHORA)).toMatch(/máximo/);
  });
  it("hace falta al menos un boleto pagado (un bebé solo no)", () => {
    expect(validarPedido(pedido({ cantidades: { adultos: 0, reducidos: 0, menores: 2 } }), AHORA)).toMatch(/al menos un boleto/);
  });
  it("cantidades raras se rechazan", () => {
    expect(validarPedido(pedido({ cantidades: { adultos: NaN, reducidos: 0, menores: 0 } }), AHORA)).toMatch(/cantidad/);
  });
});

describe("martes cerrado", () => {
  it("reconoce los martes", () => {
    expect(esMartes("2026-12-01")).toBe(true);
    expect(esMartes("2026-12-08")).toBe(true);
    expect(esMartes("2026-12-02")).toBe(false);
  });
  it("un martes no se vende", () => {
    expect(fechaVendible("2026-12-01", AHORA)).toBe(false);
    expect(validarPedido(pedido({ fecha: "2026-12-01" }), AHORA)).toMatch(/martes/);
  });
  it("salvo que el sistema oficial abra ese martes (22 dic 2026 venía abierto)", () => {
    expect(fechaVendible("2026-12-22", AHORA, true)).toBe(true);
    expect(validarPedido(pedido({ fecha: "2026-12-22" }), AHORA, true)).toBeNull();
    expect(validarPedido(pedido({ fecha: "2026-12-22" }), AHORA)).toMatch(/martes/);
  });
});

describe("ventana de fechas y horarios", () => {
  it("hoy sí, ayer no, más de 60 días no", () => {
    expect(fechaVendible("2026-11-27", AHORA)).toBe(true);
    expect(fechaVendible("2026-11-26", AHORA)).toBe(false);
    expect(fechaVendible("2027-01-25", AHORA)).toBe(true); // día 59
    expect(fechaVendible("2027-01-28", AHORA)).toBe(false); // día 62
    expect(fechaVendible("2026-02-30", AHORA)).toBe(false);
  });
  it("el mismo día se vende mientras el horario no haya pasado (hora de México)", () => {
    expect(horarioPasado("2026-11-27", "11:00", AHORA)).toBe(true);
    expect(horarioPasado("2026-11-27", "12:00", AHORA)).toBe(true);
    expect(horarioPasado("2026-11-27", "13:30", AHORA)).toBe(false);
    expect(horarioPasado("2026-11-28", "09:00", AHORA)).toBe(false);
    expect(validarPedido(pedido({ fecha: "2026-11-27", hora: "14:00" }), AHORA)).toBeNull();
    expect(validarPedido(pedido({ fecha: "2026-11-27", hora: "11:30" }), AHORA)).toMatch(/ya pasó/);
  });
  it("a las 23:30 de México ya es el día siguiente en UTC, pero hoy sigue siendo hoy", () => {
    const noche = new Date("2026-11-28T05:30:00Z"); // 27 nov 23:30 en México
    expect(fechaVendible("2026-11-27", noche)).toBe(true);
    expect(horarioPasado("2026-11-28", "09:00", noche)).toBe(false);
  });
});

describe("datos del responsable y políticas", () => {
  it("sin aceptar políticas no se cobra", () => {
    expect(validarPedido(pedido({ aceptaPoliticas: false }), AHORA)).toMatch(/políticas/);
  });
  it("correo y WhatsApp", () => {
    expect(validarPedido(pedido({ email: "ana@" }), AHORA)).toMatch(/correo/);
    expect(validarPedido(pedido({ whatsapp: "123" }), AHORA)).toMatch(/WhatsApp/);
    expect(validarPedido(pedido({ nombre: " " }), AHORA)).toMatch(/nombre/);
  });
  it("el pedido completo pasa", () => {
    expect(validarPedido(pedido(), AHORA)).toBeNull();
  });
});

describe("folio", () => {
  it("empieza con BJ y es corto", () => {
    const f = nuevoFolio(AHORA, () => 0.5);
    expect(f).toMatch(/^BJ[0-9A-Z]{8,12}$/);
  });
});

describe("solo los horarios de agencia (correo de Las Pozas, 11 dic 2026)", () => {
  it("8:00 solo sábado y domingo; 11:30, 13:00 y 14:00 todos los días", () => {
    expect(horariosDeAgencia("2026-12-12")).toEqual(["08:00", "11:30", "13:00", "14:00"]); // sábado
    expect(horariosDeAgencia("2026-12-13")).toEqual(["08:00", "11:30", "13:00", "14:00"]); // domingo
    expect(horariosDeAgencia("2026-12-14")).toEqual(["11:30", "13:00", "14:00"]); // lunes
    expect(esHorarioDeAgencia("2026-12-14", "08:00")).toBe(false);
  });
  it("un horario del público (9:00, 15:30) o las 8:00 entre semana no se venden", () => {
    const lejos = new Date("2026-11-20T12:00:00-06:00");
    expect(validarPedido(pedido({ fecha: "2026-12-14", hora: "09:00" }), lejos)).toMatch(/no está a la venta/);
    expect(validarPedido(pedido({ fecha: "2026-12-14", hora: "08:00" }), lejos)).toMatch(/no está a la venta/);
    expect(validarPedido(pedido({ fecha: "2026-12-12", hora: "08:00" }), lejos)).toBeNull();
  });
});
