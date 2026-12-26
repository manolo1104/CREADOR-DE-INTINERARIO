"use client";

import { CloudRain, MapPin, Wallet, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

/**
 * Las tres respuestas que la gente abría antes de irse del paso ①, a la vista
 * y sin tocar nada (Clarity + base, 11 nov–6 dic 2026: de 42 carritos con
 * lugar apartado, 17 pasaron de aquí; la pregunta más abierta fue «¿De dónde
 * salimos y a qué hora?», seguida de «¿Cuánto pago hoy y cuándo el resto?»).
 *
 * No inventa nada: la salida viene de `resumenSalidas` (catálogo), los montos
 * del mismo cálculo que cobra, y la cancelación de `cancelacionJuntoAlBoton`
 * (que calla si el recorrido tiene política propia).
 */
const TEXTOS: Record<Locale, {
  titulo: string;
  hoy: (hoy: string, pct: number) => string;
  resto: (resto: string) => string;
  todo: (hoy: string) => string;
}> = {
  es: {
    titulo: "Lo que necesitas saber",
    hoy: (hoy, pct) => `Hoy pagas ${hoy} (${pct} %).`,
    resto: (resto) => `El resto (${resto}) el día del tour.`,
    todo: (hoy) => `Hoy pagas ${hoy} y llegas sin pendientes.`,
  },
  en: {
    titulo: "What you need to know",
    hoy: (hoy, pct) => `You pay ${hoy} today (${pct}%).`,
    resto: (resto) => `The rest (${resto}) on the day of the tour.`,
    todo: (hoy) => `You pay ${hoy} today and arrive with nothing pending.`,
  },
};

export function DatosClave({ locale, salidas, hoy, resto, pct, cancelacion, lluvia }: {
  locale: Locale;
  /** Una frase por recorrido (o una sola si todos salen igual). */
  salidas: string[];
  hoy: string;
  resto: string;
  pct: number;
  cancelacion: string | null;
  /** La respuesta de «¿Y si llueve?» (26 dic 2026: de las más abiertas en el paso ①). */
  lluvia?: string | null;
}) {
  const tx = TEXTOS[locale];
  const fila = "flex items-start gap-2.5 font-dm text-[12.5px] leading-snug text-negro/75";
  const icono = "mt-px h-4 w-4 flex-shrink-0 text-verde-selva";
  return (
    <section aria-label={tx.titulo} className="mt-4 space-y-2 rounded-xl border border-verde-selva/20 bg-verde-selva/[0.04] px-4 py-3.5">
      {salidas.length > 0 && (
        <div className={fila}>
          <MapPin className={icono} aria-hidden="true" />
          <p>{salidas.join(" ")}</p>
        </div>
      )}
      <div className={fila}>
        <Wallet className={icono} aria-hidden="true" />
        <p>
          {pct >= 100 ? tx.todo(hoy) : (<><strong className="font-medium text-negro">{tx.hoy(hoy, pct)}</strong> {tx.resto(resto)}</>)}
        </p>
      </div>
      {cancelacion && (
        <div className={fila}>
          <ShieldCheck className={icono} aria-hidden="true" />
          {/* La frase nace como respuesta a «¿Puedo cancelar?» («Gratis hasta…»):
              suelta necesita su verbo. */}
          <p>{cancelacion.replace(/^Gratis/, "Cancelas gratis").replace(/^Free/, "Free cancellation")}</p>
        </div>
      )}
      {lluvia && (
        <div className={fila}>
          <CloudRain className={icono} aria-hidden="true" />
          <p>{lluvia}</p>
        </div>
      )}
    </section>
  );
}
