/**
 * Ligas de huasteca-potosina.com a xilitla4x4.com (14 dic 2026).
 *
 * Son empresas SEPARADAS: no comparten base, panel ni cupo. Lo único que hay
 * aquí son enlaces: el lugar es de Huasteca; la aventura en RZR o a pie, de
 * Xilitla 4x4. Sin 301 ni canónicas cruzadas.
 *
 * 🔴 APAGADO hasta que xilitla4x4.com responda con su DNS y su certificado:
 * se enciende con `NEXT_PUBLIC_XO_PUBLICADO=1` en Railway. Es `NEXT_PUBLIC_`
 * y se lee al construir, así que encenderlo pide un nuevo despliegue.
 */
const XO = "https://xilitla4x4.com";

type Txt = { es: string; en: string };
export type LigaXo = { path: string; titulo: Txt; texto: Txt };

/** Las fichas de destino de Huasteca que enlazan a su recorrido en Xilitla 4x4. */
export const LIGAS_DESTINO_A_XO: Record<string, LigaXo[]> = {
  "xilitla-pueblo-magico": [{
    path: "/aventura-en-xilitla",
    titulo: { es: "Aventura en Xilitla", en: "Adventure in Xilitla" },
    texto: { es: "Rutas en RZR, la Gruta de Xilo de noche y el amanecer en el Cerro del Pilón, con Xilitla 4x4.", en: "RZR routes, the Xilo cave by night and sunrise on Cerro del Pilón, with Xilitla 4x4." },
  }],
  "la-trinidad-xilitla": [
    {
      path: "/rzr-xilitla/bosque-la-trinidad",
      titulo: { es: "Sube a La Trinidad en RZR", en: "Ride up to La Trinidad by RZR" },
      texto: { es: "Cinco horas manejando de la selva al bosque de niebla, con guía al frente.", en: "Five hours driving from the jungle to the cloud forest, with a guide leading." },
    },
    {
      path: "/senderismo-xilitla/olla-de-la-luz",
      titulo: { es: "O camínala hasta la Olla de la Luz", en: "Or hike to Olla de la Luz" },
      texto: { es: "Un día entero en el bosque de niebla con guía certificado.", en: "A full day in the cloud forest with a certified guide." },
    },
  ],
  "olla-de-la-luz": [{
    path: "/senderismo-xilitla/olla-de-la-luz",
    titulo: { es: "Caminata a la Olla de la Luz", en: "Olla de la Luz hike" },
    texto: { es: "Te recogemos en Xilitla y vas con guía certificado por el bosque de niebla.", en: "We pick you up in Xilitla and you walk the cloud forest with a certified guide." },
  }],
  "las-pozas-jardin-surrealista": [{
    path: "/rzr-y-jardin-las-pozas",
    titulo: { es: "Las Pozas y RZR el mismo día", en: "Las Pozas and RZR on the same day" },
    texto: { es: "Una ruta corta en RZR por la mañana y el jardín por la tarde: el orden y los horarios.", en: "A short RZR route in the morning and the garden in the afternoon: the order and the times." },
  }],
};

export function xoPublicado(): boolean {
  return process.env.NEXT_PUBLIC_XO_PUBLICADO === "1";
}

/** Las ligas de una ficha de destino; vacío mientras Xilitla 4x4 esté apagado. */
export function ligasXoDeDestino(slug: string, en: boolean): { href: string; titulo: string; texto: string }[] {
  if (!xoPublicado()) return [];
  return (LIGAS_DESTINO_A_XO[slug] ?? []).map((l) => ({
    href: `${XO}${en ? "/en" : ""}${l.path}`,
    titulo: en ? l.titulo.en : l.titulo.es,
    texto: en ? l.texto.en : l.texto.es,
  }));
}
