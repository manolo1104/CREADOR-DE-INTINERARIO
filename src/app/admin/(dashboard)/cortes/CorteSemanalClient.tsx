"use client";

/**
 * El corte semanal (sin reparto entre socios desde el 11 dic 2026).
 *
 * Arriba se elige la semana (lunes a domingo; por defecto la actual). Cada
 * tarjeta es una salida —un tour un día, con sus reservas juntas— y trae lo que
 * pagó cada reserva según Cobros y los costos que propone el Cotizador (los
 * fijos una vez). Se corrigen los costos, se marca la que no se operó y a la
 * derecha sale el estado de resultados de la semana. "Guardar costos" guarda
 * sin hacer el corte; "Hacer corte" lo cierra; "Imprimir / PDF" saca la hoja.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarRange, ChevronLeft, ChevronRight, Link2, Loader2, MapPin, Percent, PiggyBank, Plus, Printer, Save, Scissors, TrendingUp, Truck, Unlink, Wallet, X, type LucideIcon } from "lucide-react";
import { hoyMX, addDaysYMD } from "@/lib/dates";
import { CodigoTour } from "@/components/admin/CodigoTour";
import { colorDeTour, codigoDeTour } from "@/lib/admin/coloresTour";
import { etiquetaMetodo } from "@/lib/admin/metodosCobro";
import {
  lunesDe, domingoDe, etiquetaSemana, diaCorto, fmx, capturaDe, calcularCorte,
  cuentasDe, resultadoPorTarjeta, sugerirCostos, juntarPorSalida,
  cambiosDe, normalizarCuentas, diferenciasDelCorte, puedeHacerCorte,
  type DiferenciaCorte, type ResultadoTarjeta, type PagoCorte,
  type SalidaCorte, type Captura, type CapturaSalida, type CostoCorte, type ResumenCorte,
  type EstadoCorte, type CatalogoCostos, type CuentaCorte, type ReservaCorte,
} from "@/lib/admin/corteSemanal";
import { playClick, playSuccess, playError } from "@/lib/admin/sfx";

interface Guardado {
  captura: Captura; resumen: ResumenCorte; guardadoPor: string; updatedAt: string; estado: EstadoCorte;
  /** El corte hecho guarda sus tarjetas con lo cobrado y su hotel (lote 7). */
  congelado?: boolean;
  /** Se hizo con el reparto entre socios (antes del 11 dic 2026). */
  conReparto?: boolean;
}
interface Semana {
  semana: string; hasta: string; salidas: SalidaCorte[]; catalogo: CatalogoCostos; guardado: Guardado | null;
  /** Con lo que arranca la pantalla: lo guardado, con las salidas ya juntas por tour y día. */
  captura?: Captura;
  /** Corte hecho: tours que llegaron después (no cuentan hasta rehacerlo). */
  nuevas?: SalidaCorte[];
  /** Corte hecho y congelado: las tarjetas de hoy, para decir qué cambiaría al rehacerlo. */
  vivas?: SalidaCorte[] | null;
  /** Cuentas juntas que heredaron los costos de su principal (se canceló o cambió de fecha). */
  heredadas?: string[];
}
/** Lo que había guardado al abrir (o al último guardar): contra eso se mandan los cambios. */
interface Abierto { captura: Captura; version: string | null }
interface FilaHistorial {
  semana: string; hasta: string; ventas: number; costos: number; utilidad: number;
  guardadoPor: string; updatedAt: string; estado: EstadoCorte; conReparto?: boolean;
}

const BTN   = "inline-flex items-center justify-center gap-1.5 bg-[#1B4332] hover:bg-[#2D5A45] disabled:opacity-50 text-white px-3 py-2.5 text-[10px] font-dm uppercase tracking-[1px] rounded-sm panel-pulsable panel-foco";
const BTN_2 = "inline-flex items-center justify-center gap-1.5 border border-[#1B4332]/20 hover:border-[#1B4332]/45 bg-white text-[#1B4332] px-3 py-2.5 text-[10px] font-dm uppercase tracking-[1px] rounded-sm panel-pulsable panel-foco";
const INPUT = "border border-[#1B4332]/15 bg-white text-[#1B4332] text-xs font-dm px-2 py-1.5 rounded-sm focus:outline-none focus:border-[#1B4332]";

function fechaGuardado(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City",
  });
}

// `quien` ya no se usa aquí: el corte no registra cobros (eso vive en Reservas);
// lo cobrado sale de los pagos de cada reserva.
export default function CorteSemanalClient(_props: { quien?: string }) {
  const hoyLunes = lunesDe(hoyMX());
  const [semana, setSemana]       = useState(hoyLunes);
  const [datos, setDatos]         = useState<Semana | null>(null);
  const [captura, setCaptura]     = useState<Captura>({});
  const [sucio, setSucio]         = useState(false);
  const [cargando, setCargando]   = useState(true);
  const [error, setError]         = useState<string | null>(null);
  // Qué botón está guardando: los costos solos o el corte.
  const [guardando, setGuardando] = useState<null | "costos" | "corte">(null);
  const [historial, setHistorial] = useState<FilaHistorial[]>([]);
  const [recarga, setRecarga]     = useState(0);
  // Las cuentas juntas cuyos costos se volvieron a calcular al juntarlas (para avisar).
  const [recalculadas, setRecalculadas] = useState<string[]>([]);
  const semanaCargada = useRef<string | null>(null);
  // Cómo estaba lo guardado al abrir: al guardar se manda solo lo que cambió
  // desde aquí, y el servidor lo junta con lo que otro haya guardado (lote 7).
  const abierto = useRef<Abierto>({ captura: {}, version: null });
  // Otro guardó la misma tarjeta: hay que recargar (lote 7).
  const [choque, setChoque] = useState<string | null>(null);

  const cargarHistorial = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/cortes?lista=1");
      const d = await r.json();
      if (r.ok) setHistorial(d.cortes ?? []);
    } catch { /* el historial es secundario: si falla, el corte sigue */ }
  }, []);

  useEffect(() => { cargarHistorial(); }, [cargarHistorial]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(null);
    fetch(`/api/admin/cortes?semana=${semana}`)
      .then(async r => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "No se pudo cargar la semana");
        return d as Semana;
      })
      .then(d => {
        if (!vigente) return;
        setDatos(d);
        // Si solo se recargó la misma semana (entró un cobro), los costos que
        // se estaban capturando se quedan como estaban.
        if (semanaCargada.current !== d.semana) {
          semanaCargada.current = d.semana;
          const inicial = d.captura ?? d.guardado?.captura ?? {};
          setCaptura(inicial);
          abierto.current = { captura: inicial, version: d.guardado?.updatedAt ?? null };
          setSucio(false);
          setRecalculadas([]);
          setChoque(null);
        }
      })
      .catch(e => vigente && setError(e.message))
      .finally(() => vigente && setCargando(false));
    return () => { vigente = false; };
  }, [semana, recarga]);

  // Cerrar la pestaña con costos sin guardar se pierde lo capturado.
  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  function irA(lunes: string) {
    if (lunes === semana) return;
    if (sucio && !confirm("Tienes cambios sin guardar en esta semana. ¿Salir sin guardarlos?")) return;
    playClick();
    setSemana(lunes);
  }

  const resumen = useMemo(
    () => (datos ? calcularCorte(datos.salidas, captura) : null),
    [datos, captura],
  );

  // Un corte hecho con el reparto 50/50 (antes del 11 dic 2026) se ve con el
  // formato nuevo y no avisa de «cambios» por eso.
  const conReparto = !!datos?.guardado?.conReparto;

  // Se guardó, y después entró un cobro o se canceló una reserva (lote 7).
  // Un corte hecho antes del lote 7 (sin tarjetas guardadas) se ve con las
  // reservas de hoy: ahí se compara solo lo de siempre (revisión, 10 nov 2026).
  const diferencias: DiferenciaCorte[] = useMemo(
    () => (datos?.guardado && resumen && !sucio && !conReparto
      ? diferenciasDelCorte(datos.guardado.resumen, resumen, { comoAntes: datos.guardado.estado === "cerrado" && !datos.guardado.congelado })
      : []),
    [datos, resumen, sucio, conReparto],
  );
  const cambioDesdeGuardado = diferencias.length > 0;
  // Corte hecho y congelado: qué cambiaría si se rehace con las reservas de hoy.
  const siSeRehace: DiferenciaCorte[] = useMemo(() => {
    if (!datos?.vivas || !datos.guardado || !resumen || sucio) return [];
    const enVivo = calcularCorte(datos.vivas, juntarPorSalida(datos.vivas, normalizarCuentas(datos.vivas, captura).captura, datos.catalogo ?? {}));
    return diferenciasDelCorte(resumen, enVivo);
  }, [datos, resumen, captura, sucio]);
  const fuera = useMemo(() => (datos?.salidas ?? []).filter(s => s.trasCorte === "fuera"), [datos]);
  const nuevas = datos?.nuevas ?? [];
  const puedeCerrar = puedeHacerCorte(semana, hoyMX());

  function editar(s: SalidaCorte, cambio: (c: CapturaSalida) => CapturaSalida) {
    setCaptura(prev => ({ ...prev, [s.clave]: cambio(capturaDe(s, prev)) }));
    setSucio(true);
  }

  /**
   * `cerrar: false` guarda los costos y deja el corte pendiente (Manolo, 20 oct
   * 2026): antes la única forma de no perder lo capturado era hacer el corte.
   */
  async function guardar(cerrar: boolean) {
    if (!datos) return;
    playClick();
    setGuardando(cerrar ? "corte" : "costos");
    try {
      // Solo lo que cambió desde que se abrió, con cómo estaba (lote 7, 10 nov
      // 2026): así no se pisa lo que otro guardó mientras tanto.
      const cambios = cambiosDe(abierto.current, { captura });
      const r = await fetch("/api/admin/cortes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ semana: datos.semana, cerrar, version: abierto.current.version, cambios }),
      });
      const d = await r.json();
      if (r.status === 409 && d.conflicto) {
        setChoque(d.error);
        throw new Error(d.error);
      }
      if (!r.ok) throw new Error(d.error || (cerrar ? "No se pudo hacer el corte" : "No se pudieron guardar los costos"));
      setDatos({ ...datos, guardado: d.guardado });
      setCaptura(d.guardado.captura);
      abierto.current = { captura: d.guardado.captura, version: d.guardado.updatedAt };
      setSucio(false);
      setChoque(null);
      playSuccess();
      if (d.juntado) alert(`Guardado. Se juntó con lo que guardó ${d.otroGuardo ?? "alguien más"} mientras tenías abierta la semana: ya lo ves aquí.`);
      cargarHistorial();
      // Las tarjetas y el cuadre se vuelven a leer (al hacer el corte se congelan).
      setRecarga(n => n + 1);
    } catch (e: any) {
      playError();
      alert(e.message);
    } finally {
      setGuardando(null);
    }
  }

  const cerrado = datos?.guardado?.estado === "cerrado";
  const dias = useMemo(() => (datos ? porDia(datos.semana, datos.salidas) : []), [datos]);
  const cuentaDe = useMemo(() => {
    const m = new Map<string, CuentaCorte>();
    for (const cu of cuentasDe(datos?.salidas ?? [], captura)) for (const t of cu.tarjetas) m.set(t.clave, cu);
    return m;
  }, [datos, captura]);
  const partes = useMemo(() => resultadoPorTarjeta(datos?.salidas ?? [], captura), [datos, captura]);

  // ⌘S / Ctrl+S guarda los costos desde donde se esté escribiendo (Manolo,
  // 20 oct 2026: «pon a la mano el botón de guardar costos»). Se registra en
  // cada render para que `guardar` vea la captura de ese momento.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      if (!guardando && !cargando) guardar(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  /**
   * Junta dos tarjetas (y las cuentas en que ya iban) en una sola cuenta de
   * costos (Manolo, 20 oct 2026): dos reservas que fueron en la misma camioneta,
   * o los tours de un cliente con un solo traslado. La principal es la del
   * primer día: ahí se escriben los costos, que arrancan con lo que propone el
   * Cotizador para todas juntas (los fijos una sola vez).
   */
  function juntar(a: string, b: string) {
    if (!datos) return;
    const ca = cuentaDe.get(a), cb = cuentaDe.get(b);
    if (!ca || !cb || ca === cb) return;
    const tarjetas = datos.salidas
      .filter(x => ca.tarjetas.includes(x) || cb.tarjetas.includes(x))
      .sort((x, y) => x.fecha.localeCompare(y.fecha));
    playClick();
    const cabeza = tarjetas[0].clave;
    // Sin ventana de confirmación: si ya había costos escritos, la tarjeta lo
    // avisa, y «Separar» lo deshace.
    if (tarjetas.some(t => captura[t.clave])) setRecalculadas(prev => [...prev, cabeza]);
    setCaptura(prev => {
      const next = { ...prev };
      for (const t of tarjetas) next[t.clave] = { incluida: true, costos: [], cuenta: cabeza };
      next[cabeza] = { incluida: true, costos: sugerirCostos(tarjetas, datos.catalogo ?? {}), cuenta: cabeza };
      return next;
    });
    setSucio(true);
  }

  /** Con quién se puede juntar una cuenta: primero el mismo tour el mismo día. */
  function candidatosDe(cu: CuentaCorte): Candidato[] {
    const fuera = (datos?.salidas ?? []).filter(x => !cu.tarjetas.includes(x));
    const mismo = (x: SalidaCorte) => cu.tarjetas.some(t => t.tour === x.tour && t.fecha === x.fecha);
    const deCliente = (x: SalidaCorte) => x.reserva.cliente === cu.principal.reserva.cliente;
    return fuera
      .map(x => ({ s: x, mismo: mismo(x) }))
      .sort((p, q) => Number(q.mismo) - Number(p.mismo)
        || Number(deCliente(q.s)) - Number(deCliente(p.s))
        || p.s.fecha.localeCompare(q.s.fecha));
  }

  /**
   * Deshace una cuenta junta: cada tarjeta vuelve a sus propios costos
   * sugeridos. Se guardan escritos (no se borran) para que la salida no se
   * vuelva a juntar sola al abrir la semana (`juntarPorSalida`).
   */
  function separar(cabeza: string) {
    if (!datos) return;
    playClick();
    const incluida = captura[cabeza]?.incluida ?? true;
    setCaptura(prev => {
      const next = { ...prev };
      for (const s of datos.salidas) {
        if (prev[s.clave]?.cuenta === cabeza) next[s.clave] = { incluida, costos: s.costosSugeridos };
      }
      return next;
    });
    setRecalculadas(prev => prev.filter(k => k !== cabeza));
    setSucio(true);
  }

  /** Tras un choque: vuelve a leer la semana tal como está guardada (lo no guardado se pierde). */
  function recargarSemana() {
    if (sucio && !confirm("Se van a perder tus cambios sin guardar para ver lo que guardó el otro. ¿Recargar?")) return;
    playClick();
    semanaCargada.current = null;
    setRecarga(n => n + 1);
  }

  function irATarjeta(clave: string) {
    document.querySelector(`[data-clave="${CSS.escape(clave)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <h1 className="font-cormorant text-[#1B4332] text-2xl font-light mb-1">Corte semanal</h1>
      <p className="text-[#1B4332]/50 font-dm text-sm mb-6">
        Los tours que se operaron esta semana, lo que pagó cada reserva y lo que costó
        cada salida. Revisa los costos, marca lo que no se operó y guarda.
      </p>

      {/* Semana. Las flechas van sueltas y el texto tiene ancho FIJO: con el
          ancho del texto la flecha de «siguiente» se corría y Manolo acababa
          tocando «Esta semana» (20 oct 2026). Ese botón va hasta la derecha y
          siempre ocupa su lugar (invisible en la semana actual). */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex items-center gap-2">
          <button onClick={() => irA(addDaysYMD(semana, -7))} aria-label="Semana anterior"
            className="panel-card inline-flex h-10 w-10 shrink-0 items-center justify-center text-[#1B4332]/70 hover:text-[#1B4332] hover:border-[#1B4332]/30 panel-foco">
            <ChevronLeft size={18} />
          </button>
          <span className="panel-card inline-flex h-10 w-[15.5rem] shrink-0 items-center justify-center whitespace-nowrap px-3 font-dm text-sm text-[#1B4332]">
            Semana del {etiquetaSemana(semana)}
          </span>
          <button onClick={() => irA(addDaysYMD(semana, 7))} aria-label="Semana siguiente"
            className="panel-card inline-flex h-10 w-10 shrink-0 items-center justify-center text-[#1B4332]/70 hover:text-[#1B4332] hover:border-[#1B4332]/30 panel-foco">
            <ChevronRight size={18} />
          </button>
        </div>
        {datos && !cargando && <Estado sucio={sucio} guardado={datos.guardado} />}
        <button onClick={() => irA(hoyLunes)} aria-hidden={semana === hoyLunes} tabIndex={semana === hoyLunes ? -1 : 0}
          className={`${BTN_2} ml-auto ${semana === hoyLunes ? "invisible" : ""}`}>
          Ir a esta semana
        </button>
        {/* El estado de resultados del mes de esta semana (11 dic 2026). */}
        <Link href={`/admin/cortes/mes?mes=${semana.slice(0, 7)}`} className={BTN_2}>
          <CalendarRange size={13} /> Ver el mes
        </Link>
      </div>

      {choque && (
        <div className="flex flex-wrap items-start gap-2 mb-4 px-3 py-2.5 rounded-sm bg-[#C0392B]/10 text-[#9B2C1F] font-dm text-xs">
          <AlertTriangle size={14} className="mt-px shrink-0" />
          <span className="flex-1 min-w-[200px]">{choque}</span>
          <button onClick={recargarSemana} className={BTN_2}>Recargar la semana</button>
        </div>
      )}

      {conReparto && (
        <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-sm bg-[#1B4332]/6 text-[#1B4332]/75 font-dm text-xs">
          <AlertTriangle size={14} className="mt-px shrink-0" />
          <span>
            Este corte se liquidó con el reparto 50/50 anterior. Aquí se ve con el formato nuevo (sin socios) y lo
            cobrado sale de los pagos de cada reserva, así que puede no coincidir con lo que se escribió a mano entonces.
          </span>
        </div>
      )}

      {cambioDesdeGuardado && (
        <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-sm bg-[#a86814]/10 text-[#7a4b0e] font-dm text-xs">
          <AlertTriangle size={14} className="mt-px shrink-0" />
          <span>
            Los números cambiaron desde que se guardó (entró un cobro, cambió una reserva o hay una
            reserva nueva): {textoDiferencias(diferencias)}. Revisa y {cerrado ? "vuelve a hacer el corte para actualizarlo" : "vuelve a guardar los costos"}.
          </span>
        </div>
      )}

      {/* Corte hecho: se calcula con lo que había al hacerlo; si las reservas
          cambiaron, se dice qué cambiaría al rehacerlo (lote 7). */}
      {cerrado && !sucio && (siSeRehace.length > 0 || fuera.length > 0 || nuevas.length > 0) && (
        <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-sm bg-[#a86814]/10 text-[#7a4b0e] font-dm text-xs">
          <AlertTriangle size={14} className="mt-px shrink-0" />
          <span>
            Las reservas cambiaron después del corte. Este corte sigue con lo que había al hacerlo
            {fuera.length > 0 && <> ({fuera.length} tour{fuera.length === 1 ? "" : "s"} ya no {fuera.length === 1 ? "está" : "están"} en las reservas y sigue{fuera.length === 1 ? "" : "n"} contando)</>}
            {nuevas.length > 0 && <>; {nuevas.length} tour{nuevas.length === 1 ? "" : "s"} nuevo{nuevas.length === 1 ? "" : "s"} no {nuevas.length === 1 ? "entra" : "entran"}</>}.
            {siSeRehace.length > 0 && <> Si lo rehaces: {textoDiferencias(siSeRehace)}.</>}
          </span>
        </div>
      )}

      {error ? (
        <p className="panel-card p-6 font-dm text-sm text-[#b8413f]">{error}</p>
      ) : !datos || !resumen ? (
        <div className="flex items-center gap-2 text-[#1B4332]/50 font-dm text-sm py-10">
          <Loader2 size={16} className="animate-spin" /> Cargando la semana…
        </div>
      ) : (
        <div className={`grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] items-start transition-opacity ${cargando ? "opacity-50 pointer-events-none" : ""}`}>
          <section className="space-y-3 min-w-0">
            <p className="panel-eyebrow">
              De lunes a domingo · {datos.salidas.length} tour{datos.salidas.length === 1 ? "" : "s"}
            </p>
            {datos.salidas.length === 0 ? (
              <p className="panel-card p-6 text-center font-dm text-sm text-[#1B4332]/45">
                No se operó ningún tour esta semana.
              </p>
            ) : (
              dias.map(g => (
                <GrupoDia key={g.fecha} fecha={g.fecha} salidas={g.salidas} partes={partes}>
                  {g.salidas.map(s => {
                    const cu = cuentaDe.get(s.clave);
                    if (!cu) return null;
                    // Los tours juntos se ven en UNA tarjeta, la de su principal;
                    // en el lugar de los demás queda solo un aviso de dónde están.
                    if (cu.tarjetas.length > 1 && cu.clave !== s.clave) {
                      return <AvisoJunta key={s.clave} s={s} cabeza={cu.principal} onIrA={irATarjeta} />;
                    }
                    return (
                      <TarjetaCuenta key={s.clave} cuenta={cu}
                        c={capturaDe(cu.principal, captura)}
                        partes={partes}
                        candidatos={candidatosDe(cu)}
                        recalculada={recalculadas.includes(cu.clave)}
                        heredada={(datos.heredadas ?? []).includes(cu.clave)}
                        onCambio={cambio => editar(cu.principal, cambio)}
                        onJuntar={otra => juntar(cu.clave, otra)}
                        onSeparar={() => separar(cu.clave)} />
                    );
                  })}
                </GrupoDia>
              ))
            )}
            {/* Corte hecho: lo que llegó después no entra hasta rehacerlo (lote 7). */}
            {nuevas.length > 0 && (
              <div className="panel-card p-4 font-dm text-xs text-[#1B4332]/75">
                <p className="panel-eyebrow mb-2">Llegaron después del corte · no cuentan</p>
                <ul className="space-y-1">
                  {nuevas.map(n => (
                    <li key={n.clave} className="truncate">
                      <CodigoTour slug={n.slug} className="text-[10px] mr-1" />{diaCorto(n.fecha)} · {n.tour} · {n.reserva.cliente} · <span className="font-mono text-[10px] text-[#1B4332]/45">{n.reserva.folio}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-[#1B4332]/55">Para sumarlos, rehaz el corte (toma las reservas de hoy).</p>
              </div>
            )}
          </section>

          <aside className="lg:sticky lg:top-6 space-y-3">
            <Resultados r={resumen} />
            <div className="grid grid-cols-2 gap-2">
              {/* El corte se hace cuando terminó la semana (lote 7, 10 nov 2026). */}
              <button onClick={() => guardar(true)} disabled={!!guardando || cargando || !puedeCerrar} className={`${BTN} col-span-2`}
                title={puedeCerrar ? undefined : "El corte se hace cuando termina la semana"}>
                {guardando === "corte" ? <Loader2 size={13} className="animate-spin" /> : <Scissors size={13} />}
                {cerrado ? "Rehacer corte" : "Hacer corte"}
              </button>
              {!puedeCerrar && (
                <p className="col-span-2 font-dm text-[11px] text-[#1B4332]/55">
                  La semana termina el {diaCorto(domingoDe(semana))}: el corte se hace a partir del lunes. Mientras, guarda los costos.
                </p>
              )}
              <button onClick={() => guardar(false)} disabled={!!guardando || cargando} className={BTN_2}
                title={cerrado ? "El corte ya está hecho: guardar los costos lo actualiza" : "Guarda los costos sin hacer el corte"}>
                {guardando === "costos" ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                Guardar costos
              </button>
              <button onClick={() => { playClick(); imprimir(datos, resumen, sucio, diferencias); }} className={BTN_2}>
                <Printer size={13} /> Imprimir / PDF
              </button>
            </div>
          </aside>
        </div>
      )}

      <Historial filas={historial} actual={semana} onAbrir={irA} />

      {/* A la mano, abajo a la derecha: guardar mientras se escribe en una
          tarjeta lejos de la columna de resultados. */}
      {datos && sucio && (
        <div className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)]">
          {sucio && (
            <div className="panel-card shadow-lg flex items-center gap-3 pl-3 pr-2 py-2 font-dm text-xs text-[#7a4b0e]">
              <span>Cambios sin guardar <span className="text-[#1B4332]/40">· ⌘S</span></span>
              <button onClick={() => guardar(false)} disabled={!!guardando || cargando} className={BTN}>
                {guardando === "costos" ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                Guardar costos
              </button>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

// ── Piezas ──────────────────────────────────────────────────────────────────

/** «Lunes 19 de octubre». */
function diaLargo(ymd: string): string {
  const t = new Date(`${ymd}T12:00:00Z`).toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  }).replace(",", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Las tarjetas por día, de lunes a domingo (Manolo, 20 oct 2026: «en lugar de
 * por nombre, hazlo por fecha»). Van los siete días: un día sin tours también
 * dice algo. La API las manda en orden de día y, el mismo día, por cliente.
 */
function porDia(lunes: string, salidas: SalidaCorte[]): { fecha: string; salidas: SalidaCorte[] }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = addDaysYMD(lunes, i);
    return { fecha, salidas: salidas.filter(x => x.fecha === fecha) };
  });
}

/**
 * El día y, a la derecha, lo que costaron sus tours que entran al corte. Una
 * cuenta junta de varios días le carga a cada uno su parte.
 */
function GrupoDia({ fecha, salidas, partes, children }: {
  fecha: string; salidas: SalidaCorte[];
  partes: Record<string, ResultadoTarjeta>;
  children: ReactNode;
}) {
  if (salidas.length === 0) {
    return <p className="px-1 pt-2 font-dm text-xs text-[#1B4332]/40">{diaLargo(fecha)} · sin tours</p>;
  }
  const entran = salidas.filter(s => partes[s.clave]?.incluida);
  const cobrado = entran.reduce((t, s) => t + partes[s.clave].ventas, 0);
  const costos = entran.reduce((t, s) => t + partes[s.clave].costos, 0);
  return (
    <div className="space-y-2 pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-1">
        <p className="font-cormorant text-[#1B4332] text-lg font-light leading-tight">{diaLargo(fecha)}</p>
        <p className="font-dm text-[11px] text-[#1B4332]/55">
          {salidas.length} reserva{salidas.length === 1 ? "" : "s"} · cobrado <span className="panel-cifra text-[#1B4332]">{fmx(cobrado)}</span> · costos <span className="panel-cifra text-[#1B4332]">{fmx(costos)}</span>
        </p>
      </div>
      {children}
    </div>
  );
}

function Estado({ sucio, guardado }: { sucio: boolean; guardado: Guardado | null }) {
  const [texto, tono] = sucio
    ? ["Cambios sin guardar", "bg-[#a86814]/10 text-[#7a4b0e]"]
    : guardado?.estado === "borrador"
      ? [`Costos guardados ${fechaGuardado(guardado.updatedAt)} por ${guardado.guardadoPor} · corte pendiente`, "bg-[#a86814]/10 text-[#7a4b0e]"]
      : guardado
        ? [`Corte hecho ${fechaGuardado(guardado.updatedAt)} por ${guardado.guardadoPor}`, "bg-[#2b845c]/10 text-[#1f6646]"]
        : ["Sin guardar", "bg-[#1B4332]/6 text-[#1B4332]/60"];
  return <span className={`font-dm text-[11px] px-2 py-1 rounded-sm ${tono}`}>{texto}</span>;
}

/** Un tour con el que se puede juntar una cuenta; `mismo`: mismo tour y mismo día. */
interface Candidato { s: SalidaCorte; mismo: boolean }

const BTN_MINI = "inline-flex items-center gap-1 px-2 py-1 rounded-sm border border-[#1B4332]/20 text-[#1B4332] hover:border-[#1B4332]/50 font-dm text-[11px] panel-pulsable panel-foco";

const unicos = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) === i);

/**
 * Una salida: un tour un día con sus reservas (las del mismo tour y día llegan
 * juntas solas desde el 11 dic 2026), o varios tours que compartieron
 * camioneta. Arriba qué tour es, quién fue y lo que pagó cada reserva (de
 * Cobros); abajo sus costos y lo que dejó.
 */
function TarjetaCuenta({ cuenta, c, partes, candidatos, recalculada, heredada, onCambio, onJuntar, onSeparar }: {
  cuenta: CuentaCorte;
  /** La captura de la principal: la casilla y los costos de toda la cuenta. */
  c: CapturaSalida;
  /** Lo de cada tarjeta (lo cobrado, Stripe y hotel). */
  partes: Record<string, ResultadoTarjeta>;
  candidatos: Candidato[];
  /** Se juntó encima de costos ya escritos: avisar que se volvieron a calcular. */
  recalculada: boolean;
  /** Tomó los costos de su principal, que ya no está (lote 7). */
  heredada?: boolean;
  onCambio: (cambio: (c: CapturaSalida) => CapturaSalida) => void;
  onJuntar: (clave: string) => void;
  onSeparar: () => void;
}) {
  const [eligiendo, setEligiendo]       = useState(false);
  const ts       = cuenta.tarjetas;
  const junta    = ts.length > 1;
  const costos   = c.costos.reduce((t, x) => t + (x.monto || 0), 0);
  const deValles = ts.some(x => x.zona === "valles");
  // El grupo de cada reserva cuenta una vez aunque haga varios tours.
  const grupo: Record<string, number> = {};
  for (const t of ts) grupo[t.reserva.id] = Math.max(grupo[t.reserva.id] ?? 0, t.personas);
  const personas = Object.values(grupo).reduce((a, b) => a + b, 0);
  const cobrado  = ts.reduce((t, x) => t + (partes[x.clave]?.ventas ?? 0), 0);
  const stripe   = ts.reduce((t, x) => t + (partes[x.clave]?.comisionStripe ?? 0), 0);
  const hotel    = ts.reduce((t, x) => t + (partes[x.clave]?.hospedaje ?? 0), 0);
  const ganancia = cobrado - stripe - hotel - costos;

  const cambiarCosto = (i: number, parte: Partial<CostoCorte>) =>
    onCambio(x => ({ ...x, costos: x.costos.map((k, j) => (j === i ? { ...k, ...parte } : k)) }));
  const quitarCosto  = (i: number) =>
    onCambio(x => ({ ...x, costos: x.costos.filter((_, j) => j !== i) }));
  const agregarCosto = () =>
    onCambio(x => ({ ...x, costos: [...x.costos, { concepto: "", monto: 0 }] }));

  return (
    // La barra de color y el código de tres letras son los del Calendario (Manolo,
    // 20 oct 2026): el mismo tour se reconoce igual en las dos pantallas.
    <div data-clave={cuenta.clave} className={`panel-card overflow-hidden transition-opacity ${c.incluida ? "" : "opacity-55"}`}
      style={{ borderLeft: `3px solid ${colorDeTour(ts[0].slug)}` }}>
      {/* Qué tour es */}
      <div className="flex items-start gap-3 px-4 py-3 bg-[#FAFAF8] border-b border-[#1B4332]/8">
        <div className="flex-1 min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {junta && <Link2 size={14} className="text-[#1B4332]/60 shrink-0" aria-hidden="true" />}
            {ts.filter((t, i, xs) => xs.findIndex(x => x.tour === t.tour) === i).map((t, k) => (
              <span key={t.clave} className="inline-flex items-baseline gap-1.5">
                {k > 0 && <span className="text-[#1B4332]/35">+</span>}
                <CodigoTour slug={t.slug} className="text-xs" />
                <span className="font-dm text-sm text-[#1B4332] font-medium leading-snug">{t.tour}</span>
              </span>
            ))}
            {deValles && !ts.some(t => t.cargoValles) && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-[#a86814]/10 text-[#7a4b0e] font-dm text-[10px]">
                <MapPin size={10} aria-hidden="true" /> Ciudad Valles
              </span>
            )}
            {!junta && <SalidaZona s={ts[0]} />}
            {ts.some(t => t.trasCorte === "fuera") && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-[#C0392B]/10 text-[#9B2C1F] font-dm text-[10px]"
                title="Estaba al hacer el corte; después se canceló o cambió de fecha. Cuenta con lo que tenía; si rehaces el corte, sale.">
                Ya no está en reservas
              </span>
            )}
          </p>
          {/* El día ya lo dice el encabezado del grupo: aquí va QUIÉN. */}
          <p className="font-dm text-[11px] text-[#1B4332]/55">
            {junta
              ? <>{unicos(ts.map(t => t.fecha).sort()).map(diaCorto).join(", ")} · {personas} persona{personas === 1 ? "" : "s"}</>
              : <><span className="text-[#1B4332]/80">{ts[0].reserva.cliente}</span> · {personas} persona{personas === 1 ? "" : "s"} · <span className="font-mono text-[10px] text-[#1B4332]/45">{ts[0].reserva.folio}</span></>}
          </p>
          {!junta && <PrecioYSaldo r={ts[0].reserva} />}
          {!junta && <Pagos s={ts[0]} />}
        </div>
        {/* «No se operó» (11 dic 2026): el corte es solo de tours operados. */}
        <label className="flex items-center gap-1.5 shrink-0 font-dm text-[11px] text-[#1B4332]/70 cursor-pointer"
          title="Quítala si este tour no se operó: no entra en el corte (ni lo cobrado ni los costos)">
          <input type="checkbox" checked={c.incluida}
            onChange={e => { const v = e.target.checked; onCambio(x => ({ ...x, incluida: v })); }}
            className="w-4 h-4 accent-[#1B4332]" />
          {c.incluida ? "Se operó" : "No se operó"}
        </label>
      </div>

      {c.incluida && (
        <>
          {/* Quién va junto */}
          {junta && (
            <div className="px-4 pt-3">
              <p className="font-dm text-[11px] text-[#1B4332]/60 mb-1.5">Van juntos, con una sola cuenta de costos:</p>
              <ul className="space-y-1">
                {ts.map(t => (
                  <li key={t.clave} className="font-dm text-xs text-[#1B4332]/80">
                    <p className="truncate"><CodigoTour slug={t.slug} className="text-[10px] mr-1" />{t.reserva.cliente} · {t.tour} · {diaCorto(t.fecha)} · {t.personas} p.</p>
                    <PrecioYSaldo r={t.reserva} />
                    <Pagos s={t} />
                    {t.cargoValles && <p className="mt-0.5"><SalidaZona s={t} /></p>}
                  </li>
                ))}
              </ul>
              <button onClick={onSeparar} className={`${BTN_MINI} mt-2`} title="Si no fueron juntos: cada reserva lleva sus propios costos">
                <Unlink size={12} /> No fueron juntos: separar
              </button>
            </div>
          )}

          {/* Los costos */}
          <div className="p-4">
            <p className="panel-eyebrow mb-2">Costos de la salida</p>
            {recalculada && (
              <p className="font-dm text-[11px] text-[#7a4b0e] mb-2">
                Al juntarlos, los costos se calcularon de nuevo para todos. Revisa si habías escrito alguno.
              </p>
            )}
            {heredada && (
              <p className="font-dm text-[11px] text-[#7a4b0e] mb-2">
                El tour donde estaban los costos de esta cuenta ya no está (se canceló o cambió de fecha): sus costos pasaron aquí. Revísalos y guarda.
              </p>
            )}
            {deValles && (
              <p className="font-dm text-[11px] text-[#7a4b0e] mb-2">
                Viene de Ciudad Valles: revisa transporte y gasolina, que no son los de Xilitla.
              </p>
            )}
            {c.costos.length === 0 && (
              <p className="font-dm text-[11px] text-[#1B4332]/45 mb-2">
                Este tour no tiene costos guardados. Escríbelos aquí.
              </p>
            )}
            <div className="space-y-1.5">
              {c.costos.map((x, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <input value={x.concepto} placeholder="¿En qué se gastó?" aria-label="Concepto"
                    onChange={e => cambiarCosto(i, { concepto: e.target.value })}
                    className={`${INPUT} flex-1 min-w-0`} />
                  <div className="relative w-24 shrink-0">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[#1B4332]/40 text-xs font-dm">$</span>
                    <input inputMode="numeric" value={x.monto ? String(x.monto) : ""} placeholder="0" aria-label="Monto"
                      onChange={e => cambiarCosto(i, { monto: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                      className={`${INPUT} w-full pl-5 text-right panel-cifra`} />
                  </div>
                  <button onClick={() => quitarCosto(i)} aria-label="Quitar costo"
                    className="p-1.5 text-[#1B4332]/35 hover:text-[#b8413f] panel-foco">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button onClick={agregarCosto}
              className="mt-2 inline-flex items-center gap-1 font-dm text-[11px] text-[#1B4332]/65 hover:text-[#1B4332] panel-foco">
              <Plus size={13} /> Agregar costo
            </button>
          </div>

          {/* Lo que dejó la salida y juntar con otro */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[#1B4332]/8">
            <span className="font-dm text-xs text-[#1B4332]/60 panel-cifra">
              Cobrado {fmx(cobrado)}
              {stripe > 0 && <> − Stripe {fmx(stripe)}</>}
              {hotel > 0 && <> − hotel {fmx(hotel)}</>}
              {" "}− costos {fmx(costos)} = <b className={`font-medium text-sm ${ganancia < 0 ? "text-[#b8413f]" : "text-[#1B4332]"}`}>ganancia {fmx(ganancia)}</b>
            </span>
            <button onClick={() => { playClick(); setEligiendo(v => !v); }} aria-expanded={eligiendo} className={BTN_MINI}>
              <Link2 size={12} /> Juntar con otro tour
            </button>
          </div>

          {eligiendo && (
            <ElegirJunta candidatos={candidatos}
              onElegir={clave => { setEligiendo(false); onJuntar(clave); }}
              onCancelar={() => { playClick(); setEligiendo(false); }} />
          )}
        </>
      )}
    </div>
  );
}

/** La lista para juntar con cualquier otro tour de la semana; los del mismo día y tour, arriba. */
function ElegirJunta({ candidatos, onElegir, onCancelar }: {
  candidatos: Candidato[]; onElegir: (clave: string) => void; onCancelar: () => void;
}) {
  return (
    <div className="mx-4 mb-4 p-3 rounded-sm border border-[#1B4332]/15 bg-[#FAFAF8]">
      <p className="font-dm text-xs text-[#1B4332] mb-2">¿Con cuál tour compartió camioneta, guía o gasolina?</p>
      {candidatos.length === 0 ? (
        <p className="font-dm text-[11px] text-[#1B4332]/50">No hay otros tours esta semana.</p>
      ) : (
        <ul className="space-y-1">
          {candidatos.map(x => (
            <li key={x.s.clave}>
              <button onClick={() => onElegir(x.s.clave)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm border border-transparent hover:border-[#1B4332]/15 hover:bg-white text-left font-dm text-xs text-[#1B4332] panel-foco">
                <CodigoTour slug={x.s.slug} className="text-[10px] shrink-0" />
                <span className="flex-1 min-w-0 truncate">{x.s.tour} · {diaCorto(x.s.fecha)} · {x.s.reserva.cliente}</span>
                {x.mismo && (
                  <span className="shrink-0 px-1.5 py-0.5 rounded-sm bg-[#2b845c]/10 text-[#1f6646] text-[10px]">mismo tour y día</span>
                )}
                <span className="shrink-0 text-[#1B4332]/45">Juntar →</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button onClick={onCancelar} className={`${BTN_MINI} mt-2`}>Cancelar</button>
    </div>
  );
}

/** En el lugar de un tour que va junto con otro: dónde quedaron sus costos. */
/**
 * Debajo del cliente: lo que se registró de este tour y si falta cobrar
 * (Manolo, 20 oct 2026). El saldo es de la reserva entera: con varios tours,
 * sale igual en cada uno de sus tours.
 */
function PrecioYSaldo({ r }: { r: ReservaCorte }) {
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-dm text-[11px] text-[#1B4332]/60">
      <span>Tour registrado <b className="panel-cifra font-medium text-[#1B4332]/85">{fmx(r.precioTour)}</b></span>
      {r.totalReserva !== r.precioTour && (
        <span>· reserva <span className="panel-cifra">{fmx(r.totalReserva)}</span></span>
      )}
      {r.saldo > 0
        ? <span className="px-1.5 py-0.5 rounded-sm bg-[#C0392B]/10 text-[#9B2C1F] font-medium">Falta cobrar <span className="panel-cifra">{fmx(r.saldo)}</span></span>
        : <span className="px-1.5 py-0.5 rounded-sm bg-[#1B4332]/8 text-[#1B4332]/75">Pagada completa</span>}
    </p>
  );
}

/** «12 nov». */
const diaMes = (ymd: string) => diaCorto(ymd).split(" ").slice(1).join(" ");

/**
 * Lo que pagó la reserva según Cobros (11 dic 2026): cuánto le toca a este
 * tour y cada pago con su día y su método. Con varios tours, los pagos son de
 * la reserva entera y aquí va solo su parte.
 */
function Pagos({ s }: { s: SalidaCorte }) {
  const r = s.reserva;
  const pagos: PagoCorte[] = r.pagos ?? [];
  const parte = r.tours > 1 || s.hospedaje > 0;
  const tarde = Math.max(0, (s.ventasAhora ?? s.ventas) - s.ventas);
  return (
    <div className="mt-1 font-dm text-[11px] text-[#1B4332]/65">
      <p>
        <span className="text-[#1B4332]/80">Pagó </span>
        <b className="panel-cifra font-medium text-[#1B4332]">{fmx(s.ventas)}</b>
        {parte && <span className="text-[#1B4332]/45"> (su parte{s.hospedaje > 0 ? `, con ${fmx(s.hospedaje)} de hotel` : ""}; la reserva pagó {fmx(r.cobradoReserva)})</span>}
      </p>
      {pagos.length > 0 ? (
        <p className="flex flex-wrap gap-x-2 gap-y-0.5">
          {pagos.map((p, i) => (
            <span key={i} className="panel-cifra">
              {diaMes(p.fecha)} · {p.metodo === "sin desglose" ? "sin desglose" : etiquetaMetodo(p.metodo)} {fmx(p.monto)}{i < pagos.length - 1 ? " ·" : ""}
            </span>
          ))}
        </p>
      ) : (
        <p className="text-[#9B2C1F]">Sin pagos registrados en Cobros.</p>
      )}
      {tarde > 0 && (
        <p className="text-[#7a4b0e]">Llegó {fmx(tarde)} después del corte: no cuenta hasta rehacerlo.</p>
      )}
    </div>
  );
}

/**
 * La Ruta Surrealista cuesta $400 más desde Ciudad Valles (Manolo, 20 oct
 * 2026): la tarjeta dice de dónde salió y si ese traslado se cobró. Si la
 * reserva no lo dice, enseña su hospedaje para decidirlo a ojo.
 */
function SalidaZona({ s }: { s: SalidaCorte }) {
  const z = s.cargoValles;
  if (!z) return null;
  const base = "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-dm text-[10px]";
  if (z.salida === "valles") {
    return (
      <span className={`${base} ${z.cobrado > 0 ? "bg-[#a86814]/10 text-[#7a4b0e]" : "bg-[#C0392B]/10 text-[#9B2C1F] font-medium"}`}>
        <MapPin size={10} aria-hidden="true" /> Salió de Ciudad Valles · {z.cobrado > 0 ? `traslado cobrado ${fmx(z.cobrado)}` : `no se cobró el traslado (${fmx(z.cargo)})`}
      </span>
    );
  }
  if (z.salida === "xilitla") {
    return (
      <span className={`${base} bg-[#1B4332]/8 text-[#1B4332]/75`}>
        <MapPin size={10} aria-hidden="true" /> Salió de Xilitla{z.cobrado > 0 ? ` · ojo: trae ${fmx(z.cobrado)} de traslado de Valles` : ""}
      </span>
    );
  }
  return (
    <span className={`${base} bg-[#C0392B]/10 text-[#9B2C1F]`}>
      <MapPin size={10} aria-hidden="true" /> ¿Xilitla o Valles? {z.hospedaje ? `Hospedaje: ${z.hospedaje}` : "No se anotó"}
    </span>
  );
}

function AvisoJunta({ s, cabeza, onIrA }: { s: SalidaCorte; cabeza: SalidaCorte; onIrA: (clave: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-sm border border-dashed border-[#1B4332]/25 font-dm text-xs text-[#1B4332]/65">
      <Link2 size={13} className="shrink-0" aria-hidden="true" />
      <span className="flex-1 min-w-[180px]">
        <CodigoTour slug={s.slug} className="text-[10px] mr-1" />{s.tour} · {s.reserva.cliente}. Va junto con <b className="font-medium text-[#1B4332]">{cabeza.reserva.cliente}</b> ({diaCorto(cabeza.fecha)}): sus costos están en esa tarjeta.
      </span>
      <button onClick={() => onIrA(cabeza.clave)} className={BTN_MINI}>Ver</button>
    </div>
  );
}

/** Un renglón de «La semana»: texto, nota chica y cifra. */
function Renglon({ fila, texto, nota, valor, fuerte }: { fila: string; texto: string; nota?: string; valor: number; fuerte?: boolean }) {
  return (
    <div className={`${fila} py-0.5`}>
      <span className="text-sm">{texto}{nota && <span className="text-[11px] text-[#1B4332]/45"> ({nota})</span>}</span>
      <span className={`panel-cifra text-sm whitespace-nowrap shrink-0 ${fuerte ? "font-medium" : ""} ${valor < 0 ? "text-[#b8413f]" : ""}`}>{fmx(valor)}</span>
    </div>
  );
}

/**
 * «La semana»: el estado de resultados, sin socios (11 dic 2026). Lo cobrado
 * sale de los pagos de las reservas de los tours operados; menos Stripe y el
 * hotel queda lo real; menos los costos de las salidas, la ganancia.
 */
function Resultados({ r }: { r: ResumenCorte }) {
  const fila = "flex items-baseline justify-between gap-3";
  return (
    <div className="panel-card p-4 font-dm text-[#1B4332]">
      <p className="panel-eyebrow mb-1">La semana</p>

      <Bloque icono={Wallet} titulo="Lo cobrado" color={C_COBRADO} total={r.ventas}>
        <p className="text-[11px] text-[#1B4332]/55">
          Lo que pagaron las reservas de los tours operados, según Cobros
          {r.ventasStripe > 0 && <> · {fmx(r.ventasStripe)} por Stripe</>}.
        </p>
        {r.porCobrar > 0 && (
          <p className="mt-1 text-[11px] text-[#9B2C1F]">Falta por cobrar de estas reservas: <span className="panel-cifra">{fmx(r.porCobrar)}</span></p>
        )}
        {r.pagosTardios > 0 && (
          <p className="mt-1 flex gap-1.5 text-[11px] leading-snug text-[#7a4b0e]">
            <AlertTriangle size={13} className="shrink-0 mt-px" aria-hidden="true" />
            Llegaron {fmx(r.pagosTardios)} después de hacer el corte. Rehazlo para que cuenten.
          </p>
        )}
      </Bloque>

      <Bloque icono={Percent} titulo="Comisiones y hotel" color={C_COMISION}>
        {r.comisionStripe > 0 && <Renglon fila={fila} texto="− Stripe" nota="3.6 % + IVA" valor={r.comisionStripe} />}
        {r.hospedaje > 0 && <Renglon fila={fila} texto="− Hotel" nota="se le paga al hotel" valor={r.hospedaje} />}
        {r.comisionStripe + r.hospedaje === 0 && (
          <p className="text-[11px] text-[#1B4332]/50">Nada esta semana.</p>
        )}
      </Bloque>
      <Total icono={PiggyBank} texto="Lo que queda real" nota="lo cobrado menos Stripe y hotel" valor={r.quedaReal} color={C_QUEDA} />

      <Bloque icono={Truck} titulo="Costos operativos" color={C_COSTOS} total={r.costos}>
        <p className="text-[11px] text-[#1B4332]/55">
          {r.salidas.length} salida{r.salidas.length === 1 ? "" : "s"}: guía, gasolina, entradas, comida…
        </p>
      </Bloque>
      <Total icono={TrendingUp} texto="Ganancia de la semana" nota={`lo que queda real menos costos · margen ${r.margen} %`} valor={r.utilidad} color={C_QUEDA} grande />
      {r.ventas > 0 && (
        <p className="mt-1.5 px-3 text-[11px] leading-relaxed text-[#1B4332]/60 panel-cifra">
          Cobrado {fmx(r.ventas)}
          {r.comisionStripe > 0 && <> − Stripe {fmx(r.comisionStripe)}</>}
          {r.hospedaje > 0 && <> − hotel {fmx(r.hospedaje)}</>}
          {" "}− costos {fmx(r.costos)} = <strong>{fmx(r.utilidad)}</strong>
        </p>
      )}

      <p className="mt-3 text-[11px] text-[#1B4332]/45">
        {r.tarjetas} reserva{r.tarjetas === 1 ? "" : "s"} en el corte
        {r.salidas.length < r.tarjetas && <> · en {r.salidas.length} salida{r.salidas.length === 1 ? "" : "s"}</>}
      </p>
    </div>
  );
}

/** Los colores de «La semana»: verde de lo que entra y queda, ámbar de comisiones, rojo de costos. */
const C_COBRADO  = "#1B4332";
const C_COMISION = "#a86814";
const C_QUEDA    = "#2b845c";
const C_COSTOS   = "#b8413f";

/** Un paso de «La semana»: su ícono y su color, para distinguirlo de un vistazo. */
function Bloque({ icono: Icono, titulo, color, total, children }: {
  icono: LucideIcon; titulo: string; color: string; total?: number; children: ReactNode;
}) {
  return (
    <section className="mt-3 rounded-md border p-3" style={{ borderColor: `${color}33`, backgroundColor: `${color}0a` }}>
      <div className="flex items-center gap-2 mb-2">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${color}1f`, color }}>
          <Icono size={13} aria-hidden="true" />
        </span>
        <span className="flex-1 text-[10px] font-medium uppercase tracking-[1.5px]" style={{ color }}>{titulo}</span>
        {total !== undefined && <span className="panel-cifra text-sm font-medium" style={{ color }}>{fmx(total)}</span>}
      </div>
      {children}
    </section>
  );
}

/** El resultado entre dos pasos: «= Lo que queda real», «= Ganancia». */
function Total({ icono: Icono, texto, nota, valor, color, grande }: {
  icono: LucideIcon; texto: string; nota: string; valor: number; color: string; grande?: boolean;
}) {
  const tinta = valor < 0 ? C_COSTOS : color;
  return (
    <div className="mt-3 flex items-center gap-2 rounded-md px-3 py-2.5" style={{ backgroundColor: `${tinta}14`, color: tinta }}>
      <Icono size={grande ? 18 : 16} className="shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0 leading-tight">
        <p className="text-sm font-medium">= {texto}</p>
        <p className="text-[10px] opacity-75">{nota}</p>
      </div>
      <span className={`panel-cifra font-cormorant leading-none ${grande ? "text-3xl" : "text-2xl"}`}>{fmx(valor)}</span>
    </div>
  );
}

function Historial({ filas, actual, onAbrir }: {
  filas: FilaHistorial[]; actual: string; onAbrir: (lunes: string) => void;
}) {
  if (filas.length === 0) return null;
  return (
    <section className="mt-10">
      <p className="panel-eyebrow mb-2">Cortes y borradores</p>
      <div className="sm:panel-card sm:overflow-hidden">
        <table className="panel-tabla panel-tabla-movil w-full font-dm text-xs text-[#1B4332]">
          <thead>
            <tr>
              <th className="text-left">Semana</th>
              <th className="text-right">Cobrado</th>
              <th className="text-right">Costos</th>
              <th className="text-right">Ganancia</th>
              <th className="text-right">Margen</th>
              <th className="text-left">Guardado</th>
            </tr>
          </thead>
          <tbody>
            {filas.map(f => (
              <tr key={f.semana} onClick={() => onAbrir(f.semana)}
                className={`cursor-pointer ${f.semana === actual ? "bg-[#1B4332]/[0.04]" : ""}`}>
                <td>
                  <button onClick={e => { e.stopPropagation(); onAbrir(f.semana); }}
                    className="font-medium hover:underline panel-foco text-left">
                    {etiquetaSemana(f.semana)}
                  </button>
                  {f.estado === "borrador" && (
                    <span className="ml-2 px-1.5 py-0.5 rounded-sm bg-[#a86814]/10 text-[#7a4b0e] text-[10px]">Borrador</span>
                  )}
                  {f.conReparto && (
                    <span className="ml-2 px-1.5 py-0.5 rounded-sm bg-[#1B4332]/6 text-[#1B4332]/60 text-[10px]" title="Se liquidó con el reparto 50/50 anterior">50/50</span>
                  )}
                </td>
                <td data-etiqueta="Cobrado" className="text-right panel-cifra">{fmx(f.ventas)}</td>
                <td data-etiqueta="Costos" className="text-right panel-cifra">{fmx(f.costos)}</td>
                <td data-etiqueta="Ganancia" className={`text-right panel-cifra font-medium ${f.utilidad < 0 ? "text-[#b8413f]" : ""}`}>
                  {fmx(f.utilidad)}
                </td>
                <td data-etiqueta="Margen" className="text-right panel-cifra">{f.ventas > 0 ? `${Math.round((f.utilidad / f.ventas) * 100)} %` : "—"}</td>
                <td data-etiqueta="Guardado" className="text-[#1B4332]/55">
                  {f.guardadoPor} · {fechaGuardado(f.updatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** «Hotel $1,200 → $1,500 · Ganancia …» (lote 7). */
function textoDiferencias(ds: DiferenciaCorte[]): string {
  const v = (d: DiferenciaCorte, n: number) => (d.pesos ? fmx(n) : String(n));
  return ds.map(d => `${d.que} ${v(d, d.antes)} → ${v(d, d.ahora)}`).join(" · ");
}

// ── La hoja para imprimir / guardar como PDF ────────────────────────────────

const esc = (t: string) =>
  t.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] as string));

/** El código de tres letras de cada tour, en su color (como en el Calendario). */
const codigos = (slugs: string[] = []) =>
  slugs.map(sl => `<b style="color:${colorDeTour(sl)}">${esc(codigoDeTour(sl))}</b>`).join(" ");

function imprimir(d: Semana, r: ResumenCorte, sucio: boolean, diferencias: DiferenciaCorte[] = []) {
  const win = window.open("", "_blank");
  if (!win) {
    alert("El navegador bloqueó la ventana. Permite ventanas emergentes para imprimir.");
    return;
  }
  // 🔴 Si las cifras ya no son las que se guardaron, la hoja lo dice (lote 7).
  const sello = d.guardado && !sucio
    ? `${d.guardado.estado === "borrador" ? "Borrador: costos guardados" : "Corte hecho"} por ${esc(d.guardado.guardadoPor)} · ${esc(fechaGuardado(d.guardado.updatedAt))}`
      + (diferencias.length ? ` · <b style="color:#b8413f">RECALCULADO</b>: no son las cifras que se guardaron (${esc(textoDiferencias(diferencias))})` : "")
    : "Vista previa · sin guardar";

  const conHotel = r.hospedaje > 0;
  const filas = r.salidas.map(s => `
    <tr>
      <td>${esc((s.dias ?? [s.fecha]).map(diaCorto).join(", "))}</td>
      <td>${codigos(s.slugs)} ${esc(s.tour)}</td>
      <td>${esc(s.folio)} · ${esc(s.cliente)}${s.zona === "valles" ? " · Cd. Valles" : ""}</td>
      <td class="n">${s.personas}</td>
      <td class="n">${fmx(s.ventas)}</td>
      ${conHotel ? `<td class="n">${fmx(s.hospedaje)}</td>` : ""}
      <td class="n">${fmx(s.costos)}</td>
      <td class="n${s.ventas - s.comisionStripe - s.hospedaje - s.costos < 0 ? " neg" : ""}">${fmx(s.ventas - s.comisionStripe - s.hospedaje - s.costos)}</td>
    </tr>`).join("");

  const desglose = r.salidas.filter(s => s.detalleCostos.length > 0).map(s => `
    <div class="bloque">
      <h3>${codigos(s.slugs)} ${esc(s.tour)} <span>· ${esc((s.dias ?? [s.fecha]).map(diaCorto).join(", "))} · ${esc(s.cliente)} (${esc(s.folio)})</span></h3>
      ${s.detalleCostos.map(c => `<div class="linea"><span>${esc(c.concepto || "Sin concepto")}</span><span>${fmx(c.monto)}</span></div>`).join("")}
      <div class="linea total"><span>Total</span><span>${fmx(s.costos)}</span></div>
    </div>`).join("");

  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/>
<title>Corte semanal ${esc(etiquetaSemana(d.semana))}</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet">
<style>
@page{size:A4 portrait;margin:14mm;}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
body{margin:0;padding:24px;font-family:'DM Sans',system-ui,sans-serif;color:#16362a;font-size:12px;}
@media print{body{padding:0;}}
h1{font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:28px;margin:0;}
h2{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:rgba(22,54,42,.55);font-weight:500;margin:22px 0 8px;}
h3{font-size:12px;font-weight:500;margin:0 0 4px;} h3 span{font-weight:400;color:rgba(22,54,42,.55);}
.sub{color:rgba(22,54,42,.6);margin-top:4px;}
.er{max-width:360px;border:1px solid rgba(27,67,50,.15);border-radius:8px;padding:14px 16px;margin-top:18px;}
.fila{display:flex;justify-content:space-between;padding:3px 0;font-variant-numeric:tabular-nums;}
.fila.util{border-top:1px solid rgba(27,67,50,.2);margin-top:6px;padding-top:8px;font-weight:500;font-size:15px;}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;}
th{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:rgba(22,54,42,.6);font-weight:500;text-align:left;padding:6px 8px;border-bottom:1px solid rgba(27,67,50,.2);}
td{padding:6px 8px;border-bottom:1px solid rgba(27,67,50,.08);}
.n{text-align:right;} th.n{text-align:right;} .neg{color:#b8413f;}
tfoot td{font-weight:500;border-top:1px solid rgba(27,67,50,.2);border-bottom:0;}
.desglose{columns:2;column-gap:24px;}
.bloque{break-inside:avoid;margin-bottom:12px;}
.linea{display:flex;justify-content:space-between;padding:2px 0;color:rgba(22,54,42,.8);font-variant-numeric:tabular-nums;}
.linea.total{border-top:1px dashed rgba(27,67,50,.25);margin-top:2px;color:#16362a;font-weight:500;}
.pie{margin-top:28px;color:rgba(22,54,42,.45);font-size:10px;}
</style></head><body>
<h1>Corte semanal</h1>
<div class="sub">Huasteca Potosina Tours · Semana del ${esc(etiquetaSemana(d.semana))} · ${sello}</div>

<div class="er">
  <div class="fila"><span>Cobrado</span><span><b>${fmx(r.ventas)}</b></span></div>
  ${r.comisionStripe > 0 ? `<div class="fila"><span>− Stripe (3.6 % + IVA)</span><span>${fmx(r.comisionStripe)}</span></div>` : ""}
  ${r.hospedaje > 0 ? `<div class="fila"><span>− Hotel</span><span>${fmx(r.hospedaje)}</span></div>` : ""}
  <div class="fila util" style="color:${C_QUEDA}"><span>= Lo que queda real</span><span>${fmx(r.quedaReal)}</span></div>
  <div class="fila"><span>− Costos operativos</span><span>${fmx(r.costos)}</span></div>
  <div class="fila util" style="color:${r.utilidad < 0 ? C_COSTOS : C_QUEDA}"><span>= Ganancia (${r.margen} %)</span><span>${fmx(r.utilidad)}</span></div>
  ${r.porCobrar > 0 ? `<div class="fila" style="color:#9B2C1F;font-size:11px"><span>Falta por cobrar de estas reservas</span><span>${fmx(r.porCobrar)}</span></div>` : ""}
</div>

<h2>Salidas · ${r.salidas.length}${r.tarjetas > r.salidas.length ? ` (${r.tarjetas} reservas)` : ""}</h2>
${r.salidas.length ? `<table>
  <thead><tr><th>Día</th><th>Tour</th><th>Reservas</th><th class="n">Personas</th><th class="n">Cobrado</th>${conHotel ? `<th class="n">Hotel</th>` : ""}<th class="n">Costos</th><th class="n">Ganancia</th></tr></thead>
  <tbody>${filas}</tbody>
  <tfoot><tr><td colspan="4">Total</td><td class="n">${fmx(r.ventas)}</td>${conHotel ? `<td class="n">${fmx(r.hospedaje)}</td>` : ""}<td class="n">${fmx(r.costos)}</td><td class="n">${fmx(r.utilidad)}</td></tr></tfoot>
</table>` : `<p class="sub">No hubo tours operados en el corte.</p>`}

${desglose ? `<h2>Desglose de costos</h2><div class="desglose">${desglose}</div>` : ""}

<div class="pie">Impreso el ${esc(new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City" }))}</div>
</body></html>`);
  win.document.close();
  // Un respiro para que carguen las fuentes antes del diálogo de impresión.
  setTimeout(() => win.print(), 800);
}
