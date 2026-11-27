/**
 * Las políticas que el cliente acepta antes de pagar.
 *
 * 🟡 BORRADOR (27 nov 2026): Manolo pidió copiarlas «tal cual de Las Pozas»,
 * pero su sitio público no trae un texto de cancelaciones (solo el punto 15
 * del Reglamento: «sin reembolso alguno»). Esto resume lo que él dictó; cuando
 * mande el texto literal del jardín, se pega aquí y se sube
 * `VERSION_POLITICAS` en `config.ts` (cada orden guarda la versión aceptada).
 */
import { GUIA_EN_TAQUILLA, GUIA_EN_TAQUILLA_OTRO_IDIOMA } from "./config";
import { POZAS_ACCESO } from "@/lib/lasPozasAcceso";

export const POLITICAS_ES: string[] = [
  "No hay cancelaciones, reembolsos ni cambios de fecha u horario.",
  "Recoges tus boletos impresos en la taquilla de pre-reservas del jardín presentando el comprobante (voucher) que te enviamos por correo y una identificación.",
  `Llega al menos ${POZAS_ACCESO.llegarAntesMin} minutos antes de tu horario: si llegas tarde, pierdes el turno.`,
  `La guía es obligatoria y se paga en la taquilla de Las Pozas: $${GUIA_EN_TAQUILLA} por persona en español ($${GUIA_EN_TAQUILLA_OTRO_IDIOMA} en otro idioma).`,
  "El reglamento del jardín aplica durante la visita; quien no lo respete sale sin reembolso.",
  "No emitimos facturas.",
  "Única excepción: si Las Pozas se queda sin cupo entre tu pago y nuestra compra, te devolvemos el 100 % a tu tarjeta.",
];

export const POLITICAS_EN: string[] = [
  "No cancellations, refunds, or date or time changes.",
  "Pick up your printed tickets at the garden's pre-booking ticket office by showing the voucher we email you and a photo ID.",
  `Arrive at least ${POZAS_ACCESO.llegarAntesMin} minutes before your time slot: late arrivals lose their slot.`,
  `A guide is mandatory and is paid at the Las Pozas ticket office: MXN $${GUIA_EN_TAQUILLA} per person in Spanish ($${GUIA_EN_TAQUILLA_OTRO_IDIOMA} in another language).`,
  "The garden's rules apply during your visit; anyone who breaks them is asked to leave without a refund.",
  "We do not issue invoices (no facturas).",
  "Only exception: if Las Pozas sells out between your payment and our purchase, we refund 100% to your card.",
];

export const politicas = (locale: string) => (locale === "en" ? POLITICAS_EN : POLITICAS_ES);
