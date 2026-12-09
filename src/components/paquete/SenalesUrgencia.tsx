"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Flame, Lock } from "lucide-react";
import type { EstadoDia } from "@/lib/cupoTour";
import { senalesDePaquete, AVISO_TEMPORADA_DIAS, type Senal } from "@/lib/urgenciaPaquete";
import { trackTourEvent } from "@/lib/tourTracker";
import type { Locale } from "@/lib/i18n/config";

/**
 * Señales de urgencia y escasez de la ficha de un paquete (8 dic 2026).
 * Todo sale de `urgenciaPaquete.ts`: datos reales o no se pinta. La ficha es
 * estática, así que «hoy» y la disponibilidad se resuelven en el navegador.
 */

const ICONO = { temporada: Flame, fechas: CalendarClock, apartado: Lock } as const;

/** Una sola consulta por paquete aunque el bloque salga dos veces en la página. */
const CONSULTAS = new Map<string, Promise<Record<string, EstadoDia>>>();

function hoyMexico(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
}
function masDias(iso: string, d: number): string {
  const [y, m, dd] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + d)).toISOString().slice(0, 10);
}

function disponibilidad(slug: string, hoy: string): Promise<Record<string, EstadoDia>> {
  const clave = `${slug}|${hoy}`;
  let p = CONSULTAS.get(clave);
  if (!p) {
    // Para una pareja, que es el grupo con el que se anuncia el precio.
    const qs = new URLSearchParams({ slug, personas: "2", desde: hoy, hasta: masDias(hoy, AVISO_TEMPORADA_DIAS + 30) });
    p = fetch(`/api/tours/disponibilidad?${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.dias && typeof d.dias === "object" ? d.dias as Record<string, EstadoDia> : {}))
      .catch(() => ({}));
    CONSULTAS.set(clave, p);
  }
  return p;
}

export function SenalesUrgencia({ slug, locale, className = "" }: { slug: string; locale: Locale; className?: string }) {
  const [senales, setSenales] = useState<Senal[] | null>(null);

  useEffect(() => {
    let vivo = true;
    const hoy = hoyMexico();
    const idioma = locale === "en" ? "en" : "es";
    disponibilidad(slug, hoy).then((dias) => {
      if (!vivo) return;
      const s = senalesDePaquete(dias, hoy, idioma);
      setSenales(s);
      trackTourEvent("URGENCY_SIGNALS_SHOWN", { slug, senales: s.map((x) => x.id).join(",") });
    });
    return () => { vivo = false; };
  }, [slug, locale]);

  // Mientras carga se guarda el hueco: sin él, el cotizador brinca al llegar.
  if (!senales) return <div aria-hidden="true" className={`min-h-[132px] ${className}`} />;

  return (
    <ul
      aria-label={locale === "en" ? "Availability right now" : "Disponibilidad en este momento"}
      className={`space-y-2.5 rounded-2xl border border-terracota/45 bg-terracota/[0.09] p-4 ${className}`}
    >
      {senales.map((s) => {
        const Icono = ICONO[s.id];
        const caliente = s.id !== "apartado";
        return (
          <li key={s.id} className="flex items-start gap-2.5 font-dm text-[13px] leading-snug text-crema/80">
            <Icono className={`mt-0.5 h-4 w-4 flex-shrink-0 ${caliente ? "text-dorado" : "text-crema/50"}`} aria-hidden="true" />
            <span><strong className="font-medium text-crema">{s.fuerte}</strong> {s.texto}</span>
          </li>
        );
      })}
    </ul>
  );
}
