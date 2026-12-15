/**
 * Guías de temporada (2 dic 2026): que todo salga del catálogo, que la
 * «respuesta corta» se pueda citar (40–70 palabras) y que las rutas de las
 * temporadas, las páginas y la gemela en inglés no se desparejen.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GUIAS_TEMPORADA, datosGuiaTemporada, martesDeTemporada } from "@/lib/guiaTemporada";
import { getGuiaTemporada, guiaDeRuta, hechosDeTemporada, RUTAS_GUIA } from "@/lib/i18n/guiaTemporada.en";
import { temporadaPorId } from "@/lib/temporadasProximas";

const palabras = (s: string) => s.trim().split(/\s+/).length;

describe("guías de temporada", () => {
  for (const id of GUIAS_TEMPORADA) {
    for (const locale of ["es", "en"] as const) {
      it(`${id} (${locale}): datos derivados y textos citables`, () => {
        const d = datosGuiaTemporada(id, locale);
        const t = getGuiaTemporada(id, locale);
        expect(d.tours).toHaveLength(6);
        for (const x of d.tours) expect(x.precio).toBeGreaterThanOrEqual(d.desdeMin.precio);
        expect(d.itinerario?.dias).toHaveLength(3);
        const r = t.respuesta(d);
        expect(palabras(r), r).toBeGreaterThanOrEqual(40);
        expect(palabras(r), r).toBeLessThanOrEqual(70);
        expect(r).toContain("MXN");
        const faq = t.faq(d);
        expect(faq.length).toBeGreaterThanOrEqual(8);
        expect(faq.length).toBeLessThanOrEqual(10);
        // Nunca una temperatura del agua: no tenemos el dato.
        expect(JSON.stringify(faq) + t.agua(d)).not.toMatch(/°/);
        expect(hechosDeTemporada(d, locale)).toContain(r);
      });
    }
  }

  it("diciembre viene de agua clara y Semana Santa de turquesa (regla del río)", () => {
    expect(datosGuiaTemporada("vacaciones-diciembre-2026", "es").agua).toBe("clara");
    expect(datosGuiaTemporada("semana-santa-2027", "es").agua).toBe("turquesa");
  });

  it("los martes de Las Pozas cerrado caen bien", () => {
    expect(martesDeTemporada(temporadaPorId("vacaciones-diciembre-2026")!)).toEqual(["2026-12-22", "2026-12-29", "2027-01-05"]);
    expect(martesDeTemporada(temporadaPorId("semana-santa-2027")!)).toEqual(["2027-03-23", "2027-03-30"]);
  });

  it("las rutas de TEMPORADAS, de RUTAS_GUIA y las páginas coinciden", () => {
    const raiz = path.resolve(__dirname, "../../app");
    for (const id of GUIAS_TEMPORADA) {
      const r = RUTAS_GUIA[id];
      expect(temporadaPorId(id)?.guia).toEqual({ es: r.es, en: r.en });
      expect(r.en).toBe(`/en${r.enSinPrefijo}`);
      expect(guiaDeRuta(r.es)).toBe(id);
      expect(fs.existsSync(path.join(raiz, r.es, "page.tsx"))).toBe(true);
      const en = fs.readFileSync(path.join(raiz, r.en, "page.tsx"), "utf8");
      expect(en).toContain(`../..${r.es}/page`);
    }
  });
});
