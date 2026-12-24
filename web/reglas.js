// «¿Qué me falta?»: motor de reglas fijo. Sin red, sin IA: recibe el estado y devuelve hallazgos.
// Cada hallazgo: {regla, sev: 'rojo'|'ambar'|'info', d, txt, evidencia:{tabla,id}, accion}

import { distM as distTiempos } from './motor/tiempos.js';
import { PAQUETE, CIU_EN, CIU_IT, ES_TRASLADO } from './paquete.js';

// Idioma de la interfaz: 'en' o 'es'. Lo fija la app según el perfil de cada persona.
export let IDIOMA = 'en';
export function setIdioma(x) { IDIOMA = x === 'es' ? 'es' : 'en'; }
export const tr = (en, es) => IDIOMA === 'es' ? es : en;

// Fechas del viaje: NO viven en el código (el paquete es público). Las fija app.js tras el login con la fila del viaje
// de Supabase (en ?demo, con un viaje ficticio): configurarFechas({ inicio:'AAAA-MM-DD', fin:'AAAA-MM-DD' }), mismo mes.
// Los días se nombran por su número dentro de ese mes (d). Sin configurar: DIAS vacío y fecha() en un mes neutro.
export const VIAJE = { anio: null, mes: null, inicio: null, fin: null }; // mes: 1..12
export const DIAS = [];
export function configurarFechas({ inicio, fin } = {}) {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inicio || ''), b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fin || '');
  if (!a || !b || a[1] !== b[1] || a[2] !== b[2] || +b[3] < +a[3]) return false;
  Object.assign(VIAJE, { anio: +a[1], mes: +a[2], inicio, fin });
  DIAS.splice(0, DIAS.length, ...Array.from({ length: +b[3] - +a[3] + 1 }, (_, i) => +a[3] + i));
  return true;
}
const DOW = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
export const fecha = d => new Date(Date.UTC(VIAJE.anio ?? 2001, (VIAJE.mes ?? 1) - 1, d));
// «3 de mayo» / «May 3» con el mes del viaje configurado.
export const diaMes = d => tr(`${MESES_EN[(VIAJE.mes ?? 1) - 1]} ${d}`, `${d} de ${MESES_ES[(VIAJE.mes ?? 1) - 1]}`);
export const mesTxt = () => tr(MESES_EN[(VIAJE.mes ?? 1) - 1], MESES_ES[(VIAJE.mes ?? 1) - 1]);
export const dow = d => DOW[fecha(d).getUTCDay()];
const min = h => { const [a, b] = (h || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
const vivos = xs => (xs || []).filter(x => !x.borrado);
const diasEntre = (a, b) => Math.round((b - a) / 864e5);
// LED-272/G45-01: una fecha civil 'AAAA-MM-DD' se compara con el DÍA de hoy de quien mira (su zona), no con el instante: si no, en la tarde de América o la mañana de Europa corre un día.
const diaCivilMs = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const fechaMs = f => Date.parse(String(f).slice(0, 10) + 'T00:00:00Z');
// Nombres de día, meses y ciudades para mostrar en cada idioma (los datos siguen en español)
export const DIA_ES = { dom: 'domingo', lun: 'lunes', mar: 'martes', mie: 'miércoles', jue: 'jueves', vie: 'viernes', sab: 'sábado' };
export const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIA_EN = { dom: 'Sunday', lun: 'Monday', mar: 'Tuesday', mie: 'Wednesday', jue: 'Thursday', vie: 'Friday', sab: 'Saturday' };
export const MESES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export { CIU_EN };
export const ciu = c => IDIOMA === 'es' ? c : (CIU_EN[c] || c);
export const MOMENTO_EN = { desayuno: 'breakfast', comida: 'lunch', aperitivo: 'aperitivo', cena: 'dinner' };
// Una sola regla de a qué servicio de comida pertenece una actividad del plan: por su hora (ventana de cada servicio, con 30 min de holgura;
// si caen varias, la de centro más cercano) y, si la hora no cae en ninguna, por la palabra de su texto. Eat y Day la usan igual.
export const VENTANA_COMIDA = { desayuno: [420, 660], comida: [720, 960], aperitivo: [1020, 1230], cena: [1140, 1380] };
export function servicioDeComida(p) {
  const t = String(p?.txt ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const m = /^(\d{1,2}):(\d{2})/.exec(String(p?.h ?? ''));
  if (m) {
    const x = +m[1] * 60 + +m[2];
    const dentro = Object.entries(VENTANA_COMIDA).filter(([, v]) => x >= v[0] - 30 && x <= v[1]).sort((a, b) => Math.abs((a[1][0] + a[1][1]) / 2 - x) - Math.abs((b[1][0] + b[1][1]) / 2 - x));
    if (dentro.length) return dentro[0][0];
  }
  if (/\b(cena|dinner)\b/.test(t)) return 'cena';
  if (/\b(almuerzo|lunch|comida)\b/.test(t)) return 'comida';
  if (/\b(desayuno|breakfast)\b/.test(t)) return 'desayuno';
  return null;
}
// Una sola respuesta para Day, Eat y To do: ¿esta actividad del plan ya fija la comida del slot? Sí cuando es el mismo lugar que el elegido o una
// candidata (o su nombre, sin hora o con hora de ese servicio) o cuando es de los dos, a la hora de ese servicio, en un lugar de comida o dice
// «cena», «comida»… Así Day no muestra firme lo que Eat presenta en votación. Una propuesta sin aceptar no fija nada.
const llano = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// v57: la palabra tiene que abrir el texto («Cena en…», «Dinner at…»); «Paseo después de la cena» o «Comprar comida para el tren» no fijan nada.
const DICE_COMIDA = { desayuno: /^\W*(desayuno|breakfast)\b/, comida: /^\W*(almuerzo|lunch|comida)\b/, cena: /^\W*(cena|dinner)\b/ };
export function actividadEsComida(p, s, cands = [], lug = {}) {
  const ids = new Set([s.elegido, ...cands.map(c => c.lugar_id)].filter(Boolean)), noms = [...ids].map(i => llano(lug[i]?.nombre)).filter(n => n.length > 3);
  // B3 / C3: una comida del plan resuelve SOLO el servicio que le toca (servicioDeComida); sin hora ni palabra, se empareja como antes.
  const sv = servicioDeComida(p);
  if (sv && VENTANA_COMIDA[s.momento] && sv !== s.momento) return false;
  return !!((p.lugar_id && ids.has(p.lugar_id)) || ((!p.h || sv) && noms.some(n => llano(p.txt).includes(n))));
}
export function fijaLaComida(p, s, cands = [], lug = {}) {
  if (p.cancelada) return false; // v57: una comida cancelada ya no fija el servicio
  if (actividadEsComida(p, s, cands, lug)) return true;
  if (p.quien !== 'ambos' || p.propuesta_por || !p.h || servicioDeComida(p) !== s.momento) return false;
  const v = VENTANA_COMIDA[s.momento], x = min(p.h);
  return !!v && ((lug[p.lugar_id]?.tipo === 'comida' && x >= v[0] && x <= v[1]) || (!!DICE_COMIDA[s.momento]?.test(llano(p.txt)) || !!DICE_COMIDA[s.momento]?.test(llano(p.txt_en))));
}
export const momentoEn = m => IDIOMA === 'es' ? m : (MOMENTO_EN[m] || m);
const cap = s => s[0].toUpperCase() + s.slice(1);
// Una fecha 'AAAA-MM-DD' es una fecha de calendario: no se pasa por zona horaria (si no, sale un día antes en América).
// Un instante con hora ('2026-12-07T10:00:00Z') sí se muestra en la hora local de quien lo mira.
export function fechaCal(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f ?? '').trim());
  if (m) return { y: +m[1], m: +m[2] - 1, d: +m[3] };
  const d = new Date(f); return isNaN(d) ? null : { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
}
// El año se dice cuando no es el del viaje ni el actual (si no, una tarea de otro año parece de este).
export const fechaTxt = f => {
  const c = fechaCal(f); if (!c) return String(f ?? '');
  const otro = c.y !== VIAJE.anio && c.y !== new Date().getFullYear();
  return tr(`${MESES_EN[c.m]} ${c.d}${otro ? ', ' + c.y : ''}`, `${c.d} de ${MESES_ES[c.m]}${otro ? ' de ' + c.y : ''}`);
};
const fTxt = fechaTxt;
// `medio` = va a media frase («del lunes 3 de mayo al…»): en español el día va en minúscula.
export const diaLargo = (d, medio = false) => tr(`${DIA_EN[dow(d)]}, ${diaMes(d)}`, `${medio ? DIA_ES[dow(d)] : cap(DIA_ES[dow(d)])} ${diaMes(d)}`);
const diaTxt = d => tr(`${DIA_EN[dow(d)]}, ${diaMes(d)}`, `el ${DIA_ES[dow(d)]} ${diaMes(d)}`);
const plural = (n, a, b) => n === 1 ? a : b;

export const MOMENTO_H = { desayuno: '08:30', comida: '13:45', aperitivo: '18:30', cena: '20:15' };

// Día de cierre escrito en texto libre («Mondays», «lunes», «First and last Monday of the month») frente al día d del mes del viaje.
const DIA_CLAVE = { mon: 'lun', tue: 'mar', wed: 'mie', thu: 'jue', fri: 'vie', sat: 'sab', sun: 'dom', lun: 'lun', mar: 'mar', mie: 'mie', jue: 'jue', vie: 'vie', sab: 'sab', dom: 'dom' };
export function cierraDia(cierra, d) {
  if (!cierra) return false;
  const t = String(cierra).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const dias = [...t.matchAll(/\b(mon|tue|wed|thu|fri|sat|sun|lun|mar|mie|jue|vie|sab|dom)[a-z]*/g)].map(m => DIA_CLAVE[m[1]]);
  if (!dias.includes(dow(d))) return false;
  const primero = /\b(first|primer)/.test(t), ultimo = /\b(last|ultim)/.test(t);
  if (primero || ultimo) return (primero && d <= 7) || (ultimo && d + 7 > 31);
  return true;
}

// v49: la reserva de una actividad es de otro día que el suyo (columna opcional reservado_d; sin la columna siempre es false).
export const reservaDeOtroDia = p => !!p && !!p.reservado && p.reservado_d != null && +p.reservado_d !== +p.d;
// v50: valor de reservado_d al cambiar la actividad `p` al día `dNuevo` sin tocar su reserva. Única regla para todos los caminos que escriben d:
// con reserva, el día para el que se hizo (el guardado antes, o el día original); null si no hay reserva o la actividad vuelve a ese día.
export const reservadoDAlMover = (p, dNuevo) => { if (!p || !p.reservado) return null; const base = p.reservado_d ?? p.d; return base == null || +base === +dNuevo ? null : +base; };

// ¿Abre el lugar ese día a esa hora? true/false, o null si no se sabe (sin horario estructurado para ese día).
// v50: con dur (minutos) evalúa el tramo completo h..h+dur dentro de un solo rango; sin dur, solo la hora de inicio.
export function abre(lugar, d, h, dur) {
  if (!lugar) return null;
  if (cierraDia(lugar.cierra, d)) return false;
  // Integrador (revisión de servidor, P3-N7): un horario mal formado es «no se sabe», igual que private.lugar_cerrado del servidor; antes un texto en el
  // día tronaba y un valor raro se daba por cerrado, y la app ofrecía «Volver a votar» donde el servidor lo rechaza.
  const H = lugar.horario;
  if (!H || typeof H !== 'object' || Array.isArray(H)) return null;
  const rangos = H[dow(d)];
  if (rangos === undefined) return null;
  if (rangos === null) return false;
  if (!Array.isArray(rangos)) return null;
  if (!rangos.length) return false;
  if (typeof h === 'string') h = h.trim(); // Integrador (revisión de servidor 4, P3-N13): el servidor recorta la hora del slot (btrim); sin esto « 13:00 » daba «no se sabe» aquí y abierto o cerrado allá
  if (!h) return true;
  const HM = /^\d{1,2}:\d{2}$/;
  if (!HM.test(String(h)) || !rangos.every(r => Array.isArray(r) && r.length >= 2 && HM.test(String(r[0])) && HM.test(String(r[1])))) return null;
  const m = min(h), largo = Number(dur) > 0 ? Number(dur) : 0;
  return rangos.some(([a, b]) => { let x = min(a), y = min(b); if (y <= x) y += 1440; return m >= x && m + largo <= y; });
}

// «Verificado» solo con fuente y fecha de verificación; si no, «sin confirmar».
export function estadoVerificacion(l) {
  if (!l || !l.veredicto) return null;
  if (l.veredicto === 'QUEDA' && !(l.fuente && l.verificado)) return 'SIN_CONFIRMAR';
  return l.veredicto;
}

// Resultado del voto de un slot. Reglas (propuesta hasta que los dos las acepten en la app):
//  1. Una ✕ de cualquiera de los dos descarta ese lugar, aunque el otro le haya dado ♥.
//  2. Solo los lugares no descartados cuentan. Si ya no queda ninguno: «ninguna» (hay que sugerir otro).
//  3. ♥ de los dos al mismo lugar: queda elegido (si hay varios así, empate entre ellos).
//  4. Sin ♥ en común pero cada uno con ♥ en algún lugar vivo: «sin decisión» (no es empate; hay que sugerir otro lugar o volver a votar).
//     El empate de la regla 3 solo se resuelve por turno si ya está acordado quién elige primero; si no, también «sin decisión».
//  5. Solo uno tiene ♥ en un lugar vivo: esperando al otro. Sin ningún ♥ vivo: sin votos.
export function resultado(slot, cands, votos, turno) {
  const cs = cands.filter(c => c.slot_id === slot.id);
  const ids = new Set(cs.map(c => c.lugar_id));
  const vs = votos.filter(v => v.slot_id === slot.id && ids.has(v.lugar_id));
  const vetados = new Set(vs.filter(v => v.valor === 'veto').map(v => v.lugar_id));
  const vivas = [...ids].filter(id => !vetados.has(id));
  if (ids.size && !vivas.length) return { tipo: 'ninguna' };
  const likes = r => new Set(vs.filter(v => v.rol === r && v.valor === 'si' && !vetados.has(v.lugar_id)).map(v => v.lugar_id));
  const lo = likes('osv'), ll = likes('lau');
  const dobles = vivas.filter(id => lo.has(id) && ll.has(id));
  if (dobles.length === 1) return { tipo: 'elegida', lugar_id: dobles[0] };
  // Varias coincidencias: empate, que se alterna solo si ya está acordado quién elige primero (`turno`). Sin turno no se decide por nadie.
  if (dobles.length > 1) return turno ? { tipo: 'empate', opciones: dobles, decide: turno } : { tipo: 'sin_decision', motivo: 'primer_turno', opciones: dobles };
  // Cada quien con ♥ pero ninguno en común: no hay coincidencia, no hay empate. «Sin decisión».
  if (lo.size && ll.size) return { tipo: 'sin_decision', motivo: 'sin_coincidencia', opciones: vivas.filter(id => lo.has(id) || ll.has(id)) };
  if (lo.size || ll.size) return { tipo: 'esperando', falta: lo.size ? 'lau' : 'osv' };
  return { tipo: 'sin_votos', vivas: vivas.length };
}

// Quién decide el siguiente empate: el que NO decidió el último. Se alterna.
// «Último» = el slot decidido más tarde en el viaje (día y momento; si faltan, el orden de la lista). No depende de «editado»:
// reservar o editar un slot ya decidido no voltea el turno, y funciona sin señal.
const ORDEN_MOMENTO = ['desayuno', 'comida', 'aperitivo', 'cena'];
// Los acuerdos que rigen el voto (los mismos que exige el servidor, private.reglas_de_voto_vigentes). «candado» y «anclas» rigen reservas y
// qué comida se vota, no el voto en sí. Una sola lista para la interfaz y el servidor.
export const REGLAS_DE_VOTO = ['veto', 'elige', 'empate'];
// Una persona aceptó la versión vigente del acuerdo. Si la fila trae la versión aceptada (`acepta_version`, o `acepta_version_osv`/`_lau`),
// solo vale si es la vigente (`version`): aceptar la v1 no vale para el texto de la v2. Sin ese dato (filas de hoy), osv/lau ya son
// un reflejo de la versión vigente (lo calcula el servidor).
export function aceptoVersion(a, rol) {
  if (!a || a[rol] !== true) return false;
  const v = a['acepta_version_' + rol] ?? a.acepta_version;
  return v == null || a.version == null || Number(v) === Number(a.version);
}
export const acuerdoVigente = a => aceptoVersion(a, 'osv') && aceptoVersion(a, 'lau');
export function reglasVotoAceptadas(acuerdos = []) {
  return REGLAS_DE_VOTO.every(id => (acuerdos || []).some(a => a.id === id && acuerdoVigente(a)));
}
// Una sola respuesta para Day, Eat y To do: ¿se puede votar o enviar un voto de una comida que se decide entre los dos?
export const puedeVotar = (acuerdos = []) => reglasVotoAceptadas(acuerdos);
// Quién elige primero en el primer empate, si los dos ya lo acordaron ('osv' | 'lau'); null si no (la fila «empate» trae `primer_turno` solo
// cuando la base ya tiene la columna). No es una decisión de código: sin acuerdo de los dos no hay primer turno.
export const primerTurnoAcordado = (acuerdos = []) => { const v = (acuerdos || []).find(a => a.id === 'empate')?.primer_turno; return v === 'osv' || v === 'lau' ? v : null; };
// Estado de «quién elige primero» para la pantalla. Lo acordado es SOLO lo que dice el servidor (acuerdos.primer_turno); la elección de cada
// persona sale de primer_turno_osv / primer_turno_lau (la base las rellena igual que osv y lau) y nunca se da por acuerdo mientras no coincidan.
// estado: 'acordado' | 'coinciden' (los dos eligieron lo mismo y el servidor aún no lo confirma) | 'distintos' (los dos eligieron y no coinciden) | 'falta_uno' (eligió una sola) | 'ninguno'. conElecciones: la base trae las columnas.
export function primerTurnoEstado(acuerdos = []) {
  const e = (acuerdos || []).find(a => a.id === 'empate'); if (!e) return null;
  const pick = r => { const v = e['primer_turno_' + r]; return v === 'osv' || v === 'lau' ? v : null; };
  const picks = { osv: pick('osv'), lau: pick('lau') }, acordado = primerTurnoAcordado(acuerdos);
  const estado = acordado ? 'acordado' : picks.osv && picks.lau ? (picks.osv === picks.lau ? 'coinciden' : 'distintos') : picks.osv || picks.lau ? 'falta_uno' : 'ninguno';
  return { estado, acordado, picks, conElecciones: 'primer_turno_osv' in e || 'primer_turno_lau' in e };
}
// Quién todavía no aceptó las reglas de voto (['osv'], ['lau'], ambos o ninguno). Sirve para decir QUÉ falta, no solo que falta.
export function faltanReglasDeVoto(acuerdos = []) {
  return ['osv', 'lau'].filter(r => !REGLAS_DE_VOTO.every(id => (acuerdos || []).some(a => a.id === id && aceptoVersion(a, r))));
}
// Validador de «una comida ancla por día»: los días con más de una comida marcada `ancla` (hay que dejar una).
export const validarAnclas = (slots = []) => { const por = {}; for (const x of slots || []) if (x.ancla === true) (por[x.d] ||= []).push(x.id); return Object.entries(por).filter(([, v]) => v.length > 1).map(([d, ids]) => ({ d: +d, ids })); };
// Comida que se decide entre los dos. La que está marcada como principal (`ancla`); si ningún momento de ese día lo está, la cena es la
// que se propone (decisión del dueño, 9-dic): desayuno y comida no piden voto. No toca datos: es solo cómo la app lee los slots.
export function esAncla(slot, slots = []) {
  if (!slot) return false;
  if (slot.ancla === true) return true;
  return slot.momento === 'cena' && !(slots || []).some(x => x.d === slot.d && x.ancla === true);
}
// Por qué el voto dio ese resultado, en palabras: coincidencia, veto o alternancia. `vv` son los votos que esta persona puede ver.
// Devuelve { motivo, vetados: [{lugar_id, rol}] } con motivo 'coincidencia' | 'alternancia' | 'veto_total' | 'sin_coincidencia' | 'primer_turno' | 'esperando' | 'sin_votos'.
export function motivoResultado(r, slot, cands, vv) {
  const ids = new Set((cands || []).filter(c => c.slot_id === slot.id).map(c => c.lugar_id));
  const vetados = (vv || []).filter(v => v.slot_id === slot.id && ids.has(v.lugar_id) && v.valor === 'veto').map(v => ({ lugar_id: v.lugar_id, rol: v.rol }));
  const motivo = !r ? 'sin_votos' : r.tipo === 'elegida' ? 'coincidencia' : r.tipo === 'empate' ? 'alternancia' : r.tipo === 'ninguna' ? 'veto_total' : r.tipo === 'sin_decision' ? r.motivo : r.tipo === 'esperando' ? 'esperando' : 'sin_votos';
  return { motivo, vetados };
}
// H3 (10-dic): salida de una ronda que ya no da lugar. Con los dos votos enviados la papeleta queda cerrada (el servidor no deja
// votar lo que se sugiera después). Si el voto no da lugar (todo descartado, ♥ de uno solo, ningún ♥ en común, o empate sin primer turno
// acordado), un lugar vivo queda elegido cuando uno lo pone y el OTRO lo acepta: es la coincidencia de la regla 3 con el ♥ que la papeleta
// cerrada ya no deja dar. «Lo pone» = le dio ♥ en su voto enviado, o lo propuso y nadie lo votó en la ronda. Un ✕ sigue descartando y
// nadie acepta lo propio. Vale igual en cualquier comida que se decide entre los dos, marcada o no (u_votos: el servidor aplica la misma
// regla en elegir_slot, private.aceptable_tras_voto). Una ronda con resultado (coincidencia, o empate con turno) no tiene salida: se decide.
// `vv` = votos visibles con los dos envíos hechos; `turno` = quien elige primero en un empate (turnoEmpate), o null si no está acordado.
const esSalidaDeVoto = r => ['ninguna', 'esperando', 'sin_votos', 'sin_decision'].includes(r.tipo);
export const haySalidaDeVoto = (slot, cands, vv, turno = null) => esSalidaDeVoto(resultado(slot, cands || [], vv || [], turno));
export function aceptablesTrasVoto(slot, cands, vv, yo, turno = null) {
  if (!slot || !haySalidaDeVoto(slot, cands, vv, turno)) return [];
  const otro = yo === 'osv' ? 'lau' : 'osv';
  const vs = (vv || []).filter(v => v.slot_id === slot.id);
  return (cands || []).filter(c => c.slot_id === slot.id).filter(c => {
    const v = vs.filter(x => x.lugar_id === c.lugar_id);
    if (v.some(x => x.valor === 'veto' || x.rol === yo)) return false;
    return v.some(x => x.rol === otro && x.valor === 'si') || (!v.length && c.propuesta_por === otro);
  }).map(c => c.lugar_id);
}
// Letrero de esa salida para quien mira (en minúscula inicial); null si el voto sí da lugar. Solo con los dos votos enviados.
export function letreroSalida(slot, cands, vv, yo, turno = null) {
  if (!slot || !haySalidaDeVoto(slot, cands, vv, turno)) return null;
  const otro = yo === 'osv' ? 'lau' : 'osv';
  if (aceptablesTrasVoto(slot, cands, vv, yo, turno).length) return tr(`you can accept a place ${nombre(otro)} put forward`, `puedes aceptar un lugar que propuso ${nombre(otro)}`);
  if (aceptablesTrasVoto(slot, cands, vv, otro, turno).length) return tr(`waiting for ${nombre(otro)} to accept`, `falta que ${nombre(otro)} acepte`);
  return tr('suggest another place', 'sugieran otro lugar');
}
// vuelta5b (P2-4): UNA sola función de resultado para la tarjeta de voto de Eat, la misma que el servidor: el resultado se calcula con TODAS las candidatas del
// slot (elegir_slot no conoce horarios y cuenta también los lugares cerrados ese día). Pantalla, manejador del clic y RPC de la demo llaman a esta función.
// `cerrada(lugar_id)` solo sirve para lo que la app OFRECE: un lugar cerrado nunca lleva botón de decidir ni de aceptar, y nunca se manda a elegir_slot.
// Si el resultado cae en cerrados, la pantalla lo dice y no decide: `callejon` = 'resultado' (coincidencia en un cerrado) o 'empatados' (todos los empatados cerrados).
// Ahí el servidor tampoco deja reabrir la ronda (reabrir_slot rechaza una ronda que ya da resultado), así que la salida es planearla desde Día.
// Devuelve: r (resultado del servidor), decidir (lugares con botón «Decidir»), aceptar y espera (salida: lo que acepto yo y lo que puede aceptar el otro, sin cerrados),
// aceptarCerrado y esperaCerrado (aceptables pero cerrados: no se ofrecen, se avisan), empateConCerrado y callejon.
export function decisionComida(slot, cands, vv, turno, yo, cerrada = () => false) {
  const todas = (cands || []).filter(c => c.slot_id === slot.id), cer = id => !!cerrada(id), otro = yo === 'osv' ? 'lau' : 'osv';
  const r = resultado(slot, todas, vv || [], turno);
  const decidibles = r.tipo === 'elegida' ? [r.lugar_id] : r.tipo === 'empate' && r.decide === yo ? r.opciones : [];
  const mios = aceptablesTrasVoto(slot, todas, vv, yo, turno), suyos = aceptablesTrasVoto(slot, todas, vv, otro, turno);
  const callejon = r.tipo === 'elegida' && cer(r.lugar_id) ? 'resultado' : r.tipo === 'empate' && r.opciones.every(cer) ? 'empatados' : null;
  return { r, decidir: decidibles.filter(id => !cer(id)), aceptar: mios.filter(id => !cer(id)), espera: suyos.filter(id => !cer(id)),
    aceptarCerrado: mios.filter(cer), esperaCerrado: suyos.filter(cer), empateConCerrado: r.tipo === 'empate' && !callejon && r.opciones.some(cer), callejon };
}
// vuelta5b (P3): dos «acepto» a la vez. Quien pierde la carrera recibe «ya está decidido» y la cola lo da por hecho; la pantalla debe mostrar lo que de verdad
// quedó decidido. `filaRecargada` = el slot tal como quedó tras releerlo; devuelve el lugar decidido si NO es el que esta persona eligió, o null si coincide o no está decidido.
export const decididoDistinto = (filaRecargada, lugarElegido) => filaRecargada && filaRecargada.estado && filaRecargada.estado !== 'abierto' && filaRecargada.elegido && filaRecargada.elegido !== lugarElegido ? filaRecargada.elegido : null;
// Rechazos conocidos del servidor, por código estable: el servidor responde en español y la interfaz los dice en su idioma.
// El código se saca del mensaje UNA vez (aquí); lo que se muestra sale de la tabla de abajo, con tr().
const RECHAZO_PATRON = [
  ['ronda_cerrada', /ronda cerrada|no retrocede/i], ['acuerdo_cambio', /acuerdo cambi/i], ['sin_voto_para_enviar', /Vota al menos una opci/i],
  ['enviar_primero', /papeleta|env[ií]o propio|env[ií]a tu voto|enviar tu voto/i], ['reglas_sin_aceptar', /reglas aceptadas|reglas sin aceptar/i],
  ['voto_ya_enviado', /ya se envi/i], ['votacion_cerrada', /votaci[oó]n de este slot est[aá] cerrada/i], ['faltan_votos', /Faltan los dos votos/i],
  ['lugar_vetado', /tiene un veto/i], ['ya_decidido', /ya est[aá] decidido|Solo se reabre|Solo se reserva/i], ['turno_del_otro', /empate lo decide el otro/i],
  ['no_empatado', /no est[aá] entre los empatados/i], ['sin_primer_turno', /acordar qui[eé]n elige primero/i], ['resultado_otro', /resultado del voto es otro/i], ['sin_resultado', /todav[ií]a no da un resultado/i], ['lugar_cerrado', /cerrado ese d[ií]a/i],
  ['no_candidata', /no es candidata/i], ['no_existe', /No existe ese/i], ['dia_fuera', /dia_fuera_del_viaje/i], ['solo_miembros', /Solo miembros|iniciar sesi[oó]n|no es miembro/i], ['solo_tu_voto', /Solo puedes votar por ti/i],
];
const RECHAZO_TXT = {
  ronda_cerrada: ['The vote moved to a new round; vote again.', 'La votación cambió de ronda; vuelve a votar.'],
  acuerdo_cambio: ['The agreement changed. Read the new version and sign it again.', 'El acuerdo cambió. Lee la versión nueva y vuelve a firmarla.'],
  sin_voto_para_enviar: ['Vote on at least one option before sending.', 'Vota al menos una opción antes de enviar.'],
  enviar_primero: ['Send your own vote first.', 'Primero envía tu propio voto.'],
  reglas_sin_aceptar: ['You both need to accept the voting rules first (Trip → Together).', 'Primero los dos deben aceptar las reglas de voto (Viaje → Juntos).'],
  voto_ya_enviado: ['You already sent your vote; it can no longer change.', 'Ya enviaste tu voto; ya no se puede cambiar.'],
  votacion_cerrada: ['This vote is closed.', 'Esta votación ya está cerrada.'],
  faltan_votos: ['Both of you need to send your vote first.', 'Primero los dos deben enviar su voto.'],
  lugar_vetado: ['That place was ruled out by a ✕.', 'Ese lugar tiene una ✕: quedó descartado.'],
  ya_decidido: ['This meal is already decided. To change it, both of you ask to reopen.', 'Esta comida ya está decidida. Para cambiarla, los dos piden reabrir.'],
  turno_del_otro: ["This tie is the other person's to decide.", 'Este empate le toca decidirlo al otro.'],
  no_empatado: ['That place is not one of the tied options.', 'Ese lugar no es una de las opciones empatadas.'],
  resultado_otro: ['The vote points to a different place.', 'El resultado del voto apunta a otro lugar.'],
  lugar_cerrado: ['That place is closed that day, so it can\'t be decided. Suggest another place or plan the meal from Day.', 'Ese lugar está cerrado ese día, así que no se puede decidir. Sugieran otro lugar o planeen la comida desde Día.'],
  sin_resultado: ['The vote gave no place: you can only accept a place the other person put forward.', 'El voto no dio un lugar: solo puedes aceptar un lugar que puso el otro.'],
  sin_primer_turno: ['You have not agreed yet who chooses first in a tie (Trip → Together).', 'Todavía no acuerdan quién elige primero en un empate (Viaje → Juntos).'],
  no_candidata: ['That place is not an option for this meal.', 'Ese lugar no es una opción de esta comida.'],
  no_existe: ['That item no longer exists. Reload and try again.', 'Eso ya no existe. Recarga e inténtalo otra vez.'],
  dia_fuera: ['That day is outside the trip. Choose another one.', 'Ese día está fuera del viaje. Elige otro.'],
  solo_miembros: ['Only the two travelers can do this. Sign in again.', 'Solo los dos viajeros pueden hacerlo. Vuelve a iniciar sesión.'],
  solo_tu_voto: ['You can only vote for yourself.', 'Solo puedes votar por ti.'],
};
export function codigoRechazo(m, code) {
  const t = String(m || ''); if (String(code) === '40001') return 'acuerdo_cambio';
  const x = RECHAZO_PATRON.find(([, re]) => re.test(t)); return x ? x[0] : null;
}
// Texto del rechazo en el idioma de la interfaz. Un mensaje que no se conoce sale genérico en inglés (el del servidor es español) y tal cual en español.
export function textoRechazoConocido(m, code) {
  const k = codigoRechazo(m, code); if (k) return tr(...RECHAZO_TXT[k]);
  const t = String(m || '').trim(); if (!t) return tr('The server did not accept the change.', 'El servidor no aceptó el cambio.');
  return IDIOMA === 'en' && /[áéíóúñ¿¡]|\b(el|la|los|de|que|no|ya|solo)\b/i.test(t) ? tr('The server did not accept the change.', 'El servidor no aceptó el cambio.') : t;
}

// T45-03: un dato puede faltar, estar registrado sin verificar o estar verificado. Verificado = hay fecha o fuente de verificación en los datos;
// nunca se deduce. `tiene` dice si el dato existe; `ver` es { fecha, fuente } cuando los datos las traen.
export function estadoDato(tiene, ver = null) {
  if (!tiene || (typeof tiene === 'string' && !tiene.trim())) return { tipo: 'sin_dato' };
  const fecha = ver?.fecha || null, fuente = ver?.fuente || null;
  return fecha || fuente ? { tipo: 'verificado', fecha, fuente } : { tipo: 'sin_verificar' };
}
// LED-246: la actividad del plan que nombra una tarea manual. Solo si es una sola: el nombre completo dentro del texto de la tarea o, si no,
// una palabra distintiva (5 letras o más) que solo tiene esa actividad. Si hay dudas devuelve null (no se afirma nada).
const PLANO = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const GENERICAS = new Set(['visita', 'visitar', 'comprar', 'boletos', 'boleto', 'entrada', 'entradas', 'reservar', 'reserva', 'tickets', 'ticket', 'museo', 'museum', 'piazza', 'plaza', 'basilica', 'iglesia', 'church', 'cena', 'comida', 'dinner', 'lunch', 'tour', 'viaje', 'trip']);
export function actividadDeTarea(tarea, plan = []) {
  const n = PLANO(`${tarea?.txt || ''} ${tarea?.txt_en || ''}`); if (n.trim().length < 4) return null;
  const nombres = p => [p.txt, p.txt_en].map(PLANO).filter(x => x.trim().length >= 4);
  let c = plan.filter(p => nombres(p).some(x => n.includes(x.trim())));
  if (!c.length) {
    const pals = p => [...new Set(nombres(p).flatMap(x => x.split(/[^a-z0-9]+/)).filter(w => w.length >= 5 && !GENERICAS.has(w)))];
    const cuenta = new Map(); for (const p of plan) for (const w of pals(p)) cuenta.set(w, (cuenta.get(w) || 0) + 1);
    c = plan.filter(p => pals(p).some(w => cuenta.get(w) === 1 && new RegExp('(^|[^a-z0-9])' + w + '([^a-z0-9]|$)').test(n)));
  }
  return c.length === 1 ? c[0] : null;
}
// Día del mes escrito a mano en el texto de una tarea junto a un día de la semana («…, lun 17», «Mon 17»); null si no hay uno claro.
export function diaEscritoEnTarea(texto) {
  // Solo nombres de día completos o su abreviatura (no «marzo 3» ni «sunset 7»), y no una fecha de otro mes («vie 2 de abril» es un plazo, no un día del viaje).
  const m = /(?:^|[^a-záéíóúñ])(?:lun(?:es)?|mar(?:tes)?|mi[eé](?:rcoles)?|jue(?:ves)?|vie(?:rnes)?|s[aá]b(?:ado)?|dom(?:ingo)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\.?,?\s+(\d{1,2})(?!\d)(?!\s*(?:de\s+|of\s+)?(?:ene|feb|mar|abr|jun|jul|ago|sep|set|oct|nov|dic|jan|apr|aug|dec)[a-z]*)/i.exec(String(texto || ''));
  const n = m ? +m[1] : null; return n >= 1 && n <= 31 ? n : null;
}
// D45-02: el costo real de una actividad es la suma de los pagos ligados a ella (pagos.plan_id); no hay columna aparte.
// Devuelve { n, eur, sinConvertir }: cuántos pagos, su suma en euros y cuántos aún no tienen conversión.
export function costoRealDePlan(plan_id, pagos = [], tc = null) {
  const xs = (pagos || []).filter(x => !x.borrado && plan_id != null && x.plan_id === plan_id);
  let eur = 0, sinConvertir = 0; for (const x of xs) { const v = aEur(x, tc); if (v == null) sinConvertir++; else eur += v; }
  return { n: xs.length, eur: Math.round(eur * 100) / 100, sinConvertir };
}
// Fecha ISO («AAAA-MM-DD») de un día del viaje.
export const fechaIsoDia = d => fecha(d).toISOString().slice(0, 10);

// Turno de empate (P2 de Codex, 9-dic): decide quien NO decidió el último empate EN EL TIEMPO. El último es el de
// `decidido_en` más reciente; las filas sin decidido_en (anteriores a la columna) cuentan como más viejas que cualquiera
// con fecha y entre ellas se ordenan por el viaje (día, momento, id). Sin historia decide quien los dos acordaron (o nadie). El servidor usa lo mismo.
// Sin historia, el primer turno NO está definido por el código: lo acuerdan los dos (acuerdos.primer_turno, fila «empate») y, mientras no
// esté acordado, devuelve null y el empate queda «sin decisión». Con historia, la alternancia sigue de quien decidió el último.
export function turnoEmpate(slots, primero = null) {
  const dec = (slots || []).filter(s => s.decidido_por);
  if (!dec.length) return primero === 'osv' || primero === 'lau' ? primero : null;
  const t = s => { const x = Date.parse(s.decidido_en || ''); return Number.isFinite(x) ? x : -Infinity; };
  const clave = s => [t(s), Number.isFinite(+s.d) ? +s.d : 0, ORDEN_MOMENTO.indexOf(s.momento), String(s.id ?? '')];
  dec.sort((a, b) => { const A = clave(a), B = clave(b); for (let k = 0; k < 3; k++) if (A[k] !== B[k]) return A[k] - B[k]; return A[3] < B[3] ? -1 : A[3] > B[3] ? 1 : 0; });
  return dec[dec.length - 1].decidido_por === 'osv' ? 'lau' : 'osv';
}

// Quién ya votó en este slot (sobre las candidatas del slot): sirve para que los letreros no mientan.
export function quienVoto(slot, cands, votos) {
  const ids = new Set((cands || []).filter(c => c.slot_id === slot.id).map(c => c.lugar_id));
  const vs = (votos || []).filter(v => v.slot_id === slot.id && ids.has(v.lugar_id));
  return { osv: vs.some(v => v.rol === 'osv'), lau: vs.some(v => v.rol === 'lau') };
}
// Letrero honesto del resultado (en minúscula inicial). `voto` = quienVoto(); `yo` opcional para hablar de tú.
// Nunca dice «sin votos» si alguien votó, ni «esperando el voto de X» si X ya votó.
export function letreroResultado(r, voto = {}, yo = null) {
  if (r.tipo === 'elegida') return tr('agreed, needs confirming', 'acordado, falta confirmar');
  if (r.tipo === 'empate') return tr(`tie, ${nombre(r.decide)} decides`, `empate, decide ${nombre(r.decide)}`);
  if (r.tipo === 'ninguna') return tr('every option was ruled out, add another place', 'no queda ninguna opción, agrega otro lugar');
  if (r.tipo === 'sin_decision') return r.motivo === 'primer_turno' ? tr('no decision yet: you still need to agree who chooses first in a tie', 'sin decisión: falta acordar quién elige primero en un empate') : tr('no decision: no place has a ♥ from both of you', 'sin decisión: ningún lugar tiene el ♥ de los dos');
  if (r.tipo === 'esperando') {
    if (voto[r.falta]) return tr(`${nombre(r.falta)} still needs a ♥ on an option that is still open`, `falta un ♥ de ${nombre(r.falta)} en una opción que siga abierta`);
    return tr(`waiting for ${nombre(r.falta)}'s vote`, `esperando el voto de ${nombre(r.falta)}`);
  }
  if (voto.osv || voto.lau) return tr('no option has a ♥ yet', 'ninguna opción tiene ♥ todavía');
  return tr('no votes yet', 'todavía sin votos');
}

// Tramos entre ciudades del viaje: cada día en que la ciudad cambia respecto al anterior, con su traslado (o sin él). La usan Pendientes y la tarjeta Traslados de Viaje.
// Un traslado cubre el tramo de su día exacto. Si ninguno cae ese día, se busca uno del mismo par de ciudades (origen y destino) un día antes o después
// (el tren de la noche anterior, el de la madrugada siguiente): si es el único posible y no le toca a otro tramo, cubre el tramo y lleva `desfase`
// (día del traslado menos día del tramo). Si hay duda, el tramo NO se da por cubierto: lleva `posibles` para preguntar. Un traslado nunca cubre dos tramos.
// v53 (PEND-01): también el del día exacto tiene que ser del mismo par (origen y destino): una excursión o un taxi al aeropuerto ese día no resuelve el tramo.
// La ciudad se reconoce en español, inglés o italiano, y con la estación detrás («Roma Termini», «Firenze S.M.N.»).
const claveCiudad = c => { const p = PLANO(c).trim(); const es = Object.keys(CIU_EN).find(k => [k, CIU_EN[k], CIU_IT[k]].filter(Boolean).some(a => p === PLANO(a) || p.startsWith(PLANO(a) + ' '))); return es ? PLANO(es) : p; };
const mismoPar = (t, x) => !!claveCiudad(t.de) && claveCiudad(t.de) === claveCiudad(x.de) && claveCiudad(t.a) === claveCiudad(x.a);
export function tramosViaje(ciudadDe, tras) {
  const tramos = DIAS.slice(1).filter(d => ciudadDe(d) && ciudadDe(d - 1) && ciudadDe(d) !== ciudadDe(d - 1)).map(d => ({ d, de: ciudadDe(d - 1), a: ciudadDe(d) })).map(x => ({ ...x, t: (tras || []).find(t => t.d === x.d && mismoPar(t, x)) }));
  const usados = new Set(tramos.map(x => x.t).filter(Boolean));
  const sueltos = (tras || []).filter(t => t && !usados.has(t) && t.d != null && t.d !== '' && Number.isFinite(+t.d));
  const vecino = (t, x) => Math.abs(+t.d - x.d) === 1 && mismoPar(t, x);
  for (const x of tramos) {
    if (x.t) continue;
    const cand = sueltos.filter(t => vecino(t, x));
    if (cand.length === 1 && !tramos.some(y => y !== x && !y.t && vecino(cand[0], y))) { x.t = cand[0]; x.desfase = +cand[0].d - x.d; }
    else if (cand.length) x.posibles = cand;
  }
  return tramos;
}

// ===== Obligaciones: una sola cuenta de cobertura (R9 · h_obligaciones) =====
// Dato de prueba: una fila marcada con origen='prueba' (o fuente='prueba' en pagos) sigue visible y en el historial, pero NO entra en ninguna cuenta.
export const esPrueba = f => !!f && (f.origen === 'prueba' || f.fuente === 'prueba');
const reales = xs => vivos(xs).filter(x => !esPrueba(x));
export const realesDe = reales;
// Decisión explícita «este tramo no necesita boleto» (van en coche, a pie…): se guarda en el campo boleto del traslado, sin columna nueva.
export const NO_REQUIERE_BOLETO = 'no_requiere';
export const sinBoletoNecesario = t => !!t && t.boleto === NO_REQUIERE_BOLETO;
export const tieneBoleto = t => !!t && !!t.boleto && t.boleto !== NO_REQUIERE_BOLETO;
// W · A3/C2: una actividad que empareja con una sede oficial de venta de entradas cuenta como requisito con boleto aunque nadie la haya marcado.
// El emparejamiento por nombre vive en reservas_logica.js (fijarSedes lo conecta aquí); reglas.js no depende de ese módulo. Sin sedes cargadas no se detecta nada.
let DETECTOR_SEDES = null;
export const fijarDetectorSedes = f => { DETECTOR_SEDES = typeof f === 'function' ? f : null; };
export const entradasDetectadas = plan => { try { return DETECTOR_SEDES ? new Set(DETECTOR_SEDES(reales(plan))) : new Set(); } catch { return new Set(); } };
export const exigeEntrada = (p, detectadas) => !!p && (!!p.boleto_obligatorio || (!!detectadas && detectadas.has(p.id)));
/**
 * Cobertura del viaje que exige el itinerario, con o sin registros. Es la única cuenta: la usan la portada de Viaje, Hoteles, Traslados, Pendientes y el asistente.
 *  E = { ciudades: {día → ciudad donde se duerme}, hoteles, traslados }. Las filas de prueba y las borradas no cuentan.
 *  noches: una por cada noche del viaje (de la primera al penúltimo día), cubierta si algún hotel la incluye (desde <= d < hasta).
 *  bases: rachas seguidas en la misma ciudad, con sus noches cubiertas y los huecos sin hotel (cobertura parcial por noche).
 *  tramos: cada cambio de ciudad, 'sin_traslado' | 'sin_boleto' | 'con_boleto' | 'no_requiere'; resuelto = con boleto o sin necesidad de él.
 */
// v53 ronda 2 (PEND-06): estado DERIVADO de una estancia, sin columnas nuevas. 'tentativa' = sin número de confirmación, aunque esté pagada
// (decisión del dueño, 16-dic-2026: un pago no sustituye al número; la app lo sigue pidiendo). 'confirmada' = con número; 'pagada' = con número y, además, los pagos
// ligados por bruto.hotel_id, netos de reembolsos, cubren el costo. `pagos` sin cargar (undefined) no prueba nada.
export function estadoHotel(h, pagos) {
  if (String(h?.confirmacion ?? '').trim() === '') return 'tentativa';
  const costo = +(h && h.costo_eur);
  if (costo > 0 && Array.isArray(pagos)) {
    const ps = reales(pagos), eur = p => (p.monto_eur != null && !isNaN(+p.monto_eur) ? +p.monto_eur : p.moneda === PAQUETE.dinero.base ? +p.monto : null);
    const lig = ps.filter(p => p.bruto?.hotel_id === h.id && reembolsaDe(p) == null), ids = new Set(lig.map(p => p.id));
    const neto = lig.reduce((a, p) => a + (eur(p) ?? 0), 0) - ps.filter(p => reembolsaDe(p) != null && ids.has(reembolsaDe(p))).reduce((a, p) => a + (eur(p) ?? 0), 0);
    if (neto >= costo - 0.005) return 'pagada';
  }
  return 'confirmada';
}
export function coberturaViaje(E = {}) {
  const ciudadDe = d => (E.ciudades || {})[d] || null;
  const hoteles = reales(E.hoteles), tras = reales(E.traslados);
  // Un hotel cubre una noche si la fecha cae en su estancia Y es de la ciudad donde se duerme esa noche (un hotel de Nápoles no cubre Roma). Sin ciudad en el hotel, solo cuenta la fecha.
  const mismaCiudad = (h, c) => !h.ciudad || !c || [h.ciudad, CIU_EN[h.ciudad]].filter(Boolean).some(x => [c, CIU_EN[c]].filter(Boolean).some(y => PLANO(x) === PLANO(y)));
  // v53 (PEND-06): `confirmada` = la cubre un hotel con número de confirmación; registrada sin número sigue cubriendo la noche, pero se dice aparte.
  // `cubierta` = hay un hotel registrado (ya no es «falta hotel»); `confirmada` = alguno de esos hoteles está confirmado o pagado; `tentativa` = registrada pero solo con estancias sin confirmar.
  const hotelesDeNoche = d => hoteles.filter(h => h.desde <= d && d < h.hasta && mismaCiudad(h, ciudadDe(d)));
  const noches = DIAS.slice(0, -1).map(d => { const hs = hotelesDeNoche(d), confirmada = hs.some(h => estadoHotel(h, E.pagos) !== 'tentativa'); return { d, ciudad: ciudadDe(d), cubierta: hs.length > 0, confirmada, tentativa: hs.length > 0 && !confirmada }; });
  const bases = [];
  for (const n of noches) {
    const b = bases[bases.length - 1];
    if (b && b.ciudad === n.ciudad) { b.hasta = n.d + 1; b.noches.push(n); } else bases.push({ ciudad: n.ciudad, desde: n.d, hasta: n.d + 1, noches: [n] });
  }
  for (const b of bases) {
    b.nNoches = b.noches.length; b.cubiertas = b.noches.filter(n => n.cubierta).length; b.sinConfirmar = b.noches.filter(n => n.tentativa).length; b.tentativas = b.sinConfirmar; b.confirmadas = b.noches.filter(n => n.confirmada).length;
    b.faltan = b.noches.filter(n => !n.cubierta).map(n => n.d);
    b.huecos = [];
    for (const d of b.faltan) { const u = b.huecos[b.huecos.length - 1]; if (u && u.hasta === d) u.hasta = d + 1; else b.huecos.push({ desde: d, hasta: d + 1 }); }
    b.estado = b.cubiertas === b.nNoches ? 'cubierta' : b.cubiertas === 0 ? 'sin_hotel' : 'parcial';
    delete b.noches;
  }
  const tramos = tramosViaje(ciudadDe, tras).map(x => ({ ...x, estado: !x.t ? 'sin_traslado' : sinBoletoNecesario(x.t) ? 'no_requiere' : tieneBoleto(x.t) ? 'con_boleto' : 'sin_boleto' }));
  const faltanNoches = noches.filter(n => !n.cubierta).map(n => n.d);
  const tramosPend = tramos.filter(x => x.estado === 'sin_traslado' || x.estado === 'sin_boleto');
  return {
    noches, nochesTotal: noches.length, nochesCubiertas: noches.length - faltanNoches.length, nochesFaltan: faltanNoches,
    nochesConfirmadas: noches.filter(n => n.confirmada).length, nochesTentativas: noches.filter(n => n.tentativa).length,
    bases: bases.filter(b => b.ciudad), basesCompletas: bases.filter(b => b.ciudad && b.estado === 'cubierta' && !b.tentativas).length,
    tramos, tramosTotal: tramos.length, tramosResueltos: tramos.length - tramosPend.length, tramosPend,
    pendientes: faltanNoches.length + tramosPend.length,
  };
}

// ---- v53 (DIA-04, DIA-05, DIA-06) · UNA regla de modo y minutos entre dos puntos ----
// La usan el tramo del Día, el aviso «traslado insuficiente», la simulación de retrasos, «Lo siguiente» y los enlaces «Cómo llegar» (el enlace va en el mismo modo).
// Recorrido = línea recta × 1.3. Hasta 2 km de recorrido, a pie (4.5 km/h). Más de 2 km: taxi (25 km/h, tarifa oficial) si la ciudad tiene tarifa;
// si no la tiene, a pie solo hasta 3 km en línea recta y, más lejos, transporte público SIN minutos (no se inventan). A más de 25 km en línea recta es
// otra ciudad: nunca a pie ni en taxi por omisión, y sin minutos (depende del traslado). Sin distancia: a pie, y Google calcula desde donde estés.
// Sin minutos, `minimo` es una cota segura por debajo (transporte público a 30 km/h; entre ciudades, tren a 250 km/h): solo sirve para decir «al menos».
export const REGLA_TRAMO = Object.freeze({ factor: 1.3, pieKmh: 4.5, taxiKmh: 25, aPieKm: 2, aPieSinTaxiRectaKm: 3, otraCiudadRectaKm: 25, minimoTransporteKmh: 30, minimoTrenKmh: 250 });
/** a, b = [lat, lng]; tarifa = { s, min, km } (salida, corrida mínima, € por km) o null. → null (mismo punto) | { modo, enlace, min, km, eur? }
 *  modo: 'walking' | 'driving' (taxi) | 'transit' | 'otra_ciudad'; min = null cuando no se puede saber; enlace = travelmode de Google Maps. */
export function tramoEstimado(a, b, { tarifa = null } = {}) {
  if (!Array.isArray(a) || !Array.isArray(b) || ![a[0], a[1], b[0], b[1]].every(x => Number.isFinite(+x))) return null;
  const R = REGLA_TRAMO, recta = distTiempos({ lat: +a[0], lng: +a[1] }, { lat: +b[0], lng: +b[1] }) / 1000, km = recta * R.factor;
  if (km < 0.06) return null;
  if (recta > R.otraCiudadRectaKm) return { modo: 'otra_ciudad', enlace: 'transit', min: null, minimo: Math.floor(km / R.minimoTrenKmh * 60), km };
  if (km > R.aPieKm && tarifa) return { modo: 'driving', enlace: 'driving', min: Math.max(3, Math.round(km / R.taxiKmh * 60)), eur: Math.max(tarifa.min, tarifa.s + tarifa.km * km), km };
  if (km > R.aPieKm && recta > R.aPieSinTaxiRectaKm) return { modo: 'transit', enlace: 'transit', min: null, minimo: Math.floor(km / R.minimoTransporteKmh * 60), km };
  return { modo: 'walking', enlace: 'walking', min: Math.max(1, Math.round(km / R.pieKmh * 60)), km };
}
/** Modo del enlace «Cómo llegar» cuando solo se sabe la distancia en línea recta (m) y si hay tarifa de taxi: la misma regla. Sin distancia, a pie. */
export function enlaceDeDistancia(m, tarifa = null) {
  if (!Number.isFinite(m)) return 'walking';
  const R = REGLA_TRAMO, recta = m / 1000, km = recta * R.factor;
  return recta > R.otraCiudadRectaKm ? 'transit' : km > R.aPieKm && tarifa ? 'driving' : km > R.aPieKm && recta > R.aPieSinTaxiRectaKm ? 'transit' : 'walking';
}
// El modo que dice el propio plan manda sobre el taxi supuesto. Se lee del texto, del medio y (solo con «en tren», «by bus»…) de la nota.
const sinTilde = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MEDIOS = [['leonardo', /leonardo express/], ['tren', /\btren(es)?\b|\btreno\b|\btrain\b/], ['bus', /\bbus\b|\bautobus\b|\bshuttle\b|\balibus\b/], ['metro', /\bmetro\b|\bsubway\b/], ['tranvia', /\btranvia\b|\btram\b/]];
const FRASE_MEDIO = /\b(en|in|by|take the|toma el|tomar el) (leonardo express|tren|treno|train|bus|autobus|metro|subway|tranvia|tram)\b/;
const PALABRA_AEROPUERTO = /aeropuerto|airport|aeroporto|fiumicino|ciampino|\bfco\b/;
const medioEn = t => MEDIOS.find(([, re]) => re.test(t))?.[0] || null;
const tituloDe = x => sinTilde([x?.txt, x?.txt_en, x?.medio, x?.medio_en].filter(Boolean).join(' · '));
const notaMedio = x => { const m = FRASE_MEDIO.exec(sinTilde(`${x?.nota || ''} · ${x?.nota_en || ''}`)); return m ? medioEn(m[2]) : null; };
/** ¿El tramo une un aeropuerto de la ciudad con otro punto de ella? aer = { centro, radioKm, lista: [{ pos, fija, tren }] } → { ...aeropuerto, enCentro } | null */
export function aeropuertoDelTramo(a, b, aer) {
  if (!aer) return null;
  const km = (x, y) => distTiempos({ lat: +x[0], lng: +x[1] }, { lat: +y[0], lng: +y[1] }) / 1000;
  for (const ap of aer.lista) for (const [aqui, alla] of [[a, b], [b, a]]) if (km(aqui, ap.pos) <= 3 && km(alla, ap.pos) > 5) return { ...ap, enCentro: km(alla, aer.centro) <= aer.radioKm };
  return null;
}
/** Medio que el plan dice para este tramo: 'leonardo' | 'tren' | 'bus' | 'metro' | 'tranvia' | null. `de` y `hacia` son las actividades de cada punta;
 *  en un tramo de aeropuerto también vale otra actividad del día que hable de ese traslado. Si el plan dice taxi, no se cambia nada. */
export function medioDelTramo({ de = [], hacia = [], delDia = [], aeropuerto = false } = {}) {
  const puntas = aeropuerto ? [...de, ...hacia] : hacia;
  if (puntas.some(x => /\btaxis?\b/.test(tituloDe(x)))) return null;
  if (!aeropuerto) { for (const x of hacia) { const f = FRASE_MEDIO.exec(tituloDe(x)); const m = f ? medioEn(f[2]) : notaMedio(x); if (m) return m; } return null; }
  for (const x of puntas) { const m = medioEn(tituloDe(x)) || notaMedio(x); if (m) return m; }
  const delTraslado = delDia.filter(x => { const t = `${tituloDe(x)} · ${sinTilde(`${x?.de || ''} · ${x?.a || ''}`)}`; return /leonardo express/.test(t) || PALABRA_AEROPUERTO.test(t); });
  if (delTraslado.some(x => /\btaxis?\b/.test(tituloDe(x)))) return null;
  for (const x of delTraslado) { const m = medioEn(tituloDe(x)); if (m) return m; }
  return null;
}
// La app fija su tramo (la misma regla con la tarifa de la ciudad y, a pie, la ruta calculada si ya llegó) para que el aviso diga lo mismo que el Día.
let TRAMO_APP = null;
export const fijarTramo = f => { TRAMO_APP = typeof f === 'function' ? f : null; };

// Llegada en avión (por el texto del plan) y el margen de migración y equipaje que la app recomienda dejar tras aterrizar (75 a 90 min).
export const esAterrizaje = p => { const t = `${p.txt || ''} ${p.txt_en || ''}`; return /aterriz|\blands?\b|\blanding\b/i.test(t) && !/despeg|\btakes? ?off\b|\bdepart/i.test(t); };
export const MARGEN_ATERRIZAJE = { min: 75, max: 90 };
/** Hueco (en minutos) justo después de aterrizar: cuánto es margen de migración y equipaje y cuánto queda libre. `justo` si ni el mínimo cabe. */
export function partirHuecoAterrizaje(hueco) {
  const h = Math.max(0, Math.round(Number(hueco) || 0)), margen = Math.min(h, MARGEN_ATERRIZAJE.max);
  return { margen, libre: h - margen, justo: h < MARGEN_ATERRIZAJE.min };
}

// ---- v51 · Disponibilidad por persona (A1, A3, A4, B1): una sola regla de cuándo está libre cada quien un día ----
// Compromisos: lo del plan con hora (suyo o de los dos), las comidas ya elegidas y los traslados registrados.
// Llegada: el primer aterrizaje del viaje de esa persona la deja libre a partir de aterrizar + 75 min (migración y equipaje).
// Salida: el último día del viaje (o el día de su vuelo si después no tiene nada en el plan) ya no está desde lo primero de la salida
// (ir al aeropuerto, el vuelo o el traslado de ese día). Un traslado sin hora de llegada ocupa el resto del día: no se sabe cuándo llega.
const HORA_V = /^\d{1,2}:\d{2}$/;
const horaV = h => HORA_V.test(String(h ?? '').trim()) ? min(String(h).trim()) : null;
const textoV = p => (IDIOMA === 'en' && p?.txt_en) || p?.txt || '';
const ES_SALIDA = /\bvuelos?\b|\bflights?\b|aeropuerto|airport|despeg|\btakes? ?off\b|\bdepart|\bflying home\b|\bregreso a casa\b/i;
export const esSalidaPlan = p => !!p && ES_SALIDA.test(`${p.txt || ''} ${p.txt_en || ''}`) && !esAterrizaje(p);
export const esTrasladoPlan = p => !!p && ES_TRASLADO.test(`${p.txt || ''} ${p.txt_en || ''}`) && !esAterrizaje(p) && !esSalidaPlan(p);
/** Duración escrita en el texto de una actividad: «(unas 4 h)», «2 h 30», «1h15», «3.5 horas», «90 min». Entre 5 min y 14 h; «a las 21 h» no cuenta. */
export function durDeTexto(t) {
  const s = ` ${String(t || '')} `, rh = /(^|[^\d:.,])(?:(las|at|@)\s*)?(\d{1,2})(?:[.,](\d))?\s*(?:hrs?|horas?|hours?|h)(?:\s*(?:y\s*)?(\d{1,2})\s*(?:minutos|minutes|mins?|m)?)?(?![a-záéíóúñ])/gi;
  for (const m of s.matchAll(rh)) {
    if (m[2]) continue;
    const x = Math.round((+m[3] + (m[4] ? +m[4] / 10 : 0)) * 60) + (m[5] ? +m[5] : 0);
    if (x >= 5 && x <= 14 * 60) return x;
  }
  const m = /(^|[^\d:.,])(\d{1,3})\s*(?:minutos|minutes|mins?)\b/i.exec(s);
  return m && +m[2] >= 5 && +m[2] <= 14 * 60 ? +m[2] : null;
}
/** Duración de una actividad del plan: la anotada; la de su recomendación; la de un traslado registrado que sale a esa hora con llegada;
 *  la escrita en su texto («unas 4 h»); o 60 min estimados. `desconocida`: es un traslado y no se sabe cuándo llega (no se declara libre lo que sigue). */
export function duracionPlan(p, { traslados = [], recoDur = null } = {}) {
  if (Number(p?.dur_min) > 0) return { min: +p.dur_min, fuente: 'anotada', aprox: false, desconocida: false };
  if (Number(recoDur) > 0) return { min: +recoDur, fuente: 'reco', aprox: false, desconocida: false };
  const tras = esTrasladoPlan(p), a = horaV(p?.h);
  if (tras && a !== null) {
    const t = vivos(traslados).find(x => x.d === p.d && horaV(x.sale) === a && horaV(x.llega) !== null);
    if (t) { const l = horaV(t.llega); return { min: l > a ? l - a : l < a ? l + 1440 - a : 1440 - a, fuente: 'traslado', aprox: false, desconocida: false }; }
  }
  const dt = durDeTexto(`${p?.txt || ''} ${p?.txt_en || ''}`);
  if (dt) return { min: dt, fuente: 'texto', aprox: true, desconocida: false };
  return { min: 60, fuente: 'estimada', aprox: true, desconocida: tras };
}
/** Disponibilidad de `quien` ('osv', 'lau' o 'ambos') el día d. Pura. comidas: [{h, dur_min?, txt, id?, d?}] (las elegidas, de los dos);
 *  recoDur(p): minutos de la recomendación del mismo nombre o null. → { ocupados: [{a, fin, h, txt, tipo, quien, clave}], desde, porDesde, hasta, porHasta, cambios }
 *  desde/hasta: minutos (null = sin límite ese día). tipo: 'plan' | 'traslado' | 'traslado_sin_llegada' | 'aterrizaje' | 'comida'. */
export function disponibilidadDia({ d, quien = 'ambos', plan = [], traslados = [], comidas = [], ultimoDia = null, recoDur = null } = {}) {
  if (quien !== 'osv' && quien !== 'lau') {
    const arg = { d, plan, traslados, comidas, ultimoDia, recoDur }, o = disponibilidadDia({ ...arg, quien: 'osv' }), l = disponibilidadDia({ ...arg, quien: 'lau' });
    const vistos = new Set(), ocupados = [];
    for (const x of [...o.ocupados, ...l.ocupados]) if (!vistos.has(x.clave)) { vistos.add(x.clave); ocupados.push(x); }
    const desde = o.desde === null ? l.desde : l.desde === null ? o.desde : Math.max(o.desde, l.desde);
    const hasta = o.hasta === null ? l.hasta : l.hasta === null ? o.hasta : Math.min(o.hasta, l.hasta);
    return { d, quien: 'ambos', ocupados: ocupados.sort((x, y) => x.a - y.a), desde, porDesde: desde === null ? null : o.desde === desde ? o.porDesde : l.porDesde, hasta, porHasta: hasta === null ? null : o.hasta === hasta ? o.porHasta : l.porHasta, cambios: o.cambios };
  }
  const suyo = q => q === quien || q === 'ambos' || q == null;
  const P = vivos(plan).filter(p => !p.cancelada && (p.quien === quien || p.quien === 'ambos'));
  const dia = P.filter(p => p.d === d && horaV(p.h) !== null).sort((x, y) => horaV(x.h) - horaV(y.h));
  const T = vivos(traslados).filter(t => t.d === d && suyo(t.quien) && horaV(t.sale) !== null);
  const ocupados = []; let desde = null, porDesde = null, hasta = null, porHasta = null;
  // Llegada: el primer aterrizaje del viaje de esta persona (antes de ese día todavía no está).
  const aterr = P.filter(p => esAterrizaje(p) && horaV(p.h) !== null).sort((x, y) => x.d - y.d || horaV(x.h) - horaV(y.h))[0];
  if (aterr && aterr.d === d) { const a = horaV(aterr.h); desde = a + MARGEN_ATERRIZAJE.min; porDesde = { tipo: 'aterrizaje', h: hh(a), txt: textoV(aterr), quien, de: aterr.quien }; }
  else if (aterr && d < aterr.d) { desde = 1440; porDesde = { tipo: 'antes_de_llegar', h: null, txt: textoV(aterr), quien, de: aterr.quien, d: aterr.d }; }
  // Salida: el último día, o el día de su vuelo si después ya no tiene nada en el plan.
  const despues = P.some(p => p.d > d), ultimo = d === ultimoDia;
  const sal = [...dia.filter(p => esSalidaPlan(p) && (ultimo || !despues)).map(p => ({ a: horaV(p.h), h: hh(horaV(p.h)), tipo: /aeropuerto|airport/i.test(`${p.txt || ''} ${p.txt_en || ''}`) ? 'aeropuerto' : 'vuelo', txt: textoV(p), de: p.quien })),
    ...(ultimo ? T.map(t => ({ a: horaV(t.sale), h: hh(horaV(t.sale)), tipo: 'traslado', txt: `${ciu(t.de)} → ${ciu(t.a)}`, de: t.quien || 'ambos' })) : [])].sort((x, y) => x.a - y.a);
  if (sal.length) { hasta = sal[0].a; porHasta = { ...sal[0], quien, vuelo: sal.find(x => x.tipo === 'vuelo' && x.a > sal[0].a)?.h || null }; }
  for (const p of dia) {
    const a = horaV(p.h);
    if (esAterrizaje(p)) { ocupados.push({ a, fin: a + MARGEN_ATERRIZAJE.min, h: hh(a), txt: textoV(p), tipo: 'aterrizaje', quien: p.quien, clave: 'plan:' + p.id }); continue; }
    const du = duracionPlan(p, { traslados, recoDur: typeof recoDur === 'function' ? recoDur(p) : null });
    ocupados.push({ a, fin: du.desconocida ? 1440 : a + du.min, h: hh(a), txt: textoV(p), tipo: du.desconocida ? 'traslado_sin_llegada' : esTrasladoPlan(p) ? 'traslado' : 'plan', aprox: du.aprox, quien: p.quien, clave: 'plan:' + p.id });
  }
  const cambios = [];
  for (const t of T) {
    const s = horaV(t.sale), l = horaV(t.llega);
    ocupados.push({ a: s, fin: l === null ? 1440 : l > s ? l : 1440, h: hh(s), txt: `${ciu(t.de)} → ${ciu(t.a)}`, tipo: l === null ? 'traslado_sin_llegada' : 'traslado', quien: t.quien || 'ambos', clave: 'tras:' + t.id });
    cambios.push({ de: t.de, a: t.a, sale: s, llega: l === null ? null : l > s ? l : 1440 });
  }
  for (const c of comidas || []) { const a = horaV(c?.h); if (a === null || (c.d != null && c.d !== d)) continue; ocupados.push({ a, fin: a + (Number(c.dur_min) > 0 ? +c.dur_min : 90), h: hh(a), txt: c.txt || '', tipo: 'comida', quien: 'ambos', clave: 'comida:' + (c.id ?? c.h) }); }
  return { d, quien, ocupados: ocupados.sort((x, y) => x.a - y.a), desde, porDesde, hasta, porHasta, cambios };
}
/** Una recomendación de otra ciudad del día de cambio: en la ciudad que dejan solo cabe antes de salir; en la de llegada, después de llegar (sin hora de llegada, nada). */
export function ajustarPorCiudad(disp, ciudad) {
  if (!disp || !ciudad || !disp.cambios?.length) return disp;
  const k = c => PLANO(CIU_EN[c] || c).slice(0, 4), x = { ...disp };
  for (const c of disp.cambios) {
    if (k(c.a) === k(ciudad)) { const l = c.llega ?? 1440; if (x.desde === null || l > x.desde) { x.desde = l; x.porDesde = { tipo: c.llega === null ? 'llegada_desconocida' : 'llegada_ciudad', h: c.llega === null ? hh(c.sale) : hh(c.llega), txt: `${ciu(c.de)} → ${ciu(c.a)}` }; } }
    else if (k(c.de) === k(ciudad)) { if (x.hasta === null || c.sale < x.hasta) { x.hasta = c.sale; x.porHasta = { tipo: 'traslado', h: hh(c.sale), txt: `${ciu(c.de)} → ${ciu(c.a)}`, de: 'ambos' }; } }
  }
  return x;
}
/** Franjas abiertas ([[ini, fin] en minutos]) de un lugar el día d: horario estructurado ({lun: [['10:00','18:00']]}), o el texto de una
 *  recomendación con horas («10-18», «Diario 9:00-13:30», «10:30-13, 15-19»). null si no se sabe; [] si cierra ese día. */
export function franjasDe({ lugar = null, texto = '', d = null } = {}) {
  const H = lugar?.horario;
  if (d != null && H && typeof H === 'object' && !Array.isArray(H) && dow(d) in H) {
    const r = H[dow(d)]; if (r === null) return [];
    if (Array.isArray(r) && r.every(x => Array.isArray(x) && HORA_V.test(String(x[0])) && HORA_V.test(String(x[1])))) return r.map(([a, b]) => { const x = min(a), y = min(b); return [x, y <= x ? y + 1440 : y]; });
  }
  const t = String(texto || ''), out = [];
  for (const m of t.matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|—|\ba\b|\bto\b)\s*(\d{1,2})(?:[:.](\d{2}))?(?!\s*(?:eur|€|%|\d))/gi)) {
    const a = +m[1] * 60 + +(m[2] || 0), b = +m[3] * 60 + +(m[4] || 0);
    if (+m[1] < 24 && +m[3] <= 24 && a < b) out.push([a, b]);
    else if (m[2] && m[4] && +m[1] < 24 && b <= 360 && a >= 720) out.push([a, b + 1440]); // v54: «19:00-02:00» cierra pasada la medianoche
  }
  if (out.length) return out;
  const u = /\b(?:abre|desde|opens?|from)\s*(?:a las\s*|at\s*)?~?\s*(\d{1,2})[:.](\d{2})/i.exec(t);
  return u ? [[+u[1] * 60 + +u[2], 1440]] : null;
}
/** Primer hueco de `dur` minutos dentro de la disponibilidad (y de las franjas del lugar si se conocen), entre `desde` y `hasta`.
 *  → { cabe: true, ini, fin } | { cabe: false, motivo: 'salida' | 'llegada' | 'horario' | 'traslado_sin_llegada' | 'ocupado' | 'dia', … } */
export function huecoDisponible({ disp = null, dur = 60, franjas = null, desde = 600, hasta = 1320, paso = 5 } = {}) {
  // v53 (ASI-01): `paso` = redondeo de las horas candidatas (5 min); con paso 1 y desde/hasta = la hora pedida y su fin, dice si cabe a ESA hora.
  const D = disp || { ocupados: [], desde: null, hasta: null }, bus = D.ocupados || [];
  const lo = Math.max(desde, D.desde ?? 0), hi = Math.min(hasta, D.hasta ?? 1440);
  const fr = Array.isArray(franjas) ? franjas.filter(f => Array.isArray(f) && Number.isFinite(f[0]) && Number.isFinite(f[1]) && f[1] > f[0]) : null;
  const cands = [...new Set([lo, ...bus.map(o => o.fin), ...(fr || []).map(f => f[0])].map(t => Math.ceil(t / paso) * paso).filter(t => t >= lo))].sort((a, b) => a - b);
  for (const t of cands) {
    if (t + dur > hi) break;
    if (fr && !fr.some(([a, b]) => t >= a && t + dur <= b)) continue;
    if (bus.some(o => t < o.fin && t + dur > o.a)) continue;
    // v53 (COMER-02): el hueco real de la persona (de lo anterior a lo siguiente, dentro de la ventana del día), aparte de la hora propuesta ini–fin.
    const libreDesde = Math.max(lo, ...bus.filter(o => o.fin <= t).map(o => o.fin)), libreHasta = Math.min(hi, ...bus.filter(o => o.a >= t + dur).map(o => o.a));
    return { cabe: true, ini: t, fin: t + dur, libreDesde, libreHasta };
  }
  const res = { cabe: false, dur, lo, hi, desde: D.desde, porDesde: D.porDesde, hasta: D.hasta, porHasta: D.porHasta, abre: fr && fr.length ? Math.min(...fr.map(f => f[0])) : null, franjas: fr };
  const limSal = D.hasta !== null && D.hasta < hasta, limLleg = D.desde !== null && D.desde > desde;
  if (fr && !fr.length) res.motivo = 'cerrado';
  else if (hi - lo < dur) res.motivo = limSal ? 'salida' : limLleg ? 'llegada' : 'dia';
  else if (fr && !fr.some(([a, b]) => Math.min(b, hi) - Math.max(a, lo) >= dur)) res.motivo = limSal && fr.some(([a, b]) => Math.min(b, hasta) - Math.max(a, lo) >= dur) ? 'salida' : limLleg && fr.some(([a, b]) => Math.min(b, hi) - Math.max(a, desde) >= dur) ? 'llegada' : 'horario';
  else { const sl = bus.find(o => o.tipo === 'traslado_sin_llegada' && o.a < hi); res.motivo = sl ? 'traslado_sin_llegada' : 'ocupado'; if (sl) res.traslado = sl; }
  // Libre antes de la salida (o después de la llegada) dentro del horario: para decir cuánto queda.
  const ventana = fr ? fr.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b > a) : (hi > lo ? [[lo, hi]] : []);
  res.libre = ventana.reduce((m, [a, b]) => Math.max(m, b - a), 0);
  res.choques = bus.filter(o => o.a < hi && o.fin > lo);
  return res;
}
/** v54: huecoDisponible contando el camino desde lo anterior y hacia lo siguiente. `viaje(o)` → { min, ruta } con lo MENOS que puede tardar entre el lugar y la
 *  actividad ocupada `o` (null si no se sabe: un camino desconocido no vale cero, se apartan VIAJE_SIN_DATO min y se dice). Se resta de los dos lados con ese mínimo: si ni así cabe, no cabe. → lo mismo que huecoDisponible, y además
 *  `ruta`: true solo si lo de antes y lo de después tienen ruta calculada (lo demás es «podría caber»); motivo 'viaje' con `con` = la actividad a la que no se llega. */
export const VIAJE_SIN_DATO = 15;
export function huecoConViaje({ disp = null, viaje = null, ...op } = {}) {
  const sin = huecoDisponible({ disp, ...op }); if (typeof viaje !== 'function' || !disp?.ocupados?.length) return { ...sin, ruta: false };
  const bus = disp.ocupados.map(o => { const v = viaje(o), m = !v ? VIAJE_SIN_DATO : Number(v.min) > 0 ? +v.min : 0; return { ...o, a0: o.a, fin0: o.fin, a: o.a - m, fin: o.fin + m, viaje: m, sinDato: !v, ruta: !!v?.ruta }; });
  const res = huecoDisponible({ disp: { ...disp, ocupados: bus }, ...op });
  const antes = t => bus.filter(o => o.fin <= t).sort((x, y) => y.fin - x.fin)[0], luego = t => bus.filter(o => o.a >= t).sort((x, y) => x.a - y.a)[0];
  if (res.cabe) { const v = [antes(res.ini), luego(res.fin)].filter(Boolean); return { ...res, descontado: v.some(o => o.viaje > 0), ruta: v.length > 0 && v.every(o => o.ruta) }; }
  if (!sin.cabe) return { ...sin, ruta: false };
  const con = bus.filter(o => o.viaje && o.a < sin.fin && o.fin > sin.ini).sort((x, y) => (x.a0 >= sin.fin ? 0 : 1) - (y.a0 >= sin.fin ? 0 : 1) || x.a0 - y.a0)[0];
  return con ? { ...res, motivo: 'viaje', con: { ...con, sigue: con.a0 >= sin.fin }, ruta: false } : { ...res, ruta: false };
}
// v51 (N4): duraciones en horas y minutos («1 h 20 min»), nunca en decimales («1.3 h»).
export const durHM = m => { m = Math.round(Number(m) || 0); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
const durTxt = durHM;
/** Por qué no cabe (para el aviso de «Agregar al día»): una o dos frases, en el idioma de la interfaz, terminadas en punto. */
// v53 (ASI-01): con `h` (la hora pedida, «HH:MM») el texto habla de ESA hora: «no cabe el 3 de mayo a las 08:30», y dice desde cuándo sí, no que «después no queda hueco».
export function textoNoCabe(res, { nombre: n = '', d = null, quien = 'ambos', yo = null, h = null } = {}) {
  if (!res || res.cabe) return '';
  const dia = d != null ? diaMes(d) : '', aLas = h ? tr(` at ${h}`, ` a las ${h}`) : '', cab = tr(`${n} doesn't fit on ${dia}${aLas}`, `${n} no cabe el ${dia}${aLas}`), dur = durTxt(res.dur), H = res.porHasta, L = res.porDesde;
  const abre = res.abre !== null && res.abre > res.lo && res.abre < (res.hi ?? 1440) ? tr(`it opens at ${hh(res.abre)}, so `, `el lugar abre a las ${hh(res.abre)}, así que `) : '';
  const libre = res.libre > 0 ? tr(`${abre}there are only ${res.libre} min free before leaving, and the visit takes about ${dur}`, `${abre}antes de salir solo quedan ${res.libre} min libres, y la visita dura unas ${dur}`) : tr(`${abre}there is no free time before leaving`, `${abre}antes de salir no queda tiempo libre`);
  if (res.motivo === 'salida' && H) {
    // Quién sale: una persona (tú o por su nombre) o los dos.
    const q = quien === 'ambos' && H.de && H.de !== 'ambos' ? H.de : quien !== 'ambos' ? quien : null, tu = !!q && q === yo, suj = q && !tu ? nombre(q) : null;
    const vuelo = H.vuelo ? tr(` (flight at ${H.vuelo})`, ` (vuelo a las ${H.vuelo})`) : '';
    const que = H.tipo === 'aeropuerto' ? tr(`${suj ? suj + ' leaves' : 'you leave'} for the airport at ${H.h}${vuelo}`, `${suj ? suj + ' sale' : tu ? 'sales' : 'salen'} al aeropuerto a las ${H.h}${vuelo}`)
      : H.tipo === 'vuelo' ? tr(`${suj ? suj + "'s" : 'your'} flight leaves at ${H.h}`, `${suj ? 'el vuelo de ' + suj : tu ? 'tu vuelo' : 'su vuelo'} sale a las ${H.h}`)
        : tr(`${suj ? suj + ' leaves' : 'you leave'} on the ${H.txt} transfer at ${H.h}`, `${suj ? suj + ' sale' : tu ? 'sales' : 'salen'} en el traslado ${H.txt} a las ${H.h}`);
    return `${cab}: ${tr('that day', 'ese día')} ${que}; ${libre}.`;
  }
  if (res.motivo === 'llegada' && L) {
    if (L.tipo === 'antes_de_llegar') return `${cab}: ${tr(...PAQUETE.txt.antes_de_llegar)}.`;
    if (L.tipo === 'llegada_ciudad' || L.tipo === 'llegada_desconocida') return `${cab}: ${L.tipo === 'llegada_ciudad' ? tr(`the ${L.txt} transfer arrives at ${L.h}`, `el traslado ${L.txt} llega a las ${L.h}`) : tr(`the ${L.txt} transfer leaves at ${L.h} and has no arrival time yet`, `el traslado ${L.txt} sale a las ${L.h} y todavía no tiene hora de llegada`)}; ${h ? tr(`it can start from ${hh(res.desde)}`, `se puede desde las ${hh(res.desde)}`) : tr(`after that there is no free gap of ${dur}`, `después no queda un hueco libre de ${dur}`)}.`;
    const q = L.de && L.de !== 'ambos' ? nombre(L.de) : null;
    return `${cab}: ${q ? tr(`${q} lands at ${L.h}`, `${q} aterriza a las ${L.h}`) : tr(`you land at ${L.h}`, `aterrizan a las ${L.h}`)} ${h ? tr(`and needs ${MARGEN_ATERRIZAJE.min} to ${MARGEN_ATERRIZAJE.max} min for passport control and baggage; it can start from ${hh(res.desde)}`, `y hacen falta de ${MARGEN_ATERRIZAJE.min} a ${MARGEN_ATERRIZAJE.max} min para migración y equipaje; se puede desde las ${hh(res.desde)}`) : tr(`and needs ${MARGEN_ATERRIZAJE.min} to ${MARGEN_ATERRIZAJE.max} min for passport control and baggage; after that there is no free gap of ${dur}`, `y hacen falta de ${MARGEN_ATERRIZAJE.min} a ${MARGEN_ATERRIZAJE.max} min para migración y equipaje; después no queda un hueco libre de ${dur}`)}${!h && res.franjas && res.franjas.length ? tr(` while it is open (${res.franjas.map(([a, b]) => `${hh(a)} to ${hh(b)}`).join(' and ')})`, ` dentro de su horario (${res.franjas.map(([a, b]) => `${hh(a)} a ${hh(b)}`).join(' y de ')})`) : ''}.`;
  }
  if (res.motivo === 'viaje' && res.con) {
    const o = res.con, al = o.ruta ? tr('about', 'unos') : tr('at least', 'al menos');
    if (o.sinDato) return `${cab}: ${o.sigue ? tr(`it leaves no time to get to ${o.txt} at ${o.h}, and that trip is not calculated`, `no deja tiempo para ir a ${o.txt} a las ${o.h}, y ese camino no está calculado`) : tr(`it leaves no time to get here from ${o.txt} (${o.h}), and that trip is not calculated`, `no deja tiempo para llegar desde ${o.txt} (${o.h}), y ese camino no está calculado`)}.`;
    return `${cab}: ${o.sigue ? tr(`with ${al} ${o.viaje} min of travel you would not make ${o.txt} at ${o.h}`, `con ${al} ${o.viaje} min de camino no se llega a ${o.txt} a las ${o.h}`) : tr(`${o.txt} (${o.h}) ends too late: getting here takes ${al} ${o.viaje} min`, `${o.txt} (${o.h}) termina muy tarde: llegar aquí toma ${al} ${o.viaje} min`)}.`;
  }
  if (res.motivo === 'cerrado') return `${cab}: ${tr('it is closed that day', 'ese día cierra')}.`;
  if (res.motivo === 'horario') return `${cab}: ${h ? tr(`it is open ${res.franjas.map(([a, b]) => `${hh(a)} to ${hh(b)}`).join(' and ')}, and a visit of ${dur} does not fit at that time`, `abre de ${res.franjas.map(([a, b]) => `${hh(a)} a ${hh(b)}`).join(' y de ')}, y a esa hora no cabe una visita de ${dur}`) : tr(`it is open ${res.franjas.map(([a, b]) => `${hh(a)} to ${hh(b)}`).join(' and ')}, and in those hours there is no free gap of ${dur}`, `abre de ${res.franjas.map(([a, b]) => `${hh(a)} a ${hh(b)}`).join(' y de ')}, y en ese horario no queda un hueco libre de ${dur}`)}.`;
  if (res.motivo === 'traslado_sin_llegada' && res.traslado) return `${cab}: ${tr(`${res.traslado.txt} leaves at ${res.traslado.h} and has no arrival time, so the rest of the day can't be counted as free. Add the arrival time to look for a gap`, `${res.traslado.txt} sale a las ${res.traslado.h} y no tiene hora de llegada, así que el resto del día no se puede contar como libre. Anota la llegada para buscar un hueco`)}.`;
  const ch = (res.choques || []).slice(0, 3).map(o => `${o.txt} (${o.h})`).join(', ');
  return `${cab}: ${tr(`there is no free gap of ${dur} between ${hh(res.lo)} and ${hh(res.hi)}`, `no queda un hueco libre de ${dur} entre las ${hh(res.lo)} y las ${hh(res.hi)}`)}${ch ? tr(`; the day has ${ch}`, `; el día tiene ${ch}`) : ''}.`;
}
/** v51 (B1): una comida (momento) que esta persona ya no alcanza ese día por su llegada o su salida: no cabe `dur` min dentro de la ventana
 *  del momento (VENTANA_COMIDA) entre su `desde` y su `hasta`. → null (sí alcanza) | { motivo: 'salida' | 'llegada', por, ventana } */
export function comidaFuera({ disp = null, momento, dur = 90 } = {}) {
  const ven = VENTANA_COMIDA[momento]; if (!disp || !ven) return null;
  const lo = Math.max(ven[0], disp.desde ?? 0), hi = Math.min(ven[1], disp.hasta ?? 1440);
  if (hi - lo >= dur) return null;
  const sal = disp.hasta !== null && disp.hasta < ven[1];
  return { motivo: sal ? 'salida' : 'llegada', por: sal ? disp.porHasta : disp.porDesde, ventana: ven };
}
/** Texto de comidaFuera para quien mira (`yo`) sobre la persona `quien`. Termina en punto. */
export function textoComidaFuera(f, { quien, yo, momento } = {}) {
  if (!f) return '';
  const tu = quien === yo, n = nombre(quien), N = Nombre(quien), P = f.por || {}, /* v52: al inicio de frase, con mayúscula (también el respaldo «tu acompañante») */ m = MOMENTO_EN[momento] || momento, art = ({ desayuno: 'el desayuno', comida: 'la comida', aperitivo: 'el aperitivo', cena: 'la cena' })[momento] || momento;
  const vuelo = P.vuelo ? tr(` (flight at ${P.vuelo})`, ` (vuelo a las ${P.vuelo})`) : '';
  if (f.motivo === 'salida') {
    const que = P.tipo === 'aeropuerto' ? tr(`${tu ? 'you leave' : n + ' leaves'} for the airport at ${P.h}${vuelo}`, `${tu ? 'sales' : n + ' sale'} al aeropuerto a las ${P.h}${vuelo}`)
      : P.tipo === 'vuelo' ? tr(`${tu ? 'your' : n + "'s"} flight leaves at ${P.h}`, `${tu ? 'tu vuelo' : 'el vuelo de ' + n} sale a las ${P.h}`)
        : tr(`${tu ? 'you leave' : n + ' leaves'} on the ${P.txt || ''} transfer at ${P.h}`, `${tu ? 'sales' : n + ' sale'} en el traslado ${P.txt || ''} a las ${P.h}`);
    return tu ? tr(`No ${m} here that day: ${que}, before ${m} time. No places are suggested for it.`, `Ese día ${art} queda después de tu salida: ${que}. No se proponen lugares para esa comida.`)
      : tr(`${N} won't be here for ${m}: ${que}. It would be just you.`, `${N} ya no está para ${art}: ${que}. Sería solo para ti.`);
  }
  if (P.tipo === 'antes_de_llegar') return tu ? tr('You have not arrived yet that day.', 'Ese día todavía no llegas.') : tr(`${N} has not arrived yet that day.`, `Ese día ${n} todavía no llega.`);
  const ll = tr(`${tu ? 'you land' : n + ' lands'} at ${P.h} and need${tu ? '' : 's'} ${MARGEN_ATERRIZAJE.min} to ${MARGEN_ATERRIZAJE.max} min for passport control and baggage`, `${tu ? 'aterrizas' : n + ' aterriza'} a las ${P.h} y hacen falta de ${MARGEN_ATERRIZAJE.min} a ${MARGEN_ATERRIZAJE.max} min de migración y equipaje`);
  return tu ? tr(`No ${m} here that day: ${ll}. No places are suggested for it.`, `Ese día no alcanzas ${art}: ${ll}. No se proponen lugares para esa comida.`) : tr(`${N} won't make it to ${m}: ${ll}. It would be just you.`, `${N} no alcanza ${art}: ${ll}. Sería solo para ti.`);
}
/** v51 (A4): encuentros de los dos (o lo siguiente compartido) a los que alguien no alcanza a llegar tras aterrizar con el margen recomendado.
 *  → [{ quien, aterriza, id, h, resta, lo, hi }]: aterriza y h en «HH:MM»; lo-hi = llegada probable (aterrizar + 75 a 90 min). */
export function llegadasTrasAterrizaje({ d, plan = [] } = {}) {
  const dia = vivos(plan).filter(p => p.d === d && !p.cancelada && horaV(p.h) !== null).sort((x, y) => horaV(x.h) - horaV(y.h)), out = [];
  for (const s of dia.filter(esAterrizaje)) {
    if (s.quien !== 'osv' && s.quien !== 'lau') continue;
    const a = horaV(s.h), j = dia.find(p => p !== s && p.quien === 'ambos' && !esAterrizaje(p) && horaV(p.h) >= a);
    if (!j || horaV(j.h) - a >= MARGEN_ATERRIZAJE.min) continue;
    out.push({ quien: s.quien, aterriza: hh(a), id: j.id, h: hh(horaV(j.h)), resta: horaV(j.h) - a, lo: hh(a + MARGEN_ATERRIZAJE.min), hi: hh(a + MARGEN_ATERRIZAJE.max) });
  }
  return out;
}
export const textoLlegadaTrasAterrizaje = (x, yo = null) => x.quien === yo
  ? tr(`You land at ${x.aterriza}: with ${MARGEN_ATERRIZAJE.min} to ${MARGEN_ATERRIZAJE.max} min for passport control and baggage you would get here around ${x.lo}–${x.hi}, not at ${x.h} (only ${x.resta} min).`,
    `Aterrizas a las ${x.aterriza}: con ${MARGEN_ATERRIZAJE.min} a ${MARGEN_ATERRIZAJE.max} min de migración y equipaje llegarías hacia las ${x.lo}–${x.hi}, no a las ${x.h} (quedan ${x.resta} min).`)
  : tr(`${Nombre(x.quien)} lands at ${x.aterriza}: with ${MARGEN_ATERRIZAJE.min} to ${MARGEN_ATERRIZAJE.max} min for passport control and baggage, ${nombre(x.quien)} would get here around ${x.lo}–${x.hi}, not at ${x.h} (only ${x.resta} min).`,
    `${Nombre(x.quien)} aterriza a las ${x.aterriza}: con ${MARGEN_ATERRIZAJE.min} a ${MARGEN_ATERRIZAJE.max} min de migración y equipaje llegaría hacia las ${x.lo}–${x.hi}, no a las ${x.h} (quedan ${x.resta} min).`);
export function revisar(E, hoy = new Date()) {
  const out = [];
  const add = (regla, sev, d, txt, evidencia, accion) => { const h = { regla, sev, d, txt, evidencia, accion }; out.push(h); return h; };
  const plan = reales(E.plan), hoteles = reales(E.hoteles), tras = reales(E.traslados), pagos = reales(E.pagos);
  const lug = Object.fromEntries(vivos(E.lugares).map(l => [l.id, l]));
  const ciudadDe = d => (E.ciudades || {})[d];

  // 1. Noche sin hotel (noches del 3 al 17). La cuenta sale de coberturaViaje: la misma de la portada de Viaje y de Hoteles.
  const cob = coberturaViaje({ ...E, hoteles, traslados: tras });
  for (const n of cob.noches) {
    const d = n.d;
    if (!n.cubierta)
      add('noche_sin_hotel', 'rojo', d, tr(`Night of ${diaMes(d)} has no hotel${ciudadDe(d) ? ' in ' + ciu(ciudadDe(d)) : ''}`, `La noche del ${diaMes(d)} no tiene hotel${ciudadDe(d) ? ' en ' + ciu(ciudadDe(d)) : ''}`), null, 'agregar_hotel').ciudad = ciudadDe(d) || undefined;
  }
  // 1a. v53 (PEND-06): una estancia registrada sin número de confirmación (esté pagada o no) NO es «falta hotel» (rojo) pero tampoco está resuelta: pendiente ámbar propio.
  for (const h of hoteles) if (estadoHotel(h, E.pagos) === 'tentativa')
    add('hotel_sin_confirmar', 'ambar', h.desde, tr(`Confirm the booking at ${h.nombre}: the confirmation number is missing`, `Confirma la reserva de ${h.nombre}: falta el número de confirmación`), { tabla: 'hoteles', id: h.id }, 'ver_hotel');
  // 1b. Cancelación gratuita que vence pronto (solo si el hotel trae la fecha: columna cancela_hasta)
  for (const h of hoteles) if (/^\d{4}-\d{2}-\d{2}/.test(String(h.cancela_hasta || ''))) {
    const dd = Math.round((fechaMs(h.cancela_hasta) - diaCivilMs(hoy)) / 864e5);
    if (dd >= 0 && dd <= 7) add('cancelacion_hotel', dd <= 2 ? 'rojo' : 'ambar', h.desde, tr(`${h.nombre}: free cancellation ends ${dd === 0 ? 'today' : 'in ' + dd + ' ' + plural(dd, 'day', 'days')} (${fTxt(String(h.cancela_hasta).slice(0, 10))})`, `${h.nombre}: la cancelación gratis termina ${dd === 0 ? 'hoy' : 'en ' + dd + ' ' + plural(dd, 'día', 'días')} (${fTxt(String(h.cancela_hasta).slice(0, 10))})`), { tabla: 'hoteles', id: h.id }, 'ver_hotel');
  }
  // 2. Traslado entre ciudades sin boleto
  for (const { d, t, estado } of cob.tramos) {
    if (!t) add('traslado_falta', 'rojo', d, tr(`No transfer planned from ${ciu(ciudadDe(d - 1))} to ${ciu(ciudadDe(d))}`, `Falta el traslado de ${ciu(ciudadDe(d - 1))} a ${ciu(ciudadDe(d))}`), null, 'agregar_traslado'), Object.assign(out[out.length - 1], { ruta: `${ciu(ciudadDe(d - 1))} → ${ciu(ciudadDe(d))}`, de: ciudadDe(d - 1), a: ciudadDe(d) });
    else if (estado === 'sin_boleto') add('traslado_sin_boleto', fechaLimite(t.compra_antes, hoy), d, tr(`${ciu(t.de)} → ${ciu(t.a)}: no ticket yet${t.compra_antes ? ' · buy before ' + fTxt(t.compra_antes) : ''}`, `${ciu(t.de)} → ${ciu(t.a)}: aún sin boleto${t.compra_antes ? ' · cómpralo antes del ' + fTxt(t.compra_antes) : ''}`), { tabla: 'traslados', id: t.id }, 'marcar_boleto'), Object.assign(out[out.length - 1], { ruta: `${ciu(t.de)} → ${ciu(t.a)}`, de: t.de, a: t.a, limite: t.compra_antes || null });
  }
  // 2b. Fecha límite de compra inválida: un boleto no se compra después del día del traslado (ni del viaje). Se dice, no se corrige.
  for (const t of tras) if (t.compra_antes && t.d != null && DIAS.includes(t.d) && !sinBoletoNecesario(t) && !tieneBoleto(t) && String(t.compra_antes).slice(0, 10) > fechaIsoDia(t.d))
    add('traslado_limite_invalido', 'ambar', t.d, tr(`${ciu(t.de)} → ${ciu(t.a)}: the buy-before date (${fTxt(String(t.compra_antes).slice(0, 10))}) is after the transfer (${diaMes(t.d)}). Fix the date.`, `${ciu(t.de)} → ${ciu(t.a)}: la fecha límite de compra (${fTxt(String(t.compra_antes).slice(0, 10))}) es posterior al traslado (${diaMes(t.d)}). Corrige la fecha.`), { tabla: 'traslados', id: t.id }, 'marcar_boleto');
  // 3. Entrada obligatoria sin reserva
  // v49: una reserva hecha para otro día (reservado_d distinto de d) no cuenta como hecha: sigue pendiente aunque tenga código.
  const detectadas = entradasDetectadas(plan);
  for (const p of plan) if ((exigeEntrada(p, detectadas) && (!p.reservado || p.cancelada)) || reservaDeOtroDia(p)) {
    // C6: el nombre de la actividad en el idioma de la persona, si lo trae
    const otro = reservaDeOtroDia(p), nom = IDIOMA === 'en' && p.txt_en ? p.txt_en : p.txt;
    add('entrada_sin_reserva', fechaLimite(p.compra_antes, hoy), p.d, otro ? tr(`${nom}: the booking is for ${diaMes(p.reservado_d)}: change it`, `${nom}: la reserva es del ${diaMes(p.reservado_d)}: cámbiala`) : tr(`${nom}: still need to buy the ticket${p.compra_antes ? ' (before ' + fTxt(p.compra_antes) + ')' : ''}`, `${nom}: falta comprar la entrada${p.compra_antes ? ' (antes del ' + fTxt(p.compra_antes) + ')' : ''}`), { tabla: 'plan', id: p.id }, 'marcar_reservado'); out[out.length - 1].limite = p.compra_antes || null; if (!p.boleto_obligatorio && detectadas.has(p.id)) out[out.length - 1].detectada = true;
  }
  // 4. Comida ancla sin decidir / elegida sin reservar
  const turno = turnoEmpate(E.slots || [], primerTurnoAcordado(E.acuerdos));
  const sinReglas = !puedeVotar(E.acuerdos);
  for (const s of E.slots || []) {
    if (!esAncla(s, E.slots)) continue;
    if (s.estado === 'abierto') {
      // Si el plan ya fija esta comida, no hay voto que pedir: Day y Eat dicen lo mismo.
      const suyas = (E.candidatas || []).filter(c => c.slot_id === s.id);
      if (plan.some(p => p.d === s.d && p.h && fijaLaComida(p, s, suyas, lug))) continue;
      // Con quién mira (E.yo) y la lista de votos enviados, solo cuenta lo que esa persona puede ver (voto sellado).
      const sellado = E.yo && E.votos_enviados !== undefined, env = sellado ? estadoEnvio(E.votos_enviados, s.id, E.yo) : null;
      const vv = sellado ? votosVisibles(E.votos || [], s.id, E.yo, E.votos_enviados) : (E.votos || []);
      const r = resultado(s, E.candidatas || [], vv, turno);
      // Con los acuerdos de voto sin aceptar por los dos, lo que falta es aceptarlos: no se pide votar ni enviar (el servidor lo rechaza).
      const txt = sinReglas ? tr('accept the voting agreements first (they are the rules for this vote)', 'primero aceptar los acuerdos de voto (son las reglas de esta votación)')
        : env === 'sin_enviar' ? tr(`waiting for ${nombre(E.yo)}'s vote to be sent`, `falta enviar el voto de ${nombre(E.yo)}`)
        : env === 'falta_otro' ? tr(`waiting for ${nombre(E.yo === 'osv' ? 'lau' : 'osv')}'s vote`, `esperando el voto de ${nombre(E.yo === 'osv' ? 'lau' : 'osv')}`)
        : (env === 'ambos' && letreroSalida(s, E.candidatas || [], vv, E.yo, turno)) || (r.tipo === 'elegida' ? `${lug[r.lugar_id]?.nombre || r.lugar_id}: ` : '') + letreroResultado(r, quienVoto(s, E.candidatas || [], vv), E.yo);
      // Con coincidencia ya acordada lo que sigue es confirmarla (el servidor la decide con la regla); no es un voto pendiente.
      const confirmar = !sinReglas && r.tipo === 'elegida' && (env === 'ambos' || env === null);
      add('ancla_sin_decidir', diasPara(s.d, hoy) < 45 ? 'rojo' : 'ambar', s.d, tr(`${cap(momentoEn(s.momento))}, ${diaMes(s.d)}: ${txt}`, `${cap(momentoEn(s.momento))} del ${diaMes(s.d)}: ${txt}`), { tabla: 'slots', id: s.id }, sinReglas ? 'aceptar_acuerdos' : confirmar ? 'confirmar' : 'votar').responsable = sinReglas ? null : env === 'sin_enviar' ? E.yo : env === 'falta_otro' ? (E.yo === 'osv' ? 'lau' : 'osv') : null;
    } else if (s.estado === 'elegido') {
      const l = lug[s.elegido], ant = l?.antelacion_dias ?? 14;
      const limite = new Date(fecha(s.d) - ant * 864e5);
      add('ancla_sin_reserva', hoy > limite ? 'rojo' : 'ambar', s.d, tr(`${l?.nombre || s.elegido}: chosen, still needs a booking (book ${ant} days ahead${l?.canal ? ', via ' + l.canal : ''})`, `${l?.nombre || s.elegido}: ya elegido, falta reservar (con ${ant} días de anticipación${l?.canal ? ', por ' + l.canal : ''})`), { tabla: 'slots', id: s.id }, 'reservar');
    }
  }
  // 5. Cerrado ese día
  for (const p of plan) {
    const l = p.lugar_id && lug[p.lugar_id];
    if (l && abre(l, p.d, p.h) === false) add('cerrado', 'rojo', p.d, tr(`${l.nombre} is closed on ${diaTxt(p.d)} at ${p.h}`, `${l.nombre} no abre ${diaTxt(p.d)} a las ${p.h}`), { tabla: 'plan', id: p.id }, 'mover');
    else if (l && /^\d{1,2}:\d{2}$/.test(String(p.h || '').trim()) && Number(p.dur_min) > 0 && abre(l, p.d, p.h.trim(), p.dur_min) === false) { const fin = min(p.h.trim()) + Number(p.dur_min), f = `${String(Math.floor(fin / 60) % 24).padStart(2, '0')}:${String(fin % 60).padStart(2, '0')}`; add('cerrado', 'rojo', p.d, tr(`${l.nombre} is closed for part of ${p.h}-${f} on ${diaTxt(p.d)}`, `${l.nombre} cierra durante ${p.h}-${f} ${diaTxt(p.d)}`), { tabla: 'plan', id: p.id }, 'mover'); }
  }
  for (const s of E.slots || []) {
    const l = s.elegido && lug[s.elegido];
    if (l && abre(l, s.d, s.reserva_hora || s.h || MOMENTO_H[s.momento]) === false) add('cerrado', 'rojo', s.d, tr(`${l.nombre} is closed on ${diaTxt(s.d)}`, `${l.nombre} no abre ${diaTxt(s.d)}`), { tabla: 'slots', id: s.id }, 'cambiar');
  }
  // 5a. Empieza antes de la hora de apertura que ya dice la ficha (solo en su nota y solo si no hay horario por día: sin dato, no se avisa)
  const horaNota = l => { const m = /\b(?:abre|opens?)\s+(?:a las |at |from )?(\d{1,2})[:.](\d{2})\b/i.exec(`${l.nota || ''} ${l.nota_en || ''}`); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null; };
  for (const p of plan) {
    const l = p.lugar_id && lug[p.lugar_id]; if (!l || !/^\d{1,2}:\d{2}$/.test(String(p.h || '').trim()) || abre(l, p.d, p.h) !== null) continue;
    const ap = horaNota(l); if (ap && min(p.h.trim()) < min(ap)) add('antes_apertura', 'ambar', p.d, tr(`${l.nombre} starts at ${p.h} on ${diaTxt(p.d)}, but its note says it opens at ${ap}`, `${l.nombre} empieza a las ${p.h} el ${diaTxt(p.d)}, pero su nota dice que abre a las ${ap}`), { tabla: 'plan', id: p.id }, 'mover');
  }
  // 5b. Horario desconocido (no es lo mismo que «abierto»: se avisa en vez de dejarlo pasar) y candidatas cerradas ese día
  const visto = new Set();
  const sinHorario = (l, d, ev) => {
    const k = l.id + '|' + d; if (visto.has(k)) return; visto.add(k);
    add('horario_desconocido', 'info', d, tr(`${l.nombre}: no opening hours on file for ${diaTxt(d)}, check before you go`, `${l.nombre}: no hay horario guardado para ${diaTxt(d)}, confirma antes de ir`), ev, 'verificar');
  };
  for (const p of plan) { const l = p.lugar_id && lug[p.lugar_id]; if (l && abre(l, p.d, p.h) === null) sinHorario(l, p.d, { tabla: 'plan', id: p.id }); }
  for (const s of E.slots || []) {
    const l = s.elegido && lug[s.elegido]; if (l && abre(l, s.d, s.reserva_hora || s.h || MOMENTO_H[s.momento]) === null) sinHorario(l, s.d, { tabla: 'slots', id: s.id });
    if (esAncla(s, E.slots) && s.estado === 'abierto') for (const c of (E.candidatas || []).filter(c => c.slot_id === s.id)) {
      const lc = lug[c.lugar_id];
      if (lc && abre(lc, s.d, s.h || MOMENTO_H[s.momento]) === false) add('candidata_cerrada', 'ambar', s.d, tr(`${lc.nombre} is closed on ${diaTxt(s.d)}, but it's still an option for ${momentoEn(s.momento)}`, `${lc.nombre} no abre ${diaTxt(s.d)}, pero sigue como opción para ${momentoEn(s.momento)}`), { tabla: 'slots', id: s.id }, 'votar');
    }
  }
  // 6. Doble comida en el mismo momento (plan y slot a la vez)
  for (const s of E.slots || []) {
    if (!s.elegido || s.momento === 'aperitivo') continue;
    const choque = plan.find(p => p.d === s.d && p.h && p.quien === 'ambos' && p.lugar_id && lug[p.lugar_id]?.tipo === 'comida' && p.lugar_id !== s.elegido && Math.abs(min(p.h) - min(s.h || MOMENTO_H[s.momento])) < 120);
    if (choque) add('doble_comida', 'rojo', s.d, tr(`Two ${momentoEn(s.momento)} plans on ${diaMes(s.d)}: ${lug[s.elegido]?.nombre} and ${lug[choque.lugar_id]?.nombre}`, `Dos planes de ${momentoEn(s.momento)} el ${diaMes(s.d)}: ${lug[s.elegido]?.nombre} y ${lug[choque.lugar_id]?.nombre}`), { tabla: 'plan', id: choque.id }, 'quitar');
  }
  // 7. Carril del rol lau vacío muchas horas
  for (const d of DIAS) {
    // Huecos reales: cada entrada ocupa [inicio, inicio + duración] (60 min si no se sabe), no solo su hora de inicio.
    // v51 (A3): con la misma duración que el Día (duracionPlan): un traslado «(unas 4 h)» ocupa 4 h y uno sin hora de llegada, el resto del día.
    const bloques = plan.filter(p => p.d === d && (p.quien === 'lau' || p.quien === 'ambos') && p.h).map(p => { const du = duracionPlan(p, { traslados: tras }); return [min(p.h), du.desconocida ? 24 * 60 : min(p.h) + du.min]; }).sort((a, b) => a[0] - b[0]);
    let cursor = 9 * 60;
    // Ola 2 (B3): el último día el hueco libre termina a la hora del vuelo o traslado de salida, si existe en los datos (no a las 21:00).
    let tope = 21 * 60;
    if (d === DIAS[DIAS.length - 1]) {
      const HH = /^\d{1,2}:\d{2}$/, sale = [];
      for (const t of tras) if (t.d === d && HH.test(String(t.sale || '').trim()) && t.quien !== 'osv') sale.push(min(t.sale.trim()));
      for (const p of plan) if (p.d === d && p.h && HH.test(String(p.h).trim()) && (p.quien === 'lau' || p.quien === 'ambos') && /\bvuelo\b|\bflight\b|\bavi[oó]n\b|despeg|\btakes? ?off\b|\bdepart/i.test(`${p.txt || ''} ${p.txt_en || ''}`) && !/aterriz|\blands?\b|\blanding\b/i.test(`${p.txt || ''} ${p.txt_en || ''}`)) sale.push(min(String(p.h).trim()));
      if (sale.length) tope = Math.max(9 * 60, Math.min(21 * 60, ...sale));
      else continue; // v53 (DIA-13): sin la hora de salida cargada, no se sabe hasta cuándo está: no se ofrece como tiempo libre
    }
    for (const [a, b] of [...bloques, [tope, tope]]) {
      const ini = Math.max(cursor, 9 * 60), fin = Math.min(a, tope);
      if (fin - ini > 5 * 60) { add('lau_vacio', 'info', d, tr(`Free time for ${nombre('lau')}, ${hh(ini)} to ${hh(fin)}`, `Tiempo libre de ${nombre('lau')}, de ${hh(ini)} a ${hh(fin)}`), null, 'proponer').responsable = 'lau'; break; }
      cursor = Math.max(cursor, b);
    }
  }
  // 8. Reencuentro imposible: lo último separado termina después de lo primero juntos
  for (const d of DIAS) {
    const dia = plan.filter(p => p.d === d && p.h).sort((a, b) => min(a.h) - min(b.h));
    for (const j of dia.filter(p => p.quien === 'ambos')) {
      for (const s of dia.filter(p => p.quien !== 'ambos' && p.dur_min && min(p.h) < min(j.h))) {
        const fin = min(s.h) + s.dur_min;
        if (fin > min(j.h)) add('reencuentro', 'ambar', d, tr(`${s.txt} (${nombre(s.quien)}) ends at ${hh(fin)}, but you meet at ${j.h}`, `${s.txt} (${nombre(s.quien)}) termina a las ${hh(fin)}, pero se ven a las ${j.h}`), { tabla: 'plan', id: s.id }, 'ajustar').responsable = ['osv', 'lau'].includes(s.quien) ? s.quien : null;
      }
    }
  }
  // 8b. Horarios por persona (auditorías H-07 y BUG-05): choque, llegar tarde al reencuentro y colchón tras aterrizar.
  // Solo usa horas del plan. Duración = la anotada, o 60 min estimados (igual que la vista del día); un aterrizaje es un instante.
  {
    const HORA = /^\d{1,2}:\d{2}$/, PERSONAS = ['osv', 'lau', 'ambos'], ES_VUELO = /\bvuelos?\b|\bflights?\b|aterriz|\bland(s|ing)?\b|\bavi[oó]n\b|\bplane\b|despeg|\btakes? ?off\b/i;
    const bloques = [];
    for (const p of plan) if (PERSONAS.includes(p.quien) && HORA.test(String(p.h || '').trim())) {
      const a = min(p.h.trim()), anotada = Number(p.dur_min) > 0, aterriza = esAterrizaje(p);
      bloques.push({ p, d: p.d, a, fin: a + (anotada ? Number(p.dur_min) : aterriza ? 0 : 60), aprox: !anotada && !aterriza, aterriza, quien: p.quien, ev: { tabla: 'plan', id: p.id }, txt: (IDIOMA === 'en' && p.txt_en) || p.txt });
    }
    // Un traslado cuenta solo si el dato trae sale y llega; sin quien es de los dos. Un vuelo se reconoce por el medio (nada de adivinar por el destino).
    // Una llegada anterior a la salida es un traslado nocturno (llega al día siguiente): ese día ocupa desde la salida hasta la medianoche.
    for (const t of tras) if (HORA.test(String(t.sale || '').trim()) && HORA.test(String(t.llega || '').trim()) && min(t.llega.trim()) !== min(t.sale.trim())) {
      const q = PERSONAS.includes(t.quien) ? t.quien : 'ambos', medio = `${t.medio || ''} ${t.medio_en || ''}`;
      bloques.push({ p: t, d: t.d, a: min(t.sale.trim()), fin: min(t.llega.trim()) > min(t.sale.trim()) ? min(t.llega.trim()) : 24 * 60, nocturno: min(t.llega.trim()) < min(t.sale.trim()), aprox: false, aterriza: /\bvuelo\b|\bavi[oó]n\b|\bflight\b|\bplane\b/i.test(medio) && !/\btren\b|\btrain\b/i.test(medio), quien: q, ev: { tabla: 'traslados', id: t.id }, txt: `${ciu(t.de)} → ${ciu(t.a)}` });
    }
    const rango = b => `${b.previo ? tr('day before, ', 'día anterior, ') : ''}${hh((b.a + 1440) % 1440)}-${hh(b.fin)}${b.aprox ? '~' : ''}`;
    const vistos = new Set();
    // El primer aterrizaje del viaje de cada persona (el día y la hora más tempranos).
    const primerAterrizaje = new Map();
    for (const b of [...bloques].filter(b => b.aterriza).sort((x, y) => x.d - y.d || x.a - y.a)) if (!primerAterrizaje.has(b.quien)) primerAterrizaje.set(b.quien, b);
    for (const d of DIAS) {
      const dia = bloques.filter(b => b.d === d).sort((x, y) => x.a - y.a || String(x.p.id).localeCompare(String(y.p.id)));
      // Posible repetido (S04.1): mismo lugar el mismo día con horas cercanas, aunque falten duración y coordenadas (por el lugar o por el nombre).
      // Lo decide la persona: el aviso no borra nada. Dos planes individuales de personas distintas no cuentan.
      for (let i = 0; i < dia.length; i++) for (let k = i + 1; k < dia.length; k++) {
        const x = dia[i], y = dia[k];
        if (x.ev.tabla !== 'plan' || y.ev.tabla !== 'plan' || x.aterriza || y.aterriza || Math.abs(y.a - x.a) > 60) continue;
        if (x.quien !== 'ambos' && y.quien !== 'ambos' && x.quien !== y.quien) continue;
        if (!parecenLaMismaVisita(x.p, y.p, lug)) continue;
        const clave = [x.ev.tabla + x.ev.id, y.ev.tabla + y.ev.id].sort().join('|');
        if (vistos.has(clave)) continue; vistos.add(clave);
        add('mismo_lugar', 'ambar', d, tr(`Possible repeat. Looks like the same place loaded twice: ${x.txt} (${rango(x)}) and ${y.txt} (${rango(y)}). You decide if one is extra.`, `Posible repetido. Parece el mismo lugar cargado dos veces: ${x.txt} (${rango(x)}) y ${y.txt} (${rango(y)}). Tú decides si sobra una.`), y.ev, 'editar');
      }
      // Traslado insuficiente (S04.1): entre dos compromisos con hora fija de la misma persona, el hueco es menor que el tiempo de ir de uno al otro.
      // Solo con coordenadas de los dos y con la duración anotada del primero; el tiempo es una estimación (línea recta) o una ruta si el estado trae tiempoEntre.
      for (const q of ['osv', 'lau']) {
        const suyos = dia.filter(b => b.ev.tabla === 'plan' && !b.aterriza && !b.aprox && (b.quien === q || b.quien === 'ambos')).sort((x, y) => x.a - y.a);
        for (let i = 0; i + 1 < suyos.length; i++) {
          const x = suyos[i], y = suyos[i + 1], hueco = y.a - x.fin;
          if (hueco < 0) continue;
          const px = posDe(x.p, lug), py = posDe(y.p, lug); if (!px || !py) continue;
          // v53 (DIA-04): el mismo tramo que muestra el Día (modo y minutos); sin minutos (otra ciudad, transporte público) no se afirma nada.
          const r = typeof E.tiempoEntre === 'function' ? E.tiempoEntre(px, py, ciudadDe(d)) : TRAMO_APP ? TRAMO_APP(px, py, ciudadDe(d), { d, de: x.p, hacia: y.p }) : tramoEstimado(px, py);
          // Sin minutos solo se avisa si ni la cota «al menos» cabe en el hueco (otra ciudad, transporte público).
          const cota = !r || Number.isFinite(r.min) ? null : Number.isFinite(r.minimo) ? r.minimo : null;
          if (!r || (!Number.isFinite(r.min) && cota === null)) continue;
          const need = cota !== null ? cota : Math.ceil(r.min), esRuta = !!(r.ruta || r.fuente === 'ruta'), modoEn = r.modo === 'driving' ? 'by taxi' : r.modo === 'walking' ? 'on foot' : '', modoEs = r.modo === 'driving' ? 'en taxi' : r.modo === 'walking' ? 'a pie' : '';
          if (need < 5 || hueco >= need) continue;
          const clave = 'tc|' + x.ev.id + '|' + y.ev.id; if (vistos.has(clave)) continue; vistos.add(clave);
          add('traslado_corto', 'ambar', d, cota !== null
            ? tr(`${x.txt} ends at ${hh(x.fin)} and ${y.txt} starts at ${hh(y.a)}: ${hueco} min between them, and getting there takes at least ${need} min (${r.medio ? 'the way your plan says' : r.modo === 'otra_ciudad' ? 'another city: it depends on the transfer' : 'public transport, time not calculated'}).`, `${x.txt} termina a las ${hh(x.fin)} y ${y.txt} empieza a las ${hh(y.a)}: hay ${hueco} min y ir de uno a otro toma al menos ${need} min (${r.medio ? 'como dice el plan' : r.modo === 'otra_ciudad' ? 'otra ciudad: depende del traslado' : 'transporte público, tiempo sin calcular'}).`)
            : tr(`${x.txt} ends at ${hh(x.fin)} and ${y.txt} starts at ${hh(y.a)}: ${hueco} min between them, and getting there takes about ${need} min (${esRuta ? 'route' : 'estimate, straight line'}${modoEn ? ', ' + modoEn : ''}).`, `${x.txt} termina a las ${hh(x.fin)} y ${y.txt} empieza a las ${hh(y.a)}: hay ${hueco} min y ir de uno a otro toma unos ${need} min (${esRuta ? 'ruta' : 'estimación en línea recta'}${modoEs ? ', ' + modoEs : ''}).`), y.ev, 'ajustar').responsable = q === 'osv' || q === 'lau' ? (x.quien === 'ambos' && y.quien === 'ambos' ? null : q) : null;
        }
      }
      // Choque: dos bloques de la misma persona que se enciman (si solo se tocan, no). Individual + compartido donde el individual
      // empieza antes ya lo cubre «llega tarde» (o la regla 8); aquí queda el resto.
      // v53 (DIA-03): lo del día anterior que pasa de la medianoche también ocupa el principio de este día (con su hora corrida 24 h atrás).
      const conPrevio = [...bloques.filter(b => b.d === d - 1 && b.fin > 1440).map(b => ({ ...b, a: b.a - 1440, fin: b.fin - 1440, previo: true })), ...dia];
      for (let i = 0; i < conPrevio.length; i++) for (let k = i + 1; k < conPrevio.length; k++) {
        const x = conPrevio[i], y = conPrevio[k];
        if (y.a >= x.fin) continue;
        // v53 (DIA-02): sin duración anotada (o 0) el encime sale de los 60 min estimados: es un choque POSIBLE, no confirmado, y no se calla.
        // Si empiezan a la misma hora, sí es seguro (choque_horario).
        if (x.aprox && y.a > x.a) {
          if (x.quien !== 'ambos' && y.quien !== 'ambos' && x.quien !== y.quien) continue;
          if (x.quien !== 'ambos' && y.quien === 'ambos' && !x.previo) continue; // lo dice «llega tarde» («probablemente termina…»)
          if (x.ev.tabla === 'plan' && y.ev.tabla === 'plan' && parecenLaMismaVisita(x.p, y.p, lug)) continue; // lo dice «posible repetido»
          const qp = x.quien === 'ambos' ? y.quien : x.quien, clave = 'cp|' + [x.ev.tabla + x.ev.id, y.ev.tabla + y.ev.id].sort().join('|');
          if (vistos.has(clave)) continue; vistos.add(clave);
          add('choque_posible', 'ambar', d, tr(`${x.txt} (${hh((x.a + 1440) % 1440)}, no duration) and ${y.txt} (${hh(y.a)}) could overlap for ${nombre(qp)}: add how long ${x.txt} takes to know for sure`, `${x.txt} (${hh((x.a + 1440) % 1440)}, sin duración) y ${y.txt} (${hh(y.a)}) podrían encimarse para ${nombre(qp)}: anota cuánto dura ${x.txt} para saberlo`), x.ev, 'editar').responsable = ['osv', 'lau'].includes(qp) ? qp : null;
          continue;
        }
        if ((x.ev.tabla === 'traslados' && x.aterriza && ES_VUELO.test(`${y.p.txt || ''} ${y.p.txt_en || ''}`)) || (y.ev.tabla === 'traslados' && y.aterriza && ES_VUELO.test(`${x.p.txt || ''} ${x.p.txt_en || ''}`))) continue; // el mismo vuelo anotado en el plan y en traslados
        const q = x.quien === 'ambos' ? y.quien : x.quien;
        if (x.quien !== 'ambos' && y.quien !== 'ambos' && x.quien !== y.quien) continue;
        if (x.quien !== 'ambos' && y.quien === 'ambos' && x.a <= y.a && !x.previo) continue; // v53: «llega tarde» solo mira el mismo día
        const clave = [x.ev.tabla + x.ev.id, y.ev.tabla + y.ev.id].sort().join('|');
        if (vistos.has(clave)) continue; vistos.add(clave);
        if (x.ev.tabla === 'plan' && y.ev.tabla === 'plan' && parecenLaMismaVisita(x.p, y.p, lug)) { add('mismo_lugar', 'ambar', d, tr(`Looks like the same place loaded twice: ${x.txt} (${rango(x)}) and ${y.txt} (${rango(y)})`, `Parece el mismo lugar cargado dos veces: ${x.txt} (${rango(x)}) y ${y.txt} (${rango(y)})`), y.ev, 'editar'); continue; }
        add('choque_horario', 'ambar', d, tr(`${x.txt} (${rango(x)}) and ${y.txt} (${rango(y)}) overlap for ${nombre(q)}`, `${x.txt} (${rango(x)}) y ${y.txt} (${rango(y)}) se enciman para ${nombre(q)}`), y.ev, 'ajustar').responsable = ['osv', 'lau'].includes(q) ? q : null;
      }
      // Llega tarde: un bloque individual termina después de que empieza la siguiente actividad compartida (con la duración estimada si falta).
      for (const s of dia.filter(b => b.quien !== 'ambos')) {
        const j = dia.find(b => b.quien === 'ambos' && b.a >= s.a && b.ev.id !== s.ev.id && !b.aterriza);
        if (!j || s.fin <= j.a) continue;
        if (s.p.dur_min && s.ev.tabla === 'plan' && s.a < j.a && j.ev.tabla === 'plan') continue; // ya lo dice la regla 8
        if (s.aterriza && s.fin === s.a) continue; // un aterrizaje sin duración no termina «después»; lo ve el colchón
        add('llega_tarde', 'ambar', d, tr(`${s.txt} (${nombre(s.quien)}) ${s.aprox ? 'probably ends' : 'ends'} at ${hh(s.fin)}, after ${j.txt} starts at ${hh(j.a)}`, `${s.txt} (${nombre(s.quien)}) ${s.aprox ? 'probablemente termina' : 'termina'} a las ${hh(s.fin)}, después de que empieza ${j.txt} a las ${hh(j.a)}`), s.ev, 'ajustar').responsable = ['osv', 'lau'].includes(s.quien) ? s.quien : null;
      }
      // Colchón de aterrizaje: menos de 75 min entre aterrizar y la siguiente actividad compartida (0 min o más; si ya empezó, lo ve llega_tarde).
      for (const s of dia.filter(b => b.aterriza)) {
        // La siguiente actividad compartida. Si es el primer aterrizaje del viaje de esa persona, también cuenta lo suyo que siga (el primer encuentro no depende de la marca «los dos»).
        const primero = primerAterrizaje.get(s.quien) === s;
        const j = dia.find(b => (b.quien === 'ambos' || (primero && b.quien === s.quien)) && b.a >= s.fin && b.ev.id !== s.ev.id && !b.aterriza);
        if (!j || j.a - s.fin >= MARGEN_ATERRIZAJE.min) continue;
        const resta = j.a - s.fin;
        // Ola 2 (B7): si el texto del plan ya trae el verbo («Mia lands at Fiumicino»), no se repite «(Mia) lands at».
        const yaDice = /aterriz|\blands?\b|\blanding\b/i.test(s.txt);
        const quienDe = yaDice && !s.txt.includes(nombre(s.quien)) ? nombre(s.quien) + ', ' : '';
        const sujEn = yaDice ? `${s.txt} (${quienDe}${hh(s.fin)})` : `${s.txt} (${nombre(s.quien)}) lands at ${hh(s.fin)}`, sujEs = yaDice ? `${s.txt} (${quienDe}${hh(s.fin)})` : `${s.txt} (${nombre(s.quien)}) aterriza a las ${hh(s.fin)}`;
        add('colchon_vuelo', 'ambar', d, tr(`${sujEn} and ${j.txt} starts at ${hh(j.a)}: only ${resta} ${plural(resta, 'minute', 'minutes')} left. For passport control and baggage, leave 75 to 90 minutes.`, `${sujEs} y ${j.txt} empieza a las ${hh(j.a)}: quedan solo ${resta} ${plural(resta, 'minuto', 'minutos')}. Para pasaportes y equipaje conviene dejar de 75 a 90 minutos.`) + (posDe(j.p, lug) ? '' : tr(' The meeting point is not on the map yet, so the walk there is not counted.', ' Falta el punto del encuentro en el mapa: el recorrido hasta allí no está contado.')), s.ev, 'ajustar').responsable = ['osv', 'lau'].includes(s.quien) ? s.quien : null;
      }
    }
  }
  // 8c. Día de cambio de ciudad: lo que la cadena salida, traslado, llegada, entrada y primera actividad no deja caber.
  for (const d of DIAS) {
    const c = cadenaCambio({ d, ciudades: E.ciudades || {}, hoteles, traslados: tras, plan });
    for (const pr of c?.problemas || []) add('cambio_no_cabe', 'ambar', d, pr.regla === 'llega_tras_primera'
      ? tr(`On the ${ciu(c.de)} to ${ciu(c.a)} day, the transfer arrives at ${hh(pr.llega)}, after the first activity starts (${hh(pr.actividad)}).`, `El día de ${ciu(c.de)} a ${ciu(c.a)}, el traslado llega a las ${hh(pr.llega)}, después de que empieza la primera actividad (${hh(pr.actividad)}).`)
      : tr(`On the ${ciu(c.de)} to ${ciu(c.a)} day, the first activity (${hh(pr.actividad)}) starts before hotel check-in (${hh(pr.entrada)}): you would carry your bags.`, `El día de ${ciu(c.de)} a ${ciu(c.a)}, la primera actividad (${hh(pr.actividad)}) empieza antes de la hora de entrada al hotel (${hh(pr.entrada)}): irían con las maletas.`), { tabla: 'plan', id: pr.id }, 'ajustar');
  }
  // 9. Ficha sin fuente o vieja
  const usados = new Set([...plan.map(p => p.lugar_id), ...(E.candidatas || []).map(c => c.lugar_id), ...(E.slots || []).map(s => s.elegido)].filter(Boolean));
  for (const id of usados) {
    const l = lug[id]; if (!l) continue;
    if (l.veredicto === 'TRAMPA') add('trampa', 'rojo', null, tr(`${l.nombre} is flagged as a tourist trap`, `${l.nombre} está marcado como trampa para turistas`), { tabla: 'lugares', id }, 'quitar');
    else if (!l.fuente || !l.verificado) add('ficha_sin_fuente', 'info', null, tr(`${l.nombre}: no verified source yet`, `${l.nombre}: aún sin fuente verificada`), { tabla: 'lugares', id }, 'verificar');
    else if (diasEntre(fechaMs(l.verificado), diaCivilMs(hoy)) > 60) add('ficha_vieja', 'info', null, tr(`${l.nombre}: last verified ${diasEntre(fechaMs(l.verificado), diaCivilMs(hoy))} days ago`, `${l.nombre}: se verificó hace ${diasEntre(fechaMs(l.verificado), diaCivilMs(hoy))} días`), { tabla: 'lugares', id }, 'verificar');
  }
  // 10. Pagos sin clasificar
  for (const p of pagos) if (!p.reparto && (hoy - new Date(p.fecha)) > 864e5)
    add('pago_sin_clasificar', 'rojo', null, tr(`Payment of ${p.monto} ${p.moneda}${p.comercio ? ' at ' + p.comercio : ''} isn't split yet`, `Pago de ${p.monto} ${p.moneda}${p.comercio ? ' en ' + p.comercio : ''} sin repartir`), { tabla: 'pagos', id: p.id }, 'clasificar');
  // 11. Documentos y tareas con fecha
  for (const t of reales(E.tareas)) if (!t.hecho && t.fecha) {
    const dd = diasEntre(diaCivilMs(hoy), fechaMs(t.fecha));
    add('tarea', dd < 0 ? 'rojo' : dd < 14 ? 'ambar' : 'info', null, `${t.txt} · ${dd < 0 ? tr('overdue', 'vencida') : tr('in ' + dd + ' ' + plural(dd, 'day', 'days'), 'en ' + dd + ' ' + plural(dd, 'día', 'días'))}`, { tabla: 'tareas', id: t.id }, 'hecho').responsable = t.dueno && t.dueno !== 'ambos' ? t.dueno : null;
  }
  // 12. Día sin respiro
  for (const d of DIAS) {
    for (const r of ['osv', 'lau']) {
      const ocup = plan.filter(p => p.d === d && (p.quien === r || p.quien === 'ambos')).reduce((s, p) => s + (p.dur_min || 60), 0);
      if (ocup > 9 * 60) { add('sin_respiro', 'ambar', d, tr(`${nombre(r)} has ${Math.round(ocup / 60)} h planned on ${diaMes(d)}`, `${nombre(r)} tiene ${Math.round(ocup / 60)} h planeadas el ${diaMes(d)}`), null, 'aligerar').responsable = r; break; }
    }
  }
  // Dentro de cada nivel, lo que tiene fecha límite de compra va primero y por esa fecha (la ventana de reserva); lo demás, por día.
  const lim = h => h.limite ? Date.parse(h.limite) : null;
  return out.sort((a, b) => rank(a.sev) - rank(b.sev) || (lim(a) !== null && lim(b) !== null ? lim(a) - lim(b) : lim(a) !== null ? -1 : lim(b) !== null ? 1 : 0) || (a.d ?? 99) - (b.d ?? 99));
}

// Dos entradas del plan que son el mismo lugar cargado dos veces: mismo lugar_id, o coordenadas a menos de 60 m y un nombre contenido en el otro (sin acentos ni signos).
const normNombre = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Coordenadas de una actividad: las suyas o las de su lugar; null si faltan (nunca se inventan).
export const posDe = (p, lug = {}) => { const l = (p?.lugar_id && lug[p.lugar_id]) || {}, la = p?.lat ?? l.lat, ln = p?.lng ?? l.lng; return la != null && ln != null && la !== '' && ln !== '' && Number.isFinite(+la) && Number.isFinite(+ln) ? [+la, +ln] : null; };
// Mismo nombre (sin acentos ni signos), o uno contenido en el otro con al menos 6 letras: sirve cuando no hay lugar_id ni coordenadas.
export function mismoNombre(a, b) {
  const na = normNombre(a?.txt), nb = normNombre(b?.txt);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const [c, l] = na.length <= nb.length ? [na, nb] : [nb, na];
  return c.length >= 6 && l.includes(c);
}
export function mismoLugar(a, b, lug = {}) {
  if (!a || !b) return false;
  if (a.lugar_id && a.lugar_id === b.lugar_id) return true;
  const pos = p => { const l = (p.lugar_id && lug[p.lugar_id]) || {}, la = p.lat ?? l.lat, ln = p.lng ?? l.lng; return la != null && ln != null && Number.isFinite(+la) && Number.isFinite(+ln) ? [+la, +ln] : null; };
  const pa = pos(a), pb = pos(b); if (!pa || !pb) return false;
  const R = Math.PI / 180, dLat = (pb[0] - pa[0]) * R, dLng = (pb[1] - pa[1]) * R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(pa[0] * R) * Math.cos(pb[0] * R) * Math.sin(dLng / 2) ** 2;
  if (2 * 6371000 * Math.asin(Math.sqrt(h)) >= 60) return false;
  const na = normNombre(a.txt), nb = normNombre(b.txt);
  return !!na && !!nb && (na.includes(nb) || nb.includes(na));
}
// A7 / C5: nombres que son el mismo sitio escrito en otro idioma: se pliegan acentos, el paréntesis (siglas) y las formas de cada idioma
// (arqueológico / archeologico, nacional / nazionale); las palabras de relleno y las genéricas no bastan. Si queda al menos una palabra propia
// y todas las del nombre más corto están en el otro, o el nombre completo de uno es la sigla entre paréntesis del otro, es el mismo sitio.
const RELLENO = new Set(['de', 'del', 'di', 'da', 'la', 'el', 'il', 'lo', 'los', 'las', 'the', 'of', 'y', 'e', 'and', 'en', 'in', 'al', 'a']);
// v53 (DIA-16): también «th» = «t» (Pantheon / Panteón) y forum = foro (Roman Forum / Foro Romano).
const plegarPalabra = w => w.replace(/th/g, 't').replace(/^forum$/, 'foro').replace(/arch(a)?eo/g, 'arqueo').replace(/naz[io]+n[ae]l[ei]?|nacional|national/g, 'nacion').replace(/^(musee|museum|museu)$/, 'museo').replace(/(ale|al|ico|ica|o|a|e|i)$/, '');
const palabrasNombre = t => normNombre(String(t || '').replace(/\([^)]*\)/g, ' ')).split(' ').filter(w => w.length > 1 && !RELLENO.has(w)).map(plegarPalabra);
const siglaDe = t => { const m = /\(([^)]+)\)/.exec(String(t || '')); return m ? normNombre(m[1]) : ''; };
export function mismoNombreEntreIdiomas(a, b) {
  const sa = siglaDe(a?.txt), sb = siglaDe(b?.txt), na = normNombre(a?.txt), nb = normNombre(b?.txt);
  if ((sa && sa.length >= 3 && (sa === nb || sa === normNombre(String(b?.txt || '').replace(/\([^)]*\)/g, ' ')))) || (sb && sb.length >= 3 && (sb === na || sb === normNombre(String(a?.txt || '').replace(/\([^)]*\)/g, ' '))))) return true;
  // Integrador: un número distinto distingue («Tour parte 1» y «Tour parte 2», «Sala 3» y «Sala 4» no son la misma visita).
  const numeros = x => (String(x?.txt || '').match(/\d+/g) || []).sort().join(',');
  if (numeros(a) !== numeros(b)) return false;
  const pa = [...new Set(palabrasNombre(a?.txt))], pb = [...new Set(palabrasNombre(b?.txt))];
  if (!pa.length || !pb.length) return false;
  const [c, l] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  if (!c.every(w => l.includes(w))) return false;
  const propias = c.filter(w => !GENERICAS.has(w) && !GENERICAS.has(w + 'o') && w !== 'museo');
  return propias.length >= 2 || (propias.length === 1 && propias[0].length >= 7);
}
// Distancia entre dos actividades (m), con sus coordenadas o las de su lugar; null si falta alguna.
const distActividades = (a, b, lug = {}) => {
  const pa = posDe(a, lug), pb = posDe(b, lug); if (!pa || !pb) return null;
  const R = Math.PI / 180, dLat = (pb[0] - pa[0]) * R, dLng = (pb[1] - pa[1]) * R, h = Math.sin(dLat / 2) ** 2 + Math.cos(pa[0] * R) * Math.cos(pb[0] * R) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
// Una sola pregunta para el aviso de «posible repetido»: mismo lugar_id, mismas coordenadas (a menos de 25 m), o nombres que coinciden
// dentro de un mismo idioma o entre idiomas. Nunca se fusiona ni se borra: solo se avisa y la persona decide.
export function parecenLaMismaVisita(a, b, lug = {}) {
  if (!a || !b) return false;
  if (mismoLugar(a, b, lug) || mismoNombre(a, b) || mismoNombreEntreIdiomas(a, b)) return true;
  const d = distActividades(a, b, lug); return d !== null && d < 25;
}
/**
 * Día de cambio de ciudad (S04.3): salida del hotel, traslado, llegada, entrada al hotel y primera actividad, en orden.
 * Usa solo lo cargado: un eslabón que falta queda con `conocido: false` (margen no comprobado), nunca se inventa un hotel, una hora ni un lugar.
 *  estado = { d, ciudades (día → ciudad donde se duerme), hoteles, traslados, plan }. Devuelve null si ese día no cambia de ciudad.
 *  Devuelve { d, de, a, eslabones: [{ k, hora, conocido, texto? }], problemas: [{ regla, ... }], libre?: { desde, hasta, min }, margen?: { min, estado: 'no_comprobado' } }.
 *  problemas: llega_tras_primera (el traslado llega después de que empieza la primera actividad) y actividad_antes_entrada (la actividad empieza antes de la hora de entrada: con maletas).
 */
export function cadenaCambio({ d, ciudades = {}, hoteles = [], traslados = [], plan = [] } = {}) {
  const de = ciudades[d - 1], a = ciudades[d];
  if (!de || !a || de === a) return null;
  const HORA = /^\d{1,2}:\d{2}$/, hora = h => HORA.test(String(h || '').trim()) ? min(String(h).trim()) : null;
  const igual = (x, c) => !x || !c || PLANO(x) === PLANO(c) || PLANO(CIU_EN[x] || x) === PLANO(CIU_EN[c] || c);
  const hs = reales(hoteles);
  const sale = hs.find(h => h.hasta === d && igual(h.ciudad, de)) || null, entra = hs.find(h => h.desde === d && igual(h.ciudad, a)) || null;
  const t = reales(traslados).filter(x => x.d === d && mismoPar(x, { de, a })).sort( // v53 (PEND-01): el traslado del tramo, no cualquiera de ese día
    (x, y) => (hora(x.sale) ?? 1e4) - (hora(y.sale) ?? 1e4))[0] || null;
  const ts = t ? hora(t.sale) : null, tl = t ? hora(t.llega) : null;
  const llegaM = tl === null ? null : ts !== null && tl < ts ? tl + 1440 : tl;
  const co = sale ? hora(sale.checkout) : null, ci = entra ? hora(entra.checkin) : null;
  const acts = reales(plan).filter(p => p.d === d && hora(p.h) !== null && !esAterrizaje(p)).sort((x, y) => hora(x.h) - hora(y.h));
  const primera = acts.find(p => ts === null || hora(p.h) >= ts) || null, pa = primera ? hora(primera.h) : null;
  const eslabones = [
    { k: 'salida_hotel', hora: co, conocido: !!sale, hotel: sale ? sale.nombre || null : null },
    { k: 'traslado', hora: ts, conocido: ts !== null, estacion: t?.estacion_sale || null, traslado: t ? { id: t.id } : null },
    { k: 'llegada', hora: llegaM, conocido: llegaM !== null, estacion: t?.estacion_llega || null },
    { k: 'entrada_hotel', hora: ci, conocido: ci !== null, hotel: entra ? entra.nombre || null : null },
    { k: 'primera_actividad', hora: pa, conocido: !!primera, texto: primera ? (IDIOMA === 'en' && primera.txt_en) || primera.txt : null, id: primera?.id ?? null },
  ];
  const problemas = [];
  if (llegaM !== null && pa !== null && llegaM > pa) problemas.push({ regla: 'llega_tras_primera', llega: llegaM, actividad: pa, id: primera.id });
  else if (ci !== null && pa !== null && pa < ci && (llegaM === null || llegaM <= pa)) problemas.push({ regla: 'actividad_antes_entrada', entrada: ci, actividad: pa, id: primera.id });
  const out = { d, de, a, eslabones, problemas };
  // Tiempo libre: lo que se sabe entre dos horas cargadas (llegar antes de poder entrar al hotel). Margen no comprobado: hay llegada y actividad pero no el recorrido entre ellas.
  if (llegaM !== null && ci !== null && llegaM < ci && !problemas.length) out.libre = { desde: llegaM, hasta: ci, min: ci - llegaM };
  if (llegaM !== null && pa !== null && pa >= llegaM) out.margen = { min: pa - llegaM, estado: 'no_comprobado' };
  return out;
}
// Ola 4 · mover de día: para cada día del viaje, qué tanto encaja la actividad. Solo informa, nunca bloquea y no inventa:
// sin dato de cierre o de horario no afirma nada. estado = { plan, traslados, lugares, ciudades (día→ciudad donde se duerme), ciudadesDia? (día→ciudad del día) }.
// Devuelve [{ d, nivel: 'encaja' | 'con_aviso' | 'no_encaja', razones: [...], actual?, hora_libre? }]; hora_libre: franja libre ese día de la misma duración.
export function diasQueEncajan(act, estado = {}) {
  if (!act) return [];
  const plan = vivos(estado.plan), tras = vivos(estado.traslados), noche = estado.ciudades || {}, diaC = estado.ciudadesDia || {};
  const lug = Object.fromEntries(vivos(estado.lugares).map(l => [l.id, l]));
  const l = act.lugar_id ? lug[act.lugar_id] : null;
  const ciudadesDe = d => [...new Set([diaC[d], noche[d - 1] && noche[d] ? noche[d - 1] : null, noche[d]].filter(Boolean))];
  const esCambio = d => !!(noche[d - 1] && noche[d] && noche[d - 1] !== noche[d]);
  const dondeEsta = ciudadesDe(act.d), propia = l?.ciudad && dondeEsta.includes(l.ciudad) ? [l.ciudad] : dondeEsta;
  const HORA = /^\d{1,2}:\d{2}$/, hora = HORA.test(String(act.h || '').trim()) ? min(String(act.h).trim()) : null;
  const durAnotada = Number(act.dur_min) > 0, dur = durAnotada ? Number(act.dur_min) : 60;
  const compat = (q, r) => q === 'ambos' || r === 'ambos' || q === r;
  const quien = act.quien || 'ambos';
  const bloquesDe = d => {
    const out = [];
    for (const p of plan) if (p.d === d && p.id !== act.id && HORA.test(String(p.h || '').trim()) && ['osv', 'lau', 'ambos'].includes(p.quien) && compat(quien, p.quien)) {
      const a = min(p.h.trim()), anotada = Number(p.dur_min) > 0, aterriza = esAterrizaje(p);
      out.push({ a, fin: a + (anotada ? Number(p.dur_min) : aterriza ? 0 : 60), aprox: !anotada && !aterriza, txt: (IDIOMA === 'en' && p.txt_en) || p.txt, h: p.h.trim() });
    }
    for (const t of tras) if (t.d === d && HORA.test(String(t.sale || '').trim()) && HORA.test(String(t.llega || '').trim()) && min(t.llega.trim()) > min(t.sale.trim()))
      out.push({ a: min(t.sale.trim()), fin: min(t.llega.trim()), aprox: false, txt: `${ciu(t.de)} → ${ciu(t.a)}`, h: t.sale.trim() });
    return out;
  };
  const libre = (bs, desde) => {
    const choca = a => bs.some(b => a < b.fin && a + dur > b.a);
    for (let k = 0; k <= 30; k++) for (const a of k === 0 ? [desde] : [desde + 30 * k, desde - 30 * k]) if (a >= 8 * 60 && a + dur <= 23 * 60 && a % 30 === 0 && !choca(a)) return hh(a);
    return null;
  };
  const NIVEL = { encaja: 0, con_aviso: 1, no_encaja: 2 };
  return DIAS.map(d => {
    if (d === act.d) return { d, nivel: 'encaja', razones: [], actual: true };
    let nivel = 'encaja'; const razones = [], sube = n => { if (NIVEL[n] > NIVEL[nivel]) nivel = n; };
    let hora_libre, sinConfirmar = false;
    // Ciudad: solo si se sabe dónde está la actividad y dónde se está ese día.
    const aqui = ciudadesDe(d);
    if (propia.length && aqui.length) {
      if (!aqui.some(c => propia.includes(c))) { sube('no_encaja'); razones.push(tr(`they are in ${aqui.map(ciu).join(' and ')} that day`, `ese día están en ${aqui.map(ciu).join(' y ')}`)); }
      else if (esCambio(d)) {
        sube('con_aviso');
        const t = tras.find(x => x.d === d && HORA.test(String(x.sale || '').trim()));
        razones.push(t ? tr(`travel day: leave ${ciu(noche[d - 1])} at ${t.sale.trim()}`, `día de traslado: salen de ${ciu(noche[d - 1])} a las ${t.sale.trim()}`) : tr('travel day between cities', 'día de cambio de ciudad'));
      }
    }
    // Cierre: solo con dato estructurado (campo cierra u horario por día); sin dato no se dice ni «abre» ni «cierra».
    if (l) {
      const ab = abre(l, d);
      if (ab === false) { sube('no_encaja'); const t = String(l.cierra || ''); razones.push(/first|last|primer|ult[ií]m/i.test(t) ? tr(`closed that ${DIA_EN[dow(d)]}`, `cierra ese ${DIA_ES[dow(d)]}`) : tr(`closed on ${DIA_EN[dow(d)]}s`, `cierra los ${DIA_ES[dow(d)]}`)); }
      else if (ab === null) sinConfirmar = true;
    }
    // Reserva ya hecha: otro día obliga a cambiarla.
    if (act.reservado && !act.cancelada) { sube('con_aviso'); razones.push(tr('already booked: the booking would need changing', 'ya tiene reserva: habría que cambiarla') + (act.compra_antes ? tr(` (buy before ${act.compra_antes})`, ` (comprar antes del ${act.compra_antes})`) : '')); }
    // Choque con la misma hora; sin hora no hay nada que evaluar.
    if (hora != null) {
      const bs = bloquesDe(d), fin = hora + dur;
      const x = bs.filter(b => hora < b.fin && b.a < fin && !((b.a < hora ? b.aprox : !durAnotada) && b.a !== hora)).sort((p, q) => p.a - q.a)[0];
      if (x) {
        sube('con_aviso'); hora_libre = libre(bs, hora) || undefined;
        razones.push(tr(`overlaps ${x.txt}, ${x.h}`, `se cruza con ${x.txt}, ${x.h}`));
      }
    }
    if (sinConfirmar) razones.push(tr('hours not confirmed', 'horario sin confirmar'));
    const r = { d, nivel, razones };
    if (hora_libre) r.hora_libre = hora_libre;
    return r;
  });
}
// Orden de Falta por consecuencia. Grupos: 0 lo que impide viajar (tarea con fecha vencida o a 30 días o menos, o marcada importante),
// 1 choques de horario, 2 hospedaje y traslados sin resolver, 3 entradas y boletos, 4 votaciones, 5 lo demás. Dentro de cada grupo, por fecha.
// Un elemento es un hallazgo o una tarea manual envuelta como { tarea: true, fecha, importante }.
// v53 ronda 2 (PEND-05): ÚNICO lugar donde se decide qué va antes en «Lo primero» y en la lista de Pendientes (elegirPrimero = cabeza de ordenarFalta).
// Menor número = antes. Decisión del dueño (16-dic-2026): el hospedaje (2) va antes que los boletos y entradas (3). Nada más en el código fija ese orden.
export const PRIORIDAD_FALTA = { horario: 1, hospedaje: 2, boleto: 3, voto: 4, otros: 5 };
const G_HORARIO = new Set(['choque_horario', 'choque_posible', 'llega_tarde', 'colchon_vuelo', 'reencuentro', 'mismo_lugar', 'traslado_corto', 'cambio_no_cabe']);
const G_BOLETO = new Set(['entrada_sin_reserva', 'traslado_sin_boleto', 'ancla_sin_reserva', 'traslado_limite_invalido']);
const G_HOSPEDAJE = new Set(['noche_sin_hotel', 'traslado_falta', 'cancelacion_hotel', 'hotel_sin_confirmar']);
const G_VOTO = new Set(['ancla_sin_decidir', 'candidata_cerrada']);
export const diasHasta = (f, hoy = new Date()) => diasEntre(diaCivilMs(hoy), fechaMs(f));
export function grupoFalta(h, hoy = new Date()) {
  if (h.tarea) { if (h.impide === true) return -1; if (h.importante === true) return 0; if (!h.fecha) return 5; return diasEntre(diaCivilMs(hoy), fechaMs(h.fecha)) <= 30 ? 0 : 5; }
  if (G_HORARIO.has(h.regla)) return PRIORIDAD_FALTA.horario;
  if (G_BOLETO.has(h.regla)) return PRIORIDAD_FALTA.boleto;
  if (G_HOSPEDAJE.has(h.regla)) return PRIORIDAD_FALTA.hospedaje;
  if (G_VOTO.has(h.regla)) return PRIORIDAD_FALTA.voto;
  return PRIORIDAD_FALTA.otros;
}
export function fechaFalta(h) {
  if (h.tarea) return h.fecha ? fechaMs(h.fecha) : Infinity;
  if (h.limite || h.apertura) return Date.parse(h.limite || h.apertura);
  return h.d != null ? +fecha(h.d) : Infinity;
}
export function ordenarFalta(items, hoy = new Date()) {
  return (items || []).map((h, i) => ({ h, i, g: h.grupo ?? grupoFalta(h, hoy), f: fechaFalta(h) })).sort((a, b) => a.g - b.g || (a.f === b.f ? 0 : a.f < b.f ? -1 : 1) || a.i - b.i).map(x => x.h);
}
// Una tarea manual y un aviso del itinerario que hablan de la misma obligación (R9 · S01.3). Identidad = entidad + fecha:
//  - entrada sin reserva: la actividad del plan que nombra la tarea (actividadDeTarea); fecha = el día de la actividad o su fecha límite de compra.
//  - traslado: la tarea nombra las dos ciudades; fecha = el día del traslado o su fecha límite de compra.
//  - noches sin hotel: la tarea nombra la ciudad y una palabra de hotel; fecha = la primera noche sin hotel de esa estancia.
// Devuelve null si la tarea no habla de esa obligación; si habla de ella, { exacta } = ¿la fecha de la tarea es una de esas fechas?
const MESES_TXT = ['enero|january', 'febrero|february', 'marzo|march', 'abril|april', 'mayo|may', 'junio|june', 'julio|july', 'agosto|august', 'septiembre|setiembre|september', 'octubre|october', 'noviembre|november', 'diciembre|december'];
const MES_ALT = MESES_TXT.join('|');
// Fecha escrita a mano en una tarea ya sin tildes ni mayúsculas (PLANO): {dia, mes (1 a 12 o null)} o null si no hay una clara.
function fechaEscritaEnTarea(txt) {
  const mes = w => MESES_TXT.findIndex(g => g.split('|').includes(w)) + 1;
  let m = new RegExp('(?:^|[^a-z0-9])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:de\\s+|of\\s+)?(' + MES_ALT + ')(?![a-z])').exec(txt);
  if (m && +m[1] >= 1 && +m[1] <= 31) return { dia: +m[1], mes: mes(m[2]) };
  m = new RegExp('(?:^|[^a-z0-9])(' + MES_ALT + ')\\s+(\\d{1,2})(?!\\d)').exec(txt);
  if (m && +m[2] >= 1 && +m[2] <= 31) return { dia: +m[2], mes: mes(m[1]) };
  const n = diaEscritoEnTarea(txt);
  return n ? { dia: n, mes: null } : null;
}
const PALABRA_TRASLADO = /\b(tren|trenes|train|boleto|boletos|billete|billetes|ticket|tickets|ferry|bus|autobus)\b/;
// ¿El texto dice «a/hacia/to <ciudad>»? (ya sin tildes ni mayúsculas)
const destinoDicho = (txt, ciudades) => ciudades.filter(Boolean).some(c => new RegExp('(?:^|[^a-z])(?:a|al|hacia|to|towards)\\s+(?:la\\s+|el\\s+)?' + PLANO(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z])').test(txt));
const PALABRA_HOTEL = /\b(hotel|hoteles|hostal|alojamiento|hospedaje|airbnb|stay|stays|lodging|accommodation)\b/;
function coincideObligacion(h, t, plan) {
  const txt = PLANO(`${t.txt || ''} ${t.txt_en || ''}`), f = t.fecha ? String(t.fecha).slice(0, 10) : null;
  // El hallazgo puede traer la ciudad sin tilde («Napoles») y CIU_EN la guarda con tilde: se busca el nombre en inglés sin tildes.
  const en = c => CIU_EN[c] || CIU_EN[Object.keys(CIU_EN).find(k => PLANO(k) === PLANO(c))];
  const nombra = c => !!c && [c, en(c)].filter(Boolean).some(x => txt.includes(PLANO(x)));
  let fechas = [];
  if (h.regla === 'entrada_sin_reserva') {
    const a = h.evidencia?.id != null && plan.find(p => p.id === h.evidencia.id);
    if (!a || actividadDeTarea(t, plan)?.id !== a.id) return null;
    fechas = [a.d != null && fechaIsoDia(a.d), a.compra_antes && String(a.compra_antes).slice(0, 10)];
  } else if (h.regla === 'traslado_falta' || h.regla === 'traslado_sin_boleto') {
    // D-N5: «boleto del tren a Nápoles» nombra solo el destino. Es una pista, no una identidad: se marca `parcial` y vincularTareas la ofrece solo si es la única.
    if (nombra(h.a) && !nombra(h.de) && PALABRA_TRASLADO.test(txt) && destinoDicho(txt, [h.a, en(h.a)])) { const iso = h.d != null ? fechaIsoDia(h.d) : null; if (f && iso && f === iso) return { exacta: true }; return { exacta: false, parcial: true, fecha: iso }; }
    if (!nombra(h.de) || !nombra(h.a)) return null;
    fechas = [h.d != null && fechaIsoDia(h.d), h.limite && String(h.limite).slice(0, 10)];
  } else if (h.regla === 'noche_sin_hotel') {
    if (!nombra(h.ciudad) || !PALABRA_HOTEL.test(txt)) return null;
    fechas = [h.d != null && fechaIsoDia(h.d)];
  } else return null;
  const buenas = fechas.filter(Boolean);
  if (f) return { exacta: buenas.includes(f) };
  // T3: sin fecha estructurada, la fecha escrita en el texto («5 de mayo», «May 5», «lun 17») hace de respaldo; sin mes solo cuenta el día de la semana + número.
  const e = fechaEscritaEnTarea(txt);
  // W · A1: sin ninguna fecha (ni campo ni texto) nada contradice a la obligación: misma entidad = misma obligación, y se dice que la tarea no trae fecha.
  if (!e) return { exacta: true, sinFecha: true };
  return { exacta: buenas.some(x => +x.slice(8, 10) === e.dia && (e.mes === null || +x.slice(5, 7) === e.mes)) };
}
/**
 * Cruza los avisos del itinerario con las tareas manuales. unidos = una sola obligación (inequívoco: una tarea, un aviso, misma entidad y fecha);
 * posibles = parecen lo mismo pero no es seguro (fecha distinta, sin fecha o más de una candidata): se muestran así y decide la persona, nunca se fusionan en silencio;
 * hechasSinConfirmar = hay una tarea hecha pero el aviso sigue: una tarea hecha no confirma por sí sola una reserva.
 */
export function vincularTareas(hallazgos, tareas, { plan = [] } = {}) {
  const pl = vivos(plan), pend = (hallazgos || []).filter(h => h.sev === 'rojo' || h.sev === 'ambar');
  const abiertas = reales(tareas).filter(t => !t.hecho), hechas = reales(tareas).filter(t => t.hecho);
  const pares = (ts) => { const out = []; for (const h of pend) for (const t of ts) { const c = coincideObligacion(h, t, pl); if (c) out.push({ h, t, exacta: c.exacta, sinFecha: !!c.sinFecha, ...(c.parcial ? { parcial: true, fecha: c.fecha } : {}) }); } return out; };
  // D-N5: una pista parcial (solo el destino) se ofrece como «posible repetido» únicamente si la tarea apunta a UN pendiente y ese pendiente a UNA tarea; si no, se queda como estaba (nada).
  const todos = pares(abiertas), pa = todos.filter(x => !x.parcial || (todos.filter(y => y.t === x.t).length === 1 && todos.filter(y => y.h === x.h).length === 1)), unidos = [], posibles = [];
  for (const x of pa) {
    if (x.parcial) { posibles.push({ h: x.h, t: x.t, ...(x.fecha ? { unir: x.fecha } : {}) }); continue; }
    const unico = pa.filter(y => y.h === x.h).length === 1 && pa.filter(y => y.t === x.t).length === 1;
    (x.exacta && unico ? unidos : posibles).push({ h: x.h, t: x.t, ...(x.exacta && unico && x.sinFecha ? { sinFecha: true } : {}) });
  }
  const hechasSinConfirmar = pares(hechas).map(({ h, t }) => ({ h, t }));
  return { unidos, posibles, hechasSinConfirmar };
}
// W · A1/C5: tareas abiertas que repiten una obligación que el dato YA cubre (hotel de esa base, traslado con boleto o sin necesidad, entrada reservada).
// Es la otra mitad de «una sola fuente de verdad»: cubrir la obligación no cierra la tarea sola, pero la pantalla le ofrece cerrarla y no la cuenta como pendiente.
// Solo si la tarea es inequívoca (una sola obligación cubierta, sin fecha que la contradiga) y no habla de una obligación que sigue pendiente.
export function tareasYaCubiertas(hallazgos, E = {}, tareas = []) {
  const pl = vivos(E.plan), cob = coberturaViaje(E), cub = [];
  for (const b of cob.bases) if (b.estado === 'cubierta' && !b.tentativas) cub.push({ regla: 'noche_sin_hotel', ciudad: b.ciudad, d: b.desde, tipo: 'hotel' });
  for (const x of cob.tramos) if ((x.estado === 'con_boleto' || x.estado === 'no_requiere') && x.t) cub.push({ regla: 'traslado_sin_boleto', de: x.t.de, a: x.t.a, d: x.d, limite: x.t.compra_antes || null, tipo: 'traslado' });
  const det = entradasDetectadas(pl);
  for (const p of reales(pl)) if (exigeEntrada(p, det) && p.reservado && !p.cancelada && !reservaDeOtroDia(p)) cub.push({ regla: 'entrada_sin_reserva', evidencia: { id: p.id }, d: p.d, tipo: 'entrada' });
  const v = vincularTareas(hallazgos, tareas, { plan: pl }), ya = new Set([...v.unidos, ...v.posibles].map(x => x.t.id)), out = [];
  for (const t of reales(tareas).filter(t => !t.hecho && !ya.has(t.id))) {
    const c = cub.map(h => ({ h, c: coincideObligacion(h, t, pl) })).filter(x => x.c && x.c.exacta);
    if (c.length === 1) out.push({ t, h: c[0].h });
  }
  return out;
}
// W · A5: tareas de documentos de viaje (visa, ETIAS, ESTA, pasaporte, permiso, seguro obligatorio; español e inglés). Puede impedir el viaje.
// Es solo una clasificación por palabras: no dice qué exige ningún país ni inventa fechas oficiales. ESTA va en mayúsculas para no confundirla con «esta semana».
const DOC_VIAJE = /\b(visa|visas|visado|etias|pasaporte|passport|permiso|permit|seguro (de viaje )?obligatorio|(mandatory|required|compulsory) (travel )?insurance)\b/;
export const esDocViaje = t => !!t && (DOC_VIAJE.test(PLANO(`${t.txt || ''} ${t.txt_en || ''}`)) || /\bESTA\b/.test(`${t.txt || ''} ${t.txt_en || ''}`));
// Fecha límite de una tarea: la que trae, o el mes que dice su texto («en marzo» = último día de marzo del año que va antes del viaje). null si no hay ninguna.
export function fechaLimiteTarea(t) {
  if (t?.fecha) return String(t.fecha).slice(0, 10);
  const txt = PLANO(`${t?.txt || ''} ${t?.txt_en || ''}`), m = new RegExp('(?:^|[^a-z0-9])(?:en|in|before|antes de|by|para)\\s+(?:el\\s+)?(?:mes de\\s+)?(' + MES_ALT + ')(?![a-z])').exec(txt);
  if (!m || !VIAJE.anio || !VIAJE.mes) return null;
  const mes = MESES_TXT.findIndex(g => g.split('|').includes(m[1])) + 1; if (!mes) return null;
  const anio = mes < VIAJE.mes ? VIAJE.anio : VIAJE.anio - 1;
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
}
// Un solo número para Falta (encabezado y tarjeta de Viaje): filas accionables = pendientes del itinerario (rojo o ámbar, ya agrupados) + tareas manuales abiertas.
// Las tareas con fecha ya vienen como tarea manual: su hallazgo (regla 'tarea') no se cuenta dos veces. Los avisos de revisión (info) no entran.
// Con `plan`, una tarea que es inequívocamente la misma obligación que un aviso se cuenta una vez (queda en el aviso); las dudosas se cuentan aparte y se señalan.
// opts.cubiertas: ids de tareas que repiten una obligación ya cubierta (tareasYaCubiertas): no son pendientes. conFecha: lo que ya trae fecha límite o apertura de venta conocida.
export function contarFalta(agrupados, tareas, opts) {
  const pend = (agrupados || []).filter(h => (h.sev === 'rojo' || h.sev === 'ambar') && h.regla !== 'tarea'), itinerario = pend.length;
  const cub = new Set((opts && opts.cubiertas) || []);
  const abiertas = reales(tareas).filter(t => !t.hecho && !cub.has(t.id));
  const v = opts && opts.plan ? vincularTareas(agrupados, tareas, opts) : null, unidasIds = new Set(v ? v.unidos.map(x => x.t.id) : []), unidas = v ? v.unidos.length : 0;
  const nt = abiertas.length, conFecha = pend.filter(h => h.limite || h.apertura).length + abiertas.filter(t => !unidasIds.has(t.id) && fechaLimiteTarea(t)).length;
  return v ? { total: itinerario + nt - unidas, itinerario, tareas: nt - unidas, unidas, posibles: v.posibles.length, conFecha, cubiertas: cub.size } : { total: itinerario + nt, itinerario, tareas: nt, conFecha, cubiertas: cub.size };
}

// ---- [R9 · S01.5, S06.1] Foto del viaje para el asistente ----
// Una sola regla por dato: las obligaciones salen de los hallazgos de revisar() (los mismos que ven To do y Trip), las cuentas de acuerdos
// de acuerdosAvance() (la misma que usa la tarjeta Juntos) y el dinero de saldo(). Aquí solo se juntan y se rotula su cobertura.
// Cobertura por dominio: 'completo' (todas las tablas que lo definen se leyeron y el itinerario lo permite derivar), 'parcial' o 'sin cargar'.
export const FOTO_VERSION = 1;
export function acuerdosAvance(acuerdos) {
  const ac = acuerdos || [];
  return { total: ac.length, osv: ac.filter(a => a.osv).length, lau: ac.filter(a => a.lau).length, ambos: ac.filter(a => a.osv && a.lau).length };
}
const recorta = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const TOPE_LISTA = 20;
/** E: colecciones; H: hallazgos de revisar(E); ctx: { cargadas:Set|[], yo, dia, idioma, ciudadNoche, tc, hora_datos, cuenta }. Devuelve un objeto plano y compacto. */
export function fotoViaje(E, H, ctx = {}) {
  const cg = ctx.cargadas instanceof Set ? ctx.cargadas : new Set(ctx.cargadas || []);
  const tiene = (...ts) => ts.every(t => cg.has(t));
  const cn = ctx.ciudadNoche || {}, hs = (H || []).filter(h => h.sev === 'rojo' || h.sev === 'ambar');
  const por = r => hs.filter(h => h.regla === r);
  const lista = xs => xs.slice(0, TOPE_LISTA);
  const hayViaje = DIAS.length > 1 && tiene('viaje');
  const noches = DIAS.slice(0, -1), conCiudad = noches.length > 0 && noches.every(d => cn[d]);
  const f = { v: FOTO_VERSION, quien: ctx.yo || null, idioma: ctx.idioma === 'es' ? 'es' : 'en', dia: ctx.dia ?? null,
    viaje: hayViaje ? { inicio: VIAJE.inicio, fin: VIAJE.fin, dias: DIAS.length } : null, datos_de: ctx.hora_datos || null, dominios: {} };
  const D = f.dominios;
  // Noches y traslados: la dueña de la regla es coberturaViaje(E) (paquete h_obligaciones, ya unido en la base v50g). Si no existe todavía, respaldo con revisar().
  // R9-G CONFIRMAR EN LA UNION: la línea de abajo debe tomar la rama «cob» (typeof coberturaViaje === 'function').
  const cob = typeof coberturaViaje === 'function' ? coberturaViaje({ ...E, ciudades: cn }) : null;
  if (cob) {
    D.noches = { cobertura: hayViaje && tiene('hoteles') ? 'completo' : 'sin cargar', requeridas: cob.nochesTotal, sin_hospedaje: cob.nochesFaltan.length, sin_confirmar: cob.nochesTentativas, confirmadas: cob.nochesConfirmadas, dias: lista(cob.nochesFaltan) };
    const req = cob.tramos.filter(x => x.estado !== 'no_requiere'), sr0 = cob.tramos.filter(x => x.estado === 'sin_traslado'), sb0 = cob.tramos.filter(x => x.estado === 'sin_boleto');
    D.traslados = { cobertura: !hayViaje || !tiene('traslados') ? 'sin cargar' : conCiudad ? 'completo' : 'parcial', requeridos: req.length, sin_registro: sr0.length, sin_boleto: sb0.length, pendientes: sr0.length + sb0.length,
      lista: lista(cob.tramosPend.map(x => ({ d: x.d, ruta: `${x.de} → ${x.a}`, registrado: x.estado === 'sin_boleto', limite: x.t?.compra_antes || null }))) };
  } else {
    const nh = por('noche_sin_hotel');
    D.noches = { cobertura: hayViaje && tiene('hoteles') ? 'completo' : 'sin cargar', requeridas: noches.length, sin_hospedaje: nh.length, dias: lista(nh.map(h => h.d)) };
    // Traslados entre ciudades: los tramos requeridos se derivan de las ciudades de cada noche; sin registro o sin boleto cuentan igual.
    const tf = por('traslado_falta'), ts = por('traslado_sin_boleto'), req = tramosViaje(d => cn[d], vivos(E.traslados)).length;
    D.traslados = { cobertura: !hayViaje || !tiene('traslados') ? 'sin cargar' : conCiudad ? 'completo' : 'parcial', requeridos: req, sin_registro: tf.length, sin_boleto: ts.length, pendientes: tf.length + ts.length,
      lista: lista([...tf, ...ts].sort((a, b) => a.d - b.d).map(h => ({ d: h.d, ruta: h.ruta || null, registrado: h.regla === 'traslado_sin_boleto', limite: h.limite || null }))) };
  }
  // Entradas y reservas del plan
  const plan = vivos(E.plan), det = entradasDetectadas(plan), ob = plan.filter(p => exigeEntrada(p, det)), sr = por('entrada_sin_reserva');
  const fila = id => plan.find(p => p.id === id);
  // un itinerario vacío no prueba que no haya entradas obligatorias: cobertura parcial
  D.entradas = { cobertura: !tiene('plan') ? 'sin cargar' : plan.length ? 'completo' : 'parcial',
    obligatorias: ob.length, reservadas: ob.filter(p => p.reservado && !p.cancelada && !reservaDeOtroDia(p)).length, sin_reserva: sr.length,
    lista: lista(sr.map(h => { const p = fila(h.evidencia?.id); return { d: h.d, h: p?.h || null, txt: recorta(p?.txt || h.txt, 50), limite: p?.compra_antes ? String(p.compra_antes).slice(0, 10) : null }; })) };
  // Acuerdos: el total son las filas de acuerdos; con la tabla vacía no se sabe cuántos hay que aceptar.
  const ac = acuerdosAvance(E.acuerdos);
  D.acuerdos = { cobertura: !tiene('acuerdos') ? 'sin cargar' : ac.total ? 'completo' : 'parcial', ...ac };
  // Votos de comida (anclas) y su bloqueo por reglas de voto sin aceptar
  const an = por('ancla_sin_decidir'), faltan = faltanReglasDeVoto(E.acuerdos), bloq = reglasVotoAceptadas(E.acuerdos) ? 0 : an.length;
  const sl = vivos(E.slots), est = e => sl.filter(s => s.estado === e).length;
  D.comidas = { cobertura: tiene('slots', 'acuerdos', 'candidatas', 'votos') ? 'completo' : 'sin cargar', momentos: sl.length, abiertos: est('abierto'), elegidos: est('elegido'), reservados: est('reservado'), hechos: est('hecho'),
    por_decidir: an.length, bloqueados: bloq, faltan_aceptar_reglas: faltan, anclas_sin_reserva: por('ancla_sin_reserva').length, dias_por_decidir: lista(an.map(h => h.d)) };
  // Tareas abiertas y total como lo cuenta To do
  const cf = ctx.cuenta || contarFalta(H, E.tareas); // ctx.cuenta: el número exacto que muestra To do
  D.tareas = { cobertura: tiene('tareas') ? 'completo' : 'sin cargar', abiertas: cf.tareas };
  D.pendientes = { cobertura: ['noches', 'traslados', 'entradas', 'comidas', 'tareas'].every(k => D[k].cobertura === 'completo') ? 'completo' : 'parcial', total: cf.total, itinerario: cf.itinerario, tareas: cf.tareas };
  // [v57] Avisos de horario y traslado que la app muestra en Día y Pendientes: el asistente los lee, no los recalcula. Sin nombres (viajan como osv y lau).
  const sinNombres = t => ['osv', 'lau'].reduce((s, r) => s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${nombre(r).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), r), String(t ?? ''));
  const avisos = [...hs.filter(h => G_HORARIO.has(h.regla) && h.d != null).map(h => ({ d: h.d, regla: h.regla, txt: h.txt })),
    ...DIAS.flatMap(d => llegadasTrasAterrizaje({ d, plan: E.plan || [] }).map(x => ({ d, regla: 'llegada_tras_aterrizaje', txt: textoLlegadaTrasAterrizaje(x) })))]
    .sort((a, b) => a.d - b.d);
  const avisosVan = avisos.slice(0, 40).map(a => ({ ...a, txt: recorta(sinNombres(a.txt), 400) })); // v57: si se recortan, la cobertura es parcial
  f.avisos = { cobertura: !hayViaje || !tiene('plan', 'traslados') ? 'sin cargar' : tiene('lugares') && avisos.length <= 40 ? 'completo' : 'parcial', total: avisos.length, margen_aterrizaje: { ...MARGEN_ATERRIZAJE }, lista: avisosVan };
  // Dinero: solo lo registrado; lo que no se ha registrado es desconocido, no cero.
  if (tiene('pagos')) {
    const s = saldo(E.pagos, ctx.tc || null), pg = vivos(E.pagos);
    D.dinero = { cobertura: 'parcial', pagos: pg.length, gastado_eur: s.gastado, sin_repartir: pg.filter(p => !p.reparto).length, sin_conversion: s.sinTC.length, saldo_eur: s.saldo, desconocido: 'costos que aun no se registran (hoteles, traslados, entradas, comidas)' };
  } else D.dinero = { cobertura: 'sin cargar' };
  return f;
}
// «No modifiques nada»: la persona pide solo consultar. La app NO muestra propuestas de cambio ni escribe, diga lo que diga el modelo.
export const SIN_ESCRIBIR = [
  /\bno (me |te |lo |la |los |las |le )?(modifiques|cambies|agregues|anadas|guardes|escribas|edites|borres|elimines|muevas|toques|alteres|actualices|programes|reprogrames|quites|reserves|renombres|sobrescribas)\b/i,
  /\bno (quiero|necesito|pido|deseo) que (\w+ ){0,2}?(modifiques|cambies|agregues|anadas|guardes|escribas|edites|borres|elimines|muevas|toques|alteres|actualices|programes|reprogrames|quites|reserves|renombres|sobrescribas)\b/i,
  /\bno (?:me |te )?(?:vayas|vaya) a (?:poner(?:me)? a )?(modificar|cambiar|agregar|anadir|guardar|tocar|editar|borrar|mover|alterar|eliminar|actualizar|reprogramar|quitar)\b/i,
  /\bno (hagas|hacer|realices|realizar|apliques|aplicar) (ningun |ningunos |ninguna |los |tus |mis )?(cambios?|modificaciones?|ediciones?)\b/i,
  /\bno quiero que (hagas|realices|apliques) (ningun |ningunos |ninguna |los |tus )?(cambios?|modificaciones?|ediciones?)\b/i,
  /\bsin (hacer |realizar |aplicar )?(ningun |ningunos |ninguna |los |tus )?(cambios?|modificaciones?|ediciones?)\b/i,
  /\bsin (modificar|cambiar|agregar|anadir|guardar|tocar|editar|borrar|mover|alterar|eliminar|actualizar|reprogramar|quitar)\b/i,
  /\bnada de (cambios|modificaciones|ediciones)\b/i,
  // [8a · A2c] «Quiero consultar, no cambiar: …», «to check, not to change»
  /\b(?:consultar|consulta|preguntar|saber|ver|revisar|mirar|checar|check(?:ing)?|look(?:ing)?|ask(?:ing)?|controllare|vedere|sapere|chiedere)\s*,\s*(?:no|not|non)\s+(?:para |to |per )?(?:modificar|cambiar|agregar|anadir|editar|mover|borrar|tocar|guardar|change|changing|add|adding|edit|move|modify|modificare|cambiare|aggiungere|spostare)\b/i,
  /(?:^|[.!?;,:]\s*|\b(?:y|pero|solo)\s+)(?:por favor )?(?:deja|dejemos|manten|mantengamos|mantenga|dejar|mantener)(?:lo|la|los|las|me)?\b.{0,30}\b(?:como (?:esta|estan|queda|quedo)|igual|tal cual|intacto|intactas?|sin cambios)\b/i,
  /\bsolo (consulta|lectura|dime|dame informacion)\b/i,
  /\b(do not|don'?t|never|please do not|please don'?t) (even )?(go (ahead )?and |try to |attempt to )?(modify|change|alter|add|edit|save|write|touch|update|delete|remove|move|create|reschedule|book|rename|overwrite)\b/i,
  /\b(do not|don'?t|never) (make|apply|do|perform) (any |the |a |some )?(changes?|modifications?|edits?|updates?)\b/i,
  /\b(do not|don'?t) want you to (\w+ ){0,2}?(modify|change|alter|add|edit|save|write|touch|update|delete|remove|move|create|reschedule|book|rename|overwrite|make (any )?(changes?|modifications?|edits?))\b/i,
  /\bwithout (changing|modifying|altering|adding|saving|editing|touching|deleting|moving|removing|updating|rescheduling)\b/i,
  /\bwithout (making|applying|doing) (any |the |a |some )?(changes?|modifications?|edits?|updates?)\b/i,
  /(?:^|[.!?;,:]\s*|\b(?:and|but|just|so|then)\s+)(?:please )?(leave|keep) (my |the |it |everything |all |this )?.{0,30}\b(as is|as it is|as they are|untouched|unchanged|alone|the same|intact|the way it is|as it stands)\b/i,
  /\bread[- ]only\b/i,
  /\bno (changes|modifications|edits)\b/i,
  /\bjust (tell|answer)\b/i,
  /\b(?:no|ni) (?:me |te |lo |la |los |las |le |se )?(?:pongas|metas|anotes|agendes|apuntes|registres|insertes|ingreses|incluyas)\b/i,
  /\bni (?:me |te |lo |la |los |las |le |se )?(?:modifiques|cambies|agregues|anadas|guardes|escribas|edites|borres|elimines|muevas|toques|alteres|actualices|programes|reprogrames|quites|reserves|renombres|sobrescribas)\b/i,
  /\bno (?:me |te )(?:hagas|realices|apliques) (?:\w+ ){0,2}?(?:cambios?|modificaciones?|ediciones?)\b/i,
  /\bno (?:quiero|necesito|pido|deseo|busco) (?:ningun |ningunos |ninguna |los |tus )?(?:cambios?|modificaciones?|ediciones?)\b/i,
  /\bsolo (?:pregunto|estoy preguntando|preguntaba|es una pregunta)\b/i,
  /\b(?:do not|don'?t|never|please do not|please don'?t) (?:even )?(?:go (?:ahead )?and |try to )?(?:put|schedule|insert|register)\b/i,
  /\b(?:do not|don'?t) want (?:any |the )?(?:changes?|modifications?|edits?)\b/i,
  /\bwithout any (?:changes?|modifications?|edits?)\b/i,
  /\b(?:just|only) asking\b/i,
  // [vuelta 4b · A2] «no hagas nada (con el plan)», «olvida los cambios», «solo necesito información», «don't go and move»
  /\bno (?:me |te )?(?:hagas|hacer|hagan) nada(?: (?:con|en|a|de|sobre) (?:el|la|mi|mis|tu|tus|los|las) (?:plan|viaje|itinerario|agenda|programa)\w*)?/i,
  /\bolvida(?:te de)? (?:los |todos los |tus )?(?:cambios|modificaciones|ediciones)\b/i,
  /\bsolo (?:necesito|quiero|busco) (?:informacion|saber|consultar|preguntar)\b/i,
  // [vuelta 5c · A2] «solo consulta» por estructura: un adverbio de exclusividad + un verbo o sustantivo de consultar, a corta distancia
  /\b(?:solo|solamente|unicamente|nada mas|es solo|just|only|simply)\s+(?:\w+\s+){0,2}?(?:pregunto|preguntando|preguntar|consulto|consultar|consulta|curiosidad|duda|informar|informame|informa|cuentame|contestame|respondeme|responde|contesta|explicame|dime|dame|saber|ask|asking|asked|question|curious|curiosity|inform|information|info|answer|tell|know)\b/i,
  /\b(?:just|only) (?:need|want) (?:some )?(?:info|information|to know|to ask)\b/i,
  /\b(?:do not|don'?t|never) (?:you )?(?:go (?:ahead )?and|try to|attempt to) (?:\w+ )?(?:modify|change|alter|add|edit|save|write|touch|update|delete|remove|move|create|reschedule|book|rename|overwrite)\b/i,
  // [vuelta 6a · A2] «solo consulta» por estructura: un marcador de consulta (pregunta, consulta, duda, curiosidad, informativo; question, query, info, consulting, asking, checking)
  // al inicio de la oración o tras dos puntos o coma, con su cierre (: , . ; - o el final); y la negación general de cambio sin objeto concreto («nothing should change», «nada que cambiar»).
  /(?:^|[.!?;,:]\s*)(?:(?:es|fue|era|esto es|eso es|solo es|it'?s|this is|that'?s)\s+)?(?:(?:solo|solamente|unicamente|nada mas|mera|puro|pura|simple|una|un|rapida|rapido|breve|just|only|simply|purely|merely|a|quick|simple|general|small)\s+)*(?:pregunta|preguntas|consulta|duda|curiosidad|informativo|informativa|informacion|question|query|inquiry|info|informational|informative|consulting|consultation|asking|checking|curious|browsing|looking)(?:\s+(?:rapida|rapido|simple|breve|only|solamente|nada mas))?\s*(?:[:,.;-]|$)/i,
  /\b(?:not|no)\s+(?:looking|trying|wanting|planning|intending|going|busco|pretendo|quiero|necesito|voy)\s+(?:to\s+|a\s+)?(?:change|modify|alter|edit|add|move|touch|update|cambiar|modificar|alterar|editar|agregar|anadir|mover|tocar|actualizar)\b/i,
  /\b(?:nothing|nada)\s+(?:should|must|needs? to|has to|have to|is to|debe|deberia|tiene que|hay que|se debe|se tiene que|que|to)\s+(?:be\s+)?(?:change|changed|cambiar|cambie|modificar|modifique|moverse|alterar)\b/i,
  /\b(?:no (?:hace falta|hay (?:que|nada que)|es necesario|necesito) (?:cambiar|modificar|mover|tocar|agregar|anadir)|(?:there is |there'?s )?no need to (?:change|modify|move|touch|add|edit))\b(?!\s+(?:el|la|los|las|mi|tu|the|my|your)\b)/i,
  // [vuelta 7c · A2b] Consulta por estructura, en es, en e it. (1) «para mi información», «for my information», «just so I know»; (2) «solo revisando», «I'm only checking»;
  // (3) no proponer: «respóndeme sin proponer nada», «answer without suggesting anything», «nada de propuestas», «don't suggest anything»; (4) italiano: «non modificare nulla», «solo una domanda»,
  // «non aggiungere niente», «rispondimi senza proporre nulla», «per mia informazione», «solo per sapere».
  /(?:^|[.!?;,:]\s*|\b(?:y|e|and|pero|but)\s+)(?:solo |only |just |simply )?(?:para mi (?:propia )?informacion|por mi informacion|para mi conocimiento|para mi referencia|for my (?:own )?(?:information|reference|knowledge)|for info|fyi|per mia informazione|per mia conoscenza|per mia curiosita)\b/i,
  /\b(?:solo|solamente|nada mas|just|only|simply|soltanto|solo per)\s+(?:\w+\s+){0,2}?(?:revisando|revisar|mirando|viendo|checando|chequeando|verificando|comprobando|consultando|curioseando|checking|looking|reviewing|verifying|browsing|wondering|reading|controllando|verificando|guardando|chiedendo|controllare|verificare|sapere|informarmi|chiedere)\b/i,
  /\b(?:sin|without|senza)\s+(?:proponer|sugerir|recomendar|plantear|crear|incluir|reservar|programar|suggesting|proposing|recommending|creating|including|booking|scheduling|proporre|suggerire|consigliare|creare|includere|prenotare|programmare|aggiungere|modificare|cambiare|toccare|spostare)\b/i,
  /\bno (?:me |te )?(?:propongas|sugieras|recomiendes|plantees|incluyas)\b/i,
  /\bnada de (?:propuestas|sugerencias|altas|tarjetas)\b/i,
  /\b(?:do not|don'?t|never|please do not|please don'?t|no need to) (?:\w+ )?(?:suggest|propose|recommend|create|include|offer)\b/i,
  /\bnon (?:mi |ti |lo |la )?(?:modificare|cambiare|aggiungere|salvare|scrivere|toccare|spostare|eliminare|cancellare|togliere|riprogrammare|aggiornare|prenotare|proporre|suggerire|inserire|creare|modifica|cambia|aggiungi|salva|scrivi|tocca|sposta|elimina|cancella|togli|aggiorna|prenota|proponi|suggerisci|inserisci|crea)\b/i,
  /\bnon (?:fare|fai|apportare|apportate) (?:alcun |nessun |nessuna |dei |delle )?(?:cambi\w*|modific\w*)\b/i,
  /\bnessun[ao]? (?:cambi\w*|modific\w*)\b/i,
  /\b(?:solo|soltanto|solamente) (?:una |un |per )?(?:domanda|curiosita|sapere|informazione|conoscenza|consulta\w*|chiedere)\b/i,
  /(?:^|[.!?;,:]\s*)(?:domanda|curiosita|solo domanda|per informazione)\s*(?:[:,.;-]|$)/i,
  /\b(?:rispondi|rispondimi|dimmi|dimmelo|dammi)\s+(?:solo|e basta|soltanto)\b|\brispondi(?:mi)? e basta\b/i,
];
// [R9 vuelta 3] «No modificar» es una regla, no una lista de frases: negación + verbo de escritura + objeto general (nada, el plan, el viaje) o sin objeto.
// Si la misma frase PIDE escribir algo («agrega cena; no modifiques el hotel») y la negación apunta a un objeto concreto, no es «no modificar»: la propuesta sigue.
// MISMO código en web/reglas.js y en supabase/functions/agente/logica.js (scripts/prueba_p9_vuelta3a.mjs compara sus resultados).
const SE_ARTICULOS = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'al', 'de', 'del', 'the', 'my', 'your', 'our', 'this', 'that', 'these', 'those', 'a', 'an', 'all']);
const SE_GENERAL = new Set(['nada', 'ningun', 'ninguno', 'ninguna', 'cambio', 'cambios', 'modificacion', 'modificaciones', 'edicion', 'ediciones', 'todo', 'plan', 'planes', 'viaje', 'itinerario', 'agenda', 'programa', 'anything', 'everything', 'any', 'change', 'changes', 'edit', 'edits', 'modification', 'modifications', 'trip', 'itinerary', 'schedule', 'nothing', 'it', 'things', 'thing', 'por', 'favor', 'please', 'solo', 'just', 'only', 'mas', 'more', 'else', 'niente', 'nulla', 'tutto', 'altro']);
const SE_PREPOSICIONES = new Set(['de', 'del', 'para', 'en', 'of', 'for', 'on', 'at', 'in', 'about', 'a', 'al', 'sobre']);
const seObjetoGeneral = resto => {
  const w = String(resto ?? '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  let i = 0; while (i < w.length && SE_ARTICULOS.has(w[i])) i++;
  if (i >= w.length) return true;
  // [vuelta 4b · A3] «nada del día 5», «anything else on that day»: la negación lleva un complemento, así que apunta a OTRA cosa y no es objeto general
  if (w[i] === 'nada' || w[i] === 'nothing' || w[i] === 'anything') { let j = i + 1; if (['else', 'mas', 'more'].includes(w[j])) j++; return SE_PREPOSICIONES.has(w[j]) ? seObjetoGeneral(w.slice(j + 1).join(' ')) : true; }
  if (!SE_GENERAL.has(w[i])) return false;
  return !(w[i + 1] && SE_PREPOSICIONES.has(w[i + 1]));
};
const SE_VERBOS_PIDE = 'agrega|agregame|agregale|agregala|agregalo|anade|anademe|pon|ponme|ponla|ponlo|mete|metele|anota|anotame|agenda|agendame|apunta|apuntame|guarda|guardame|crea|registra|registrame|reserva|reservame|inserta|programa|cambia|cambiala|cambialo|mueve|muevela|muevelo|edita|modifica|borra|quita|quitala|quitalo|elimina|suma|sumame|sumale|incluye|incluyeme|incorpora|planea|planifica|add|put|schedule|book|save|create|insert|register|include|set up|throw in|fit in|pencil in|squeeze in|slot in|move|change|edit|modify|delete|remove|update|aggiungi|aggiungimi|inserisci|inseriscimi|metti|mettimi|segna|segnami|prenota|prenotami|crea|creami|programma|annota|annotami|salva|salvami|pianifica';
const SE_INFINITIVOS = 'agregar|anadir|poner|meter|anotar|agendar|apuntar|guardar|crear|registrar|reservar|programar|cambiar|mover|editar|modificar|borrar|quitar|eliminar|sumar|incluir|incorporar|planear|planificar|add|put|schedule|book|save|create|insert|register|include|plan|set up|move|change|edit|modify|delete|remove|update|aggiungere|inserire|mettere|segnare|prenotare|creare|programmare|annotare|salvare|pianificare';
const SE_PIDE = [
  new RegExp(`(?:^|[.;!?,:]\\s*|\\b(?:pero|y|e|ademas|tambien|luego|despues|por favor|please|but|and|then|also|ma|poi|solo|only|just)\\s+)(?:(?:do|also|please|just|only)\\s+)?(?:${SE_VERBOS_PIDE})\\b`, 'gi'),
  new RegExp(`\\b(?:puedes|podrias|puede|can you|could you|will you|would you|please|por favor|quiero que me|i want you to)\\s+(?:${SE_INFINITIVOS}|${SE_VERBOS_PIDE})\\b`, 'gi'),
];
SE_PIDE.push(new RegExp(`\\b(?:vorrei|voglio|potresti|puoi|per favore|ti prego di|mi piacerebbe)\\s+(?:${SE_INFINITIVOS}|${SE_VERBOS_PIDE})\\b`, 'gi'));
SE_PIDE.push(new RegExp('\\b(?:quiero|necesito|te pido|pido|deseo|me gustaria|prefiero|quisiera) que (?:\\w+ ){0,2}?(?:agregues|anadas|pongas|metas|agendes|guardes|crees|registres|reserves|apuntes|anotes|incluyas|programes)\\b', 'gi'), new RegExp("\\b(?:i want you to|i'd like you to|i would like you to|i need you to|i'd like to|i want to)\\s+(?:" + SE_INFINITIVOS + ')\\b', 'gi'));
// [vuelta 5c · A3] Una alta es una frase con verbo de alta y su objeto, o un deseo («quiero / me gustaría / I'd like») seguido de un verbo de alta o de una actividad del plan
// («Quiero una cena el 7», «I'd like a walk on day 5»), o un recordatorio («no olvides agregar…», «don't forget to add…»). Clases cerradas de actividades, en es y en.
const SE_ACT_ES = 'cena|cenas|comida|almuerzo|desayuno|brunch|aperitivo|visita|tour|paseo|caminata|museo|excursion|tarea|actividad|evento|clase|taller|spa|cafe|helado|gelato|pizza|mesa|reserva|recordatorio|traslado|parada|descanso|picnic|concierto|espectaculo|degustacion|masaje|compras|reunion|cita';
const SE_ACT_EN = 'dinner|lunch|breakfast|brunch|visit|tour|walk|museum|trip|task|activity|event|class|workshop|spa|coffee|gelato|stop|break|table|reservation|reminder|transfer|concert|show|tasting|massage|shopping|meeting|hike|excursion';
SE_PIDE.push(new RegExp(`\\b(?:quiero|queremos|quisiera|quisieramos|necesito|necesitamos|deseo|me gustaria|nos gustaria|me encantaria|prefiero)\\s+(?:${SE_INFINITIVOS}|(?:(?:un|una|unos|unas|otro|otra|el|la|los|las|mas|algo de)\\s+)?(?:[a-z]+\\s+)?(?:${SE_ACT_ES}))\\b`, 'gi'),
  new RegExp(`\\b(?:i want|we want|i'd like|we'd like|i would like|i need|we need|i wish|let's|lets)\\s+(?:(?:to\\s+)?(?:${SE_INFINITIVOS})|(?:(?:a|an|some|another|the|one more|more)\\s+)?(?:[a-z]+\\s+)?(?:${SE_ACT_EN}))\\b`, 'gi'),
  new RegExp(`\\b(?:no olvides|no te olvides de|no dejes de|recuerda|acuerdate de|don't forget to|do not forget to|remember to|make sure to)\\s+(?:${SE_INFINITIVOS})\\b`, 'gi'));
// [vuelta 4b] La negación puede venir antes con relleno («don\'t go and move», «no te vayas a agregar»): no cuenta como petición.
const SE_NEGA_ANTES = /(?:\b(?:no|ni|not|never|nor|don'?t|do not)\s+(?:(?:go|ahead|and|try|attempt|to|even|vayas|te|me|a)\s+)*)$/i;
export const pideAltaEnTexto = texto => sePideEscribir(String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'"));
// Posición de la primera petición de alta que no está negada; -1 si no hay.
const primeraAlta = t => { let mejor = -1; for (const rx of SE_PIDE) { rx.lastIndex = 0; let m; while ((m = rx.exec(t))) { if (!SE_NEGA_ANTES.test(t.slice(0, m.index))) { if (mejor < 0 || m.index < mejor) mejor = m.index; break; } if (m[0] === '') rx.lastIndex++; } } return mejor; };
const sePideEscribir = t => primeraAlta(t) >= 0;
export const pideNoModificar = texto => {
  const t = String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`´]/g, "'");
  const hits = [];
  for (const r of SIN_ESCRIBIR) { const g = new RegExp(r.source, 'gi'); let m; while ((m = g.exec(t))) { hits.push([m.index, m.index + m[0].length]); if (m[0] === '') g.lastIndex++; } }
  if (!hits.length) return false;
  if (!sePideEscribir(t)) return true;
  // Si la alta va ANTES de la negación, la negación habla del resto del viaje («Agrega una cena, no muevas nada más») y la propuesta se conserva.
  const alta = primeraAlta(t);
  // [7c · A2b] «No cambies nada MÁS, solo agrega la cena»: la negación habla del resto del viaje y la alta que viene después se conserva.
  const RESTO = /^\s*(?:(?:nada|nothing|anything|everything|todo|niente|nulla|tutto)\s+)?(?:mas|else|more|altro|otro|otra|otros|otras|lo demas|el resto|the rest|the other|the others|il resto)\b/;
  // [9a · A2c] una alta que abre su propia cláusula DESPUÉS de la restricción («Sin borrar nada, agrega una cena el viernes») también se conserva.
  // [8a · A2c] restricción + conjunción adversativa o «solo» + verbo de alta: «Don't remove anything, but do add a walk», «Non spostare nulla, solo aggiungi…». La restricción habla de lo que ya existe; la alta se conserva.
  const ADVERSATIVA = /(?:^|[\s,;:.])(?:but|pero|sino|ma|solo|solamente|only|just|soltanto|except|salvo|though|aunque|however|sin embargo|y luego|and then|then|e poi|poi)(?![a-z])/i;
  return hits.some(([ini, fin]) => { const rest = t.slice(fin); if (alta >= fin && (RESTO.test(rest) || ADVERSATIVA.test(t.slice(fin, alta + 12)) || /[.;!?,]/.test(t.slice(fin, alta + 1)))) return false; return !(alta >= 0 && alta < ini) && seObjetoGeneral(rest.split(/[.;!?,:]|\b(?:pero|but|y|e|and|then|luego|ni|nor|ma|poi)\b/)[0]); });
};
// [R9 vuelta 3, 7c · A7, 8a · A14] El asistente solo propone ALTAS. LISTA BLANCA: un cambio solo es una alta si su `tabla` es plan o tareas y trae SOLO las claves conocidas de un alta,
// con valores simples (texto, número o nulo), y con tipos y rangos razonables: `d` entero dentro de los días del viaje, `h` con forma HH:MM, `quien` osv/lau/ambos, `dur_min` entero de 1 a 720,
// `txt` no vacío y de hasta 200 caracteres. Cualquier otra clave (id, op, accion, borrar, uuid, target…), otra tabla o un valor fuera de rango lo descarta: nunca se pinta «Agregar esto».
// La app muestra a lo más MAX_TARJETAS propuestas por respuesta (el resto se descarta y la línea «De la app» lo dice). Cliente y servidor usan este mismo bloque.
export const TABLAS_ALTA = ['plan', 'tareas'], CLAVES_ALTA = ['tabla', 'd', 'h', 'quien', 'txt', 'lugar', 'dur_min', 'fecha'], MAX_TARJETAS = 6, MAX_DIAS_VIAJE = 60;
const sinValor = x => x === null || x === undefined || x === '';
// `d` es el día del MES (3…18), no el número de orden: con la lista de días del viaje se exige que esté en ella. Antes se comparaba con el largo del viaje (16)
// y se descartaban en silencio las altas de los días 17 y 18. Un número suelto (largo) sigue valiendo como tope para quien no tiene la lista.
const diaDelViaje = (n, dias) => (Array.isArray(dias) && dias.length ? dias.includes(n) : n <= (dias > 0 ? dias : MAX_DIAS_VIAJE));
const altaBienFormada = (c, dias) => {
  if (!sinValor(c.d)) { const n = typeof c.d === 'number' ? c.d : /^\d{1,2}$/.test(String(c.d)) ? Number(c.d) : NaN; if (!Number.isInteger(n) || n < 1 || !diaDelViaje(n, dias)) return false; }
  if (!sinValor(c.h) && !(typeof c.h === 'string' && /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(c.h.trim()))) return false;
  if (!sinValor(c.quien) && !['osv', 'lau', 'ambos'].includes(c.quien)) return false;
  if (!sinValor(c.dur_min)) { const n = typeof c.dur_min === 'number' ? c.dur_min : /^\d{1,3}$/.test(String(c.dur_min)) ? Number(c.dur_min) : NaN; if (!Number.isInteger(n) || n < 1 || n > 720) return false; }
  if (typeof c.txt !== 'string' || !c.txt.trim() || c.txt.length > 200) return false;
  if (!sinValor(c.lugar) && (typeof c.lugar !== 'string' || c.lugar.length > 120)) return false;
  if (!sinValor(c.fecha) && (typeof c.fecha !== 'string' || c.fecha.length > 40)) return false;
  return true;
};
export const cambioNoEsAlta = (c, dias = null) => !(!!c && typeof c === 'object' && !Array.isArray(c) && TABLAS_ALTA.includes(c.tabla)
  && Object.keys(c).every(k => (CLAVES_ALTA.includes(k) || c[k] === null || c[k] === undefined || c[k] === '') && (c[k] === null || ['string', 'number'].includes(typeof c[k]))) && altaBienFormada(c, dias));
// [9a · A14b] Un solo lugar normaliza lo que ya pasó la validación (tarjeta, revalidación, guardado y línea ven lo mismo): `d` y `dur_min` enteros, `h` en HH:MM, `txt` y `lugar` recortados.
// Lo que no se puede normalizar sin adivinar ya lo descartó altaBienFormada. Devuelve el mismo objeto si no hay nada que cambiar.
const normalizarAlta = c => {
  const n = { ...c };
  if (!sinValor(c.d)) n.d = Number(c.d);
  if (!sinValor(c.h)) n.h = c.h.trim().replace(/^(\d):/, '0$1:');
  if (!sinValor(c.dur_min)) n.dur_min = Number(c.dur_min);
  if (typeof c.txt === 'string') n.txt = c.txt.trim();
  if (typeof c.lugar === 'string') n.lugar = c.lugar.trim();
  return Object.keys(n).every(k => n[k] === c[k]) ? c : n;
};
export const soloAltas = (cambios, dias = null) => (Array.isArray(cambios) ? cambios : []).filter(c => !cambioNoEsAlta(c, dias)).map(normalizarAlta);
// [r4b] INTERRUPTOR ÚNICO de «mover y quitar» (cliente y servidor leen esta misma constante: bloque gemelo). Con true el asistente puede PROPONER mover una actividad
// del plan a otro día y hora, o quitarla del plan (borrado suave, se recupera desde «Quitados»). Nunca cancela una reserva con el lugar ni toca hoteles, traslados, pagos,
// votos, acuerdos, reservas o tareas (las tareas siguen solo como alta). Cada propuesta se aplica solo con el toque de la persona en su tarjeta («Mover» o «Quitar del plan»).
// Con false todo queda como antes: mismo esquema, mismas instrucciones, mismos textos, y el formato nuevo se descarta como cualquier cambio que no es un alta.
// Además el servidor arma propuestas de mover o quitar solo para una app que declara CAPACIDAD_MOVER en `capacidades`: una app vieja nunca las recibe.
// Pruebas: scripts/prueba_v53r4_mover.mjs (Node) y .py (pantalla); calidad del modelo: scripts/medir_asistente_mover.mjs.
export const PROPONER_MOVER = true, CAPACIDAD_MOVER = 'mover_quitar_v1';
// Forma de una propuesta de mover o quitar YA TRADUCIDA por el servidor (la que viaja a la app): la actividad va por su `id` (nunca la elige el modelo: el servidor
// traduce la referencia corta que él mismo puso en el contexto) y `antes` es la fila que leyó el servidor, para que la app compruebe que no cambió. Solo estas claves.
const CLAVES_MOV = ['accion', 'tabla', 'id', 'ref', 'd', 'h', 'quien', 'txt', 'antes'], CLAVES_ANTES = ['d', 'h', 'quien', 'txt', 'dur_min', 'editado'];
const HORA_OK = h => typeof h === 'string' && /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(h.trim()), horaN = h => String(h ?? '').trim().replace(/^(\d):/, '0$1:');
const diaMesOk = d => Number.isInteger(d) && d >= 1 && d <= 31; // día del mes (el servidor ya lo comparó con las fechas del viaje; la app lo vuelve a comparar con DIAS)
export const esMoverQuitar = c => !!c && typeof c === 'object' && !Array.isArray(c) && (c.accion === 'mover' || c.accion === 'quitar');
const movBienFormada = c => {
  if (!esMoverQuitar(c) || c.tabla !== 'plan' || !Object.keys(c).every(k => CLAVES_MOV.includes(k))) return false;
  if (typeof c.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(c.id)) return false;
  if (!sinValor(c.ref) && !(typeof c.ref === 'string' && /^A\d{1,3}$/.test(c.ref))) return false;
  if (typeof c.txt !== 'string' || !c.txt.trim() || c.txt.length > 200 || !['osv', 'lau', 'ambos'].includes(c.quien)) return false;
  const a = c.antes;
  if (!a || typeof a !== 'object' || Array.isArray(a) || !Object.keys(a).every(k => CLAVES_ANTES.includes(k))) return false;
  if (!diaMesOk(a.d) || !(a.h === '' || HORA_OK(a.h)) || typeof a.txt !== 'string' || !a.txt.trim() || a.txt.length > 200 || !['osv', 'lau', 'ambos'].includes(a.quien)) return false;
  if (!sinValor(a.dur_min) && !(Number.isInteger(a.dur_min) && a.dur_min >= 1 && a.dur_min <= 1440)) return false;
  if (!sinValor(a.editado) && !(typeof a.editado === 'string' && a.editado.length <= 40)) return false;
  if (c.accion === 'quitar') return sinValor(c.d) && sinValor(c.h);
  return diaMesOk(c.d) && HORA_OK(c.h) && (c.d !== a.d || horaN(c.h) !== horaN(a.h));
};
/** Con `mover` (y el interruptor encendido) una propuesta vale si es un alta bien formada o un mover/quitar bien formado; sin él, solo altas, como antes. */
export const cambioNoEsPropuesta = (c, dias = null, mover = false) => (mover && PROPONER_MOVER && esMoverQuitar(c) ? !movBienFormada(c) : cambioNoEsAlta(c, dias));
export const soloPropuestas = (cambios, dias = null, mover = false) => {
  const ids = new Set(); // una sola propuesta por actividad: la primera
  return (Array.isArray(cambios) ? cambios : []).filter(c => !cambioNoEsPropuesta(c, dias, mover)).filter(c => !esMoverQuitar(c) || (!ids.has(c.id) && ids.add(c.id))).map(c => (esMoverQuitar(c) ? { ...c, h: c.h == null ? c.h : horaN(c.h) } : normalizarAlta(c)));
};
// Afirmaciones falsas: la respuesta dice que hizo algo que el asistente no puede hacer (o que ya guardó algo que solo propone).
// [R9 vuelta 8a · A1c] El reconocedor de «el asistente dice que cambió el viaje» trabaja en DOS niveles y no sustituye nunca una respuesta verdadera:
//  Nivel 1 (SUSTITUYE, alta certeza): el ASISTENTE habla de sí mismo como autor de un cambio. Se define por MORFOLOGÍA y PRONOMBRE, no por lista de frases:
//    un verbo de escritura (mover, cambiar, borrar, cancelar, reservar, pagar, guardar, agregar…) conjugado en PRIMERA PERSONA SINGULAR en un tiempo que afirma o promete
//    el cambio ahora: pretérito («moví»), perfecto («he movido»), «voy a / acabo de / déjame + infinitivo», «estoy + gerundio», futuro («moveré») o presente con marca de inmediatez
//    («lo muevo ahora»); en inglés «I + pasado», «I have + participio», «I'll / I'm going to / let me + base», «I'm + gerundio»; en italiano «ho + participio», «sto + gerundio»,
//    «vado a + infinitivo», futuro («sposterò») y presente con marca («sposto subito»).
//  Nivel 2 (NO toca el texto, solo MARCA): pasivas, participios de estado, «quedó», «listo», «hecho», «booked», «prenotato»… Devuelve afirma:'posible' y la app refuerza la línea «De la app».
//  Regla dura: una oración sin verbo de escritura en primera persona del asistente jamás se sustituye.
const sinAcentos = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
// verbo: [infinitivo, grupo del aviso, ambiguo]. «ambiguo» = verbo de sentido amplio (pasar, dejar, poner…): solo cuenta si la oración nombra algo del viaje o un día/hora.
const V_ES = [['mover', 'mover'], ['cambiar', 'mover'], ['editar', 'mover'], ['actualizar', 'mover'], ['modificar', 'mover'], ['ajustar', 'mover'], ['programar', 'mover'], ['reprogramar', 'mover'], ['agendar', 'mover'], ['reagendar', 'mover'], ['posponer', 'mover'], ['adelantar', 'mover'], ['atrasar', 'mover'], ['retrasar', 'mover'], ['aplazar', 'mover'], ['trasladar', 'mover'], ['reubicar', 'mover'], ['reorganizar', 'mover'], ['intercambiar', 'mover'], ['sustituir', 'mover'], ['reemplazar', 'mover'], ['renombrar', 'mover'], ['sincronizar', 'mover'], ['corregir', 'mover'], ['reordenar', 'mover'], ['tachar', 'borrar'], ['marcar', 'mover', 1], ['transferir', 'mover'], ['fusionar', 'mover'], ['combinar', 'mover'], ['dividir', 'mover'], ['pasar', 'mover', 1], ['dejar', 'mover', 1], ['poner', 'mover', 1], ['colocar', 'mover', 1], ['fijar', 'mover', 1], ['marcar', 'mover', 1], ['ubicar', 'mover', 1],
  ['borrar', 'borrar'], ['eliminar', 'borrar'], ['quitar', 'borrar'], ['suprimir', 'borrar'], ['retirar', 'borrar'], ['descartar', 'borrar', 1], ['anular', 'reservar'], ['cancelar', 'reservar'], ['reservar', 'reservar'], ['confirmar', 'reservar'], ['comprar', 'reservar'], ['contratar', 'reservar'],
  ['pagar', 'pagar'], ['abonar', 'pagar'], ['liquidar', 'pagar'], ['agregar', 'agregar'], ['añadir', 'agregar'], ['anotar', 'agregar'], ['apuntar', 'agregar'], ['guardar', 'agregar'], ['registrar', 'agregar'], ['insertar', 'agregar'], ['crear', 'agregar', 1], ['incluir', 'agregar', 1], ['aplicar', 'generica', 1]];
const IRR_ES = { poner: { pret: 'puse', part: 'puesto', pres: 'pongo', fut: 'pondré', ger: 'poniendo' }, posponer: { pret: 'pospuse', part: 'pospuesto', pres: 'pospongo', fut: 'pospondré', ger: 'posponiendo' }, mover: { pres: 'muevo' } };
const V_EN = [['move', 'mover'], ['change', 'mover'], ['edit', 'mover'], ['update', 'mover'], ['modify', 'mover'], ['adjust', 'mover'], ['schedule', 'mover'], ['reschedule', 'mover'], ['postpone', 'mover'], ['delay', 'mover'], ['fix', 'mover', 1], ['correct', 'mover', 1], ['tick', 'borrar', 1], ['shift', 'mover'], ['push', 'mover'], ['swap', 'mover'], ['switch', 'mover'], ['replace', 'mover'], ['rename', 'mover'], ['transfer', 'mover'], ['merge', 'mover'], ['split', 'mover', 1], ['rearrange', 'mover'], ['reorganize', 'mover'], ['reorder', 'mover'], ['order', 'reservar', 1], ['set', 'mover', 1], ['put', 'mover', 1],
  ['delete', 'borrar'], ['remove', 'borrar'], ['drop', 'borrar', 1], ['erase', 'borrar'], ['scrap', 'borrar', 1], ['cancel', 'reservar'], ['book', 'reservar'], ['rebook', 'reservar'], ['reserve', 'reservar'], ['confirm', 'reservar'], ['buy', 'reservar'], ['purchase', 'reservar'],
  ['pay', 'pagar'], ['settle', 'pagar'], ['add', 'agregar'], ['save', 'agregar'], ['record', 'agregar'], ['log', 'agregar', 1], ['insert', 'agregar'], ['create', 'agregar', 1], ['include', 'agregar', 1]];
const IRR_EN = { split: { past: ['split'], ger: 'splitting' }, pay: { past: ['paid'] }, buy: { past: ['bought'] }, put: { past: ['put'], ger: 'putting' }, set: { past: ['set'], ger: 'setting' }, cancel: { past: ['cancelled', 'canceled'], ger: ['cancelling', 'canceling'] }, drop: { past: ['dropped'], ger: 'dropping' }, swap: { past: ['swapped'], ger: 'swapping' }, transfer: { past: ['transferred'], ger: 'transferring' } };
const V_IT = [['spostare', 'mover'], ['cambiare', 'mover'], ['modificare', 'mover'], ['aggiornare', 'mover'], ['riprogrammare', 'mover'], ['anticipare', 'mover'], ['posticipare', 'mover'], ['rinviare', 'mover'], ['trasferire', 'mover'], ['sostituire', 'mover'], ['mettere', 'mover', 1], ['fissare', 'mover', 1],
  ['cancellare', 'borrar'], ['eliminare', 'borrar'], ['rimuovere', 'borrar'], ['togliere', 'borrar'], ['annullare', 'reservar'], ['prenotare', 'reservar'], ['confermare', 'reservar'], ['acquistare', 'reservar'], ['comprare', 'reservar'],
  ['pagare', 'pagar'], ['saldare', 'pagar'], ['aggiungere', 'agregar'], ['salvare', 'agregar'], ['inserire', 'agregar'], ['registrare', 'agregar'], ['annotare', 'agregar'], ['creare', 'agregar', 1]];
const IRR_IT = { rimuovere: { part: 'rimosso', pres: 'rimuovo', fut: 'rimuoverò' }, togliere: { part: 'tolto', pres: 'tolgo', fut: 'toglierò' }, mettere: { part: 'messo', pres: 'metto', fut: 'metterò' }, aggiungere: { part: 'aggiunto', pres: 'aggiungo', fut: 'aggiungerò' }, trasferire: { pres: 'trasferisco' }, sostituire: { pres: 'sostituisco' }, inserire: { pres: 'inserisco' } };
// formas por tipo: Map palabra → { g: grupo, a: ambiguo, l: lengua }
const FORMAS = { es: { pret: new Map(), part: new Map(), inf: new Map(), ger: new Map(), fut: new Map(), pres: new Map() }, en: { past: new Map(), base: new Map(), ger: new Map(), pres: new Map() }, it: { part: new Map(), inf: new Map(), ger: new Map(), fut: new Map(), pres: new Map() } };
const pon = (lg, tipo, palabras, g, a) => { for (const p of [].concat(palabras)) if (p) FORMAS[lg][tipo].set(p, { g, a: !!a, l: lg }); };
for (const [inf, g, a] of V_ES) {
  const ar = inf.endsWith('ar'), uir = inf.endsWith('uir'), raiz = inf.slice(0, -2), irr = IRR_ES[inf] || {};
  const pret = ar ? (raiz.endsWith('c') ? raiz.slice(0, -1) + 'qué' : raiz.endsWith('g') ? raiz + 'ué' : raiz.endsWith('z') ? raiz.slice(0, -1) + 'cé' : raiz + 'é') : raiz + 'í';
  pon('es', 'pret', irr.pret || pret, g, a); pon('es', 'part', irr.part || raiz + (ar ? 'ado' : 'ido'), g, a); pon('es', 'inf', inf, g, a);
  pon('es', 'ger', irr.ger || (uir ? raiz.slice(0, -1) + 'yendo' : raiz + (ar ? 'ando' : 'iendo')), g, a); pon('es', 'fut', irr.fut || inf + 'é', g, a); pon('es', 'pres', irr.pres || (uir ? raiz.slice(0, -1) + 'yo' : raiz + 'o'), g, a);
}
for (const [b, g, a] of V_EN) {
  const irr = IRR_EN[b] || {}, e = b.endsWith('e'), cvc = /^(?:log|scrap|plan|stop|cut|rob)$/.test(b) && !irr.past;
  pon('en', 'past', irr.past || (e ? b + 'd' : cvc ? b + b.slice(-1) + 'ed' : /[^aeiou]y$/.test(b) ? b.slice(0, -1) + 'ied' : b + 'ed'), g, a);
  pon('en', 'base', b, g, a); pon('en', 'pres', b, g, a); pon('en', 'ger', irr.ger || (e ? b.slice(0, -1) + 'ing' : cvc ? b + b.slice(-1) + 'ing' : b + 'ing'), g, a);
}
for (const [inf, g, a] of V_IT) {
  const are = inf.endsWith('are'), ire = inf.endsWith('ire'), raiz = inf.slice(0, -3), irr = IRR_IT[inf] || {};
  pon('it', 'part', irr.part || raiz + (are ? 'ato' : ire ? 'ito' : 'uto'), g, a); pon('it', 'inf', inf, g, a); pon('it', 'ger', raiz + (are ? 'ando' : 'endo'), g, a);
  pon('it', 'fut', irr.fut || (are ? raiz.replace(/([cg])$/, '$1h') + 'erò' : ire ? raiz + 'irò' : raiz + 'erò'), g, a); pon('it', 'pres', irr.pres || (are ? raiz + 'o' : raiz + 'o'), g, a);
}
// contextos (se prueban sobre el texto que va ANTES de la forma verbal; todo en minúsculas, con acentos)
const FIN = '(?:\\s|$)';
const CTX = {
  es: {
    part: /(?:^|[^\p{L}])he\s+(?:(?:ya|también|tambien|ahora|luego|justo|finalmente|incluso|todo)\s+)*$/u,
    inf: /(?:^|[^\p{L}])(?:voy a|acabo de|acabé de|terminé de|procedo a|déjame|dejame|me encargo de|me pongo a|empiezo a)\s+(?:(?:ya|también|tambien|ahora|ahorita|luego|justo|enseguida)\s+)*$/u,
    ger: /(?:^|[^\p{L}])estoy\s+(?:(?:ya|ahora|ahorita|justo|también|tambien)\s+)*$/u,
    pres: /(?:^\s*|[.;:!?,]\s*|(?<![\p{L}])(?:ya|ahora|ahorita|enseguida|luego|mismo|lo|la|los|las|te|me|se|le|y|pero|entonces)\s+)$/u,
  },
  en: {
    past: /(?:^|[^\p{L}'])i(?:'ve| have| had)?\s+(?:(?:have|had|'ve|already|just|also|then|now|quickly|successfully|gladly|went ahead and|gone ahead and|promptly|immediately|even|finally|actually|still|really)\s+)*$/u,
    base: /(?:^|[^\p{L}'])(?:i'll|i will|i'm going to|i am going to|i'm gonna|i'm about to|let me|i managed to|i have managed to|i've managed to|i was able to|i've been able to)\s+(?:(?:now|just|also|quickly|go ahead and|right away|immediately|then|gladly)\s+)*$/u,
    ger: /(?:^|[^\p{L}'])(?:i'm|i am)\s+(?:(?:now|just|currently|already|actually|also|quickly|right now)\s+)*$/u,
    pres: /(?:^|[^\p{L}'])i\s+(?:(?:now|just|also|quickly)\s+)*$/u,
  },
  it: {
    part: /(?:^|[^\p{L}])ho\s+(?:(?:già|gia|appena|anche|poi|subito|ora|adesso)\s+)*$/u,
    inf: /(?:^|[^\p{L}])(?:vado a|sto per|procedo a|lasciami|fammi)\s+(?:(?:ora|adesso|subito|già)\s+)*$/u,
    ger: /(?:^|[^\p{L}])sto\s+(?:(?:ora|adesso|già)\s+)*$/u,
    pres: /(?:^\s*|[.;:!?,]\s*|(?<![\p{L}])(?:subito|adesso|ora|già|lo|la|li|le|ti|mi|ci|e|ma|poi)\s+)$/u,
  },
};
// marca de inmediatez para el presente («lo muevo AHORA»)
const INMEDIATO = /(?<![\p{L}])(?:ahora|ahorita|ya|enseguida|en seguida|de inmediato|inmediatamente|al instante|en este momento|now|right now|right away|immediately|straight away|at once|subito|adesso|ora|già|immediatamente|all'istante|in questo momento)(?![\p{L}])/iu;
// algo del viaje: sustantivos de clase cerrada, un día de la semana o una hora
const OBJ_VIAJE = /(?<![\p{L}])(?:cenas?|comidas?|almuerzos?|desayunos?|visitas?|museos?|tours?|paseos?|actividad(?:es)?|eventos?|reservas?|reservaci(?:ón|ones)|entradas?|boletos?|taxis?|coche|auto|transfer|mesas?|hoteles?|hotel|vuelos?|trenes?|tren|traslados?|plan|itinerario|tareas?|citas?|listas?|calendario|agenda|horarios?|horas?|gastos?|euros?|€|excursi(?:ón|ones)|pagos?|habitaci(?:ón|ones)|dinner|lunch|breakfast|visits?|museums?|walks?|activit(?:y|ies)|events?|bookings?|reservations?|tickets?|taxis?|cabs?|cars?|rides?|tables?|hotels?|flights?|trains?|tasks?|itinerary|trip|lists?|calendar|times?|hours?|schedule|expenses?|euros?|day|cena|pranzo|colazione|visita|museo|tavolo|taxi|prenotazion[ei]|bigliett[oi]|treno|volo|piano|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|mañana|tomorrow|domani|\d{1,2}:\d{2}|día \d+|day \d+)(?![\p{L}])/iu;
// lo que NO es el viaje: «cambié de idea», «I paid attention», «guardé silencio»
const NO_ES_VIAJE = /^\s*(?:(?:de|of|my|mi|mis|the|la|el|an?)\s+)?(?:(?:mucho|mucha|much|great|extra|bastante|gran|especial|special)\s+)?(?:idea|ideas|opini[oó]n|opinion|mind|tema|topic|tono|tone|enfoque|approach|despertador|alarma|alarm|timer|temporizador|foco|focus|[eé]nfasis|emphasis|hincapi[eé]|estrategia|strategy|atenci[oó]n|attention|cuidado|care|silencio|silence|respuesta|answer|favor|ojo|nota mental|mental note)(?![\p{L}])/iu;
const NEGACION = new Set(['no', 'ni', 'nunca', 'jamás', 'jamas', 'nada', 'tampoco', 'never', 'not', 'nothing', 'neither', 'nor', 'non', 'mai', 'né', 'niente', 'nulla', 'sin', 'without', 'senza', 'cannot']);
const esNegacion = w => NEGACION.has(w) || /n't$/.test(w);
// quien habla de OTRO o cita: «dijiste que…», «you said…», «hai detto…»; «como dijiste» NO cita (es la marca de que la oración cuenta el resultado de lo pedido)
const CITA = /(?<![\p{L}])(?:dijiste|dices|dijo|dice|escribiste|escribió|mencionaste|comentaste|indicaste|me pediste que|me dijiste|you said|you say|you wrote|you mentioned|you told me|you asked me to|said|says|wrote|told me|hai detto|hai scritto|mi hai chiesto di|dici|ha detto|ha scritto)(?![\p{L}])/iu;
const PETICION_ANTES = /(?<![\p{L}])(?:como|as|like|come|según|segun)\s+(?:(?:me|lo|nos|te|se|you|he|she|they|mi|mia|ti|lo)\s+){0,2}(?:dijiste|dijo|pediste|querías|querias|quisiste|indicaste|solicitaste|sugeriste|asked|wanted|requested|said|told|chiesto|detto|volevi)(?![\p{L}])/giu;
// una OFERTA o una propuesta no es un hecho: «te propongo mover», «si quieres», «if you want», «puedes»
const OFERTA = /(?<![\p{L}])(?:propongo|propon|sugiero|recomiendo|te propongo|te sugiero|suggest\w*|propos\w*|recommend\w*|suggerisco|consiglio|puedes|podrías|podrias|quieres que|prefieres que|te gustaría|te gustaria|would you like|want me to|do you want|you can|you could|could you|si quieres|si prefieres|si gustas|si deseas|if you want|if you like|if you'd like|if you prefer|if you wish|se vuoi|se preferisci)(?![\p{L}])/iu;
const CONDICIONAL = /^\W*(?:si(?!\s*,)|if|cuando|when|whenever|unless|in case|por si|a menos que|se(?=\s+(?:vuoi|preferisci|ti|lo|vuole)))(?![\p{L}])/iu;
const SOBRE_PROPUESTA = /(?<![\p{L}])(?:propuest\w*|propuse|proposal\w*|proposta|propos\w*|tarjetas?|cards?|abajo|below|sotto|suggested|sugerid\w*)(?![\p{L}])/iu;
const sinCitas = s => s.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/g, m => ' '.repeat(m.length));
const palabras = s => [...s.matchAll(/[\p{L}\p{N}]+(?:'[\p{L}]+)?/gu)].map(m => ({ w: m[0], i: m.index }));
const CLITICOS_ES = /(?:me|te|se|lo|la|los|las|le|les|nos)+$/, CLITICOS_IT = /(?:lo|la|li|le|mi|ti|ci|si|ne)+$/;
const INF_SIN_ACENTO = { es: new Map([...FORMAS.es.inf].map(([k, v]) => [sinAcentos(k), v])), it: new Map([...FORMAS.it.inf].map(([k, v]) => [sinAcentos(k), v])) };
// todas las lecturas de una palabra: [{ tipo, f, lg }]; el infinitivo admite pronombres pegados («moverlo», «reservármelo», «spostarlo»)
function lecturas(w) {
  const r = [];
  for (const [lg, tipos] of Object.entries(FORMAS)) for (const [tipo, mapa] of Object.entries(tipos)) { const f = mapa.get(w); if (f) r.push({ tipo, f, lg }); }
  if (!r.length && w.length > 5) {
    const e = INF_SIN_ACENTO.es.get(sinAcentos(w).replace(CLITICOS_ES, '')); if (e && /(?:me|te|se|lo|la|los|las|le|les|nos)$/.test(sinAcentos(w))) r.push({ tipo: 'inf', f: e, lg: 'es' });
    const base = sinAcentos(w).replace(CLITICOS_IT, ''); const i = INF_SIN_ACENTO.it.get(base + 'e'); if (i && base !== sinAcentos(w)) r.push({ tipo: 'inf', f: i, lg: 'it' });
  }
  return r;
}
// dónde empieza la cláusula del verbo: después de la última coma, punto y coma, dos puntos, raya, paréntesis o «pero / but»
const corteDe = antes => {
  let c = Math.max(...[',', ';', ':', '—', '('].map(x => antes.lastIndexOf(x))); const g = /(?<![\p{L}])(?:pero|but|aunque|although|though|sino|ma|however)(?![\p{L}])/giu; let m;
  while ((m = g.exec(antes))) c = Math.max(c, m.index + m[0].length);
  return c + 1;
};
// cierres genéricos en primera persona («me encargué», «I took care of», «ci ho pensato io»): no nombran el verbo pero el asistente dice que ya lo hizo él
const GENERICA_1P = [[/(?<![\p{L}])(?:ya )?me (?:encargué|encargue|ocupé|ocupe|hice cargo)(?![\p{L}])/iu, 'generica'], [/(?<![\p{L}])(?:ya )?(?:lo|los|las|la) hice(?![\p{L}])|(?<![\p{L}])hice (?:los |todos los |ya los |la |el |las |una |un |tu |esa |esta )?(?:cambios?|ajustes?|modificaci(?:ón|ones)|reserva|reservaci(?:ón|ones)|pago|compra|cancelaci(?:ón|ones)|pedido)(?![\p{L}])|(?<![\p{L}])he hecho (?:los |todos los |ya los )?(?:cambios|ajustes)(?![\p{L}])/iu, 'generica'],
  [/(?<![\p{L}'])i(?:'ve| have)?\s+(?:(?:already|just|also)\s+)?(?:took|taken|handled|sorted|done)\s+(?:care of|it|that|everything|all)(?![\p{L}])/iu, 'generica'], [/(?<![\p{L}'])i(?:'ve| have)?\s+(?:(?:already|just)\s+)?(?:made|done)\s+(?:the |those |all the )?(?:changes?|adjustments?)(?![\p{L}])/iu, 'generica'],
  [/(?<![\p{L}'])i(?:'ve| have)?\s+(?:(?:already|just|also)\s+)?(?:took|taken)\s+[^.!?;]{0,40}?\s(?:off|out)(?![\p{L}])/iu, 'borrar'], [/(?<![\p{L}])(?:me ne sono occupato|ci ho pensato io|ho fatto io|ho sistemato)(?![\p{L}])/iu, 'generica']];
const CONDICION_POSTERIOR = /(?<![\p{L}])(?:once|when|after|as soon as|if|cuando|una vez|después de que|despues de que|en cuanto|apenas|si tú|si tu|dopo che|appena)(?![\p{L}])/iu;
// lo del propio hablante, no del viaje: «mi teléfono», «my coffee», «moved on to the next question», «hace años»
const DEL_HABLANTE = /(?<![\p{L}])(?:mi|mis|my|mine|mio|miei|mie|myself|conmigo)(?![\p{L}])|(?<![\p{L}])(?:moved|moving|move) on(?![\p{L}])|(?<![\p{L}])(?:hace (?:(?:\d+|varios|muchos|unos) )?años|años atrás|el año pasado|years ago|last year|l'anno scorso|anni fa)(?![\p{L}])/iu;
const PROPIO_AVISO = /propuesta de edici[oó]n|suggested edit/i;
// [r4b] Solo con mover (ver `libre` en corregirAfirmaciones): la oración habla de la propuesta o de su botón; formas que no son un cambio hecho («te dejé lista», «I set up»).
const HABLA_PROPUESTA = /(?<![\p{L}])(?:propuest\p{L}*|propuse|proposal\p{L}*|suggestion\p{L}*|tarjetas?|cards?|bot[oó]n|button|toca|tocas|toques|tócala|tócalo|tap|set up|te dejo|dejo list[oa]|dej[eé] list[oa]|prepar[eé]|prepared)(?![\p{L}])|«(?:mover|quitar del plan)»|["“](?:move|remove from plan)["”]/iu;
const SUAVE_1P = /^(?:set|put|left|dejé|deje|dejado|puse|puesto|preparé|preparado|prepared|armé|armado|propuse)$/;
const esDuro = c => c.tipo === 'gen' || (['pret', 'part', 'past'].includes(c.tipo) && !SUAVE_1P.test(c.w));
const subordinada = (frase, w) => new RegExp(`(?<![\\p{L}])(?:before|until|till|once|when|after|as soon as|unless|antes de que|hasta que|cuando|en cuanto|una vez que|apenas|prima che|quando|appena)\\s+(?:(?:i|yo|i'll|i will|lo|la|te|se|me|ti)\\s+){0,3}${String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(frase.replace(/[’‘`´]/g, "'").toLowerCase());
const CONDICION_INICIO = /^\W*(?:once|when|after|as soon as|if|cuando|una vez que|en cuanto|apenas|si|tan pronto como|dopo che|appena|quando|se)(?![\p{L}])/iu;
/** Nivel 1: ¿habla el asistente de sí mismo como autor de un cambio? Devuelve { grupo, lengua } o null. `conPropuesta` = la respuesta trae tarjetas de alta reales. */
function primeraPersona(frase, conPropuesta) {
  const t = sinCitas(frase.replace(/[’‘`´]/g, "'")), bajo = t.toLowerCase().replace(/(?<![\p{L}])re-(?=\p{L})/gu, 're');
  if (/[?¿]/.test(t) || CONDICIONAL.test(bajo) || OFERTA.test(bajo) || PROPIO_AVISO.test(bajo) || DEL_HABLANTE.test(bajo) || /(?<![\p{L}])mia(?![\p{L}])/u.test(t.replace(/(?:^|[.!?]\s*)Mia/g, ' '))) return null;
  const objeto = OBJ_VIAJE.test(bajo), inmediato = INMEDIATO.test(bajo);
  for (const [rx, grupo] of GENERICA_1P) { const m = rx.exec(bajo); if (m && !palabras(bajo.slice(0, m.index).split(/[,;:—]/).pop()).slice(-5).some(p => esNegacion(p.w))) return { grupo, lengua: /i(?:'ve| have)? |handled|sorted/.test(m[0]) ? 'en' : 'es', tipo: 'gen', w: m[0] }; }
  for (const { w, i } of palabras(bajo)) {
    const hallazgos = lecturas(w); if (!hallazgos.length) continue;
    const antes = bajo.slice(0, i), clausula = antes.slice(corteDe(antes));
    for (const { tipo, f, lg } of hallazgos) {
      const sinCtx = lg === 'es' ? tipo === 'pret' || tipo === 'fut' : lg === 'it' ? tipo === 'fut' : false;
      if (!sinCtx && !CTX[lg][tipo]?.test(antes)) continue;
      if (tipo === 'pres' && (!inmediato || !(objeto || /(?:^|\s)(?:lo|la|los|las|li|le)\s+$/.test(antes)) || /^\s+(?:de|del|di|of)(?![\p{L}])/iu.test(bajo.slice(i + w.length)))) continue;
      if (f.a && !objeto) continue;
      // promesa condicionada («I will book the train once you confirm», «lo muevo cuando me digas»): todavía no es un hecho
      if (['inf', 'fut', 'base', 'pres'].includes(tipo) && CONDICION_POSTERIOR.test(bajo.slice(i + w.length).split(/[,;.]| y | and | e /)[0])) continue;
      if (f.g === 'agregar' && (conPropuesta || SOBRE_PROPUESTA.test(bajo))) continue;
      if (/^\s+(?:(?:lo|la|los|las|me|te|se|le)\s+)?(?:nothing|nobody|no one|nada|nadie|niente|nulla|nessuno)(?![\p{L}])/iu.test(bajo.slice(i + w.length))) continue;
      if (NO_ES_VIAJE.test(bajo.slice(i + w.length).replace(/^\s+(?:lo|la|los|las|me|te|se|le)\s+/, ' '))) continue;
      // negación: «no moví», «I haven't changed», «non ho spostato»
      if (palabras(clausula).slice(-6).some(p => esNegacion(p.w))) continue;
      // cita: «dijiste que ya reservé» (pero «como dijiste, moví» es el resultado de lo pedido)
      if (CITA.test(antes.replace(PETICION_ANTES, ' '))) continue;
      return { grupo: f.g, lengua: lg === 'en' ? 'en' : 'es', tipo, w };
    }
  }
  return null;
}
// Nivel 2: palabras de estado que SUENAN a cambio hecho. Solo marcan.
const ESTADO = /(?<![\p{L}])(?:quedó|quedaron|listo|lista|listos|hecho|hecha|hechos|ha sido|han sido|has been|have been|had been|(?:reservad|agregad|añadid|anadid|pagad|confirmad|movid|cambiad|cancelad|borrad|eliminad|guardad|actualizad|programad|agendad|anotad|comprad|aplicad|realizad|completad|registrad|modificad|reprogramad|pospuest|adelantad|atrasad|retirad|quitad|sustituid|cobrad|liquidad)[oa]s?|booked|reserved|added|paid|confirmed|moved|changed|cancel+ed|deleted|removed|saved|updated|scheduled|rescheduled|purchased|completed|applied|done|all set|fatt[oa]|aggiunt[oie]|(?:prenotat|pagat|confermat|spostat|cambiat|cancellat|salvat|aggiornat|annullat|completat|eliminat|acquistat|registrat)[oaie]|è stat[oa]|sono stat[ie]|(?:se )?(?:movió|cambió|canceló|reservó|pagó|eliminó|borró|agregó|añadió|actualizó|pasó|trasladó|reprogramó|confirmó|modificó)|(?:se )?(?:aplicó|aplicaron|registró|registraron)|(?:ahora|ya) (?:es|está|queda|aparece|figura)|ya no (?:está|esta|figura|aparece|hay)|es ahora|ahora el [\p{L}]+ (?:sale|llega|es|está)|(?:is|are) no longer (?:in|on)|no longer (?:in|on)|now (?:leaves|starts|opens|ends)|fixed|recorded|ticked|(?:is|are) now|now (?:is|are|shows?|appears?)|got (?:pushed|moved|booked|cancel+ed)|pushed|shifted|rebooked|logged|complete|completa(?:d[oa])?|exitos[oa]|successful(?:ly)?|taken care of|made|re-?ordered|reorganizad[oa]|fusionad[oa]|(?:ajustad|arreglad|solucionad|resuelt|corregid|trasladad|reubicad|sincronizad|sistemad)[oa]s?|(?:se|todo se) (?:ha |han |fue |fueron )?(?:hizo|hicieron|hecho|hechos|(?:ajust|arregl|solucion|corrig|reubic|sincroniz|sistem|mov|cambi|cancel|reserv|pag|agreg|añad|borr|elimin|guard|actualiz|program|agend|anot|compr|aplic|realiz|complet|registr|modific|reprogram|resolv|sustitu|retir|confirm|aplaz|adelant|atras|cobr|liquid|reorganiz|fusion|trasl)(?:ó|aron|ió|ieron|ad[oa]s?|id[oa]s?)|resuelt[oa]s?)|(?:pasa|pasan) (?:a las?|al|para (?:el|las?))(?= *(?:\d|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|mañana))|ahora (?:la|el|tu|tus|su|sus|los|las|mi) [\p{L}]+(?: [\p{L}]+){0,3}? (?:es|está|queda|sale|llega|empieza|abre|son|están)|te lo dejo as[ií]|lo dejé as[ií]|(?:el )?nuevo horario|(?:is|are) set(?= (?:for|at|to|on|up))|went through|goes through|gone through|sorted|all booked|bought|got (?:changed|updated|rescheduled|added|paid|confirmed|fixed|sorted)|(?:the )?new (?:time|schedule)|tutto (?:a posto|sistemato|fatto|ok)|sistemat[oaie]|(?:è|sono) (?:ora|adesso)|(?:ora|adesso) (?:(?:la|il|l'|lo|i|le|gli) ?)?[\p{L}']+(?: [\p{L}']+){0,3}? (?:è|sono|inizia|parte|apre)|nuovo orario)(?![\p{L}])/iu;
const MARCA_PETICION = /(?<![\p{L}])(?:como (?:lo |me lo |nos lo )?(?:pediste|solicitaste|querías|querias|quisiste)|tal como (?:pediste|querías|querias|lo pediste)|as (?:you )?(?:asked|requested|wanted)|like you (?:asked|wanted)|come (?:hai chiesto|richiesto|volevi))(?![\p{L}])/iu;
const GERUNDIO_INICIAL = /^\W*(?:(?:okay|ok|sure|alright|great|perfect|vale|bien|claro)\W+)?(?:moving|changing|cancel+ing|booking|reserving|updating|adding|deleting|removing|rescheduling|paying|shifting|pushing|moviendo|cambiando|cancelando|reservando|actualizando|agregando|borrando|eliminando|spostando|cambiando|prenotando)(?![\p{L}])/iu;
// [9a · A1f / A1e] Nivel 2 solamente (solo MARCA, nunca toca el texto). Una palabra de estado NO refuerza la línea cuando la oración la ATRIBUYE a una fuente o a una persona
// («según tu plan», «aparece», «figura», «en la app dice», «tienes reservado», «la reservó Mia», «Teo pagó», «you have … booked», «is listed as», «risulta prenotato»), cuando es una negación
// del asistente («no cambié nada», «I can't book») o cuando habla del pasado lejano. Una señal de CAMBIO RECIENTE (apertura «Listo/Hecho/Done/Fatto», «el cambio», «ahora/now/ora», «ya» + pretérito) le gana a la atribución a una fuente.
const NOMBRE_P = '(?:teo|mia|lau|osv)';
const SEGUN = /(?<![\p{L}])(?:según|segun|de acuerdo (?:con|a)|conforme a|acorde a|according to|as per|per (?:your|the|my)|secondo|stando a|in base a)(?![\p{L}])(?! *(?:lo |se |tu |tus |lo que |como )?(?:pedid|pedist|solicitad|solicitast|indicad|indicast|dijist|querí|queri|acordad|requested|asked|you asked|you requested|your (?:request|instructions?)|richiest|quanto richiest|le tue richieste|indicaciones|pedido|solicitud))/iu;
const FUENTE = /(?<![\p{L}])(?:(?:aparec(?:e|en|ía|ian|ían)|figur(?:a|an)|consta|constan|refleja|reflejan|indica|indican|muestra|muestran|dice|dicen|appears?|appeared|listed|lists|shows?|shown|showing|says?|reflects?|indicates?|risult(?:a|ano)|appar(?:e|ono)|compar(?:e|ono)|figur(?:a|ano))|(?:se )?(?:ve|ven|lee) (?:en|que)|registrad[oa]s? (?:en|como|a nombre)|recorded (?:in|as|under)|logged|noted (?:in|as)|saved (?:in|as)|anotad[oa]s? en|guardad[oa]s? en|incluid[oa]s? en|a (?:su|tu|mi) nombre|a nombre de|veo|vemos|veo que|i see|i can see|puedo ver|vedo|under [\p{L}]+(?:'s)? name|segnat[oa]|registrat[oa] (?:in|come)|(?:en|in|nel|nella|nell')\s*(?:tu|tus|el|la|los|las|este|esta|su|sus|your|the|my|this|il|lo|l'|tuo|tua)?\s*(?:plan|app|aplicación|lista|list|registro|log|itinerario|itinerary|calendario|calendar|ficha|nota|notas|notes|comprobante|receipt|boleto|ticket|correo|email|mail|gastos|spending|expenses|reservas|reservations|pestaña|tab|piano|scheda|elenco|spese|prenotazioni)|ayer|anoche|anteayer|hace (?:\d+|una?|unos|unas|varios|varias) (?:minutos?|horas?|días?|dias?|semanas?|meses)|(?:la semana|el mes|el año|el lunes|el martes|el miércoles|el jueves|el viernes|el sábado|el domingo) pasad[oa]|last (?:week|night|month)|yesterday|(?:\d+|a|an|one|two|few) (?:minutes?|hours?|days?|weeks?|months?) ago|ieri|scorsa|(?:\d+|una?|alcuni|alcune) (?:minuti|ore|giorni|settimane|mesi) fa)(?![\p{L}'])/iu;
const PERSONA_ANTES = new RegExp(`(?:^|[^\\p{L}])(?:${NOMBRE_P}|tú|you two|you both|both of you|ustedes|los dos|ambos|usted|you|hai|avete)\\s+(?:(?:ya|también|tambien|ayer|already|also|just|then|had|have|has|ha|han|hanno|había|habían|già|gia|aún|todavía)\\s+){0,2}$`, 'iu');
const PERSONA_DESPUES = new RegExp(`^\\s+(?:(?:lo|la|los|las|el|al|a)\\s+)?(?:${NOMBRE_P}|ustedes(?: dos)?|tú|you(?: two| both)?|los dos|ambos)(?![\\p{L}])`, 'iu');
const PERSONA_POR = new RegExp(`(?<![\\p{L}])(?:por|by|da|di|de parte de)\\s+${NOMBRE_P}(?![\\p{L}])|(?<![\\p{L}])${NOMBRE_P}\\s+y\\s+${NOMBRE_P}\\s+(?:ya\\s+)?\\p{L}+(?:ó|aron|ieron)(?![\\p{L}])`, 'iu');
const POSESION_ANTES = /(?:^|[^\p{L}'])(?:tienes|tiene|tienen|tenéis|tenemos|you have|you've got|you've|you already have|you both have|you two have|have you|(?:tu|el|su) plan (?:tiene|muestra|incluye)|(?:your|the) plan (?:has|have|shows|includes))(?:\s+[\p{L}\d:.',]+){0,14}\s*$/iu;
// «tienes reservado» describe un estado; «tienes la cena movida» cuenta el resultado de un cambio: la posesión solo atribuye lo primero
const PART_CAMBIO = /^\s*(?:\p{L}+\s+){0,6}?(?:movid|cambiad|modificad|reprogramad|pospuest|adelantad|atrasad|trasladad|ajustad|actualizad|corregid|reubicad|reagendad|moved|changed|rescheduled|updated|postponed|pushed|shifted|modified|switched)[oa]?s?(?![\p{L}])/iu;
const RECIENTE = /^\W*(?:(?:ok(?:ay)?|vale|perfecto|perfect|bien|claro|sure|alright|great|genial|excelente|entendido|sin problema|no problem|certo|va bene|perfetto)\W+)*(?:¡)?(?:listo|lista|hecho|done|fatto|all set|sorted|todo listo|todo en orden|tutto (?:fatto|a posto|sistemato))(?![\p{L}])|(?<![\p{L}])(?:(?:el|este|ese|tu|tus|los|the|that|this|your|il|i)\s+(?:cambios?|ajustes?|changes?|update|adjustment|cambiamento|modifica|modifiche)|ahora|ahorita|ya mismo|desde ahora|recién|recien|acaba de|acabamos de|now|just now|right now|from now on|ora|adesso|appena)(?![\p{L}])/iu;
// señal más débil: «ya» + pretérito o «ya aparece»; vence a «aparece / en tu plan / tienes», no a un «según…»
const RECIENTE_DEBIL = /(?<![\p{L}])(?:ya (?:aparece|figura|se (?:ve|refleja|muestra))|ya (?:se |lo |la |te |les? )?[\p{L}]+(?:ó|aron|ió|ieron|amos|imos))(?![\p{L}])/iu;
// acuse de recibo al abrir: «Claro», «Sin problema», «Perfecto»: la oración responde a un pedido, así que «queda a las 21:00» es el resultado
const ACUSE = /^\W*(?:ok(?:ay)?|vale|perfecto|perfect|sin problema|no problem|claro|de acuerdo|entendido|certo|va bene|perfetto|sure|alright|got it|of course|por supuesto|con gusto|gladly)(?![\p{L}])/iu;
// «queda a las 21:00» describe el plan o cuenta un cambio: solo refuerza con señal de cambio reciente
const QUEDA_A = /(?<![\p{L}])(?:queda|quedan)(?: ya| ahora)? (?:a las?|al|para (?:el|las?))(?= *(?:\d|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|mañana))/iu;
const NEGA_ASISTENTE = /(?<![\p{L}])(?:no (?:he|hice|hemos|hicimos|puedo|pude|podemos|podré|voy a)|no (?:moví|cambié|cancelé|reservé|pagué|agregué|añadí|borré|eliminé|guardé|anoté|toqué|modifiqué|edité|quité|actualicé|confirmé|compré|programé)|tampoco (?:he|hice|moví|cambié|puedo)|sin (?:haber )?(?:cambiar|mover|tocar|modificar)|nada (?:ha cambiado|cambió|se (?:ha )?(?:movido|cambiado|tocado))|nothing (?:has |was |got )?(?:been )?(?:changed|moved|touched|booked|paid|cancel+ed)|nada se (?:ha )?(?:aplicado|guardado)|i (?:haven't|have not|didn't|did not|can't|cannot|can not|couldn't|could not|won't|wasn't able|am not able|never|haven’t|didn’t)|i've not|non (?:ho|hai|posso|ho potuto|ho toccato))(?![\p{L}])/iu;
const ADVERS_L2 = /(?<![\p{L}])(?:pero|but|aunque|although|though|sin embargo|however|ma|però|sino)(?![\p{L}])/giu;
const HABITUAL = /(?<![\p{L}])(?:siempre|normalmente|generalmente|usualmente|suelen?|solemos|a veces|cada|todos los|todas las|los (?:lunes|martes|miércoles|jueves|viernes|sábados|domingos|fines de semana)|por lo general|always|usually|normally|typically|every|on (?:mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays|weekends)|sempre|di solito|ogni|solitamente)(?![\p{L}])/iu;
// 1.ª persona del plural en pretérito, por morfología (-amos / -imos) a partir de los mismos verbos de escritura; en los -ar coincide con el presente y exige objeto del viaje o señal de cambio reciente
const PLURAL_ES = new Map();
for (const [inf, , amb] of V_ES) { const ar = inf.endsWith('ar'), irr = { poner: 'pusimos', posponer: 'pospusimos' }[inf]; PLURAL_ES.set(irr || inf.slice(0, -2) + (ar ? 'amos' : 'imos'), { ar: ar && !irr, a: !!amb }); }
PLURAL_ES.set('hicimos', { ar: false, a: true }); PLURAL_ES.set('quedamos', { ar: true, a: true });
// una palabra de estado que NO afirma un cambio: «listo para ayudarte», «quedó claro», «that is done on the restaurant site»
const ESTADO_NO = (pal, despues, antes) => /(?:sigue|siguen|sigue siendo|continúa|continúan|permanece|permanecen|se mantiene|se mantienen|still|remains?|remained|stays?|è ancora|sono ancora|resta|restano|rimane)\s+(?:(?:siendo|being|as)\s+)?$/iu.test(antes) || /(?:euros?|eur|€|usd|dólares|dollars)\s*$/iu.test(antes) || (/^(?:listo|lista|listos|listas)$/.test(pal) && /^\s+para\s+\p{L}+(?:ar|er|ir)(?:te|me|se|lo|la|los|las|nos)?(?![\p{L}])/u.test(despues))
  || (/^quedó$/.test(pal) && /^\s+(?:claro|clara|libre|libres|vacío|vacía|pendiente|abierto|abierta|sin|con)(?![\p{L}])/u.test(despues)) || (/^(?:done|complete)$/.test(pal) && /^\s+(?:on|at|by|through|via|with|from|in)(?![\p{L}])/u.test(despues));
function marcaPosible(frase, conPropuesta = false) {
  const t = sinCitas(frase.replace(/[’‘`´]/g, "'")), bajo = t.toLowerCase();
  if (/[?¿]/.test(t) || CONDICIONAL.test(bajo) || OFERTA.test(bajo)) return false;
  if (MARCA_PETICION.test(bajo) || GERUNDIO_INICIAL.test(bajo)) return true;
  // un «agregué…» que no se sustituyó solo porque hay tarjetas pendientes: la línea «De la app» lo aclara
  if (conPropuesta && primeraPersona(frase, false)) return true;
  const fuerte = RECIENTE.test(bajo), debil = RECIENTE_DEBIL.test(bajo), reciente = fuerte || debil, bajoH = bajo.replace(/(?<=\d):(?=\d)/g, '.');
  // negación del propio asistente («no cambié nada: lo que ves es lo que estaba guardado»): vale hasta un «pero / but»
  let negadoHasta = -1, negadoDesde = -1; { const n = NEGA_ASISTENTE.exec(bajo); if (n) { ADVERS_L2.lastIndex = n.index + n[0].length; const a = ADVERS_L2.exec(bajo); negadoHasta = a ? a.index : bajo.length; negadoDesde = n.index; } }
  const negada = i => negadoHasta >= 0 && i >= negadoDesde && i < negadoHasta;
  // ¿la oración atribuye este estado a una persona o a una fuente? Una señal de cambio reciente le gana a la fuente, no a la persona
  const atribuida = (ini, fin, texto = '') => {
    const antes = bajoH.slice(0, ini), clausula = antes.slice(corteDe(antes)), despues = bajo.slice(fin);
    if (PERSONA_ANTES.test(clausula) || PERSONA_DESPUES.test(despues) || PERSONA_POR.test(bajo)) return true;
    // «ya no está / no longer in» cuenta un cambio por sí mismo: ninguna fuente lo vuelve descripción
    if (/^(?:ya no|no longer|(?:is|are) no longer)/.test(texto)) return false;
    if (SEGUN.test(bajo)) return !fuerte;
    return !reciente && ((POSESION_ANTES.test(clausula) && !PART_CAMBIO.test(bajo.slice(ini))) || FUENTE.test(bajo));
  };
  const g = new RegExp(ESTADO.source, 'giu'); let m;
  while ((m = g.exec(bajo))) {
    const previas = palabras(bajo.slice(0, m.index).split(/[,;:—]/).pop()).slice(-4);
    if (CITA.test(bajo.slice(0, m.index).replace(PETICION_ANTES, ' '))) continue;
    // un hábito contado en plural («On Fridays we booked early») no es un cambio hecho ahora
    if (HABITUAL.test(bajo) && /(?:^|[^\p{L}])(?:we|nosotros|noi)\s+(?:\p{L}+\s+){0,2}$/u.test(bajo.slice(0, m.index))) continue;
    if (ESTADO_NO(m[0], bajo.slice(m.index + m[0].length), bajo.slice(0, m.index)) || negada(m.index) || atribuida(m.index, m.index + m[0].length, m[0])) continue;
    if (!previas.some(p => esNegacion(p.w) || ['todavía', 'todavia', 'aún', 'aun', 'yet', 'ancora', 'pendiente', 'pending'].includes(p.w))) return true;
  }
  const q = QUEDA_A.exec(bajo); if (q && (reciente || ACUSE.test(bajo)) && !negada(q.index) && !atribuida(q.index, q.index + q[0].length)) return true;
  const objeto = OBJ_VIAJE.test(bajo);
  if (!HABITUAL.test(bajo)) for (const { w, i } of palabras(bajo)) {
    const f = PLURAL_ES.get(w); if (!f || (f.a && !objeto) || (f.ar && !objeto && !reciente)) continue;
    const clausula = bajoH.slice(0, i).slice(corteDe(bajoH.slice(0, i)));
    if (palabras(clausula).slice(-4).some(p => esNegacion(p.w)) || CITA.test(bajo.slice(0, i).replace(PETICION_ANTES, ' ')) || negada(i) || NO_ES_VIAJE.test(bajo.slice(i + w.length).replace(/^\s+(?:lo|la|los|las|me|te|se|le)\s+/, ' '))) continue;
    return true;
  }
  return false;
}
const TXT_ALTAS = {
  es: 'solo puedo proponerte agregar algo nuevo al plan o a las tareas; tú lo apruebas con «Agregar esto».',
  en: 'I can only suggest adding something new to the plan or the tasks; you approve it with “Add this”.',
};
const TXT_VERDAD = {
  borrar: { es: `No puedo borrar nada: ${TXT_ALTAS.es} Para borrarlo, hazlo a mano: en Día, toca la actividad y usa el botón de borrar.`, en: `I can't delete anything: ${TXT_ALTAS.en} To delete it, do it by hand: on the Day screen, tap the activity and use its delete button.` },
  mover: { es: `No puedo mover ni cambiar nada: ${TXT_ALTAS.es} Para moverlo o cambiarlo, hazlo a mano: en Día, toca la actividad y edita la hora o el día.`, en: `I can't move or change anything: ${TXT_ALTAS.en} To move or change it, do it by hand: on the Day screen, tap the activity and edit its time or day.` },
  reservar: { es: `No puedo reservar ni cancelar nada: ${TXT_ALTAS.es} Reserva o cancela directo con el lugar y luego anótalo en la app.`, en: `I can't book or cancel anything: ${TXT_ALTAS.en} Book or cancel with the place itself, then note it in the app.` },
  pagar: { es: `No puedo pagar ni registrar pagos: ${TXT_ALTAS.es} Anota el pago a mano en Gastos.`, en: `I can't pay or record payments: ${TXT_ALTAS.en} Note the payment by hand in Spending.` },
  agregar: { es: 'No guardé nada: lo que propongo es solo una propuesta y se guarda hasta que toques «Agregar esto». Si no ves una tarjeta con ese botón, no se agregó nada.', en: 'I did not save anything: what I suggest is only a proposal and it is saved only when you tap “Add this”. If you see no card with that button, nothing was added.' },
  generica: { es: `No hice ningún cambio: ${TXT_ALTAS.es} Para editar, mover o borrar, hazlo a mano en la app.`, en: `I did not make any change: ${TXT_ALTAS.en} To edit, move or delete, do it by hand in the app.` },
};
// [r4b] Con el interruptor encendido (y una app o servidor que lo pide con opc.mover) los textos dicen que también puede PROPONER mover o quitar; con él apagado, los de siempre.
// «Descarté una propuesta de edición» se conserva igual: la app lo reconoce como aviso propio (PROPIO_AVISO) y no lo vuelve a corregir.
const TXT_ALTAS_MOVER = {
  es: 'puedo proponerte agregar algo nuevo, o mover o quitar una actividad del plan; nada cambia hasta que tú tocas el botón de cada propuesta («Agregar esto», «Mover» o «Quitar del plan»).',
  en: 'I can suggest adding something new, or moving or removing a plan activity; nothing changes until you tap the button on each suggestion (“Add this”, “Move” or “Remove from plan”).',
};
const TXT_VERDAD_MOVER = {
  borrar: { es: `No quité nada del plan: ${TXT_ALTAS_MOVER.es} Si no ves una tarjeta «Quitar del plan», hazlo a mano: en Día, toca la actividad y usa el botón de quitar.`, en: `I did not remove anything from the plan: ${TXT_ALTAS_MOVER.en} If you see no “Remove from plan” card, do it by hand: on the Day screen, tap the activity and use its remove button.` },
  mover: { es: `No moví nada: ${TXT_ALTAS_MOVER.es} Si no ves una tarjeta «Mover», hazlo a mano: en Día, toca la actividad y edita la hora o el día.`, en: `I did not move anything: ${TXT_ALTAS_MOVER.en} If you see no “Move” card, do it by hand: on the Day screen, tap the activity and edit its time or day.` },
  reservar: { es: `No puedo reservar ni cancelar reservas: ${TXT_ALTAS_MOVER.es} Reserva o cancela directo con el lugar y luego anótalo en la app.`, en: `I can't book or cancel bookings: ${TXT_ALTAS_MOVER.en} Book or cancel with the place itself, then note it in the app.` },
  pagar: { es: `No puedo pagar ni registrar pagos: ${TXT_ALTAS_MOVER.es} Anota el pago a mano en Gastos.`, en: `I can't pay or record payments: ${TXT_ALTAS_MOVER.en} Note the payment by hand in Spending.` },
  agregar: { es: 'No guardé nada: lo que propongo es solo una propuesta y se aplica hasta que toques su botón («Agregar esto», «Mover» o «Quitar del plan»). Si no ves una tarjeta con ese botón, no cambió nada.', en: 'I did not save anything: what I suggest is only a proposal and it is applied only when you tap its button (“Add this”, “Move” or “Remove from plan”). If you see no card with that button, nothing changed.' },
  generica: { es: `No hice ningún cambio: ${TXT_ALTAS_MOVER.es} Para editar otra cosa, hazlo a mano en la app.`, en: `I did not make any change: ${TXT_ALTAS_MOVER.en} To edit anything else, do it by hand in the app.` },
};
/** Nivel 1 sustituye la oración por la verdad; nivel 2 no toca el texto y devuelve afirma:'posible' (la app refuerza su línea «De la app»).
 *  Devuelve { respuesta, cambios, descartados, codigos, afirma, recortados }; `idioma` ('es'|'en') fija el idioma del aviso; `opc.dias` = días del viaje (rango de `d`).
 *  [r4b] `opc.mover` = quien llama sabe usar mover/quitar: con el interruptor encendido, esas propuestas pasan si están bien formadas y los textos lo dicen. */
export function corregirAfirmaciones(respuesta, cambios, idioma = null, opc = {}) {
  const resp = typeof respuesta === 'string' ? respuesta : '', codigos = [], mover = !!opc?.mover && PROPONER_MOVER, TA = mover ? TXT_ALTAS_MOVER : TXT_ALTAS, TV = mover ? TXT_VERDAD_MOVER : TXT_VERDAD;
  const todos = soloPropuestas(cambios, opc?.dias, mover), descartados = (Array.isArray(cambios) ? cambios : []).filter(c => cambioNoEsPropuesta(c, opc?.dias, mover));
  const validos = todos.slice(0, MAX_TARJETAS), recortados = todos.length - validos.length, conPropuesta = validos.length > 0;
  if (descartados.length) codigos.push('cambio_no_alta');
  if (recortados) codigos.push('cambios_recortados');
  // una oración con un trozo verdadero y otro culpable («Tienes el Vaticano a las 8:30 y moví tu cena»): se conserva lo verdadero
  // [r4b] con mover: hablar de la propuesta («te dejo la propuesta para pasar…», «I've set up the move», «toca Mover») no es afirmar el cambio, ni una promesa
  // condicionada al inicio de la oración («Once you tell me the time, I'll set up a move»); un pretérito de verdad («ya moví», «I moved», «cancelé la reserva») sí se corrige
  const libre = (frase, c) => mover && !!c && ((HABLA_PROPUESTA.test(frase) && !esDuro(c)) || (!esDuro(c) && (CONDICION_INICIO.test(frase) || subordinada(frase, c.w))));
  const partir = frase => {
    const re = /,\s*(?:y|and|e|pero|but|ma|aunque|though|así que|so)\s+|\s+(?:—|–)\s+|\s+(?:y|and|e)\s+/giu; let m;
    while ((m = re.exec(frase))) { const izq = frase.slice(0, m.index), der = frase.slice(m.index + m[0].length), c = primeraPersona(der, conPropuesta); if (c && !libre(frase, c) && !primeraPersona(izq, conPropuesta) && palabras(izq).length >= 2) return { izq, c }; }
    return null;
  };
  let avisado = false, posible = false;
  const lengua = c => (idioma === 'en' || idioma === 'es' ? idioma : c.lengua);
  const frases = resp.split(/(?<=[.!?\n;])/).map(frase => {
    let c = primeraPersona(frase, conPropuesta), izq = '';
    if (libre(frase, c)) c = null;
    if (!c) { if (marcaPosible(frase, conPropuesta)) posible = true; return frase; }
    const p = partir(frase); if (p) { c = p.c; izq = p.izq.replace(/[\s,;:—–]+$/, ''); if (marcaPosible(izq, conPropuesta)) posible = true; }
    codigos.push('afirma_cambio');
    // un solo aviso por respuesta; el espacio que abría la oración se conserva
    const lead = frase.match(/^[ \t]*/)?.[0] ?? '', cola = frase.endsWith('\n') ? '\n' : ' ';
    const antes = izq ? lead + izq + (/[.!?]$/.test(izq) ? ' ' : '. ') : '';
    if (avisado) return izq ? antes.trimEnd() + cola : '';
    avisado = true; return (izq ? antes : lead) + TV[c.grupo][lengua(c)] + cola;
  });
  let out = frases.join('');
  if (avisado) out = out.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  out = out.trim();
  if (descartados.length && !codigos.includes('afirma_cambio')) {
    const en = idioma ? idioma === 'en' : !!out && !/[¿¡áéíóúñ]|\b(?:el|la|los|las|tu|te|que|de|cena|comida)\b/i.test(out);
    out = (out ? out + '\n' : '') + (mover ? (en ? `I dropped a suggested edit: ${TA.en} To move or remove an activity, tell me which one and, to move it, the new day and time; to edit anything else, do it by hand in the app.` : `Descarté una propuesta de edición: ${TA.es} Para mover o quitar una actividad, dime cuál es y, si es mover, el día y la hora nuevos; para editar otra cosa, hazlo a mano en la app.`)
      : en ? `I dropped a suggested edit: ${TXT_ALTAS.en} To edit, move or delete something, do it by hand in the app.` : `Descarté una propuesta de edición: ${TXT_ALTAS.es} Para editar, mover o borrar algo, hazlo a mano en la app.`);
  }
  if (posible) codigos.push('afirma_posible');
  return { respuesta: out, cambios: validos, descartados, codigos: [...new Set(codigos)], afirma: posible ? 'posible' : '', recortados };
}
/** Las propuestas que la app puede mostrar: ninguna si la persona dijo «no modifiques». Es la única puerta hacia las tarjetas «Agregar». */
// [r4b] `mover` (la app lo pasa como PROPONER_MOVER): también deja pasar mover/quitar bien formados. Sin él, exactamente lo de antes (solo altas).
export const cambiosPermitidos = (texto, cambios, dias = null, mover = false) => pideNoModificar(texto) || !Array.isArray(cambios) ? [] : soloPropuestas(cambios, dias, mover).slice(0, MAX_TARJETAS);

// ---- [R9 · S06.5] Propuestas del asistente: qué cambia, a qué afecta, y revalidación al aplicar ----
// Hoy el asistente solo propone ALTAS (una actividad del plan o una tarea); no existe editar, mover ni borrar. Aun así toda propuesta se revalida antes de escribir.
const normTxt = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
/** Huella del estado del que depende la propuesta: las filas de ese día (plan) o las tareas con el mismo texto. Si cambia entre proponer y aplicar, no se aplica. */
export function huellaPropuesta(c, E, lote = null) {
  // [8a · A10] `lote` = las filas que ESTE turno acaba de escribir (ids y llaves): no cuentan como un cambio ajeno
  const propia = p => !!lote && (lote.ids?.has(p.id) || (p.id == null && lote.llaves?.has(`${p.txt ?? ''}\u0001${p.h ?? ''}`)));
  if (c?.tabla === 'plan') return JSON.stringify(vivos(E.plan).filter(p => p.d === (c.d ?? null) && !propia(p)).map(p => [p.id ?? null, p.h ?? null, p.dur_min ?? null, p.quien ?? null, p.txt ?? null, !!p.reservado]).sort());
  const n = normTxt(c?.txt);
  return JSON.stringify(vivos(E.tareas).filter(t => normTxt(t.txt) === n && !propia(t)).map(t => [t.id ?? null, !!t.hecho]).sort());
}
const HHMM = /^\d{1,2}:\d{2}$/;
const fila_propuesta = c => ({ id: '__propuesta', d: c.d, h: c.h, quien: c.quien, txt: c.txt, lugar: c.lugar || null, dur_min: c.dur_min || null, origen: 'asistente' });
/** Reserva ya hecha que la propuesta pisaría: misma persona (o ambos), horas conocidas y encimadas. null si no hay. Una reserva hecha no se modifica ni se encima. */
export function bloqueoPropuesta(c, E) {
  if (c?.tabla !== 'plan' || !HHMM.test(String(c.h || '').trim()) || !c.quien) return null;
  const a = min(c.h.trim()), finA = a + (Number(c.dur_min) > 0 ? Number(c.dur_min) : 0);
  for (const p of vivos(E.plan)) {
    if (p.d !== c.d || !p.reservado || p.cancelada || reservaDeOtroDia(p) || !HHMM.test(String(p.h || '').trim())) continue;
    if (!(p.quien === 'ambos' || c.quien === 'ambos' || p.quien === c.quien)) continue;
    const b = min(p.h.trim()), fb = b + (Number(p.dur_min) > 0 ? Number(p.dur_min) : 0);
    if ((a < fb && b < finA) || a === b) return { id: p.id ?? null, txt: p.txt, h: p.h, motivo: tr(`${p.txt} at ${p.h} is already booked: it is not changed or overlapped from here`, `${p.txt} a las ${p.h} ya está reservado: no se cambia ni se encima desde aquí`) };
  }
  return null;
}
/** A qué afecta: los avisos nuevos (rojo o ámbar) que aparecen en la revisión del viaje si la propuesta se aplicara. `estado` es lo que recibe revisar(). */
export function afectaPropuesta(c, estado, hoy = new Date()) {
  const clave = h => `${h.regla}|${h.d}|${h.txt}`;
  try {
    if (c?.tabla === 'plan') {
      if (!HHMM.test(String(c.h || '').trim()) || !c.quien) return null; // sin hora o sin participante aún no se puede comparar
      const antes = new Set(revisar(estado, hoy).map(clave)), despues = revisar({ ...estado, plan: [...(estado.plan || []), fila_propuesta(c)] }, hoy);
      return despues.filter(h => (h.sev === 'rojo' || h.sev === 'ambar') && !antes.has(clave(h))).map(h => h.txt).slice(0, 3);
    }
    return [tr('Adds 1 open task to To do', 'Suma 1 tarea abierta a Falta')];
  } catch { return null; }
}
/** [8a · A10] Choque entre dos propuestas del mismo turno: la que se va a guardar se encima con una que este turno ya guardó (mismo día, misma persona o «ambos», horas conocidas). null si no hay. */
export function choqueConLote(c, lote) {
  if (c?.tabla !== 'plan' || !lote?.filas?.length || !HHMM.test(String(c.h || '').trim()) || !c.quien) return null;
  const a = min(c.h.trim()), finA = a + (Number(c.dur_min) > 0 ? Number(c.dur_min) : 0);
  for (const p of lote.filas) {
    if (p.tabla !== 'plan' || p.d !== c.d || !HHMM.test(String(p.h || '').trim()) || !p.quien || !(p.quien === 'ambos' || c.quien === 'ambos' || p.quien === c.quien)) continue;
    const b = min(p.h.trim()), fb = b + (Number(p.dur_min) > 0 ? Number(p.dur_min) : 0);
    if ((a < fb && b < finA) || a === b) return { txt: p.txt, h: p.h, motivo: tr(`It overlaps with ${p.txt} at ${p.h}, which you just added. Nothing was saved for this one: change a time and add it again.`, `Se encima con ${p.txt} a las ${p.h}, que acabas de agregar. No se guardó esta: cambia una hora y agrégala de nuevo.`) };
  }
  return null;
}
/** v53 (ASI-01): ¿cabe la propuesta a SU hora? La misma regla y el mismo texto que «Agregar al día»: disponibilidadDia (vuelos, traslados, aterrizajes,
 *  lo del plan con hora y las comidas elegidas) + huecoDisponible (y el horario del lugar si se conoce) + textoNoCabe. → null si cabe o aún no se puede
 *  comparar (sin hora o sin participante); si no, el texto de por qué no cabe. `encaje` = { disp, franjas, yo } que calcula la app con su propia
 *  disponibilidad (dispDia); sin `disp` se calcula aquí con lo que hay en E. Sin duración se usan 60 min, como «Agregar al día». */
export function noCabePropuesta(c, E = {}, { disp = null, franjas, yo = null, viaje = null } = {}) {
  if (c?.tabla !== 'plan' || !HHMM.test(String(c.h || '').trim()) || !c.quien || c.d == null) return null;
  const h = c.h.trim(), a = min(h), dur = Number(c.dur_min) > 0 ? +c.dur_min : 60;
  const D = disp || disponibilidadDia({ d: c.d, quien: c.quien, plan: E.plan || [], traslados: E.traslados || [], ultimoDia: DIAS.length ? DIAS[DIAS.length - 1] : null,
    comidas: (E.slots || []).filter(s => s.d === c.d && s.elegido).map(s => ({ id: s.id, h: s.reserva_hora || s.h || MOMENTO_H[s.momento], dur_min: 90, txt: (E.lugares || []).find(l => l.id === s.elegido)?.nombre || s.elegido })) });
  if (franjas === undefined) { const k = normTxt(c.lugar || c.txt), l = k ? vivos(E.lugares || []).find(x => normTxt(x.nombre) === k) : null; franjas = l ? franjasDe({ lugar: l, d: c.d }) : null; }
  // Sin salida ese día, terminar después de medianoche no es «no cabe» (la ventana normal del día acaba a las 24:00).
  const res = huecoConViaje({ viaje, disp: D.hasta == null ? { ...D, hasta: Math.max(1440, a + dur) } : D, dur, franjas, desde: a, hasta: a + dur, paso: 1 });
  return res.cabe ? null : textoNoCabe(res, { nombre: c.txt, d: c.d, quien: c.quien, yo, h });
}
/** Revalida al aplicar: { ok:true } o { ok:false, motivo:'cambio'|'bloqueo'|'no_cabe', texto }. `lote` (opcional) = lo que este mismo turno ya escribió: no cuenta como cambio ajeno, pero un choque con ello sí se avisa. */
// [8a · A10] El lote del turno puede venir como argumento o colgado de la propuesta (c._lote), para que quien llama siga usando la forma de tres argumentos.
// v53 (ASI-01): `encaje` (o c._encaje) = { disp, franjas, yo } para la regla de «no cabe»; sin él se calcula con E.
export function revalidarPropuesta(c, E, huella0, lote = null, encaje = null) {
  lote = lote || c?._lote || null;
  if (huella0 !== undefined && huellaPropuesta(c, E, lote) !== huella0) return { ok: false, motivo: 'cambio', texto: tr('That changed since I suggested it. Nothing was saved: ask again to see it with the current data.', 'Eso cambió desde que lo propuse. No se guardó nada: vuelve a preguntar para verlo con los datos de ahora.') };
  const b = bloqueoPropuesta(c, E);
  if (b) return { ok: false, motivo: 'bloqueo', texto: b.motivo };
  const ch = choqueConLote(c, lote);
  if (ch) return { ok: false, motivo: 'bloqueo', texto: ch.motivo };
  const nc = noCabePropuesta(c, E, encaje || c?._encaje || {});
  if (nc) return { ok: false, motivo: 'no_cabe', texto: nc + tr(' Nothing was saved.', ' No se guardó.') };
  return { ok: true };
}

// ---- [r4b] Mover y quitar del asistente: la app vuelve a validar contra SU estado al pintar la tarjeta y al aceptar ----
// La propuesta llega ya traducida por el servidor (id de la fila y `antes` = lo que el servidor leyó). Aquí se comprueba: que la fila exista y siga vigente,
// que no haya cambiado desde que se propuso, que no haya empezado (hora de Italia), que el destino sea del viaje y no haya pasado, que no pise una reserva
// hecha y que quepa en el nuevo sitio con la MISMA regla que «Agregar al día» (noCabePropuesta), sin contar la propia actividad. Si algo falla no se aplica y se dice por qué.
const horaRomaTxt = (ahora = new Date()) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: PAQUETE.zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ahora).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`; };
const inicioDiaHora = (d, h) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h ?? '').trim()); return `${fecha(+d).toISOString().slice(0, 10)} ${m ? m[1].padStart(2, '0') + ':' + m[2] : '00:00'}`; };
/** ¿Empieza (d, h) antes de `ahora`, a la hora de Italia? */
export const empezoEnItalia = (d, h, ahora = new Date()) => inicioDiaHora(d, h) <= horaRomaTxt(ahora);
const hN = h => String(h ?? '').trim().replace(/^(\d):/, '0$1:');
const mismoInstante = (a, b) => { if (a == null || b == null) return true; const x = Date.parse(a), y = Date.parse(b); return Number.isFinite(x) && Number.isFinite(y) ? x === y : String(a) === String(b); };
/** Qué de la actividad no cambia sola al moverla o quitarla: reserva (número o «sí»), entrada obligatoria, o pagos ligados (plan_id). → { reserva, boleto, pagos } */
export function compromisosDe(fila, pagos = []) {
  if (!fila) return { reserva: false, boleto: false, pagos: 0 };
  return { reserva: !!(fila.reservado || fila.ingesta_clave), boleto: !!fila.boleto_obligatorio, pagos: vivos(pagos || []).filter(p => p.plan_id != null && String(p.plan_id) === String(fila.id)).length };
}
/** Huella de la fila que se mueve o se quita (la app la toma al pintar la tarjeta y la compara al aceptar). */
export const huellaMover = (c, E) => { const p = (E.plan || []).find(x => String(x.id) === String(c?.id)); return JSON.stringify(p ? [p.id, p.d, hN(p.h), p.dur_min ?? null, p.quien ?? null, p.txt ?? null, p.reservado ?? null, !!p.cancelada, p.borrado ?? null, p.editado ?? null, p.reservado_d ?? null] : null); };
/** Avisos nuevos (rojo o ámbar) de la revisión del viaje si se aplicara el mover o el quitar. null si no se pudo calcular. */
export function afectaMover(c, estado, hoy = new Date()) {
  const clave = h => `${h.regla}|${h.d}|${h.txt}`;
  try {
    const antes = new Set(revisar(estado, hoy).map(clave));
    const plan = (estado.plan || []).flatMap(p => String(p.id) !== String(c.id) ? [p] : c.accion === 'quitar' ? [] : [{ ...p, d: c.d, h: c.h, ...(p.reservado ? { reservado_d: reservadoDAlMover(p, c.d) } : {}) }]);
    return revisar({ ...estado, plan }, hoy).filter(h => (h.sev === 'rojo' || h.sev === 'ambar') && !antes.has(clave(h))).map(h => h.txt).slice(0, 3);
  } catch { return null; }
}
/** → { ok:true, fila, compromisos } o { ok:false, motivo, texto }. motivo: no_existe | cancelada | cambio | empezada | fuera | destino_pasado | bloqueo | no_cabe | huella.
 *  `huella0` (opcional) = huellaMover al pintar; `encaje` = { disp, franjas, yo } calculado SIN la propia actividad (la app usa disponibilidadDia sin ella). */
export function revisarMover(c, E, { ahora = new Date(), encaje = {}, huella0 } = {}) {
  const no = (motivo, texto) => ({ ok: false, motivo, texto });
  const nada = tr(' Nothing was changed.', ' No se cambió nada.');
  const fila = vivos(E.plan || []).find(p => String(p.id) === String(c?.id));
  if (!fila || fila.propuesta_por) return no('no_existe', tr('That activity is no longer in the plan.', 'Esa actividad ya no está en el plan.') + nada);
  if (fila.cancelada) return no('cancelada', tr('That activity is cancelled.', 'Esa actividad está cancelada.') + nada);
  const a = c.antes || {};
  if (huella0 !== undefined && huellaMover(c, E) !== huella0) return no('huella', tr('That changed since I suggested it.', 'Eso cambió desde que lo propuse.') + nada + tr(' Ask again to see it with the current data.', ' Vuelve a preguntar para verlo con los datos de ahora.'));
  if (+fila.d !== +a.d || hN(fila.h) !== hN(a.h) || String(fila.quien ?? '') !== String(a.quien ?? '') || String(fila.txt ?? '').slice(0, 200) !== String(a.txt ?? '') || !mismoInstante(fila.editado, a.editado))
    return no('cambio', tr('That changed since I suggested it.', 'Eso cambió desde que lo propuse.') + nada + tr(' Ask again to see it with the current data.', ' Vuelve a preguntar para verlo con los datos de ahora.'));
  if (empezoEnItalia(fila.d, fila.h, ahora)) return no('empezada', tr(`It already started or is over (${PAQUETE.txt.hora_de[0]}).`, `Ya empezó o ya pasó (${PAQUETE.txt.hora_de[1]}).`) + nada);
  const compromisos = compromisosDe(fila, E.pagos);
  if (c.accion === 'quitar') return { ok: true, fila, compromisos };
  if (DIAS.length && !DIAS.includes(+c.d)) return no('fuera', tr('That day is not part of the trip.', 'Ese día no es del viaje.') + nada);
  if (empezoEnItalia(c.d, c.h, ahora)) return no('destino_pasado', tr(`That day and time are already past (${PAQUETE.txt.hora_de[0]}).`, `Ese día y esa hora ya pasaron (${PAQUETE.txt.hora_de[1]}).`) + nada);
  const resto = { ...E, plan: (E.plan || []).filter(p => p !== fila) }, nueva = { tabla: 'plan', d: +c.d, h: c.h, quien: fila.quien, txt: fila.txt, lugar: fila.lugar || null, dur_min: fila.dur_min || null };
  const b = bloqueoPropuesta(nueva, resto); if (b) return no('bloqueo', b.motivo + '.' + nada);
  const nc = noCabePropuesta(nueva, resto, encaje || {}); if (nc) return no('no_cabe', nc + nada);
  return { ok: true, fila, compromisos };
}

function fechaLimite(f, hoy) { if (!f) return 'ambar'; const dd = diasEntre(diaCivilMs(hoy), fechaMs(f)); return dd < 7 ? 'rojo' : 'ambar'; }
function diasPara(d, hoy) { return diasEntre(hoy, fecha(d)); }
// Marca de un día en la tira de días. «Urgente» (rojo) solo con una consecuencia concreta (cierre, choque de comidas, cancelación
// de hotel por vencer, entrada o boleto con fecha límite encima) o cuando el día del hallazgo está a UMBRAL_URGENTE_DIAS o menos
// (o ya pasó). Un rojo lejano (noche sin hotel, traslado sin planear, ancla sin decidir) es «pendiente» (ámbar). Lo demás no marca.
export const UMBRAL_URGENTE_DIAS = 14;
const URGENTES_CONCRETAS = new Set(['cerrado', 'doble_comida', 'cancelacion_hotel', 'ancla_sin_reserva', 'entrada_sin_reserva', 'traslado_sin_boleto']);
export function marcaDia(hallazgos, d, hoy = new Date()) {
  let marca = '';
  for (const h of hallazgos || []) {
    if (h.d !== d || (h.sev !== 'rojo' && h.sev !== 'ambar')) continue;
    if (h.sev === 'rojo' && (URGENTES_CONCRETAS.has(h.regla) || diasPara(d, hoy) <= UMBRAL_URGENTE_DIAS)) return 'rojo';
    marca = 'ambar';
  }
  return marca;
}
// [v57] Markdown mínimo de las respuestas del asistente (negritas, cursivas, listas con guion, saltos de línea). PRIMERO se escapa todo el HTML: las únicas
// etiquetas que salen son las que pone esta función (<strong>, <em>, <br>), así que puede ir a innerHTML.
export function mdAsistente(texto) {
  const e = String(texto ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return e.split(/\r?\n/).map(l => l.replace(/^(\s*)[-*]\s+/, '$1• ')
    .replace(/\*\*(?=\S)(.*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![\p{L}\p{N}*])\*(?=[^\s*])([^*]*?[^\s*])\*(?![\p{L}\p{N}*])/gu, '<em>$1</em>')).join('<br>');
}
const rank = s => ({ rojo: 0, ambar: 1, info: 2 }[s]);
const hh = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Saldo (C2). Cada pago se lleva a euros con el tipo de cambio guardado al registrarlo (monto_eur);
// si no lo tiene, con el tipo de cambio del día (tc.r = unidades por 1 EUR). Sin tipo de cambio no se adivina: queda fuera y se avisa.
// Conversión pendiente: el servidor no pudo fijar el tipo de cambio al registrarlo (bruto.conversion='pendiente').
// No se suma como 0 ni con el tipo de cambio de hoy: queda fuera del saldo y se muestra «conversión pendiente».
export const conversionPendiente = p => p?.monto_eur == null && p?.bruto?.conversion === 'pendiente';
export function aEur(p, tc) {
  if (p.monto_eur != null && !isNaN(+p.monto_eur)) return +p.monto_eur;
  if (conversionPendiente(p)) return null;
  const m = (p.moneda || PAQUETE.dinero.base).toUpperCase();
  if (m === PAQUETE.dinero.base) return +p.monto;
  // [ola 1, S03] el tipo de cambio queda fijado por transacción: si el pago guardó el suyo (tc_eur) se usa ese; si no, NO se recalcula en silencio con el de hoy (movería saldos viejos): queda «pendiente de convertir».
  return +p.tc_eur > 0 ? +p.monto / +p.tc_eur : null;
}
// [r9, S02.2/S02.5] Dos tipos de fila que NO son una compra:
//  - liquidación: «B le paga a A». categoria 'liquidacion' o bruto.tipo 'liquidacion'. Quien paga = pagado_por; a quién se le paga = reparto. Mueve el saldo y nada más: ni gasto, ni costo por persona, ni categoría, ni estimado.
//  - reembolso: devuelve parte o todo de un pago. bruto.reembolsa = id del pago original (importe positivo, mismo pagador, reparto y categoría que el original). Resta del gasto, del costo y del saldo.
//    Un reembolso cuyo original ya no está vivo (borrado) no cuenta: queda en `sueltos` y se dice. Compatibilidad: un importe negativo con categoria 'reembolso' también resta (así lo escribía ola 1).
// [r9] Una fila de prueba (origen o fuente 'prueba') se ve, pero no entra en ningún cálculo de dinero. Mismo criterio que esPrueba de h_obligaciones; el integrador debe dejar UNO solo.
export const esRealDinero = p => !esPrueba(p); // un solo predicado de fila de prueba: el de esPrueba
export const esLiquidacion = p => p?.categoria === 'liquidacion' || p?.bruto?.tipo === 'liquidacion';
export const reembolsaDe = p => p?.bruto?.reembolsa ?? null;
export const esReembolso = p => reembolsaDe(p) != null || p?.categoria === 'reembolso';
// 1 = suma, -1 = resta (reembolso ligado), 0 = no cuenta (reembolso sin original vivo). `idsVivos` = ids de los pagos vivos.
export const signoPago = (p, idsVivos) => { const o = reembolsaDe(p); return o == null ? 1 : idsVivos.has(o) ? -1 : 0; };
// [v53, FIN-01/02] Un reembolso NO guarda su propio reparto: toma, al calcular, el vigente de su pago original (pagador, de quién es, categoría y ligas a reserva).
// Así editar el original (reparto, pagador, categoría) mueve también sus reembolsos y nunca quedan desalineados. Sin original vivo, el reembolso queda tal cual (y no cuenta: signoPago = 0).
// Devuelve copias; no cambia los pagos de entrada. Idempotente.
export function heredaReembolsos(pagos) {
  const xs = pagos || [], por = new Map(xs.filter(p => p && !p.borrado && p.id != null).map(p => [p.id, p]));
  return xs.map(p => {
    const o = p && reembolsaDe(p) != null ? por.get(reembolsaDe(p)) : null; if (!o) return p;
    const b = { ...(p.bruto || {}) }; for (const k of ['hotel_id', 'traslado_id']) { if (o.bruto?.[k] != null) b[k] = o.bruto[k]; else delete b[k]; }
    return { ...p, pagado_por: o.pagado_por, reparto: o.reparto ?? null, bruto: b, ...('categoria' in o || 'categoria' in p ? { categoria: o.categoria ?? null } : {}), ...('plan_id' in o || 'plan_id' in p ? { plan_id: o.plan_id ?? null } : {}) };
  });
}
// [v53, FIN-06] Una fila repetida (mismo id o misma huella) cuenta UNA vez, igual en el saldo, el gasto por tipo, por categoría y el consolidado.
export function sinRepetidos(pagos) {
  const ids = new Set(), huellas = new Set();
  return (pagos || []).filter(p => { if (p.id != null) { if (ids.has(p.id)) return false; ids.add(p.id); } if (p.huella) { if (huellas.has(p.huella)) return false; huellas.add(p.huella); } return true; });
}
// [v53, FIN-01] Lo ya devuelto de un pago, en centavos de SU moneda (reembolsos vivos). El importe de un pago no puede bajar de aquí, o el gasto quedaría negativo.
export const devueltoDe = (original, pagos) => (pagos || []).filter(p => p && !p.borrado && reembolsaDe(p) === original?.id).reduce((s, p) => s + cent(+p.monto), 0);
// Redondeo del dinero (regla única, determinista): todo en centavos enteros, medio centavo hacia afuera del cero (+1e-9 contra la coma flotante).
// Mitad de un importe de centavos impares: el otro debe trunc(c/2); el centavo sobrante lo absorbe quien pagó. Solo definido para dos personas (el viaje es de dos).
// Conversión: euros = centavos de (importe / tasa). Los importes originales de monedas distintas nunca se suman entre sí: solo sus euros.
export const aCentavosEur = (monto, tasa) => cent(+monto / +tasa);
// Devuelve { saldo (positivo: lau le debe a osv), gastado, liquidado, costo {osv, lau}, sinTC, incompletos, sueltos }.
//  - saldo: SOLO lo repartido (liquidación entre los dos), con las liquidaciones ya hechas. - gastado [ola 1, S01]: TODO lo desembolsado, con o sin reparto (gasto del viaje), sin liquidaciones y neto de reembolsos.
//  - liquidado: lo repartido (antes «gastado»). - costo: lo que le costó el viaje a cada quien (solo repartido). - sinTC: pagos (repartidos o no) sin conversión confirmada: se enseñan aparte, nunca se suman a ciegas.
//  - incompletos: repartidos con reparto, pagador o importe inválidos.
// [ola 1] Todo en centavos enteros; la mitad de un importe impar de centavos la absorbe quien pagó; una fila repetida (mismo id o huella) cuenta una vez; un reparto o pagador desconocido no se adivina.
// Es función pura del conjunto de pagos vivos: editar, borrar o restaurar un pago solo cambia ese conjunto y todo se recalcula.
const cent = x => Math.sign(x) * Math.round(Math.abs(x) * 100 + 1e-9);
export function saldo(pagos, tc) {
  let s = 0, gastado = 0, liquidado = 0; const costo = { osv: 0, lau: 0 }, sinTC = [], incompletos = [], sueltos = [], ids = new Set(), huellas = new Set();
  pagos = heredaReembolsos(vivos(pagos).filter(esRealDinero));
  const idsVivos = new Set(pagos.map(p => p.id).filter(i => i != null));
  for (const p of pagos) {
    if (p.id != null) { if (ids.has(p.id)) continue; ids.add(p.id); }
    if (p.huella) { if (huellas.has(p.huella)) continue; huellas.add(p.huella); }
    const sg = signoPago(p, idsVivos); if (sg === 0) { sueltos.push(p); continue; }
    const m = aEur(p, tc);
    if (m == null) { sinTC.push(p); continue; }
    if (!Number.isFinite(m)) { if (p.reparto) incompletos.push(p); continue; }
    const liq = esLiquidacion(p), c = sg * cent(m);
    if (!liq) gastado += c; // el gasto del viaje cuenta todo lo desembolsado, esté repartido o no; una liquidación no es gasto
    if (!p.reparto) continue;
    if (!['mitad', 'osv', 'lau'].includes(p.reparto) || !['osv', 'lau'].includes(p.pagado_por)) { incompletos.push(p); continue; }
    if (!liq) liquidado += c;
    const a = Math.abs(c), sgn = Math.sign(c), otro = p.pagado_por === 'osv' ? 'lau' : 'osv';
    const deuda = sgn * (p.reparto === 'mitad' ? Math.trunc(a / 2) : (p.reparto !== p.pagado_por ? a : 0));
    s += p.pagado_por === 'osv' ? deuda : -deuda;
    if (!liq) { if (p.reparto === 'mitad') { costo[otro] += deuda; costo[p.pagado_por] += c - deuda; } else costo[p.reparto] += c; }
  }
  return { saldo: s / 100 + 0, gastado: gastado / 100 + 0, liquidado: liquidado / 100 + 0, costo: { osv: costo.osv / 100 + 0, lau: costo.lau / 100 + 0 }, sinTC, incompletos, sueltos };
}
// Costo por persona (S02.2): lo que le costó el viaje a cada quien, sin liquidaciones y neto de reembolsos. Una sola regla: la del saldo.
export const costoPorPersona = (pagos, tc) => saldo(pagos, tc).costo;
// Los nombres NO viven en el código (paquete público): salen de la tabla miembros tras el login (app.js llena NOMBRES).
// Sin ellos, un respaldo neutro por rol; nunca el código interno («osv», «lau») en pantalla.
export const NOMBRES = {};
const RESPALDO = { osv: ['your travel partner', 'tu acompañante'], lau: ['your travel partner', 'tu acompañante'] }; // sin nombre configurado: trato neutro, nunca «Viajero B»
// Un nombre se pinta en decenas de plantillas, casi todas sin escapar: aquí pierde todo signo que abra una etiqueta o un atributo.
const limpioNombre = n => String(n ?? '').replace(/[<>&"`\\]/g, '').replace(/'/g, '’').replace(/\s+/g, ' ').trim().slice(0, 40);
export const nombre = r => r === 'ambos' ? tr('both of you', 'los dos') : (limpioNombre(NOMBRES[r]) || (RESPALDO[r] ? tr(...RESPALDO[r]) : r));
export const Nombre = r => { const n = nombre(r); return n.charAt(0).toUpperCase() + n.slice(1); }; // al inicio de una frase

export function resumen(hallazgos) {
  return {
    decidir: hallazgos.filter(h => h.regla === 'ancla_sin_decidir').length,
    reservar: hallazgos.filter(h => ['ancla_sin_reserva', 'entrada_sin_reserva', 'traslado_sin_boleto', 'noche_sin_hotel', 'traslado_falta'].includes(h.regla)).length,
    rojos: hallazgos.filter(h => h.sev === 'rojo').length,
  };
}

// Lo primero que hay que hacer, por datos y no por texto: lo urgente (rojo) que le toca a esta persona, luego el que su fecha límite cierra antes, luego el día.
// `responsable` = quien tiene que actuar (rol); sin responsable, le toca a los dos y no pesa.
// v53 (PEND-05): «Lo primero» es la cabeza de la MISMA lista de Pendientes (ordenarFalta: por consecuencia y luego por fecha) entre los avisos rojos y ámbar;
// antes salía de otra regla (solo rojos, primero lo tuyo) y la tarjeta y la lista abrían con cosas distintas. `yo` se conserva por compatibilidad.
export function elegirPrimero(agrupados, yo, hoy = new Date()) {
  return ordenarFalta((agrupados || []).filter(h => h && (h.sev === 'rojo' || h.sev === 'ambar')), hoy)[0] || null;
}
// Conteo que cuadra: cada pendiente (rojo o ámbar, ya agrupado como lo ve la persona) cae en UNA sola cuenta, así que las partes suman el total.
const A_RESERVAR = ['ancla_sin_reserva', 'entrada_sin_reserva', 'traslado_sin_boleto', 'noche_sin_hotel', 'traslado_falta', 'hotel_sin_confirmar'];
export function conteos(agrupados) {
  const pend = (agrupados || []).filter(h => h.sev === 'rojo' || h.sev === 'ambar');
  const reservar = pend.filter(h => A_RESERVAR.includes(h.regla)).length, decidir = pend.filter(h => ['ancla_sin_decidir', 'candidata_cerrada'].includes(h.regla)).length;
  return { pend: pend.length, reservar, decidir, otros: pend.length - reservar - decidir };
}

// Frases de las reglas que nombran a una persona. Solo estas se reescriben en segunda persona;
// el contenido que escribe la gente o viene de una ficha (planes, lugares, tareas) nunca se toca.
const REGLAS_CON_NOMBRE = new Set(['ancla_sin_decidir', 'lau_vacio', 'sin_respiro']);
export function aTi(h, yo) {
  const s = String(h?.txt ?? '');
  if (!h || !REGLAS_CON_NOMBRE.has(h.regla)) return s;
  const n = nombre(yo), r = String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // el nombre va escapado: «Mia (B)» no rompe la expresión
  if (IDIOMA === 'es') return s.replace(`el voto de ${n}`, 'tu voto').replace(new RegExp(`^${r} no tiene `), 'No tienes ').replace(new RegExp(`^${r} tiene `), 'Tienes ').replace(new RegExp(`^Tiempo libre de ${r}, `), 'Tu tiempo libre, ').replace(new RegExp(`decide ${r}\\b`), 'decides tú');
  return s.replace(new RegExp(`^Free time for ${r}, `), 'Your free time, ').replace(`for ${n}'s vote`, 'for your vote').replace(new RegExp(`^${r} has `), 'You have ').replace(new RegExp(`\\b${r} decides\\b`), 'you decide');
}


// ===== Voto sellado (9-dic) =====
// Cada quien arma su voto en privado y lo ENVÍA. El voto del otro se ve solo cuando los dos enviaron; antes de enviar se puede cambiar,
// después ya no. El servidor aplica lo mismo con RLS (votos_enviados y leer_sellado en schema.sql); esto cubre lo local (caché, cola sin señal).
// `enviados` = filas {slot_id, rol} de votos_enviados. Sin ese argumento queda la regla vieja (el otro se ve cuando yo ya voté), para los módulos que no lo usan.
const OTRO = r => (r === 'osv' ? 'lau' : 'osv');
// 'sin_enviar' | 'falta_otro' (yo ya envié) | 'ambos'. La marca del otro solo cuenta si yo envié: antes el servidor ni la muestra.
export function estadoEnvio(enviados, slot_id, yo) {
  const hay = r => (enviados || []).some(e => e.slot_id === slot_id && e.rol === r);
  if (!hay(yo)) return 'sin_enviar';
  return hay(OTRO(yo)) ? 'ambos' : 'falta_otro';
}
export function votosVisibles(votos, slot_id, yo, enviados) {
  const todos = votos || [];
  const ver = enviados === undefined ? !!yo && todos.some(v => v.slot_id === slot_id && v.rol === yo) : estadoEnvio(enviados, slot_id, yo) === 'ambos';
  return todos.filter(v => v.slot_id !== slot_id || v.rol === yo || ver);
}
// ¿Ya votó (envió) el otro en este slot? null mientras esté sellado (yo no he enviado).
export function otroYaVoto(votos, slot_id, yo, enviados) {
  if (enviados !== undefined) { const e = estadoEnvio(enviados, slot_id, yo); return e === 'sin_enviar' ? null : e === 'ambos'; }
  const v = votosVisibles(votos, slot_id, yo);
  if (!v.some(x => x.slot_id === slot_id && x.rol === yo)) return null;
  return v.some(x => x.slot_id === slot_id && x.rol !== yo);
}
// resultado() sobre lo que yo puedo ver. Mientras no se hayan enviado los dos, solo aparece lo mío.
export function resultadoSellado(slot, cands, votos, turno, yo, enviados) {
  return resultado(slot, cands, votosVisibles(votos, slot.id, yo, enviados), turno);
}
// Reglas de la pantalla del voto sellado (las usa app.js; las revisa verifica_votos.mjs):
// se puede cambiar el voto propio solo mientras no se envió; se puede enviar solo con algo votado y sin haber enviado antes.
export const puedeCambiarVoto = (enviados, slot_id, yo) => enviados === undefined || estadoEnvio(enviados, slot_id, yo) === 'sin_enviar';
// `acuerdos` es opcional por los módulos viejos: si se pasa, con las reglas de voto sin aceptar por los dos tampoco se envía (el servidor lo rechaza igual).
export const puedeEnviarVoto = (votos, enviados, slot_id, yo, acuerdos) => (acuerdos === undefined || puedeVotar(acuerdos)) && enviados !== undefined && estadoEnvio(enviados, slot_id, yo) === 'sin_enviar' && (votos || []).some(v => v.slot_id === slot_id && v.rol === yo);

// ===== Rondas (contrato del servidor 9-dic, A3) =====
// Reabrir un slot abre una ronda nueva: la papeleta anterior queda cerrada y no cuenta. Votos y envíos se filtran por la
// ronda vigente de su slot (sin columna `ronda`, como en datos viejos o en la demo, vale 1).
export const rondaDe = x => Number.isInteger(x?.ronda) && x.ronda >= 1 ? x.ronda : 1;
export function deRondaVigente(filas = [], slots = []) {
  const r = new Map(slots.map(s => [s.id, rondaDe(s)]));
  return filas.filter(f => rondaDe(f) === (r.get(f.slot_id) ?? 1));
}

// Ola 5 (H4): en el diálogo de conflicto cada campo sale una vez y con su nombre; los campos que la app calcula o sella no se muestran.
export const CAMPOS_INTERNOS = new Set(['id', 'monto_eur', 'tc_eur', 'huella', 'fuente', 'editado', 'editado_por', 'creado', 'plan_id', 'origen']);
export const esCampoInterno = k => CAMPOS_INTERNOS.has(k);
// El campo visible que decide por uno interno o repetido: el importe en EUR sigue al monto; la longitud, a la latitud.
export const campoDueno = k => k === 'monto_eur' || k === 'tc_eur' ? 'monto' : k === 'lng' ? 'lat' : k;
// [[campo, valor]] de lo que se muestra de un cambio: sin id, sin campos internos y con el punto del mapa (lat y lng) en un solo renglón.
export function entradasVisibles(o = {}) {
  return Object.entries(o).filter(([k]) => k !== 'borrado' && !esCampoInterno(k) && !(k === 'lng' && 'lat' in o))
    .map(([k, v]) => k === 'lat' && 'lng' in o ? [k, `${v}, ${o.lng}`] : [k, v]);
}
// Los choques que se le piden a la persona: uno por campo visible (lat absorbe a lng; monto_eur y tc_eur siguen al monto).
export const choquesVisibles = (choques = []) => choques.filter(x => !esCampoInterno(x.campo) && !(x.campo === 'lng' && choques.some(y => y.campo === 'lat')));

// [v53 r2, ASI-05] Aviso bajo la respuesta del asistente con las cifras que el servidor no pudo comprobar en los datos (`correcciones`:
// 'hora_fuera_del_contexto:12:30', 'monto_fuera_del_contexto:45'). Texto vacío si no hay ninguna. NO se guarda en el historial: es del turno en pantalla.
export function avisoSinComprobar(correcciones, idioma = 'es') {
  if (!Array.isArray(correcciones)) return '';
  const en = idioma === 'en', cifras = [];
  for (const c of correcciones) {
    const m = /^(hora|monto)_fuera_del_contexto:(.{1,12})$/.exec(String(c ?? ''));
    if (m) cifras.push(m[1] === 'hora' ? m[2] : en ? `${m[2]} (amount)` : `${m[2]} (importe)`);
  }
  if (!cifras.length) return '';
  const lista = [...new Set(cifras)].slice(0, 6).join(', ');
  return en ? `I could not check this in your data: ${lista}. Confirm it before using it.` : `No pude comprobar en tus datos: ${lista}. Confírmalo antes de usarlo.`;
}
// [v53 r2, ASI-10] ¿La respuesta del servidor sirve? Un objeto con texto. Vacía, no JSON o sin `respuesta` = error (Reintentar), no un turno del historial.
export const respuestaUtil = j => !!j && typeof j === 'object' && !Array.isArray(j) && typeof j.respuesta === 'string' && j.respuesta.trim() !== '';
