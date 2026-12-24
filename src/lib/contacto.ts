/**
 * Datos de contacto de la empresa — FUENTE ÚNICA.
 *
 * Antes había tres correos distintos repartidos por el sitio:
 *   - `hola@huastecapotosina.mx`   (pie de la home)  ← ese dominio NO tiene
 *     registros MX, así que todo lo que se enviara ahí rebotaba.
 *   - `hola@huasteca-potosina.com` (solo en el JSON-LD, invisible al cliente)
 *   - `privacidad@huasteca-potosina.com` (aviso de privacidad)
 *
 * Se unifica en el dominio del sitio, que sí tiene correo configurado.
 * Si algún día se publica otro correo, se agrega aquí y solo aquí.
 */

const WA_NUMBER = "524891090388";

export const CONTACTO = {
  nombreComercial: "Tours Huasteca Potosina",

  /** Correo público de atención. Verificado con registros MX activos. */
  email: "hola@huasteca-potosina.com",
  /** Buzón de datos personales (ARCO), referenciado en el aviso de privacidad. */
  emailPrivacidad: "privacidad@huasteca-potosina.com",

  telefonoDisplay: "+52 489 109 0388",
  telefonoE164: "+524891090388",
  whatsappUrl: `https://wa.me/${WA_NUMBER}`,

  /**
   * PENDIENTE: el sitio nunca ha publicado un horario de atención. Cuando
   * Manolo confirme el real, se pone aquí y /contacto lo muestra solo.
   */
  horario: null as string | null,

  /** Base de operaciones. Los tours recogen en Xilitla y en Ciudad Valles. */
  ciudadBase: "Xilitla, San Luis Potosí",
  ubicacionCorta: "San Luis Potosí, México",
  /**
   * El domicilio de Tours: el de su Perfil de Negocio verificado en Google, el
   * mismo del JSON-LD (lib/jsonld.ts). Manolo pidió publicarlo en el pie el
   * 23 dic 2026.
   */
  direccion: "Camino a las Pozas 10, La Conchita, 79900 Xilitla, San Luis Potosí" as string | null,
  /** 🔴 Abre la ficha del HOTEL, no la de Tours: para Tours, `GOOGLE_MAPS_TOURS_URL`. */
  mapsUrl: "https://maps.app.goo.gl/SWGyihBFTiykTFFM6",

  /** PENDIENTE: razón social y RFC. El aviso de privacidad dice "En trámite". */
  razonSocial: null as string | null,
  rfc: null as string | null,

  facebook: "https://www.facebook.com/huastecatours/?locale=es_LA",
  /** El Instagram de Tours (Manolo, 27 nov 2026). Va al `sameAs` del JSON-LD. */
  instagram: "https://www.instagram.com/huasteca_potosina_tours_/",
} as const;
