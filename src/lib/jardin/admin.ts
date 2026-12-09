/**
 * Lo compartido por las APIs del panel «Boletos Jardín»: quién puede, y las
 * transiciones de estado permitidas (puras, con prueba).
 */
import { NextResponse } from "next/server";
import { sesionActual } from "@/lib/admin/sesion";
import { esDeOficina } from "@/lib/admin/usuarios";
import type { EstadoOrden } from "./config";

/**
 * Dinero y datos de clientes: solo la oficina (nunca el guía), aunque Manolo
 * le abra la pestaña. La pestaña en sí la revisa el middleware.
 */
export async function quienPuede() {
  const s = await sesionActual();
  if (!s || !esDeOficina(s.rol)) return { error: NextResponse.json({ error: "Sin permiso" }, { status: 403 }) } as const;
  return { sesion: s } as const;
}

export type AccionOrden = "subir-voucher" | "enviar" | "reembolsar";

/** ¿Se puede hacer esta acción con la orden en este estado? Devuelve el motivo si no. */
export function puedeHacer(accion: AccionOrden, estado: EstadoOrden | string, tieneVoucher: boolean): string | null {
  switch (accion) {
    case "subir-voucher":
      return ["pagado", "comprado_en_las_pozas", "voucher_enviado"].includes(estado) ? null : "Solo se sube el voucher de una orden pagada.";
    case "enviar":
      if (!tieneVoucher) return "Primero sube el voucher.";
      return ["comprado_en_las_pozas", "voucher_enviado"].includes(estado) ? null : "La orden no está comprada.";
    case "reembolsar":
      return ["pagado", "comprado_en_las_pozas"].includes(estado)
        ? null
        : estado === "voucher_enviado"
          ? "El voucher ya se envió: el cliente tiene sus boletos. Si de verdad hay que devolver, hazlo desde Stripe."
          : "Solo se reembolsa una orden pagada.";
  }
}
