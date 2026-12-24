"use client";

/**
 * Los 17 recorridos por estilo, todos a la vista (rediseño del 23 dic 2026).
 * El HTML del servidor los trae completos: el filtro solo ESCONDE, así que
 * Google y quien entra sin JavaScript ven el catálogo entero, con sus enlaces.
 * En el teléfono cada estilo es una fila que se desliza.
 */
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { trackTourEvent } from "@/lib/tourTracker";

export type FiltroRapido = "medio-dia" | "facil" | "valles";
export interface TarjetaExperiencia {
  slug: string; href: string; nombre: string; detalle: string; frase: string; lugares: string[]; foto: string; fotoPos?: string; fotoAlt: string;
  datos: string; salida: string; precio: string; unidad: string; filtros: FiltroRapido[];
}
export interface GrupoExperiencias { id: string; nombre: string; linea: string; tours: TarjetaExperiencia[] }

const FOCO = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-verde-selva";

export function Experiencias({ grupos, en, hrefGrupos }: { grupos: GrupoExperiencias[]; en: boolean; hrefGrupos: string }) {
  const [filtro, setFiltro] = useState<FiltroRapido | null>(null);
  const todos = grupos.flatMap((g) => g.tours);
  const cuantos = (f: FiltroRapido) => todos.filter((t) => t.filtros.includes(f)).length;
  const pasa = (t: TarjetaExperiencia) => !filtro || t.filtros.includes(filtro);
  const chips: { id: FiltroRapido; l: string }[] = [
    { id: "medio-dia", l: en ? "Half day" : "Medio día" },
    { id: "facil", l: en ? "Easy, good for families" : "Fácil, para familias" },
    { id: "valles", l: en ? "Leaves from Ciudad Valles" : "Sale de Ciudad Valles" },
  ];
  const chip = `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border px-5 font-dm text-[15px] transition-colors ${FOCO}`;
  const quieto = "border-negro/20 text-negro/80 hover:border-verde-selva hover:text-verde-selva";

  return (
    <>
      <div className="relative -mx-6 mt-8 overflow-x-auto px-6 scrollbar-none md:mx-0 md:overflow-visible md:px-0">
        <div className="flex min-w-max gap-2 py-1 md:min-w-0 md:flex-wrap">
          {chips.map((c) => (
            <button key={c.id} type="button" aria-pressed={filtro === c.id}
              onClick={() => { const n = filtro === c.id ? null : c.id; setFiltro(n); trackTourEvent("FILTRO_INICIO", { chip: n ?? "todos" }); }}
              className={`${chip} ${filtro === c.id ? "border-verde-selva bg-verde-selva text-crema" : quieto}`}>
              {c.l} ({cuantos(c.id)})
            </button>
          ))}
          <Link href={hrefGrupos} className={`${chip} ${quieto}`}>{en ? "Private or large group" : "Privado o grupo grande"}</Link>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">{filtro ? (en ? `${cuantos(filtro)} tours` : `${cuantos(filtro)} recorridos`) : ""}</p>

      {grupos.map((g) => (
        <div key={g.id} id={g.id} hidden={!g.tours.some(pasa)} className="scroll-mt-28 pt-14">
          <div className="border-t border-negro/15 pt-5 md:flex md:items-baseline md:justify-between md:gap-8">
            <h2 className="font-cormorant text-[32px] font-normal leading-tight text-verde-profundo">{g.nombre}</h2>
            <p className="mt-1 max-w-[48ch] font-dm text-base text-negro/70 md:mt-0 md:text-right">{g.linea}</p>
          </div>
          <ul className={`relative -mx-6 mt-7 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-3 scrollbar-none md:mx-0 md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-10 md:overflow-visible md:px-0 md:pb-0 ${g.tours.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {g.tours.map((t) => (
              <li key={t.slug} className={`${pasa(t) ? "flex" : "hidden"} w-[76%] shrink-0 flex-col snap-start sm:w-[46%] md:w-auto`}>
                <Link href={t.href} onClick={() => trackTourEvent("TOUR_INICIO_CLICK", { slug: t.slug, estilo: g.id })} className={`group flex flex-1 flex-col rounded-2xl ${FOCO}`}>
                  <span className={`relative block w-full overflow-hidden rounded-2xl bg-verde-profundo ${g.tours.length === 4 ? "aspect-[4/5]" : "aspect-[4/3]"}`}>
                    <Image src={t.foto} alt={t.fotoAlt} fill loading="lazy" sizes={g.tours.length === 4 ? "(min-width:1024px) 280px, (min-width:768px) 46vw, 76vw" : "(min-width:1024px) 380px, (min-width:768px) 46vw, 76vw"}
                      style={t.fotoPos ? { objectPosition: t.fotoPos } : undefined}
                      className="object-cover transition-transform duration-500 ease-smooth-out group-hover:scale-[1.03] motion-reduce:transition-none" />
                  </span>
                  <h3 className="mt-4 font-cormorant text-[25px] font-normal leading-[1.1] text-verde-profundo decoration-1 underline-offset-4 group-hover:underline">
                    {t.nombre}
                    {/* El nombre completo del catálogo, el mismo H3 de siempre: solo cambia cómo se ve. */}
                    {t.detalle && <><span className="sr-only"> — </span><span className="mt-1.5 block font-dm text-[15px] leading-snug text-negro/85">{t.detalle}</span></>}
                  </h3>
                  <span className="mt-2 block font-dm text-[15px] leading-snug text-negro/75">{t.frase}</span>
                  <span className="mt-2 block font-dm text-sm leading-relaxed text-negro/70">{t.datos}. {t.salida}.</span>
                  <span className="mt-auto block pt-3 font-dm text-[15px] text-negro/70">
                    {en ? "from " : "desde "}<strong className="text-lg font-medium text-negro tabular-nums">{t.precio}</strong> MXN {t.unidad}
                  </span>
                </Link>
                {/* Los lugares del recorrido siguen en el HTML (SEO), plegados para que la tarjeta respire. */}
                <details className="group/d mt-3 border-t border-negro/15 font-dm text-[15px] text-negro/80">
                  <summary className={`flex min-h-[44px] cursor-pointer list-none items-center justify-between rounded-md text-verde-selva [&::-webkit-details-marker]:hidden ${FOCO}`}>
                    {en ? "Places you visit" : "Lugares que visitas"}
                    <Plus className="h-4 w-4 transition-transform group-open/d:rotate-45" aria-hidden="true" />
                  </summary>
                  <ul className="space-y-1.5 pb-3 leading-snug">{t.lugares.map((x) => <li key={x}>{x}</li>)}</ul>
                </details>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
