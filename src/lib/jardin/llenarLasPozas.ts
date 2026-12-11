/**
 * «Llenar en Las Pozas» (11 dic 2026, Manolo: «conecta mi panel para la compra
 * de boletos a la página de tours»).
 *
 * Cómo funciona, sin que nuestro servidor toque el sitio de Las Pozas (su
 * hosting nos bloquea con captcha, y no se evade):
 *   1. En el panel, el botón de la orden copia estos datos y abre la página de
 *      la agencia («Adquirir Boleto») en el Chrome de Manolo, donde ya tiene la
 *      sesión abierta.
 *   2. Allí presiona el marcador «Llenar Las Pozas» (se instala una vez,
 *      arrastrándolo desde el panel a la barra de marcadores): elige la fecha y
 *      el horario y llena cantidades y datos.
 *   3. Si no hubo avisos, el marcador presiona «Continuar» solo (eso aparta
 *      15 min, no cobra). Manolo paga con SU tarjeta (Chrome la autocompleta).
 *      El pago nunca se automatiza: la compra de agencia no tiene reembolso y
 *      ningún agente escribe números de tarjeta; el último clic es suyo.
 *   4. Con el correo entrante encendido (`correoDeOrden`), el comprobante de
 *      Las Pozas llega a una dirección PROPIA de la orden y
 *      `/api/jardin/correo-entrante` lo guarda y se lo manda al cliente.
 *
 * Lo que se sabe del formulario (visto en Chrome el 11 dic 2026, Livewire v2):
 * calendario flatpickr `#flatpickr-date`; horarios = botones con
 * `wire:click="selectHour(n)"` y texto «11:30 am 50» (hora + cupo); selects
 * `ticket.language`, `countryId` (México = 138), `stateId` (SLP = 24),
 * `townId` (se carga al elegir estado; Xilitla = 1197); números
 * `ticket.adults_quantity`, `ticket.elderly_quantity`, `ticket.kids_quantity`;
 * textos `visitor.first_name`, `visitor.first_surname`, `visitor.last_surname`,
 * `visitor.email`, `visitor.cellular`. No hay campo para menores de 6.
 *
 * Este archivo lo usa el panel (cliente): nada de servidor aquí.
 */

/** La página de compra de la plataforma de agencias. */
export const URL_AGENCIA_LAS_POZAS = "https://boletos.laspozasxilitla.org.mx/tickets/create";

/**
 * El contacto que va en la compra: el de la AGENCIA, para que el comprobante
 * de Las Pozas llegue a nosotros y Manolo se lo mande al cliente desde el panel
 * (al cliente no se le cuenta cómo conseguimos los boletos).
 */
export const CONTACTO_AGENCIA = { email: "hola@huasteca-potosina.com", celular: "4891090388" } as const;

/** Procedencia que se pone (no la pedimos al cliente): la de la agencia. */
export const PROCEDENCIA_AGENCIA = { paisId: "138", estadoId: "24", ciudad: "Xilitla", texto: "México / San Luis Potosí / Xilitla" } as const;

export const VERSION_DATOS = "hpt-lp-1";

/**
 * La dirección propia de una orden en el subdominio de correo entrante
 * (`JARDIN_CORREO_ENTRANTE_DOMINIO`, p. ej. «boletos.huasteca-potosina.com»):
 * BJ123AB → bj123ab@boletos.huasteca-potosina.com. Así, cuando Las Pozas manda
 * el comprobante, se sabe de qué orden es sin leer el texto del correo.
 */
export function correoDeOrden(folio: string, dominio: string): string {
  return `${folio.toLowerCase()}@${dominio.toLowerCase()}`;
}

/** El folio de una dirección propia, o null si no es del dominio o no parece folio. */
export function folioDeCorreo(direccion: string, dominio: string): string | null {
  const m = /^\s*<?([^@\s<>]+)@([^@\s<>]+?)>?\s*$/.exec(direccion);
  if (!m || m[2].toLowerCase() !== dominio.toLowerCase()) return null;
  const folio = m[1].toUpperCase();
  return /^BJ[A-Z0-9]{4,20}$/.test(folio) ? folio : null;
}

export interface DatosLasPozas {
  v: typeof VERSION_DATOS;
  folio: string;
  fecha: string;      // YYYY-MM-DD
  horaTxt: string;    // «11:30 am», como lo escribe Las Pozas
  adultos: number;
  reducidos: number;  // niño 6–12 o adulto mayor: van como «niños 6 a 12»
  menores: number;    // menores de 6: no hay campo
  ingles: boolean;
  nombre: string;
  apellido1: string;
  apellido2: string;
  email: string;
  celular: string;
  procedencia: typeof PROCEDENCIA_AGENCIA;
}

/** «11:30» → «11:30 am»; «13:00» → «1:00 pm». */
export function horaLasPozas(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/**
 * Nombre y apellidos como los pide Las Pozas. Con 4 palabras o más, las dos
 * últimas son los apellidos (costumbre mexicana: «Ana Sofía Pérez López»).
 */
export function partirNombre(completo: string): { nombre: string; apellido1: string; apellido2: string } {
  const p = completo.trim().split(/\s+/).filter(Boolean);
  if (p.length <= 1) return { nombre: p[0] ?? "", apellido1: "", apellido2: "" };
  if (p.length === 2) return { nombre: p[0], apellido1: p[1], apellido2: "" };
  if (p.length === 3) return { nombre: p[0], apellido1: p[1], apellido2: p[2] };
  return { nombre: p.slice(0, -2).join(" "), apellido1: p[p.length - 2], apellido2: p[p.length - 1] };
}

export function datosParaLasPozas(o: {
  folio: string; fechaVisita: string; horario: string; adultos: number; reducidos: number; menores: number; guiaIngles: boolean; nombre: string;
}, dominioEntrante?: string | null): DatosLasPozas {
  return {
    v: VERSION_DATOS,
    folio: o.folio,
    fecha: o.fechaVisita,
    horaTxt: horaLasPozas(o.horario),
    adultos: o.adultos,
    reducidos: o.reducidos,
    menores: o.menores,
    ingles: o.guiaIngles,
    ...partirNombre(o.nombre),
    email: dominioEntrante ? correoDeOrden(o.folio, dominioEntrante) : CONTACTO_AGENCIA.email,
    celular: CONTACTO_AGENCIA.celular,
    procedencia: PROCEDENCIA_AGENCIA,
  };
}

/**
 * El código del marcador. Corre DENTRO de la página de Las Pozas, en el Chrome
 * de Manolo. Lee los datos del portapapeles (o, si Chrome no lo deja, los pide
 * para pegarlos) y llena el formulario. Si todo cuadró (sin avisos ⚠️),
 * presiona «Continuar», que solo aparta 15 min. NUNCA paga.
 * Avisa con una caja abajo a la derecha (no con alert).
 *
 * `window.__hptDatos` es solo para probarlo sin portapapeles.
 */
const CODIGO_MARCADOR = String.raw`(async()=>{
const AV=(t,mal)=>{let d=document.getElementById('hpt-aviso');if(!d){d=document.createElement('div');d.id='hpt-aviso';d.style.cssText='position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:400px;padding:14px 16px;border-radius:12px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4);white-space:pre-line;cursor:pointer';d.title='Cerrar';d.onclick=()=>d.remove();document.body.appendChild(d);}d.style.background=mal?'#7f1d1d':'#14532d';d.style.color='#fff';d.textContent=t;};
if(!/laspozasxilitla\.org\.mx$/.test(location.hostname)){alert('Este botón se usa en la página de Las Pozas (Adquirir Boleto).');return;}
if(!location.pathname.startsWith('/tickets/create')){location.href='/tickets/create';return;}
let x=window.__hptDatos;
if(!x){try{x=JSON.parse(await navigator.clipboard.readText());}catch(e){try{x=JSON.parse(prompt('Pega aquí los datos que copiaste del panel (Cmd+V):')||'');}catch(e2){}}}
if(!x||x.v!=='hpt-lp-1'){AV('No encontré los datos de la orden.\nEn tu panel presiona «Llenar en Las Pozas» y vuelve a presionar este botón.',1);return;}
AV('Llenando la orden '+x.folio+'…');
const S=ms=>new Promise(r=>setTimeout(r,ms));
const esperar=async(f,ms)=>{const t0=Date.now();while(Date.now()-t0<(ms||10000)){const r=f();if(r)return r;await S(200);}return null;};
const fp=(document.querySelector('#flatpickr-date')||{})._flatpickr;
if(!fp){AV('No encontré el calendario de Las Pozas. ¿Cambió su página? Llénala a mano.',1);return;}
fp.setDate(x.fecha,true);
const boton=await esperar(()=>[...document.querySelectorAll('button')].find(b=>(b.getAttribute('wire:click')||'').startsWith('selectHour')&&b.textContent.trim().toLowerCase().startsWith(x.horaTxt)));
if(!boton){AV('Las Pozas no tiene el horario '+x.horaTxt+' el '+x.fecha+' (cerrado o agotado).\nNo se llenó nada. Si no hay lugar, la orden '+x.folio+' se reembolsa desde el panel.',1);return;}
const cupo=parseInt(boton.textContent.trim().slice(x.horaTxt.length).replace(/\D/g,''),10);
const boletos=x.adultos+x.reducidos;
boton.click();await S(1500);
const pon=(id,v,ev)=>{const e=document.getElementById(id);if(!e)return false;e.value=String(v);e.dispatchEvent(new Event(ev,{bubbles:true}));return true;};
const avisos=[];
const L=document.getElementById('ticket.language');
const hayIngles=L&&[...L.options].some(o=>o.value==='en');
pon('ticket.language',x.ingles&&hayIngles?'en':'es','change');
if(x.ingles&&!hayIngles)avisos.push('⚠️ Pidió guía en INGLÉS y este horario no lo ofrece en el idioma.');
pon('countryId',x.procedencia.paisId,'change');await S(1200);
pon('stateId',x.procedencia.estadoId,'change');
const ciudad=await esperar(()=>{const c=document.getElementById('townId');return c&&[...c.options].find(o=>o.text.trim()===x.procedencia.ciudad);});
if(ciudad)pon('townId',ciudad.value,'change');else avisos.push('⚠️ Elige la ciudad a mano.');
await S(800);
pon('ticket.adults_quantity',x.adultos,'input');
pon('ticket.elderly_quantity',0,'input');
pon('ticket.kids_quantity',x.reducidos,'input');
pon('visitor.first_name',x.nombre,'input');
pon('visitor.first_surname',x.apellido1,'input');
pon('visitor.last_surname',x.apellido2,'input');
pon('visitor.email',x.email,'input');
pon('visitor.cellular',x.celular,'input');
if(!x.apellido1)avisos.push('⚠️ El cliente dio un solo nombre: escribe el apellido.');
if(x.reducidos)avisos.push(x.reducidos+' boleto(s) reducidos van como «Niños 6 a 12». Si alguno es adulto mayor, muévelo (lleva credencial).');
if(x.menores)avisos.push(x.menores+' menor(es) de 6: Las Pozas no tiene campo; entran gratis.');
if(!isNaN(cupo)&&cupo<boletos)avisos.push('⚠️ Solo quedan '+cupo+' lugares y la orden lleva '+boletos+'.');
const mal=avisos.some(a=>a.startsWith('⚠️'));
const cont=[...document.querySelectorAll('button')].find(b=>b.getAttribute('wire:click')==='save');
if(mal||!cont){AV('Orden '+x.folio+': '+x.fecha+' · '+x.horaTxt+' · '+boletos+' boleto(s).\n'+avisos.join('\n')+'\nCorrige lo marcado y presiona «Continuar». Después pagas con tu tarjeta (tienes 15 min).',1);return;}
AV('Orden '+x.folio+' lista: '+x.fecha+' · '+x.horaTxt+' · '+boletos+' boleto(s).\n'+(avisos.length?avisos.join('\n')+'\n':'')+'Apartando… en la siguiente pantalla paga con tu tarjeta (tienes 15 min).');
await S(1500);cont.click();
})();`;

/** El `href` del marcador para arrastrarlo a la barra de marcadores. */
export const MARCADOR_LAS_POZAS = `javascript:${encodeURIComponent(CODIGO_MARCADOR)}`;

/** Solo para las pruebas: el código tal cual. */
export const CODIGO_MARCADOR_PARA_PRUEBAS = CODIGO_MARCADOR;
