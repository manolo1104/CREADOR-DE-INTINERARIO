"use client";

/**
 * La compra de boletos del Jardín Edward James (rediseño 27 nov 2026, con
 * /taste-skill): a la izquierda las cuatro preguntas (día, hora, cuántos, a
 * nombre de quién) y los extras; a la derecha «Tu compra», que se queda a la
 * vista en escritorio y lleva el total, las políticas y el pago.
 *
 * Manolo: al cliente solo se le dice lo que le importa (cómo recibe sus
 * boletos), nada de cómo los conseguimos.
 *
 * El navegador solo habla con NUESTRO servidor (`/api/jardin/*`). Los precios
 * se muestran con las mismas reglas que cobra el servidor (`calcularTotal`),
 * pero el monto final lo decide él.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, CalendarDays, Clock, Languages, Lock, Minus, Plus, Ticket, UserRound } from "lucide-react";
import { TourCalendar } from "@/components/booking/TourCalendar";
import { calcularTotal, guiaEnTaquilla, horarioSirve, type Cantidades } from "@/lib/jardin/reglas";
import { CARGO_SERVICIO_POR_BOLETO, GUIA_EN_TAQUILLA, GUIA_EN_TAQUILLA_OTRO_IDIOMA, MAX_BOLETOS, PRECIOS_BOLETO } from "@/lib/jardin/config";
import { politicas } from "@/lib/jardin/politicas";

// Stripe.js pesa: se baja solo cuando alguien presiona «Pagar».
const PagoBoletosModal = dynamic(() => import("./PagoBoletosModal"), { ssr: false });

export interface ExtraJardin { slug: string; nombre: string; tagline: string; precio: string; href: string; imagen: string }

interface Horario { hora: string; quedan: number; guiaIngles: boolean }

const MAX_DIAS_CAL = 120;
const sumarDias = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const hoyMX = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const horaBonita = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const fechaBonita = (ymd: string, en: boolean) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString(en ? "en-US" : "es-MX", { weekday: "long", day: "numeric", month: "long" });

// Una sola regla de formas: secciones rounded-2xl, campos rounded-xl, botones redondos.
const BLOQUE = "rounded-2xl border border-crema/10 bg-white/[0.03] p-5 sm:p-7";
const H2 = "flex items-center gap-2.5 font-cormorant text-[26px] font-light leading-tight text-crema sm:text-[30px]";
const ICONO_H2 = "h-5 w-5 shrink-0 text-dorado";
const CAMPO =
  "mt-2 w-full rounded-xl border border-crema/20 bg-negro/50 px-4 py-3 font-dm text-[16px] text-crema placeholder:text-crema/40 transition-colors focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/30";
const CONTADOR =
  "flex h-11 w-11 items-center justify-center rounded-full border border-crema/25 text-crema transition-[background-color,border-color,transform] duration-150 hover:border-dorado hover:bg-dorado/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-25";

export default function CompraBoletosJardin({ locale, extras }: { locale: "es" | "en"; extras: ExtraJardin[] }) {
  const en = locale === "en";
  const $ = (n: number) => `$${n.toLocaleString(en ? "en-US" : "es-MX")}`;

  const [fechas, setFechas] = useState<string[] | null>(null);
  const [errorFechas, setErrorFechas] = useState<string | null>(null);
  const [fecha, setFecha] = useState("");
  const [horarios, setHorarios] = useState<Horario[] | null>(null);
  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  // El cupo viene del calendario manual: el horario lo confirma el equipo al comprarlo en el sistema oficial.
  const [porConfirmar, setPorConfirmar] = useState(false);
  const [hora, setHora] = useState("");
  // En la página en inglés se ofrece de entrada la guía en inglés.
  const [guiaIngles, setGuiaIngles] = useState(en);
  const [c, setC] = useState<Cantidades>({ adultos: 2, reducidos: 0, menores: 0 });
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // La sesión de pago abierta y para qué pedido es: si cierra la ventana y vuelve
  // a «Pagar» sin cambiar nada, se reabre la MISMA (no se aparta el cupo dos veces).
  const [pago, setPago] = useState<{ clientSecret: string; clave: string } | null>(null);
  const [pagoAbierto, setPagoAbierto] = useState(false);
  const cerrarPago = useCallback(() => setPagoAbierto(false), []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cancelado")) {
      setError(en ? "The payment was not completed. Nothing was charged; you can try again." : "El pago no se completó. No se cobró nada; puedes intentarlo de nuevo.");
    }
    fetch("/api/jardin/disponibilidad")
      .then((r) => r.json())
      .then((j) => (Array.isArray(j.fechas) ? setFechas(j.fechas) : setErrorFechas(j.error ?? "Error")))
      .catch(() => setErrorFechas(en ? "We couldn't load the calendar. Please reload the page." : "No pudimos cargar el calendario. Recarga la página."));
  }, [en]);

  const bloqueadas = useMemo(() => {
    if (!fechas) return [];
    const abiertas = new Set(fechas);
    const hoy = hoyMX();
    const fuera: string[] = [];
    for (let i = 0; i <= MAX_DIAS_CAL; i++) {
      const f = sumarDias(hoy, i);
      if (!abiertas.has(f)) fuera.push(f);
    }
    return fuera;
  }, [fechas]);

  function cargarHorarios(f: string) {
    setHorarios(null);
    setHora("");
    setCargandoHorarios(true);
    fetch(`/api/jardin/disponibilidad?fecha=${f}`)
      .then((r) => r.json())
      .then((j) => { setHorarios(Array.isArray(j.horarios) ? j.horarios : []); setPorConfirmar(j.confirmacion === true); })
      .catch(() => setHorarios([]))
      .finally(() => setCargandoHorarios(false));
  }

  function elegirFecha(f: string) {
    setFecha(f);
    setError(null);
    cargarHorarios(f);
  }

  const elegido = horarios?.find((h) => h.hora === hora && horarioSirve(h, guiaIngles));
  const precioGuia = guiaIngles ? GUIA_EN_TAQUILLA_OTRO_IDIOMA : GUIA_EN_TAQUILLA;
  const conIngles = horarios?.filter((h) => h.guiaIngles && h.quedan > 0).length ?? 0;

  function elegirIdioma(ingles: boolean) {
    setGuiaIngles(ingles);
    const h = horarios?.find((x) => x.hora === hora);
    if (h && !horarioSirve(h, ingles)) setHora("");
  }
  const total = c.adultos + c.reducidos + c.menores;
  const tope = Math.min(MAX_BOLETOS, elegido?.quedan ?? MAX_BOLETOS);
  const d = calcularTotal(c);

  const cambiar = (k: keyof Cantidades, delta: number) =>
    setC((x) => {
      const nuevo = { ...x, [k]: Math.max(0, x[k] + delta) };
      return nuevo.adultos + nuevo.reducidos + nuevo.menores > tope ? x : nuevo;
    });

  // Si el horario nuevo tiene menos lugares, se recorta lo que sobra (primero bebés, luego reducidos).
  useEffect(() => {
    setC((x) => {
      let { adultos, reducidos, menores } = x;
      while (adultos + reducidos + menores > tope) {
        if (menores) menores--; else if (reducidos) reducidos--; else adultos--;
      }
      return { adultos, reducidos, menores };
    });
  }, [tope]);

  const datosOk = nombre.trim().length >= 3 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && whatsapp.replace(/\D/g, "").length >= 10;
  const listo = !!fecha && !!elegido && d.boletosPagados >= 1 && total <= tope && datosOk;
  const falta = !fecha
    ? (en ? "Pick a date" : "Elige un día")
    : !elegido
      ? (en ? "Pick a time slot" : "Elige un horario")
      : d.boletosPagados < 1
        ? (en ? "Add at least one paid ticket" : "Agrega al menos un boleto pagado")
        : !datosOk
          ? (en ? "Fill in the contact details" : "Completa los datos de contacto")
          : !acepta
            ? (en ? "Accept the policies to pay" : "Acepta las políticas para pagar")
            : null;

  async function pagar() {
    if (!listo || !acepta || enviando) return;
    const clave = JSON.stringify({ fecha, hora, c, nombre, email, whatsapp, guiaIngles });
    if (pago?.clave === clave) { setPagoAbierto(true); return; }
    setEnviando(true);
    setError(null);
    try {
      const r = await fetch("/api/jardin/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fecha, hora, cantidades: c, nombre, email, whatsapp, aceptaPoliticas: acepta, locale, guiaIngles }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.clientSecret) {
        setPago({ clientSecret: j.clientSecret, clave });
        setPagoAbierto(true);
        setEnviando(false);
        return;
      }
      setError(j.error ?? (en ? "We couldn't start the payment." : "No pudimos iniciar el pago."));
      if (j.sinCupo) cargarHorarios(fecha);
    } catch {
      setError(en ? "Connection problem. Please try again." : "Problema de conexión. Intenta de nuevo.");
    }
    setEnviando(false);
  }

  const tipos: { k: keyof Cantidades; titulo: string; detalle: string; precio: number }[] = [
    { k: "adultos", titulo: en ? "Adult" : "Adulto", detalle: en ? "13 to 64" : "13 a 64 años", precio: PRECIOS_BOLETO.adulto },
    { k: "reducidos", titulo: en ? "Child or senior" : "Niño o adulto mayor", detalle: en ? "6 to 12, or 65+" : "6 a 12 años, o 65 y más", precio: PRECIOS_BOLETO.reducido },
    { k: "menores", titulo: en ? "Under 6" : "Menor de 6", detalle: en ? "Free, needs a ticket" : "Gratis, lleva boleto", precio: 0 },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      {/* ── Las preguntas ─────────────────────────────────────────────── */}
      <div className="space-y-5">
        <section className={BLOQUE} aria-labelledby="q-dia">
          <h2 id="q-dia" className={H2}><CalendarDays className={ICONO_H2} aria-hidden="true" />{en ? "Which day are you going?" : "¿Qué día vas?"}</h2>
          <p className="mt-1.5 font-dm text-[14px] text-crema/65">{en ? "Open every day except Tuesday." : "Abre todos los días menos los martes."}</p>
          <div className="mt-5">
            {errorFechas ? (
              <p role="alert" className="font-dm text-[14px] text-terracota">{errorFechas}</p>
            ) : fechas === null ? (
              <div className="h-[320px] animate-pulse rounded-xl bg-white/[0.04]" aria-label={en ? "Loading calendar" : "Cargando calendario"} />
            ) : (
              <TourCalendar
                value={fecha}
                onChange={elegirFecha}
                modo="abierto"
                tema="oscuro"
                hojaTema="oscura"
                proximosDias={false}
                fechasBloqueadas={bloqueadas}
                motivoBloqueo={() => (en ? "Closed or sold out" : "Cerrado o agotado")}
              />
            )}
          </div>
        </section>

        {fecha && (
          <section className={BLOQUE} aria-labelledby="q-hora">
            <h2 id="q-hora" className={H2}><Clock className={ICONO_H2} aria-hidden="true" />{en ? "What time?" : "¿A qué hora?"}</h2>
            <p className="mt-1.5 font-dm text-[14px] first-letter:uppercase text-crema/65">{fechaBonita(fecha, en)}</p>

            <fieldset className="mt-5">
              <legend className="font-dm text-[14px] font-medium text-crema">{en ? "Guide language" : "¿En qué idioma quieres la guía?"}</legend>
              <p className="mt-1 font-dm text-[13px] text-crema/60">
                {en ? "The guided visit is mandatory. The guide is paid at the garden, not here." : "La visita guiada es obligatoria. La guía se paga en el jardín, no aquí."}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5" role="radiogroup">
                {([[false, en ? "Spanish" : "Español", GUIA_EN_TAQUILLA], [true, en ? "English" : "Inglés", GUIA_EN_TAQUILLA_OTRO_IDIOMA]] as const).map(([ingles, etiqueta, precio]) => {
                  const activo = guiaIngles === ingles;
                  return (
                    <button
                      key={etiqueta}
                      type="button"
                      role="radio"
                      aria-checked={activo}
                      onClick={() => elegirIdioma(ingles)}
                      className={`rounded-xl border px-4 py-3 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] ${
                        activo ? "border-dorado bg-dorado/[0.14]" : "border-crema/15 hover:border-crema/40"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-dm text-[15px] font-medium text-crema">
                        {ingles && <Languages className="h-4 w-4 text-dorado" aria-hidden="true" />}{etiqueta}
                      </span>
                      <span className="block font-dm text-[12.5px] text-crema/60">
                        {$(precio)} {en ? "per person, paid at the garden" : "por persona, en el jardín"}
                      </span>
                    </button>
                  );
                })}
              </div>
              {guiaIngles && horarios && !cargandoHorarios && (
                <p className="mt-2.5 font-dm text-[13px] text-dorado">
                  {conIngles
                    ? (en ? "Only some time slots have an English-speaking guide; the others are greyed out." : "Solo algunos horarios tienen guía en inglés; los demás aparecen apagados.")
                    : (en ? "No English-guide slots left that day. Try another date." : "Ese día ya no quedan horarios con guía en inglés. Prueba otra fecha.")}
                </p>
              )}
            </fieldset>
            {cargandoHorarios ? (
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3" aria-busy="true" aria-label={en ? "Loading time slots" : "Cargando horarios"}>
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[68px] animate-pulse rounded-xl bg-white/[0.05]" />)}
              </div>
            ) : horarios && horarios.length === 0 ? (
              <p className="mt-5 font-dm text-[15px] text-crema/75">{en ? "No time slots left that day. Try another date." : "Ya no quedan horarios ese día. Prueba con otra fecha."}</p>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {horarios?.map((h) => {
                  const agotado = h.quedan === 0;
                  const sinIngles = !horarioSirve(h, guiaIngles);
                  const activo = h.hora === hora && !sinIngles;
                  return (
                    <button
                      key={h.hora}
                      type="button"
                      disabled={agotado || sinIngles}
                      onClick={() => setHora(h.hora)}
                      aria-pressed={activo}
                      className={`group min-h-[68px] rounded-xl border px-4 py-2.5 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] ${
                        activo ? "border-dorado bg-dorado/[0.14]" : "border-crema/15 hover:border-crema/40 hover:bg-white/[0.03]"
                      } disabled:cursor-not-allowed disabled:opacity-35`}
                    >
                      <span className="block font-dm text-[17px] font-medium text-crema">{horaBonita(h.hora)}</span>
                      <span className={`mt-0.5 flex items-center gap-1.5 font-dm text-[12.5px] ${agotado ? "text-crema/50" : h.quedan < MAX_BOLETOS ? "text-dorado" : "text-crema/60"}`}>
                        {agotado ? (en ? "Sold out" : "Agotado") : sinIngles ? (en ? "No English guide" : "Sin guía en inglés") : h.quedan < MAX_BOLETOS ? (en ? `${h.quedan} left` : `Quedan ${h.quedan}`) : en ? "Available" : "Disponible"}
                        {h.guiaIngles && !agotado && <Languages className="h-3.5 w-3.5 text-crema/60" aria-label={en ? "English guide" : "Guía en inglés"} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {porConfirmar && !!horarios?.length && (
              <p className="mt-4 rounded-xl border border-dorado/25 bg-dorado/[0.07] px-4 py-3 font-dm text-[13px] leading-relaxed text-crema/80">
                {en
                  ? "We book your time slot in the official Las Pozas system after you pay and email you the voucher. If that slot has just filled up, we refund 100% to your card."
                  : "Apartamos tu horario en el sistema oficial de Las Pozas después de tu pago y te mandamos el comprobante por correo. Si ese horario se acaba de llenar, te devolvemos el 100 % a tu tarjeta."}
              </p>
            )}
            {!guiaIngles && horarios?.some((h) => h.guiaIngles) && (
              <p className="mt-3 flex items-center gap-1.5 font-dm text-[12.5px] text-crema/55">
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />{en ? "English-speaking guide at this time slot" : "Horario con guía en inglés"}
              </p>
            )}
          </section>
        )}

        {elegido && (
          <section className={BLOQUE} aria-labelledby="q-cuantos">
            <h2 id="q-cuantos" className={H2}><Ticket className={ICONO_H2} aria-hidden="true" />{en ? "How many are going?" : "¿Cuántos van?"}</h2>
            <ul className="mt-4">
              {tipos.map((t, i) => (
                <li key={t.k} className={`flex items-center justify-between gap-4 py-3.5 ${i ? "border-t border-crema/10" : ""}`}>
                  <div className="min-w-0">
                    <p className="font-dm text-[16px] font-medium text-crema">{t.titulo}</p>
                    <p className="font-dm text-[13px] text-crema/60">{t.detalle} · <span className="text-dorado">{t.precio ? $(t.precio) : en ? "free" : "gratis"}</span></p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button type="button" className={CONTADOR} onClick={() => cambiar(t.k, -1)} disabled={c[t.k] === 0} aria-label={`${en ? "Fewer" : "Menos"}: ${t.titulo}`}><Minus className="h-4 w-4" /></button>
                    <span className="w-6 text-center font-dm text-[18px] tabular-nums text-crema" aria-live="polite">{c[t.k]}</span>
                    <button type="button" className={CONTADOR} onClick={() => cambiar(t.k, 1)} disabled={total >= tope} aria-label={`${en ? "More" : "Más"}: ${t.titulo}`}><Plus className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2 font-dm text-[13px] text-crema/55">
              {en ? `Up to ${tope} tickets per purchase, children under 6 included.` : `Hasta ${tope} boletos por compra, contando a los menores de 6.`}
            </p>
          </section>
        )}

        {elegido && d.boletosPagados > 0 && (
          <section className={BLOQUE} aria-labelledby="q-quien">
            <h2 id="q-quien" className={H2}><UserRound className={ICONO_H2} aria-hidden="true" />{en ? "Who picks up the tickets?" : "¿A nombre de quién?"}</h2>
            <p className="mt-1.5 font-dm text-[14px] text-crema/65">{en ? "Your voucher arrives at this email." : "A este correo te llega tu comprobante."}</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="font-dm text-[13.5px] text-crema/80 sm:col-span-2">
                {en ? "Full name, as on your ID" : "Nombre completo, como en tu identificación"}
                <input className={CAMPO} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={120} />
              </label>
              <label className="font-dm text-[13.5px] text-crema/80">
                {en ? "Email" : "Correo"}
                <input className={CAMPO} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" maxLength={200} />
              </label>
              <label className="font-dm text-[13.5px] text-crema/80">
                WhatsApp
                <input className={CAMPO} type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" inputMode="tel" maxLength={30} />
              </label>
            </div>
          </section>
        )}

        {listo && extras.length > 0 && (
          <section aria-labelledby="q-extras" className="pt-2">
            <h2 id="q-extras" className="font-cormorant text-[24px] font-light text-crema">{en ? "Make the most of Xilitla" : "Aprovecha tu viaje a Xilitla"}</h2>
            <p className="mt-1 font-dm text-[13.5px] text-crema/60">{en ? "Optional. Opens in a new tab, your tickets stay here." : "Opcional. Se abre en otra pestaña, tus boletos se quedan aquí."}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {extras.map((x) => (
                <li key={x.slug}>
                  <a href={x.href} target="_blank" rel="noopener" className="group block overflow-hidden rounded-2xl border border-crema/10 bg-white/[0.03] transition-colors hover:border-dorado/50">
                    <div className="relative aspect-[16/10] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={x.imagen} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
                    </div>
                    <div className="p-4">
                      <p className="flex items-start justify-between gap-2 font-dm text-[15px] font-medium text-crema">
                        {x.nombre}<ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-crema/50 transition-colors group-hover:text-dorado" aria-hidden="true" />
                      </p>
                      <p className="mt-1 line-clamp-2 font-dm text-[13px] text-crema/60">{x.tagline}</p>
                      <p className="mt-2 font-dm text-[13px] text-dorado">{x.precio}</p>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* ── Tu compra ─────────────────────────────────────────────────── */}
      <aside className="lg:sticky lg:top-24" aria-labelledby="tu-compra">
        <div className="rounded-2xl border border-dorado/25 bg-verde-profundo/60 p-5 sm:p-6">
          <h2 id="tu-compra" className="font-cormorant text-[28px] font-light leading-none text-crema">{en ? "Your tickets" : "Tu compra"}</h2>

          <dl className="mt-5 space-y-3 font-dm text-[14px]">
            <div className="flex justify-between gap-4">
              <dt className="text-crema/60">{en ? "Day" : "Día"}</dt>
              <dd className="text-right first-letter:uppercase text-crema">{fecha ? fechaBonita(fecha, en) : <span className="text-crema/40">{en ? "Not chosen" : "Sin elegir"}</span>}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-crema/60">{en ? "Guide" : "Guía"}</dt>
              <dd className="text-crema">{guiaIngles ? (en ? "English" : "En inglés") : (en ? "Spanish" : "En español")}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-crema/60">{en ? "Time" : "Hora"}</dt>
              <dd className="text-crema">{elegido ? horaBonita(elegido.hora) : <span className="text-crema/40">{en ? "Not chosen" : "Sin elegir"}</span>}</dd>
            </div>
          </dl>

          <dl className="mt-5 space-y-2.5 border-t border-crema/10 pt-5 font-dm text-[14px]">
            {c.adultos > 0 && <Fila k={`${c.adultos} × ${en ? "adult" : "adulto"}`} v={$(d.subtotalAdultos)} />}
            {c.reducidos > 0 && <Fila k={`${c.reducidos} × ${en ? "child / senior" : "niño / adulto mayor"}`} v={$(d.subtotalReducidos)} />}
            {c.menores > 0 && <Fila k={`${c.menores} × ${en ? "under 6" : "menor de 6"}`} v={en ? "Free" : "Gratis"} />}
            {d.boletosPagados > 0 && <Fila k={`${en ? "Service fee" : "Cargo por servicio"} (${d.boletosPagados} × ${$(CARGO_SERVICIO_POR_BOLETO)})`} v={$(d.cargoServicio)} />}
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-crema/10 pt-4">
            <span className="font-dm text-[14px] text-crema/80">Total</span>
            <span className="font-cormorant text-[36px] leading-none text-crema">{$(d.total)} <span className="font-dm text-[13px] text-crema/60">MXN</span></span>
          </div>
          <p className="mt-3 font-dm text-[12.5px] leading-relaxed text-crema/60">
            {en
              ? `Plus the mandatory ${guiaIngles ? "English-speaking " : ""}guide, paid at the garden: ${$(precioGuia)} per person${d.boletosTotales ? ` (${$(guiaEnTaquilla(d.boletosTotales, guiaIngles, { espanol: GUIA_EN_TAQUILLA, ingles: GUIA_EN_TAQUILLA_OTRO_IDIOMA }))} for your group)` : ""}.`
              : `Más la guía obligatoria${guiaIngles ? " en inglés" : ""}, que se paga en el jardín: ${$(precioGuia)} por persona${d.boletosTotales ? ` (${$(guiaEnTaquilla(d.boletosTotales, guiaIngles, { espanol: GUIA_EN_TAQUILLA, ingles: GUIA_EN_TAQUILLA_OTRO_IDIOMA }))} para tu grupo)` : ""}.`}
          </p>

          <details className="group mt-5 rounded-xl border border-crema/10 px-4 py-3">
            <summary className="cursor-pointer list-none font-dm text-[13.5px] font-medium text-crema marker:hidden">
              {en ? "Policies" : "Políticas"} <span className="text-crema/50 group-open:hidden">{en ? "· read" : "· ver"}</span>
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-4 font-dm text-[12.5px] leading-relaxed text-crema/70">
              {politicas(locale).map((p) => <li key={p}>{p}</li>)}
            </ul>
          </details>

          <label className="mt-4 flex cursor-pointer items-start gap-3 font-dm text-[13px] leading-relaxed text-crema/85">
            <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c4882a]" required />
            <span>
              {en
                ? "I accept: no cancellations, refunds or date/time changes. I pick up my tickets at the ticket office with my voucher."
                : "Acepto: no hay cancelaciones, reembolsos ni cambios de fecha u horario. Recojo mis boletos en taquilla con mi comprobante."}
            </span>
          </label>

          {error && <p role="alert" className="mt-4 rounded-xl bg-terracota/15 px-4 py-3 font-dm text-[13.5px] text-crema">{error}</p>}

          <button
            type="button"
            onClick={pagar}
            disabled={!listo || !acepta || enviando}
            className="mt-5 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-dorado px-6 font-dm text-[16px] font-medium text-negro transition-[background-color,transform] duration-200 ease-out hover:bg-lima active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-dorado/35 disabled:text-negro/70"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {enviando ? (en ? "Opening payment…" : "Abriendo el pago…") : en ? `Pay ${$(d.total)}` : `Pagar ${$(d.total)}`}
          </button>
          <p className="mt-2.5 text-center font-dm text-[12px] text-crema/55">
            {falta ?? (en ? "Card, Apple Pay or Google Pay · No invoices issued" : "Tarjeta, Apple Pay o Google Pay · No emitimos facturas")}
          </p>
        </div>
      </aside>
      {pago && pagoAbierto && <PagoBoletosModal clientSecret={pago.clientSecret} total={$(d.total)} en={en} onCerrar={cerrarPago} />}
    </div>
  );
}

function Fila({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-crema/70">{k}</dt>
      <dd className="shrink-0 tabular-nums text-crema">{v}</dd>
    </div>
  );
}
