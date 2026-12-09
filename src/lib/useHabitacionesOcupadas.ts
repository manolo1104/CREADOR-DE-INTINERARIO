"use client";

import { useEffect, useState } from "react";

const VACIO: ReadonlySet<string> = new Set();
const VIGENCIA_MS = 60_000;
const CONSULTADAS = new Map<string, { ocupadas: ReadonlySet<string>; en: number }>();

/**
 * Las habitaciones que el Hotel Paraíso Encantado tiene ocupadas alguna noche
 * de esa estancia (`/api/hotel/habitaciones`, que lee el calendario del hotel).
 *
 * Sin fechas, o si el hotel no contesta, devuelve un conjunto vacío: no se
 * apaga ninguna habitación por un dato que no se tiene.
 */
export function useHabitacionesOcupadas(checkin: string, noches: number): ReadonlySet<string> {
  const clave = checkin && noches > 0 ? `${checkin}|${noches}` : "";
  const [ocupadas, setOcupadas] = useState<ReadonlySet<string>>(VACIO);

  useEffect(() => {
    if (!clave) { setOcupadas(VACIO); return; }
    const guardado = CONSULTADAS.get(clave);
    if (guardado && Date.now() - guardado.en < VIGENCIA_MS) { setOcupadas(guardado.ocupadas); return; }
    let vigente = true;
    const ctrl = new AbortController();
    const tope = setTimeout(() => ctrl.abort(), 8000);
    fetch(`/api/hotel/habitaciones?checkin=${checkin}&noches=${noches}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const nuevas: ReadonlySet<string> = d?.estado === "ok" && Array.isArray(d.ocupadas) ? new Set<string>(d.ocupadas) : VACIO;
        if (d?.estado === "ok") CONSULTADAS.set(clave, { ocupadas: nuevas, en: Date.now() });
        if (vigente) setOcupadas(nuevas);
      })
      .catch(() => { if (vigente) setOcupadas(VACIO); })
      .finally(() => clearTimeout(tope));
    return () => { vigente = false; ctrl.abort(); clearTimeout(tope); };
  }, [clave, checkin, noches]);

  return ocupadas;
}
