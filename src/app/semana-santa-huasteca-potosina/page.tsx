import { headers } from "next/headers";
import { asLocale } from "@/lib/i18n/config";
import { GuiaTemporada, metadataGuiaTemporada } from "@/components/temporadas/GuiaTemporada";

// Guía de temporada: Semana Santa y Pascua (2 dic 2026). Plantilla y textos compartidos en
// components/temporadas/GuiaTemporada.tsx; la gemela en inglés reexporta esta.
const ID = "semana-santa-2027" as const;
const idioma = () => asLocale(headers().get("x-locale"));

export function generateMetadata() {
  return metadataGuiaTemporada(ID, idioma());
}

export default function Page() {
  return <GuiaTemporada id={ID} locale={idioma()} />;
}
