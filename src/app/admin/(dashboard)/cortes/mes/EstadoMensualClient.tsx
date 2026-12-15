"use client";

/**
 * El estado de resultados del mes (Manolo, 11 dic 2026). Se arma solo con los
 * cortes semanales, contado por día de tour; abajo se escriben los gastos fijos
 * del mes. El día 7 una tarea lo congela y se lo manda a Manolo; aquí también
 * se puede congelar a mano (por ejemplo, después de hacer un corte que faltaba).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, Loader2, Lock, Plus, Scissors, X } from "lucide-react";
import { hoyMX } from "@/lib/dates";
import { CodigoTour } from "@/components/admin/CodigoTour";
import { fmx, etiquetaSemana, PRIMERA_SEMANA_CORTE } from "@/lib/admin/corteSemanal";
import {
  CATEGORIAS_GASTO, ES_MES, etiquetaCategoria, etiquetaMes, mesAnterior, mesSiguiente,
  type EstadoMes, type ResumenMes,
} from "@/lib/admin/estadoMes";
import { playClick, playSuccess, playError } from "@/lib/admin/sfx";

type Totales = Omit<EstadoMes, "porTour" | "semanas">;
interface Respuesta {
  mes: string; hoy: string; estado: EstadoMes;
  cierre: { resumen: ResumenMes; cerradoPor: string; createdAt: string } | null;
  anterior: Totales | null;
}

const BTN   = "inline-flex items-center justify-center gap-1.5 bg-[#1B4332] hover:bg-[#2D5A45] disabled:opacity-50 text-white px-3 py-2.5 text-[10px] font-dm uppercase tracking-[1px] rounded-sm panel-pulsable panel-foco";
const BTN_2 = "inline-flex items-center justify-center gap-1.5 border border-[#1B4332]/20 hover:border-[#1B4332]/45 bg-white text-[#1B4332] px-3 py-2.5 text-[10px] font-dm uppercase tracking-[1px] rounded-sm panel-pulsable panel-foco";
const INPUT = "border border-[#1B4332]/15 bg-white text-[#1B4332] text-xs font-dm px-2 py-1.5 rounded-sm focus:outline-none focus:border-[#1B4332]";
const ROJO  = "#b8413f";
const VERDE = "#2b845c";

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function fechaCierre(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" });
}

export default function EstadoMensualClient({ mesInicial }: { mesInicial: string }) {
  const [mes, setMes] = useState(ES_MES.test(mesInicial) ? mesInicial : hoyMX().slice(0, 7));
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState({ concepto: "", categoria: "marketing", monto: "" });

  const cargar = useCallback(async (m: string) => {
    setCargando(true);
    setError(null);
    try {
      const r = await fetch(`/api/admin/cortes/mes?mes=${m}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo cargar el mes");
      setDatos(d);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(mes);
    // La liga se puede copiar o recargar con el mes que se está viendo.
    window.history.replaceState(null, "", `/admin/cortes/mes?mes=${mes}`);
  }, [mes, cargar]);

  async function accion(nombre: string, cuerpo: Record<string, unknown>) {
    playClick();
    setOcupado(nombre);
    try {
      const r = await fetch("/api/admin/cortes/mes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mes, accion: nombre, ...cuerpo }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo guardar");
      playSuccess();
      if (nombre === "copiar" && d.copiados === 0) alert("No había gastos del mes pasado que faltaran aquí.");
      await cargar(mes);
      return true;
    } catch (e: any) {
      playError();
      alert(e.message);
      return false;
    } finally {
      setOcupado(null);
    }
  }

  async function agregar() {
    const monto = Number(nuevo.monto.replace(/\D/g, "")) || 0;
    if (!nuevo.concepto.trim() || monto <= 0) { alert("Escribe en qué se gastó y cuánto."); return; }
    if (await accion("agregar", { concepto: nuevo.concepto, categoria: nuevo.categoria, monto })) {
      setNuevo(n => ({ ...n, concepto: "", monto: "" }));
    }
  }

  const e = datos?.mes === mes ? datos.estado : null;
  const cierre = datos?.mes === mes ? datos.cierre : null;
  const anterior = datos?.mes === mes ? datos.anterior : null;
  const cambioTrasCierre = !!(e && cierre && cierre.resumen.utilidadNeta !== e.utilidadNeta);
  const esteMes = hoyMX().slice(0, 7);

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <h1 className="font-cormorant text-[#1B4332] text-2xl font-light mb-1">Estado de resultados del mes</h1>
      <p className="text-[#1B4332]/50 font-dm text-sm mb-6">
        Se arma solo con los cortes semanales, por el día de cada tour. Abajo escribe los gastos fijos del mes.
      </p>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button onClick={() => { playClick(); setMes(mesAnterior(mes)); }} aria-label="Mes anterior"
          className="panel-card inline-flex h-10 w-10 items-center justify-center text-[#1B4332]/70 hover:text-[#1B4332] panel-foco">
          <ChevronLeft size={18} />
        </button>
        <span className="panel-card inline-flex h-10 w-[12rem] items-center justify-center px-3 font-dm text-sm text-[#1B4332]">
          {capital(etiquetaMes(mes))}
        </span>
        <button onClick={() => { playClick(); setMes(mesSiguiente(mes)); }} aria-label="Mes siguiente" disabled={mes >= esteMes}
          className="panel-card inline-flex h-10 w-10 items-center justify-center text-[#1B4332]/70 hover:text-[#1B4332] disabled:opacity-30 panel-foco">
          <ChevronRight size={18} />
        </button>
        {cierre ? (
          <span className={`font-dm text-[11px] px-2 py-1 rounded-sm ${cierre.resumen.provisional ? "bg-[#a86814]/10 text-[#7a4b0e]" : "bg-[#2b845c]/10 text-[#1f6646]"}`}>
            {cierre.resumen.provisional ? "Congelado provisional" : "Congelado"} {fechaCierre(cierre.createdAt)} · {cierre.cerradoPor}
          </span>
        ) : (
          <span className="font-dm text-[11px] px-2 py-1 rounded-sm bg-[#1B4332]/6 text-[#1B4332]/60">
            {mes < esteMes ? "Sin congelar" : "Mes en curso"}
          </span>
        )}
        <Link href="/admin/cortes" className={`${BTN_2} ml-auto`}><Scissors size={13} /> Corte semanal</Link>
      </div>

      {error ? (
        <p className="panel-card p-6 font-dm text-sm text-[#b8413f]">{error}</p>
      ) : !e ? (
        <div className="flex items-center gap-2 text-[#1B4332]/50 font-dm text-sm py-10">
          <Loader2 size={16} className="animate-spin" /> Armando el mes con sus cortes…
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${cargando ? "opacity-50 pointer-events-none" : ""}`}>
          {e.abiertas.length > 0 && (
            <Aviso>
              Faltan los cortes de {e.abiertas.length === 1 ? "la semana" : `${e.abiertas.length} semanas`}{" "}
              {e.abiertas.map(etiquetaSemana).join(", ")}. Lo de esas semanas va con los costos que propone el
              Cotizador o con lo que se guardó: hazlos para que el mes quede firme.
            </Aviso>
          )}
          {cambioTrasCierre && cierre && (
            <Aviso>
              Desde que se congeló, la utilidad neta cambió de {fmx(cierre.resumen.utilidadNeta)} a {fmx(e.utilidadNeta)}
              {" "}(se hizo un corte, se movió un costo o un gasto). Congélalo otra vez para guardar lo nuevo.
            </Aviso>
          )}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
            {/* El estado de resultados */}
            <section className="panel-card p-5 font-dm text-[#1B4332]">
              <p className="panel-eyebrow mb-3">{capital(etiquetaMes(mes))} · {e.reservas} reserva{e.reservas === 1 ? "" : "s"} operada{e.reservas === 1 ? "" : "s"}</p>
              <Linea texto="Cobrado" valor={e.ventas} antes={anterior?.ventas} nota={e.ventasStripe > 0 ? `${fmx(e.ventasStripe)} por Stripe` : undefined} />
              {e.comisionStripe > 0 && <Linea texto="− Comisión Stripe" valor={-e.comisionStripe} nota="3.6 % + IVA" />}
              {e.hospedaje > 0 && <Linea texto="− Hotel" valor={-e.hospedaje} nota="se le paga al hotel" />}
              <Linea texto="− Costos de tours" valor={-e.costos} antes={anterior ? -anterior.costos : undefined} />
              <Linea texto="= Utilidad bruta" valor={e.utilidadBruta} antes={anterior?.utilidadBruta} fuerte />
              {e.gastos.map(g => (
                <Linea key={g.id} texto={`− ${g.concepto}`} nota={etiquetaCategoria(g.categoria)} valor={-g.monto} chico />
              ))}
              <Linea texto="− Gastos fijos" valor={-e.gastosTotal} antes={anterior ? -anterior.gastosTotal : undefined} />
              <div className="mt-3 flex items-baseline justify-between gap-3 rounded-md px-3 py-3"
                style={{ backgroundColor: `${e.utilidadNeta < 0 ? ROJO : VERDE}14`, color: e.utilidadNeta < 0 ? ROJO : VERDE }}>
                <span>
                  <span className="text-sm font-medium">= Utilidad neta</span>
                  <span className="block text-[11px] opacity-75">margen {e.margen} %{anterior ? ` · mes anterior ${fmx(anterior.utilidadNeta)}` : ""}</span>
                </span>
                <span className="panel-cifra font-cormorant text-4xl leading-none">{fmx(e.utilidadNeta)}</span>
              </div>
              {e.noOperadas > 0 && (
                <p className="mt-2 text-[11px] text-[#1B4332]/50">{e.noOperadas} reserva{e.noOperadas === 1 ? "" : "s"} marcada{e.noOperadas === 1 ? "" : "s"} «No se operó» no cuenta{e.noOperadas === 1 ? "" : "n"}.</p>
              )}
              <div className="mt-4">
                <button onClick={() => accion("congelar", {})} disabled={!!ocupado} className={BTN}
                  title="Guarda las cifras del mes tal como están (la tarea del día 7 lo hace sola)">
                  {ocupado === "congelar" ? <Loader2 size={13} className="animate-spin" /> : <Lock size={13} />}
                  {cierre ? "Congelar otra vez" : "Congelar el mes"}
                </button>
              </div>
            </section>

            {/* Gastos fijos */}
            <section className="panel-card p-4 font-dm text-[#1B4332]">
              <p className="panel-eyebrow mb-1">Gastos fijos del mes</p>
              <p className="text-[11px] text-[#1B4332]/55 mb-3">Publicidad, sueldos, Railway, teléfono… lo que no es de un tour.</p>
              {e.gastos.length === 0 ? (
                <p className="text-[11px] text-[#1B4332]/45 mb-2">Todavía no hay gastos este mes.</p>
              ) : (
                <ul className="space-y-1 mb-3">
                  {e.gastos.map(g => (
                    <li key={g.id} className="flex items-center gap-2 text-xs">
                      <span className="flex-1 min-w-0 truncate">{g.concepto} <span className="text-[#1B4332]/45">· {etiquetaCategoria(g.categoria)}</span></span>
                      <span className="panel-cifra">{fmx(g.monto)}</span>
                      <button onClick={() => { if (confirm(`¿Quitar «${g.concepto}» de ${etiquetaMes(mes)}?`)) accion("quitar", { id: g.id }); }}
                        disabled={!!ocupado} aria-label={`Quitar ${g.concepto}`}
                        className="p-1 text-[#1B4332]/35 hover:text-[#b8413f] panel-foco"><X size={14} /></button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-1.5 border-t border-[#1B4332]/8 pt-3">
                <input value={nuevo.concepto} onChange={ev => setNuevo(n => ({ ...n, concepto: ev.target.value }))}
                  placeholder="¿En qué se gastó? (ej. Google Ads)" aria-label="Concepto" className={`${INPUT} w-full`} />
                <div className="flex gap-1.5">
                  <select value={nuevo.categoria} onChange={ev => setNuevo(n => ({ ...n, categoria: ev.target.value }))}
                    aria-label="Categoría" className={`${INPUT} flex-1 min-w-0`}>
                    {CATEGORIAS_GASTO.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <div className="relative w-28 shrink-0">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[#1B4332]/40 text-xs">$</span>
                    <input inputMode="numeric" value={nuevo.monto} placeholder="0" aria-label="Monto"
                      onChange={ev => setNuevo(n => ({ ...n, monto: ev.target.value.replace(/\D/g, "") }))}
                      onKeyDown={ev => { if (ev.key === "Enter") agregar(); }}
                      className={`${INPUT} w-full pl-5 text-right panel-cifra`} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={agregar} disabled={!!ocupado} className={BTN}>
                    {ocupado === "agregar" ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Agregar
                  </button>
                  <button onClick={() => accion("copiar", {})} disabled={!!ocupado} className={BTN_2}
                    title="Copia los gastos fijos del mes anterior que todavía no estén aquí">
                    {ocupado === "copiar" ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />} Copiar los del mes pasado
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Por semana */}
          <section>
            <p className="panel-eyebrow mb-2">Por semana · solo sus días de {etiquetaMes(mes).split(" ")[0]}</p>
            <div className="sm:panel-card sm:overflow-hidden">
              <table className="panel-tabla panel-tabla-movil w-full font-dm text-xs text-[#1B4332]">
                <thead><tr>
                  <th className="text-left">Semana</th><th className="text-right">Reservas</th><th className="text-right">Cobrado</th>
                  <th className="text-right">Costos</th><th className="text-right">Ganancia</th><th className="text-left">Corte</th>
                </tr></thead>
                <tbody>
                  {e.semanas.map(w => (
                    <tr key={w.semana}>
                      <td className="font-medium">{etiquetaSemana(w.semana)}</td>
                      <td data-etiqueta="Reservas" className="text-right panel-cifra">{w.reservas}</td>
                      <td data-etiqueta="Cobrado" className="text-right panel-cifra">{fmx(w.ventas)}</td>
                      <td data-etiqueta="Costos" className="text-right panel-cifra">{fmx(w.costos)}</td>
                      <td data-etiqueta="Ganancia" className={`text-right panel-cifra font-medium ${w.utilidad < 0 ? "text-[#b8413f]" : ""}`}>{fmx(w.utilidad)}</td>
                      <td data-etiqueta="Corte">
                        {w.estado === "cerrado"
                          ? <span className="px-1.5 py-0.5 rounded-sm bg-[#2b845c]/10 text-[#1f6646] text-[10px]">Hecho</span>
                          : e.abiertas.includes(w.semana)
                            ? <span className="px-1.5 py-0.5 rounded-sm bg-[#a86814]/10 text-[#7a4b0e] text-[10px]">Falta hacerlo</span>
                            : <span className="text-[#1B4332]/45 text-[10px]">{!w.reservas ? "Sin tours" : w.semana < PRIMERA_SEMANA_CORTE ? "Antes del corte · Cotizador" : "En curso"}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Por tour */}
          {e.porTour.length > 0 && (
            <section>
              <p className="panel-eyebrow mb-2">Por tour</p>
              <div className="sm:panel-card sm:overflow-hidden">
                <table className="panel-tabla panel-tabla-movil w-full font-dm text-xs text-[#1B4332]">
                  <thead><tr>
                    <th className="text-left">Tour</th><th className="text-right">Reservas</th><th className="text-right">Cobrado</th>
                    <th className="text-right">Costos</th><th className="text-right">Ganancia</th><th className="text-right">Margen</th>
                  </tr></thead>
                  <tbody>
                    {e.porTour.map(t => (
                      <tr key={t.slug || t.tour}>
                        <td><CodigoTour slug={t.slug} className="text-[10px] mr-1" />{t.tour}</td>
                        <td data-etiqueta="Reservas" className="text-right panel-cifra">{t.reservas}</td>
                        <td data-etiqueta="Cobrado" className="text-right panel-cifra">{fmx(t.ventas)}</td>
                        <td data-etiqueta="Costos" className="text-right panel-cifra">{fmx(t.costos)}</td>
                        <td data-etiqueta="Ganancia" className={`text-right panel-cifra font-medium ${t.utilidad < 0 ? "text-[#b8413f]" : ""}`}>{fmx(t.utilidad)}</td>
                        <td data-etiqueta="Margen" className="text-right panel-cifra">{t.ventas > 0 ? `${Math.round((t.utilidad / t.ventas) * 100)} %` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1 text-[11px] text-[#1B4332]/45">Ganancia por tour: lo cobrado menos Stripe, hotel y costos de sus salidas (sin gastos fijos).</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 px-3 py-2.5 rounded-sm bg-[#a86814]/10 text-[#7a4b0e] font-dm text-xs">
      <AlertTriangle size={14} className="mt-px shrink-0" />
      <span>{children}</span>
    </div>
  );
}

/** Un renglón del estado de resultados; a la derecha, en chico, lo del mes anterior. */
function Linea({ texto, valor, antes, nota, fuerte, chico }: {
  texto: string; valor: number; antes?: number; nota?: string; fuerte?: boolean; chico?: boolean;
}) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1 ${fuerte ? "border-t border-[#1B4332]/12 mt-1 pt-2" : ""} ${chico ? "pl-4 text-[#1B4332]/65" : ""}`}>
      <span className={chico ? "text-xs" : fuerte ? "text-sm font-medium" : "text-sm"}>
        {texto}{nota && <span className="text-[11px] text-[#1B4332]/45"> · {nota}</span>}
      </span>
      <span className="flex items-baseline gap-3 shrink-0">
        {typeof antes === "number" && (
          <span className="text-[10px] panel-cifra text-[#1B4332]/40" title="Lo del mes anterior">mes ant. {fmx(antes)}</span>
        )}
        <span className={`panel-cifra whitespace-nowrap ${chico ? "text-xs" : "text-sm"} ${fuerte ? "font-medium" : ""} ${valor < 0 ? "text-[#b8413f]" : ""}`}>{fmx(valor)}</span>
      </span>
    </div>
  );
}
