"use client";

/**
 * La ventana de pago de los boletos del jardín (11 dic 2026, Manolo: «el pago
 * ahí mismo en mi página», con Apple Pay). Es el Checkout de Stripe INCRUSTADO:
 * la tarjeta la escribe el cliente dentro del formulario de Stripe, nunca pasa
 * por nuestro servidor. Se carga solo al presionar «Pagar» (`next/dynamic`).
 *
 * Al terminar, Stripe lleva al cliente a /gracias (la `return_url` de la sesión).
 */
import { useEffect, useRef } from "react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { X } from "lucide-react";
import { stripePromise } from "@/lib/stripeCliente";

export default function PagoBoletosModal({ clientSecret, total, en, onCerrar }: {
  clientSecret: string; total: string; en: boolean; onCerrar: () => void;
}) {
  const cerrar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrar.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", tecla); };
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-negro/80 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="pago-titulo">
      <div className="flex max-h-[94dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-black/10 px-5 py-3.5">
          <p id="pago-titulo" className="font-dm text-[15px] font-medium text-negro">
            {en ? "Pay your tickets" : "Paga tus boletos"} · <span className="tabular-nums">{total} MXN</span>
          </p>
          <button
            ref={cerrar}
            type="button"
            onClick={onCerrar}
            className="flex h-10 w-10 items-center justify-center rounded-full text-negro/70 transition-colors hover:bg-black/5 hover:text-negro"
            aria-label={en ? "Close payment" : "Cerrar el pago"}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-1 py-2 sm:px-3">
          <EmbeddedCheckoutProvider stripe={stripePromise} options={{ clientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    </div>
  );
}
