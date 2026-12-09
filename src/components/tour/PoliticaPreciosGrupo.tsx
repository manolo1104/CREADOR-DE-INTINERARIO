import { Users } from "lucide-react";
import type { Tour } from "@/lib/tours";
import { textosPolitica } from "@/lib/precios/cotizar";
import { tramosDeEscala, MAX_PERSONAS_EN_LINEA } from "@/lib/precios/reglas";

/**
 * La política de precios por persona en la ficha (7 dic 2026): el «desde», la
 * tablita por tamaño de grupo y el recuadro de 1 y 2 personas.
 *
 * Todo sale de `precios/reglas.ts` y del precio del catálogo: si Manolo mueve
 * la escala o el cargo, esto lo sigue sin tocar la ficha. Componente de
 * servidor: es texto.
 */
export function PoliticaPreciosGrupo({ tour, locale }: { tour: Pick<Tour, "precio" | "groupMax" | "cargoSalidaPrivada" | "escalaPersona">; locale: "es" | "en" }) {
  if (!tour.escalaPersona?.length || !tour.cargoSalidaPrivada) return null;
  const en = locale === "en";
  const $ = (n: number) => `$${n.toLocaleString(en ? "en-US" : "es-MX")}`;
  const tramos = tramosDeEscala(Math.min(tour.groupMax, MAX_PERSONAS_EN_LINEA));
  const desde = tour.precio - Math.max(...tramos.map((t) => t.menos));
  const tp = textosPolitica(locale, tour.cargoSalidaPrivada);
  const rango = (t: { desde: number; hasta: number }) => (t.desde === t.hasta ? `${t.desde}` : `${t.desde}–${t.hasta}`);

  return (
    <section aria-label={en ? "Price per person by group size" : "Precio por persona según el grupo"} className="rounded-xl border border-white/10 bg-negro/40 px-3.5 py-3.5">
      <p className="flex items-center gap-1.5 text-[10px] tracking-[1px] uppercase font-dm text-dorado">
        <Users className="h-3 w-3" aria-hidden="true" />
        {en ? "The bigger the group, the less each pays" : "Entre más van, menos paga cada quien"}
      </p>
      <p className="mt-1.5 font-dm text-[12px] text-crema/70">
        {en ? "From " : "Desde "}
        <span className="font-cormorant text-[22px] leading-none text-crema">{$(desde)}</span>
        {en ? " MXN per person" : " por persona"}
      </p>
      <table className="mt-2.5 w-full border-collapse font-dm text-[12px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-[1px] text-crema/45">
            <th scope="col" className="pb-1 font-normal">{en ? "Group" : "Grupo"}</th>
            <th scope="col" className="pb-1 text-right font-normal">{en ? "Per person" : "Por persona"}</th>
          </tr>
        </thead>
        <tbody>
          {tramos.map((t) => (
            <tr key={t.desde} className="border-t border-white/8">
              <td className="py-1.5 text-crema/75">
                {rango(t)} {en ? (t.hasta === 1 ? "person" : "people") : (t.hasta === 1 ? "persona" : "personas")}
              </td>
              <td className="py-1.5 text-right tabular-nums text-crema">
                {$(tour.precio - t.menos)}
                {t.menos > 0 && <span className="ml-1.5 text-[10.5px] text-verde-vivo/85">−{$(t.menos)}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 space-y-2 rounded-lg border border-dorado/30 bg-dorado/[0.06] px-3 py-2.5 font-dm text-[11.5px] leading-snug text-crema/80">
        <p>{tp.dos}</p>
        <p>{tp.uno}</p>
      </div>
      <p className="mt-2 font-dm text-[10.5px] leading-snug text-crema/45">{tp.especial}</p>
    </section>
  );
}
