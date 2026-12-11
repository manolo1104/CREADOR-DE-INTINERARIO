/** Ajustes de la lectura del sitio oficial de Las Pozas (solo servidor). */

export const LAS_POZAS_BASE = "https://boletos.laspozasxilitla.org.mx";

/** Nos identifica ante su servidor: si algo les molesta, saben a quién escribir. */
export const USER_AGENT = "HuastecaPotosinaTours-Distribuidor/1.0 (+https://www.huasteca-potosina.com; distribuidor oficial)";

/** Caché de 10 minutos (pedido de Manolo). */
export const CACHE_MS = 10 * 60_000;

/** Su robots.txt pide `Crawl-delay: 10`. */
export const PAUSA_ENTRE_PETICIONES_MS = 10_000;

/** Timeout corto: si tardan más, se usa el calendario manual. */
export const TIMEOUT_MS = 8_000;

/** Una alerta de falla por correo cada 6 horas como mucho. */
export const ALERTA_CADA_MS = 24 * 3_600_000; // 9 dic 2026: con el bloqueo de Las Pozas llegaba cada 6 h; basta una vez al día.

/** `LAS_POZAS_SYNC=0` apaga la sincronización (todo sale del calendario manual). */
export function syncEncendida(): boolean {
  return process.env.LAS_POZAS_SYNC !== "0";
}
