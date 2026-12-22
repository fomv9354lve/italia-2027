// «Margen»: si me quedo un rato más, ¿qué compromiso concreto se ve afectado y cuándo?
// Lógica pura y determinista: sin DOM, sin red, sin relojes, sin almacenamiento, sin modelo de lenguaje.
// Nada se muta: toda función devuelve objetos nuevos. margen_ui.js la pinta; app.js solo le pasa datos.
//
// Tiempos: minutos enteros desde la medianoche del día 0 del viaje en la zona del evento (Europe/Rome):
// instante(d,'HH:MM') = d*1440 + hora. Pasar de las 24:00 sube el día (la reserva de las 00:25 del día siguiente es
// (d+1)*1440+25). No se modelan saltos de horario de verano dentro de un cálculo: una hora local ambigua llega
// marcada {ambigua:true} y el resultado es indeterminado hasta desambiguarla con el modelo de fechas existente.
// Un campo ausente NUNCA equivale a cero: falta, y se nombra.
import { PAQUETE, ENSANCHE_CIUDAD } from '../paquete.js';

const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
const num = x => typeof x === 'number' && Number.isFinite(x);
// Evidencia del dato de tiempo, de mejor a peor. 'recta' = estimación en línea recta (no es una ruta).
const RANGO = { verificada: 0, guardada: 1, recta: 2, vencida: 3, falta: 4 };

// Fuente del tiempo de traslado: este módulo NO lo calcula, lo recibe ya resuelto como {min, max?, fuente, km?}.
//  'ruta' = ruta real (capa 1 de tiempos.js) · 'dado' = lo puso el viajero · 'estimado' = capa 0 (línea recta × factor) · 'desconocido' = sin punto.
export const FUENTES = Object.freeze(['ruta', 'dado', 'estimado', 'desconocido']);
const EV_FUENTE = { ruta: 'verificada', dado: 'verificada', plan: 'verificada', aviso: 'verificada', viajero: 'verificada', estimado: 'recta', desconocido: 'falta' };
const FUENTE_ANTIGUA = { verificada: 'dado', guardada: 'dado', recta: 'estimado', falta: 'desconocido' }; // T_evidencia de antes
// Un estimado en línea recta se ENSANCHA de forma explícita (sin calibrar; Venecia, con puentes y canales, más). Nunca es un punto.
export const COLCHON_RUTA = Object.freeze({ pct: 0.1, min: 2 });
export const ENSANCHE_ESTIMADO = Object.freeze({ factor_min: 0.8, factor_max: 1.5, extra_min: 3, ...ENSANCHE_CIUDAD.valores });
// Supuestos por omisión según el tipo de ancla. Tabla única y congelada; el viajero puede cambiarlos solo en la simulación abierta.
export const SUPUESTOS = Object.freeze({
  ancla_dura: Object.freeze({ tolerancia: 0, anticipacion: 15 }),      // vuelo, tren con boleto, entrada con hora
  reserva_comida: Object.freeze({ tolerancia: 10, anticipacion: 0 }),  // reserva de restaurante
  encuentro: Object.freeze({ tolerancia: 15, anticipacion: 0 }),       // café, paseo, «nos vemos en»
});
const ANCLA_TXT = /\b(vuelo|flight|tren|train|ferry|avi[oó]n|aeropuerto|airport)\b/i;
/**
 * Tipo de ancla a partir de campos que YA existen en la actividad. Si no se puede saber, el caso más estricto que aplique y se marca incierto.
 * fila = { boleto_obligatorio, reservado, estado, txt, tolerancia_min? }; opciones: esSlot, esComida (booleanos ya resueltos por la app).
 * Una tolerancia real en los datos de la actividad (tolerancia_min) manda sobre la de omisión.
 */
export function tipoDeAncla(fila, { esSlot = false, esComida = false } = {}) {
  let tipo, incierto = false;
  // vuelta5b: una reserva cancelada no cuenta como reservada (cancelada manda)
  const reservada = !!((fila?.reservado && !fila?.cancelada) || fila?.estado === 'reservado');
  if (fila?.boleto_obligatorio || ANCLA_TXT.test(String(fila?.txt ?? ''))) tipo = 'ancla_dura';
  else if (esSlot) tipo = reservada ? 'reserva_comida' : 'encuentro';
  else if (reservada) { if (esComida) tipo = 'reserva_comida'; else { tipo = 'ancla_dura'; incierto = true; } }
  else tipo = 'encuentro';
  const dato = fila && 'tolerancia_min' in fila && num(+fila.tolerancia_min) && +fila.tolerancia_min >= 0 && fila.tolerancia_min !== null && fila.tolerancia_min !== '';
  const sup = SUPUESTOS[tipo];
  return { tipo, incierto, tolerancia: dato ? +fila.tolerancia_min : sup.tolerancia, tolerancia_fuente: dato ? 'dato' : 'omision', anticipacion: sup.anticipacion };
}
// Tramo → {lo, hi, fuente, km?, modo?} (minutos). Número suelto = 'dado'. Sin fuente conocida o 'desconocido' → null y se nombra la falta.
function normTramo(t, evAntigua, ciudad, faltan, campo) {
  if (t === undefined || t === null) { faltan.push({ campo, motivo: 'ausente' }); return null; }
  const o = typeof t === 'object' ? t : { min: t, fuente: FUENTE_ANTIGUA[evAntigua] ?? 'dado' };
  const fuente = FUENTES.includes(o.fuente) ? o.fuente : 'desconocido';
  if (fuente === 'desconocido') { faltan.push({ campo, motivo: 'desconocido' }); return null; }
  const mn = leerDur(o.min, campo, faltan); if (mn === null) return null;
  let mx = o.max === undefined || o.max === null ? mn : leerDur(o.max, campo, faltan); if (mx === null || mx < mn) { if (mx !== null) faltan.push({ campo, motivo: 'invalido' }); return null; }
  let lo = mn, hi = mx;
  if (fuente === 'estimado') { const v = ENSANCHE_ESTIMADO[ENSANCHE_CIUDAD.clave[ciudad]] || ENSANCHE_ESTIMADO; lo = Math.max(0, Math.floor(mn * ENSANCHE_ESTIMADO.factor_min)); hi = Math.ceil(mx * v.factor_max + v.extra_min); }
  let colchon = 0;
  // ruta real: se suma el mayor entre el 10 % y 2 min (supuesto declarado en margen_ui.js); lo dado por el viajero no se toca
  if (fuente === 'ruta') { colchon = Math.max(COLCHON_RUTA.min, Math.ceil(mx * COLCHON_RUTA.pct)); lo = mn + colchon; hi = mx + colchon; }
  return { lo, hi, fuente, min: mn, colchon, km: o.km ?? null, modo: o.modo ?? null };
}

/** Instante a partir de {d,h:'HH:MM'} o de minutos ya absolutos. Inválido → null. Ambigua → null (el llamador lo distingue con esAmbigua). */
export function instante(x) {
  if (num(x)) return Number.isInteger(x) ? x : null;
  if (!x || typeof x !== 'object' || x.ambigua) return null;
  const m = HORA.exec(x.h ?? ''); if (!m || !Number.isInteger(x.d) || x.d < 0) return null;
  return x.d * 1440 + (+m[1]) * 60 + (+m[2]);
}
const esAmbigua = x => !!x && typeof x === 'object' && x.ambigua === true;
/** Minutos absolutos → {d, h:'HH:MM'} conservando el día. */
export function formatoInstante(m) {
  if (!num(m)) return null;
  const d = Math.floor(m / 1440), r = m - d * 1440;
  return { d, h: `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}` };
}

function leerInst(x, campo, faltan) {
  if (x === undefined || x === null) { faltan.push({ campo, motivo: 'ausente' }); return null; }
  if (esAmbigua(x)) { faltan.push({ campo, motivo: 'ambigua' }); return null; }
  const v = instante(x); if (v === null) { faltan.push({ campo, motivo: 'invalido' }); return null; }
  return v;
}
function leerDur(x, campo, faltan) {
  if (x === undefined || x === null) { faltan.push({ campo, motivo: 'ausente' }); return null; }
  if (!num(x) || x < 0) { faltan.push({ campo, motivo: 'invalido' }); return null; }
  return x;
}

/** Firma estable del contexto (claves ordenadas): sirve para saber si el compromiso cambió bajo la simulación. */
export function firma(ctx) {
  const ord = v => Array.isArray(v) ? v.map(ord) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ord(v[k])])) : v;
  const { ahora, ...resto } = ctx ?? {}; // la hora de «ahora» corre sola y no es un cambio del compromiso
  return JSON.stringify(ord(ctx ? resto : null));
}

// ---- llegada de cada persona, con su demora ----
function llegadaDe(a, demora, faltan, ajuste = 0, ciudad = null) {
  const id = a.id, modo = a.modo ?? 'desconocido';
  if (modo === 'servicio') {
    const listo = leerInst(a.listo, `listo:${id}`, faltan), s = a.servicio;
    const sal = Array.isArray(s?.salidas) ? s.salidas.map(instante).filter(v => v !== null) : [];
    const dur = leerDur(s?.duracion_min, `servicio_duracion:${id}`, faltan);
    if (!sal.length) faltan.push({ campo: `servicio_salidas:${id}`, motivo: 'ausente' });
    if (listo === null || !sal.length || dur === null) return null;
    const salida = sal.filter(t => t >= listo + demora).sort((p, q) => p - q)[0];
    if (salida === undefined) { faltan.push({ campo: `servicio_siguiente:${id}`, motivo: 'sin_servicio' }); return null; }
    return { lo: salida + dur, hi: salida + dur, salida, servicio: true };
  }
  const base = a.llegada;
  if (base === undefined && a.tramo !== undefined) { // listo + traslado ya resuelto (con su fuente)
    const listo = leerInst(a.listo, `listo:${id}`, faltan), tr = normTramo(a.tramo, undefined, ciudad, faltan, `tramo:${id}`);
    if (demora > 0 && modo !== 'continuo') { faltan.push({ campo: `traslado_demora:${id}`, motivo: 'no_se_traslada' }); return null; }
    if (listo === null || !tr) return null;
    const sale = listo + demora + ajuste;
    return { lo: sale + tr.lo, hi: sale + tr.hi, servicio: false, sale, tramo: tr };
  }
  let lo, hi;
  if (base && typeof base === 'object' && !esAmbigua(base) && ('min' in base || 'max' in base)) { lo = leerInst(base.min, `llegada_min:${id}`, faltan); hi = leerInst(base.max, `llegada_max:${id}`, faltan); if (lo !== null && hi !== null && lo > hi) { faltan.push({ campo: `llegada:${id}`, motivo: 'invalido' }); return null; } }
  else { lo = hi = leerInst(base, `llegada:${id}`, faltan); }
  if (lo === null || hi === null) return null;
  if (demora > 0 && modo !== 'continuo') { faltan.push({ campo: `traslado_demora:${id}`, motivo: 'no_se_traslada' }); return null; }
  const l0 = a.listo === undefined ? null : instante(a.listo);
  return { lo: lo + demora + ajuste, hi: hi + demora + ajuste, servicio: false, sale: l0 === null ? null : l0 + demora + ajuste, tramo: null };
}

const estadoDe = m => m.min >= 0 ? 'cabe' : m.max < 0 ? 'rebasa' : 'podria_afectar';
const peorEv = lista => lista.reduce((p, e) => (RANGO[e] ?? 4) > (RANGO[p] ?? 4) ? e : p, 'verificada');
const evDe = a => a.vigente === false ? 'vencida' : (a.tramo?.fuente in EV_FUENTE ? EV_FUENTE[a.tramo.fuente] : a.fuente in EV_FUENTE ? EV_FUENTE[a.fuente] : (a.evidencia in RANGO ? a.evidencia : 'falta'));

// Un compromiso (encuentro o reserva) frente a las llegadas. limite: minutos absolutos, o {lo, hi} si depende de un traslado en rango.
function evaluarCompromiso(base, limite, llegadas, actores, evid, extra = {}) {
  const Lm = typeof limite === 'number' ? { lo: limite, hi: limite } : limite, nominal = extra.nominal; delete extra.nominal;
  const maxHi = Math.max(...actores.map(a => llegadas[a.id].hi)), maxLo = Math.max(...actores.map(a => llegadas[a.id].lo));
  const intervalo = actores.some(a => llegadas[a.id].lo !== llegadas[a.id].hi) || Lm.lo !== Lm.hi;
  const conj = { min: Lm.lo - maxHi, max: Lm.hi - maxLo };
  const porActor = {};
  for (const a of actores) {
    const o = actores.find(x => x.id !== a.id), L = llegadas[a.id], Lo = llegadas[o.id];
    const m = { min: Lm.lo - L.hi, max: Lm.hi - L.lo };
    const otroCumple = Lo.hi <= Lm.lo ? true : Lo.lo > Lm.hi ? false : null;
    const exacta = !intervalo && a.modo === 'continuo' && (evid === 'verificada' || evid === 'guardada');
    porActor[a.id] = { nombre: a.nombre ?? a.id, llegada: { lo: L.lo, hi: L.hi }, sale: L.sale ?? null, tramo: L.tramo ?? null, margen: m, otro_cumple: otroCumple,
      puede_quedarse_min: exacta && otroCumple === true ? Math.max(0, m.min) : null };
    if (nominal != null) porActor[a.id].margen_nominal = { min: nominal - L.hi, max: nominal - L.lo };
  }
  const base_ = { ...base, limite: Lm.lo, limite_hi: Lm.hi, intervalo, estado: estadoDe(conj), justo: !intervalo && conj.min === 0, margen_conjunto: conj, por_actor: porActor, ...extra };
  if (nominal != null) base_.margen_nominal = { min: nominal - maxHi, max: nominal - maxLo };
  return base_;
}

// ---- núcleo: calcula sin comparar con la base ----
function calcular(ctx, demoras, opts = {}) {
  const faltan = [], avisos = [];
  const salida = { resultado: 'indeterminado', principal: null, compromisos: [], faltan, avisos, procedencia: null, hora_exacta: false, conjunto: null, alternativa: null };
  const A = Array.isArray(ctx?.actores) ? ctx.actores : [];
  const idsOk = A.length === 2 && A.every(a => a && typeof a.id === 'string' && a.id.trim()) && A[0].id !== A[1].id;
  if (!idsOk) { faltan.push({ campo: 'participantes', motivo: 'no_inequivocos' }); return salida; }
  for (const k of Object.keys(demoras || {})) if (!A.some(a => a.id === k)) { faltan.push({ campo: `demora:${k}`, motivo: 'persona_desconocida' }); return salida; }
  const dem = {};
  for (const a of A) { const d = demoras?.[a.id] ?? 0; if (!num(d) || d < 0) { faltan.push({ campo: `demora:${a.id}`, motivo: 'invalido' }); return salida; } dem[a.id] = d; }
  const enc = ctx.encuentro ?? null, res = ctx.reserva ?? null;
  if (!enc && !res) { faltan.push({ campo: 'compromiso', motivo: 'no_identificable' }); return salida; }

  const llegadas = {};
  for (const a of A) { const l0 = instante(a.listo), aj = opts.salirAhora === a.id && l0 !== null && num(ctx.ahora) ? Math.min(0, ctx.ahora - l0) : 0; const l = llegadaDe(a, dem[a.id], faltan, aj, ctx.ciudad ?? null); if (l) llegadas[a.id] = l; }
  if (Object.keys(llegadas).length < 2) { // sin llegada de alguien no hay hora que dar: el compromiso se nombra, sin número
    if (enc) salida.compromisos.push({ id: 'encuentro', nombre: enc.nombre ?? null, hora: instante(enc.h), estado: 'indeterminado', margen_conjunto: null, faltan: [...faltan], parcial: false });
    if (res) salida.compromisos.push({ id: 'reserva', nombre: res.nombre ?? null, hora: instante(res.R), estado: 'indeterminado', margen_conjunto: null, faltan: [...faltan], parcial: false });
    salida.principal = salida.compromisos[0]?.id ?? null;
    return salida;
  }
  const evActores = A.map(evDe);
  const conInterv = A.some(a => llegadas[a.id].lo !== llegadas[a.id].hi);

  const cs = [];
  // Encuentro acordado: H y, si se acordó, tolerancia W. Sin W no se asume 0: magnitud parcial.
  if (enc) {
    const f = [], H = leerInst(enc.h, 'encuentro_hora', f), Wraw = opts.tolerancia ?? enc.tolerancia;
    const W = Wraw === undefined || Wraw === null ? (f.push({ campo: 'encuentro_tolerancia', motivo: 'ausente' }), null) : leerDur(Wraw, 'encuentro_tolerancia', f);
    const An = enc.anticipacion === undefined || enc.anticipacion === null ? 0 : leerDur(enc.anticipacion, 'encuentro_anticipacion', f);
    if (H === null || An === null) { cs.push({ id: 'encuentro', nombre: enc.nombre ?? null, hora: H, estado: 'indeterminado', margen_conjunto: null, faltan: f, parcial: false }); }
    else {
      const parcial = W === null, ev = peorEv(evActores);
      const c = evaluarCompromiso({ id: 'encuentro', nombre: enc.nombre ?? null, id_ancla: enc.id ?? null, hora: H, parcial, faltan: parcial ? f : [], rotulo: parcial ? 'sin_tolerancia' : null,
        anticipacion: An, tolerancia: W, tipo: enc.tipo ?? null, tipo_incierto: !!enc.tipo_incierto, tolerancia_fuente: opts.tolerancia != null ? 'viajero' : (enc.tolerancia_fuente ?? 'dato') },
      H + (parcial ? 0 : W) - An, llegadas, A, ev, { _ev: ev, nominal: H - An });
      c.nivel = c.margen_nominal.min >= 0 ? 'nominal' : c.estado === 'cabe' ? 'tolerancia' : c.estado === 'rebasa' ? 'fuera' : 'incierto';
      c.depende_de_omision = c.nivel !== 'nominal' && (c.tolerancia_fuente === 'omision' || c.tipo_incierto);
      cs.push(c);
    }
  }
  // Reserva posterior: límite = R − T − M. Sin M no se asume 0: magnitud parcial «hasta la hora de llegada sin colchón».
  if (res) {
    const f = [], R = leerInst(res.R, 'reserva_hora', f), Tn = normTramo(res.T, res.T_evidencia, ctx.ciudad ?? null, f, 'reserva_tramo');
    const M = res.colchon === undefined || res.colchon === null ? (f.push({ campo: 'colchon', motivo: 'ausente' }), null) : leerDur(res.colchon, 'colchon', f);
    if (R === null || Tn === null) cs.push({ id: 'reserva', nombre: res.nombre ?? null, hora: R, estado: 'indeterminado', margen_conjunto: null, motivo: f.some(x => x.motivo === 'desconocido') ? 'sin_ruta' : undefined, faltan: f.filter(x => x.campo !== 'colchon'), parcial: false });
    else {
      const parcial = M === null, mm = parcial ? 0 : M, lim = { lo: R - Tn.hi - mm, hi: R - Tn.lo - mm }, ev = peorEv([...evActores, EV_FUENTE[Tn.fuente]]);
      const c = evaluarCompromiso({ id: 'reserva', nombre: res.nombre ?? null, hora: R, tramo: Tn, colchon: parcial ? null : M, parcial, faltan: parcial ? f : [], rotulo: parcial ? 'sin_colchon' : null }, lim, llegadas, A, ev, { evidencia_tramo: EV_FUENTE[Tn.fuente], _ev: ev });
      // Efecto físico (llegar a la reserva) separado del efecto sobre el colchón acordado.
      const maxLo = Math.max(...A.map(a => llegadas[a.id].lo)), maxHi = Math.max(...A.map(a => llegadas[a.id].hi));
      const fis = { min: R - (maxHi + Tn.hi), max: R - (maxLo + Tn.lo) };
      c.fisico = { llegada: { lo: maxLo + Tn.lo, hi: maxHi + Tn.hi }, margen: fis, pierde_reserva: fis.min >= 0 ? 'no' : fis.max < 0 ? 'si' : 'quiza' };
      if (c.estado === 'rebasa' && !parcial) c.tipo_rebasa = fis.min >= 0 ? 'consume_colchon' : fis.max < 0 ? 'pierde_reserva' : 'podria_perder';
      if (!parcial) c.colchon_consumido = Math.max(0, Math.min(M, M - fis.max));
      cs.push(c);
    }
  }
  // Puerta de evidencia: una estimación en línea recta no es una predicción puntual verificada (caso 09).
  const evTodas = peorEv([...evActores, ...(cs.find(c => c.id === 'reserva')?.evidencia_tramo ? [cs.find(c => c.id === 'reserva').evidencia_tramo] : [])]);
  for (const c of cs) {
    if (c.estado === 'indeterminado') continue;
    const ev = c._ev; delete c._ev;
    const bloqueo = ev === 'falta' ? 'sin_ruta' : ev === 'vencida' ? 'dato_vencido' : null;
    if (bloqueo) { c.referencia_aprox = c.margen_conjunto; c.lectura = c.estado; c.estado = 'indeterminado'; c.motivo = bloqueo; c.margen_conjunto = null; c.justo = false; for (const k of Object.keys(c.por_actor)) { c.por_actor[k].margen = null; c.por_actor[k].puede_quedarse_min = null; } delete c.tipo_rebasa; delete c.colchon_consumido; if (c.fisico) c.fisico.margen = null; c.margen_nominal = null; c.nivel = null; }
    else if (ev === 'recta') { c.lectura = c.estado; c.estado = 'estimado'; c.fuente_dudosa = true; avisos.push({ codigo: 'estimado_en_linea_recta', compromiso: c.id }); } // nunca «cabe» a secas
    else if (c.parcial) { c.lectura = c.estado; c.estado = 'parcial'; }
  }
  salida.compromisos = cs;
  salida.hora_exacta = cs.some(c => c.margen_conjunto && !c.parcial && c.estado !== 'estimado') && !conInterv && (evTodas === 'verificada' || evTodas === 'guardada');
  salida.procedencia = { peor: evTodas, actores: Object.fromEntries(A.map(a => [a.id, evDe(a)])), tramo: cs.find(c => c.id === 'reserva')?.tramo?.fuente ?? null };
  // Compromiso más restrictivo entre los que dan un número; si ninguno, el primero.
  const medibles = cs.filter(c => c.margen_conjunto);
  const pr = medibles.length ? medibles.reduce((p, c) => c.margen_conjunto.min < p.margen_conjunto.min ? c : p) : cs[0];
  salida.principal = pr?.id ?? null; salida.resultado = pr?.estado ?? 'indeterminado';
  // Ambos compromisos completos: límite efectivo = el menor; el colchón entra una sola vez (ya está dentro de R−T−M).
  const ce = cs.find(c => c.id === 'encuentro'), cr = cs.find(c => c.id === 'reserva');
  if (ce && cr && ce.margen_conjunto && cr.margen_conjunto && !ce.parcial && !cr.parcial) {
    const lim = Math.min(ce.limite, cr.limite), vinc = ce.limite <= cr.limite ? 'encuentro' : 'reserva';
    const maxHi = Math.max(...A.map(a => llegadas[a.id].hi)), maxLo = Math.max(...A.map(a => llegadas[a.id].lo));
    salida.conjunto = { limite_efectivo: lim, vinculante: vinc, margen: { min: lim - maxHi, max: lim - maxLo } };
  }
  if (ctx.advertencias) salida.avisos.push(...ctx.advertencias);
  return salida;
}

/**
 * Evalúa el contexto con las demoras (minutos por id de persona) como HIPÓTESIS. Cada llamada parte del mismo itinerario
 * (no acumula). Devuelve el resultado y, si hay demora, lo compara con la base: conflicto previo vs efecto incremental.
 * ctx = { actores:[{id,nombre,llegada|{min,max},modo:'continuo'|'servicio'|'desconocido',listo,servicio:{salidas,duracion_min},
 *          evidencia:'verificada'|'guardada'|'recta'|'falta',vigente,directo:{min,evidencia}}],
 *         encuentro:{h,tolerancia,nombre}|null, reserva:{R,T,T_evidencia,colchon,nombre}|null, advertencias:[…] }
 */
export function evaluar(ctx, demoras = {}, opts = {}) {
  const sim = calcular(ctx, demoras, opts);
  const hayDemora = Object.values(demoras || {}).some(v => v > 0) || !!opts.salirAhora;
  const base = hayDemora ? calcular(ctx, {}, { tolerancia: opts.tolerancia }) : sim;
  for (const c of sim.compromisos) {
    const b = base.compromisos.find(x => x.id === c.id);
    if (!c.margen_conjunto || !b?.margen_conjunto) continue;
    const previo = b.margen_conjunto.min < 0 ? { exceso_min: -b.margen_conjunto.min, culpables: Object.entries(b.por_actor).filter(([, v]) => v.llegada.hi > c.limite).map(([k]) => k) } : null;
    const delta = { min: c.margen_conjunto.min - b.margen_conjunto.min, max: c.margen_conjunto.max - b.margen_conjunto.max };
    c.base = { margen_conjunto: b.margen_conjunto, estado: b.estado };
    c.conflicto_previo = previo;
    c.efecto_incremental = delta;
    c.agrava = delta.min < 0;
  }
  sim.firma = firma(ctx);
  sim.demoras = { ...demoras }; sim.opciones = { ...opts };
  sim.alternativa = alternativaDirecta(ctx, demoras);
  return sim;
}

/**
 * Alternativa «reunirse directo en el restaurante»: SOLO una propuesta, nunca se aplica. Cada persona usa su PROPIO tramo directo
 * (actor.directo = {min, evidencia}). Sin ambos tramos verificados o guardados queda sin verificar y no promete minutos ganados.
 */
export function alternativaDirecta(ctx, demoras = {}) {
  const res = ctx?.reserva, A = Array.isArray(ctx?.actores) ? ctx.actores : [];
  const salida = { tipo: 'reunirse_en_reserva', es_propuesta: true, aplicable: false, verificada: false, minutos_ganados: null, margen: null, faltan: [], hay_directo: A.some(a => a?.directo) };
  if (!res || A.length !== 2) { salida.faltan.push({ campo: 'reserva', motivo: 'no_identificable' }); return salida; }
  const f = [], R = leerInst(res.R, 'reserva_hora', f);
  const M = res.colchon === undefined || res.colchon === null ? null : leerDur(res.colchon, 'colchon', f);
  const llegadas = [];
  for (const a of A) {
    const listo = leerInst(a.listo, `listo:${a.id}`, f), dm = leerDur(a.directo?.min, `directo:${a.id}`, f);
    const ev = a.directo?.evidencia;
    if (ev === 'recta' || ev === 'falta' || !(ev in RANGO) || a.vigente === false) f.push({ campo: `directo:${a.id}`, motivo: 'sin_verificar' });
    llegadas.push(listo !== null && dm !== null ? listo + (demoras?.[a.id] ?? 0) + dm : null);
  }
  salida.faltan = f;
  if (f.length || R === null) return salida;
  const lim = R - (M ?? 0), margen = lim - Math.max(...llegadas);
  salida.verificada = true; salida.margen = margen; salida.rotulo = M === null ? 'sin_colchon' : null;
  const actual = calcular(ctx, demoras).compromisos.find(c => c.id === 'reserva');
  // Solo hay «minutos ganados» si el efecto actual también es un número real (no una estimación recta ni una falta).
  if (actual?.margen_conjunto && actual.estado !== 'parcial') salida.minutos_ganados = margen - actual.margen_conjunto.min;
  return salida;
}

/** Sesión de simulación: fija la versión del compromiso con la que se empezó. */
export const crearSesion = ctx => ({ firma: firma(ctx) });
/**
 * Caso 12: si el compromiso cambió mientras el detalle estaba abierto, la simulación vieja se invalida y se recalcula
 * contra la versión vigente. No escribe nada: devuelve la sesión nueva y el resultado.
 */
export function reevaluar(sesion, ctxVigente, demoras = {}) {
  const obsoleta = !sesion || sesion.firma !== firma(ctxVigente);
  return { obsoleta, sesion: crearSesion(ctxVigente), resultado: evaluar(ctxVigente, demoras) };
}

/**
 * Contexto a partir del plan real. Función pura: app.js inyecta lo suyo. El traslado NO se calcula aquí: `traslado(a, b, ciudad)` es el
 * ÚNICO adaptador de la app y devuelve {min, fuente, km?, modo?} tomado de motor/tiempos.js (hoy solo capa 0 = 'estimado'), o null sin punto.
 * Anclas: el modelo NO distingue un «encuentro acordado» de una actividad compartida. Se toma como ancla la primera actividad de los DOS
 * que sigue a esta en el día (la misma fila a la que la app ya le pone su bloque Reencuentro). Su tipo y tolerancia son supuestos
 * por omisión (SUPUESTOS) salvo que la fila traiga `tolerancia_min`. La llegada de la otra persona se supone la hora del plan
 * (o su aviso `llega_h`), y se dice. Solo para actividades MÍAS: «me quedo un rato más» no tiene sentido sobre la actividad del otro.
 */
// v51 (A4): con `esAterrizaje` (lo inyecta app.js desde reglas.js), un aterrizaje sin duración anotada termina al aterrizar + margenAterrizaje.min
// (migración y equipaje), y si la otra persona aterriza ese día antes del encuentro sin ese margen, su llegada supuesta es aterrizar + 75 a 90 min, no la del plan.
export function contextoDesdePlan({ p, plan = [], traslados = [], yo, otro, nombre = x => x, coords, traslado, ciudad, esSlot = () => false, esComida = () => false, titulo = x => x?.txt, ahora = null, rutaUrl = null, reservaDe = null, esAterrizaje = null, margenAterrizaje = { min: 75, max: 90 } } = {}) {
  if (!p || p.quien !== yo || esSlot(p) || (otro !== 'osv' && otro !== 'lau') || otro === yo) return null;
  const min = h => { const m = HORA.exec(h ?? ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const mp = min(p.h), dia = p.d, hh = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const mismo = plan.filter(x => x && !x.borrado && (x.d === dia || x.d === undefined) && min(x.h) !== null); // las comidas elegidas del hilo no traen d
  const sig = mp === null ? null : mismo.filter(x => x.id !== p.id && min(x.h) > mp && x.quien === 'ambos').sort((a, b) => min(a.h) - min(b.h))[0];
  // Compromisos propios con hora fija que siguen a esta actividad (reserva, entrada con boleto o traslado): también son «el siguiente compromiso» de esta persona.
  const propios = [...mismo.filter(x => x.id !== p.id && x.quien === yo && ((x.reservado && !x.cancelada) || x.boleto_obligatorio)).map(x => ({ x, m: min(x.h), nombre: titulo(x) })),
    ...(traslados || []).filter(t => t && !t.borrado && t.d === dia && (t.quien === undefined || t.quien === 'ambos' || t.quien === yo) && min(t.sale) !== null).map(t => ({ x: t, m: min(t.sale), nombre: `${t.de} → ${t.a}` }))]
    .filter(c => mp !== null && c.m > mp).sort((a, b) => a.m - b.m);
  const ctx = { zona: PAQUETE.zona, ciudad: ciudad ?? null, actores: [], encuentro: null, reserva: null, advertencias: [] };
  const dur = Number.isFinite(+p.dur_min) && +p.dur_min > 0 ? +p.dur_min : null;
  const yoA = { id: yo, nombre: nombre(yo), modo: 'continuo' }, otroA = { id: otro, nombre: nombre(otro), modo: 'continuo' };
  if (mp !== null && dur !== null) yoA.listo = { d: dia, h: hh(mp + dur) };
  const aterrizo = typeof esAterrizaje === 'function' && mp !== null && dur === null && esAterrizaje(p);
  if (aterrizo) yoA.listo = { d: dia, h: hh(mp + margenAterrizaje.min) };
  if (!sig) {
    ctx.actores = [yoA, { ...otroA }];
    // Causa dicha en palabras: sin hora, solo un compromiso propio (que esta simulación aún no mide) o ningún encuentro después.
    ctx.causa = mp === null ? { codigo: 'sin_hora' } : propios[0] ? { codigo: 'solo_propio', nombre: propios[0].nombre, h: hh(propios[0].m) } : { codigo: 'sin_encuentro', sin_punto: typeof coords === 'function' ? !coords(p) : null }; // v51 (N2)
    return ctx;
  }
  const cp = coords(p), cs = coords(sig);
  if (!cp || !cs) ctx.sin_punto = [!cp ? titulo(p) : null, !cs ? titulo(sig) : null].filter(Boolean);
  yoA.tramo = cp && cs ? (() => { const t = traslado(cp, cs, ciudad); return t ? { ...t } : { min: 0, fuente: 'dado' }; })() : { fuente: 'desconocido' };
  const aviso = sig.llega_quien === otro && /^\d{2}:\d{2}$/.test(sig.llega_h || '') ? sig.llega_h : null;
  otroA.llegada = { d: dia, h: aviso ?? sig.h }; otroA.fuente = aviso ? 'aviso' : 'plan'; otroA.supuesto = aviso ? { fuente: 'aviso', min: Math.max(0, min(aviso) - min(sig.h)) } : { fuente: 'plan' };
  if (!aviso && typeof esAterrizaje === 'function') {
    // Su aterrizaje de ese día antes del encuentro, sin otra actividad de los dos en medio.
    const at = mismo.filter(x => x.quien === otro && esAterrizaje(x) && min(x.h) <= min(sig.h) && !mismo.some(y => y.quien === 'ambos' && y.id !== sig.id && min(y.h) > min(x.h) && min(y.h) < min(sig.h))).sort((a, b) => min(b.h) - min(a.h))[0];
    const la = at ? min(at.h) : null;
    if (la !== null && la + margenAterrizaje.min > min(sig.h)) {
      otroA.llegada = { min: { d: dia, h: hh(la + margenAterrizaje.min) }, max: { d: dia, h: hh(la + margenAterrizaje.max) } };
      otroA.supuesto = { fuente: 'aterrizaje', h: hh(la), min: margenAterrizaje.min, max: margenAterrizaje.max };
    }
  }
  ctx.actores = [yoA, otroA];
  const t = tipoDeAncla(sig, { esSlot: esSlot(sig), esComida: esComida(sig) });
  ctx.encuentro = { id: sig.id, h: { d: dia, h: sig.h }, nombre: titulo(sig), tipo: t.tipo, tipo_incierto: t.incierto, tolerancia: t.tolerancia, tolerancia_fuente: t.tolerancia_fuente, anticipacion: t.anticipacion };
  // D-N4: si la actividad del encuentro tiene además una reserva con otra hora (reservaDe la dice: {h, nombre}), hay dos compromisos. El tramo es el mismo (mismo lugar);
  // el colchón no se inventa: sin él la reserva se evalúa «hasta la hora de llegada sin colchón».
  const rv = typeof reservaDe === 'function' ? reservaDe(sig, dia) : null;
  if (rv && /^\d{1,2}:\d{2}$/.test(rv.h || '') && min(rv.h) !== min(sig.h)) ctx.reserva = { R: { d: dia, h: rv.h }, nombre: rv.nombre ?? null, T: { ...yoA.tramo } };
  if (cp && cs && rutaUrl) ctx.ruta_url = rutaUrl(cp, cs);
  if (num(ahora) && mp !== null && dur !== null && ahora >= mp && ahora < mp + dur) ctx.ahora = instante({ d: dia, h: hh(ahora) });
  const entre = mismo.filter(x => x.id !== p.id && x.id !== sig.id && min(x.h) > mp && min(x.h) < min(sig.h) && x.quien !== 'ambos');
  if (entre.length) ctx.advertencias.push({ codigo: 'tramo_acotado', textos: entre.map(x => titulo(x)) });
  const antes = propios.filter(c => c.m < min(sig.h));
  if (antes.length) ctx.advertencias.push({ codigo: 'compromiso_propio_antes', textos: antes.map(c => `${c.nombre} (${hh(c.m)})`) });
  if (aterrizo) ctx.advertencias.push({ codigo: 'margen_aterrizaje', min: margenAterrizaje.min, max: margenAterrizaje.max });
  return ctx;
}
