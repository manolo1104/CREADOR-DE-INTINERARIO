"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

/** La ficha de Huasteca Potosina Tours (mismo CID que `GOOGLE_MAPS_TOURS_URL`). */
const EMBED = "https://www.google.com/maps?cid=4423374976196099224&z=15&output=embed";

/**
 * El mini mapa del pie (23 dic 2026). El pie sale en TODAS las páginas y un
 * iframe de Google pesa más que ellas: se monta solo cuando está por verse.
 */
export function MiniMapaPie({ en }: { en: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    const n = caja.current;
    if (!n) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setCerca(true); o.disconnect(); } }, { rootMargin: "150px" });
    o.observe(n);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={caja} className="relative aspect-[4/3] w-full max-w-[320px] overflow-hidden rounded-xl border border-crema/20 bg-negro/40">
      <MapPin className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-dorado" aria-hidden="true" />
      {cerca && (
        <iframe
          title={en ? "Map: Huasteca Potosina Tours, Xilitla" : "Mapa: Huasteca Potosina Tours, Xilitla"}
          src={`${EMBED}&hl=${en ? "en" : "es"}`}
          className="absolute inset-0 h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
    </div>
  );
}
