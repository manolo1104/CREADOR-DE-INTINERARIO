// Quién está en el equipo hoy (Manolo, 14 dic 2026: «Martín ya no trabaja
// conmigo ni Erick… solo deja lo de la bitácora»).
//
// Lo que ya pasó se queda como está: los cobros que recibió Martín, los
// seguimientos que cerró Erick, los cortes viejos y el historial. Lo que se
// ASIGNA de aquí en adelante (seguimientos, leads, quién recibió un cobro, el
// score) ya no puede ir a ellos: va al dueño.

/** Personas que ya no trabajan con Manolo: no se les asigna nada nuevo. */
export const YA_NO_ESTAN: readonly string[] = ["Erick", "Martín"];

/** A quién va lo que no tiene dueño. */
export const DUENO = "Manolo";

/** Quién puede recibir un cobro nuevo. Los viejos conservan a quien lo recibió. */
export const RECEPTORES_VIGENTES: readonly string[] = [DUENO];

export const yaNoEsta = (nombre: string | null | undefined): boolean => !!nombre && YA_NO_ESTAN.includes(nombre);
