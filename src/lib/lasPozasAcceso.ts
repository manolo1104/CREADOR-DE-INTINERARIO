/**
 * 🔴 Cómo se entra HOY a Las Pozas (portada oficial laspozasxilitla.org.mx,
 * leída el 19 oct 2026): POR AHORA NO HAY VENTA EN LÍNEA. El turno se reserva
 * sin costo en el sistema oficial (hasta 60 días antes) y se paga SOLO en la
 * taquilla de la entrada del jardín, el día de la visita, en efectivo o con
 * tarjeta. La guía es obligatoria. Quien llega tarde pierde el turno.
 *
 * La página «Planea tu visita» del mismo sitio sigue enseñando el esquema de
 * principios de 2026 ($170 en línea / $180 en taquilla): está vieja, y diez
 * artículos del blog la habían copiado. Evidencia en
 * ~/Documents/paraiso-medicion/seo-oct19/evidencia/las-pozas-boletos-19oct.md.
 *
 * Lo usan la ficha del jardín (`destinos.ts`, y su traducción), las correcciones del
 * blog (`blogSeo.ts`) y la venta de boletos (`lib/jardin/config.ts`, 27 nov 2026): si el jardín cambia una tarifa o el horario, se cambia
 * AQUÍ y todo lo demás lo sigue.
 */
export const POZAS_ACCESO = {
  /** El sistema donde se reserva el turno (la portada oficial enlaza aquí). */
  reservaUrl: "https://boletos.laspozasxilitla.org.mx/guest",
  reservaHastaDias: 60,
  /** MXN por adulto. */
  adulto: 180,
  /** MXN: niños de 6 a 12 años y adultos de 65 o más. Los menores de 6 no pagan. */
  reducida: 120,
  /** MXN por persona: guía obligatoria en español / en otro idioma. */
  guiaEspanol: 30,
  guiaOtroIdioma: 60,
  abre: "9:00",
  cierra: "18:00",
  ultimoAcceso: "16:00",
  /** Minutos antes del turno: si llegas tarde, lo pierdes. */
  llegarAntesMin: 10,
} as const;
