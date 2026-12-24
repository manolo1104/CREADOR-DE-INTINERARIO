import { EDAD_GRATIS_HASTA, EDAD_NINO_HASTA, EDAD_ADULTO_DESDE } from "@/lib/ninos";

const ES = {
  que: "Qué", quePlaceholder: "Busca un tour o lugar", cuando: "Cuándo", cuandoVacio: "Cualquier día",
  quien: "Quiénes", buscar: "Buscar", limpiar: "Limpiar", cerrar: "Cerrar", titulo: "Busca tu tour",
  todos: "Todos los tours", ideas: "Por tipo", tours: "Tours", sin: "Nada con ese nombre. Prueba con «Tamul», «rappel» o «café».",
  desde: "desde", manana: "Mañana", finde: "Este fin de semana", cualquiera: "Cualquier día",
  anterior: "Mes anterior", siguiente: "Mes siguiente",
  dias: ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"],
  meses: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  hayGrupo: "Ya hay grupo ese día", leyenda: "Día con grupo al que te puedes unir",
  verCalendario: "Ver todas las salidas con grupo", quedan: (n: number) => (n === 1 ? "queda 1 lugar" : `quedan ${n} lugares`),
  sinLugar: "sin lugar", conGrupo: "con grupo",
  adultos: "Adultos", adultosNota: `${EDAD_ADULTO_DESDE} años o más`,
  ninos: "Niños", ninosNota: `De ${EDAD_GRATIS_HASTA + 1} a ${EDAD_NINO_HASTA} años`,
  bebes: "Bebés", bebesNota: `De 0 a ${EDAD_GRATIS_HASTA} años`,
  menos: (q: string) => `Quitar: ${q}`, mas: (q: string) => `Agregar: ${q}`,
  personas: (n: number) => (n === 1 ? "1 persona" : `${n} personas`),
  grupo: (n: number) => `¿Son más de ${n}?`, grupoLiga: "Cotiza para tu grupo",
  resumenVacio: "¿Qué quieres hacer?",
};
type Textos = typeof ES;
const EN: Textos = {
  que: "What", quePlaceholder: "Search a tour or place", cuando: "When", cuandoVacio: "Any day",
  quien: "Who", buscar: "Search", limpiar: "Clear", cerrar: "Close", titulo: "Find your tour",
  todos: "All tours", ideas: "By type", tours: "Tours", sin: "Nothing by that name. Try “Tamul”, “rappel” or “coffee”.",
  desde: "from", manana: "Tomorrow", finde: "This weekend", cualquiera: "Any day",
  anterior: "Previous month", siguiente: "Next month",
  dias: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  meses: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hayGrupo: "Groups already going that day", leyenda: "Day with a group you can join",
  verCalendario: "See every departure with a group", quedan: (n) => (n === 1 ? "1 spot left" : `${n} spots left`),
  sinLugar: "no spots", conGrupo: "group going",
  adultos: "Adults", adultosNota: `Ages ${EDAD_ADULTO_DESDE} and up`,
  ninos: "Children", ninosNota: `Ages ${EDAD_GRATIS_HASTA + 1} to ${EDAD_NINO_HASTA}`,
  bebes: "Babies", bebesNota: `Ages 0 to ${EDAD_GRATIS_HASTA}`,
  menos: (q) => `Remove: ${q}`, mas: (q) => `Add: ${q}`,
  personas: (n) => (n === 1 ? "1 person" : `${n} people`),
  grupo: (n) => `More than ${n} of you?`, grupoLiga: "Get a group quote",
  resumenVacio: "What do you want to do?",
};
export const textosBuscador = (en: boolean): Textos => (en ? EN : ES);
export type TextosBuscador = Textos;
