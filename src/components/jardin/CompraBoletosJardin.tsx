"use client";

/**
 * La compra de boletos del Jardín Edward James, de punta a punta, sobre fondo
 * oscuro: fecha → horario → boletos → responsable → resumen → extras →
 * políticas (casilla obligatoria) → pagar con Stripe.
 *
 * El navegador solo habla con NUESTRO servidor (`/api/jardin/*`); el servidor
 * es quien lee Las Pozas. Los precios se muestran con las mismas reglas que
 * cobra el servidor (`calcularTotal`), pero el monto final lo decide él.
 */
import { useEffect, useMemo, useState } from "react";
import { TourCalendar } from "@/components/booking/TourCalendar";
import { calcularTotal, type Cantidades } from "@/lib/jardin/reglas";
import { CARGO_SERVICIO_POR_BOLETO, GUIA_EN_TAQUILLA, MAX_BOLETOS, PRECIOS_BOLETO } from "@/lib/jardin/config";
import { politicas } from "@/lib/jardin/politicas";

export interface ExtraJardin { slug: string; nombre: string; tagline: string; precio: string; href: string; imagen: string }

interface Horario { hora: string; quedan: number; guiaIngles: boolean }

const MAX_DIAS_CAL = 120;

const sumarDias = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const hoyMX = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

function horaBonita(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

const CAJA = "rounded-2xl border border-crema/10 bg-white/[0.035] p-5 sm:p-6";
const PASO = "font-dm text-[12px] font-medium uppercase tracking-[0.18em] text-dorado";
const TITULO = "mt-1 font-cormorant text-[26px] font-light leading-tight text-crema sm:text-[30px]";
const CAMPO =
  "mt-1.5 w-full rounded-xl border border-crema/15 bg-negro/40 px-4 py-3 font-dm text-[15px] text-crema placeholder:text-crema/35 focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/30";
const CONTADOR =
  "flex h-10 w-10 items-center justify-center rounded-full border border-crema/25 font-dm text-xl text-crema transition-colors hover:border-dorado hover:bg-dorado/10 disabled:cursor-not-allowed disabled:opacity-30";

export default function CompraBoletosJardin({ locale, extras }: { locale: "es" | "en"; extras: ExtraJardin[] }) {
  const en = locale === "en";
  const $ = (n: number) => `$${n.toLocaleString(en ? "en-US" : "es-MX")}`;

  const [fechas, setFechas] = useState<string[] | null>(null);
  const [errorFechas, setErrorFechas] = useState<string | null>(null);
  const [fecha, setFecha] = useState("");
  const [horarios, setHorarios] = useState<Horario[] | null>(null);
  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [hora, setHora] = useState("");
  const [c, setC] = useState<Cantidades>({ adultos: 2, reducidos: 0, menores: 0 });
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cancelado")) {
      setError(en ? "The payment was not completed. Nothing was charged; you can try again." : "El pago no se completó. No se cobró nada; puedes intentarlo de nuevo.");
    }
    fetch("/api/jardin/disponibilidad")
      .then((r) => r.json())
      .then((j) => (Array.isArray(j.fechas) ? setFechas(j.fechas) : setErrorFechas(j.error ?? "Error")))
      .catch(() => setErrorFechas(en ? "We couldn't load the calendar." : "No pudimos cargar el calendario."));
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
      .then((j) => setHorarios(Array.isArray(j.horarios) ? j.horarios : []))
      .catch(() => setHorarios([]))
      .finally(() => setCargandoHorarios(false));
  }

  function elegirFecha(f: string) {
    setFecha(f);
    setError(null);
    cargarHorarios(f);
  }

  const elegido = horarios?.find((h) => h.hora === hora);
  const total = c.adultos + c.reducidos + c.menores;
  const tope = Math.min(MAX_BOLETOS, elegido?.quedan ?? MAX_BOLETOS);
  const d = calcularTotal(c);

  const cambiar = (k: keyof Cantidades, delta: number) =>
    setC((x) => {
      const n = Math.max(0, x[k] + delta);
      const nuevo = { ...x, [k]: n };
      return nuevo.adultos + nuevo.reducidos + nuevo.menores > tope ? x : nuevo;
    });

  // Si cambia el horario y ya no caben, se recorta lo que sobra (primero bebés, luego reducidos).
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

  async function pagar() {
    if (!listo || !acepta || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await fetch("/api/jardin/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fecha, hora, cantidades: c, nombre, email, whatsapp, aceptaPoliticas: acepta, locale }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) {
        window.location.href = j.url;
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
    { k: "adultos", titulo: en ? "Adult" : "Adulto", detalle: en ? "13 to 64 years" : "13 a 64 años", precio: PRECIOS_BOLETO.adulto },
    { k: "reducidos", titulo: en ? "Child or senior" : "Niño o adulto mayor", detalle: en ? "6 to 12, or 65+" : "6 a 12 años, o 65 y más", precio: PRECIOS_BOLETO.reducido },
    { k: "menores", titulo: en ? "Under 6" : "Menor de 6", detalle: en ? "Free, but registered" : "Gratis, pero se registra", precio: 0 },
  ];

  return (
    <div className="space-y-4">
      {/* 1 · Fecha */}
      <section className={CAJA} aria-labelledby="paso-fecha">
        <p className={PASO}>{en ? "Step 1" : "Paso 1"}</p>
        <h2 id="paso-fecha" className={TITULO}>{en ? "Pick your date" : "Elige tu fecha"}</h2>
        <p className="mt-1 font-dm text-[13px] text-crema/60">
          {en ? "Dates and availability come straight from the garden's official system. Closed on Tuesdays." : "Las fechas y el cupo salen del sistema oficial del jardín. Cierra los martes."}
        </p>
        <div className="mt-4">
          {errorFechas ? (
            <p className="font-dm text-sm text-terracota">{errorFechas}</p>
          ) : fechas === null ? (
            <p className="font-dm text-sm text-crema/60" aria-live="polite">{en ? "Loading the calendar…" : "Cargando el calendario…"}</p>
          ) : (
            <TourCalendar
              value={fecha}
              onChange={elegirFecha}
              modo="abierto"
              tema="oscuro"
              hojaTema="oscura"
              proximosDias={false}
              fechasBloqueadas={bloqueadas}
              motivoBloqueo={() => (en ? "Closed or sold out" : "Cerrado o sin cupo")}
            />
          )}
        </div>
      </section>

      {/* 2 · Horario */}
      {fecha && (
        <section className={CAJA} aria-labelledby="paso-hora">
          <p className={PASO}>{en ? "Step 2" : "Paso 2"}</p>
          <h2 id="paso-hora" className={TITULO}>{en ? "Pick your time slot" : "Elige tu horario"}</h2>
          {cargandoHorarios ? (
            <p className="mt-3 font-dm text-sm text-crema/60" aria-live="polite">
              {en ? "Checking live availability with the garden… (it can take a few seconds)" : "Consultando el cupo oficial del jardín… (puede tardar unos segundos)"}
            </p>
          ) : horarios && horarios.length === 0 ? (
            <p className="mt-3 font-dm text-sm text-crema/70">{en ? "No time slots left that day. Try another date." : "Ya no quedan horarios ese día. Prueba con otra fecha."}</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {horarios?.map((h) => {
                const agotado = h.quedan === 0;
                const activo = h.hora === hora;
                return (
                  <button
                    key={h.hora}
                    type="button"
                    disabled={agotado}
                    onClick={() => setHora(h.hora)}
                    aria-pressed={activo}
                    className={`min-h-[64px] rounded-xl border px-3 py-2 text-left transition-colors ${
                      activo ? "border-dorado bg-dorado/15" : "border-crema/15 hover:border-crema/40"
                    } disabled:cursor-not-allowed disabled:opacity-35`}
                  >
                    <span className="block font-dm text-[16px] font-medium text-crema">{horaBonita(h.hora)}</span>
                    <span className="block font-dm text-[12px] text-crema/60">
                      {agotado ? (en ? "Sold out" : "Agotado") : h.quedan < MAX_BOLETOS ? (en ? `${h.quedan} left` : `Quedan ${h.quedan}`) : en ? "Available" : "Disponible"}
                      {h.guiaIngles ? (en ? " · English guide" : " · guía en inglés") : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3 · Boletos */}
      {elegido && (
        <section className={CAJA} aria-labelledby="paso-boletos">
          <p className={PASO}>{en ? "Step 3" : "Paso 3"}</p>
          <h2 id="paso-boletos" className={TITULO}>{en ? "How many tickets?" : "¿Cuántos boletos?"}</h2>
          <ul className="mt-4 divide-y divide-crema/10">
            {tipos.map((t) => (
              <li key={t.k} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-dm text-[15px] font-medium text-crema">{t.titulo} · <span className="text-dorado">{t.precio ? $(t.precio) : en ? "Free" : "Gratis"}</span></p>
                  <p className="font-dm text-[12.5px] text-crema/55">{t.detalle}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button type="button" className={CONTADOR} onClick={() => cambiar(t.k, -1)} disabled={c[t.k] === 0} aria-label={`${en ? "Fewer" : "Menos"} ${t.titulo}`}>−</button>
                  <span className="w-6 text-center font-dm text-lg text-crema" aria-live="polite">{c[t.k]}</span>
                  <button type="button" className={CONTADOR} onClick={() => cambiar(t.k, 1)} disabled={total >= tope} aria-label={`${en ? "More" : "Más"} ${t.titulo}`}>+</button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 font-dm text-[12.5px] text-crema/55">
            {en ? `Up to ${tope} tickets per purchase, including children under 6.` : `Hasta ${tope} boletos por compra, contando a los menores de 6.`}
          </p>
        </section>
      )}

      {/* 4 · Responsable */}
      {elegido && d.boletosPagados > 0 && (
        <section className={CAJA} aria-labelledby="paso-datos">
          <p className={PASO}>{en ? "Step 4" : "Paso 4"}</p>
          <h2 id="paso-datos" className={TITULO}>{en ? "Who picks up the tickets?" : "¿Quién recoge los boletos?"}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="font-dm text-[13px] text-crema/70 sm:col-span-2">
              {en ? "Full name (as on the ID)" : "Nombre completo (como en la identificación)"}
              <input className={CAMPO} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={120} />
            </label>
            <label className="font-dm text-[13px] text-crema/70">
              {en ? "Email (we send the voucher here)" : "Correo (aquí llega el comprobante)"}
              <input className={CAMPO} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" maxLength={200} />
            </label>
            <label className="font-dm text-[13px] text-crema/70">
              WhatsApp
              <input className={CAMPO} type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" inputMode="tel" maxLength={30} placeholder={en ? "+52 …" : "10 dígitos"} />
            </label>
          </div>
        </section>
      )}

      {/* 5 · Resumen, extras, políticas y pago */}
      {listo && (
        <section className={CAJA} aria-labelledby="paso-resumen">
          <p className={PASO}>{en ? "Step 5" : "Paso 5"}</p>
          <h2 id="paso-resumen" className={TITULO}>{en ? "Summary" : "Resumen"}</h2>
          <dl className="mt-4 space-y-2 font-dm text-[14.5px] text-crema/80">
            {c.adultos > 0 && <Fila k={`${c.adultos} × ${en ? "adult" : "adulto"} (${$(PRECIOS_BOLETO.adulto)})`} v={$(d.subtotalAdultos)} />}
            {c.reducidos > 0 && <Fila k={`${c.reducidos} × ${en ? "child / senior" : "niño / adulto mayor"} (${$(PRECIOS_BOLETO.reducido)})`} v={$(d.subtotalReducidos)} />}
            {c.menores > 0 && <Fila k={`${c.menores} × ${en ? "under 6" : "menor de 6"}`} v={en ? "Free" : "Gratis"} />}
            <Fila k={en ? `Service fee (${d.boletosPagados} × ${$(CARGO_SERVICIO_POR_BOLETO)})` : `Cargo por servicio (${d.boletosPagados} × ${$(CARGO_SERVICIO_POR_BOLETO)})`} v={$(d.cargoServicio)} />
            <div className="flex items-baseline justify-between border-t border-crema/15 pt-3">
              <dt className="font-medium text-crema">{en ? "Total today" : "Total a pagar hoy"}</dt>
              <dd className="font-cormorant text-[30px] text-dorado">{$(d.total)} <span className="font-dm text-[13px] text-crema/60">MXN</span></dd>
            </div>
          </dl>
          <p className="mt-3 rounded-xl bg-negro/40 px-4 py-3 font-dm text-[13px] leading-relaxed text-crema/70">
            {en
              ? `At the garden you also pay the mandatory guide: ${$(GUIA_EN_TAQUILLA)} per person (about ${$(GUIA_EN_TAQUILLA * d.boletosTotales)} for your group). We do not issue invoices (facturas).`
              : `En el jardín pagas además la guía obligatoria: ${$(GUIA_EN_TAQUILLA)} por persona (unos ${$(GUIA_EN_TAQUILLA * d.boletosTotales)} para tu grupo). No emitimos facturas.`}
          </p>

          {extras.length > 0 && (
            <div className="mt-6">
              <p className="font-dm text-[14px] font-medium text-crema">{en ? "Optional: make the most of your trip" : "Opcional: aprovecha el viaje"}</p>
              <p className="font-dm text-[12.5px] text-crema/55">{en ? "Opens in a new tab; your tickets stay here." : "Se abre en otra pestaña; tus boletos se quedan aquí."}</p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                {extras.map((x) => (
                  <li key={x.slug}>
                    <a href={x.href} target="_blank" rel="noopener" className="group flex h-full flex-col overflow-hidden rounded-xl border border-crema/10 transition-colors hover:border-dorado/60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={x.imagen} alt="" loading="lazy" width={320} height={140} className="h-24 w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
                      <span className="flex flex-1 flex-col p-3">
                        <span className="font-dm text-[14px] font-medium text-crema">{x.nombre}</span>
                        <span className="mt-0.5 line-clamp-2 font-dm text-[12px] text-crema/55">{x.tagline}</span>
                        <span className="mt-auto pt-2 font-dm text-[12.5px] text-dorado">{x.precio} →</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 rounded-xl border border-crema/15 p-4">
            <p className="font-dm text-[14px] font-medium text-crema">{en ? "Policies" : "Políticas"}</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 font-dm text-[13px] leading-relaxed text-crema/70">
              {politicas(locale).map((p) => <li key={p}>{p}</li>)}
            </ul>
            <label className="mt-4 flex cursor-pointer items-start gap-3 font-dm text-[14px] text-crema">
              <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c4882a]" required />
              <span>
                {en
                  ? "I accept that there are no cancellations, refunds or date/time changes, and that I pick up my tickets at the ticket office by showing the voucher."
                  : "Acepto que no hay cancelaciones, reembolsos ni cambios de fecha u horario, y que recojo mis boletos en la taquilla presentando el comprobante."}
              </span>
            </label>
          </div>

          {error && <p role="alert" className="mt-4 font-dm text-[14px] text-terracota">{error}</p>}

          <button
            type="button"
            onClick={pagar}
            disabled={!acepta || enviando}
            className="mt-5 inline-flex min-h-[54px] w-full items-center justify-center rounded-full bg-dorado px-6 font-dm text-[16px] font-medium text-negro transition-[background-color,transform] duration-200 ease-out hover:bg-lima active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {enviando ? (en ? "Opening secure payment…" : "Abriendo el pago seguro…") : en ? `Pay ${$(d.total)} MXN` : `Pagar ${$(d.total)} MXN`}
          </button>
          <p className="mt-2 text-center font-dm text-[12px] text-crema/50">
            {en ? "Secure card payment with Stripe · No invoices issued" : "Pago seguro con tarjeta vía Stripe · No emitimos facturas"}
          </p>
        </section>
      )}

      {/* Antes de llegar al paso 5, el error (p. ej. «pago cancelado») también se ve. */}
      {!listo && error && <p role="alert" className="font-dm text-[14px] text-terracota">{error}</p>}
    </div>
  );
}

function Fila({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{k}</dt>
      <dd className="shrink-0 text-crema">{v}</dd>
    </div>
  );
}
