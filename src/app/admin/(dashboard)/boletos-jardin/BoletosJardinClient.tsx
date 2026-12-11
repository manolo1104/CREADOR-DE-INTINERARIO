"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, CalendarDays, Copy, FileUp, Mail, RotateCcw, Ticket, Wand2 } from "lucide-react";
import { EncabezadoPagina } from "@/components/admin/ui/EncabezadoPagina";
import { EstadoVacio } from "@/components/admin/ui/EstadoVacio";
import { ChipEstado, type TonoEstado } from "@/components/admin/ui/ChipEstado";
import { playError, playSuccess } from "@/lib/admin/sfx";
import { ESTADOS_ORDEN, ETIQUETA_ESTADO, type EstadoOrden } from "@/lib/jardin/config";
import { MARCADOR_LAS_POZAS, URL_AGENCIA_LAS_POZAS, datosParaLasPozas } from "@/lib/jardin/llenarLasPozas";
import type { ResumenJardin } from "@/lib/jardin/reportes";
import type { ConfigManual } from "@/lib/jardin/disponibilidad/manual";
import { botonPrimario, botonSecundario, etiquetaCls, fechaCortaM, fmx, inputCls } from "../leads/comun";

export interface OrdenFila {
  id: string; folio: string; estado: string; fechaVisita: string; horario: string; horarioIdLasPozas: number | null; fuenteDisponibilidad: string;
  adultos: number; reducidos: number; menores: number; guiaIngles: boolean; subtotalBoletos: number; cargoServicio: number; total: number;
  nombre: string; email: string; whatsapp: string; locale: string; politicasAceptadasEn: string | null; politicasVersion: string | null;
  pagadoEn: string | null; compradoEn: string | null; enviadoEn: string | null; reembolsadoEn: string | null;
  folioLasPozas: string | null; voucherNombre: string | null; voucherBytes: number | null; notas: string | null; createdAt: string;
}

interface Sync { ultimaOk?: string; ultimaFalla?: string; motivo?: string; alertadoEn?: string; encendida: boolean }

const TONO: Record<EstadoOrden, TonoEstado> = {
  pendiente_pago: "neutro", pagado: "problema", comprado_en_las_pozas: "atencion", voucher_enviado: "bien", reembolsado: "neutro", cancelado: "neutro",
};

const hora = (h: string) => { const [a, b] = h.split(":").map(Number); return `${a % 12 === 0 ? 12 : a % 12}:${String(b).padStart(2, "0")} ${a < 12 ? "am" : "pm"}`; };
const cuando = (iso: string | null) => iso ? new Date(iso).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

function datosParaCopiar(o: OrdenFila): string {
  return [
    `Fecha: ${o.fechaVisita}  Horario: ${o.horario}`,
    `Adultos: ${o.adultos}  Niños 6-12 / 65+: ${o.reducidos}  Menores de 6: ${o.menores}`,
    `Guía: ${o.guiaIngles ? "EN INGLÉS" : "español"}`,
    `Nombre: ${o.nombre}`,
    `Correo: ${o.email}`,
    `WhatsApp: ${o.whatsapp}`,
  ].join("\n");
}

export default function BoletosJardinClient({ ordenes, resumen, filtros, vista, manual, sync, dominioEntrante }: {
  ordenes: OrdenFila[]; resumen: ResumenJardin; filtros: { estado: string; desde: string; hasta: string; folio: string };
  vista: "ordenes" | "calendario"; manual: ConfigManual; sync: Sync;
  /** `JARDIN_CORREO_ENTRANTE_DOMINIO`: con él, cada orden compra con su propia dirección y el comprobante llega solo. */
  dominioEntrante: string | null;
}) {
  const router = useRouter();
  const [f, setF] = useState(filtros);
  const ir = (p: Record<string, string>) => {
    const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v));
    router.push(`/admin/boletos-jardin${q.toString() ? `?${q}` : ""}`);
  };

  return (
    <div className="mx-auto max-w-5xl p-4 pb-12 sm:p-6 md:p-8">
      <EncabezadoPagina
        titulo="Boletos Jardín"
        nueva
        subtitulo={`Jardín Edward James · ${resumen.porComprar} por comprar · ${resumen.porEnviar} por enviar`}
        acciones={
          <div className="flex gap-2">
            <button type="button" onClick={() => ir({ ...filtros })} className={vista === "ordenes" ? botonPrimario : botonSecundario}><Ticket className="h-4 w-4" aria-hidden="true" />Órdenes</button>
            <button type="button" onClick={() => ir({ vista: "calendario" })} className={vista === "calendario" ? botonPrimario : botonSecundario}><CalendarDays className="h-4 w-4" aria-hidden="true" />Calendario manual</button>
          </div>
        }
      />

      <EstadoSync sync={sync} />
      {vista === "ordenes" && <InstalarMarcador automatico={!!dominioEntrante} />}

      {vista === "calendario" ? <CalendarioManual inicial={manual} /> : (
        <>
          <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              ["Ventas", fmx(resumen.ventas), `${resumen.ordenes} órdenes · ${resumen.boletos} boletos`],
              ["Boletos (a Las Pozas)", fmx(resumen.costoBoletos), "costo, pasa al jardín"],
              ["Cargo por servicio", fmx(resumen.cargoServicio), "tu margen bruto"],
              ["Comisión Stripe (est.)", fmx(resumen.comisionStripe), "3.6 % + IVA"],
              ["Margen neto", fmx(resumen.margenNeto), "cargo − Stripe"],
            ].map(([k, v, d]) => (
              <div key={k} className="panel-card p-3">
                <dt className="text-[11px] font-dm uppercase tracking-[0.1em] text-[var(--panel-tinta-suave)]">{k}</dt>
                <dd className="mt-1 text-[18px] font-dm font-semibold text-[var(--panel-tinta)]">{v}</dd>
                <dd className="text-[11.5px] font-dm text-[var(--panel-tinta-media)]">{d}</dd>
              </div>
            ))}
          </dl>
          <p className="mb-4 text-[12px] font-dm text-[var(--panel-tinta-media)]">Con los filtros de abajo. No entra al corte semanal con el socio.</p>

          <form onSubmit={(e) => { e.preventDefault(); ir(f); }} className="panel-card mb-4 grid gap-3 p-4 sm:grid-cols-5">
            <label className={etiquetaCls}>Estado
              <select value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })} className={`${inputCls} mt-1 normal-case tracking-normal`}>
                <option value="">Todas (sin pendientes de pago)</option>
                {ESTADOS_ORDEN.map((s) => <option key={s} value={s}>{ETIQUETA_ESTADO[s]}</option>)}
              </select>
            </label>
            <label className={etiquetaCls}>Visita desde<input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} className={`${inputCls} mt-1`} /></label>
            <label className={etiquetaCls}>Hasta<input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} className={`${inputCls} mt-1`} /></label>
            <label className={etiquetaCls}>Folio<input value={f.folio} onChange={(e) => setF({ ...f, folio: e.target.value })} placeholder="BJ…" className={`${inputCls} mt-1 normal-case tracking-normal`} /></label>
            <div className="flex items-end gap-2">
              <button type="submit" className={botonPrimario}>Filtrar</button>
              <button type="button" onClick={() => { setF({ estado: "", desde: "", hasta: "", folio: "" }); ir({}); }} className={botonSecundario}>Limpiar</button>
            </div>
          </form>

          {ordenes.length === 0 ? (
            <EstadoVacio titulo="Sin órdenes con esos filtros" texto="Cuando alguien pague boletos del jardín, aparece aquí y te llega un correo." />
          ) : (
            <ul className="space-y-2">{ordenes.map((o) => <Orden key={o.id} o={o} dominioEntrante={dominioEntrante} />)}</ul>
          )}
        </>
      )}
    </div>
  );
}

function EstadoSync({ sync }: { sync: Sync }) {
  const fallaReciente = sync.ultimaFalla && (!sync.ultimaOk || sync.ultimaFalla > sync.ultimaOk);
  const tono: TonoEstado = !sync.encendida ? "atencion" : fallaReciente ? "problema" : "bien";
  const texto = !sync.encendida
    ? "Lectura de Las Pozas APAGADA (LAS_POZAS_SYNC=0): se vende con el calendario manual."
    : fallaReciente
      ? `La última lectura de Las Pozas falló (${cuando(sync.ultimaFalla!)}): ${sync.motivo ?? ""}. Se está usando el calendario manual.`
      : sync.ultimaOk ? `Cupo leído del sitio oficial de Las Pozas · última lectura ${cuando(sync.ultimaOk)}.` : "Aún no se ha leído el sitio de Las Pozas.";
  return <p className="mb-4 flex flex-wrap items-center gap-2 text-[12.5px] font-dm text-[var(--panel-tinta-media)]"><ChipEstado tono={tono}>Disponibilidad</ChipEstado>{texto}</p>;
}

function Orden({ o, dominioEntrante }: { o: OrdenFila; dominioEntrante: string | null }) {
  const router = useRouter();
  const [msj, setMsj] = useState<{ t: string; error?: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [folioLP, setFolioLP] = useState(o.folioLasPozas ?? "");
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const estado = o.estado as EstadoOrden;
  const total = o.adultos + o.reducidos + o.menores;

  async function llamar(url: string, init: RequestInit, ok: string) {
    if (ocupado) return;
    setOcupado(true); setMsj(null);
    const r = await fetch(url, init).catch(() => null);
    const j = await r?.json().catch(() => null);
    setOcupado(false);
    if (!r?.ok) { playError(); setMsj({ t: j?.error || "No se pudo", error: true }); return; }
    playSuccess(); setMsj({ t: ok }); setArchivo(null); setConfirmar(null); router.refresh();
  }

  /**
   * Copia la orden para el marcador y abre «Adquirir Boleto» de la agencia.
   * La pestaña se abre DENTRO del clic (si se abre después de esperar al
   * portapapeles, Chrome la bloquea como ventana emergente).
   */
  function llenarEnLasPozas() {
    window.open(URL_AGENCIA_LAS_POZAS, "_blank", "noopener");
    navigator.clipboard.writeText(JSON.stringify(datosParaLasPozas(o, dominioEntrante)))
      .then(() => setMsj({ t: "Copiado. En la pestaña de Las Pozas presiona tu marcador «Llenar Las Pozas»." }))
      .catch(() => setMsj({ t: "No pude copiar los datos: usa «Copiar datos» y llénalo a mano.", error: true }));
  }

  function subir() {
    if (!archivo) return;
    const fd = new FormData();
    fd.append("archivo", archivo);
    if (folioLP.trim()) fd.append("folioLasPozas", folioLP.trim());
    llamar(`/api/admin/boletos-jardin/${o.id}/voucher`, { method: "POST", body: fd }, "Voucher guardado: la orden quedó como comprada");
  }

  return (
    <li className="panel-card p-4" id={o.folio}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[15px] font-dm font-semibold text-[var(--panel-tinta)]">
            {fechaCortaM(o.fechaVisita)} · {hora(o.horario)} · {total} boleto{total === 1 ? "" : "s"}
            <span className="ml-2 text-[12px] font-normal text-[var(--panel-tinta-media)]">{o.folio}</span>
            {o.guiaIngles && <ChipEstado tono="atencion" className="ml-2">Guía en inglés</ChipEstado>}
          </p>
          <p className="text-[12.5px] font-dm text-[var(--panel-tinta-media)]">
            {o.adultos} adulto{o.adultos === 1 ? "" : "s"} · {o.reducidos} niño/65+ · {o.menores} menor{o.menores === 1 ? "" : "es"} de 6
          </p>
          <p className="text-[12.5px] font-dm text-[var(--panel-tinta)]">
            {o.nombre} · <a href={`mailto:${o.email}`} className="underline">{o.email}</a> · <a href={`https://wa.me/${o.whatsapp.replace(/\D/g, "").replace(/^(\d{10})$/, "52$1")}`} target="_blank" rel="noopener noreferrer" className="underline">{o.whatsapp}</a>
          </p>
        </div>
        <div className="text-right">
          <ChipEstado tono={TONO[estado] ?? "neutro"}>{ETIQUETA_ESTADO[estado] ?? o.estado}</ChipEstado>
          <p className="mt-1 text-[13px] font-dm text-[var(--panel-tinta)]">{fmx(o.total)} <span className="text-[11.5px] text-[var(--panel-tinta-media)]">({fmx(o.subtotalBoletos)} + {fmx(o.cargoServicio)})</span></p>
        </div>
      </div>

      <p className="mt-2 text-[11.5px] font-dm text-[var(--panel-tinta-suave)]">
        {o.pagadoEn && `Pagó ${cuando(o.pagadoEn)}`}{o.compradoEn && ` · comprado ${cuando(o.compradoEn)}`}{o.enviadoEn && ` · enviado ${cuando(o.enviadoEn)}`}{o.reembolsadoEn && ` · reembolsado ${cuando(o.reembolsadoEn)}`}
        {o.politicasAceptadasEn && ` · aceptó políticas ${cuando(o.politicasAceptadasEn)} (v${o.politicasVersion})`}
        {o.fuenteDisponibilidad === "manual" && " · ⚠️ vendido con calendario manual"}
        {o.folioLasPozas && ` · folio Las Pozas ${o.folioLasPozas}`}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {["pagado", "comprado_en_las_pozas"].includes(estado) && (
          <>
            <button type="button" onClick={llenarEnLasPozas} className={`${botonPrimario} min-h-[36px] px-3`}><Wand2 className="h-4 w-4" aria-hidden="true" />Llenar en Las Pozas</button>
            <button type="button" onClick={() => navigator.clipboard.writeText(datosParaCopiar(o)).then(() => setMsj({ t: "Datos copiados" }))} className={`${botonSecundario} min-h-[36px] px-3`}><Copy className="h-4 w-4" aria-hidden="true" />Copiar datos</button>
          </>
        )}
        {o.voucherBytes ? (
          <a href={`/api/admin/boletos-jardin/${o.id}/voucher`} target="_blank" rel="noopener" className={`${botonSecundario} min-h-[36px] px-3`}>Ver voucher</a>
        ) : null}
        {["comprado_en_las_pozas", "voucher_enviado"].includes(estado) && o.voucherBytes ? (
          <button type="button" disabled={ocupado} onClick={() => llamar(`/api/admin/boletos-jardin/${o.id}/enviar`, { method: "POST" }, `Voucher enviado a ${o.email}`)} className={`${estado === "voucher_enviado" ? botonSecundario : botonPrimario} min-h-[36px] px-3`}>
            <Mail className="h-4 w-4" aria-hidden="true" />{estado === "voucher_enviado" ? "Reenviar al cliente" : "Enviar al cliente"}
          </button>
        ) : null}
        {["pagado", "comprado_en_las_pozas"].includes(estado) && confirmar === null && (
          <button type="button" onClick={() => setConfirmar("")} className={`${botonSecundario} min-h-[36px] px-3 text-[var(--panel-problema)]`}><RotateCcw className="h-4 w-4" aria-hidden="true" />Reembolso total</button>
        )}
      </div>

      {["pagado", "comprado_en_las_pozas", "voucher_enviado"].includes(estado) && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-[var(--panel-radio-sm)] bg-[var(--panel-fondo-suave,#f6f5f1)] p-3">
          <label className={etiquetaCls}>{o.voucherBytes ? "Reemplazar voucher" : "Voucher de Las Pozas"} (PDF o imagen)
            <input type="file" accept="application/pdf,image/*" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} className="mt-1 block text-[13px] normal-case tracking-normal" />
          </label>
          <label className={etiquetaCls}>Folio de Las Pozas (opcional)
            <input value={folioLP} onChange={(e) => setFolioLP(e.target.value)} className={`${inputCls} mt-1 w-44 normal-case tracking-normal`} />
          </label>
          <button type="button" disabled={!archivo || ocupado} onClick={subir} className={`${botonPrimario} min-h-[40px]`}><FileUp className="h-4 w-4" aria-hidden="true" />Subir y marcar comprado</button>
        </div>
      )}

      {confirmar !== null && (
        <div className="mt-3 rounded-[var(--panel-radio-sm)] border border-[var(--panel-problema)] p-3">
          <p className="text-[13px] font-dm text-[var(--panel-tinta)]">
            Reembolso del <strong>100 % ({fmx(o.total)})</strong> a la tarjeta del cliente. Solo si Las Pozas se quedó sin cupo. La comisión de Stripe no se recupera. Escribe <strong>{o.folio}</strong> para confirmar:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={confirmar} onChange={(e) => setConfirmar(e.target.value)} className={`${inputCls} w-48 normal-case tracking-normal`} aria-label="Folio para confirmar" />
            <button type="button" disabled={confirmar.trim().toUpperCase() !== o.folio || ocupado}
              onClick={() => llamar(`/api/admin/boletos-jardin/${o.id}/reembolso`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmar }) }, "Reembolso hecho y correo enviado al cliente")}
              className={`${botonPrimario} bg-[var(--panel-problema)]`}>Reembolsar</button>
            <button type="button" onClick={() => setConfirmar(null)} className={botonSecundario}>Cancelar</button>
          </div>
        </div>
      )}

      {msj && <p role="status" className={`mt-2 text-[13px] font-dm ${msj.error ? "text-[var(--panel-problema)]" : "text-[var(--panel-bien)]"}`}>{msj.t}</p>}
    </li>
  );
}

function CalendarioManual({ inicial }: { inicial: ConfigManual }) {
  const router = useRouter();
  const [cfg, setCfg] = useState(inicial);
  const [horariosTxt, setHorariosTxt] = useState(inicial.horarios.join(", "));
  const [fechaNueva, setFechaNueva] = useState("");
  const [esp, setEsp] = useState({ fecha: "", hora: "", cupo: "", cerrar: false });
  const [msj, setMsj] = useState<{ t: string; error?: boolean } | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(nuevo: ConfigManual) {
    setGuardando(true); setMsj(null);
    const r = await fetch("/api/admin/boletos-jardin/calendario", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nuevo) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setGuardando(false);
    if (!r?.ok) { playError(); setMsj({ t: j?.error || "No se pudo guardar", error: true }); return; }
    playSuccess(); setCfg(j.manual); setHorariosTxt(j.manual.horarios.join(", ")); setMsj({ t: "Calendario guardado" }); router.refresh();
  }

  const conHorarios = (): ConfigManual => ({ ...cfg, horarios: horariosTxt.split(/[,\s]+/).map((h) => h.trim()).filter(Boolean).map((h) => h.length === 4 ? `0${h}` : h) });

  function agregarEspecial() {
    if (!esp.fecha || !esp.hora) return;
    const n = conHorarios();
    if (esp.cerrar) {
      n.horariosCerrados = { ...n.horariosCerrados, [esp.fecha]: Array.from(new Set([...(n.horariosCerrados[esp.fecha] ?? []), esp.hora])) };
    } else if (esp.cupo !== "") {
      n.cupos = { ...n.cupos, [`${esp.fecha} ${esp.hora}`]: Math.max(0, Number(esp.cupo) || 0) };
    }
    guardar(n);
    setEsp({ fecha: "", hora: "", cupo: "", cerrar: false });
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] font-dm text-[var(--panel-tinta-media)]">
        Se usa solo si la lectura del sitio de Las Pozas está apagada o falla (te llega un correo cuando pasa). Los martes siempre están cerrados.
        Al cupo se le restan solas las órdenes ya vendidas.
      </p>
      <div className="panel-card grid gap-3 p-4 sm:grid-cols-3">
        {/* 11 dic 2026: solo los horarios de la plataforma de agencias; ya no se escriben. */}
        <div className={`${etiquetaCls} sm:col-span-2`}>Horarios a la venta (los de agencia)
          <p className="mt-1 font-dm text-[13px] normal-case tracking-normal text-[var(--panel-tinta)]">
            8:00 (solo sábado y domingo) · 11:30 · 13:00 · 14:00
          </p>
        </div>
        <label className={etiquetaCls}>Cupo por horario
          <input type="number" min={0} value={cfg.cupoPorHorario} onChange={(e) => setCfg({ ...cfg, cupoPorHorario: Math.max(0, Number(e.target.value) || 0) })} className={`${inputCls} mt-1`} />
        </label>
        <div className="sm:col-span-3"><button type="button" disabled={guardando} onClick={() => guardar(conHorarios())} className={botonPrimario}>Guardar cupo</button></div>
      </div>

      <div className="panel-card p-4">
        <p className={etiquetaCls}>Fechas cerradas</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {cfg.fechasCerradas.length === 0 && <span className="text-[13px] font-dm text-[var(--panel-tinta-media)]">Ninguna</span>}
          {cfg.fechasCerradas.map((d) => (
            <button key={d} type="button" onClick={() => guardar({ ...conHorarios(), fechasCerradas: cfg.fechasCerradas.filter((x) => x !== d) })} className={`${botonSecundario} min-h-[32px] px-3`} title="Quitar">
              {fechaCortaM(d)} ✕
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <input type="date" value={fechaNueva} onChange={(e) => setFechaNueva(e.target.value)} className={`${inputCls} w-44`} aria-label="Fecha a cerrar" />
          <button type="button" disabled={!fechaNueva || guardando} onClick={() => { guardar({ ...conHorarios(), fechasCerradas: [...cfg.fechasCerradas, fechaNueva] }); setFechaNueva(""); }} className={botonSecundario}>Cerrar fecha</button>
        </div>
      </div>

      <div className="panel-card p-4">
        <p className={etiquetaCls}>Un horario de un día: cerrarlo o ponerle otro cupo</p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <input type="date" value={esp.fecha} onChange={(e) => setEsp({ ...esp, fecha: e.target.value })} className={`${inputCls} w-44`} aria-label="Fecha" />
          <select value={esp.hora} onChange={(e) => setEsp({ ...esp, hora: e.target.value })} className={`${inputCls} w-32`} aria-label="Horario">
            <option value="">Horario</option>
            {cfg.horarios.map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-[13px] font-dm"><input type="checkbox" checked={esp.cerrar} onChange={(e) => setEsp({ ...esp, cerrar: e.target.checked })} />Cerrar</label>
          {!esp.cerrar && <input type="number" min={0} placeholder="Cupo" value={esp.cupo} onChange={(e) => setEsp({ ...esp, cupo: e.target.value })} className={`${inputCls} w-24`} aria-label="Cupo" />}
          <button type="button" disabled={!esp.fecha || !esp.hora || (!esp.cerrar && esp.cupo === "") || guardando} onClick={agregarEspecial} className={botonSecundario}>Guardar</button>
        </div>
        <ul className="mt-3 space-y-1 text-[13px] font-dm text-[var(--panel-tinta)]">
          {Object.entries(cfg.horariosCerrados).flatMap(([d, hs]) => hs.map((h) => (
            <li key={`c${d}${h}`}>{fechaCortaM(d)} {h}: cerrado{" "}
              <button type="button" className="underline" onClick={() => guardar({ ...conHorarios(), horariosCerrados: { ...cfg.horariosCerrados, [d]: hs.filter((x) => x !== h) } })}>quitar</button></li>
          )))}
          {Object.entries(cfg.cupos).map(([k, v]) => (
            <li key={`k${k}`}>{fechaCortaM(k.split(" ")[0])} {k.split(" ")[1]}: cupo {v}{" "}
              <button type="button" className="underline" onClick={() => { const c = { ...cfg.cupos }; delete c[k]; guardar({ ...conHorarios(), cupos: c }); }}>quitar</button></li>
          ))}
        </ul>
      </div>
      {msj && <p role="status" className={`text-[13px] font-dm ${msj.error ? "text-[var(--panel-problema)]" : "text-[var(--panel-bien)]"}`}>{msj.t}</p>}
    </div>
  );
}

/**
 * El marcador se instala UNA vez: se arrastra a la barra de marcadores de
 * Chrome. React no deja poner `javascript:` en `href` desde JSX, por eso se
 * pone con `setAttribute` al montar.
 */
function InstalarMarcador({ automatico }: { automatico: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => { ref.current?.setAttribute("href", MARCADOR_LAS_POZAS); }, []);
  return (
    <details className="panel-card mb-4 p-4">
      <summary className="cursor-pointer text-[13.5px] font-dm font-medium text-[var(--panel-tinta)]">
        Comprar en Las Pozas en 30 segundos · instalar el botón (una sola vez)
      </summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13px] font-dm text-[var(--panel-tinta)]">
        <li>En Chrome, muestra la barra de marcadores: <strong>Cmd + Shift + B</strong>.</li>
        <li>
          Arrastra este botón a la barra:{" "}
          <a ref={ref} onClick={(e) => e.preventDefault()} draggable className={`${botonSecundario} ml-1 inline-flex min-h-[32px] cursor-grab px-3`}>
            <Bookmark className="h-4 w-4" aria-hidden="true" />Llenar Las Pozas
          </a>
        </li>
        <li>En cada orden pagada presiona <strong>Llenar en Las Pozas</strong>: se copian los datos y se abre la página de la agencia.</li>
        <li>Ahí presiona el marcador <strong>Llenar Las Pozas</strong>. Llena fecha, horario, personas y nombre y presiona <strong>Continuar</strong> (si algo no cuadra, se detiene y te dice qué revisar).</li>
        <li>Paga con tu tarjeta (tienes 15 min). {automatico
          ? "Listo: cuando Las Pozas mande el comprobante, se guarda aquí y le llega solo al cliente. A ti te llega copia."
          : "Cuando llegue el comprobante, súbelo aquí con «Subir y marcar comprado» y presiona «Enviar al cliente»."}</li>
      </ol>
      <p className="mt-2 text-[12px] font-dm text-[var(--panel-tinta-media)]">
        {automatico ? "Cada orden usa su propia dirección de correo en Las Pozas." : "El comprobante llega a hola@huasteca-potosina.com."} El botón nunca paga solo: el último clic siempre es tuyo.
      </p>
    </details>
  );
}
