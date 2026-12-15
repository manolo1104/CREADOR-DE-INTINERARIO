// Usuarios creados DESDE el panel (Manolo, 8 dic 2026: «quiero poder crear
// nuevos usuarios con su contraseña desde el panel y poder elegir qué pueden
// ver»).
//
// Hasta hoy las personas del panel eran cuatro, fijas en el código, con la
// contraseña en una variable de Railway (`usuariosAdmin`). Esas NO cambian.
// Las nuevas viven en `Config` (una fila, `panel:usuarios`), sin tocar el
// esquema de la base:
//   - la contraseña NUNCA se guarda: solo su hash bcrypt, y el hash nunca sale
//     de este archivo (ni al navegador ni a la bitácora);
//   - nadie se crea como dueño: Operación, Socio o Guía;
//   - cada persona lleva una `v` (versión) que viaja en su sesión: al cambiarle
//     la contraseña o quitarle el acceso, sus sesiones abiertas dejan de valer.
//
// 🔴 Solo servidor (lee la base): el middleware NO puede importar esto.

import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { yaNoEsta } from "./equipo";
import { usuariosAdmin, type RolAdmin, type UsuarioAdmin } from "./usuarios";

const CLAVE = "panel:usuarios";

/** Los roles que se pueden dar desde el panel. Dueño, nunca. */
export const ROLES_CREABLES: readonly RolAdmin[] = ["operacion", "socio", "guia"];
/** Largo mínimo de la contraseña. */
export const CLAVE_MINIMA = 10;
const CLAVE_MAXIMA = 72; // bcrypt no mira más allá
/** Tope de personas creadas: es un panel de equipo, no un registro abierto. */
const MAX_USUARIOS = 40;
/** Nombres que no se pueden usar (los usa el sistema). */
const RESERVADOS = ["intento-fallido", "admin", "root", "sistema", "tenek"];

interface UsuarioGuardado {
  user: string;
  nombre: string;
  rol: RolAdmin;
  hash: string;
  activo: boolean;
  v: string;
  creado: string;
}

/** Lo que se puede enseñar de una persona creada: sin hash. */
export interface UsuarioCreado { user: string; nombre: string; rol: RolAdmin; activo: boolean; creado: string }

const esRolCreable = (r: unknown): r is RolAdmin => ROLES_CREABLES.includes(r as RolAdmin);
const nuevaVersion = () => randomBytes(9).toString("base64url");

async function leer(): Promise<UsuarioGuardado[]> {
  const fila = await prisma.config.findUnique({ where: { key: CLAVE } });
  let v: unknown;
  try { v = JSON.parse(fila?.value || "[]"); } catch { v = []; }
  if (!Array.isArray(v)) return [];
  return v.filter((u): u is UsuarioGuardado =>
    !!u && typeof u.user === "string" && typeof u.nombre === "string" && esRolCreable(u.rol) &&
    typeof u.hash === "string" && typeof u.v === "string");
}

async function guardar(lista: UsuarioGuardado[]): Promise<void> {
  const value = JSON.stringify(lista);
  await prisma.config.upsert({ where: { key: CLAVE }, update: { value }, create: { key: CLAVE, value } });
}

const publico = (u: UsuarioGuardado): UsuarioCreado => ({ user: u.user, nombre: u.nombre, rol: u.rol, activo: u.activo !== false, creado: u.creado });
const comoAdmin = (u: UsuarioGuardado): UsuarioAdmin => ({
  user: u.user, nombre: u.nombre, rol: u.rol, envPassword: "", envPasswordHash: "", creado: { v: u.v },
});

/** Las personas creadas desde el panel (con y sin acceso), sin hash. */
export async function usuariosCreados(): Promise<UsuarioCreado[]> {
  return (await leer()).map(publico);
}

/**
 * TODAS las personas que pueden entrar hoy: las cuatro de siempre más las
 * creadas que siguen con acceso. Si la base falla, las de siempre.
 */
export async function todosLosUsuarios(): Promise<UsuarioAdmin[]> {
  const fijos = usuariosAdmin();
  try {
    const creados = (await leer()).filter(u => u.activo !== false && !fijos.some(f => f.user === u.user));
    return [...fijos, ...creados.map(comoAdmin)];
  } catch {
    return fijos;
  }
}

/** Los nombres a quienes se les puede asignar un lead o un seguimiento (sin guías ni quien ya no está). */
export async function nombresResponsables(): Promise<string[]> {
  return (await todosLosUsuarios()).filter(u => u.rol !== "guia" && !yaNoEsta(u.nombre)).map(u => u.nombre);
}

// ── Reglas de lo que se teclea ──────────────────────────────────────────────
/** El usuario, limpio: minúsculas, sin espacios. */
export function limpiarUsuario(v: unknown): string {
  return String(v ?? "").trim().toLowerCase();
}
/** Por qué ese usuario no sirve, o null si sirve. */
export function errorDeUsuario(user: string, ocupados: readonly string[]): string | null {
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(user)) return "El usuario lleva de 3 a 30 letras o números, sin espacios ni acentos";
  if (RESERVADOS.includes(user) || ocupados.includes(user)) return "Ese usuario ya existe: elige otro";
  return null;
}
/** Por qué esa contraseña no sirve, o null si sirve. */
export function errorDeClave(clave: unknown, user = ""): string | null {
  if (typeof clave !== "string" || clave.length < CLAVE_MINIMA) return `La contraseña lleva al menos ${CLAVE_MINIMA} caracteres`;
  if (clave.length > CLAVE_MAXIMA) return `La contraseña lleva máximo ${CLAVE_MAXIMA} caracteres`;
  if (user && clave.toLowerCase().includes(user)) return "La contraseña no puede llevar el nombre de usuario";
  if (/^(.)\1+$/.test(clave) || /^(0?123456789\d*|1234567890|contrase[nñ]a\d*|password\d*)$/i.test(clave)) return "Esa contraseña es demasiado fácil de adivinar";
  return null;
}

// ── Lo que hace Manolo desde Inicio ─────────────────────────────────────────
export async function crearUsuario(datos: { user: unknown; nombre: unknown; rol: unknown; password: unknown }): Promise<UsuarioCreado> {
  const user = limpiarUsuario(datos.user);
  const nombre = String(datos.nombre ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  if (nombre.length < 2) throw new Error("Falta el nombre de la persona");
  if (!esRolCreable(datos.rol)) throw new Error("Elige qué tipo de acceso tendrá");
  const lista = await leer();
  if (lista.length >= MAX_USUARIOS) throw new Error("Ya hay demasiados usuarios: quita alguno antes de crear otro");
  const fijos = usuariosAdmin();
  const errU = errorDeUsuario(user, [...fijos.map(f => f.user), ...lista.map(u => u.user)]);
  if (errU) throw new Error(errU);
  // El nombre es como se asignan leads y seguimientos: no puede repetirse.
  const nombres = [...fijos.map(f => f.nombre), ...lista.map(u => u.nombre)].map(n => n.toLowerCase());
  if (nombres.includes(nombre.toLowerCase())) throw new Error("Ya hay alguien con ese nombre: agrégale el apellido");
  const errC = errorDeClave(datos.password, user);
  if (errC) throw new Error(errC);
  const nuevo: UsuarioGuardado = {
    user, nombre, rol: datos.rol, hash: await bcrypt.hash(datos.password as string, 11),
    activo: true, v: nuevaVersion(), creado: new Date().toISOString(),
  };
  await guardar([...lista, nuevo]);
  return publico(nuevo);
}

async function cambiar(user: string, cambio: (u: UsuarioGuardado) => Promise<UsuarioGuardado> | UsuarioGuardado): Promise<UsuarioCreado> {
  const lista = await leer();
  const i = lista.findIndex(u => u.user === user);
  if (i < 0) {
    if (usuariosAdmin().some(f => f.user === user)) throw new Error("La contraseña de esa persona vive en Railway, no en el panel");
    throw new Error("Esa persona no existe");
  }
  lista[i] = await cambio(lista[i]);
  await guardar(lista);
  return publico(lista[i]);
}

/** Contraseña nueva: sus sesiones abiertas dejan de valer. */
export function cambiarClave(user: string, password: unknown): Promise<UsuarioCreado> {
  const errC = errorDeClave(password, user);
  if (errC) return Promise.reject(new Error(errC));
  return cambiar(user, async u => ({ ...u, hash: await bcrypt.hash(password as string, 11), v: nuevaVersion() }));
}

/** Quitar o devolver el acceso. Al quitarlo, sus sesiones abiertas dejan de valer. */
export function ponerAcceso(user: string, activo: boolean): Promise<UsuarioCreado> {
  return cambiar(user, u => ({ ...u, activo, v: nuevaVersion() }));
}

// ── Entrar y seguir dentro ──────────────────────────────────────────────────
/** Usuario y contraseña de alguien creado en el panel; null si no cuadran. */
export async function credencialesCreadas(username: string, password: string): Promise<UsuarioAdmin | null> {
  const tecleado = limpiarUsuario(username);
  if (usuariosAdmin().some(f => f.user === tecleado)) return null; // los de siempre entran por lo suyo
  let lista: UsuarioGuardado[];
  try { lista = await leer(); } catch { return null; }
  const u = lista.find(x => x.user === tecleado);
  if (!u || u.activo === false || typeof password !== "string" || password.length > CLAVE_MAXIMA) return null;
  return (await bcrypt.compare(password, u.hash)) ? comoAdmin(u) : null;
}

/**
 * ¿La sesión de alguien creado en el panel sigue valiendo? Solo si esa persona
 * sigue con acceso y su versión es la de hoy. Si la base falla, NO (se cierra).
 */
export async function sesionCreadaVigente(user: unknown, v: unknown): Promise<boolean> {
  if (typeof user !== "string" || typeof v !== "string" || !v) return false;
  try {
    const u = (await leer()).find(x => x.user === user);
    return !!u && u.activo !== false && u.v === v;
  } catch {
    return false;
  }
}
