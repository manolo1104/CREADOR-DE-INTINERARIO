import { headers } from "next/headers";
import { asLocale } from "@/lib/i18n/config";
import { GuiaTemporada, metadataGuiaTemporada } from "@/components/temporadas/GuiaTemporada";

// Guía de temporada: Vacaciones de diciembre (Navidad y Año Nuevo) (2 dic 2026). Plantilla y textos compartidos en
// components/temporadas/GuiaTemporada.tsx; la gemela en inglés reexporta esta.
const ID = "vacaciones-diciembre-2026" as const;
const idioma = () => asLocale(headers().get("x-locale"));

export function generateMetadata() {
  return metadataGuiaTemporada(ID, idioma());
}

export default function Page() {
  return <GuiaTemporada id={ID} locale={idioma()} />;
}
