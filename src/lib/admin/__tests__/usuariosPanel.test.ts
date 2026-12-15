import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => {
  const filas = new Map<string, string>();
  return {
    prisma: {
      config: {
        findUnique: async ({ where }: any) => (filas.has(where.key) ? { key: where.key, value: filas.get(where.key) } : null),
        upsert: async ({ where, update, create }: any) => { filas.set(where.key, (filas.has(where.key) ? update : create).value); return {}; },
      },
    },
    __filas: filas,
  };
});

import * as almacen from "@/lib/prisma";
import {
  cambiarClave, crearUsuario, credencialesCreadas, errorDeClave, errorDeUsuario, nombresResponsables, ponerAcceso,
  sesionCreadaVigente, todosLosUsuarios, usuariosCreados,
} from "../usuariosPanel";
import { permisosDeTodos, guardarSeccionesDe } from "../permisos";
import { huellaDeSesionVigente } from "../huellaClave";

const CLAVE_A = ["prueba", "larga", "uno", "7"].join("-");
const CLAVE_B = ["otra", "distinta", "dos", "9"].join("-");

describe("usuarios creados desde el panel (8 dic 2026)", () => {
  it("reglas del usuario y de la contraseña", () => {
    expect(errorDeUsuario("ana", [])).toBeNull();
    expect(errorDeUsuario("a", [])).toMatch(/3 a 30/);
    expect(errorDeUsuario("Ana Paula", [])).toMatch(/3 a 30/);
    expect(errorDeUsuario("martin", ["martin"])).toMatch(/ya existe/);
    expect(errorDeUsuario("intento-fallido", [])).toMatch(/ya existe/);
    expect(errorDeClave("corta")).toMatch(/al menos 10/);
    expect(errorDeClave("aaaaaaaaaaaa")).toMatch(/fácil/);
    expect(errorDeClave("ana-es-la-mejor", "ana")).toMatch(/nombre de usuario/);
    expect(errorDeClave(CLAVE_A, "ana")).toBeNull();
  });

  it("crear: guarda el hash y nunca la contraseña; no deja crear dueños ni repetir a los de siempre", async () => {
    await expect(crearUsuario({ user: "jefe", nombre: "Jefe", rol: "dueno", password: CLAVE_A })).rejects.toThrow(/tipo de acceso/);
    await expect(crearUsuario({ user: "guia", nombre: "Otra guía", rol: "guia", password: CLAVE_A })).rejects.toThrow(/ya existe/);
    await expect(crearUsuario({ user: "guia2", nombre: "Guía", rol: "guia", password: CLAVE_A })).rejects.toThrow(/ese nombre/);
    const u = await crearUsuario({ user: " Ana ", nombre: "Ana Prueba", rol: "operacion", password: CLAVE_A });
    expect(u).toMatchObject({ user: "ana", nombre: "Ana Prueba", rol: "operacion", activo: true });
    const guardado = (almacen as any).__filas.get("panel:usuarios") as string;
    expect(guardado).not.toContain(CLAVE_A);
    expect(guardado).toContain("$2");
    expect(JSON.stringify(await usuariosCreados())).not.toContain("hash");
    await expect(crearUsuario({ user: "ana", nombre: "Ana Dos", rol: "guia", password: CLAVE_A })).rejects.toThrow(/ya existe/);
  });

  it("entra con su contraseña y no con otra; aparece en «¿Quién ve qué?» con las pestañas de su tipo", async () => {
    expect(await credencialesCreadas("ana", CLAVE_B)).toBeNull();
    const dentro = await credencialesCreadas("ANA", CLAVE_A);
    expect(dentro).toMatchObject({ user: "ana", rol: "operacion" });
    expect(dentro?.creado?.v).toBeTruthy();
    expect((await todosLosUsuarios()).map(x => x.user)).toContain("ana");
    const fila = (await permisosDeTodos()).find(p => p.user === "ana");
    expect(fila).toMatchObject({ creado: true, activo: true });
    expect(fila?.secciones).toContain("reservas");
    expect(fila?.secciones).not.toContain("inicio");
    expect(await guardarSeccionesDe("ana", ["reservas", "inicio", "calendario"])).toEqual(["reservas", "calendario"]);
  });

  it("cambiar la contraseña o quitar el acceso cierra sus sesiones", async () => {
    const v1 = (await credencialesCreadas("ana", CLAVE_A))!.creado!.v;
    expect(await sesionCreadaVigente("ana", v1)).toBe(true);
    await cambiarClave("ana", CLAVE_B);
    expect(await sesionCreadaVigente("ana", v1)).toBe(false);
    expect(await credencialesCreadas("ana", CLAVE_A)).toBeNull();
    const v2 = (await credencialesCreadas("ana", CLAVE_B))!.creado!.v;
    await ponerAcceso("ana", false);
    expect(await sesionCreadaVigente("ana", v2)).toBe(false);
    expect(await credencialesCreadas("ana", CLAVE_B)).toBeNull();
    expect((await todosLosUsuarios()).map(x => x.user)).not.toContain("ana");
    await ponerAcceso("ana", true);
    expect(await credencialesCreadas("ana", CLAVE_B)).not.toBeNull();
    await expect(cambiarClave("guia", CLAVE_A)).rejects.toThrow(/Railway/);
  });

  it("un guía creado en el panel no se queda fuera por la huella de la cuenta compartida", async () => {
    const secreto = new TextEncoder().encode("secreto-de-prueba");
    expect(await huellaDeSesionVigente({ rol: "guia", user: "lupita", creado: true, v: "x" }, secreto)).toBe(true);
    expect(await huellaDeSesionVigente({ rol: "guia", user: "guia" }, secreto)).toBe(false);
  });

  it("a quien ya no está no se le asigna nada, aunque tenga un usuario creado", async () => {
    await crearUsuario({ user: "erick.v", nombre: "Erick", rol: "operacion", password: CLAVE_A });
    const nombres = await nombresResponsables();
    expect(nombres).toContain("Manolo");
    expect(nombres).not.toContain("Erick");
  });
});
