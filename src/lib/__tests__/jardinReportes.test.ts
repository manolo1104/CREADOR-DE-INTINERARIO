import { describe, expect, it } from "vitest";
import { resumirJardin } from "../jardin/reportes";
import { puedeHacer } from "../jardin/admin";

const o = (estado: string, extra: Partial<{ adultos: number; reducidos: number; menores: number }> = {}) => {
  const adultos = extra.adultos ?? 2, reducidos = extra.reducidos ?? 1, menores = extra.menores ?? 1;
  const subtotalBoletos = adultos * 180 + reducidos * 120;
  const cargoServicio = (adultos + reducidos) * 40;
  return { estado, adultos, reducidos, menores, subtotalBoletos, cargoServicio, total: subtotalBoletos + cargoServicio };
};

describe("reporte de boletos del jardín", () => {
  it("separa lo que va a Las Pozas del cargo por servicio", () => {
    const r = resumirJardin([o("pagado"), o("voucher_enviado"), o("comprado_en_las_pozas")]);
    expect(r.ordenes).toBe(3);
    expect(r.boletos).toBe(12);
    expect(r.ventas).toBe(1800);
    expect(r.costoBoletos).toBe(1440);
    expect(r.cargoServicio).toBe(360);
    expect(r.comisionStripe).toBe(Math.round(1800 * 0.036 * 1.16)); // 75
    expect(r.margenNeto).toBe(360 - 75);
  });

  it("no cuenta pendientes, canceladas ni reembolsadas", () => {
    const r = resumirJardin([o("pendiente_pago"), o("cancelado"), o("reembolsado"), o("pagado")]);
    expect(r.ordenes).toBe(1);
    expect(r.ventas).toBe(600);
  });

  it("cuenta lo que falta comprar y enviar", () => {
    const r = resumirJardin([o("pagado"), o("pagado"), o("comprado_en_las_pozas"), o("voucher_enviado")]);
    expect(r.porComprar).toBe(2);
    expect(r.porEnviar).toBe(1);
  });
});

describe("acciones del panel por estado", () => {
  it("el voucher se sube solo a órdenes pagadas", () => {
    expect(puedeHacer("subir-voucher", "pagado", false)).toBeNull();
    expect(puedeHacer("subir-voucher", "pendiente_pago", false)).toMatch(/pagada/);
    expect(puedeHacer("subir-voucher", "reembolsado", false)).toMatch(/pagada/);
  });
  it("enviar pide voucher y orden comprada", () => {
    expect(puedeHacer("enviar", "comprado_en_las_pozas", false)).toMatch(/voucher/);
    expect(puedeHacer("enviar", "comprado_en_las_pozas", true)).toBeNull();
    expect(puedeHacer("enviar", "pagado", true)).toMatch(/comprada/);
    expect(puedeHacer("enviar", "voucher_enviado", true)).toBeNull(); // reenviar
  });
  it("el reembolso total solo antes de mandar el voucher", () => {
    expect(puedeHacer("reembolsar", "pagado", false)).toBeNull();
    expect(puedeHacer("reembolsar", "comprado_en_las_pozas", true)).toBeNull();
    expect(puedeHacer("reembolsar", "voucher_enviado", true)).toMatch(/ya se envió/);
    expect(puedeHacer("reembolsar", "reembolsado", false)).toMatch(/pagada/);
  });
});
