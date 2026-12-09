// Cargar un paquete ya armado dentro de una cotización.
//
// Los paquetes del catálogo —hoy cinco, ordenados por quién viaja y no por
// duración— tienen su itinerario día por día, con el slug del recorrido de cada
// día. Antes eso solo servía para pintar la página pública: para cotizar la
// Odisea Huasteca había que elegir a mano sus cinco recorridos, sus cinco
// fechas seguidas y las noches de hotel — cinco minutos y cinco oportunidades
// de equivocarse, varias veces al día.
//
// Cuántos son y cómo se llaman NO se escribe aquí: sale de `PAQUETES_DB`, así
// que el panel siguió los cinco nuevos sin tocar este archivo. Si mañana son
// seis, tampoco hay que volver.
//
// Aquí se traduce ese itinerario a las líneas del formulario. El precio NO se
// toca: cada recorrido se cotiza a su tarifa del catálogo y el descuento de
// paquete se aplica después, en el paso de condiciones, donde se ve.

import { PAQUETES_DB, type Paquete } from "@/lib/paquetes";
import { TOURS_LISTA } from "@/lib/tours";
import { addDaysYMD } from "@/lib/dates";
import type { LineItem, PackageItem } from "@/components/admin/ReservaModal";

export interface PaquetePanel {
  slug:     string;
  nombre:   string;
  /** "5 días / 4 noches" */
  duracion: string;
  noches:   number;
  /** Cuántos recorridos trae, para el botón. */
  recorridos: number;
}

/** Los paquetes que se pueden cargar de un clic, en el orden del catálogo. */
export const PAQUETES_PANEL: PaquetePanel[] = PAQUETES_DB.map(p => ({
  slug:       p.slug,
  nombre:     p.nombre.replace(/^Paquete\s+/i, ""),
  duracion:   p.duracion,
  noches:     p.noches,
  // Los días de tour, tengan nombre de tour o no: "Tu Huasteca" los deja a
  // elección del cliente y aun así son cuatro recorridos, no cero.
  recorridos: p.itinerario.filter(d => d.tipo === "tour").length,
}));

export interface CargaPaquete {
  lineas:     LineItem[];
  habitacion: PackageItem;
  /** Para avisar en pantalla cuando el paquete deja recorridos a elección. */
  eleccion?:  { dia?: number; titulo: string; elegido: string; alternativa: string };
}

/**
 * Traduce un paquete a líneas de cotización.
 *
 * `fechaInicio` es el día 1. Cada recorrido cae en `fechaInicio + (día − 1)`,
 * que respeta los días de llegada y salida sin recorridos.
 *
 * Devuelve null si el slug no existe.
 */
export function cargarPaquete(
  slug: string,
  fechaInicio: string,
  adultos: number,
  hotelPorNoche: number,
  habitacionNombre: string,
  hotelNombre: string,
): CargaPaquete | null {
  const paquete: Paquete | undefined = PAQUETES_DB.find(p => p.slug === slug);
  if (!paquete) return null;

  const dias = paquete.itinerario.filter(d => d.tipo === "tour");

  /**
   * En el paquete a la carta ningún día trae tour: se precargan las primeras
   * opciones de la lista, en orden, y el vendedor las cambia en pantalla. Sin
   * esto la cotización salía sin un solo recorrido.
   */
  const porDefecto = paquete.itinerario.some(d => d.tourSlug)
    ? []
    : (paquete.eleccionTour?.opciones ?? []).slice(0, dias.length).map(o => o.slug);

  const lineas: LineItem[] = dias.map((d, i) => {
    const slug = d.tourSlug ?? porDefecto[i];
    const tour = TOURS_LISTA.find(t => t.slug === slug);
    return {
      tourSlug:      slug ?? "",
      tourName:      tour?.nombre ?? d.titulo,
      // Sin fecha de inicio se dejan vacías: es mejor un hueco visible que
      // cuatro fechas inventadas que se manden sin querer.
      tourDate:      fechaInicio ? addDaysYMD(fechaInicio, d.dia - 1) : "",
      adults:        Math.max(1, adultos),
      childrenMid:   0,
      childrenSmall: 0,
      subtotal:      0,
    };
  });

  const noches = Math.max(1, paquete.noches);
  const habitaciones = Math.max(1, Math.ceil(Math.max(1, adultos) / 2));
  const habitacion: PackageItem = {
    habitacion:     habitacionNombre,
    hotel:          hotelNombre,
    noches,
    habitaciones,
    precioPorNoche: hotelPorNoche,
    checkin:        fechaInicio,
    checkout:       fechaInicio ? addDaysYMD(fechaInicio, noches) : "",
    subtotal:       hotelPorNoche * noches * habitaciones,
  };

  // Un paquete puede dejar días a elección del cliente: hoy lo hacen Tu
  // Huasteca, que deja elegir los CUATRO días de tour, y la Odisea Huasteca,
  // que deja elegir el del día 4. De ahí que `cuantos` no sea siempre 1.
  // Se carga la primera opción —la que elige la mayoría— y se dice en pantalla
  // cuál es la otra, para no cotizar en silencio algo que el cliente no pidió.
  const e = paquete.eleccionTour;
  const cuantos = e?.cuantos ?? 1;
  const eleccion = e
    ? {
        dia:         e.dia,
        titulo:      e.titulo,
        // Con varios a elegir, lo cargado son los primeros `cuantos` de la
        // lista y las alternativas son los que quedaron fuera.
        elegido:     e.opciones.slice(0, cuantos).map(o => o.nombre).join(", "),
        alternativa: e.opciones.slice(cuantos).map(o => o.nombre).join(", "),
      }
    : undefined;

  return { lineas, habitacion, eleccion };
}

// ── Gran Huasteca desde CDMX (9 dic 2026) ───────────────────────────────────
//
// El viaje grupal no es un paquete de `PAQUETES_DB`: tiene fechas fijas, cupo
// de camioneta y un precio POR PERSONA con todo incluido. Para cotizarlo había
// que armarlo «a la medida» —tres recorridos, tres noches, el transporte como
// extra y el precio a mano—. Aquí se arma de un clic para una de sus fechas.
//
// 🔴 La cotización NO aparta lugar en la camioneta. Cuando el cliente acepta,
// su lugar se aparta en Panel → Viaje CDMX («Agregar pasajero») o pagando en la
// página del viaje: convertir esta cotización en reserva normal no descuenta
// del cupo de la salida.

import {
  ANTICIPO_PCT, DESAYUNOS, DESAYUNOS_CUALES, HORA_CITA, HORA_REGRESO, ITINERARIO, NOCHES, PUNTO_SALIDA, VIAJE_NOMBRE, diaDeCita,
} from "@/lib/viajeCdmx/config";
import type { ExtraItem } from "@/lib/admin/extras";

/** Lo que el cotizador necesita de una salida (lo da `/api/viaje-cdmx/salidas`). */
export interface SalidaParaCotizar {
  fechaSalida: string;
  fechaRegreso: string;
  precioVigente: number;
  disponibles: number;
}

/** Los recorridos del viaje, en el orden de sus días. */
export const TOURS_VIAJE_CDMX = ["ruta-surrealista-edward-james", "expedicion-tamul", "cascadas-del-meco"] as const;

export interface CargaViajeCdmx {
  lineas: LineItem[];
  habitacion: PackageItem;
  extras: ExtraItem[];
  /** Precio final: el de la salida por persona, con todo incluido. */
  total: number;
  anticipoPct: number;
  nota: string;
}

export function cargarViajeCdmx(
  salida: SalidaParaCotizar, personas: number, hotelPorNoche: number, habitacionNombre: string, hotelNombre: string,
): CargaViajeCdmx {
  const n = Math.max(1, personas);
  const dia1 = addDaysYMD(salida.fechaSalida, 1);
  const lineas: LineItem[] = TOURS_VIAJE_CDMX.map((slug, i) => ({
    tourSlug: slug,
    tourName: TOURS_LISTA.find(t => t.slug === slug)?.nombre ?? ITINERARIO[i]?.titulo ?? slug,
    tourDate: addDaysYMD(dia1, i),
    adults: n, childrenMid: 0, childrenSmall: 0, subtotal: 0,
  }));
  const habitaciones = Math.max(1, Math.ceil(n / 2));
  const habitacion: PackageItem = {
    habitacion: habitacionNombre, hotel: hotelNombre, noches: NOCHES, habitaciones, precioPorNoche: hotelPorNoche,
    checkin: dia1, checkout: addDaysYMD(dia1, NOCHES), subtotal: hotelPorNoche * NOCHES * habitaciones,
  };
  const incluido = (concepto: string, detalle: string): ExtraItem =>
    ({ concepto, detalle, cantidad: n, precioUnitario: 0, incluido: true, costoUnitario: 0, subtotal: 0 });
  const cita = diaDeCita(salida.fechaSalida);
  return {
    lineas, habitacion,
    extras: [
      incluido("Transporte redondo CDMX–Xilitla", `Urvan con conductor. Cita el ${cita} a las ${HORA_CITA} en el ${PUNTO_SALIDA.nombre}; regreso el último día, llegada alrededor de las ${HORA_REGRESO}.`),
      incluido(`${DESAYUNOS} desayunos en El Papán Huasteco`, `${DESAYUNOS_CUALES[0].toUpperCase()}${DESAYUNOS_CUALES.slice(1)}, en el restaurante del hotel.`),
    ],
    total: salida.precioVigente * n,
    anticipoPct: ANTICIPO_PCT,
    nota: `${VIAJE_NOMBRE}: salida grupal. Cita el ${cita} a las ${HORA_CITA} en el ${PUNTO_SALIDA.nombre} (${PUNTO_SALIDA.direccion}).`,
  };
}
