import { afterEach, describe, expect, it } from "vitest";
import { LIGAS_DESTINO_A_XO, ligasXoDeDestino } from "@/lib/ligasXilitla4x4";
import { DESTINOS_DB } from "@/lib/destinos";

describe("ligas a Xilitla 4x4", () => {
  const antes = process.env.NEXT_PUBLIC_XO_PUBLICADO;
  afterEach(() => {
    if (antes === undefined) delete process.env.NEXT_PUBLIC_XO_PUBLICADO;
    else process.env.NEXT_PUBLIC_XO_PUBLICADO = antes;
  });

  it("apagadas no pintan nada", () => {
    delete process.env.NEXT_PUBLIC_XO_PUBLICADO;
    for (const slug of Object.keys(LIGAS_DESTINO_A_XO)) expect(ligasXoDeDestino(slug, false)).toEqual([]);
  });

  it("encendidas apuntan a xilitla4x4.com, con /en en inglés", () => {
    process.env.NEXT_PUBLIC_XO_PUBLICADO = "1";
    expect(ligasXoDeDestino("olla-de-la-luz", false)[0].href).toBe("https://xilitla4x4.com/senderismo-xilitla/olla-de-la-luz");
    expect(ligasXoDeDestino("olla-de-la-luz", true)[0].href).toBe("https://xilitla4x4.com/en/senderismo-xilitla/olla-de-la-luz");
    expect(ligasXoDeDestino("huasteca-cualquiera", false)).toEqual([]);
  });

  it("cada ficha con ligas existe en Huasteca", () => {
    const slugs = new Set(DESTINOS_DB.map((d) => d.slug));
    for (const slug of Object.keys(LIGAS_DESTINO_A_XO)) expect(slugs.has(slug)).toBe(true);
  });
});
