"use client";

import { cobradoDe } from "@/lib/admin/dinero";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2, Banknote, ArrowLeftRight, Building2, CreditCard, MoreHorizontal, Check, Pencil } from "lucide-react";
import { METODOS_COBRO, avisoDeCobro, requiereComprobante, type AccionCobro, type MetodoCobro } from "@/lib/admin/metodosCobro";
import { RECEPTORES_VIGENTES } from "@/lib/admin/equipo";
import { playClick, playSuccess, playError } from "@/lib/admin/sfx";
import Comprobantes, { type ArchivoComprobante } from "./Comprobantes";
import VerificarCobro from "./VerificarCobro";

const fmx = (n: number) => `$${n.toLocaleString("es-MX")}`;
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

const ICONO: Record<string, typeof Banknote> = {
  efectivo: Banknote, transferencia: ArrowLeftRight, deposito: Building2,
  stripe: CreditCard, otro: MoreHorizontal,
};

export interface CobroFila {
  id: string;
  fecha: string;
  monto: number;
  metodo: string;
  metodoLabel: string;
  recibidoPor: string | null;
  entregadoA: string | null;
  entregadoAt: string | null;
  nota: string | null;
  /** Folio, últimos 4 dígitos o sesión de Stripe: se precarga al corregir. */
  referencia: string | null;
  anulado: boolean;
  motivoAnulacion: string | null;
  creadoPor: string | null;
  comprobantes: { id: string; nombreArchivo: string; tipoMime: string }[];
  /** Verificado contra el banco (12 nov 2026). */
  verificacion?: { via: string; por: string | null; en: string } | null;
  claveRastreo?: string | null;
  bancoEmisor?: string | null;
}

/** Transferencias y depósitos: lo que se puede verificar contra el banco. */
const VERIFICABLES = ["transferencia", "deposito"];

export interface ReservaCobrable {
  id: string;
  confirmationNumber: string;
  customerName: string;
  totalAmount: number;
  depositoPagado: number;
  stripePaymentIntentId: string | null;
  /** Lleva el `_meta` con el anticipo acordado al cotizar. */
  lineItems?: unknown;
}

/** Lo que se acordó cobrar de entrada al hacer la cotización, si se sabe. */
function anticipoDe(lineItems: unknown): number {
  if (!Array.isArray(lineItems)) return 0;
  const meta = (lineItems as any[]).find(l => l && l._meta);
  return Math.round(Number(meta?.anticipoAcordado) || 0);
}

/**
 * Registrar el dinero que entra por una reserva.
 *
 * Pensado para usarse desde el teléfono con una mano mientras el cliente está
 * enfrente: el método son botones grandes (no un desplegable), el monto llega
 * prellenado con lo que falta, y quien recibe es quien entró al panel.
 */
export default function CobroModal({
  reserva, quien, onClose, onGuardado,
}: {
  reserva: ReservaCobrable;
  quien: string;
  onClose: () => void;
  /**
   * El dinero cambió: se registró o se anuló un cobro. Corregir el método o la
   * referencia NO lo llama (lote 3, 5 nov 2026): antes ponía «$0 cobrado» en
   * la lista y avisaba «Cobro registrado» sin haber registrado nada.
   */
  onGuardado: (cobrado: number, que: Exclude<AccionCobro, "corregido">) => void;
}) {
  const yaCobrado = cobradoDe(reserva as Parameters<typeof cobradoDe>[0]);
  const saldo = Math.max(0, reserva.totalAmount - yaCobrado);

  // 🔴 Lo primero que entra casi nunca es el total: es el anticipo que se
  // acordó al cotizar. Proponer el saldo entero obligaba a borrarlo y teclear
  // la cifra que el panel ya sabía.
  const anticipo  = anticipoDe(reserva.lineItems);
  const propuesta = yaCobrado === 0 && anticipo > 0 && anticipo <= saldo ? anticipo : saldo;

  const [cobros,   setCobros]   = useState<CobroFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState("");
  /** El servidor dijo que se pasa del saldo, pero deja confirmarlo. */
  const [puedeForzar, setPuedeForzar] = useState(false);
  /**
   * El servidor vio un cobro igual de hace poco en esta reserva (5 nov 2026):
   * la liga que se pagó mientras este cuadro estaba abierto, u otra persona que
   * registró el mismo pago. El aviso se queda a la vista hasta decidir.
   */
  const [repetido, setRepetido] = useState("");

  /**
   * 🔴 Dinero que ya figura cobrado pero sin un solo renglón que diga cómo
   * entró: las reservas anteriores a este módulo y las que nacen de una
   * cotización con anticipo acordado. Aquí no se cobra nada nuevo — se
   * DESGLOSA lo que ya está contado. Sin esto el panel contestaba "esta
   * reserva solo debe $0" y no dejaba registrar nada.
   */
  const sinDesglose = !cargando && yaCobrado > 0 && cobros.length === 0;

  const [monto,       setMonto]       = useState(propuesta > 0 ? String(propuesta) : "");
  const [montoTocado, setMontoTocado] = useState(false);
  const [metodo,      setMetodo]      = useState<MetodoCobro | "">("");
  const [fecha,       setFecha]       = useState(hoy());
  // Arranca con quien abrió la ventana si puede recibir cobros; si no, con el primero (hoy solo Manolo).
  const [recibidoPor, setRecibidoPor] = useState(RECEPTORES_VIGENTES.includes(quien) ? quien : RECEPTORES_VIGENTES.length === 1 ? RECEPTORES_VIGENTES[0] : "");
  const [folio,       setFolio]       = useState("");
  const [nota,        setNota]        = useState("");
  const [archivos,    setArchivos]    = useState<ArchivoComprobante[]>([]);

  const exigeComprobante = useMemo(
    () => METODOS_COBRO.find(m => m.id === metodo)?.comprobante ?? false,
    [metodo],
  );

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  useEffect(() => {
    fetch(`/api/admin/reservas/${reserva.id}/cobros`)
      .then(r => r.json())
      .then(d => setCobros(Array.isArray(d) ? d : []))
      .catch(() => setCobros([]))
      .finally(() => setCargando(false));
  }, [reserva.id]);

  // En modo desglose el monto por omisión es lo que ya figura cobrado, no el
  // saldo: es ese dinero el que hay que explicar.
  useEffect(() => {
    if (sinDesglose && !montoTocado) setMonto(String(yaCobrado));
  }, [sinDesglose, montoTocado, yaCobrado]);

  async function guardar(forzar = false) {
    const n = Math.round(Number(monto.replace(/[^\d.]/g, "")) || 0);
    if (n <= 0)   { playError(); flash("❌ Escribe cuánto entró"); return; }
    if (!metodo)  { playError(); flash("❌ Falta decir cómo entró el dinero"); return; }
    if (exigeComprobante && archivos.length === 0) {
      playError(); flash("❌ Ese método necesita comprobante: sube la captura o el PDF"); return;
    }
    if (!recibidoPor) { playError(); flash(`❌ Falta decir quién lo recibió: ${RECEPTORES_VIGENTES.join(" o ")}`); return; }

    setGuardando(true);
    const r = await fetch(`/api/admin/reservas/${reserva.id}/cobros`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({
        monto: n, metodo, fecha, recibidoPor, folio, nota,
        evidenciaIds: archivos.map(a => a.id),
        desglosar: sinDesglose,
        forzar,
      }),
    }).catch(() => null);
    setGuardando(false);

    const d = await r?.json().catch(() => null);
    if (!r?.ok) {
      playError();
      setPuedeForzar(!!d?.sePuedeForzar);
      if (d?.repetido) {
        // Sin borrarse a los 4 s, y con la lista al día: ahí se ve el cobro que ya estaba.
        setRepetido(String(d.error || "Ya se registró un cobro igual hace poco en esta reserva."));
        if (Array.isArray(d.cobros)) setCobros(d.cobros);
      } else {
        setRepetido("");
        flash(`❌ ${d?.error || "No se pudo registrar el cobro"}`);
      }
      return;
    }
    setPuedeForzar(false);
    setRepetido("");

    playSuccess();
    setCobros(d.cobros ?? []);
    onGuardado(d.cobrado ?? 0, "registrado");
    onClose();
  }

  async function anular(c: CobroFila) {
    const motivo = prompt(`¿Por qué se anula el cobro de ${fmx(c.monto)}?`)?.trim();
    if (!motivo) return;
    const r = await fetch(`/api/admin/reservas/${reserva.id}/cobros`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ accion: "anular", cobroId: c.id, motivo }),
    }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { playError(); flash(`❌ ${d?.error || "No se pudo anular"}`); return; }
    setCobros(d.cobros ?? []);
    onGuardado(d.cobrado ?? 0, "anulado");
    flash(avisoDeCobro("anulado"));
  }

  const vivos = cobros.filter(c => !c.anulado);
  const sumaVivos = vivos.reduce((s, c) => s + c.monto, 0);

  const contenido = (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-3 overflow-y-auto panel-seguro">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />
      <div className="panel-glass relative w-full max-w-lg my-6 rounded-sm border border-[#1B4332]/12 bg-white shadow-2xl">

        <div className="flex items-start justify-between gap-3 p-4 border-b border-[#1B4332]/10">
          <div>
            <p className="panel-eyebrow">Registrar cobro</p>
            <p className="font-cormorant text-2xl font-light text-[#1B4332] leading-tight">{reserva.customerName}</p>
            <p className="text-xs font-dm text-[#1B4332]/50 font-mono">{reserva.confirmationNumber}</p>
          </div>
          <button onClick={onClose} title="Cerrar (Esc)"
            className="panel-foco w-11 h-11 grid place-items-center text-[#1B4332]/40 hover:text-[#1B4332] shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dónde va la reserva */}
        <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-[#FAFAF8] border-b border-[#1B4332]/8 text-center">
          <div>
            <p className="text-[9px] tracking-[1.5px] uppercase text-[#1B4332]/40 font-dm">Total</p>
            <p className="panel-cifra text-sm font-dm text-[#1B4332]">{fmx(reserva.totalAmount)}</p>
          </div>
          <div>
            <p className="text-[9px] tracking-[1.5px] uppercase text-[#1B4332]/40 font-dm">Cobrado</p>
            <p className="panel-cifra text-sm font-dm text-green-700">{fmx(yaCobrado)}</p>
          </div>
          <div>
            <p className="text-[9px] tracking-[1.5px] uppercase text-[#1B4332]/40 font-dm">Falta</p>
            <p className={`panel-cifra text-sm font-dm ${saldo > 0 ? "text-orange-600" : "text-[#1B4332]/40"}`}>
              {saldo > 0 ? fmx(saldo) : "Liquidado"}
            </p>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {sinDesglose && (
            <div className="border border-amber-300/70 bg-amber-50 rounded-sm px-3 py-2.5">
              <p className="text-xs font-dm text-amber-900 leading-snug">
                Esta reserva ya figura con <span className="font-medium">{fmx(yaCobrado)}</span> cobrados,
                pero no dice cómo entró ese dinero.
              </p>
              <p className="text-[11px] font-dm text-amber-800/80 mt-1 leading-snug">
                Lo que registres aquí <span className="font-medium">no suma de nuevo</span>: explica el dinero
                que ya estaba contado.
              </p>
            </div>
          )}

          {/* Monto */}
          <div>
            <label className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5">
              {sinDesglose ? "¿Cuánto de eso fue con este método?" : "¿Cuánto entró?"}
              {!sinDesglose && anticipo > 0 && anticipo <= saldo && (
                <span className="normal-case tracking-normal text-[#1B4332]/35"> · anticipo acordado {fmx(anticipo)}</span>
              )}
            </label>
            {/* `min-w-0`: sin él el campo no se encoge de su ancho natural y en el celular
                empujaba «Todo» fuera del cuadro (revisión del 20 nov 2026). */}
            <div className="flex items-center gap-2">
              <span className="font-cormorant text-2xl text-[#1B4332]/50">$</span>
              <input
                value={monto}
                onChange={e => { setMonto(e.target.value); setMontoTocado(true); }}
                inputMode="numeric"
                placeholder="0"
                className="panel-foco flex-1 min-w-0 min-h-[44px] border border-[#1B4332]/15 rounded-sm px-3 text-base font-dm text-[#1B4332] focus:outline-none focus:border-[#1B4332]"
              />
              {anticipo > 0 && anticipo <= saldo && !sinDesglose && (
                <button type="button" onClick={() => { playClick(); setMonto(String(anticipo)); setMontoTocado(true); }}
                  className="panel-foco panel-pulsable min-h-[44px] px-3 text-xs font-dm text-[#1B4332]/70 border border-[#1B4332]/15 rounded-sm hover:border-[#1B4332]/40 whitespace-nowrap">
                  Anticipo
                </button>
              )}
              {(saldo > 0 || sinDesglose) && (
                <button type="button" onClick={() => { playClick(); setMonto(String(sinDesglose ? yaCobrado : saldo)); setMontoTocado(true); }}
                  className="panel-foco panel-pulsable min-h-[44px] px-3 text-xs font-dm text-[#1B4332]/70 border border-[#1B4332]/15 rounded-sm hover:border-[#1B4332]/40">
                  Todo
                </button>
              )}
            </div>
          </div>

          {/* Método */}
          <div>
            <label className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5">
              ¿Cómo entró?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {METODOS_COBRO.map(m => {
                const Icono = ICONO[m.id] ?? MoreHorizontal;
                const activo = metodo === m.id;
                return (
                  <button
                    key={m.id} type="button"
                    onClick={() => { playClick(); setMetodo(m.id); }}
                    className={`panel-foco panel-pulsable flex items-center gap-2 min-h-[44px] px-3 rounded-sm border text-left transition-colors ${
                      activo
                        ? "border-[#1B4332] bg-[#1B4332] text-white"
                        : "border-[#1B4332]/15 text-[#1B4332]/75 hover:border-[#1B4332]/45"
                    }`}
                  >
                    <Icono className="w-4 h-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm font-dm leading-tight truncate">{m.label}</span>
                      {m.detalle && (
                        <span className={`block text-[10px] leading-tight truncate ${activo ? "text-white/60" : "text-[#1B4332]/40"}`}>
                          {m.detalle}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quién lo tiene: solo los dos socios, con dos botones */}
          <div>
            <p className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5" id="cobro-recibio">
              ¿Quién lo recibió?
            </p>
            <QuienRecibio valor={recibidoPor} onCambio={setRecibidoPor} etiqueta="cobro-recibio" opciones={RECEPTORES_VIGENTES} />
          </div>

          {/* Comprobante */}
          <div>
            <label className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5">
              Comprobante {exigeComprobante
                ? <span className="text-orange-600 normal-case tracking-normal">· obligatorio con este método</span>
                : <span className="text-[#1B4332]/30 normal-case tracking-normal">· opcional</span>}
            </label>
            <Comprobantes
              reservaId={reserva.id}
              archivos={archivos}
              onCambio={setArchivos}
              flash={flash}
            />
          </div>

          {/* Detalles */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5">Fecha</label>
              <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
                className="panel-foco w-full min-h-[44px] border border-[#1B4332]/15 rounded-sm px-2 text-base font-dm text-[#1B4332] focus:outline-none focus:border-[#1B4332]" />
            </div>
            <div>
              <label className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5">Referencia</label>
              <input value={folio} onChange={e => setFolio(e.target.value)} placeholder="Folio, últimos 4…"
                className="panel-foco w-full min-h-[44px] border border-[#1B4332]/15 rounded-sm px-2 text-base font-dm text-[#1B4332] focus:outline-none focus:border-[#1B4332]" />
            </div>
          </div>
          <div>
            <label className="block text-[10px] tracking-[2px] uppercase text-[#1B4332]/45 font-dm mb-1.5">Nota</label>
            <input value={nota} onChange={e => setNota(e.target.value)} placeholder="Opcional"
              className="panel-foco w-full min-h-[44px] border border-[#1B4332]/15 rounded-sm px-2 text-base font-dm text-[#1B4332] focus:outline-none focus:border-[#1B4332]" />
          </div>

          {/* Cobros ya registrados */}
          <div className="border-t border-[#1B4332]/10 pt-3">
            <p className="panel-eyebrow mb-2">
              Cobros de esta reserva {vivos.length > 0 && <span className="text-[#1B4332]/40">· {fmx(sumaVivos)}</span>}
            </p>
            {cargando && <p className="text-xs font-dm text-[#1B4332]/35">Cargando…</p>}
            {!cargando && cobros.length === 0 && (
              <p className="text-xs font-dm text-[#1B4332]/35">Todavía no hay ninguno.</p>
            )}
            <ul className="space-y-1.5">
              {cobros.map(c => (
                <Renglon
                  key={c.id} cobro={c} reservaId={reserva.id}
                  onAnular={() => anular(c)}
                  onCambio={lista => { setCobros(lista); flash(avisoDeCobro("corregido")); }}
                  onVerificado={lista => { if (lista) setCobros(lista as CobroFila[]); playSuccess(); flash("✅ Verificado con el banco"); }}
                  flash={flash}
                />
              ))}
            </ul>
          </div>

          {msg && <p className="text-xs font-dm text-[#1B4332]">{msg}</p>}
          {repetido && (
            <p role="alert" className="rounded-sm border border-amber-300 bg-amber-50 p-3 text-xs font-dm text-amber-900">{repetido}</p>
          )}
          {puedeForzar && (
            <button
              type="button"
              onClick={() => guardar(true)}
              className="panel-foco panel-pulsable w-full min-h-[44px] border border-amber-400 text-amber-800 bg-amber-50 rounded-sm text-xs font-dm hover:bg-amber-100"
            >
              {repetido ? "Es otro pago: registrarlo de todos modos" : "Registrarlo de todos modos (cobré de más)"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 p-4 border-t border-[#1B4332]/10 sticky bottom-0 bg-white rounded-b-sm">
          <button onClick={onClose}
            className="panel-foco panel-pulsable min-h-[44px] px-4 text-sm font-dm text-[#1B4332]/60 hover:text-[#1B4332]">
            Cancelar
          </button>
          <button
            onClick={() => guardar()} disabled={guardando}
            className="panel-foco panel-pulsable flex-1 min-h-[44px] flex items-center justify-center gap-2 bg-[#1B4332] text-white text-sm font-dm rounded-sm hover:bg-[#143728] disabled:opacity-50"
          >
            {guardando
              ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando…</>
              : <><Check className="w-4 h-4" />{sinDesglose ? "Registrar cómo entró" : "Registrar cobro"}</>}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document === "undefined" ? null : createPortal(contenido, document.body);
}


/**
 * Un cobro ya registrado, con la opción de CORREGIR por dónde entró.
 *
 * 🔴 Es lo que faltaba: el método se elegía al registrar y después no había
 * forma de cambiarlo. Un anticipo importado de una cotización, o el renglón que
 * rescata el dinero de una reserva vieja, se quedaba con un método inventado y
 * el desglose del corte mentía para siempre. El importe no se toca aquí: para
 * eso se anula y se vuelve a registrar, y queda el rastro.
 */
function Renglon({ cobro: c, reservaId, onAnular, onCambio, onVerificado, flash }: {
  cobro: CobroFila;
  reservaId: string;
  onAnular: () => void;
  /** Solo la lista: corregir no mueve el dinero. */
  onCambio: (cobros: CobroFila[]) => void;
  /** Quedó verificado contra el banco (trae la lista nueva de la reserva). */
  onVerificado: (lista?: unknown[]) => void;
  flash: (m: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [metodo, setMetodo] = useState(c.metodo);
  // La referencia que ya tenía (folio del SPEI, sesión de Stripe): vacía se conserva.
  const [folio,  setFolio]  = useState(c.referencia ?? "");
  const [archivos, setArchivos] = useState<ArchivoComprobante[]>([]);
  // Quien lo recibió se conserva aunque ya no esté (Martín, 14 dic 2026: es la
  // bitácora); los muy viejos que dicen «Guía», «Sitio web»… se corrigen a Manolo.
  const opcionesRecibio = c.recibidoPor && !RECEPTORES_VIGENTES.includes(c.recibidoPor) && esPersonaQueRecibio(c.recibidoPor)
    ? [...RECEPTORES_VIGENTES, c.recibidoPor] : [...RECEPTORES_VIGENTES];
  const [recibio, setRecibio] = useState(opcionesRecibio.includes(c.recibidoPor ?? "") ? (c.recibidoPor as string) : "");

  async function guardar() {
    // Pasarlo a liga de pago o transferencia pide comprobante, como al registrarlo.
    if (metodo !== c.metodo && requiereComprobante(metodo) && c.comprobantes.length === 0 && archivos.length === 0) {
      playError(); flash("❌ Ese método necesita comprobante: sube la captura o el PDF"); return;
    }
    setGuardando(true);
    const r = await fetch(`/api/admin/reservas/${reservaId}/cobros`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({
        accion: "editar", cobroId: c.id, metodo, folio,
        ...(recibio ? { recibidoPor: recibio } : {}),
        evidenciaIds: archivos.map(a => a.id),
      }),
    }).catch(() => null);
    setGuardando(false);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { playError(); flash(`❌ ${d?.error || "No se pudo corregir"}`); return; }
    playSuccess();
    setEditando(false);
    setArchivos([]);
    onCambio(d.cobros ?? []);
  }

  if (editando) {
    return (
      <li className="border border-[#1B4332]/15 rounded-sm p-3 bg-[#FAFAF8]">
        <p className="text-[11px] font-dm text-[#1B4332]/55 mb-2">
          ¿Por dónde entraron estos <span className="panel-cifra font-medium text-[#1B4332]">{fmx(c.monto)}</span>?
        </p>
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          {METODOS_COBRO.map(m => {
            const Icono = ICONO[m.id] ?? MoreHorizontal;
            const activo = metodo === m.id;
            return (
              <button
                key={m.id} type="button"
                onClick={() => { playClick(); setMetodo(m.id); }}
                className={`panel-foco panel-pulsable flex items-center gap-1.5 min-h-[44px] px-2 rounded-sm border text-left text-xs font-dm transition-colors ${
                  activo ? "border-[#1B4332] bg-[#1B4332] text-white"
                         : "border-[#1B4332]/15 text-[#1B4332]/75 hover:border-[#1B4332]/45"
                }`}
              >
                <Icono className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] font-dm text-[#1B4332]/55 mb-1.5" id={`recibio-${c.id}`}>¿Quién lo recibió?</p>
        <div className="mb-2">
          <QuienRecibio valor={recibio} onCambio={setRecibio} etiqueta={`recibio-${c.id}`} opciones={opcionesRecibio} />
        </div>
        <input
          value={folio} onChange={e => setFolio(e.target.value)}
          placeholder="Referencia (si la dejas vacía, se queda la que tenía)"
          className="panel-foco w-full min-h-[44px] border border-[#1B4332]/15 rounded-sm px-2 text-base font-dm text-[#1B4332] focus:outline-none focus:border-[#1B4332] mb-2"
        />
        {c.comprobantes.length === 0 && (
          <div className="mb-2">
            {metodo !== c.metodo && requiereComprobante(metodo) && (
              <p className="text-[11px] font-dm text-orange-600 mb-1">Comprobante obligatorio con este método</p>
            )}
            <Comprobantes reservaId={reservaId} archivos={archivos} onCambio={setArchivos} flash={flash} />
          </div>
        )}
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setEditando(false)}
            className="panel-foco min-h-[44px] px-3 text-xs font-dm text-[#1B4332]/55 hover:text-[#1B4332]">
            Cancelar
          </button>
          <button type="button" onClick={guardar} disabled={guardando}
            className="panel-foco panel-pulsable flex-1 min-h-[44px] flex items-center justify-center gap-1.5 bg-[#1B4332] text-white text-xs font-dm rounded-sm hover:bg-[#143728] disabled:opacity-50">
            {guardando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            Guardar
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className={`flex flex-wrap items-center gap-2 text-xs font-dm ${c.anulado ? "opacity-45 line-through" : ""}`}>
      <span className="panel-cifra text-[#1B4332] font-medium w-20 shrink-0">{fmx(c.monto)}</span>
      <span className="text-[#1B4332]/60 truncate flex-1">
        {c.metodoLabel} · {c.fecha}
        {c.recibidoPor ? ` · ${c.recibidoPor}` : ""}
        {c.entregadoAt ? " · entregado" : ""}
      </span>
      {c.comprobantes.map(a => (
        <a key={a.id} href={`/api/admin/evidencia/${a.id}`} target="_blank" rel="noopener noreferrer"
           title={a.nombreArchivo} className="text-[#52B788] hover:underline shrink-0">📎</a>
      ))}
      {/* Verificar contra el banco (12 nov 2026): Banxico para transferencias.
          «Lo vi en Inbursa» va solo en la pestaña Cobros, que sabe quién mira. */}
      {!c.anulado && VERIFICABLES.includes(c.metodo) && (
        <VerificarCobro cobro={c} onListo={lista => onVerificado(lista)} />
      )}
      {!c.anulado && (
        <>
          <button type="button" onClick={() => { playClick(); setEditando(true); }} title="Cambiar el método o quién lo recibió"
            className="panel-foco text-[#1B4332]/30 hover:text-[#1B4332] shrink-0 w-11 h-11 -my-3 grid place-items-center">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onAnular} title="Anular"
            className="panel-foco text-[#1B4332]/30 hover:text-red-600 shrink-0 w-11 h-11 -my-3 grid place-items-center">
            <X className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </li>
  );
}

/** Los que fueron socios y recibían dinero: su nombre se respeta en cobros viejos. */
const esPersonaQueRecibio = (q: string) => q === "Martín";

/** Un botón por persona que puede tener el dinero (hoy, Manolo). */
function QuienRecibio({ valor, onCambio, etiqueta, opciones }: { valor: string; onCambio: (v: string) => void; etiqueta: string; opciones: readonly string[] }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby={etiqueta}>
      {opciones.map(q => {
        const activo = valor === q;
        return (
          <button key={q} type="button" role="radio" aria-checked={activo}
            onClick={() => { playClick(); onCambio(q); }}
            className={`panel-foco panel-pulsable min-h-[44px] px-3 rounded-sm border text-sm font-dm transition-colors ${
              activo ? "border-[#1B4332] bg-[#1B4332] text-white" : "border-[#1B4332]/15 text-[#1B4332]/75 hover:border-[#1B4332]/45"}`}>
            {q}
          </button>
        );
      })}
    </div>
  );
}
