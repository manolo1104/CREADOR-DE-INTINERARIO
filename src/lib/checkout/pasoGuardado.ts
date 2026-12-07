/**
 * El paso del checkout y los datos de contacto sobreviven a una recarga.
 *
 * Base del sitio, 11 nov–6 dic 2026: 2 de los 6 compradores tuvieron que
 * repetir todo. En el celular, salir a la app del banco y volver recarga la
 * pestaña: el carrito regresaba al paso ① con nombre, teléfono y correo
 * vacíos, justo en el momento de pagar.
 *
 * Por pestaña (`sessionStorage`) y con caducidad: no es una cuenta, es para
 * que la MISMA visita siga donde iba. El cobro no se guarda (el servidor lo
 * vuelve a crear), así que lo más lejos que se regresa es al paso ②, con los
 * datos ya escritos y a un toque de «Ir al pago».
 */
const CLAVE = "hp_checkout_paso";
const CADUCA_MS = 2 * 60 * 60 * 1000;

export interface PasoGuardado {
  paso: 1 | 2 | 3;
  name: string;
  email: string;
  phone: string;
  pickup: string;
}

export function guardarPaso(p: PasoGuardado): void {
  try { window.sessionStorage.setItem(CLAVE, JSON.stringify({ ...p, t: Date.now() })); } catch { /* sin almacenamiento */ }
}

export function leerPaso(): PasoGuardado | null {
  try {
    const d = JSON.parse(window.sessionStorage.getItem(CLAVE) || "null");
    if (!d || typeof d !== "object" || typeof d.t !== "number" || Date.now() - d.t > CADUCA_MS) return null;
    const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");
    const paso = d.paso === 2 || d.paso === 3 ? d.paso : 1;
    return { paso, name: s(d.name), email: s(d.email), phone: s(d.phone), pickup: s(d.pickup) };
  } catch {
    return null;
  }
}

export function olvidarPaso(): void {
  try { window.sessionStorage.removeItem(CLAVE); } catch { /* da igual */ }
}
