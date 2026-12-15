import React from "react";
import { beforeAll, describe, it, expect } from "vitest";
import { TOURS_DB, TOURS_RETIRADOS } from "@/lib/tours";

// llmsTxt importa TourDeparture.tsx (JSX con el runtime clásico): sin React
// global, el import truena en vitest. Por eso se carga en beforeAll.
type BuildTourMd = typeof import("@/lib/llmsTxt").buildTourMd;
let buildTourMd: BuildTourMd;
beforeAll(async () => {
  (globalThis as { React?: typeof React }).React = React;
  buildTourMd = (await import("@/lib/llmsTxt")).buildTourMd;
});

// /tours/<slug>.md: la versión en texto de cada tour para asistentes de IA.
describe("buildTourMd", () => {
  it("cada tour vigente tiene su Markdown, en los dos idiomas, con su URL y su precio", () => {
    for (const t of TOURS_DB) {
      for (const locale of ["es", "en"] as const) {
        const md = buildTourMd(t.slug, locale);
        expect(md, `${t.slug} ${locale}`).toBeTruthy();
        expect(md).toContain(`/tours/${t.slug}`);
        expect(md).toMatch(/\$[\d,]+ MXN/);
        expect(md).not.toMatch(/Versión Markdown|Markdown version/);
      }
    }
  });

  it("un tour retirado o inexistente no tiene Markdown", () => {
    Array.from(TOURS_RETIRADOS).forEach((slug) => expect(buildTourMd(slug)).toBeNull());
    expect(buildTourMd("no-existe")).toBeNull();
  });
});
