import { describe, expect, it } from "vitest";
import { preciosAlDia } from "@/lib/blogErratas";

describe("precios escritos a mano en el blog", () => {
  it("Tamul y Ruta Acuática salen con el precio del catálogo", () => {
    expect(preciosAlDia("<td>Expedición Tamul</td><td><strong>$1,550 MXN</strong></td>")).toContain("$1,650 MXN");
    expect(preciosAlDia('la <a href="/x">Ruta Acuática</a> cuesta <strong>$1,600 MXN</strong>')).toContain("$1,700 MXN");
  });
  it("los paquetes con Tamul salen $200 más por pareja", () => {
    expect(preciosAlDia("van de $8,699 MXN a $16,500 MXN; Gran Huasteca $12,290")).toBe("van de $8,899 MXN a $16,700 MXN; Gran Huasteca $12,490");
  });
  it("Paraíso Escalonado y RZR se quedan en $1,600, aunque la Ruta Acuática salga antes", () => {
    for (const t of [
      "Ruta Acuática. Paraíso Escalonado por $1,600 MXN por persona",
      "Puente de Dios. Tour organizado (Micos + Minas Viejas) $1,600 MXN",
      "Puente de Dios y paseo en RZR desde $1,600 MXN por vehículo",
      "Desde $1,600 MXN",
    ]) expect(preciosAlDia(t)).toBe(t);
  });
});
