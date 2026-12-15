/**
 * Lo que la ficha de tour NO decía: qué NO incluye, qué llevar, y los
 * requisitos físicos y de edad.
 *
 * Hasta agosto de 2026 la ficha solo listaba `incluye`. El "No incluye" vivía
 * suelto en /precios y en /paquetes, el "Qué llevar" en /info-practica, y la
 * edad mínima no existía en ninguna parte — ni siquiera en el rafting Clase III
 * ni en el rappel de 105 m, que es donde más importa.
 *
 * REGLA: aquí no se inventa nada. Cada línea sale de texto ya publicado en el
 * sitio (descripciones de `tours.ts`, respuestas de `tourFaqs.ts`, la sección
 * "No incluye" de /precios o el "Qué llevar" de /info-practica). Cuando un dato
 * no existe —caso de la edad mínima en varios tours— se deja `undefined` y la
 * ficha invita a preguntar, en lugar de publicar un número inventado.
 */

export interface TourRequisitos {
  /** Se suma a NO_INCLUYE_BASE, salvo que `reemplazaBase` sea true. */
  noIncluye?: string[];
  reemplazaBase?: boolean;
  queLlevar?: string[];
  /** Condiciones físicas, de salud o de manejo relevantes para decidir. */
  requisitos?: string[];
  /**
   * Solo si está publicada en algún lado o la dictó Manolo. `undefined` = no hay dato.
   *
   * 2 oct 2026, Manolo: rappel, rafting, Gruta de Xilo, Amanecer de Nubes y Olla de
   * la Luz son "desde 8 años". 2 dic 2026, Manolo: rafting desde 11; los 4 rappeles
   * y todo lo que va en RZR (RZR y Travesía del Café) desde 12. Es INFORMATIVA (eligió "solo mostrarlo"): la reserva
   * sigue vendiendo boleto de niño en esos cinco, nada la bloquea.
   *
   * 🔴 La ficha pinta "Edad mínima: N años." y pega `edadNota` detrás: la nota de un
   * recorrido con edad mínima NO repite la edad, o sale dos veces seguidas.
   */
  edadMinima?: number;
  /** Matiz de edad cuando no hay un mínimo duro (recomendaciones). */
  edadNota?: string;
  /**
   * Edad RECOMENDADA, sin ser mínimo: el número que ya dice `edadNota` ("Recomendamos
   * a partir de 5 años…"), suelto para que el comparador lo pinte sin leer la frase
   * (que solo existe en español).
   */
  edadRecomendada?: number;
}

/** Aplica a todos los tours de un día. Copiado de la sección "No incluye" de /precios. */
export const NO_INCLUYE_BASE = [
  "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
  "Comidas y cenas fuera del desayuno",
  // 17 nov 2026 (Manolo): el seguro solo va incluido en rafting y RZR,
  // y los tres reemplazan esta base. En los demás es opcional.
  "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
  "Propinas (opcionales, siempre agradecidas)",
  "Souvenirs y gastos personales",
];

/** Equipaje mínimo para cualquier recorrido de agua. Resumido de /info-practica. */
export const QUE_LLEVAR_BASE = [
  "Aqua shoes o tenis que se puedan mojar (indispensables en ríos y pozas)",
  "Traje de baño y una muda completa de ropa seca",
  "Ropa de secado rápido y gorra o sombrero",
  "Bloqueador y repelente BIODEGRADABLES (son los únicos permitidos en el agua)",
  "Efectivo para gastos personales: en los parajes no hay cajero",
  "INE o pasaporte vigente",
];

export const TOUR_REQUISITOS: Record<string, TourRequisitos> = {
  "tour-rzr-xilitla": {
    // descripcionLarga: "No incluye transporte hasta Xilitla ni alimentos."
    noIncluye: [
      "Transporte hasta Xilitla (el punto de encuentro es nuestra base)",
      "Alimentos: este recorrido no lleva desayuno incluido",
    ],
    reemplazaBase: true,
    // tourFaqs "¿Qué debo llevar?"
    queLlevar: [
      "Ropa que se pueda ensuciar y mojar",
      "Calzado cerrado",
      "Bloqueador",
      "Una muda de cambio — vas a salir con barro, es parte de la diversión",
    ],
    requisitos: [
      "El conductor debe ser mayor de edad. Si prefieres no manejar, puedes ir de copiloto",
      "No se necesita experiencia: hay briefing de manejo y un guía instructor abre la ruta",
      "Edad mínima 12 años para subir, también de copiloto o atrás. Avísanos las edades al reservar",
    ],
    // 2 dic 2026 (Manolo): rappeles y RZR desde 12 años; rafting desde 11.
    edadMinima: 12,
  },

  "tour-rappel-tamul": {
    // El traslado desde Ciudad Valles o Xilitla y el desayuno SÍ van incluidos
    // (27 nov 2026); la comida no.
    noIncluye: [
      "Comida: va incluido el desayuno",
      "Cómo llegar hasta Ciudad Valles o Xilitla, que es de donde sale la unidad",
      "Propinas y gastos personales",
    ],
    reemplazaBase: true,
    queLlevar: [
      "Ropa deportiva cómoda que se pueda mojar",
      "Calzado cerrado con suela firme",
      "Bloqueador",
      "Nosotros ponemos arnés, casco, guantes y cuerdas",
    ],
    requisitos: [
      "No se necesita experiencia previa: el primer descenso es 100 % guiado por guías de alta montaña",
      "Las fotos y el video con GoPro 13 y el video con dron van incluidos, sin costo extra",
      "Se reserva desde 1 persona: si vas solo, se suman $700 al precio",
    ],
    edadMinima: 12,
    edadNota: "Si viajas con menores, cuéntanos su edad y complexión al reservar: confirmamos contigo que el descenso sea apto.",
  },

// 🟢 27 nov 2026: los tres rappeles en sótanos. Edad, peso, mínimo e incluye
  // son de Manolo; el resto, de las fichas de tours.ts.
  "tour-rappel-cepillo": {
    reemplazaBase: true,
    noIncluye: [
      "Comida y cena: va incluido el desayuno",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Ropa deportiva cómoda y que se pueda ensuciar",
      "Calzado cerrado con suela firme",
      "Agua y algo de comer para el día",
      "Una muda de ropa para el regreso",
      "Nosotros ponemos el equipo de seguridad",
    ],
    requisitos: [
      "Edad mínima 12 años y peso máximo 100 kg por persona: dinos el peso de cada quien al reservar",
      "No se necesita experiencia previa: antes de bajar hay briefing de seguridad con el instructor",
      "Es un día completo en la sierra de Aquismón: el descenso es de más de 120 metros",
      "Se reserva desde 1 persona: si vas solo, se suman $700 al precio",
    ],
    edadMinima: 12,
  },

  "tour-rappel-huahuas": {
    reemplazaBase: true,
    noIncluye: [
      "Comida y cena: va incluido el desayuno",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Ropa deportiva cómoda y que se pueda ensuciar",
      "Calzado cerrado con suela firme",
      "Agua y algo de comer para el día",
      "Una muda de ropa para el regreso",
      "Nosotros ponemos el equipo de seguridad",
    ],
    requisitos: [
      "Edad mínima 12 años y peso máximo 100 kg por persona: dinos el peso de cada quien al reservar",
      "No se necesita experiencia previa: antes de bajar hay briefing de seguridad con el instructor",
      "Es un día largo en la sierra: conviene buena condición física",
      "El sótano es Monumento Natural: se respetan las reglas de la comunidad (sin drones, sin basura y en silencio cerca de las aves)",
      "Se reserva desde 1 persona: si vas solo, se suman $700 al precio",
    ],
    edadMinima: 12,
  },

  "tour-rappel-golondrinas": {
    reemplazaBase: true,
    noIncluye: [
      "Comida y cena: va incluido el desayuno",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Ropa deportiva cómoda y que se pueda ensuciar",
      "Calzado cerrado con suela firme",
      "Agua y algo de comer para el día",
      "Una muda de ropa para el regreso",
      "Nosotros ponemos el equipo de seguridad",
    ],
    requisitos: [
      "Edad mínima 12 años y peso máximo 100 kg por persona: dinos el peso de cada quien al reservar",
      "No se necesita experiencia previa: antes de bajar hay briefing de seguridad con el instructor",
      "Es un día largo y el descenso es de 376 metros en caída libre: conviene buena condición física",
      "Se baja solo cuando las aves ya salieron y la comunidad lo permite; en temporada de anidación se cierra, así que al reservar confirmamos que tu fecha esté abierta",
      "El sótano es Monumento Natural: sin drones, sin basura y en silencio cerca de las aves",
      "Se reserva desde 1 persona: si vas solo, se suman $700 al precio",
    ],
    edadMinima: 12,
  },

  "tour-rafting-tampaon": {
    // OJO: este tour SÍ lleva comida incluida (la eliges antes o después de la
    // actividad), así que no puede heredar el "no incluye comidas" de la base.
    noIncluye: [
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Desayuno: lo que va incluido es una comida, que eliges antes o después del descenso",
      "Cenas y consumos adicionales",
      "Propinas y gastos personales",
    ],
    reemplazaBase: true,
    queLlevar: [
      "Traje de baño o ropa que se pueda mojar",
      "Calzado acuático o tenis que se puedan mojar, con calcetines para evitar ampollas",
      "Bloqueador biodegradable",
      "Muda completa de ropa seca para el regreso",
    ],
    requisitos: [
      "No necesitas saber nadar: vas con chaleco y casco todo el descenso y el guía certificado va dentro de la balsa",
      "No necesitas experiencia: antes de tocar el agua recibes briefing de seguridad y técnica de remado",
      "La GoPro solo se permite con soporte de pecho o casco: las dos manos deben quedar libres",
      "La salida se confirma según el nivel del río; en temporada de lluvias (julio–septiembre) puede reprogramarse",
    ],
    edadMinima: 11,
    edadNota: "Si viajas con menores, cuéntanos sus edades al reservar: en rápidos Clase III confirmamos contigo que la salida sea apta.",
  },

  "tour-tamul": {
    requisitos: [
      "No necesitas saber nadar: se usa chaleco salvavidas durante toda la travesía",
      "Pasamos por ti hacia las 8:00 AM; la noche anterior, entre 8 y 9 PM, tu guía te escribe por WhatsApp con la hora exacta",
      "Si te mareas en lancha, toma tu medicamento antes: son cerca de una hora de remo hasta la cascada",
      "En Tamul, antes de subir a la canoa, cada persona firma una carta responsiva",
    ],
  },

  "tour-edward-james": {
    requisitos: [
      "El terreno de Las Pozas es irregular, con escaleras y superficies húmedas",
      "Se pasa cerca de 1 h 30 en Las Pozas (visita guiada) y 1 h en Huichihuayán",
    ],
    edadNota: "Sin restricción de edad. Para menores de 5 años recomendamos cuidado extra por lo irregular del terreno.",
  },

  "tour-meco": {
    requisitos: [
      "Dificultad baja, apto para adultos mayores: el acceso a los miradores es caminata corta y plana",
      "Todas las pozas del recorrido son aptas para nadar, con chaleco incluido",
    ],
  },

  "tour-minas-micos": {
    requisitos: [
      "Es uno de los recorridos más aptos para familias; hay chalecos para todos",
      "El agua está entre 18 y 22 °C: refrescante, no helada",
    ],
  },

  "tour-puente-dios": {
    requisitos: [
      "El chaleco salvavidas es obligatorio dentro del Puente de Dios",
      "El descenso al Puente de Dios es por escalones: cuenta con eso si te cuesta bajar escaleras",
      "El agua está entre 18 y 22 °C",
      "La Hacienda Los Gómez está incluida, sin costo adicional",
    ],
    edadNota: "Recomendamos a partir de 5 años por los escalones de bajada.",
    edadRecomendada: 5,
  },

  "tour-buceo-media-luna": {
    // faqEntries de la ficha: "Es una actividad para mayores de 10 años" y
    // "la entrada al parque se paga aparte en sitio".
    noIncluye: [
      "Transporte a la Laguna de la Media Luna, en Rioverde (llegas por tu cuenta)",
      "Entrada al parque, que se paga aparte en sitio",
      "Comidas y gastos personales",
    ],
    reemplazaBase: true,
    // La descripcionLarga de este tour sí publica condiciones de salud reales.
    queLlevar: [
      "Traje de baño",
      "Toalla",
      "Efectivo para la entrada al parque",
    ],
    requisitos: [
      "Actividad para mayores de 10 años con buena salud: no aplica descuento de niños",
      "NO es apta para personas con problemas respiratorios, cardiovasculares o afecciones de oído",
      "NO es apta para mujeres embarazadas",
      "No se puede bucear bajo efectos de alcohol o drogas",
      "No se necesita certificación previa: son 4 horas de capacitación y la inmersión va siempre acompañada por un instructor PADI",
    ],
    edadMinima: 10,
  },

  "tour-travesia-cafe": {
    // Su `incluye` no lleva desayuno y la recogida es solo en Xilitla, no en
    // Ciudad Valles como el resto de los tours.
    noIncluye: [
      "Cómo llegar a Xilitla (la recogida es en tu hospedaje dentro de Xilitla)",
      "Alimentos: este recorrido no lleva desayuno ni comida incluidos",
      "El café que te lleves de la finca",
      "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
      "Propinas y gastos personales",
    ],
    reemplazaBase: true,
    queLlevar: [
      "Ropa cómoda y calzado cerrado: el camino a la finca es de terracería",
      "Una capa ligera — en la sierra refresca",
      "Bloqueador y gorra",
      "Efectivo si quieres llevarte café de la finca",
    ],
    requisitos: [
      "Recorrido tranquilo, sin exigencia física; se sube a la finca en RZR, así que es desde 12 años",
      "Sale con un mínimo de 2 personas",
    ],
    // 2 dic 2026 (Manolo): todo lo que va en RZR es desde 12 años.
    edadMinima: 12,
  },

  "tour-eden-jardin": {
    // Reemplaza la base: aquí no hay desayuno que excluir ni traslado largo
    // —el precio ya trae el de Xilitla— y sí hay prohibiciones del recinto que
    // no aparecen en ningún otro recorrido. Todo sale del reglamento que la
    // Fundación Las Pozas entrega por escrito, no se inventa nada.
    noIncluye: [
      "Cómo llegar a Xilitla (autobús o vuelo); el traslado dentro de Xilitla sí va incluido",
      "Alimentos y bebidas: la experiencia empieza muy temprano y no lleva desayuno",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
      "Peticiones especiales fuera del recorrido, que el jardín cotiza aparte",
      "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
    ],
    reemplazaBase: true,
    queLlevar: [
      "Calzado cerrado y con buen agarre: es obligatorio y el sendero amanece húmedo",
      "Ropa adecuada para caminar en selva; el reglamento del jardín exige vestimenta apropiada",
      "Una capa ligera: a las 7 de la mañana la sierra está fresca",
      "Repelente y bloqueador",
      "Cámara o teléfono (drones y tripiés no están permitidos)",
      "Efectivo para gastos personales: en el jardín no hay cajero",
    ],
    requisitos: [
      "Máximo 7 personas por experiencia; no se permite el acceso a más",
      "Hay que ir acompañado del guía en todo momento",
      "En las estructuras clasificadas de riesgo no pueden subir 7 a la vez; en algunas se sube de una en una",
      "No se permiten actividades acuáticas",
      "No se permite el acceso con mascotas, drones ni tripiés",
      "El jardín es Monumento Artístico y Patrimonio Nacional (INBAL): la administración puede negar el ingreso de objetos que considere un riesgo para el patrimonio",
    ],
    edadNota: "No hay edad mínima, pero se camina por escaleras y pisos irregulares durante tres horas y muy temprano. Cuéntanos las edades al reservar y te decimos si conviene.",
  },

  // ── Los tres recorridos nuevos (28 sep 2026) ────────────────────────────
  // Ninguno es de agua abierta, así que la base de "qué llevar" —que es la de
  // ríos y pozas: aqua shoes, traje de baño, bloqueador biodegradable— no
  // aplica. Los tres traen la suya.

  // 🔴 `reemplazaBase: true` en los tres: la base dice "Comidas y cenas fuera
  // del desayuno", o sea que da a entender un desayuno que ninguno de los tres
  // lleva. En la Gruta, además, junto a un recorrido de noche.
  "tour-gruta-xilo": {
    reemplazaBase: true,
    noIncluye: [
      "Alimentos y bebidas: es un recorrido de noche y no lleva cena",
      "Traslado desde Ciudad Valles: tiene costo adicional (te lo cotizamos por WhatsApp)",
      "Ropa de cambio y calzado que se pueda mojar",
      "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Calzado cerrado con agarre que se pueda mojar: dentro de la gruta se camina sobre roca húmeda",
      "Una muda completa de ropa seca para el regreso",
      "Ropa que no te importe ensuciar",
      "Chamarra ligera: es de noche y dentro de la cueva refresca",
      "Efectivo para gastos personales",
      "INE o pasaporte vigente",
    ],
    requisitos: [
      "Es un recorrido NOCTURNO: la caminata de acceso son 15 a 20 minutos por la selva, ya oscureciendo",
      "Hay salida a las 8:00 PM (pasamos por ti hacia las 7:40) y a las 9:00 PM (hacia las 8:40). Son unas 3 horas: en la de las 8 vuelves entre las 10:30 y las 11:00 PM",
      "Dentro se recorren unos 900 metros; hay tramos donde se camina de pie y tramos donde hay que agacharse",
      "Casco y lámpara frontal van incluidos y son de uso obligatorio: te los entregamos al inicio, cuando pasamos por ti",
      "Si sufres de claustrofobia, este no es tu recorrido",
      "Te recogemos en tu hospedaje en Xilitla; desde Ciudad Valles también vamos por ti, con costo adicional que te cotizamos por WhatsApp, o llegas por tu cuenta",
    ],
    edadMinima: 8,
    edadNota: "Es una cueva de noche, con piso irregular y agua: cuéntanos las edades al reservar y lo valoramos juntos antes de apartar.",
  },

  // 🟢 19 nov 2026: todo dictado por Manolo ese día, salvo los 568 escalones,
  // la chamarra y la lámpara, que salen de la ficha del destino.
  "tour-golondrinas": {
    reemplazaBase: true,
    noIncluye: [
      "Alimentos: este recorrido no lleva desayuno ni comida",
      "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
      "Traslado desde Ciudad Valles: el precio es saliendo de Xilitla; desde Valles se suma el traslado (te lo cotizamos por WhatsApp)",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Ropa cómoda",
      "Calzado cómodo y cerrado: son 568 escalones de bajada y de subida",
      "Chamarra y lámpara si vas al amanecer: se sale de noche y en la sierra hace frío",
      "Cámara o celular sin flash: el flash no está permitido",
    ],
    requisitos: [
      "Tú eliges el horario: al amanecer (pasamos por ti a las 4:00 AM y vuelves entre las 11:00 AM y las 12:00 PM) o al atardecer (pasamos entre las 3:00 y las 4:00 PM y vuelves entre las 8:30 y las 9:00 PM). Son horas saliendo de Xilitla: desde Ciudad Valles cambian",
      "Las horas se pueden mover según a qué hora estén saliendo las aves: lo confirmamos con la gente de allá antes de pasar por ti",
      "Si está nublado, hace mucho frío o llueve, el recorrido no se hace porque las aves no salen; si lo cancelamos por clima, eliges reembolso completo o cambiar la fecha sin costo",
      "Son 568 escalones para bajar al borde y la subida de regreso es pesada",
      "Para asomarte al borde amarrado con cuerda, el peso máximo es de 90 kg (puede variar: esa parte la maneja la comunidad)",
      "No se permiten mascotas de ningún tipo, ni con ningún papel",
      "No se permiten cámaras con flash",
      "Sale con mínimo 2 personas",
    ],
    edadMinima: 3,
  },

  "tour-amanecer-nubes": {
    reemplazaBase: true,
    noIncluye: [
      "Desayuno: al bajar, gente de la comunidad ofrece comida con costo aparte, y en La Trinidad hay un restaurante",
      "Chamarra y calzado de montaña",
      "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
      "Traslado desde Ciudad Valles: tiene costo adicional (te lo cotizamos por WhatsApp)",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Calzado de montaña con buen agarre: se sube de noche y por sendero",
      "Chamarra que corte el viento — arriba hace frío de verdad aunque en Xilitla haga calor",
      "Lámpara frontal (llevamos de repuesto, pero la tuya se agradece)",
      "Agua y algo ligero para la subida (el desayuno se resuelve al bajar, en La Trinidad)",
      "Efectivo para la comida en La Trinidad y gastos personales",
      "INE o pasaporte vigente",
    ],
    requisitos: [
      "Se sale DE MADRUGADA: pasamos por ti entre las 4:00 y las 4:30 AM para llegar a la cima antes del amanecer, y vuelves entre las 12:00 y la 1:00 PM",
      "La caminata es de 40 minutos a 1 hora, unos 4 a 5 km en subida constante, casi toda a oscuras",
      "No hace falta experiencia de montaña, pero sí condición para caminar en pendiente",
      "El mar de nubes depende del clima: es frecuente, pero nadie lo puede garantizar",
      "Te recogemos en tu hospedaje en Xilitla; desde Ciudad Valles también vamos por ti, con costo adicional que te cotizamos por WhatsApp",
    ],
    edadMinima: 8,
    edadNota: "Es una caminata en pendiente, de madrugada y a oscuras: cuéntanos las edades al reservar y te decimos si conviene.",
  },

  "tour-olla-de-la-luz": {
    reemplazaBase: true,
    noIncluye: [
      "Alimentos: conviene llevar agua y algo de comer para la caminata",
      "Calzado de senderismo y chamarra o impermeable",
      "Seguro de viajero: es opcional, $80 por persona (pídelo al reservar)",
      "Traslado desde Ciudad Valles: tiene costo adicional (te lo cotizamos por WhatsApp)",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
    ],
    queLlevar: [
      "Calzado de senderismo: son de 2 h 30 a 3 horas de camino, unos 9 a 10 km, entre bosque, llanos y miradores",
      "Chamarra o impermeable — el bosque de niebla es fresco y húmedo todo el año",
      "Agua y algo de comer",
      "Cámara: los miradores del camino son la mitad del recorrido",
      "Efectivo para gastos personales",
      "INE o pasaporte vigente",
    ],
    requisitos: [
      "Solo se entra con guía de la comunidad de La Trinidad: no se puede llegar por cuenta propia",
      "El recorrido se mueve entre los 1,950 y los 2,300 metros sobre el nivel del mar",
      "Es un abismo de 193 metros: no te acerques al borde sin tu guía",
      "Te recogemos en tu hospedaje en Xilitla; desde Ciudad Valles también vamos por ti, con costo adicional que te cotizamos por WhatsApp",
    ],
    edadMinima: 8,
    edadNota: "Son de 2 h 30 a 3 horas de caminata en altura y el sótano tiene bordes expuestos: cuéntanos las edades al reservar.",
  },

  // Huasteca Instagrameable. La lista base de agua no sirve tal cual: el día incluye un
  // jardín con reglas propias (ni dron ni tripié) y lo que el cliente viene a
  // hacer es salir en las fotos, así que "qué llevar" incluye de qué vestirse.
  // 🔴 Sin `edadMinima`: Manolo no ha dictado una para este recorrido y aquí no
  // se inventan números. La nota pide las edades, como en el Edén.
  "tour-huasteca-instagrameable": {
    // Reemplaza la base: la línea "Comidas y cenas fuera del desayuno" daría a
    // entender que hay desayuno incluido, y este recorrido no lo lleva.
    reemplazaBase: true,
    noIncluye: [
      "Alimentos: hay una parada para comer durante el día y se paga en el lugar",
      "Cómo llegar a la Huasteca (autobús o vuelo hasta Ciudad Valles o Xilitla)",
      "Propinas (opcionales, siempre agradecidas)",
      "Souvenirs y gastos personales",
      "Fotógrafo aparte del guía: las fotos las toma tu guía, con cámara",
      "Dron y tripié: en Las Pozas están prohibidos y no los llevamos",
    ],
    queLlevar: [
      "Aqua shoes o tenis que se puedan mojar (indispensables en ríos y pozas)",
      "Traje de baño, toalla y una muda completa de ropa seca",
      "Ropa de color liso para las fotos: el blanco, el rojo y el amarillo se ven mejor contra el agua turquesa; los estampados chicos no",
      "Un cambio de ropa para el jardín si vas en el Día 1: se llega mojado del río y las fotos de Las Pozas son al final",
      "Bloqueador y repelente BIODEGRADABLES (son los únicos permitidos en el agua)",
      "Gorra o sombrero y lentes de sol",
      "Efectivo para la comida y gastos personales: en los parajes no hay cajero",
      "INE o pasaporte vigente",
    ],
    requisitos: [
      "El grupo es de máximo 6 personas: es parte de lo que hace posible fotografiar a todos",
      "El Día 1 sale a las 6:00 AM y regresa cerca de las 7:30 PM; no sale los martes, porque Las Pozas no abre su horario de las 5:00 PM ese día",
      "No necesitas saber nadar: se usa chaleco salvavidas en el agua",
      "Si te mareas en lancha, toma tu medicamento antes: el trayecto en canoa del Día 1 es largo",
      "En Las Pozas no se permite el acceso con dron ni tripié: las fotos se hacen con cámara en mano",
      "El Día 1 son unas 13 horas con canoa de por medio. Si viajas con niños pequeños, con alguien a quien le cuesta caminar o estás embarazada, cuéntanos antes de apartar: los Días 2 y 3 son más tranquilos y salen a las 8:00 AM",
    ],
    edadNota: "El Día 1 son unas 13 horas con canoa de por medio: cuéntanos las edades al reservar y te decimos si es buena idea.",
  },
};

/** Lo que NO incluye un tour, ya resuelto contra la base. */
export function noIncluyeDe(tourId: string): string[] {
  const r = TOUR_REQUISITOS[tourId];
  if (!r?.noIncluye) return NO_INCLUYE_BASE;
  return r.reemplazaBase ? r.noIncluye : [...NO_INCLUYE_BASE, ...r.noIncluye];
}

/** Qué llevar: la lista propia del tour si existe, si no la base de agua. */
export function queLlevarDe(tourId: string): string[] {
  return TOUR_REQUISITOS[tourId]?.queLlevar ?? QUE_LLEVAR_BASE;
}
