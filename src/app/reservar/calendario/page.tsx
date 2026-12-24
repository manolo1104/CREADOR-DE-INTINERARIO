import { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { asLocale, buildAlternates, localePath, localeUrl } from "@/lib/i18n/config";
import { minBookingDate } from "@/lib/tourBooking";
import { addDaysYMD } from "@/lib/dates";
import { DIAS_HORIZONTE, salidasCacheadas, type SalidaAbiertaVista } from "@/lib/salidasAbiertas";
import { CalendarioSalidas } from "@/components/reservar/CalendarioSalidas";

/**
 * Calendario de salidas abiertas (22 dic 2026, Manolo): «un calendario nuevo;
 * desde el motor de reservas se accede con un botón. Las salidas que deben
 * aparecer por día son de las reservas que hay… al seleccionar el tour, el
 * proceso de reserva será el mismo que el motor normal».
 *
 * Mismo horizonte que el calendario de la ficha (`TourCalendar`): de mañana a
 * seis meses. Se recalcula cada 5 minutos: un lugar recién vendido no tarda en
 * salir, y el cobro vuelve a contar el cupo de todos modos.
 */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const locale = asLocale(headers().get("x-locale"));
  const en = locale === "en";
  const title = en ? "Departures you can join | Huasteca Potosina Tours" : "Salidas con grupo para unirte | Huasteca Potosina Tours";
  const description = en
    ? "Tours that already have people booked, day by day. Join a group that is already going."
    : "Los tours que ya tienen gente reservada, día por día. Únete a un grupo que ya sale.";
  return {
    title,
    description,
    alternates: buildAlternates("/reservar/calendario", locale),
    openGraph: { title, description, url: localeUrl("/reservar/calendario", locale), locale: en ? "en_US" : "es_MX" },
  };
}

export default async function CalendarioSalidasPage({ searchParams }: { searchParams: { dia?: string } }) {
  const locale = asLocale(headers().get("x-locale"));
  const en = locale === "en";
  const desde = minBookingDate();
  const hasta = addDaysYMD(desde, DIAS_HORIZONTE);

  // Si la base falla, la página no se cae: dice que no pudo y manda al catálogo.
  let salidas: SalidaAbiertaVista[] | null = null;
  try {
    salidas = await salidasCacheadas(desde, hasta, locale);
  } catch (e) {
    console.error("[calendario-salidas]", e);
  }
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(searchParams?.dia ?? "") ? searchParams.dia! : null;

  return (
    <main className="min-h-screen bg-negro">
      <section className="bg-verde-profundo px-6 pt-28 pb-8">
        <div className="mx-auto max-w-6xl">
          <Link
            href={localePath("/reservar", locale)}
            className="inline-flex min-h-[44px] items-center gap-2 font-dm text-sm text-crema/70 transition-colors hover:text-crema"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {en ? "All tours" : "Todos los tours"}
          </Link>
          <h1 className="mt-2 max-w-[20ch] font-cormorant text-[40px] font-light leading-[1.05] text-crema [text-wrap:balance] sm:text-[52px]">
            {en ? "Departures that already have a group" : "Salidas que ya tienen grupo"}
          </h1>
          <p className="mt-3 max-w-[60ch] font-dm text-base text-crema/75 [text-wrap:pretty]">
            {en ? "Pick a day and join people who are already going." : "Elige un día y únete a quienes ya van."}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-10">
        {salidas === null ? (
          <div className="rounded-2xl border border-white/15 p-6">
            <p className="font-dm text-base text-crema">
              {en ? "We couldn't load the departures right now." : "No pudimos cargar las salidas en este momento."}
            </p>
            <Link href={localePath("/reservar", locale)} className="mt-3 inline-flex min-h-[44px] items-center font-dm text-sm text-lima underline underline-offset-4">
              {en ? "Book from the full catalog" : "Reserva desde el catálogo completo"}
            </Link>
          </div>
        ) : salidas.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/20 p-6">
            <p className="font-dm text-base text-crema">
              {en ? "No departure has people booked yet." : "Todavía ninguna salida tiene gente reservada."}
            </p>
            <p className="mt-1 font-dm text-sm text-crema/65">
              {en ? "Every tour still runs: book any day and open the group." : "Todos los tours salen igual: reserva cualquier día y abre el grupo."}
            </p>
            <Link href={localePath("/reservar", locale)} className="mt-3 inline-flex min-h-[44px] items-center font-dm text-sm text-lima underline underline-offset-4">
              {en ? "See all tours" : "Ver todos los tours"}
            </Link>
          </div>
        ) : (
          <CalendarioSalidas
            salidas={salidas}
            desde={desde}
            hasta={hasta}
            diaInicial={dia}
            en={en}
            prefijo={en ? "/en" : ""}
          />
        )}
      </section>
    </main>
  );
}
