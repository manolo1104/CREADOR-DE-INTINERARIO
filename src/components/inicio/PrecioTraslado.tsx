"use client";

import { trackTourEvent } from "@/lib/tourTracker";

/**
 * Una tarifa de traslado que abre WhatsApp con la ciudad y el tamaño del grupo
 * ya escritos. El clic a WhatsApp lo cuenta `WhatsAppClickTracker` como todos;
 * TRASLADO_CIUDAD_CLICK dice además de qué ciudad (brief del 23 dic 2026).
 */
export function PrecioTraslado({ href, ciudad, tramo, etiqueta, precio, aria }: {
  href: string; ciudad: string; tramo: string; etiqueta: string; precio: string; aria: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={aria}
      onClick={() => trackTourEvent("TRASLADO_CIUDAD_CLICK", { ciudad, tramo })}
      className="group block min-w-0 rounded-xl border border-negro/15 bg-white px-3 py-3 transition-colors hover:border-verde-selva focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-selva active:bg-verde-selva/10 sm:px-5 sm:py-4">
      <span className="block font-dm text-[13px] leading-tight text-negro/70 sm:text-sm">{etiqueta}</span>
      <span className="mt-1 block font-dm text-[19px] font-medium leading-none text-verde-profundo tabular-nums group-hover:text-verde-selva sm:text-[24px]">{precio}</span>
    </a>
  );
}
