// Qué pestañas ve cada persona del panel: lo decide Manolo desde Inicio
// (20 oct 2026) y se guarda en `Config`, una sola fila con todos.
//
// Solo servidor (lee la base). El middleware no puede: las pestañas viajan
// dentro de la sesión (`createToken`), y la sesión se vuelve a firmar en cada
// cambio de página (`/api/admin/sesion`) para que lo que Manolo cambie valga
// desde el siguiente clic de esa persona, sin esperar a que vuelva a entrar.

import { prisma } from "@/lib/prisma";
import { seccionesValidas, usuariosAdmin, veCostos, type SeccionAdmin, type UsuarioAdmin } from "./usuarios";
import { usuariosCreados } from "./usuariosPanel";

const CLAVE = "panel:permisos";

/** Lo guardado, tal cual: `usuario → pestañas`. Vacío si nadie ha decidido nada. */
async function leer(): Promise<Record<string, unknown>> {
  try {
    const fila = await prisma.config.findUnique({ where: { key: CLAVE } });
    const v = JSON.parse(fila?.value || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Las pestañas que ve esa persona hoy (lo guardado o, si no hay, lo de su rol). */
export async function seccionesDe(usuario: Pick<UsuarioAdmin, "user" | "rol">): Promise<SeccionAdmin[]> {
  const guardado = await leer();
  return seccionesValidas(usuario.rol, guardado[usuario.user]);
}

/** Todas las personas con lo que ve cada una (para la tabla de Inicio). */
export interface PermisosDePersona {
  user: string; nombre: string; rol: UsuarioAdmin["rol"]; secciones: SeccionAdmin[];
  /** Creada desde el panel (8 dic 2026): se le puede cambiar la contraseña y quitar el acceso aquí. */
  creado?: boolean;
  /** Solo en las creadas: `false` = se le quitó el acceso. */
  activo?: boolean;
}
export async function permisosDeTodos(): Promise<PermisosDePersona[]> {
  const guardado = await leer();
  const fijos = usuariosAdmin();
  const creados = (await usuariosCreados().catch(() => [])).filter(c => !fijos.some(f => f.user === c.user));
  return [
    ...fijos.map(u => ({ user: u.user, nombre: u.nombre, rol: u.rol, secciones: seccionesValidas(u.rol, guardado[u.user]) })),
    ...creados.map(u => ({ user: u.user, nombre: u.nombre, rol: u.rol, secciones: seccionesValidas(u.rol, guardado[u.user]), creado: true, activo: u.activo })),
  ];
}

/** Cambia lo que ve UNA persona. El dueño no se toca: siempre lo ve todo. */
export async function guardarSeccionesDe(user: string, secciones: unknown): Promise<SeccionAdmin[]> {
  const usuario = usuariosAdmin().find(u => u.user === user) ?? (await usuariosCreados()).find(u => u.user === user);
  if (!usuario) throw new Error("Esa persona no existe");
  if (usuario.rol === "dueno") throw new Error("El dueño ve todo siempre");
  const limpias = seccionesValidas(usuario.rol, Array.isArray(secciones) ? secciones : []);
  if (limpias.length === 0) throw new Error("Necesita ver al menos una pestaña");
  const guardado = await leer();
  guardado[user] = limpias;
  const value = JSON.stringify(guardado);
  await prisma.config.upsert({ where: { key: CLAVE }, update: { value }, create: { key: CLAVE, value } });
  return limpias;
}

/**
 * ¿Quien entró ve lo que NOS cuesta (costos y margen de los extras)? Con lo
 * guardado HOY, no con lo de su sesión (lote 8, 10 nov 2026).
 */
export async function sesionVeCostos(sesion: Pick<UsuarioAdmin, "user" | "rol"> | null): Promise<boolean> {
  if (!sesion) return false;
  return veCostos(sesion.rol, await seccionesDe(sesion));
}
