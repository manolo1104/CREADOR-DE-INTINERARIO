/**
 * Los 4 estilos en que el inicio ordena el catálogo (rediseño del 23 dic 2026,
 * brief de Manolo). Aquí solo vive QUÉ recorrido va en qué estilo y en qué
 * orden: nombre, precio, duración, nivel y salida salen de `TOURS_DB`.
 *
 * Son distintos de `TOUR_CATEGORIAS` (ecoturismo, aventura, extremo) a
 * propósito: aquellas dicen qué tan exigente es, estas a qué viene la gente.
 * Un recorrido nuevo que no se apunte aquí sale al final de «Cascadas y ríos»
 * y avisa en desarrollo: nunca desaparece del inicio en silencio.
 */
import { TOURS_DB } from "./tours";

export interface EstiloInicio {
  id: string;
  nombre: { es: string; en: string };
  linea: { es: string; en: string };
  foto: string;
  fotoPos?: string;
  fotoAlt: { es: string; en: string };
  tours: string[];
}

export const ESTILOS_INICIO: EstiloInicio[] = [
  {
    id: "cascadas",
    nombre: { es: "Cascadas y ríos", en: "Waterfalls and rivers" },
    linea: {
      es: "Tamul en canoa, el Meco, Puente de Dios y pozas para nadar.",
      en: "Tamul by canoe, El Meco, Puente de Dios and pools to swim in.",
    },
    foto: "/imagenes/tours/tamul/pareja-frente-a-tamul.jpg",
    fotoPos: "50% 50%",
    fotoAlt: {
      es: "Una pareja frente a la Cascada de Tamul, sobre el río Tampaón",
      en: "A couple in front of Tamul Waterfall, on the Tampaón River",
    },
    tours: ["expedicion-tamul", "cascadas-del-meco", "ruta-acuatica-puente-de-dios", "paraiso-escalonado-minas-micos"],
  },
  {
    id: "xilitla",
    nombre: { es: "Xilitla surrealista", en: "Surreal Xilitla" },
    linea: {
      es: "Las Pozas de Edward James, café de finca y una gruta de noche.",
      en: "Edward James's Las Pozas, farm coffee and a cave by night.",
    },
    foto: "/imagenes/tours/edward-james/hero.jpg",
    fotoPos: "60% 50%",
    fotoAlt: {
      es: "Las estructuras de Edward James entre la selva, en Las Pozas, Xilitla",
      en: "Edward James's structures in the jungle at Las Pozas, Xilitla",
    },
    tours: ["ruta-surrealista-edward-james", "eden-en-el-jardin", "travesia-del-cafe", "gruta-de-xilo"],
  },
  {
    id: "sotanos",
    nombre: { es: "Sótanos, aves y nubes", en: "Sinkholes, birds and clouds" },
    linea: {
      es: "Miles de aves saliendo del abismo y amaneceres sobre las nubes.",
      en: "Thousands of birds leaving the abyss and sunrises above the clouds.",
    },
    foto: "/imagenes/sotano-de-las-golondrinas/hero.jpg",
    fotoPos: "58% 50%",
    fotoAlt: {
      es: "Aves volando en la boca del Sótano de las Golondrinas",
      en: "Birds flying at the mouth of the Sótano de las Golondrinas",
    },
    tours: ["tour-sotano-de-las-golondrinas", "olla-de-la-luz", "amanecer-de-nubes"],
  },
  {
    id: "adrenalina",
    nombre: { es: "Adrenalina", en: "Adrenaline" },
    linea: {
      es: "Rápidos clase III, rappel en sótanos y RZR por la selva.",
      en: "Class III rapids, sinkhole rappelling and RZRs in the jungle.",
    },
    foto: "/imagenes/rio-tampaon-rafting/gallery-5.webp",
    fotoPos: "50% 50%",
    fotoAlt: {
      es: "Grupo en balsa bajando los rápidos del río Tampaón",
      en: "A group rafting the rapids of the Tampaón River",
    },
    tours: [
      "rafting-rio-tampaon", "rzr-xilitla", "rappel-tamul",
      "rappel-sotano-del-cepillo", "rappel-sotano-de-las-huahuas", "rappel-sotano-de-las-golondrinas",
    ],
  },
];

/** Los que están en el catálogo y nadie apuntó arriba. */
export const TOURS_SIN_ESTILO: string[] = TOURS_DB
  .map((t) => t.slug)
  .filter((s) => !ESTILOS_INICIO.some((e) => e.tours.includes(s)));

if (process.env.NODE_ENV !== "production" && TOURS_SIN_ESTILO.length) {
  console.warn(`[estilosInicio] recorridos sin estilo: ${TOURS_SIN_ESTILO.join(", ")}`);
}
