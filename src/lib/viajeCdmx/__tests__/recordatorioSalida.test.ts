import { writeFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.BAJA_SECRET ||= "secreto-de-prueba";

const h = vi.hoisted(() => ({
  marca: null as null | { value: string }, lista: [] as { id: string; nombre: string; email: string; estado: string; avisadoEl: Date | null }[],
  bajas: [] as string[], apartaron: [] as string[], enviar: vi.fn(), actualizar: vi.fn(),
}));
vi.mock("@/lib/stripe", () => ({ stripe: {} }));
vi.mock("@/lib/brevo", () => ({ sendBrevoEmail: h.enviar, correosEquipo: () => [] }));
vi.mock("@/lib/estaDeBaja", () => ({ estaDeBaja: async (e: string) => h.bajas.includes(e) }));
vi.mock("../cupo", () => ({ libres: () => 10, ocupacionDeVarias: async () => new Map([["s1", {}]]) }));
vi.mock("../salidas", () => ({ aVista: () => ENERO }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  config: {
    findUnique: async () => h.marca,
    create: async ({ data }: { data: { value: string } }) => { h.marca = data; },
    update: async ({ data }: { data: { value: string } }) => { h.marca = data; },
  },
  salidaGrupal: { findFirst: async () => ({ id: "s1", estado: "publicada", fechaSalida: "2027-01-28", abreEl: new Date("2026-12-09"), fechaCorte: new Date("2027-01-15T05:59:59Z") }) },
  listaEspera: { findMany: async () => h.lista, updateMany: h.actualizar },
  tourBooking: { count: async ({ where }: { where: { customerEmail: { equals: string } } }) => (h.apartaron.includes(where.customerEmail.equals) ? 1 : 0) },
} }));

import { recordatorioSalida } from "../correos";
import { recordatorioUnico } from "../tareas";
import type { SalidaVista } from "../salidas";

const ENERO: SalidaVista = {
  id: "s1", fechaSalida: "2027-01-28", fechaRegreso: "2027-02-01", capacidad: 12, minimo: 10, estado: "disponible", disponibles: 10, enPago: 0, confirmados: 2,
  precioVigente: 9450, precio: 9450, precioPreventa: null, enPreventa: false, abreEl: "2026-12-09T06:00:00.000Z", finPreventa: null,
  fechaCorte: "2027-01-15T05:59:59.000Z", saldoDiasAntes: 14, saldoVence: "2027-01-14", estadoBase: "publicada",
};
const AHORA = new Date("2026-12-26T20:00:00Z");
const fila = (id: string, email: string, estado = "seguimiento3", avisado: string | null = "2026-12-23T10:00:00Z") =>
  ({ id, nombre: "Ana Prueba", email, estado, avisadoEl: avisado ? new Date(avisado) : null });

beforeEach(() => { h.marca = null; h.lista = []; h.bajas = []; h.apartaron = []; h.enviar.mockReset(); h.actualizar.mockReset(); });

describe("recordatorio de la salida de enero", () => {
  it("lleva fecha, cierre, precio, anticipo, lugares, garantía y baja", () => {
    const c = recordatorioSalida("María Ejemplo", "maria@example.com", ENERO)!;
    for (const t of ["María, el viaje sale el", "14 de enero", "$9,450", "$945", "Quedan 10 de 12 lugares", "mínimo de 10", "fecha=2027-01-28", "/baja?t="]) expect(c.htmlContent).toContain(t);
    if (process.env.PREVIEW_OUT) writeFileSync(process.env.PREVIEW_OUT, c.htmlContent);
    if (process.env.PREVIEW_OUT) console.log(c.subject, "\n", c.textContent);
  });
  it("sin lugares no hay correo", () => {
    expect(recordatorioSalida("Ana", "a@example.com", { ...ENERO, estado: "agotado", disponibles: 0 })).toBeNull();
  });
  it("uno por persona; salta recientes, bajas y quien ya apartó; no se repite", async () => {
    h.lista = [fila("1", "a@example.com"), fila("2", "A@example.com"), fila("3", "reciente@example.com", "avisado", "2026-12-26T10:00:00Z"),
      fila("4", "baja@example.com"), fila("5", "aparto@example.com"), fila("6", "b@example.com", "esperando", null)];
    h.bajas = ["baja@example.com"]; h.apartaron = ["aparto@example.com"];
    expect(await recordatorioUnico(AHORA)).toEqual({ enviados: 2, fallos: 0, saltados: 3 });
    expect(h.actualizar.mock.calls[0][0].where.id.in).toEqual(["1", "2"]);
    expect(await recordatorioUnico(AHORA)).toEqual({ enviados: 0, ya: true });
    expect(h.enviar).toHaveBeenCalledTimes(2);
  });
  it("si un envío falla, sigue con los demás", async () => {
    h.lista = [fila("1", "a@example.com"), fila("2", "b@example.com")];
    h.enviar.mockRejectedValueOnce(new Error("brevo"));
    expect(await recordatorioUnico(AHORA)).toEqual({ enviados: 1, fallos: 1, saltados: 0 });
  });
});
