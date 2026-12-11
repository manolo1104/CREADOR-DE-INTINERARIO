/**
 * El comprobante de Las Pozas llega solo (11 dic 2026, Manolo: «automatiza
 * todo lo que se pueda»).
 *
 * Cada orden compra en Las Pozas con una dirección PROPIA
 * (`correoDeOrden`: bj123ab@boletos.huasteca-potosina.com). Ese subdominio
 * tiene MX hacia el correo entrante de Brevo, que nos manda cada correo como
 * JSON a `/api/jardin/correo-entrante`. Aquí está la parte pura: de qué orden
 * es, si viene de Las Pozas y cuál adjunto es el comprobante.
 *
 * Forma del JSON de Brevo (docs «Parse inbound email», 11 dic 2026): `items[]`
 * con `From {Address, Name}`, `To[]`, `Recipients[]` (la doc dice Mailbox, el
 * ejemplo trae strings: se aceptan los dos), `Subject`, `RawHtmlBody`,
 * `RawTextBody`, `Attachments[] {Name, ContentType, ContentLength, ContentID,
 * DownloadToken}`.
 *
 * 🔴 Aún NO se ha visto un correo real de Las Pozas con sus boletos: con el
 * primero hay que revisar que traiga el comprobante como ADJUNTO (si viene como
 * liga, `elegirComprobante` da null y solo se le reenvía al equipo).
 */
import { folioDeCorreo } from "./llenarLasPozas";

export interface AdjuntoBrevo { Name?: string; ContentType?: string; ContentLength?: number; ContentID?: string | null; DownloadToken?: string }
type Buzon = string | { Address?: string; Name?: string | null };
export interface CorreoBrevo {
  MessageId?: string;
  From?: { Address?: string; Name?: string | null };
  To?: Buzon[];
  Recipients?: Buzon[];
  Subject?: string;
  RawHtmlBody?: string | null;
  RawTextBody?: string | null;
  Attachments?: AdjuntoBrevo[];
}

/** El dominio desde el que Las Pozas manda los boletos (boletos@ y reservas@). */
export const DOMINIO_LAS_POZAS = "laspozasxilitla.org.mx";

const direccion = (b: Buzon): string => (typeof b === "string" ? b : b?.Address ?? "");

/** El folio de la orden a la que se le escribió (primero el sobre, luego «Para»). */
export function folioDelCorreo(c: CorreoBrevo, dominio: string): string | null {
  for (const b of [...(c.Recipients ?? []), ...(c.To ?? [])]) {
    const f = folioDeCorreo(direccion(b), dominio);
    if (f) return f;
  }
  return null;
}

export function vieneDeLasPozas(c: CorreoBrevo): boolean {
  const de = (c.From?.Address ?? "").trim().toLowerCase();
  return de.endsWith(`@${DOMINIO_LAS_POZAS}`);
}

const esPdf = (a: AdjuntoBrevo) => /pdf/i.test(a.ContentType ?? "") || /\.pdf$/i.test(a.Name ?? "");
const esImagen = (a: AdjuntoBrevo) => /^image\//i.test(a.ContentType ?? "") || /\.(jpe?g|png|webp|heic)$/i.test(a.Name ?? "");

/**
 * El comprobante: el PDF más grande; si no hay PDF, la imagen más grande que
 * no sea un logo incrustado en el cuerpo (`ContentID`) ni una miniatura.
 */
export function elegirComprobante(adjuntos: AdjuntoBrevo[] | undefined): AdjuntoBrevo | null {
  const conToken = (adjuntos ?? []).filter((a) => !!a.DownloadToken);
  const mayor = (xs: AdjuntoBrevo[]) => xs.sort((a, b) => (b.ContentLength ?? 0) - (a.ContentLength ?? 0))[0] ?? null;
  const pdfs = conToken.filter(esPdf);
  if (pdfs.length) return mayor(pdfs);
  return mayor(conToken.filter((a) => esImagen(a) && !a.ContentID && (a.ContentLength ?? 0) >= 15_000));
}

/** Escapa texto para meterlo en HTML (el reenvío al equipo cuando el correo no trae HTML). */
export function escaparHtml(t: string): string {
  return t.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
}
