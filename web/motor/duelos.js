// Duelos semanales (dic 2026 a abr 2027): lógica pura, sin DOM ni red.
// Cada semana, 2 o 3 duelos «¿A o B?» entre lugares reales. Cada quien elige solo; luego se ve en qué coinciden.
// Micro-aleatorización: orden_aleatorio (cuál se muestra arriba) y mostrar_otro_primero (si quien responde segundo ve la
// elección del otro antes de elegir). Esto último permite estimar complacencia sin pedirle nada a nadie.
// Fila de duelo:     {id, semana:'AAAA-MM-DD' (lunes), a_lugar, b_lugar, orden_aleatorio, mostrar_otro_primero}
// Fila de respuesta: {duelo_id, rol:'osv'|'lau', eleccion:'a'|'b', ms, vio_otro, t}
import { nombre } from '../reglas.js';

export const INICIO = '2026-12-14', FIN = '2027-04-30';

// Generador pseudoaleatorio con semilla (mulberry32): mismos datos y semilla, mismos duelos.
export function hashSemilla(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(semilla) {
  let a = typeof semilla === 'number' ? semilla >>> 0 : hashSemilla(semilla);
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const iso = d => d.toISOString().slice(0, 10);
const lunes = f => { const d = new Date(f + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return iso(d); };
// Lunes de cada semana entre dos fechas (ambas incluidas).
export function semanas(desde = INICIO, hasta = FIN) {
  const out = []; let d = new Date(lunes(desde) + 'T00:00:00Z'); const fin = new Date(hasta + 'T00:00:00Z');
  while (d <= fin) { out.push(iso(d)); d.setUTCDate(d.getUTCDate() + 7); }
  return out;
}
export const semanaDe = f => lunes(f);
export const mesDe = semana => String(semana).slice(0, 7);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mesTxt = m => { const [y, n] = m.split('-').map(Number); return `${MESES[n - 1]} de ${y}`; };

// Lugares elegibles: recomendaciones.json + lugares de la ruta ({id, nombre, ciudad, tipo, ...}). Sin duplicados, sin trampas ni cerrados.
export function elegibles(recos = [], ruta = []) {
  const m = new Map();
  for (const l of [...recos, ...ruta]) {
    if (!l || !l.id || !l.nombre || m.has(l.id)) continue;
    if (l.veredicto === 'TRAMPA' || l.veredicto === 'CERRADO' || l.abierto_mayo_2027 === false) continue;
    m.set(l.id, l);
  }
  return [...m.values()];
}

const llave = (a, b) => [a, b].sort().join('|');
// Qué tan interesante es el par: misma ciudad (se compite por el mismo hueco), mismo tipo = comparables.
// Distinto «para» (uno de cada quien) aporta más información sobre en qué difieren.
function valor(a, b) {
  let v = 0;
  if (a.ciudad === b.ciudad) v += 2;
  if (a.tipo === b.tipo) v += 1;
  if ((a.para || 'ambos') !== (b.para || 'ambos')) v += 1.5;
  return v;
}

// Genera los duelos de una semana. opciones: {n (2 o 3), semilla, usados:Set de llaves de par ya hechos, conteo:{id:veces}}
// Devuelve filas listas para insertar en `duelos` (sin id ni creado).
export function generarSemana(semana, lugares, { n, semilla = 'insieme', usados = new Set(), conteo = {} } = {}) {
  const r = rng(`${semilla}|${semana}`);
  const k = n === 2 || n === 3 ? n : (r() < 0.5 ? 2 : 3);
  const vistos = new Set(usados), uso = { ...conteo }, tomados = new Set(), out = [];
  for (let i = 0; i < k; i++) {
    let mejor = null, mejorP = -Infinity;
    for (let x = 0; x < lugares.length; x++) for (let y = x + 1; y < lugares.length; y++) {
      const a = lugares[x], b = lugares[y];
      if (vistos.has(llave(a.id, b.id)) || tomados.has(a.id) || tomados.has(b.id)) continue;
      // Pesa el valor del par, castiga lugares muy repetidos y agrega ruido para no depender del orden del arreglo.
      const p = valor(a, b) - 1.5 * ((uso[a.id] || 0) + (uso[b.id] || 0)) + r() * 1.2;
      if (p > mejorP) { mejorP = p; mejor = [a, b]; }
    }
    if (!mejor) break;
    let [a, b] = mejor; if (r() < 0.5) [a, b] = [b, a];   // quién es «A» también es azar
    vistos.add(llave(a.id, b.id)); tomados.add(a.id); tomados.add(b.id);
    uso[a.id] = (uso[a.id] || 0) + 1; uso[b.id] = (uso[b.id] || 0) + 1;
    out.push({ semana, a_lugar: a.id, b_lugar: b.id, orden_aleatorio: r() < 0.5, mostrar_otro_primero: false });
  }
  // Asignación aleatoria equilibrada de «ver al otro primero»: a lo más 1 por semana (ni la mitad de los duelos), nunca todos.
  if (out.length >= 2) out[Math.floor(r() * out.length)].mostrar_otro_primero = true;
  return out;
}

// Calendario completo dic a abr. Lleva la cuenta de pares usados y repeticiones entre semanas.
export function generarCalendario(lugares, { desde = INICIO, hasta = FIN, semilla = 'insieme', existentes = [] } = {}) {
  const usados = new Set(existentes.map(d => llave(d.a_lugar, d.b_lugar))), conteo = {};
  for (const d of existentes) { conteo[d.a_lugar] = (conteo[d.a_lugar] || 0) + 1; conteo[d.b_lugar] = (conteo[d.b_lugar] || 0) + 1; }
  const hechas = new Set(existentes.map(d => d.semana)), out = [];
  for (const s of semanas(desde, hasta)) {
    if (hechas.has(s)) continue;
    for (const d of generarSemana(s, lugares, { semilla, usados, conteo })) {
      usados.add(llave(d.a_lugar, d.b_lugar)); conteo[d.a_lugar] = (conteo[d.a_lugar] || 0) + 1; conteo[d.b_lugar] = (conteo[d.b_lugar] || 0) + 1; out.push(d);
    }
  }
  return out;
}

// Lo que ve cada quien al mostrar un duelo: lugares en el orden aleatorio, y si puede ver la elección del otro.
export function vistaDuelo(duelo, respuestas, yo) {
  const rs = respuestas.filter(r => r.duelo_id === duelo.id), mia = rs.find(r => r.rol === yo), otra = rs.find(r => r.rol !== yo);
  const [arriba, abajo] = duelo.orden_aleatorio ? ['b', 'a'] : ['a', 'b'];
  const veOtro = !mia && !!otra && !!duelo.mostrar_otro_primero;
  const reveladaOtra = !!otra && (!!mia || veOtro);
  return {
    orden: [arriba, abajo].map(x => ({ lado: x, lugar_id: x === 'a' ? duelo.a_lugar : duelo.b_lugar })),
    yaRespondi: !!mia, mia: mia ? mia.eleccion : null,
    otro: reveladaOtra ? otra.eleccion : null,       // solo si ya respondí (sellado) o el duelo es de «ver al otro primero»
    otroYaRespondio: !!otra, veOtroAntes: veOtro,
    cerrado: !!mia && !!otra,
  };
}

// Fila a insertar al responder. ms: milisegundos desde que se mostró. vio_otro lo recalcula el servidor; aquí va solo de referencia.
export function armarRespuesta(duelo, yo, eleccion, ms, respuestas = []) {
  if (!['a', 'b'].includes(eleccion)) throw new Error('Elección inválida');
  const otra = respuestas.some(r => r.duelo_id === duelo.id && r.rol !== yo);
  return { duelo_id: duelo.id, rol: yo, eleccion, ms: Math.max(0, Math.round(ms || 0)), vio_otro: !!duelo.mostrar_otro_primero && otra };
}

// Duelos cerrados (con las dos respuestas) con su lectura: coinciden o no, quién respondió segundo.
export function cerrados(duelos, respuestas) {
  const out = [];
  for (const d of duelos) {
    const o = respuestas.find(r => r.duelo_id === d.id && r.rol === 'osv'), l = respuestas.find(r => r.duelo_id === d.id && r.rol === 'lau');
    if (!o || !l) continue;
    const segundo = String(o.t || '') > String(l.t || '') ? o : l;
    out.push({ duelo: d, osv: o, lau: l, coinciden: o.eleccion === l.eleccion, segundo: segundo.rol, vio_segundo: !!segundo.vio_otro });
  }
  return out;
}

// Resumen mensual «en qué se parecen y en qué no». lugares: mapa o arreglo para sacar nombres, tipo y ciudad.
export function resumenMensual(duelos, respuestas, lugares, mes) {
  const L = Array.isArray(lugares) ? Object.fromEntries(lugares.map(l => [l.id, l])) : (lugares || {});
  const nom = id => L[id]?.nombre || id;
  const cs = cerrados(duelos, respuestas).filter(c => !mes || mesDe(c.duelo.semana) === mes);
  const elegido = (c, r) => r.eleccion === 'a' ? c.duelo.a_lugar : c.duelo.b_lugar;
  const iguales = cs.filter(c => c.coinciden), difieren = cs.filter(c => !c.coinciden);
  const por = (campo) => {
    const g = {};
    for (const c of cs) for (const id of [c.duelo.a_lugar, c.duelo.b_lugar]) {
      const k = L[id]?.[campo]; if (!k) continue;
      (g[k] ||= { k, n: 0, coinciden: 0 }); g[k].n += 0.5; g[k].coinciden += c.coinciden ? 0.5 : 0;
    }
    return Object.values(g).map(x => ({ [campo]: x.k, n: Math.round(x.n), tasa: x.n ? x.coinciden / x.n : null })).filter(x => x.n >= 1);
  };
  const tasa = cs.length ? iguales.length / cs.length : null;
  const mediana = xs => { xs = xs.filter(Number.isFinite).sort((a, b) => a - b); return xs.length ? xs[Math.floor((xs.length - 1) / 2)] : null; };
  const res = {
    mes: mes || null, n: cs.length, coinciden: iguales.length, tasa,
    se_parecen: iguales.map(c => ({ semana: c.duelo.semana, eligieron: nom(elegido(c, c.osv)), contra: nom(elegido(c, c.osv) === nom(c.duelo.a_lugar) ? c.duelo.b_lugar : c.duelo.a_lugar) })),
    difieren: difieren.map(c => ({ semana: c.duelo.semana, osv: nom(elegido(c, c.osv)), lau: nom(elegido(c, c.lau)) })),
    por_tipo: por('tipo'), por_ciudad: por('ciudad'),
    ms_mediana: { osv: mediana(cs.map(c => c.osv.ms)), lau: mediana(cs.map(c => c.lau.ms)) },
  };
  res.texto = textoResumen(res);
  return res;
}

function textoResumen(r) {
  if (!r.n) return 'Todavía no hay duelos contestados por los dos este mes.';
  const pct = Math.round(r.tasa * 100);
  const l = [`${r.mes ? mesTxt(r.mes) + ': ' : ''}contestaron ${r.n} ${r.n === 1 ? 'duelo' : 'duelos'} y coincidieron en ${r.coinciden} (${pct} %).`];
  if (r.se_parecen.length) l.push('Se parecen en: ' + r.se_parecen.slice(0, 3).map(x => `${x.eligieron} sobre ${x.contra}`).join('; ') + '.');
  if (r.difieren.length) l.push('No coinciden en: ' + r.difieren.slice(0, 3).map(x => `${nombre('osv')} ${x.osv}, ${nombre('lau')} ${x.lau}`).join('; ') + '.');
  if (r.n < 5) l.push('Son pocos duelos: léelo como pista, no como conclusión.');
  return l.join(' ');
}

// Estimador de complacencia: ¿cambia lo que alguien elige cuando ve primero la elección del otro?
// Para cada persona, entre los duelos donde respondió SEGUNDA y el duelo tenía sorteado «ver al otro primero» o no (el sorteo hace
// comparable ambos grupos), compara la tasa de coincidir con el otro: p(coincide | vio) - p(coincide | no vio).
// Positivo = se adapta al otro (complacencia); cerca de 0 = decide igual con o sin verlo.
// Devuelve por rol y en total {n_vio, n_no, p_vio, p_no, dif, ic95:[lo,hi], suficiente}. suficiente = al menos 5 por grupo.
export function complacencia(duelos, respuestas) {
  const cs = cerrados(duelos, respuestas);
  const calc = filas => {
    const vio = filas.filter(c => c.vio_segundo), no = filas.filter(c => !c.vio_segundo);
    const p = xs => xs.length ? xs.filter(c => c.coinciden).length / xs.length : null;
    const pv = p(vio), pn = p(no);
    const dif = pv == null || pn == null ? null : pv - pn;
    let ic = null;
    if (dif != null) { const se = Math.sqrt(pv * (1 - pv) / vio.length + pn * (1 - pn) / no.length); ic = [Math.max(-1, dif - 1.96 * se), Math.min(1, dif + 1.96 * se)]; }
    return { n_vio: vio.length, n_no: no.length, p_vio: pv, p_no: pn, dif, ic95: ic, suficiente: vio.length >= 5 && no.length >= 5 };
  };
  const out = { osv: calc(cs.filter(c => c.segundo === 'osv')), lau: calc(cs.filter(c => c.segundo === 'lau')), todos: calc(cs) };
  out.texto = textoComplacencia(out);
  return out;
}

function textoComplacencia(c) {
  const t = c.todos;
  if (!t.suficiente) return `Aún no alcanza para medir complacencia (hay ${t.n_vio} duelos donde vieron al otro primero y ${t.n_no} donde no; hacen falta 5 de cada uno).`;
  const pp = Math.round(t.dif * 100), cruza0 = t.ic95[0] <= 0 && t.ic95[1] >= 0;
  if (cruza0) return `Coinciden ${pp >= 0 ? '+' : ''}${pp} puntos más al ver primero al otro, pero la diferencia puede ser azar: deciden prácticamente igual con o sin verlo.`;
  return pp > 0 ? `Al ver primero la elección del otro coinciden ${pp} puntos más: hay complacencia. Conviene votar a ciegas.` : `Al ver primero la elección del otro coinciden ${-pp} puntos menos: se diferencian a propósito.`;
}
