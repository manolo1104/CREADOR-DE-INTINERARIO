import { correosEquipo } from "@/lib/brevo";

/** A quién le llegan las alertas del jardín: `JARDIN_ALERTA_EMAIL` (lista con comas) o, si no está, el equipo. */
export function correosAlertaJardin() {
  const propios = (process.env.JARDIN_ALERTA_EMAIL ?? "").split(",").map((c) => c.trim()).filter(Boolean);
  return propios.length ? propios.map((email) => ({ email })) : correosEquipo();
}
