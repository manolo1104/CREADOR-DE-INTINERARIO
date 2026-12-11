import Image from "next/image";
import { ArrowRight, Ticket } from "lucide-react";
import { TrackedLink } from "@/components/TrackedLink";
import { CARGO_SERVICIO_POR_BOLETO, PRECIOS_BOLETO, RUTA_JARDIN, RUTA_JARDIN_EN } from "@/lib/jardin/config";

/**
 * La compra de boletos de Las Pozas en una tarjeta (9 dic 2026, Manolo: «¿agregaste
 * CTAs a los contenidos de Las Pozas para la compra de boletos?»). Va en la página
 * del destino y en los artículos del blog que hablan del jardín: quien los lee ya
 * va a ir y es justo quien compra el boleto. Precios del mismo `config` que cobra.
 */
export function TarjetaBoletosPozas({
  origen,
  className = "",
  locale = "es",
}: {
  /** Para la medición: de qué página vino el clic. */
  origen: string;
  className?: string;
  locale?: "es" | "en";
}) {
  const en = locale === "en";
  const $ = (n: number) => `$${n.toLocaleString("en-US")}`;
  return (
    <aside
      aria-label={en ? "Las Pozas tickets" : "Boletos de Las Pozas"}
      className={`rounded-2xl not-prose relative overflow-hidden border border-dorado/30 bg-negro/60 flex flex-col sm:flex-row ${className}`}
    >
      <div className="relative h-36 sm:h-auto sm:w-44 shrink-0">
        <Image
          src="/imagenes/las-pozas-jardin-surrealista/hero.jpg"
          alt={en ? "Concrete sculptures among the jungle at Las Pozas, Xilitla" : "Esculturas de concreto entre la selva en Las Pozas, Xilitla"}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 100vw, 176px"
        />
      </div>
      <div className="p-5">
        <p className="font-dm text-[10px] uppercase tracking-[3px] text-verde-vivo inline-flex items-center gap-2">
          <Ticket className="w-3.5 h-3.5" aria-hidden="true" /> {en ? "Official distributor · Las Pozas tickets" : "Distribuidor oficial · boletos de Las Pozas"}
        </p>
        <p className="mt-2 font-cormorant text-crema text-2xl leading-tight">
          {en ? "Buy your Las Pozas tickets online" : "Compra tus boletos de Las Pozas en línea"}
        </p>
        <p className="mt-2 font-dm text-[13px] text-crema/70 leading-relaxed">
          {en
            ? `Pick your day and entry time, pay online and pick up your tickets with your voucher. Adults ${$(PRECIOS_BOLETO.adulto)}, ages 6–12 and 65+ ${$(PRECIOS_BOLETO.reducido)}, under 6 free (+${$(CARGO_SERVICIO_POR_BOLETO)} service fee per paid ticket).`
            : `Elige día y horario de entrada, paga en línea y recoge tus boletos con tu comprobante. Adulto ${$(PRECIOS_BOLETO.adulto)}, de 6 a 12 años y mayores de 65 ${$(PRECIOS_BOLETO.reducido)}, menores de 6 gratis (+${$(CARGO_SERVICIO_POR_BOLETO)} de cargo por servicio por boleto pagado).`}
        </p>
        <TrackedLink
          href={en ? RUTA_JARDIN_EN : RUTA_JARDIN}
          event="JARDIN_CTA_CLICK"
          data={{ origen }}
          className="rounded-xl group mt-4 inline-flex items-center gap-2 min-h-[44px] px-5 bg-dorado text-negro hover:bg-crema text-[11px] tracking-[2px] uppercase font-dm transition-colors"
        >
          {en ? "Choose date and time" : "Elegir fecha y horario"}
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </TrackedLink>
      </div>
    </aside>
  );
}

/** Los artículos del blog que hablan del jardín: por su dirección o porque lo nombran en el texto. */
export function boletosPozasEnBlog(slug: string, contenido = ""): boolean {
  if (/las-pozas|edward-james|jardin-surrealista|jardin-escultorico|surrealist-garden|boletos/.test(slug)) return true;
  const texto = contenido.replace(/<[^>]+>/g, " ");
  return (texto.match(/Las Pozas|Edward James|Jard[ií]n (Surrealista|Escult[oó]rico)/gi) ?? []).length >= 2;
}

/**
 * La misma venta en UNA línea (11 dic 2026, Manolo: «agrega más CTAs en el
 * contenido de Las Pozas»). Va arriba y al final de los artículos y en la
 * portada de la ficha: la tarjeta grande se queda a mitad del texto, y la mitad
 * de los lectores en celular no llega ahí. Mismo evento de medición, otro
 * `origen` (…-arriba / …-final) para ver cuál vende.
 */
export function FranjaBoletosPozas({
  origen,
  className = "",
  locale = "es",
}: {
  origen: string;
  className?: string;
  locale?: "es" | "en";
}) {
  const en = locale === "en";
  const $ = (n: number) => `$${n.toLocaleString("en-US")}`;
  return (
    <aside
      aria-label={en ? "Las Pozas tickets" : "Boletos de Las Pozas"}
      className={`not-prose rounded-2xl border border-dorado/30 bg-negro/80 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 ${className}`}
    >
      <p className="flex-1 min-w-0 flex items-start gap-2.5 font-dm text-[14px] leading-snug text-crema">
        <Ticket className="w-4 h-4 mt-0.5 shrink-0 text-dorado" aria-hidden="true" />
        <span>
          <strong className="font-medium">{en ? "Going to Las Pozas?" : "¿Vas a Las Pozas?"}</strong>{" "}
          <span className="text-crema/75">
            {en
              ? `Buy your tickets online, pick your entry time. Adults ${$(PRECIOS_BOLETO.adulto)}, under 6 free.`
              : `Compra tus boletos en línea y elige tu horario. Adulto ${$(PRECIOS_BOLETO.adulto)}, menores de 6 gratis.`}
          </span>
        </span>
      </p>
      <TrackedLink
        href={en ? RUTA_JARDIN_EN : RUTA_JARDIN}
        event="JARDIN_CTA_CLICK"
        data={{ origen }}
        className="rounded-xl group shrink-0 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 bg-dorado text-negro hover:bg-crema text-[11px] tracking-[2px] uppercase font-dm transition-colors"
      >
        {en ? "Buy tickets" : "Comprar boletos"}
        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </TrackedLink>
    </aside>
  );
}
