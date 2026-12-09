import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// La liga de baja se firma: en pruebas, con un secreto de mentira.
process.env.BAJA_SECRET ||= "secreto-de-prueba";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/brevo", () => ({ sendBrevoEmail: vi.fn(), correosEquipo: () => [] }));
vi.mock("@/lib/estaDeBaja", () => ({ estaDeBaja: async () => false }));

import { invitacionFechas, seguimientoViaje } from "../correos";
import type { SalidaVista } from "../salidas";

const fecha = (fechaSalida: string, fechaRegreso: string, extra: Partial<SalidaVista> = {}): SalidaVista => ({
  id: fechaSalida, fechaSalida, fechaRegreso, capacidad: 12, minimo: 10, estado: "disponible", disponibles: 12, enPago: 0, confirmados: 0,
  precioVigente: 9450, precio: 9450, precioPreventa: null, enPreventa: false, abreEl: "2026-12-08T06:00:00.000Z", finPreventa: null,
  fechaCorte: "2027-01-15T05:59:59.000Z", saldoDiasAntes: 14, saldoVence: "2027-01-14", estadoBase: "publicada", ...extra,
});
const TRES = [fecha("2027-01-28", "2027-02-01"), fecha("2027-03-11", "2027-03-15"), fecha("2027-03-24", "2027-03-28")];

describe("invitación a la lista de espera", () => {
  it("lleva todas las fechas abiertas, el precio y el cambio de formato", () => {
    const c = invitacionFechas("María Ejemplo", "maria@example.com", TRES)!;
    expect(c.subject).toContain("Ya hay fechas");
    for (const f of TRES) expect(c.htmlContent).toContain(`fecha=${f.fechaSalida}`);
    expect(c.htmlContent).toContain("María, ya hay fechas.");
    expect(c.htmlContent).toContain("$9,450");
    expect(c.htmlContent).toContain("4 días y 3 noches");
    expect(c.htmlContent).toContain("Quedan 12 de 12 lugares");
    // Se puede abrir en el navegador: PREVIEW_OUT=/ruta/archivo.html
    if (process.env.PREVIEW_OUT) writeFileSync(process.env.PREVIEW_OUT, c.htmlContent);
  });

  it("no invita a fechas agotadas o cerradas, ni manda nada sin fechas", () => {
    const c = invitacionFechas("Ana", "ana@example.com", [fecha("2027-01-28", "2027-02-01", { estado: "agotado", disponibles: 0 }), TRES[1]])!;
    expect(c.htmlContent).not.toContain("fecha=2027-01-28");
    expect(c.htmlContent).toContain("fecha=2027-03-11");
    expect(invitacionFechas("Ana", "ana@example.com", [])).toBeNull();
  });

  it("la secuencia son tres correos distintos, con las fechas reales y sin el nombre si no lo dejó", () => {
    const [a, b, c] = ([1, 2, 3] as const).map((p) => seguimientoViaje(p, "", "x@example.com", TRES)!);
    expect(new Set([a.subject, b.subject, c.subject]).size).toBe(3);
    expect(a.htmlContent).toContain("Cascadas del Meco");
    expect(a.htmlContent).toContain("Así se viven los 4 días.");
    expect(b.htmlContent).toContain("$9,450");
    expect(c.htmlContent).toContain("14 de enero");
    for (const x of [a, b, c]) expect(x.htmlContent).toContain("Quedan 12 de 12 lugares");
    expect(seguimientoViaje(1, "Ana", "ana@example.com", [])).toBeNull();
    // Vistas previas: PREVIEW_OUT=/ruta/archivo.html → archivo-seguimiento-N.html
    if (process.env.PREVIEW_OUT) [a, b, c].forEach((x, i) => writeFileSync(process.env.PREVIEW_OUT!.replace(/\.html$/, `-seguimiento-${i + 1}.html`), x.htmlContent));
  });
});
