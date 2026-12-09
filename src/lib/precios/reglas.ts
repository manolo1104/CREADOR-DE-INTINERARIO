/**
 * Política de precios por persona (Manolo, 7 dic 2026). **La única fuente.**
 *
 * Aplica a cinco recorridos: Expedición Tamul, Ruta Surrealista, Cascadas del
 * Meco, Paraíso Escalonado y Ruta Acuática. El precio BASE de cada uno sigue
 * viviendo en `tours.ts` (`precio`), que es de donde lo lee todo el sitio; aquí
 * viven las reglas que lo mueven.
 *
 * 1. **Escala por tamaño de la reserva.** De 1 a 3 personas, precio base. Desde
 *    4, baja $50 por persona cada 2 personas (4, 6, 8, 10 y 12), con tope de
 *    $250. Depende de cuántos van EN LA RESERVA, no de cuántos junta la salida.
 * 2. **Dos personas que abren la salida** (no hay nadie más ese día en ese
 *    recorrido): va como recorrido privado con un cargo por GRUPO. Si se suma
 *    alguien, la salida pasa a compartida y el cargo se descuenta del saldo.
 *    Un día antes, a las 8 pm, se le confirma cómo quedó. Si se suman a una
 *    salida que ya tiene gente, no hay cargo.
 *    🔴 El cargo es de **$600** (Manolo, 7 dic 2026: «déjalo en 600»; su primer
 *    borrador decía $800).
 * 3. **Una persona**: se suma a una salida con gente al precio base. El privado
 *    para una persona NO tiene precio publicado: se cotiza por WhatsApp
 *    (Manolo, 7 dic 2026: «lo del privado déjalo sin precio»).
 * 4. **Cupo en línea: 12** (Manolo, 7 dic 2026). Más de eso, cotización
 *    especial: no se calcula precio automático.
 *
 * Sin imports a propósito: lo leen `tours.ts` (catálogo) y el navegador.
 */

/** Los cinco recorridos de la política. */
export const TOURS_ESCALA_GRUPO = [
  "expedicion-tamul",
  "ruta-surrealista-edward-james",
  "cascadas-del-meco",
  "paraiso-escalonado-minas-micos",
  "ruta-acuatica-puente-de-dios",
] as const;

/** Desde cuántas personas empieza el descuento. */
export const ESCALA_DESDE = 4;
/** Cada cuántas personas baja un escalón más. */
export const ESCALA_CADA = 2;
/** MXN que baja el precio por persona en cada escalón. */
export const ESCALA_PASO = 50;
/** Tope del descuento por persona, en MXN. */
export const ESCALA_TOPE = 250;

/** MXN que baja el precio POR PERSONA en una reserva de `personas`. */
export function descuentoEscala(personas: number): number {
  const n = Math.floor(Number(personas) || 0);
  if (n < ESCALA_DESDE) return 0;
  return Math.min(ESCALA_TOPE, ESCALA_PASO * (Math.floor((n - ESCALA_DESDE) / ESCALA_CADA) + 1));
}

/**
 * La misma escala en la forma que usa el catálogo (`EscalonPersona[]`):
 * [{4,50},{6,100},{8,150},{10,200},{12,250}]. Sale de la fórmula para que no
 * haya dos tablas que se puedan desincronizar.
 */
export const ESCALA_GRUPO: { desde: number; menos: number }[] = (() => {
  const escalones: { desde: number; menos: number }[] = [];
  for (let n = ESCALA_DESDE; descuentoEscala(n) > (escalones.at(-1)?.menos ?? 0); n += ESCALA_CADA) {
    escalones.push({ desde: n, menos: descuentoEscala(n) });
  }
  return escalones;
})();

/** Con cuántas personas (que pagan) aplica el cargo por abrir la salida. */
export const PERSONAS_SALIDA_PRIVADA = 2;
/** MXN por GRUPO cuando 2 personas abren la salida. */
export const CARGO_SALIDA_PRIVADA = 600;
/** Cuándo se le confirma si quedó privada o compartida. */
export const CONFIRMA_SALIDA_PRIVADA = { diasAntes: 1, hora: 20, horaTexto: { es: "8 pm", en: "8 pm" } } as const;

/** Tope de la venta en línea para estos recorridos; arriba de esto se cotiza aparte. */
export const MAX_PERSONAS_EN_LINEA = 12;

/** Los tramos de la tablita de la ficha: «1–3», «4–5», … «12». */
export function tramosDeEscala(max = MAX_PERSONAS_EN_LINEA): { desde: number; hasta: number; menos: number }[] {
  const tramos: { desde: number; hasta: number; menos: number }[] = [];
  for (let n = 1; n <= max; n++) {
    const menos = descuentoEscala(n);
    const ultimo = tramos.at(-1);
    if (ultimo && ultimo.menos === menos) ultimo.hasta = n;
    else tramos.push({ desde: n, hasta: n, menos });
  }
  return tramos;
}

/** «slug|AAAA-MM-DD»: cómo se nombra una salida al decir cuáles abre una reserva. */
export const claveSalidaAbierta = (slug: string, fecha: string): string => `${slug}|${fecha}`;

/** El add-on con que viaja el cargo en el renglón: así lo ven el correo, las notas, Stripe y el panel. */
export const ID_SALIDA_PRIVADA = "salida-privada";
