"use client";

/**
 * El buscador del hero (23 dic 2026, Manolo: «lo más parecido a un buscador de
 * las empresas más grandes del mundo de la industria»).
 *
 * Lo que se tomó de Airbnb, Booking y GetYourGuide:
 *  · Una sola barra blanca, Qué / Cuándo / Quiénes y el botón, con el panel
 *    colgado de la barra y no un modal que tapa la página.
 *  · «Qué» se ESCRIBE: sugerencias con foto y precio, por nombre o por lugar,
 *    y al elegir se abre solo el calendario.
 *  · Dos meses a la vista, con atajos (mañana, este fin de semana).
 *  · Adultos, niños y bebés por separado.
 *  · En el teléfono la barra es un solo botón que abre una hoja completa.
 * Lo que ellos no tienen: el calendario marca los días que YA llevan grupo.
 *
 * Lo que no cambia frente a `BuscadorHero`: la intención viaja a /reservar por
 * `anunciarIntencion`; con un tour elegido va a su ficha con la fecha y la
 * gente en la URL; el evento sigue siendo BUSCADOR_HERO, para comparar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Minus, Plus, Search, X } from "lucide-react";
import { anunciarIntencion, fechaCorta, type FiltroQue } from "@/lib/intencionInicio";
import { trackTourEvent } from "@/lib/tourTracker";
import { ID_MODULO_RESERVA } from "@/lib/anclas";
import { minBookingDate } from "@/lib/tourBooking";
import { addDaysYMD, weekdayYMD } from "@/lib/dates";
import type { EtiquetaTour } from "@/lib/etiquetasTour";
import type { TourCategoria } from "@/lib/tours";
import { textosBuscador, type TextosBuscador } from "./textosBuscador";

export interface TourBuscable {
  slug: string; nombre: string; lugares: string; foto: string; precio: string; max: number;
}
export interface IdeaBuscable { valor: string; etiqueta: string }
interface SalidaMarca { fecha: string; slug: string; nombre: string; codigo: string; color: string; quedan: number }
type Panel = "que" | "cuando" | "quien";
interface Gente { adultos: number; ninos: number; bebes: number }

const HORIZONTE = 183;
const FOCO = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-selva";
const limpio = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const ymd = (y: number, m0: number, d: number) => `${y}-${String(m0 + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function aFiltro(valor: string): FiltroQue {
  if (valor.startsWith("cat:")) return { tipo: "categoria", id: valor.slice(4) as TourCategoria };
  if (valor.startsWith("tag:")) return { tipo: "etiqueta", id: valor.slice(4) as EtiquetaTour };
  if (valor.startsWith("tour:")) return { tipo: "tour", slug: valor.slice(5) };
  return { tipo: "todos" };
}

/** Los días con grupo (sin tour elegido) y los días sin lugar (con tour elegido). Se piden al abrir. */
function useMarcas(activo: boolean, slug: string, personas: number, en: boolean) {
  const [salidas, setSalidas] = useState<SalidaMarca[]>([]);
  const [dias, setDias] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!activo) return;
    const c = new AbortController();
    fetch(`/api/tours/salidas-abiertas${en ? "?en=1" : ""}`, { signal: c.signal })
      .then((r) => (r.ok ? r.json() : null)).then((d) => d?.salidas && setSalidas(d.salidas)).catch(() => {});
    return () => c.abort();
  }, [activo, en]);
  useEffect(() => {
    setDias({});
    if (!activo || !slug) return;
    const c = new AbortController();
    fetch(`/api/tours/disponibilidad?slug=${slug}&personas=${personas}`, { signal: c.signal })
      .then((r) => (r.ok ? r.json() : null)).then((d) => d?.dias && setDias(d.dias)).catch(() => {});
    return () => c.abort();
  }, [activo, slug, personas]);
  const porDia = useMemo(() => {
    const m = new Map<string, SalidaMarca[]>();
    for (const s of salidas) if (!slug || s.slug === slug) m.set(s.fecha, [...(m.get(s.fecha) ?? []), s]);
    return m;
  }, [salidas, slug]);
  return { porDia, dias };
}

/* ── Qué ─────────────────────────────────────────────────────────────── */
function ListaQue({ t, tours, ideas, texto, valor, activo, idBase, onElegir }: {
  t: TextosBuscador; tours: TourBuscable[]; ideas: IdeaBuscable[]; texto: string; valor: string;
  activo: number; idBase: string; onElegir: (v: string, etiqueta: string) => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activo >= 0) caja.current?.querySelector(`#${idBase}-${activo}`)?.scrollIntoView({ block: "nearest" });
  }, [activo, idBase]);
  return (
    <div ref={caja} id={idBase} role="listbox" aria-label={t.que}>
      {!texto && (
        <div className="flex flex-wrap gap-2 px-3 pb-3 pt-1">
          {[{ valor: "", etiqueta: t.todos }, ...ideas].map((i) => (
            <button key={i.valor || "todos"} type="button" role="option" aria-selected={valor === i.valor} onClick={() => onElegir(i.valor, i.valor ? i.etiqueta : "")}
              className={`min-h-[40px] rounded-full border px-4 font-dm text-sm transition-colors ${FOCO} ${valor === i.valor ? "border-verde-selva bg-verde-selva text-crema" : "border-negro/20 text-negro/80 hover:border-verde-selva hover:text-verde-selva"}`}>
              {i.etiqueta}
            </button>
          ))}
        </div>
      )}
      {tours.map((o, i) => (
        <button key={o.slug} id={`${idBase}-${i}`} type="button" role="option" tabIndex={-1} aria-selected={valor === `tour:${o.slug}`}
          onClick={() => onElegir(`tour:${o.slug}`, o.nombre)}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-verde-selva/10 ${FOCO} ${activo === i || valor === `tour:${o.slug}` ? "bg-verde-selva/10" : ""}`}>
          <Image src={o.foto} alt="" width={112} height={112} sizes="56px" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-dm text-[15px] font-medium text-negro">{o.nombre}</span>
            <span className="block truncate font-dm text-[13px] text-negro/65">{o.lugares}</span>
          </span>
          <span className="shrink-0 whitespace-nowrap text-right font-dm text-[13px] text-negro/65">{t.desde} <strong className="font-medium text-negro">{o.precio}</strong></span>
        </button>
      ))}
      {!tours.length && <p className="px-3 py-6 font-dm text-[15px] text-negro/70">{t.sin}</p>}
    </div>
  );
}

/* ── Cuándo ──────────────────────────────────────────────────────────── */
function Calendario({ t, en, prefijo, fecha, onFecha, porDia, dias, slug, meses }: {
  t: TextosBuscador; en: boolean; prefijo: string; fecha: string; onFecha: (f: string) => void;
  porDia: Map<string, SalidaMarca[]>; dias: Record<string, string>; slug: string; meses: 1 | 2;
}) {
  const desde = minBookingDate();
  const hasta = addDaysYMD(desde, HORIZONTE);
  const [ini, setIni] = useState(() => { const [y, m] = (fecha || desde).split("-").map(Number); return y * 12 + m - 1; });
  const min = (() => { const [y, m] = desde.split("-").map(Number); return y * 12 + m - 1; })();
  const max = (() => { const [y, m] = hasta.split("-").map(Number); return y * 12 + m - 1; })();
  const sabado = addDaysYMD(desde, (6 - weekdayYMD(desde) + 7) % 7);
  const cerrado = (f: string) => ["sin-cupo", "no-cabe", "cerrada"].includes(dias[f]);
  const grupos = fecha ? porDia.get(fecha) ?? [] : [];
  const atajos = [{ f: desde, l: t.manana }, { f: sabado, l: t.finde }, { f: "", l: t.cualquiera }]
    .filter((a, i, l) => l.findIndex((b) => b.f === a.f) === i && !(a.f && cerrado(a.f)));
  const ir = (f: string) => { onFecha(f); if (f) { const [y, m] = f.split("-").map(Number); setIni(y * 12 + m - 1); } };
  const flecha = `flex h-10 w-10 items-center justify-center rounded-full border border-negro/20 text-negro transition-colors hover:border-negro disabled:cursor-not-allowed disabled:opacity-30 ${FOCO}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {atajos.map((a) => (
          <button key={a.l} type="button" aria-pressed={fecha === a.f} onClick={() => ir(a.f)}
            className={`min-h-[40px] rounded-full border px-4 font-dm text-sm transition-colors ${FOCO} ${fecha === a.f ? "border-verde-selva bg-verde-selva text-crema" : "border-negro/20 text-negro/80 hover:border-verde-selva hover:text-verde-selva"}`}>
            {a.l}
          </button>
        ))}
        <span className="ml-auto flex gap-2">
          <button type="button" aria-label={t.anterior} disabled={ini <= min} onClick={() => setIni(ini - 1)} className={flecha}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
          <button type="button" aria-label={t.siguiente} disabled={ini + meses - 1 >= max} onClick={() => setIni(ini + 1)} className={flecha}><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
        </span>
      </div>

      <div className={meses === 2 ? "grid grid-cols-2 gap-8" : ""}>
        {Array.from({ length: meses }, (_, k) => ini + k).map((n) => {
          const y = Math.floor(n / 12), m = n % 12;
          const hueco = (new Date(y, m, 1).getDay() + 6) % 7;
          const total = new Date(y, m + 1, 0).getDate();
          return (
            <div key={n}>
              <p className="mb-2 font-dm text-[15px] font-medium text-negro first-letter:uppercase" aria-live="polite">{t.meses[m]} {y}</p>
              <div className="grid grid-cols-7">
                {t.dias.map((d) => <span key={d} aria-hidden="true" className="pb-1 text-center font-dm text-xs text-negro/60">{d}</span>)}
                {Array.from({ length: hueco }, (_, i) => <span key={`h${i}`} aria-hidden="true" />)}
                {Array.from({ length: total }, (_, i) => {
                  const f = ymd(y, m, i + 1);
                  const no = f < desde || f > hasta || cerrado(f);
                  const sel = f === fecha;
                  const conGrupo = !no && porDia.has(f);
                  return (
                    <button key={f} type="button" disabled={no} aria-pressed={sel} onClick={() => onFecha(f)}
                      aria-label={`${fechaCorta(f, en)}${conGrupo ? `, ${t.conGrupo}` : ""}${cerrado(f) ? `, ${t.sinLugar}` : ""}`}
                      className={`relative mx-auto flex h-11 w-11 items-center justify-center rounded-full font-dm text-[15px] tabular-nums transition-colors ${FOCO} ${
                        sel ? "bg-verde-selva font-medium text-crema" : no ? "cursor-not-allowed text-negro/30 line-through decoration-negro/20" : "text-negro hover:bg-verde-selva/10"}`}>
                      {i + 1}
                      {conGrupo && <span aria-hidden="true" className={`absolute bottom-1 h-1 w-4 rounded-full ${sel ? "bg-crema" : "bg-dorado"}`} />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 border-t border-negro/10 pt-4">
        {grupos.length ? (
          <>
            <p className="font-dm text-sm font-medium text-negro">{t.hayGrupo}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {grupos.slice(0, 4).map((g) => (
                <li key={g.slug}>
                  <Link href={`${prefijo}/tours/${g.slug}?fecha=${g.fecha}&adultos=2`} onClick={() => trackTourEvent("SALIDA_GRUPO_CLICK", { origen: "buscador_inicio", slug: g.slug, fecha: g.fecha })} className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-negro/15 px-3 font-dm text-sm text-negro transition-colors hover:border-verde-selva ${FOCO}`}>
                    <span className="rounded px-1.5 text-xs font-bold leading-5 text-white" style={{ backgroundColor: g.color }}>{g.codigo}</span>
                    {g.nombre}, {t.quedan(g.quedan)}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-dm text-sm text-negro/70">
            {porDia.size > 0 && <><span aria-hidden="true" className="h-1 w-4 rounded-full bg-dorado" />{t.leyenda}.</>}
            {!slug && <Link href={`${prefijo}/reservar/calendario`} className={`text-verde-selva underline decoration-verde-selva/30 underline-offset-4 hover:decoration-verde-selva ${FOCO}`}>{t.verCalendario}</Link>}
          </p>
        )}
      </div>
    </div>
  );
}

/* ── Quiénes ─────────────────────────────────────────────────────────── */
function Quienes({ t, prefijo, gente, max, grupoMax, onGente }: { t: TextosBuscador; prefijo: string; gente: Gente; max: number; grupoMax: number; onGente: (g: Gente) => void }) {
  const total = gente.adultos + gente.ninos + gente.bebes;
  const filas: { k: keyof Gente; l: string; nota: string; min: number }[] = [
    { k: "adultos", l: t.adultos, nota: t.adultosNota, min: 1 },
    { k: "ninos", l: t.ninos, nota: t.ninosNota, min: 0 },
    { k: "bebes", l: t.bebes, nota: t.bebesNota, min: 0 },
  ];
  const boton = `flex h-11 w-11 items-center justify-center rounded-full border border-negro/25 text-negro transition-colors hover:border-negro active:bg-negro/5 disabled:cursor-not-allowed disabled:opacity-30 ${FOCO}`;
  return (
    <div>
      {filas.map((f) => (
        <div key={f.k} className="flex items-center justify-between gap-4 border-b border-negro/10 py-4 first:pt-0">
          <p className="font-dm text-base font-medium text-negro">{f.l}<span className="block text-sm font-normal text-negro/65">{f.nota}</span></p>
          <div className="flex items-center gap-3">
            <button type="button" aria-label={t.menos(f.l)} disabled={gente[f.k] <= f.min} onClick={() => onGente({ ...gente, [f.k]: gente[f.k] - 1 })} className={boton}><Minus className="h-4 w-4" aria-hidden="true" /></button>
            <span aria-live="polite" className="w-6 text-center font-dm text-base tabular-nums text-negro">{gente[f.k]}</span>
            <button type="button" aria-label={t.mas(f.l)} disabled={total >= max} onClick={() => onGente({ ...gente, [f.k]: gente[f.k] + 1 })} className={boton}><Plus className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </div>
      ))}
      <p className="pt-4 font-dm text-sm text-negro/70">
        {t.grupo(grupoMax)}{" "}
        <Link href={`${prefijo}/grupos`} className={`text-verde-selva underline decoration-verde-selva/30 underline-offset-4 hover:decoration-verde-selva ${FOCO}`}>{t.grupoLiga}</Link>
      </p>
    </div>
  );
}

/* ── La barra ────────────────────────────────────────────────────────── */
export function BuscadorInicio({ tours, ideas, grupoMax, en }: { tours: TourBuscable[]; ideas: IdeaBuscable[]; grupoMax: number; en: boolean }) {
  const t = textosBuscador(en);
  const prefijo = en ? "/en" : "";
  const router = useRouter();
  const [valor, setValor] = useState("");
  const [texto, setTexto] = useState("");
  const [escribiendo, setEscribiendo] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [fecha, setFecha] = useState("");
  const [gente, setGente] = useState<Gente>({ adultos: 2, ninos: 0, bebes: 0 });
  const [panel, setPanel] = useState<Panel | null>(null);
  const [hoja, setHoja] = useState(false);
  const barra = useRef<HTMLFormElement>(null);
  const colgado = useRef<HTMLDivElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const botones = useRef<Partial<Record<Panel, HTMLButtonElement | null>>>({});

  const slug = valor.startsWith("tour:") ? valor.slice(5) : "";
  const elegido = tours.find((x) => x.slug === slug);
  const max = Math.max(1, elegido?.max ?? grupoMax);
  const personas = gente.adultos + gente.ninos + gente.bebes;
  const { porDia, dias } = useMarcas(panel === "cuando", slug, personas, en);

  const busqueda = escribiendo ? limpio(texto.trim()) : "";
  const lista = useMemo(() => {
    if (!busqueda) return tours;
    const palabras = busqueda.split(/\s+/);
    return tours.filter((o) => { const donde = limpio(`${o.nombre} ${o.lugares}`); return palabras.every((p) => donde.includes(p)); });
  }, [busqueda, tours]);

  const cerrar = useCallback(() => { setPanel(null); setEscribiendo(false); setActivo(-1); }, []);

  // Fuera y Escape cierran el panel de la barra (la hoja del teléfono es un <dialog>, que ya lo trae).
  useEffect(() => {
    if (!panel || hoja) return;
    const fuera = (e: PointerEvent) => { if (!barra.current?.contains(e.target as Node)) cerrar(); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (panel !== "que") botones.current[panel]?.focus();
      cerrar();
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fuera); document.removeEventListener("keydown", tecla); };
  }, [panel, hoja, cerrar]);

  // La barra vive abajo del hero: si el panel no cabe, la página sube lo justo.
  useEffect(() => {
    if (!panel || hoja) return;
    const id = requestAnimationFrame(() => {
      const r = colgado.current?.getBoundingClientRect();
      if (!r) return;
      const falta = r.bottom + 16 - window.innerHeight;
      if (falta > 0) window.scrollBy({ top: falta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [panel, hoja]);

  // Si el recorrido elegido admite menos gente, el grupo se recorta a lo que cabe.
  useEffect(() => {
    if (personas > max) setGente({ adultos: Math.max(1, Math.min(gente.adultos, max)), ninos: 0, bebes: 0 });
  }, [max, personas, gente.adultos]);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (hoja && !d.open) { d.showModal(); document.documentElement.style.overflow = "hidden"; }
    if (!hoja && d.open) d.close();
    return () => { document.documentElement.style.overflow = ""; };
  }, [hoja]);

  function elegir(v: string, etiqueta: string) {
    if (v !== valor && v.startsWith("tour:")) setFecha("");
    setValor(v); setTexto(etiqueta); setEscribiendo(false); setActivo(-1); setPanel("cuando");
  }

  function buscar(e?: React.FormEvent) {
    e?.preventDefault();
    // Escribió algo y dio Enter sin elegir: si solo queda uno, es ese.
    const v = escribiendo && busqueda && lista.length === 1 ? `tour:${lista[0].slug}` : valor;
    if (escribiendo && busqueda && lista.length !== 1) { setPanel("que"); return; }
    anunciarIntencion({ que: aFiltro(v), fecha, personas });
    trackTourEvent("BUSCADOR_HERO", { que: v || "todos", conFecha: fecha ? "si" : "no", ...(fecha ? { fecha } : {}), personas, version: "dic23" });
    cerrar(); setHoja(false);
    if (!v.startsWith("tour:")) { router.push(`${prefijo}/reservar`); return; }
    const q = new URLSearchParams({ ...(fecha ? { fecha } : {}), adultos: String(gente.adultos) });
    if (gente.ninos) q.set("ninos", String(gente.ninos));
    if (gente.bebes) q.set("bebes", String(gente.bebes));
    router.push(`${prefijo}/tours/${v.slice(5)}?${q}${fecha ? `#${ID_MODULO_RESERVA}` : ""}`);
  }

  function limpiar() { setValor(""); setTexto(""); setFecha(""); setGente({ adultos: 2, ninos: 0, bebes: 0 }); setEscribiendo(false); setPanel("que"); }

  function teclasQue(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setPanel("que"); setActivo((i) => Math.min(lista.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActivo((i) => Math.max(-1, i - 1)); }
    else if (e.key === "Enter" && activo >= 0 && lista[activo]) { e.preventDefault(); elegir(`tour:${lista[activo].slug}`, lista[activo].nombre); }
  }
  const escribir = (v: string) => { setTexto(v); setEscribiendo(true); setValor(""); setActivo(-1); setPanel("que"); };

  const dicho = { que: texto || t.todos, cuando: fecha ? fechaCorta(fecha, en) : t.cuandoVacio, quien: t.personas(personas) };
  const celda = (p: Panel) => `relative min-w-0 rounded-xl px-5 py-3 text-left transition-colors ${panel === p && !hoja ? "bg-verde-selva/10" : "hover:bg-negro/5"}`;
  const rotulo = "block font-dm text-[13px] font-medium text-negro/70";
  const dato = "block truncate font-dm text-base text-negro";
  const contenido = (p: Panel, meses: 1 | 2) =>
    p === "que" ? <ListaQue t={t} tours={lista} ideas={ideas} texto={busqueda} valor={valor} activo={activo} idBase={hoja ? "opciones-hoja" : "opciones-barra"} onElegir={elegir} />
    : p === "cuando" ? <Calendario key={slug} t={t} en={en} prefijo={prefijo} fecha={fecha} onFecha={setFecha} porDia={porDia} dias={dias} slug={slug} meses={meses} />
    : <Quienes t={t} prefijo={prefijo} gente={gente} max={max} grupoMax={grupoMax} onGente={setGente} />;

  return (
    <>
      {/* ── De tableta para arriba: la barra con su panel ── */}
      <form ref={barra} role="search" aria-label={t.titulo} action={`${prefijo}/reservar`} onSubmit={buscar} className="relative hidden md:block">
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto] items-stretch gap-1 rounded-2xl bg-white p-2 buscador-barra">
          <label className={`${celda("que")} cursor-text focus-within:bg-verde-selva/10`}>
            <span className={rotulo}>{t.que}</span>
            <input ref={campo} type="text" role="combobox" autoComplete="off" value={texto} placeholder={t.quePlaceholder}
              aria-expanded={panel === "que"} aria-controls="opciones-barra" aria-autocomplete="list"
              aria-activedescendant={activo >= 0 ? `opciones-barra-${activo}` : undefined}
              onFocus={() => setPanel("que")} onClick={() => setPanel("que")} onChange={(e) => escribir(e.target.value)} onKeyDown={teclasQue}
              className="buscador-campo block w-full truncate bg-transparent pr-6 font-dm text-base text-negro placeholder:text-negro/60" />
            {!!texto && (
              <button type="button" aria-label={t.limpiar} onClick={(e) => { e.preventDefault(); escribir(""); setEscribiendo(false); campo.current?.focus(); }}
                className={`absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-negro/60 hover:bg-negro/10 hover:text-negro ${FOCO}`}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </label>
          {(["cuando", "quien"] as const).map((p) => (
            <button key={p} ref={(n) => { botones.current[p] = n; }} type="button" aria-expanded={panel === p} aria-haspopup="dialog"
              onClick={() => { setEscribiendo(false); setPanel(panel === p ? null : p); }} className={`${celda(p)} ${FOCO}`}>
              <span className={rotulo}>{t[p]}</span>
              <span className={dato}>{dicho[p]}</span>
            </button>
          ))}
          <button type="submit" className={`inline-flex min-w-[148px] items-center justify-center gap-2 rounded-xl bg-dorado px-6 font-dm text-base font-medium text-negro transition-colors hover:bg-lima active:bg-lima ${FOCO}`}>
            <Search className="h-5 w-5" aria-hidden="true" />{t.buscar}
          </button>
        </div>
        {panel && !hoja && (
          <div ref={colgado} role={panel === "que" ? undefined : "dialog"} aria-label={panel === "que" ? undefined : t[panel]}
            className={`buscador-panel absolute top-[calc(100%+10px)] z-10 max-h-[min(520px,calc(100svh-150px))] overflow-y-auto overscroll-contain rounded-2xl bg-white p-3 ${
              panel === "que" ? "left-0 w-[min(520px,100%)]" : panel === "cuando" ? "left-1/2 w-[min(760px,100%)] -translate-x-1/2 p-6" : "right-0 w-[400px] p-6"}`}>
            {contenido(panel, 2)}
          </div>
        )}
      </form>

      {/* ── En el teléfono: un botón que abre la hoja ── */}
      <button type="button" onClick={() => { setHoja(true); setPanel("que"); }} aria-haspopup="dialog"
        className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl bg-white p-2 pl-4 text-left buscador-barra md:hidden ${FOCO}`}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-dm text-base font-medium text-negro">{texto || t.resumenVacio}</span>
          <span className="block truncate font-dm text-sm text-negro/70">{dicho.cuando}, {dicho.quien}</span>
        </span>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-dorado text-negro"><Search className="h-5 w-5" aria-hidden="true" /></span>
      </button>

      <dialog ref={dialogo} aria-label={t.titulo} onClose={() => { setHoja(false); cerrar(); }}
        className="buscador-hoja m-0 h-[100dvh] max-h-none w-full max-w-none bg-crema p-0 text-negro md:hidden">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-negro/10 px-5 py-3">
            <p className="font-cormorant text-2xl text-verde-profundo">{t.titulo}</p>
            <button type="button" aria-label={t.cerrar} onClick={() => setHoja(false)} className={`-mr-2 flex h-11 w-11 items-center justify-center rounded-full ${FOCO}`}><X className="h-5 w-5" aria-hidden="true" /></button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
            {(["que", "cuando", "quien"] as const).map((p) => (
              <div key={p} className="rounded-2xl bg-white">
                <button type="button" aria-expanded={panel === p} onClick={() => { setEscribiendo(false); setPanel(p); }}
                  className={`flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl px-5 font-dm ${FOCO}`}>
                  <span className={panel === p ? "text-lg font-medium" : "text-[15px] text-negro/70"}>{t[p]}</span>
                  {panel !== p && <span className="min-w-0 truncate text-[15px] font-medium">{dicho[p]}</span>}
                </button>
                {panel === p && hoja && (
                  <div className={p === "que" ? "px-2 pb-3" : "px-4 pb-5"}>
                    {p === "que" && (
                      <label className="mx-3 mb-3 flex items-center gap-2 rounded-xl border border-negro/25 px-3 focus-within:border-verde-selva">
                        <Search className="h-4 w-4 shrink-0 text-negro/60" aria-hidden="true" />
                        <input type="text" aria-label={t.quePlaceholder} autoComplete="off" value={texto} placeholder={t.quePlaceholder} onChange={(e) => escribir(e.target.value)}
                          className="buscador-campo min-h-[48px] w-full min-w-0 bg-transparent font-dm text-base placeholder:text-negro/60" />
                      </label>
                    )}
                    {contenido(p, 1)}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-negro/10 bg-white px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={limpiar} className={`min-h-[48px] font-dm text-base text-negro underline underline-offset-4 ${FOCO}`}>{t.limpiar}</button>
            <button type="button" onClick={() => buscar()} className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-dorado px-7 font-dm text-base font-medium text-negro ${FOCO}`}>
              <Search className="h-5 w-5" aria-hidden="true" />{t.buscar}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
