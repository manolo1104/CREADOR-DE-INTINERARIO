import { ArrowUpRight } from "lucide-react";
import { TrackedLink } from "@/components/TrackedLink";
import { ligasXoDeDestino } from "@/lib/ligasXilitla4x4";

/**
 * En las fichas de destino (Xilitla, La Trinidad, Olla de la Luz, Las Pozas):
 * ligas a Xilitla 4x4, la empresa hermana. No pinta nada mientras esté
 * apagada (`NEXT_PUBLIC_XO_PUBLICADO`), para no enlazar a un dominio que aún
 * no responde.
 */
export function TarjetaXilitla4x4({ slug, locale = "es" }: { slug: string; locale?: "es" | "en" }) {
  const en = locale === "en";
  const ligas = ligasXoDeDestino(slug, en);
  if (!ligas.length) return null;
  return (
    <div className="max-w-4xl mx-auto px-6 pb-12">
      <aside aria-label="Xilitla 4x4" className="rounded-2xl border border-verde-vivo/30 bg-negro/60 p-5">
        <p className="font-dm text-[13px] text-verde-vivo">{en ? "Adventure here, with our sister company" : "La aventura aquí, con nuestra empresa hermana"}</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {ligas.map((l) => (
            <li key={l.href}>
              <TrackedLink
                href={l.href}
                event="XO_CTA_CLICK"
                data={{ origen: `destino-${slug}${en ? "-en" : ""}` }}
                className="group block rounded-xl border border-crema/10 p-4 hover:border-verde-vivo/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-verde-vivo transition-colors"
              >
                <span className="font-cormorant text-crema text-xl leading-tight inline-flex items-center gap-1.5">
                  {l.titulo}
                  <ArrowUpRight className="w-4 h-4 text-verde-vivo" aria-hidden="true" />
                </span>
                <span className="mt-1 block font-dm text-[13px] text-crema/70 leading-relaxed">{l.texto}</span>
              </TrackedLink>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
