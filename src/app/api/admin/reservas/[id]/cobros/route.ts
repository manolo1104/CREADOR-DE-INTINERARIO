import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sesionActual } from "@/lib/admin/sesion";
import { esDeOficina, puedeHacer } from "@/lib/admin/usuarios";
import { hoyMX } from "@/lib/dates";
import { montoCobrado } from "@/lib/admin/kpis";
import {
  cobrosDeReserva, registrarCobro, anularCobro, marcarEntregado, editarCobro,
  metodoValido, requiereComprobante, cobroRepetidoReciente,
} from "@/lib/admin/cobros";
import { avisoCobroRepetido } from "@/lib/admin/cobroRepetido";
import { RECEPTORES_VIGENTES } from "@/lib/admin/equipo";
import { evidenciasUsables, puedeAnularCobro } from "@/lib/admin/candadosCobro";

/**
 * Los comprobantes que manda la pantalla y de verdad sirven: existen, son de
 * esta reserva y no cuelgan ya de otro cobro (lote 3, 5 nov 2026). Antes bastaba
 * mandar cualquier id para pasar el «comprobante obligatorio».
 */
async function comprobantesUsables(pedidos: unknown, reservaId: string): Promise<string[]> {
  const ids = Array.isArray(pedidos) ? pedidos.filter((x): x is string => typeof x === "string").slice(0, 10) : [];
  if (!ids.length) return [];
  const encontrados = await prisma.evidencia.findMany({ where: { id: { in: ids } }, select: { id: true, bookingId: true, movimientoId: true } });
  return evidenciasUsables(ids, encontrados, reservaId);
}

/** Lo que figura cobrado de la reserva ahora (la pantalla lo pinta tras cada acción). */
async function depositoActual(reservaId: string): Promise<number> {
  return (await prisma.tourBooking.findUnique({ where: { id: reservaId }, select: { depositoPagado: true } }))?.depositoPagado ?? 0;
}

/**
 * Quién tiene el dinero: solo los dos socios (Manolo, 20 oct 2026). Antes era
 * texto libre y se anotaba «Erick», «Sitio web», «Guía del tour»…, y el corte no
 * podía saber de quién era cada peso para las cuentas con Martín.
 */
const esReceptor = (v: unknown): v is string => typeof v === "string" && RECEPTORES_VIGENTES.includes(v);
// 14 dic 2026: Martín ya no recibe cobros nuevos, pero un cobro viejo suyo se
// puede corregir (método, comprobante) sin cambiarle quién lo recibió.

export const dynamic = "force-dynamic";

// GET → los cobros de una reserva, con sus comprobantes.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    // Cobros y comprobantes son dinero: solo la oficina (lote 8, 10 nov 2026). El guía, aunque
    // Manolo le abra una pestaña que use esta API, no los recibe.
    const quien = await sesionActual();
    if (!quien || !esDeOficina(quien.rol)) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
    return NextResponse.json(await cobrosDeReserva(params.id));
  } catch (e: any) {
    console.error("admin/cobros GET:", e?.message);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

// POST → registrar un cobro de esta reserva.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const sesion = await sesionActual();
    if (!sesion || !puedeHacer(sesion.rol, "registrarCobro")) {
      return NextResponse.json({ error: "Tu cuenta no puede registrar cobros" }, { status: 403 });
    }

    const b = await req.json();
    const monto  = Math.round(Number(b?.monto) || 0);
    const metodo = b?.metodo;

    if (monto <= 0)          return NextResponse.json({ error: "El monto tiene que ser mayor a cero" }, { status: 400 });
    if (!metodoValido(metodo)) return NextResponse.json({ error: "Elige cómo entró el dinero" }, { status: 400 });

    // 🔴 El comprobante se sube ANTES que el cobro (la subida devuelve su id) y
    // aquí se comprueba que llegó. Al revés no se puede: un archivo necesita el
    // renglón al que colgarse, y un renglón sin comprobante ya estaría guardado.
    // Solo cuentan los de esta reserva que no son ya de otro cobro (5 nov 2026).
    const evidenciaIds = await comprobantesUsables(b?.evidenciaIds, params.id);
    if (requiereComprobante(metodo) && evidenciaIds.length === 0) {
      return NextResponse.json(
        { error: "Ese método necesita comprobante: sube la captura o el PDF." },
        { status: 400 },
      );
    }
    if (!esReceptor(b?.recibidoPor)) {
      return NextResponse.json({ error: `Elige quién lo recibió: ${RECEPTORES_VIGENTES.join(" o ")}.` }, { status: 400 });
    }

    const reserva = await prisma.tourBooking.findUnique({
      where: { id: params.id },
      // `createdAt` para que un cobro anulado (reembolso) no la dé por liquidada.
      select: { totalAmount: true, depositoPagado: true, stripePaymentIntentId: true, createdAt: true },
    });
    if (!reserva) return NextResponse.json({ error: "Esa reserva no existe" }, { status: 404 });

    // Mismo criterio que `montoCobrado()`: una reserva pagada por Stripe puede
    // tener el depósito en cero y no deber nada.
    const yaCobrado = montoCobrado(reserva);
    const saldo     = reserva.totalAmount - yaCobrado;

    // 🔴 DESGLOSAR ≠ COBRAR.
    // Una reserva que ya figura cobrada pero sin ningún renglón (las anteriores
    // a este módulo, y las que nacen de una cotización con anticipo acordado)
    // no necesita dinero nuevo: necesita que alguien diga CÓMO entró el que ya
    // está contado. Sin este modo, el panel contestaba "esta reserva solo debe
    // $0" y no había forma de registrar nada.
    const desglosar = !!b?.desglosar;
    if (desglosar) {
      const cuantos = await prisma.movimiento.count({ where: { reservaId: params.id, tipo: "cobro" } });
      if (cuantos > 0) {
        return NextResponse.json({ error: "Esta reserva ya dice cómo entró su dinero" }, { status: 400 });
      }
      if (monto > yaCobrado) {
        return NextResponse.json(
          { error: `Solo figuran $${yaCobrado.toLocaleString("es-MX")} cobrados. Para registrar dinero nuevo, desglosa primero lo que ya había.` },
          { status: 400 },
        );
      }
    } else if (monto > saldo && !b?.forzar) {
      // Pasarse del total casi siempre es un dedazo, pero a veces es real
      // (se sumó gente el día del tour): se avisa y se deja confirmar.
      return NextResponse.json(
        {
          error: saldo > 0
            ? `Esta reserva solo debe $${saldo.toLocaleString("es-MX")}. Revisa el monto.`
            : "Esta reserva ya está liquidada.",
          saldo,
          sePuedeForzar: true,
        },
        { status: 400 },
      );
    }

    // 🔴 ¿El mismo pago dos veces? (revisión del lote 1, 5 nov 2026). Dos
    // personas que convierten la misma cotización a la vez, o la liga que se
    // paga mientras alguien tiene abierto este cuadro, dejaban el anticipo
    // registrado dos veces. Si en la última hora entró en esta reserva un
    // cobro igual, se pregunta; si de verdad es otro pago, `forzar` lo registra.
    if (!desglosar && !b?.forzar) {
      const igual = await cobroRepetidoReciente(params.id, monto);
      if (igual) {
        return NextResponse.json(
          { error: avisoCobroRepetido(igual, new Date()), sePuedeForzar: true, repetido: true, cobros: await cobrosDeReserva(params.id) },
          { status: 409 },
        );
      }
    }

    const r = await registrarCobro({
      reservaId:   params.id,
      monto,
      metodo,
      fecha:       b?.fecha,
      recibidoPor: String(b.recibidoPor),
      folio:       b?.folio,
      nota:        b?.nota ?? (desglosar ? "Se registró cómo entró dinero que ya figuraba cobrado" : null),
      creadoPor:   sesion.nombre,
      sinRescate:  desglosar,
    });
    // 🔴 Desglose PARCIAL (revisión del 4 nov 2026): antes se quedaba solo lo
    // desglosado y el resto del dinero ya cobrado desaparecía. Lo que falta queda
    // en un renglón aparte («otro»), para corregirle el método cuando se sepa.
    if (desglosar && monto < yaCobrado) {
      const resto = await registrarCobro({
        reservaId: params.id, monto: yaCobrado - monto, metodo: "otro", fecha: b?.fecha, creadoPor: sesion.nombre, sinRescate: true,
        nota: "Lo que faltaba por desglosar de lo que ya figuraba cobrado. Corrige su método cuando se sepa.",
      });
      Object.assign(r, { cobrado: resto.cobrado, saldo: resto.saldo });
    }

    if (evidenciaIds.length) {
      await prisma.evidencia.updateMany({
        where: { id: { in: evidenciaIds }, bookingId: params.id, movimientoId: null },
        data:  { movimientoId: r.cobro.id },
      });
    }

    return NextResponse.json({ ok: true, ...r, cobros: await cobrosDeReserva(params.id) });
  } catch (e: any) {
    console.error("admin/cobros POST:", e?.message);
    return NextResponse.json({ error: e?.message || "Error interno" }, { status: 500 });
  }
}

// PATCH → anular un cobro, o dar por entregado el efectivo.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const sesion = await sesionActual();
    if (!sesion) return NextResponse.json({ error: "Sin sesión" }, { status: 403 });
    const b = await req.json();

    if (b?.accion === "anular") {
      const id     = String(b?.cobroId ?? "");
      const motivo = String(b?.motivo ?? "").trim();
      if (!motivo) return NextResponse.json({ error: "Escribe por qué se anula" }, { status: 400 });

      const cobro = await prisma.movimiento.findUnique({ where: { id } });
      if (!cobro || cobro.reservaId !== params.id) {
        return NextResponse.json({ error: "Ese cobro no es de esta reserva" }, { status: 404 });
      }
      // Quien anula movimientos, siempre. Y además quien lo capturó HOY, para
      // que un dedazo de la mañana no tenga que esperar a que llegue un socio.
      // 🔴 «Hoy» es el día en que se CAPTURÓ, no la fecha del cobro: esa se
      // puede editar, y se movía a hoy para anular uno viejo (5 nov 2026).
      if (!puedeAnularCobro({ puedeAnular: puedeHacer(sesion.rol, "anularMovimiento"), quien: sesion.nombre, creadoPor: cobro.creadoPor, creadoEn: cobro.createdAt, hoy: hoyMX() })) {
        return NextResponse.json(
          { error: "Solo puedes anular un cobro que tú registraste hoy. Pídeselo a un socio." },
          { status: 403 },
        );
      }
      const cobrado = await anularCobro(id, motivo, sesion.nombre);
      return NextResponse.json({ ok: true, cobrado, cobros: await cobrosDeReserva(params.id) });
    }

    // Corregir con qué método entró un cobro ya registrado. Lo puede hacer
    // quien registra cobros: decir bien de dónde salió un dinero que ya está
    // contado no mueve ninguna cifra, sólo el desglose.
    if (b?.accion === "editar") {
      if (!puedeHacer(sesion.rol, "registrarCobro")) {
        return NextResponse.json({ error: "Tu cuenta no puede tocar los cobros" }, { status: 403 });
      }
      const id = String(b?.cobroId ?? "");
      const cobro = await prisma.movimiento.findUnique({ where: { id } });
      if (!cobro || cobro.reservaId !== params.id) {
        return NextResponse.json({ error: "Ese cobro no es de esta reserva" }, { status: 404 });
      }
      if (b?.metodo !== undefined && !metodoValido(b.metodo)) {
        return NextResponse.json({ error: "Método de pago desconocido" }, { status: 400 });
      }
      if (b?.recibidoPor !== undefined && !esReceptor(b.recibidoPor) && b.recibidoPor !== cobro.recibidoPor) {
        return NextResponse.json({ error: `Elige quién lo recibió: ${RECEPTORES_VIGENTES.join(" o ")}.` }, { status: 400 });
      }
      // Pasar un cobro a un método que pide comprobante (la liga de pago, una
      // transferencia) exige el comprobante, igual que al registrarlo. Solo si
      // el método CAMBIA: los que registró Stripe solos no traen foto y se
      // pueden corregir de otra cosa sin inventarles una.
      // El comprobante nuevo cuenta solo si es de esta reserva y está libre.
      const evidenciaIds = await comprobantesUsables(b?.evidenciaIds, params.id);
      const evidenciaNueva = evidenciaIds.length > 0;
      if (b?.metodo !== undefined && b.metodo !== cobro.metodoPago && requiereComprobante(b.metodo) && !evidenciaNueva) {
        const tiene = await prisma.evidencia.count({ where: { movimientoId: id } });
        if (tiene === 0) {
          return NextResponse.json({ error: "Ese método necesita comprobante: sube la captura o el PDF." }, { status: 400 });
        }
      }
      await editarCobro(id, {
        metodo:      b?.metodo,
        fecha:       b?.fecha,
        folio:       b?.folio,
        recibidoPor: b?.recibidoPor,
      }, sesion.nombre);

      // El comprobante se sube aparte y llega aquí sólo para engancharlo.
      if (evidenciaIds.length) {
        await prisma.evidencia.updateMany({
          where: { id: { in: evidenciaIds }, bookingId: params.id, movimientoId: null },
          data:  { movimientoId: id },
        });
      }
      // Con lo cobrado de verdad: sin esto la pantalla ponía $0 (5 nov 2026).
      return NextResponse.json({ ok: true, cobrado: await depositoActual(params.id), cobros: await cobrosDeReserva(params.id) });
    }

    if (b?.accion === "entregar") {
      if (!puedeHacer(sesion.rol, "marcarEntregaEfectivo")) {
        return NextResponse.json({ error: "Solo un socio da por recibido el efectivo" }, { status: 403 });
      }
      const ids = Array.isArray(b?.cobroIds) ? b.cobroIds.map(String) : [];
      const total = await marcarEntregado(ids, sesion.nombre, sesion.nombre);
      return NextResponse.json({ ok: true, total, cobrado: await depositoActual(params.id), cobros: await cobrosDeReserva(params.id) });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (e: any) {
    console.error("admin/cobros PATCH:", e?.message);
    return NextResponse.json({ error: e?.message || "Error interno" }, { status: 500 });
  }
}
