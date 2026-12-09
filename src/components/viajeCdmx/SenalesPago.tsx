import { Flame, Lock, RotateCcw, ShieldCheck, Star, Timer } from "lucide-react";
import { ANTICIPO_PCT, CORTE_DIAS_ANTES, ULTIMOS_LUGARES, type Locale } from "@/lib/viajeCdmx/config";
import { diaMX, diaMXEn } from "@/lib/viajeCdmx/precio";
import type { SalidaVista } from "@/lib/viajeCdmx/salidas";
import { GOOGLE_RATING, GOOGLE_RESENAS } from "@/lib/resenas";

/**
 * Urgencia y confianza junto al botón de pagar (9 dic 2026).
 *
 * 🔴 Solo datos REALES de la salida elegida: los lugares que quedan, cuánta
 * gente está pagando en este momento (apartados vivos) y hasta cuándo se puede
 * apartar. Nada de contadores que se reinician ni «alguien acaba de reservar»
 * inventado: si un dato vale cero, su renglón no sale.
 */
export function SenalesPago({ salida, locale = "es", compacto = false }: { salida: SalidaVista; locale?: Locale; compacto?: boolean }) {
  const en = locale === "en";
  const pocos = salida.disponibles <= ULTIMOS_LUGARES;
  const diasCorte = Math.ceil((new Date(salida.fechaCorte).getTime() - Date.now()) / 86_400_000);
  const corte = en ? diaMXEn(salida.fechaCorte) : diaMX(salida.fechaCorte);
  const urgencia: { Icon: typeof Flame; texto: string }[] = [
    {
      Icon: Flame,
      texto: en
        ? `${salida.disponibles} of ${salida.capacidad} spots left on this departure${pocos ? ": last ones" : ""}.`
        : `Quedan ${salida.disponibles} de ${salida.capacidad} lugares en esta salida${pocos ? ": son los últimos" : ""}.`,
    },
    ...(salida.enPago > 0 ? [{
      Icon: Timer,
      texto: en
        ? `${salida.enPago} ${salida.enPago === 1 ? "person is" : "people are"} paying for this date right now.`
        : `${salida.enPago} ${salida.enPago === 1 ? "persona está" : "personas están"} pagando esta fecha en este momento.`,
    }] : []),
    ...(diasCorte > 0 ? [{
      Icon: Timer,
      texto: en
        ? `Booking closes on ${corte}${diasCorte <= 21 ? ` (${diasCorte} ${diasCorte === 1 ? "day" : "days"} left)` : ""}: it's a single van, and no seats are added.`
        : `Se aparta hasta el ${corte}${diasCorte <= 21 ? ` (faltan ${diasCorte} ${diasCorte === 1 ? "día" : "días"})` : ""}: es una sola camioneta y no se agregan lugares.`,
    }] : []),
  ];
  const confianza: { Icon: typeof Lock; texto: string }[] = [
    { Icon: Lock, texto: en ? `Today you only pay ${ANTICIPO_PCT}%, encrypted by Stripe. We never see your card.` : `Hoy solo pagas el ${ANTICIPO_PCT} %, cifrado por Stripe. Nosotros no vemos tu tarjeta.` },
    { Icon: RotateCcw, texto: en ? `If the group doesn't fill ${CORTE_DIAS_ANTES} days before, you get 100% back or pick another date.` : `Si el grupo no se junta a ${CORTE_DIAS_ANTES} días de salir, te devolvemos el 100 % o eliges otra fecha.` },
    { Icon: ShieldCheck, texto: en ? "Our own hotel in Xilitla, SECTUR-certified guides and a van with passenger insurance." : "Hotel propio en Xilitla, guías certificados por SECTUR y camioneta con seguro de pasajeros." },
    { Icon: Star, texto: en ? `${GOOGLE_RATING} stars on Google from ${GOOGLE_RESENAS} reviews of our tours.` : `${GOOGLE_RATING} estrellas en Google, con ${GOOGLE_RESENAS} reseñas de nuestros recorridos.` },
  ];
  return (
    <div className="space-y-2.5" data-senales-pago>
      <ul className="rounded-xl border border-terracota/35 bg-terracota/[0.07] px-3.5 py-3 space-y-1.5">
        {urgencia.map(({ Icon, texto }) => (
          <li key={texto} className="flex items-start gap-2 text-[13px] font-dm leading-snug text-verde-profundo">
            <Icon className="w-4 h-4 mt-px shrink-0 text-terracota" aria-hidden="true" />{texto}
          </li>
        ))}
      </ul>
      <ul className={`grid gap-x-4 gap-y-1.5 ${compacto ? "" : "sm:grid-cols-2"}`}>
        {(compacto ? confianza.slice(0, 2) : confianza).map(({ Icon, texto }) => (
          <li key={texto} className="flex items-start gap-2 text-xs font-dm leading-snug text-verde-profundo/75">
            <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-verde-selva" aria-hidden="true" />{texto}
          </li>
        ))}
      </ul>
    </div>
  );
}
