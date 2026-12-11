import { describe, expect, it } from "vitest";
import {
  CODIGO_MARCADOR_PARA_PRUEBAS, CONTACTO_AGENCIA, MARCADOR_LAS_POZAS, correoDeOrden, datosParaLasPozas, folioDeCorreo, horaLasPozas, partirNombre,
} from "@/lib/jardin/llenarLasPozas";
import { elegirComprobante, folioDelCorreo, vieneDeLasPozas } from "@/lib/jardin/correoEntrante";

describe("llenar Las Pozas", () => {
  it("escribe la hora como Las Pozas", () => {
    expect(horaLasPozas("08:00")).toBe("8:00 am");
    expect(horaLasPozas("11:30")).toBe("11:30 am");
    expect(horaLasPozas("13:00")).toBe("1:00 pm");
    expect(horaLasPozas("14:00")).toBe("2:00 pm");
  });

  it("parte el nombre en nombre y apellidos", () => {
    expect(partirNombre("Ana")).toEqual({ nombre: "Ana", apellido1: "", apellido2: "" });
    expect(partirNombre(" Ana  Pérez ")).toEqual({ nombre: "Ana", apellido1: "Pérez", apellido2: "" });
    expect(partirNombre("Ana Pérez López")).toEqual({ nombre: "Ana", apellido1: "Pérez", apellido2: "López" });
    expect(partirNombre("Ana Sofía Pérez López")).toEqual({ nombre: "Ana Sofía", apellido1: "Pérez", apellido2: "López" });
  });

  it("arma los datos con el contacto de la agencia, no el del cliente", () => {
    const d = datosParaLasPozas({ folio: "BJ1", fechaVisita: "2026-12-19", horario: "11:30", adultos: 2, reducidos: 1, menores: 1, guiaIngles: false, nombre: "Ana Pérez" });
    expect(d).toMatchObject({ v: "hpt-lp-1", fecha: "2026-12-19", horaTxt: "11:30 am", adultos: 2, reducidos: 1, menores: 1, nombre: "Ana", apellido1: "Pérez" });
    expect(d.email).toBe(CONTACTO_AGENCIA.email);
    expect(d.celular).toBe(CONTACTO_AGENCIA.celular);
  });

  it("el marcador es JavaScript válido, aparta con «Continuar» y nunca paga", () => {
    expect(() => new Function(CODIGO_MARCADOR_PARA_PRUEBAS)).not.toThrow();
    expect(MARCADOR_LAS_POZAS.startsWith("javascript:")).toBe(true);
    expect(decodeURIComponent(MARCADOR_LAS_POZAS.slice("javascript:".length))).toBe(CODIGO_MARCADOR_PARA_PRUEBAS);
    expect(CODIGO_MARCADOR_PARA_PRUEBAS).toContain("'save'");
    expect(CODIGO_MARCADOR_PARA_PRUEBAS).not.toMatch(/Procesar|card|tarjeta'\)|\.submit\(/i);
  });

  it("cada orden tiene su propia dirección y de ella sale el folio", () => {
    expect(correoDeOrden("BJMIZ3K2AB", "boletos.huasteca-potosina.com")).toBe("bjmiz3k2ab@boletos.huasteca-potosina.com");
    expect(folioDeCorreo("BJmiz3k2ab@Boletos.Huasteca-Potosina.com", "boletos.huasteca-potosina.com")).toBe("BJMIZ3K2AB");
    expect(folioDeCorreo("<bjmiz3k2ab@boletos.huasteca-potosina.com>", "boletos.huasteca-potosina.com")).toBe("BJMIZ3K2AB");
    expect(folioDeCorreo("hola@boletos.huasteca-potosina.com", "boletos.huasteca-potosina.com")).toBeNull();
    expect(folioDeCorreo("bjmiz3k2ab@otro.com", "boletos.huasteca-potosina.com")).toBeNull();
    const d = datosParaLasPozas({ folio: "BJMIZ3K2AB", fechaVisita: "2026-12-19", horario: "11:30", adultos: 1, reducidos: 0, menores: 0, guiaIngles: false, nombre: "Ana Pérez" }, "boletos.huasteca-potosina.com");
    expect(d.email).toBe("bjmiz3k2ab@boletos.huasteca-potosina.com");
  });

  it("lee el correo de Brevo: folio, remitente y comprobante", () => {
    const dom = "boletos.huasteca-potosina.com";
    expect(folioDelCorreo({ Recipients: ["bjmiz3k2ab@boletos.huasteca-potosina.com"] }, dom)).toBe("BJMIZ3K2AB");
    expect(folioDelCorreo({ To: [{ Address: "bjmiz3k2ab@boletos.huasteca-potosina.com", Name: "Ana" }] }, dom)).toBe("BJMIZ3K2AB");
    expect(folioDelCorreo({ To: [{ Address: "hola@huasteca-potosina.com" }] }, dom)).toBeNull();
    expect(vieneDeLasPozas({ From: { Address: "Boletos@LasPozasXilitla.org.mx" } })).toBe(true);
    expect(vieneDeLasPozas({ From: { Address: "boletos@laspozasxilitla.org.mx.falso.com" } })).toBe(false);
    const logo = { Name: "logo.png", ContentType: "image/png", ContentLength: 40_000, ContentID: "logo1", DownloadToken: "a" };
    const foto = { Name: "boleto.jpg", ContentType: "image/jpeg", ContentLength: 90_000, DownloadToken: "b" };
    const pdf = { Name: "boletos.pdf", ContentType: "application/pdf", ContentLength: 50_000, DownloadToken: "c" };
    expect(elegirComprobante([logo, foto, pdf])?.DownloadToken).toBe("c");
    expect(elegirComprobante([logo, foto])?.DownloadToken).toBe("b");
    expect(elegirComprobante([logo])).toBeNull();
    expect(elegirComprobante(undefined)).toBeNull();
  });
});
