import { CalendarClock, MapPin, Bus, Wallet, Backpack, MessageCircle } from "lucide-react";
import {
  CORTE_DIAS_ANTES, HORA_CITA, HORA_LLEGADA, HORA_REGRESO, HORA_SALIDA, HORA_SALIDA_REGRESO, PUNTO_SALIDA, QUE_LLEVAR, type Locale,
} from "@/lib/viajeCdmx/config";
import { QUE_LLEVAR_EN } from "@/lib/viajeCdmx/en";
import { fechaLarga, fechaLargaEn } from "@/lib/viajeCdmx/precio";

/**
 * La logística del viaje, en la pantalla de «tu lugar está apartado» (9 dic
 * 2026). Antes la confirmación solo daba folio y montos: el dónde y el cuándo
 * había que buscarlos en el correo. Aquí va lo que el viajero necesita apuntar,
 * con las fechas de SU salida (en Semana Santa la cita es en miércoles).
 *
 * Sin estado ni efectos: la usan la reserva (cliente) y la página a la que
 * vuelve Stripe (servidor).
 */
export function LogisticaViaje({
  fechaSalida, fechaRegreso, saldoVence, saldo, locale = "es",
}: { fechaSalida: string; fechaRegreso: string; saldoVence?: string | null; saldo?: number; locale?: Locale }) {
  const en = locale === "en";
  const f = en ? fechaLargaEn : fechaLarga;
  const llegada = (() => {
    const [y, m, d] = fechaSalida.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  })();
  const pasos: { Icon: typeof MapPin; titulo: string; texto: React.ReactNode }[] = [
    {
      Icon: MapPin,
      titulo: en ? `Meet: ${f(fechaSalida)}, ${HORA_CITA}` : `Cita: ${f(fechaSalida)}, ${HORA_CITA}`,
      texto: (
        <>
          {en ? "Angel of Independence" : PUNTO_SALIDA.nombre} · {PUNTO_SALIDA.direccion}.{" "}
          {en ? `The van leaves on time at ${HORA_SALIDA}. Metro Insurgentes or Sevilla; it closes at midnight.` : `La camioneta sale puntual a las ${HORA_SALIDA}. Metro ${PUNTO_SALIDA.metro}; cierra a la medianoche.`}{" "}
          <a href={PUNTO_SALIDA.mapa} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-verde-selva">{en ? "Open map" : "Abrir mapa"}</a>
        </>
      ),
    },
    {
      Icon: Bus,
      titulo: en ? `Arrive in Xilitla: ${f(llegada)}, ${HORA_LLEGADA}` : `Llegas a Xilitla: ${f(llegada)}, ${HORA_LLEGADA}`,
      texto: en ? "You sleep on the road and arrive for breakfast at the hotel. We store your bag until check-in." : "Duermes en el camino y llegas a desayunar al hotel. Guardamos tu maleta hasta el check-in.",
    },
    {
      Icon: CalendarClock,
      titulo: en ? `Back in Mexico City: ${f(fechaRegreso)}, around ${HORA_REGRESO}` : `Regreso a la CDMX: ${f(fechaRegreso)}, alrededor de las ${HORA_REGRESO}`,
      texto: en ? `We leave Xilitla at ${HORA_SALIDA_REGRESO} and drop you at the Angel. Holiday traffic can add an hour.` : `Salimos de Xilitla a las ${HORA_SALIDA_REGRESO} y te dejamos en el Ángel. Con tráfico de puente puede ser una hora más.`,
    },
    ...(saldo && saldo > 0 && saldoVence ? [{
      Icon: Wallet,
      titulo: en ? `Balance due by ${f(saldoVence)}` : `El resto se paga antes del ${f(saldoVence)}`,
      texto: en ? "We email you the payment link a few days before. That same day we confirm the departure goes ahead." : `Te mandamos la liga de pago por correo unos días antes. Ese día, ${CORTE_DIAS_ANTES} días antes de salir, confirmamos que la salida corre.`,
    }] : []),
    {
      Icon: MessageCircle,
      titulo: en ? "48 hours before: WhatsApp" : "48 horas antes: WhatsApp",
      texto: en ? "We message you with the driver's contact and the last details." : "Te escribimos con el contacto del conductor y los últimos detalles.",
    },
  ];
  return (
    <div className="space-y-4">
      <p className="text-[10px] tracking-[3px] uppercase font-dm text-verde-selva">{en ? "Save this" : "Apunta esto"}</p>
      <ol className="space-y-3">
        {pasos.map(({ Icon, titulo, texto }) => (
          <li key={titulo} className="flex gap-3">
            <Icon className="w-4 h-4 mt-0.5 flex-shrink-0 text-verde-selva" aria-hidden="true" />
            <div>
              <p className="font-dm text-sm font-medium text-verde-profundo">{titulo}</p>
              <p className="font-dm text-[13px] leading-relaxed text-verde-profundo/70">{texto}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="rounded-xl border border-verde-profundo/15 px-4 py-3">
        <p className="flex items-center gap-2 font-dm text-sm font-medium text-verde-profundo"><Backpack className="w-4 h-4 text-verde-selva" aria-hidden="true" />{en ? "What to bring" : "Qué llevar"}</p>
        <ul className="mt-2 grid gap-1 font-dm text-[13px] text-verde-profundo/70 sm:grid-cols-2">
          {(en ? QUE_LLEVAR_EN : QUE_LLEVAR).map((x) => <li key={x}>· {x}</li>)}
        </ul>
      </div>
    </div>
  );
}
