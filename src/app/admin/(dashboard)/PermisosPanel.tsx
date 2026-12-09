"use client";
import { useState } from "react";
import { Check, Eye, EyeOff, KeyRound, Loader2, Lock, UserPlus, X } from "lucide-react";
import { ETIQUETA_ROL, GRUPOS_MENU, PESTANAS, SECCION_SOLO_DUENO, SECCIONES_POR_ROL, type RolAdmin, type SeccionAdmin } from "@/lib/admin/usuarios";
import { playClick, playError, playSuccess } from "@/lib/admin/sfx";

export interface PersonaPermisos {
  user: string; nombre: string; rol: RolAdmin; secciones: SeccionAdmin[];
  /** Creada desde aquí (8 dic 2026): se le cambia la contraseña y se le quita el acceso aquí mismo. */
  creado?: boolean;
  activo?: boolean;
}

/** Largo mínimo de la contraseña (el servidor lo vuelve a revisar: `usuariosPanel.ts`). */
const CLAVE_MINIMA = 10;
/** Los tipos de acceso que se pueden dar, con lo que significan en una línea. */
const TIPOS: { rol: RolAdmin; nota: string }[] = [
  { rol: "operacion", nota: "Atiende, cotiza, reserva y cobra. No ve costos ni ganancias." },
  { rol: "socio",     nota: "Además ve ventas, cortes, costos y rentabilidad." },
  { rol: "guia",      nota: "Solo sus salidas del día. No ve dinero ni clientes." },
];
const campo = "w-full rounded-sm border border-[#1B4332]/20 bg-white px-3 py-2 font-dm text-sm text-[#1B4332] placeholder:text-[#1B4332]/30 panel-foco";
const etiqueta = "block font-dm text-[10px] uppercase tracking-[0.14em] text-[#1B4332]/50 mb-1";
const sinInicio = (xs: SeccionAdmin[]) => xs.filter(s => s !== SECCION_SOLO_DUENO);

/** Un campo de contraseña con el ojo para verla: Manolo la teclea y la dicta. */
function CampoClave({ valor, onChange, id }: { valor: string; onChange: (v: string) => void; id: string }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={ver ? "text" : "password"} value={valor} onChange={e => onChange(e.target.value)}
        autoComplete="new-password" minLength={CLAVE_MINIMA} maxLength={72} className={`${campo} pr-10`}
        placeholder={`Mínimo ${CLAVE_MINIMA} caracteres`} />
      <button type="button" onClick={() => setVer(v => !v)} aria-label={ver ? "Ocultar contraseña" : "Ver contraseña"}
        className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-[#1B4332]/45 hover:text-[#1B4332] panel-foco rounded-sm">
        {ver ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

// Sin «Hoy»: solo trae Inicio, que es del dueño.
const GRUPOS = GRUPOS_MENU.filter(g => PESTANAS.some(p => p.grupo === g && p.seccion !== SECCION_SOLO_DUENO));

/**
 * «¿Quién ve qué?» (Manolo, 20 oct 2026): qué pestañas ve cada persona del
 * panel. Un toque prende o apaga una pestaña y se guarda al momento; esa
 * persona lo nota en su siguiente clic. Inicio no aparece: es solo de Manolo,
 * y desde aquí se decide lo de los demás.
 */
export function PermisosPanel({ personas: iniciales }: { personas: PersonaPermisos[] }) {
  const [personas, setPersonas] = useState(iniciales);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [msj, setMsj] = useState<{ user: string; texto: string; error?: boolean } | null>(null);

  // ── Crear a alguien (8 dic 2026) ──────────────────────────────────────────
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: "", user: "", password: "", rol: "operacion" as RolAdmin });
  const [nuevasSecciones, setNuevasSecciones] = useState<SeccionAdmin[]>(sinInicio(SECCIONES_POR_ROL.operacion));
  const [errorNuevo, setErrorNuevo] = useState("");
  // ── Contraseña nueva / acceso de alguien ya creado ────────────────────────
  const [claveDe, setClaveDe] = useState<string | null>(null);
  const [claveNueva, setClaveNueva] = useState("");

  function elegirRol(rol: RolAdmin) {
    setNuevo(n => ({ ...n, rol }));
    setNuevasSecciones(sinInicio(SECCIONES_POR_ROL[rol]));
  }

  async function llamar(method: "POST" | "PATCH", body: Record<string, unknown>): Promise<any> {
    const r = await fetch("/api/admin/usuarios", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null);
    if (!r.ok) throw new Error(d?.error || "No se pudo guardar");
    setPersonas(d.personas as PersonaPermisos[]);
    return d;
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setErrorNuevo("");
    if (nuevo.password.length < CLAVE_MINIMA) { setErrorNuevo(`La contraseña lleva al menos ${CLAVE_MINIMA} caracteres.`); playError(); return; }
    if (nuevasSecciones.length === 0) { setErrorNuevo("Elige al menos una pestaña."); playError(); return; }
    setGuardando("nuevo");
    try {
      const d = await llamar("POST", { ...nuevo, secciones: nuevasSecciones });
      playSuccess();
      setMsj({ user: d.user, texto: "Usuario creado. Ya puede entrar con su usuario y contraseña." });
      setCreando(false);
      setNuevo({ nombre: "", user: "", password: "", rol: "operacion" });
      setNuevasSecciones(sinInicio(SECCIONES_POR_ROL.operacion));
    } catch (err: any) {
      playError();
      setErrorNuevo(err.message);
    } finally {
      setGuardando(null);
    }
  }

  async function guardarClave(p: PersonaPermisos) {
    if (claveNueva.length < CLAVE_MINIMA) { playError(); setMsj({ user: p.user, texto: `La contraseña lleva al menos ${CLAVE_MINIMA} caracteres.`, error: true }); return; }
    setGuardando(`${p.user}|clave`);
    try {
      await llamar("PATCH", { user: p.user, password: claveNueva });
      playSuccess();
      setClaveDe(null); setClaveNueva("");
      setMsj({ user: p.user, texto: "Contraseña cambiada. Tiene que volver a entrar con la nueva." });
    } catch (err: any) {
      playError();
      setMsj({ user: p.user, texto: err.message, error: true });
    } finally {
      setGuardando(null);
    }
  }

  async function ponerAcceso(p: PersonaPermisos, activo: boolean) {
    playClick();
    setGuardando(`${p.user}|acceso`);
    try {
      await llamar("PATCH", { user: p.user, activo });
      playSuccess();
      setMsj({ user: p.user, texto: activo ? "Ya puede entrar otra vez." : "Ya no puede entrar. Su sesión se cierra en su siguiente clic." });
    } catch (err: any) {
      playError();
      setMsj({ user: p.user, texto: err.message, error: true });
    } finally {
      setGuardando(null);
    }
  }

  async function alternar(p: PersonaPermisos, seccion: SeccionAdmin) {
    const ve = p.secciones.includes(seccion);
    const nuevas = ve ? p.secciones.filter(s => s !== seccion) : [...p.secciones, seccion];
    if (nuevas.length === 0) {
      playError();
      setMsj({ user: p.user, texto: "Necesita ver al menos una pestaña.", error: true });
      return;
    }
    playClick();
    const clave = `${p.user}|${seccion}`;
    setGuardando(clave);
    // Se ve el cambio al instante; si no se guarda, vuelve como estaba.
    setPersonas(xs => xs.map(x => (x.user === p.user ? { ...x, secciones: nuevas } : x)));
    try {
      const r = await fetch("/api/admin/permisos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: p.user, secciones: nuevas }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw new Error(d?.error || "No se pudo guardar");
      setPersonas((d.personas as PersonaPermisos[]).filter(x => x.rol !== "dueno"));
      playSuccess();
      const nombre = PESTANAS.find(x => x.seccion === seccion)?.etiqueta ?? seccion;
      setMsj({ user: p.user, texto: ve ? `Ya no ve ${nombre}.` : `Ahora ve ${nombre}.` });
    } catch (e: any) {
      playError();
      setPersonas(xs => xs.map(x => (x.user === p.user ? p : x)));
      setMsj({ user: p.user, texto: e.message, error: true });
    } finally {
      setGuardando(null);
    }
  }

  return (
    <section className="panel-card p-5 mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="panel-eyebrow mb-1">Usuarios del panel: ¿quién ve qué?</p>
          <p className="font-dm text-xs text-[#1B4332]/55">
            Toca una pestaña para dársela o quitársela. Se guarda solo y lo nota en su siguiente clic.
            <span className="inline-flex items-center gap-1 ml-1"><Lock className="w-3 h-3" aria-hidden="true" /> Inicio solo lo ves tú.</span>
          </p>
        </div>
        {!creando && (
          <button type="button" onClick={() => { playClick(); setCreando(true); setErrorNuevo(""); }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-sm bg-[#1B4332] px-4 font-dm text-xs font-medium text-white hover:bg-[#16362a] panel-pulsable panel-foco">
            <UserPlus className="w-4 h-4" aria-hidden="true" /> Nuevo usuario
          </button>
        )}
      </div>

      {creando && (
        <form onSubmit={crear} className="mb-5 rounded-sm border border-[#1B4332]/25 bg-[#1B4332]/[0.03] p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-dm text-sm font-medium text-[#1B4332]">Nuevo usuario</p>
            <button type="button" onClick={() => setCreando(false)} aria-label="Cerrar" className="p-1.5 text-[#1B4332]/45 hover:text-[#1B4332] panel-foco rounded-sm"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="nu-nombre" className={etiqueta}>Nombre</label>
              <input id="nu-nombre" required minLength={2} maxLength={40} value={nuevo.nombre} autoComplete="off"
                onChange={e => setNuevo(n => ({ ...n, nombre: e.target.value }))} className={campo} placeholder="Como se verá en el panel" />
            </div>
            <div>
              <label htmlFor="nu-user" className={etiqueta}>Usuario</label>
              <input id="nu-user" required minLength={3} maxLength={30} value={nuevo.user} autoComplete="off" autoCapitalize="none" spellCheck={false}
                onChange={e => setNuevo(n => ({ ...n, user: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") }))} className={campo} placeholder="Con el que entra, sin espacios" />
            </div>
            <div>
              <label htmlFor="nu-clave" className={etiqueta}>Contraseña</label>
              <CampoClave id="nu-clave" valor={nuevo.password} onChange={v => setNuevo(n => ({ ...n, password: v }))} />
            </div>
          </div>

          <p className={`${etiqueta} mt-4`}>Tipo de acceso</p>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Tipo de acceso">
            {TIPOS.map(t => {
              const on = nuevo.rol === t.rol;
              return (
                <button key={t.rol} type="button" role="radio" aria-checked={on} onClick={() => elegirRol(t.rol)}
                  className={`rounded-sm border p-3 text-left panel-pulsable panel-foco ${on ? "border-[#1B4332] bg-white ring-1 ring-[#1B4332]" : "border-[#1B4332]/15 bg-white/60 hover:border-[#1B4332]/40"}`}>
                  <span className="block font-dm text-sm font-medium text-[#1B4332]">{ETIQUETA_ROL[t.rol]}</span>
                  <span className="block font-dm text-[11px] leading-snug text-[#1B4332]/55 mt-0.5">{t.nota}</span>
                </button>
              );
            })}
          </div>

          <p className={`${etiqueta} mt-4`}>Qué pestañas ve ({nuevasSecciones.length})</p>
          {GRUPOS.map(g => (
            <div key={g} className="mt-2">
              <p className="font-dm text-[10px] uppercase tracking-[0.14em] text-[#1B4332]/40 mb-1.5">{g}</p>
              <div className="flex flex-wrap gap-1.5">
                {PESTANAS.filter(x => x.grupo === g && x.seccion !== SECCION_SOLO_DUENO).map(x => {
                  const ve = nuevasSecciones.includes(x.seccion);
                  return (
                    <button key={x.seccion} type="button" role="switch" aria-checked={ve}
                      onClick={() => setNuevasSecciones(xs => (ve ? xs.filter(s => s !== x.seccion) : [...xs, x.seccion]))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm border font-dm text-xs transition-colors panel-pulsable panel-foco ${
                        ve ? "bg-[#1B4332] border-[#1B4332] text-white" : "bg-white border-[#1B4332]/20 text-[#1B4332]/55 hover:border-[#1B4332]/45"}`}>
                      {ve ? <Check className="w-3 h-3" /> : null}{x.etiqueta}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {errorNuevo && <p role="alert" className="mt-3 font-dm text-xs text-[#b8413f]">{errorNuevo}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={guardando === "nuevo"}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-sm bg-[#1B4332] px-5 font-dm text-xs font-medium text-white hover:bg-[#16362a] disabled:opacity-60 panel-pulsable panel-foco">
              {guardando === "nuevo" ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" aria-hidden="true" />} Crear usuario
            </button>
            <span className="font-dm text-[11px] text-[#1B4332]/50">La contraseña se guarda cifrada: nadie puede verla después, solo cambiarla.</span>
          </div>
        </form>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {personas.map(p => (
          <div key={p.user} className={`border rounded-sm p-4 ${p.creado && p.activo === false ? "border-[#b8413f]/25 bg-[#b8413f]/[0.03]" : "border-[#1B4332]/10"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-dm text-sm text-[#1B4332] font-medium">
                {p.nombre} <span className="text-[11px] font-normal text-[#1B4332]/45">· {ETIQUETA_ROL[p.rol]} · entra como «{p.user}»</span>
                {p.creado && p.activo === false && <span className="ml-2 rounded-sm bg-[#b8413f]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#b8413f]">Sin acceso</span>}
              </p>
              {p.creado ? (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={!!guardando} onClick={() => { playClick(); setClaveDe(claveDe === p.user ? null : p.user); setClaveNueva(""); }}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-sm border border-[#1B4332]/20 bg-white px-2.5 font-dm text-[11px] text-[#1B4332] hover:border-[#1B4332]/45 disabled:opacity-60 panel-pulsable panel-foco">
                    <KeyRound className="w-3 h-3" aria-hidden="true" /> Cambiar contraseña
                  </button>
                  <button type="button" disabled={!!guardando} onClick={() => ponerAcceso(p, p.activo === false)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-sm border bg-white px-2.5 font-dm text-[11px] disabled:opacity-60 panel-pulsable panel-foco ${
                      p.activo === false ? "border-[#1B4332]/20 text-[#1B4332] hover:border-[#1B4332]/45" : "border-[#b8413f]/30 text-[#b8413f] hover:border-[#b8413f]/60"}`}>
                    {guardando === `${p.user}|acceso` ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                    {p.activo === false ? "Devolver acceso" : "Quitar acceso"}
                  </button>
                </div>
              ) : (
                <span className="font-dm text-[10px] text-[#1B4332]/40">Su contraseña se cambia en Railway</span>
              )}
            </div>
            {claveDe === p.user && (
              <div className="mt-3 flex flex-wrap items-end gap-2 rounded-sm border border-[#1B4332]/15 bg-[#1B4332]/[0.03] p-3">
                <div className="min-w-[200px] flex-1">
                  <label htmlFor={`clave-${p.user}`} className={etiqueta}>Contraseña nueva de {p.nombre}</label>
                  <CampoClave id={`clave-${p.user}`} valor={claveNueva} onChange={setClaveNueva} />
                </div>
                <button type="button" disabled={!!guardando} onClick={() => guardarClave(p)}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-sm bg-[#1B4332] px-4 font-dm text-xs font-medium text-white hover:bg-[#16362a] disabled:opacity-60 panel-pulsable panel-foco">
                  {guardando === `${p.user}|clave` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Guardar
                </button>
              </div>
            )}
            {GRUPOS.map(g => {
              const pestanas = PESTANAS.filter(x => x.grupo === g && x.seccion !== SECCION_SOLO_DUENO);
              return (
                <div key={g} className="mt-3">
                  <p className="font-dm text-[10px] uppercase tracking-[0.14em] text-[#1B4332]/40 mb-1.5">{g}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {pestanas.map(x => {
                      const ve = p.secciones.includes(x.seccion);
                      const ocupado = guardando === `${p.user}|${x.seccion}`;
                      return (
                        <button key={x.seccion} type="button" role="switch" aria-checked={ve}
                          onClick={() => alternar(p, x.seccion)} disabled={!!guardando}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm border font-dm text-xs transition-colors panel-pulsable panel-foco disabled:opacity-60 ${
                            ve ? "bg-[#1B4332] border-[#1B4332] text-white" : "bg-white border-[#1B4332]/20 text-[#1B4332]/55 hover:border-[#1B4332]/45"}`}>
                          {ocupado ? <Loader2 className="w-3 h-3 animate-spin" /> : ve ? <Check className="w-3 h-3" /> : null}
                          {x.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {msj?.user === p.user && (
              <p className={`mt-3 font-dm text-[11px] ${msj.error ? "text-[#b8413f]" : "text-[#2b845c]"}`}>{msj.texto}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
