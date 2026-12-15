import Image from "next/image";
import { DESTINOS_DB } from "@/lib/destinos";
import { localizeDestino } from "@/lib/i18n/localize";
import type { Locale } from "@/lib/i18n/config";

/*
 * Mini mapa con relieve de /xilitla-o-ciudad-valles (12 dic 2026).
 *
 * El relieve es REAL: alturas de AWS Terrain Tiles (z10, ~140 m por píxel),
 * sombreado con luz del noroeste en los colores de la marca y guardado como
 * `public/imagenes/mapas/huasteca-relieve.webp` (55 KB). Se ve la sierra en
 * diagonal y la planicie de Valles al oriente. Los límites del recorte están
 * en LIMITES: si se regenera la imagen con otros, se cambian aquí también o
 * los puntos quedan fuera de lugar.
 *
 * Los puntos llevan el número de su renglón en la tabla de al lado; los
 * tiempos viven en la tabla (que es lo que lee Google y un lector de
 * pantalla). En el mapa solo va el nombre corto, para que se entienda de un
 * vistazo. Lo que queda a ~3 km de Xilitla (Las Pozas, Los Comales) va dentro
 * de la etiqueta de Xilitla: los tres puntos se encimarían.
 */

const LIMITES = { N: 22.15, S: 21.34, O: -99.48, E: -98.93 };
const VALLES = { lat: 21.9869, lng: -99.0128 };
const XILITLA_SLUG = "xilitla-pueblo-magico";
const CERCA = 0.03; // grados (~3 km)

/** De qué lado del punto va la etiqueta, para que no se encimen. */
const LADO: Record<string, "izq" | "der"> = {
  "cascadas-de-micos": "izq",
  "puente-de-dios-tamasopo": "der",
  "cascada-de-tamul": "izq",
  "sotano-de-las-golondrinas": "izq",
  "nacimiento-huichihuayan": "izq",
};

// Mercator, igual que los mosaicos de los que sale la imagen.
const merc = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.log(Math.tan(r) + 1 / Math.cos(r));
};
const pos = (p: { lat: number; lng: number }) => ({
  left: `${(((p.lng - LIMITES.O) / (LIMITES.E - LIMITES.O)) * 100).toFixed(2)}%`,
  top: `${(((merc(LIMITES.N) - merc(p.lat)) / (merc(LIMITES.N) - merc(LIMITES.S))) * 100).toFixed(2)}%`,
});

const corto = (n: string) => n.replace(/\s*\(.*\)\s*/, "");

export function MapaBases({ filas, locale }: { filas: { slug: string }[]; locale: Locale }) {
  const en = locale === "en";
  const xi = DESTINOS_DB.find((d) => d.slug === XILITLA_SLUG);
  if (!xi) return null;
  const XILITLA = { lat: xi.lat, lng: xi.lng };

  const lugares = filas.flatMap((f, i) => {
    const d = DESTINOS_DB.find((x) => x.slug === f.slug);
    return d ? [{ n: i + 1, slug: f.slug, nombre: corto(localizeDestino(d, locale).nombre), lat: d.lat, lng: d.lng }] : [];
  });
  const cerca = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    Math.abs(a.lat - b.lat) < CERCA && Math.abs(a.lng - b.lng) < CERCA;
  const enXilitla = lugares.filter((l) => cerca(l, XILITLA));
  const sueltos = lugares.filter((l) => !cerca(l, XILITLA));

  const numero = (n: number, chico = false) => (
    <span
      className={`grid flex-shrink-0 place-items-center rounded-full bg-verde-vivo text-negro font-dm font-medium ${chico ? "h-5 w-5 text-[11px]" : "h-6 w-6 text-xs"}`}
    >
      {n}
    </span>
  );

  return (
    <figure className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/10" style={{ aspectRatio: "800 / 1270" }}>
      <Image
        src="/imagenes/mapas/huasteca-relieve.webp"
        alt={en
          ? "Relief map of the Huasteca: the Sierra Madre runs diagonally, Ciudad Valles sits on the plain to the north-east and Xilitla in the mountains to the south."
          : "Mapa con relieve de la Huasteca: la Sierra Madre cruza en diagonal, Ciudad Valles queda en la planicie al noreste y Xilitla en la sierra al sur."}
        fill
        sizes="(max-width: 1024px) 100vw, 420px"
        className="object-cover"
      />
      {/* Sombra en la orilla para que el mapa se funda con la página. */}
      <div aria-hidden className="cola-mapa-orilla absolute inset-0" />

      <div aria-hidden className="absolute inset-0 font-dm">
        {sueltos.map((l) => {
          const izq = LADO[l.slug] === "izq";
          return (
            <div key={l.slug} className="absolute" style={pos(l)}>
              <div className={`absolute top-0 flex items-center gap-1.5 -translate-y-1/2 ${izq ? "right-0 translate-x-3 flex-row-reverse" : "left-0 -translate-x-3"}`}>
                {numero(l.n)}
                <span className="whitespace-nowrap rounded-md bg-negro/80 px-1.5 py-0.5 text-xs text-crema">{l.nombre}</span>
              </div>
            </div>
          );
        })}

        {[
          { p: VALLES, nombre: "Ciudad Valles", extra: [] as typeof lugares },
          { p: XILITLA, nombre: "Xilitla", extra: enXilitla },
        ].map((b) => (
          <div key={b.nombre} className="absolute" style={pos(b.p)}>
            <span className="absolute left-0 top-0 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dorado bg-negro">
              <span className="absolute inset-[3px] rounded-full bg-dorado" />
            </span>
            <div className="absolute top-0 right-0 mr-3 -translate-y-1/2 flex items-center gap-1.5 rounded-md border border-dorado/50 bg-negro/85 px-2 py-1">
              <span className="font-cormorant text-lg leading-none text-dorado whitespace-nowrap">{b.nombre}</span>
              {b.extra.map((l) => <span key={l.slug}>{numero(l.n, true)}</span>)}
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}
