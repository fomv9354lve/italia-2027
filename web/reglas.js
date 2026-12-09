// «¿Qué me falta?»: motor de reglas fijo. Sin red, sin IA: recibe el estado y devuelve hallazgos.
// Cada hallazgo: {regla, sev: 'rojo'|'ambar'|'info', d, txt, evidencia:{tabla,id}, accion}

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
// Nombres de día, meses y ciudades para mostrar en cada idioma (los datos siguen en español)
export const DIA_ES = { dom: 'domingo', lun: 'lunes', mar: 'martes', mie: 'miércoles', jue: 'jueves', vie: 'viernes', sab: 'sábado' };
export const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIA_EN = { dom: 'Sunday', lun: 'Monday', mar: 'Tuesday', mie: 'Wednesday', jue: 'Thursday', vie: 'Friday', sab: 'Saturday' };
export const MESES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const CIU_EN = { Roma: 'Rome', 'Nápoles': 'Naples', Pompeya: 'Pompeii', Florencia: 'Florence', Venecia: 'Venice' };
export const ciu = c => IDIOMA === 'es' ? c : (CIU_EN[c] || c);
export const MOMENTO_EN = { desayuno: 'breakfast', comida: 'lunch', aperitivo: 'aperitivo', cena: 'dinner' };
export const momentoEn = m => IDIOMA === 'es' ? m : (MOMENTO_EN[m] || m);
const cap = s => s[0].toUpperCase() + s.slice(1);
// Una fecha 'AAAA-MM-DD' es una fecha de calendario: no se pasa por zona horaria (si no, sale un día antes en América).
// Un instante con hora ('2026-12-07T10:00:00Z') sí se muestra en la hora local de quien lo mira.
export function fechaCal(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f ?? '').trim());
  if (m) return { y: +m[1], m: +m[2] - 1, d: +m[3] };
  const d = new Date(f); return isNaN(d) ? null : { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
}
export const fechaTxt = f => { const c = fechaCal(f); return c ? tr(`${MESES_EN[c.m]} ${c.d}`, `${c.d} de ${MESES_ES[c.m]}`) : String(f ?? ''); };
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

// ¿Abre el lugar ese día a esa hora? true/false, o null si no se sabe (sin horario estructurado para ese día).
export function abre(lugar, d, h) {
  if (!lugar) return null;
  if (cierraDia(lugar.cierra, d)) return false;
  if (!lugar.horario) return null;
  const rangos = lugar.horario[dow(d)];
  if (rangos === undefined) return null;
  if (!rangos || !rangos.length) return false;
  if (!h) return true;
  const m = min(h);
  return rangos.some(([a, b]) => { let x = min(a), y = min(b); if (y <= x) y += 1440; return m >= x && m <= y; });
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
//  4. Sin ♥ en común pero cada uno con ♥ en algún lugar vivo: empate entre los lugares vivos con ♥.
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
  if (dobles.length > 1) return { tipo: 'empate', opciones: dobles, decide: turno };
  if (lo.size && ll.size) return { tipo: 'empate', opciones: vivas.filter(id => lo.has(id) || ll.has(id)), decide: turno };
  if (lo.size || ll.size) return { tipo: 'esperando', falta: lo.size ? 'lau' : 'osv' };
  return { tipo: 'sin_votos', vivas: vivas.length };
}

// Quién decide el siguiente empate: el que NO decidió el último (sin historia, el rol lau). Se alterna.
// «Último» = el slot decidido más tarde en el viaje (día y momento; si faltan, el orden de la lista). No depende de «editado»:
// reservar o editar un slot ya decidido no voltea el turno, y funciona sin señal.
const ORDEN_MOMENTO = ['desayuno', 'comida', 'aperitivo', 'cena'];
export function reglasVotoAceptadas(acuerdos = []) {
  return ['veto', 'elige', 'empate'].every(id => acuerdos.some(a => a.id === id && a.osv === true && a.lau === true));
}

// Turno de empate (P2 de Codex, 9-dic): decide quien NO decidió el último empate EN EL TIEMPO. El último es el de
// `decidido_en` más reciente; las filas sin decidido_en (anteriores a la columna) cuentan como más viejas que cualquiera
// con fecha y entre ellas se ordenan por el viaje (día, momento, id). Sin historia decide lau. El servidor debe usar lo mismo.
export function turnoEmpate(slots) {
  const dec = (slots || []).filter(s => s.decidido_por);
  if (!dec.length) return 'lau';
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
  if (r.tipo === 'esperando') {
    if (voto[r.falta]) return tr(`${nombre(r.falta)} still needs a ♥ on an option that is still open`, `falta un ♥ de ${nombre(r.falta)} en una opción que siga abierta`);
    return tr(`waiting for ${nombre(r.falta)}'s vote`, `esperando el voto de ${nombre(r.falta)}`);
  }
  if (voto.osv || voto.lau) return tr('no option has a ♥ yet', 'ninguna opción tiene ♥ todavía');
  return tr('no votes yet', 'todavía sin votos');
}

export function revisar(E, hoy = new Date()) {
  const out = [];
  const add = (regla, sev, d, txt, evidencia, accion) => out.push({ regla, sev, d, txt, evidencia, accion });
  const plan = vivos(E.plan), hoteles = vivos(E.hoteles), tras = vivos(E.traslados), pagos = vivos(E.pagos);
  const lug = Object.fromEntries(vivos(E.lugares).map(l => [l.id, l]));
  const ciudadDe = d => (E.ciudades || {})[d];

  // 1. Noche sin hotel (noches del 3 al 17)
  for (const d of DIAS.slice(0, -1)) {
    if (!hoteles.some(h => h.desde <= d && d < h.hasta))
      add('noche_sin_hotel', 'rojo', d, tr(`Night of ${diaMes(d)} has no hotel${ciudadDe(d) ? ' in ' + ciu(ciudadDe(d)) : ''}`, `La noche del ${diaMes(d)} no tiene hotel${ciudadDe(d) ? ' en ' + ciu(ciudadDe(d)) : ''}`), null, 'agregar_hotel');
  }
  // 2. Traslado entre ciudades sin boleto
  for (const d of DIAS.slice(1)) {
    if (ciudadDe(d) && ciudadDe(d - 1) && ciudadDe(d) !== ciudadDe(d - 1)) {
      const t = tras.find(t => t.d === d);
      if (!t) add('traslado_falta', 'rojo', d, tr(`No transfer planned from ${ciu(ciudadDe(d - 1))} to ${ciu(ciudadDe(d))}`, `Falta el traslado de ${ciu(ciudadDe(d - 1))} a ${ciu(ciudadDe(d))}`), null, 'agregar_traslado');
      else if (!t.boleto) add('traslado_sin_boleto', fechaLimite(t.compra_antes, hoy), d, tr(`${t.de} → ${t.a}: no ticket yet${t.compra_antes ? ' · buy before ' + fTxt(t.compra_antes) : ''}`, `${t.de} → ${t.a}: aún sin boleto${t.compra_antes ? ' · cómpralo antes del ' + fTxt(t.compra_antes) : ''}`), { tabla: 'traslados', id: t.id }, 'marcar_boleto');
    }
  }
  // 3. Entrada obligatoria sin reserva
  for (const p of plan) if (p.boleto_obligatorio && !p.reservado)
    add('entrada_sin_reserva', fechaLimite(p.compra_antes, hoy), p.d, tr(`${p.txt}: still need to buy the ticket${p.compra_antes ? ' (before ' + fTxt(p.compra_antes) + ')' : ''}`, `${p.txt}: falta comprar la entrada${p.compra_antes ? ' (antes del ' + fTxt(p.compra_antes) + ')' : ''}`), { tabla: 'plan', id: p.id }, 'marcar_reservado');
  // 4. Comida ancla sin decidir / elegida sin reservar
  const turno = turnoEmpate(E.slots || []);
  for (const s of E.slots || []) {
    if (!s.ancla) continue;
    if (s.estado === 'abierto') {
      // Con quién mira (E.yo) y la lista de votos enviados, solo cuenta lo que esa persona puede ver (voto sellado).
      const sellado = E.yo && E.votos_enviados !== undefined, env = sellado ? estadoEnvio(E.votos_enviados, s.id, E.yo) : null;
      const vv = sellado ? votosVisibles(E.votos || [], s.id, E.yo, E.votos_enviados) : (E.votos || []);
      const r = resultado(s, E.candidatas || [], vv, turno);
      const txt = env === 'sin_enviar' ? tr(`waiting for ${nombre(E.yo)}'s vote to be sent`, `falta enviar el voto de ${nombre(E.yo)}`)
        : env === 'falta_otro' ? tr(`waiting for ${nombre(E.yo === 'osv' ? 'lau' : 'osv')}'s vote`, `esperando el voto de ${nombre(E.yo === 'osv' ? 'lau' : 'osv')}`)
        : !reglasVotoAceptadas(E.acuerdos) ? tr('review the proposed voting rules in Agreements', 'revisar las reglas propuestas en Acuerdos')
        : letreroResultado(r, quienVoto(s, E.candidatas || [], vv), E.yo);
      add('ancla_sin_decidir', diasPara(s.d, hoy) < 45 ? 'rojo' : 'ambar', s.d, tr(`${cap(momentoEn(s.momento))}, ${diaMes(s.d)}: ${txt}`, `${cap(momentoEn(s.momento))} del ${diaMes(s.d)}: ${txt}`), { tabla: 'slots', id: s.id }, 'votar');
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
  }
  for (const s of E.slots || []) {
    const l = s.elegido && lug[s.elegido];
    if (l && abre(l, s.d, s.reserva_hora || s.h || MOMENTO_H[s.momento]) === false) add('cerrado', 'rojo', s.d, tr(`${l.nombre} is closed on ${diaTxt(s.d)}`, `${l.nombre} no abre ${diaTxt(s.d)}`), { tabla: 'slots', id: s.id }, 'cambiar');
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
    if (s.ancla && s.estado === 'abierto') for (const c of (E.candidatas || []).filter(c => c.slot_id === s.id)) {
      const lc = lug[c.lugar_id];
      if (lc && abre(lc, s.d, s.h || MOMENTO_H[s.momento]) === false) add('candidata_cerrada', 'ambar', s.d, tr(`${lc.nombre} is closed on ${diaTxt(s.d)}, but it's still an option for ${momentoEn(s.momento)}`, `${lc.nombre} no abre ${diaTxt(s.d)}, pero sigue como opción para ${momentoEn(s.momento)}`), { tabla: 'slots', id: s.id }, 'votar');
    }
  }
  // 6. Doble comida en el mismo momento (plan y slot a la vez)
  for (const s of E.slots || []) {
    if (!s.elegido || s.momento === 'aperitivo') continue;
    const choque = plan.find(p => p.d === s.d && p.quien === 'ambos' && p.lugar_id && lug[p.lugar_id]?.tipo === 'comida' && p.lugar_id !== s.elegido && Math.abs(min(p.h) - min(s.h || MOMENTO_H[s.momento])) < 120);
    if (choque) add('doble_comida', 'rojo', s.d, tr(`Two ${momentoEn(s.momento)} plans on ${diaMes(s.d)}: ${lug[s.elegido]?.nombre} and ${lug[choque.lugar_id]?.nombre}`, `Dos planes de ${momentoEn(s.momento)} el ${diaMes(s.d)}: ${lug[s.elegido]?.nombre} y ${lug[choque.lugar_id]?.nombre}`), { tabla: 'plan', id: choque.id }, 'quitar');
  }
  // 7. Carril del rol lau vacío muchas horas
  for (const d of DIAS) {
    // Huecos reales: cada entrada ocupa [inicio, inicio + duración] (60 min si no se sabe), no solo su hora de inicio.
    const bloques = plan.filter(p => p.d === d && (p.quien === 'lau' || p.quien === 'ambos') && p.h).map(p => [min(p.h), min(p.h) + (Number(p.dur_min) || 60)]).sort((a, b) => a[0] - b[0]);
    let cursor = 9 * 60;
    for (const [a, b] of [...bloques, [21 * 60, 21 * 60]]) {
      const ini = Math.max(cursor, 9 * 60), fin = Math.min(a, 21 * 60);
      if (fin - ini > 5 * 60) { add('lau_vacio', 'ambar', d, tr(`${nombre('lau')} has nothing planned from ${hh(ini)} to ${hh(fin)}`, `${nombre('lau')} no tiene nada planeado de ${hh(ini)} a ${hh(fin)}`), null, 'proponer'); break; }
      cursor = Math.max(cursor, b);
    }
  }
  // 8. Reencuentro imposible: lo último separado termina después de lo primero juntos
  for (const d of DIAS) {
    const dia = plan.filter(p => p.d === d).sort((a, b) => min(a.h) - min(b.h));
    for (const j of dia.filter(p => p.quien === 'ambos')) {
      for (const s of dia.filter(p => p.quien !== 'ambos' && p.dur_min && min(p.h) < min(j.h))) {
        const fin = min(s.h) + s.dur_min;
        if (fin > min(j.h)) add('reencuentro', 'ambar', d, tr(`${s.txt} (${nombre(s.quien)}) ends at ${hh(fin)}, but you meet at ${j.h}`, `${s.txt} (${nombre(s.quien)}) termina a las ${hh(fin)}, pero se ven a las ${j.h}`), { tabla: 'plan', id: s.id }, 'ajustar');
      }
    }
  }
  // 9. Ficha sin fuente o vieja
  const usados = new Set([...plan.map(p => p.lugar_id), ...(E.candidatas || []).map(c => c.lugar_id), ...(E.slots || []).map(s => s.elegido)].filter(Boolean));
  // P18: un lugar vetado en todas las comidas donde era candidato, que no está elegido ni en el plan, ya no es pendiente de nadie.
  const descartado = id => { const cs = (E.candidatas || []).filter(c => c.lugar_id === id); return cs.length > 0 && !plan.some(p => p.lugar_id === id) && !(E.slots || []).some(s => s.elegido === id) && cs.every(c => (E.votos || []).some(v => v.slot_id === c.slot_id && v.lugar_id === id && v.valor === 'veto')); };
  for (const id of usados) {
    const l = lug[id]; if (!l) continue;
    if (l.veredicto === 'TRAMPA') add('trampa', 'rojo', null, tr(`${l.nombre} is flagged as a tourist trap`, `${l.nombre} está marcado como trampa para turistas`), { tabla: 'lugares', id }, 'quitar');
    else if (!l.fuente || !l.verificado) add('ficha_sin_fuente', 'info', null, tr(`${l.nombre}: no verified source yet`, `${l.nombre}: aún sin fuente verificada`), { tabla: 'lugares', id }, 'verificar');
    else if (diasEntre(new Date(l.verificado), hoy) > 60) add('ficha_vieja', 'info', null, tr(`${l.nombre}: last verified ${diasEntre(new Date(l.verificado), hoy)} days ago`, `${l.nombre}: se verificó hace ${diasEntre(new Date(l.verificado), hoy)} días`), { tabla: 'lugares', id }, 'verificar');
    if (l.tanque && l.para !== 'osv' && !descartado(id)) add('tanque', 'rojo', null, tr(`${l.nombre} has a live seafood tank`, `${l.nombre} tiene pecera con mariscos vivos`), { tabla: 'lugares', id }, 'quitar');
  }
  // 10. Pagos sin clasificar
  for (const p of pagos) if (!p.reparto && (hoy - new Date(p.fecha)) > 864e5)
    add('pago_sin_clasificar', 'rojo', null, tr(`Payment of ${p.monto} ${p.moneda}${p.comercio ? ' at ' + p.comercio : ''} isn't split yet`, `Pago de ${p.monto} ${p.moneda}${p.comercio ? ' en ' + p.comercio : ''} sin repartir`), { tabla: 'pagos', id: p.id }, 'clasificar');
  // 11. Documentos y tareas con fecha
  for (const t of vivos(E.tareas)) if (!t.hecho && t.fecha) {
    const dd = diasEntre(hoy, new Date(t.fecha));
    add('tarea', dd < 0 ? 'rojo' : dd < 14 ? 'ambar' : 'info', null, `${t.txt} · ${dd < 0 ? tr('overdue', 'vencida') : tr('in ' + dd + ' ' + plural(dd, 'day', 'days'), 'en ' + dd + ' ' + plural(dd, 'día', 'días'))}`, { tabla: 'tareas', id: t.id }, 'hecho');
  }
  // 12. Día sin respiro
  for (const d of DIAS) {
    for (const r of ['osv', 'lau']) {
      const ocup = plan.filter(p => p.d === d && (p.quien === r || p.quien === 'ambos')).reduce((s, p) => s + (p.dur_min || 60), 0);
      if (ocup > 9 * 60) { add('sin_respiro', 'ambar', d, tr(`${nombre(r)} has ${Math.round(ocup / 60)} h planned on ${diaMes(d)}`, `${nombre(r)} tiene ${Math.round(ocup / 60)} h planeadas el ${diaMes(d)}`), null, 'aligerar'); break; }
    }
  }
  return out.sort((a, b) => rank(a.sev) - rank(b.sev) || (a.d ?? 99) - (b.d ?? 99));
}

function fechaLimite(f, hoy) { if (!f) return 'ambar'; const dd = diasEntre(hoy, new Date(f)); return dd < 7 ? 'rojo' : 'ambar'; }
function diasPara(d, hoy) { return diasEntre(hoy, fecha(d)); }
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
  const m = (p.moneda || 'EUR').toUpperCase();
  if (m === 'EUR') return +p.monto;
  const r = tc?.r?.[m];
  return r ? +p.monto / r : null;
}
// Devuelve { saldo (positivo: lau le debe a osv), gastado, sinTC: pagos que no se pudieron convertir }.
export function saldo(pagos, tc) {
  let s = 0, gastado = 0; const sinTC = [];
  for (const p of vivos(pagos).filter(p => p.reparto)) {
    const m = aEur(p, tc); if (m == null) { sinTC.push(p); continue; }
    gastado += m;
    const deuda = p.reparto === 'mitad' ? m / 2 : (p.reparto !== p.pagado_por ? m : 0);
    s += p.pagado_por === 'osv' ? deuda : -deuda;
  }
  return { saldo: s, gastado, sinTC };
}
// Los nombres NO viven en el código (paquete público): salen de la tabla miembros tras el login (app.js llena NOMBRES).
// Sin ellos, un respaldo neutro por rol; nunca el código interno («osv», «lau») en pantalla.
export const NOMBRES = {};
const RESPALDO = { osv: ['Traveler A', 'Viajero A'], lau: ['Traveler B', 'Viajera B'] };
export const nombre = r => r === 'ambos' ? tr('both of you', 'los dos') : (NOMBRES[r] || (RESPALDO[r] ? tr(...RESPALDO[r]) : r));

export function resumen(hallazgos) {
  return {
    decidir: hallazgos.filter(h => h.regla === 'ancla_sin_decidir').length,
    reservar: hallazgos.filter(h => ['ancla_sin_reserva', 'entrada_sin_reserva', 'traslado_sin_boleto', 'noche_sin_hotel', 'traslado_falta'].includes(h.regla)).length,
    rojos: hallazgos.filter(h => h.sev === 'rojo').length,
  };
}

// Frases de las reglas que nombran a una persona. Solo estas se reescriben en segunda persona;
// el contenido que escribe la gente o viene de una ficha (planes, lugares, tareas) nunca se toca.
const REGLAS_CON_NOMBRE = new Set(['ancla_sin_decidir', 'lau_vacio', 'sin_respiro']);
export function aTi(h, yo) {
  const s = String(h?.txt ?? '');
  if (!h || !REGLAS_CON_NOMBRE.has(h.regla)) return s;
  const n = nombre(yo);
  if (IDIOMA === 'es') return s.replace(`el voto de ${n}`, 'tu voto').replace(new RegExp(`^${n} no tiene `), 'No tienes ').replace(new RegExp(`^${n} tiene `), 'Tienes ').replace(new RegExp(`decide ${n}\\b`), 'decides tú');
  return s.replace(`for ${n}'s vote`, 'for your vote').replace(new RegExp(`^${n} has `), 'You have ').replace(new RegExp(`\\b${n} decides\\b`), 'you decide');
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
export const puedeEnviarVoto = (votos, enviados, slot_id, yo) => enviados !== undefined && estadoEnvio(enviados, slot_id, yo) === 'sin_enviar' && (votos || []).some(v => v.slot_id === slot_id && v.rol === yo);

// ===== Rondas (contrato del servidor 9-dic, A3) =====
// Reabrir un slot abre una ronda nueva: la papeleta anterior queda cerrada y no cuenta. Votos y envíos se filtran por la
// ronda vigente de su slot (sin columna `ronda`, como en datos viejos o en la demo, vale 1).
export const rondaDe = x => Number.isInteger(x?.ronda) && x.ronda >= 1 ? x.ronda : 1;
export function deRondaVigente(filas = [], slots = []) {
  const r = new Map(slots.map(s => [s.id, rondaDe(s)]));
  return filas.filter(f => rondaDe(f) === (r.get(f.slot_id) ?? 1));
}
