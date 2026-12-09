import { NextRequest, NextResponse } from "next/server";
import { sesionActual } from "@/lib/admin/sesion";
import { permisosDeTodos, guardarSeccionesDe } from "@/lib/admin/permisos";
import { cambiarClave, crearUsuario, ponerAcceso } from "@/lib/admin/usuariosPanel";
import { registrarEnBitacora } from "@/lib/admin/bitacora";
import { ETIQUETA_ROL } from "@/lib/admin/usuarios";
import { rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Personas creadas desde el panel (Manolo, 8 dic 2026). Solo el dueño: el
 * middleware ya cierra esta ruta a quien no ve Inicio y aquí se revisa el rol.
 *
 * 🔴 La contraseña llega, se convierte en hash y se olvida: no va a la
 * bitácora, ni a los registros, ni de vuelta al navegador.
 *
 * POST  { nombre, user, rol, password, secciones? } → crea a la persona.
 * PATCH { user, password }                          → contraseña nueva.
 * PATCH { user, activo }                            → quita o devuelve el acceso.
 */
async function soloDueno(req: NextRequest) {
  const limitado = rateLimit(req, { key: "admin-usuarios", limit: 30, windowMs: 15 * 60 * 1000 });
  if (limitado) return { error: limitado };
  const sesion = await sesionActual();
  if (sesion?.rol !== "dueno") {
    return { error: NextResponse.json({ error: "Solo Manolo crea usuarios" }, { status: 403 }) };
  }
  let b: any;
  try { b = await req.json(); } catch {
    return { error: NextResponse.json({ error: "JSON inválido" }, { status: 400 }) };
  }
  return { b };
}

const personas = async () => (await permisosDeTodos()).filter(p => p.rol !== "dueno");

export async function POST(req: NextRequest) {
  const { b, error } = await soloDueno(req);
  if (error) return error;
  try {
    const u = await crearUsuario({ user: b?.user, nombre: b?.nombre, rol: b?.rol, password: b?.password });
    // Las pestañas elegidas al crear; sin elegir, las de su tipo de acceso.
    if (Array.isArray(b?.secciones) && b.secciones.length > 0) {
      await guardarSeccionesDe(u.user, b.secciones).catch(() => {});
    }
    await registrarEnBitacora({
      accion: "creó", entidad: "usuario", referencia: u.user,
      resumen: `Creó el usuario «${u.user}» (${u.nombre}, ${ETIQUETA_ROL[u.rol]})`,
    });
    return NextResponse.json({ ok: true, user: u.user, personas: await personas() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo crear" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const { b, error } = await soloDueno(req);
  if (error) return error;
  const user = String(b?.user ?? "");
  try {
    if (typeof b?.password === "string") {
      const u = await cambiarClave(user, b.password);
      await registrarEnBitacora({
        accion: "modificó", entidad: "usuario", referencia: u.user,
        resumen: `Cambió la contraseña de ${u.nombre}; sus sesiones abiertas se cerraron`,
      });
    } else if (typeof b?.activo === "boolean") {
      const u = await ponerAcceso(user, b.activo);
      await registrarEnBitacora({
        accion: "modificó", entidad: "usuario", referencia: u.user,
        resumen: b.activo ? `Le devolvió el acceso al panel a ${u.nombre}` : `Le quitó el acceso al panel a ${u.nombre}`,
      });
    } else {
      return NextResponse.json({ error: "Nada que cambiar" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, personas: await personas() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "No se pudo guardar" }, { status: 400 });
  }
}
