import { describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { manejarEventoJardin, esCobroDelJardin, type DepsWebhookJardin, type OrdenWebhook } from "../jardin/webhook";
import { productoDelPago } from "../reservaWeb";
import { armarAlertaCompra, armarPagoRecibido, armarVoucher, fechaLarga, horaBonita } from "../jardin/correos";

const stripe = new Stripe("sk_test_falsa", { apiVersion: "2024-06-20" });
const SECRETO = "whsec_prueba";

const META = { source: "huasteca-potosina.com", producto: "boletos-jardin", ordenId: "ord_1", folio: "BJTEST" };

function sesion(extra: Partial<Stripe.Checkout.Session> = {}) {
  return { id: "cs_test_1", object: "checkout.session", payment_status: "paid", amount_total: 60000, payment_intent: "pi_1", metadata: META, ...extra };
}
function evento(type: string, obj: unknown): Stripe.Event {
  return { id: "evt_1", object: "event", type, data: { object: obj } } as unknown as Stripe.Event;
}

/** Una base en memoria con las mismas reglas atómicas que Prisma. */
function baseFalsa(inicial: Partial<OrdenWebhook & { pi: string | null }> = {}) {
  const o = { id: "ord_1", folio: "BJTEST", total: 600, estado: "pendiente_pago", alertaEnviadaEn: null as Date | null, pi: null as string | null, ...inicial };
  const alertas: string[] = [];
  const clientes: string[] = [];
  const deps: DepsWebhookJardin = {
    async marcarPagada(id, d) {
      if (id !== o.id || !["pendiente_pago", "cancelado"].includes(o.estado)) return null;
      o.estado = "pagado"; o.pi = d.paymentIntentId;
      return { ...o };
    },
    async buscar(id) { return id === o.id ? { ...o } : null; },
    async reclamarAlerta() { if (o.alertaEnviadaEn) return false; o.alertaEnviadaEn = new Date(); return true; },
    async soltarAlerta() { o.alertaEnviadaEn = null; },
    async marcarCancelada(id) { if (o.estado !== "pendiente_pago") return false; o.estado = "cancelado"; return true; },
    async marcarReembolsada(pi) { if (pi !== o.pi || o.estado === "reembolsado") return null; o.estado = "reembolsado"; return { ...o }; },
    alertarManolo: vi.fn(async (id: string) => { alertas.push(id); }),
    avisarCliente: vi.fn(async (id: string) => { clientes.push(id); }),
    log: vi.fn(),
  };
  return { o, deps, alertas, clientes };
}

describe("firma del webhook", () => {
  it("un evento firmado con el secreto se acepta; uno alterado, no", () => {
    const payload = JSON.stringify(evento("checkout.session.completed", sesion()));
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret: SECRETO });
    const ev = stripe.webhooks.constructEvent(payload, header, SECRETO);
    expect(ev.type).toBe("checkout.session.completed");
    expect(esCobroDelJardin((ev.data.object as Stripe.Checkout.Session).metadata)).toBe(true);
    expect(() => stripe.webhooks.constructEvent(payload.replace("60000", "100"), header, SECRETO)).toThrow();
    expect(() => stripe.webhooks.constructEvent(payload, header, "whsec_otro")).toThrow();
  });
});

describe("pago confirmado", () => {
  it("pendiente → pagado, alerta a Manolo y correo al cliente", async () => {
    const b = baseFalsa();
    expect(await manejarEventoJardin(evento("checkout.session.completed", sesion()), b.deps)).toBe("pagado");
    expect(b.o.estado).toBe("pagado");
    expect(b.o.pi).toBe("pi_1");
    expect(b.alertas).toEqual(["ord_1"]);
    expect(b.clientes).toEqual(["ord_1"]);
  });

  it("si Stripe repite el evento, no se manda nada dos veces", async () => {
    const b = baseFalsa();
    const ev = evento("checkout.session.completed", sesion());
    await manejarEventoJardin(ev, b.deps);
    expect(await manejarEventoJardin(ev, b.deps)).toBe("ya-pagado");
    expect(b.alertas).toHaveLength(1);
    expect(b.clientes).toHaveLength(1);
  });

  it("si la alerta falla, se suelta y se lanza (Stripe reintenta y entonces sí sale)", async () => {
    const b = baseFalsa();
    (b.deps.alertarManolo as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("Brevo caído"));
    const ev = evento("checkout.session.completed", sesion());
    await expect(manejarEventoJardin(ev, b.deps)).rejects.toThrow("Brevo caído");
    expect(b.o.estado).toBe("pagado");
    expect(b.o.alertaEnviadaEn).toBeNull();
    expect(await manejarEventoJardin(ev, b.deps)).toBe("ya-pagado");
    expect(b.alertas).toEqual(["ord_1"]);
  });

  it("si falla solo el correo al cliente, no se reintenta todo", async () => {
    const b = baseFalsa();
    (b.deps.avisarCliente as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("rebotó"));
    expect(await manejarEventoJardin(evento("checkout.session.completed", sesion()), b.deps)).toBe("pagado");
    expect(b.deps.log).toHaveBeenCalledWith("jardin_correo_cliente_fallo", expect.anything());
  });

  it("monto distinto al de la orden: se registra", async () => {
    const b = baseFalsa();
    await manejarEventoJardin(evento("checkout.session.completed", sesion({ amount_total: 50000 })), b.deps);
    expect(b.deps.log).toHaveBeenCalledWith("jardin_monto_distinto", expect.objectContaining({ esperado: 60000, cobrado: 50000 }));
  });

  it("sin pagar (payment_status unpaid) no cambia nada", async () => {
    const b = baseFalsa();
    expect(await manejarEventoJardin(evento("checkout.session.completed", sesion({ payment_status: "unpaid" })), b.deps)).toBe("ignorado");
    expect(b.o.estado).toBe("pendiente_pago");
  });

  it("una sesión de otro producto (curso, tours) se ignora", async () => {
    const b = baseFalsa();
    const otra = sesion({ metadata: { producto: "curso_ia" } });
    expect(await manejarEventoJardin(evento("checkout.session.completed", otra), b.deps)).toBe("ignorado");
    expect(b.alertas).toHaveLength(0);
  });

  it("orden inexistente: lanza (500 y Stripe reintenta)", async () => {
    const b = baseFalsa();
    const s = sesion({ metadata: { ...META, ordenId: "no-existe" } });
    await expect(manejarEventoJardin(evento("checkout.session.completed", s), b.deps)).rejects.toThrow(/no existe/);
  });
});

describe("expirada y reembolso", () => {
  it("sesión expirada → cancelado", async () => {
    const b = baseFalsa();
    expect(await manejarEventoJardin(evento("checkout.session.expired", sesion({ payment_status: "unpaid" })), b.deps)).toBe("cancelado");
    expect(b.o.estado).toBe("cancelado");
  });

  it("una pagada no se cancela por expirar", async () => {
    const b = baseFalsa({ estado: "pagado" });
    expect(await manejarEventoJardin(evento("checkout.session.expired", sesion()), b.deps)).toBe("ignorado");
    expect(b.o.estado).toBe("pagado");
  });

  it("reembolso total → reembolsado; parcial o de otro cobro, no", async () => {
    const b = baseFalsa({ estado: "comprado_en_las_pozas", pi: "pi_1" });
    expect(await manejarEventoJardin(evento("charge.refunded", { payment_intent: "pi_1", refunded: false }), b.deps)).toBe("ignorado");
    expect(await manejarEventoJardin(evento("charge.refunded", { payment_intent: "pi_otro", refunded: true }), b.deps)).toBe("ignorado");
    expect(await manejarEventoJardin(evento("charge.refunded", { payment_intent: "pi_1", refunded: true, refunds: { data: [{ id: "re_1" }] } }), b.deps)).toBe("reembolsado");
    expect(b.o.estado).toBe("reembolsado");
  });
});

describe("no se confunde con tours", () => {
  it("productoDelPago lo trata como ajeno (sin tourId)", () => {
    expect(productoDelPago(META)).toBe("ajeno");
  });
});

describe("correos", () => {
  const orden = {
    id: "ord_1", folio: "BJTEST", fechaVisita: "2026-12-05", horario: "13:30", adultos: 2, reducidos: 1, menores: 1,
    subtotalBoletos: 480, cargoServicio: 120, total: 600, nombre: "Ana <b>López</b>", email: "ana@ejemplo.com",
    whatsapp: "4811234567", locale: "es", politicasAceptadasEn: new Date(), fuenteDisponibilidad: "las-pozas",
  };
  it("fechas y horas legibles", () => {
    expect(fechaLarga("2026-12-05")).toBe("sábado 5 de diciembre de 2026");
    expect(fechaLarga("2026-12-05", true)).toBe("Saturday, December 5, 2026");
    expect(horaBonita("13:30")).toBe("1:30 pm");
    expect(horaBonita("12:00")).toBe("12:00 pm");
  });
  it("la alerta trae todo para comprar y escapa el nombre", () => {
    const a = armarAlertaCompra(orden);
    expect(a.subject).toContain("4 boletos");
    expect(a.html).toContain("boletos.laspozasxilitla.org.mx/guest");
    expect(a.html).toContain("Ana &lt;b&gt;López&lt;/b&gt;");
    expect(a.html).not.toContain("<b>López</b>");
  });
  it("al cliente: desglose, sin factura y guía en taquilla", () => {
    const c = armarPagoRecibido(orden);
    expect(c.html).toContain("$480 MXN");
    expect(c.html).toContain("$120 MXN");
    expect(c.html).toContain("$600 MXN");
    expect(c.html).toMatch(/No emitimos facturas/);
    expect(armarVoucher(orden).html).toMatch(/taquilla de pre-reservas/);
    expect(armarVoucher({ ...orden, locale: "en" }).subject).toMatch(/voucher/);
  });
  it("con guía en inglés, los correos dicen $60 y la alerta lo marca", () => {
    const o = { ...orden, guiaIngles: true };
    expect(armarVoucher(o).html).toContain("guía en inglés</strong> se paga ahí: $60");
    expect(armarPagoRecibido(o).html).toContain("en inglés que se paga en el jardín: $60");
    expect(armarAlertaCompra(o).html).toContain("EN INGLÉS");
    expect(armarVoucher(orden).html).toContain("$30 por persona");
  });
});
