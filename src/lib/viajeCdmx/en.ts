/**
 * The CDMX–Xilitla trip in English (16 oct 2026): the page at
 * /en/huasteca-potosina-from-mexico-city, for foreigners living in or visiting
 * Mexico City (Juárez, Roma and Condesa are a short walk from the Angel).
 *
 * Same trip, same photos and same numbers as `config.ts` — every hour, count
 * and price is read from there, never typed here. If the Spanish itinerary
 * changes, this file changes with it.
 */
import {
  ASIENTOS_URVAN, CAPACIDAD_INICIAL, DESAYUNOS, DIAS, HORA_CITA, HORA_LLEGADA, HORA_REGRESO, HORA_SALIDA, HORA_SALIDA_REGRESO, INCLUIDO, ITINERARIO, NOCHES,
  type DiaItinerario, type Incluido,
} from "./config";

export const VIAJE_RUTA_EN = "/en/huasteca-potosina-from-mexico-city";
export const VIAJE_NOMBRE_EN = "Gran Huasteca from Mexico City";

export const NOCHES_TEXTO_EN = `${NOCHES} night${NOCHES === 1 ? "" : "s"}`;
export const DURACION_TEXTO_EN = `${DIAS} days and ${NOCHES_TEXTO_EN}`;
export const REGRESO_TEXTO_EN = `on Monday: you leave Xilitla at ${HORA_SALIDA_REGRESO} and reach Mexico City around ${HORA_REGRESO}`;

/** The itinerary, moment by moment, on the same photos as the Spanish one. */
export const ITINERARIO_EN: DiaItinerario[] = [
  {
    ...ITINERARIO[0],
    diaSemana: "Friday",
    titulo: "Arrive in Xilitla + the Surrealist Route",
    momentos: [
      { hora: `Thu ${HORA_CITA}`, texto: "Meet us at the Angel of Independence." },
      { hora: HORA_SALIDA, texto: "We leave in a Nissan Urvan with a professional driver. You sleep on the way.", incluido: true },
      { hora: HORA_LLEGADA, texto: "Arrive in Xilitla at Hotel Paraíso Encantado. We store your bag.", incluido: true },
      { hora: "8:15 am", texto: "Breakfast at El Papán Huasteco, the hotel's restaurant.", incluido: true },
      { hora: "9:45 am", texto: "Edward James's Las Pozas, about an hour and a half with the garden's guide. Entry fee included.", incluido: true },
      { hora: "11:45 am", texto: "The Huichihuayán spring: you swim here.", incluido: true },
      { hora: "1:00 pm", texto: "The Quilas cave and then the Castillo de la Salud.", incluido: true },
      { hora: "3:30 pm", texto: "Back at the hotel for check-in. Lunch and a free evening in the Pueblo Mágico." },
    ],
    alt: "The stairway to heaven at Edward James's Las Pozas, with the Xilitla mountains behind",
    fotos: [
      { src: ITINERARIO[0].fotos[0].src, alt: "The Huichihuayán spring: a turquoise pool between the trees" },
      { src: ITINERARIO[0].fotos[1].src, alt: "The Quilas cave: sunlight between the rock walls" },
      { src: ITINERARIO[0].fotos[2].src, alt: "The colorful towers of the Castillo de la Salud" },
    ],
  },
  {
    ...ITINERARIO[1],
    diaSemana: "Saturday",
    titulo: "Tamul Expedition",
    momentos: [
      { hora: "7:00 am", texto: "Breakfast at El Papán Huasteco.", incluido: true },
      { hora: "7:45 am", texto: "We head to the Tampaón River.", incluido: true },
      { hora: "10:00 am", texto: "Paddle a canoe up the Tampaón canyon, about an hour, to Tamul waterfall, the tallest in San Luis Potosí (105 m).", incluido: true },
      { hora: "12:30 pm", texto: "Swim and jump into the Cueva del Agua, a turquoise sinkhole.", incluido: true },
      { hora: "2:30 pm", texto: "Lunch on the road (not included: you choose where and how much)." },
      { hora: "5:00 pm", texto: "Sótano de las Huahuas: a 20-minute walk to the edge of a 478 m pit and, at sunset, thousands of birds spiraling back in.", incluido: true },
      { hora: "8:30 pm", texto: "Back at the hotel. Dinner on your own in town." },
    ],
    alt: "Two travelers in front of Tamul waterfall",
    fotos: [
      { src: ITINERARIO[1].fotos[0].src, alt: "Tamul waterfall seen from the river" },
      { src: ITINERARIO[1].fotos[1].src, alt: "Jumping into the Cueva del Agua" },
      { src: ITINERARIO[1].fotos[2].src, alt: "Birds flying back into the Sótano de las Huahuas at sunset" },
    ],
  },
  {
    ...ITINERARIO[2],
    diaSemana: "Sunday",
    titulo: "Meco Waterfalls",
    momentos: [
      { hora: "7:00 am", texto: "Breakfast at El Papán Huasteco.", incluido: true },
      { hora: "7:45 am", texto: "We head to El Naranjo.", incluido: true },
      { hora: "10:30 am", texto: "Meco waterfall by boat, with a swim in the turquoise river.", incluido: true },
      { hora: "12:00 pm", texto: "A short, flat walk to the Meco lookout.", incluido: true },
      { hora: "1:30 pm", texto: "Lunch on the road (not included)." },
      { hora: "3:00 pm", texto: "El Salto, the double waterfall.", incluido: true },
      { hora: "8:00 pm", texto: "Back at the hotel. Last night in Xilitla." },
    ],
    alt: "Meco waterfall and its turquoise river, seen from above",
    fotos: [
      { src: ITINERARIO[2].fotos[0].src, alt: "By boat toward Meco waterfall" },
      { src: ITINERARIO[2].fotos[1].src, alt: "The Meco lookout" },
      { src: ITINERARIO[2].fotos[2].src, alt: "The turquoise river between cypress trees" },
    ],
  },
  {
    ...ITINERARIO[3],
    diaSemana: "Monday",
    titulo: "Free morning + the ride back",
    momentos: [
      { hora: "8:00 am", texto: "Breakfast at El Papán Huasteco.", incluido: true },
      { hora: "9:00 am", texto: "Free morning in downtown Xilitla. Optional, at extra cost: the Coffee Trail (8:30 am to 12:00 pm)." },
      { hora: HORA_SALIDA_REGRESO, texto: "Check-out and departure to Mexico City.", incluido: true },
      { hora: "3:00 pm", texto: "Lunch stop in Jalpan (not included)." },
      { hora: HORA_REGRESO, texto: "Approximate arrival at the Angel of Independence. On a holiday Monday it can be 9:00 pm because of traffic into the city." },
    ],
    alt: "Hotel Paraíso Encantado, with its pool in the jungle",
    fotos: [],
  },
];

/** What's included, as photo cards. Same photos and order as `INCLUIDO`. */
const INCLUIDO_TEXTO_EN: Pick<Incluido, "titulo" | "detalle" | "alt">[] = [
  { titulo: "Round-trip transport", detalle: "A Nissan Urvan with a driver, from the Angel of Independence to Xilitla and back, plus every transfer to the tours.", alt: "The tour van in front of the hotel in Xilitla" },
  { titulo: `${NOCHES_TEXTO_EN} at Hotel Paraíso Encantado`, detalle: "Friday, Saturday and Sunday nights in Xilitla, a 5-minute walk from Las Pozas.", alt: "Hotel Paraíso Encantado, with its pool in the jungle" },
  { titulo: `${DESAYUNOS} breakfasts at El Papán Huasteco`, detalle: "Friday to Monday, at the hotel's restaurant, cooked over a wood fire.", alt: "Chilaquiles with arrachera at El Papán Huasteco" },
  { titulo: "Surrealist Route", detalle: "Edward James's Las Pozas, the Huichihuayán spring, the Quilas cave and the Castillo de la Salud, with a guide.", alt: "A traveler sitting among the structures of Las Pozas" },
  { titulo: "Tamul Expedition", detalle: "Canoe up the Tampaón canyon to Tamul waterfall, the Cueva del Agua and the Sótano de las Huahuas at sunset.", alt: "A group canoeing on the Tampaón River, between waterfalls" },
  { titulo: "Meco Waterfalls", detalle: "Meco waterfall by boat, with a swim, the Meco lookout and El Salto, the double waterfall.", alt: "Meco waterfall and its turquoise river, seen from above" },
  { titulo: "Guides, entry fees and gear", detalle: "NOM-09 certified guides, all entry fees on the three tours, life jackets and helmets, and a first-aid kit.", alt: "A group with their guide on the riverbank" },
];
export const INCLUIDO_EN: Incluido[] = INCLUIDO.map((x, i) => ({ ...x, ...INCLUIDO_TEXTO_EN[i] }));

export const INCLUYE_EN: string[] = [
  `Round-trip transport Mexico City–Xilitla in a ${ASIENTOS_URVAN}-seat Nissan Urvan with a driver, from the Angel of Independence`,
  "Every transfer from the hotel to the tours and back",
  `${NOCHES_TEXTO_EN} at Hotel Paraíso Encantado (Friday, Saturday and Sunday), in a double room`,
  `${DESAYUNOS} breakfasts at El Papán Huasteco (Friday to Monday)`,
  "Surrealist Route with a guide: Edward James's Las Pozas, Huichihuayán spring, Quilas cave and Castillo de la Salud",
  "Tamul Expedition: canoe up the Tampaón canyon, Tamul waterfall, Cueva del Agua and Sótano de las Huahuas",
  "Meco Waterfalls: Meco waterfall by boat, the Meco lookout and El Salto",
  "Entry fees to every site on the three tours",
  "NOM-09 SECTUR certified guides (tours in Spanish, with basic English help)",
  "Safety gear (life jackets and helmets) and first-aid kit",
];

export const NO_INCLUYE_EN: string[] = [
  "Lunches and dinners: on the tours we stop where the food is good and everyone chooses",
  "Snacks and drinks at the stops",
  "Optional extras, like the Coffee Trail on Monday",
  "Tips and personal expenses",
];

export const QUE_LLEVAR_EN: string[] = [
  "A travel pillow for Thursday night",
  "Swimsuit, towel, 2 dry changes of clothes and quick-dry clothing",
  "Water shoes or sneakers that can get wet",
  "Biodegradable sunscreen and bug spray",
  "A light jacket (Xilitla cools down at night)",
  "Passport or ID",
  "Cash in pesos for meals and snacks: there are no ATMs at the sites",
];

export const CUPO_TEXTO_EN = `${CAPACIDAD_INICIAL} seats per departure`;

/** What we send to WhatsApp, with the date if one was picked. */
export function mensajeWhatsAppEn(fechaTexto?: string): string {
  return fechaTexto
    ? `Hi! I'm interested in the Gran Huasteca trip from Mexico City on ${fechaTexto}.`
    : "Hi! I'm interested in the Gran Huasteca trip from Mexico City.";
}
