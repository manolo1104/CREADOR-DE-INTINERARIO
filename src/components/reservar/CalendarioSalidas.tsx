"use client";

// El calendario de salidas abiertas (22 dic 2026, Manolo): cada día enseña los
// recorridos que ya tienen gente y lugar libre; al elegir uno se sigue el flujo
// de siempre (la ficha con `?fecha=` y `?adultos=`, como el buscador de
// /reservar). Los tours van como badge de color con su acrónimo, el idioma del
// panel (feedback de Manolo, 4 nov 2026).
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { SalidaAbiertaVista } from "@/lib/salidasAbiertas";
import { formatMXN } from "@/lib/tourBooking";
import { trackTourEvent } from "@/lib/tourTracker";

const TEXTOS = {
  es: {
    dias: ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"],
    meses: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    semana: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
    anterior: "Mes anterior",
    siguiente: "Mes siguiente",
    van: (n: number) => (n === 1 ? "Ya va 1 persona" : `Ya van ${n} personas`),
    quedan: (n: number) => (n === 1 ? "queda 1 lugar" : `quedan ${n} lugares`),
    salidas: (n: number) => (n === 1 ? "1 salida con grupo" : `${n} salidas con grupo`),
    sinMes: "Este mes todavía no hay salidas con grupo.",
    elige: "Elige un día marcado para ver sus salidas.",
    unirme: "Unirme a esta salida",
    sale: "Sale",
    recoge: "Te recogemos en",
    ahorro: (m: string) => `En pareja te ahorras el cargo de salida privada (${m}).`,
    diaDe: (dia: string, n: number, mes: string) => `${dia} ${n} de ${mes}`,
  },
  en: {
    dias: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    meses: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    semana: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    anterior: "Previous month",
    siguiente: "Next month",
    van: (n: number) => (n === 1 ? "1 person already going" : `${n} people already going`),
    quedan: (n: number) => (n === 1 ? "1 spot left" : `${n} spots left`),
    salidas: (n: number) => (n === 1 ? "1 departure with a group" : `${n} departures with a group`),
    sinMes: "No departures with a group this month yet.",
    elige: "Pick a marked day to see its departures.",
    unirme: "Join this departure",
    sale: "Leaves",
    recoge: "Pickup at",
    ahorro: (m: string) => `As a couple you skip the private departure fee (${m} MXN).`,
    diaDe: (dia: string, n: number, mes: string) => `${dia}, ${mes} ${n}`,
  },
};

const ymd = (y: number, m0: number, d: number) => `${y}-${String(m0 + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const partes = (f: string) => f.split("-").map(Number) as [number, number, number];

export function CalendarioSalidas({
  salidas, desde, hasta, diaInicial, en, prefijo,
}: {
  salidas: SalidaAbiertaVista[];
  /** Primer y último día reservables (AAAA-MM-DD). */
  desde: string;
  hasta: string;
  diaInicial: string | null;
  en: boolean;
  /** "" en español, "/en" en inglés: el mismo `localePath` de la página. */
  prefijo: string;
}) {
  const t = en ? TEXTOS.en : TEXTOS.es;
  const porDia = useMemo(() => {
    const m = new Map<string, SalidaAbiertaVista[]>();
    for (const s of salidas) m.set(s.fecha, [...(m.get(s.fecha) ?? []), s]);
    return m;
  }, [salidas]);

  const primero = diaInicial && porDia.has(diaInicial) ? diaInicial : (salidas[0]?.fecha ?? null);
  const [dia, setDia] = useState<string | null>(primero);
  const [y0, m0] = partes(primero ?? desde);
  const [mes, setMes] = useState({ y: y0, m: m0 - 1 });
  const panel = useRef<HTMLDivElement>(null);

  // El día elegido vive en la URL (`?dia=`): se puede mandar por WhatsApp.
  useEffect(() => {
    if (!dia) return;
    const url = new URL(window.location.href);
    url.searchParams.set("dia", dia);
    window.history.replaceState(null, "", url.toString());
  }, [dia]);

  const [yD, mD] = partes(desde);
  const [yH, mH] = partes(hasta);
  const hayAnterior = mes.y * 12 + mes.m > yD * 12 + (mD - 1);
  const haySiguiente = mes.y * 12 + mes.m < yH * 12 + (mH - 1);
  const mover = (paso: number) => setMes(({ y, m }) => {
    const n = y * 12 + m + paso;
    return { y: Math.floor(n / 12), m: n % 12 };
  });

  const diasDelMes = new Date(mes.y, mes.m + 1, 0).getDate();
  // Las semanas que ya pasaron enteras no se dibujan: en el mes en curso el
  // calendario empieza en el lunes de la semana del primer día reservable.
  const [yI, mI, dI] = partes(desde);
  const lunesDeDesde = dI - ((new Date(yI, mI - 1, dI).getDay() + 6) % 7);
  const primerDia = yI === mes.y && mI - 1 === mes.m && lunesDeDesde > 1 ? lunesDeDesde : 1;
  const hueco = (new Date(mes.y, mes.m, primerDia).getDay() + 6) % 7;
  const delMes = salidas.filter((s) => s.fecha.startsWith(ymd(mes.y, mes.m, 1).slice(0, 7)));

  const elegir = (f: string) => {
    setDia(f);
    // En el teléfono el panel queda abajo del calendario: se lleva a la vista.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      panel.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  };

  const salidasDelDia = dia ? porDia.get(dia) ?? [] : [];
  const tituloDia = dia
    ? (() => {
        const [y, m, d] = partes(dia);
        return t.diaDe(t.semana[new Date(y, m - 1, d).getDay()], d, t.meses[m - 1]);
      })()
    : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
      {/* ── El mes ───────────────────────────────────────────────────── */}
      <section aria-labelledby="mes-titulo">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="mes-titulo" className="font-cormorant text-[30px] font-light capitalize leading-none text-crema">
            {t.meses[mes.m]} {mes.y}
          </h2>
          <div className="flex gap-2">
            <button
              type="button" onClick={() => mover(-1)} disabled={!hayAnterior} aria-label={t.anterior}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-crema transition-colors hover:border-crema/50 active:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lima"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button" onClick={() => mover(1)} disabled={!haySiguiente} aria-label={t.siguiente}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-crema transition-colors hover:border-crema/50 active:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lima"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mb-3 font-dm text-sm text-crema/60" aria-live="polite">
          {delMes.length ? t.salidas(delMes.length) : t.sinMes}
        </p>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-labelledby="mes-titulo">
          {t.dias.map((d) => (
            <div key={d} role="columnheader" className="pb-1 text-center font-dm text-xs text-crema/50">{d}</div>
          ))}
          {Array.from({ length: hueco }, (_, i) => <div key={`h${i}`} aria-hidden="true" />)}
          {Array.from({ length: diasDelMes - primerDia + 1 }, (_, k) => {
            const i = k + primerDia - 1;
            const f = ymd(mes.y, mes.m, i + 1);
            const lista = porDia.get(f) ?? [];
            const fuera = f < desde || f > hasta;
            const activo = f === dia;
            if (!lista.length || fuera) {
              return (
                <div key={f} role="gridcell" aria-disabled="true"
                  className={`flex min-h-[64px] items-start rounded-xl p-1.5 font-dm text-sm sm:min-h-[84px] sm:p-2 ${fuera ? "text-crema/20" : "text-crema/40"}`}>
                  {i + 1}
                </div>
              );
            }
            return (
              <button
                key={f} type="button" role="gridcell" aria-selected={activo} onClick={() => elegir(f)}
                aria-label={`${i + 1}: ${lista.map((s) => s.nombre).join(", ")}`}
                className={`flex min-h-[64px] flex-col items-stretch gap-1 rounded-xl border p-1.5 text-left transition-colors sm:min-h-[84px] sm:p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lima ${
                  activo ? "border-dorado bg-dorado/15" : "border-white/15 bg-white/[0.04] hover:border-crema/50 active:bg-white/10"
                }`}
              >
                <span className={`font-dm text-sm font-medium ${activo ? "text-dorado" : "text-crema"}`}>{i + 1}</span>
                <span className="flex flex-wrap gap-0.5 sm:gap-1">
                  {lista.slice(0, 3).map((s) => (
                    <span key={s.slug} className="rounded px-1 font-dm text-[10px] font-bold leading-[16px] text-white sm:text-[11px]" style={{ backgroundColor: s.color }}>
                      {s.codigo}
                    </span>
                  ))}
                  {lista.length > 3 && <span className="font-dm text-[10px] text-crema/70 sm:text-[11px]">+{lista.length - 3}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── El día elegido ───────────────────────────────────────────── */}
      <section ref={panel} aria-live="polite" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
        {!dia || !salidasDelDia.length ? (
          <p className="rounded-2xl border border-dashed border-white/20 p-6 font-dm text-base text-crema/70">{t.elige}</p>
        ) : (
          <>
            <h2 className="mb-4 font-cormorant text-[28px] font-light first-letter:uppercase leading-tight text-crema">{tituloDia}</h2>
            <ul className="flex flex-col gap-4">
              {salidasDelDia.map((s) => (
                <li key={s.slug} className="overflow-hidden rounded-2xl border border-white/12 bg-verde-profundo">
                  <div className="relative aspect-[16/7] w-full">
                    <Image src={s.foto} alt="" fill sizes="(min-width: 1024px) 460px, 100vw" className="object-cover" />
                  </div>
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center gap-2">
                      <span className="rounded px-1.5 font-dm text-xs font-bold leading-[20px] text-white" style={{ backgroundColor: s.color }}>{s.codigo}</span>
                      <h3 className="min-w-0 font-cormorant text-[24px] font-normal leading-tight text-crema [overflow-wrap:break-word]">{s.nombre}</h3>
                    </div>
                    <p className="mt-2 font-dm text-base text-crema">
                      <strong className="font-medium text-lima">{t.van(s.van)}</strong>, {t.quedan(s.quedan)}
                    </p>
                    <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-dm text-sm text-crema/75">
                      {s.hora && (<><dt className="text-crema/50">{t.sale}</dt><dd>{s.hora} ({s.duracion})</dd></>)}
                      <dt className="text-crema/50">{t.recoge}</dt><dd>{s.recogida}</dd>
                    </dl>
                    {s.ahorroPareja > 0 && (
                      <p className="mt-3 rounded-xl border-l-2 border-lima bg-lima/10 px-3 py-2 font-dm text-sm text-crema/90">
                        {t.ahorro(formatMXN(s.ahorroPareja))}
                      </p>
                    )}
                    <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="font-cormorant text-[26px] font-light leading-none text-dorado">
                        <span className="whitespace-nowrap">{formatMXN(s.precio)}</span>
                        <span className="ml-1.5 whitespace-nowrap font-dm text-xs text-crema/55">MXN {s.unidad}</span>
                      </p>
                      <Link
                        href={`${prefijo}/tours/${s.slug}?fecha=${s.fecha}&adultos=2`}
                        onClick={() => trackTourEvent("SALIDA_GRUPO_CLICK", { origen: "calendario", slug: s.slug, fecha: s.fecha })}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-verde-selva px-5 font-dm text-sm font-medium text-crema transition-colors hover:bg-verde-bosque active:bg-negro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lima"
                      >
                        {t.unirme}
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
