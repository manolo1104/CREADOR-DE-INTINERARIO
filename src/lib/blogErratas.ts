/**
 * Fe de erratas del blog (11 nov 2026).
 *
 * Al traducir los 44 artículos al inglés salieron ~50 errores de HECHO en el
 * español: carreteras equivocadas, el tramo Valles–Xilitla dado como 57, 88,
 * 110 o 130 km, el mismo tour con dos precios, fotos de otro lugar y frases
 * rotas de plantilla («¿Quieres vivir equipaje con guía experto?»). Manolo:
 * «corrige los errores del blog».
 *
 * Por qué un archivo aparte y no `blogSeo.ts`: aquí solo van correcciones de
 * hecho, cada una con su `porque` y su fuente; `blogSeo.ts` es SEO (títulos,
 * resúmenes, dueños por búsqueda). Se aplican AL FINAL de `aplicaBlogSeo`, así
 * que `from` es el texto tal como queda después de los overrides.
 *
 * La base no se toca (ver `blogSeo.ts`). La versión en inglés de cada artículo
 * se corrige en su archivo (`src/content/blog-en/posts`).
 */
import { TOURS_DB } from "@/lib/tours";
import { getPaquete } from "@/lib/paquetes";
import { DESTINOS_DB } from "@/lib/destinos";
import { MINUTOS_VALLES_XILITLA, horasEnPalabras, enAuto, distancia } from "@/lib/tiemposDeViaje";
import { normalizaSlugBlog } from "@/lib/blogDestinoMap";
import type { Errata, ErratasPorArticulo } from "@/lib/erratas/tipos";
import { ERRATAS_GRUPO_A } from "@/lib/erratas/grupo-a";
import { ERRATAS_GRUPO_B } from "@/lib/erratas/grupo-b";
import { ERRATAS_GRUPO_C } from "@/lib/erratas/grupo-c";

const TODAS: ErratasPorArticulo = { ...ERRATAS_GRUPO_A, ...ERRATAS_GRUPO_B, ...ERRATAS_GRUPO_C };

/** Resuelve las marcas {{…}} con el catálogo. Una marca que no existe revienta en desarrollo. */
export function resuelveMarcas(texto: string): string {
  return texto.replace(/\{\{(\w+)(?::([a-z0-9-]+))?\}\}/g, (todo, tipo: string, arg?: string) => {
    let v: string | undefined;
    if (tipo === "tour") {
      const t = TOURS_DB.find((x) => x.slug === arg);
      v = t ? `$${t.precio.toLocaleString("es-MX")} MXN` : undefined;
    } else if (tipo === "paquete" && arg) {
      const p = getPaquete(arg);
      v = p ? `$${p.precio.toLocaleString("es-MX")} MXN` : undefined;
    } else if (tipo === "entrada") {
      v = DESTINOS_DB.find((d) => d.slug === arg)?.precio_entrada;
    } else if (tipo === "vallesXilitla") {
      v = horasEnPalabras(MINUTOS_VALLES_XILITLA);
    } else if (tipo === "auto" && arg) {
      v = enAuto(arg, "xilitla") || undefined;
    } else if (tipo === "autoValles" && arg) {
      v = enAuto(arg, "valles") || undefined;
    } else if (tipo === "km" && arg) {
      v = distancia(arg, "xilitla") || undefined;
    }
    if (v === undefined) {
      if (process.env.NODE_ENV !== "production") throw new Error(`[blogErratas] marca desconocida: ${todo}`);
      console.error(`[blogErratas] marca desconocida: ${todo}`);
      return todo;
    }
    return v;
  });
}

export function erratasDe(slug: string): Errata[] {
  return TODAS[normalizaSlugBlog(slug)] ?? [];
}

/**
 * Precios escritos a mano en artículos de la base que ya no son los del catálogo
 * (25 dic 2026: Manolo subió $100 por persona Tamul y Ruta Acuática).
 *  · «$1,550» solo se usó para la Expedición Tamul.
 *  · «$1,600» lo comparten Ruta Acuática (sube), Paraíso Escalonado y RZR (no
 *    suben): decide el recorrido nombrado más cerca ANTES del precio, y si no
 *    hay ninguno, no se toca.
 *  · Los tres paquetes con Tamul subieron $200 por pareja el mismo día.
 */
export function preciosAlDia(texto: string): string {
  const precio = (slug: string, tipo = "tour") => resuelveMarcas(`{{${tipo}:${slug}}}`).replace(" MXN", "");
  const html = texto
    .split("$1,550").join(precio("expedicion-tamul"))
    .split("$8,699").join(precio("inmersion-huasteca", "paquete"))
    .split("$12,290").join(precio("gran-huasteca", "paquete"))
    .split("$16,500").join(precio("odisea-huasteca", "paquete"));
  const acuatica = precio("ruta-acuatica-puente-de-dios");
  const plano = (s: string) => s.replace(/<[^>]*>/g, " ");
  return html.replace(/\$1,600(?!\d)/g, (viejo, i: number) => {
    if (/veh[ií]culo|Escalonado/i.test(plano(html.slice(i, i + 90)))) return viejo;
    const antes = plano(html.slice(Math.max(0, i - 900), i));
    const cerca = (...claves: string[]) => Math.max(...claves.map((c) => antes.lastIndexOf(c)));
    const suya = cerca("Ruta Acuática", "Puente de Dios", "Tamasopo");
    return suya > cerca("Escalonado", "Minas Viejas", "RZR") ? acuatica : viejo;
  });
}

function conPreciosAlDia<T extends { content?: string | null; excerpt?: string | null }>(post: T): T {
  const next: T = { ...post };
  if (typeof next.content === "string") next.content = preciosAlDia(next.content);
  if (typeof next.excerpt === "string") next.excerpt = preciosAlDia(next.excerpt);
  return next;
}

/** Aplica la fe de erratas a un post (sobre una copia). Avisa en desarrollo si un `from` ya no aparece. */
export function aplicaErratas<T extends { slug: string; content?: string | null; coverImageAlt?: string | null; excerpt?: string | null }>(post: T): T {
  const lista = erratasDe(post.slug);
  if (!lista.length) return conPreciosAlDia(post);
  const next: T = { ...post };
  for (const e of lista) {
    const campo = e.campo ?? "content";
    const actual = next[campo];
    if (typeof actual !== "string") continue;
    if (!actual.includes(e.from)) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[blogErratas] "${normalizaSlugBlog(post.slug)}" (${campo}): no aparece → ${e.from.slice(0, 90)}`);
      }
      continue;
    }
    (next as Record<string, unknown>)[campo] = actual.split(e.from).join(resuelveMarcas(e.to));
  }
  return conPreciosAlDia(next);
}
