// Preferencias de pareja: lógica pura, sin DOM. Ver docs/SOTA_DECISION_PAREJA.md (fichas 1.3, 1.4, 2.1, 2.2)
// y docs/MEJORAS_CIENCIA.md (#8). Todo el estado es JSON serializable (se guarda por persona).
// Aproximaciones propias, no resultados publicados: filtro de densidad asumida con Laplace diagonal de un paso.

const sig = x => 1 / (1 + Math.exp(-x));

// ---------- RNG y normal (para Thompson); inyectable para pruebas ----------
export function rngSemilla(seed = 1) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function normal(rng) { const u = Math.max(rng(), 1e-12), v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// ---------- Atributos de un lugar ----------
// Un lugar aporta atributos desde l.atributos (lista de textos) y banderas conocidas (tanque, veredicto TRAMPA).
export function atributosDe(l) {
  const a = new Set(l?.atributos || []);
  if (l?.tanque) a.add('tanque');
  if (l?.veredicto === 'TRAMPA') a.add('trampa');
  return a;
}

// ---------- Perfil por persona ----------
// prior: 3 vetos (duros) y 3 gustos (media +1, varianza 1). Atributos nuevos entran con media 0 y varianza 1.
export function crearPerfil({ vetos = [], gustos = [], varianza = 1 } = {}) {
  const w = {};
  for (const g of gustos) w[g] = { m: 1, v: varianza };
  return { w, vetos: [...new Set(vetos)], equis: {}, n: 0 };
}
const clonar = p => ({ w: Object.fromEntries(Object.entries(p.w).map(([k, x]) => [k, { ...x }])), vetos: [...p.vetos], equis: { ...p.equis }, n: p.n });
const peso = (p, k) => p.w[k] || { m: 0, v: 1 };

export function utilidad(p, l) { let u = 0; for (const k of atributosDe(l)) u += peso(p, k).m; return u; }
export function esVetado(p, l) { const a = atributosDe(l); return p.vetos.some(v => a.has(v)); }
export function utilidadVeto(p, l) { return esVetado(p, l) ? -Infinity : utilidad(p, l); }

// Duelo: ganador sobre perdedor (Bradley-Terry). Un paso de Laplace diagonal en el punto actual:
// precisión += p(1-p) d^2 ; media += (1/precisión) * d (1-p). Con d = x_g - x_p (atributos compartidos se cancelan).
export function actualizarDuelo(perfil, ganador, perdedor, fuerza = 1) {
  const p = clonar(perfil);
  const xg = atributosDe(ganador), xp = atributosDe(perdedor);
  const d = {};
  for (const k of xg) d[k] = (d[k] || 0) + 1;
  for (const k of xp) d[k] = (d[k] || 0) - 1;
  let z = 0;
  for (const [k, dk] of Object.entries(d)) z += dk * peso(p, k).m;
  const pr = sig(z);
  for (const [k, dk] of Object.entries(d)) {
    if (!dk) continue;
    const { m, v } = peso(p, k);
    const prec = 1 / v + fuerza * pr * (1 - pr) * dk * dk;
    p.w[k] = { m: m + (fuerza * dk * (1 - pr)) / prec, v: 1 / prec };
  }
  p.n++;
  return p;
}
// ♥: gana contra cada otra candidata mostrada (fuerza repartida para no contar n veces la misma señal).
export function actualizarCorazon(perfil, lugar, otras) {
  const o = otras.filter(x => x.id !== lugar.id);
  return o.reduce((p, x) => actualizarDuelo(p, lugar, x, 1 / Math.sqrt(o.length)), perfil);
}
// ✕: pierde contra cada otra, y cada atributo del lugar que no comparten todas las candidatas cuenta una
// aversión; con 2 repeticiones el atributo pasa a veto duro. Atributos de la mitad de las candidatas o más no cuentan.
export function actualizarEquis(perfil, lugar, otras, { umbral = 2 } = {}) {
  const o = otras.filter(x => x.id !== lugar.id);
  let p = o.reduce((q, x) => actualizarDuelo(q, x, lugar, 1 / Math.sqrt(o.length)), perfil);
  p = clonar(p);
  for (const k of atributosDe(lugar)) {
    const enOtras = o.filter(x => atributosDe(x).has(k)).length;
    if (o.length && enOtras >= o.length / 2) continue;
    p.equis[k] = (p.equis[k] || 0) + 1;
    if (p.equis[k] >= umbral && !p.vetos.includes(k)) p.vetos.push(k);
  }
  return p;
}
// Elegido en un duelo A/B: se pasa ganador y perdedor.
export const actualizarElegido = (perfil, ganador, perdedor) => actualizarDuelo(perfil, ganador, perdedor, 1);

// Thompson: una muestra de la utilidad (pesos ~ N(m, v)); vetado = -Infinity.
export function muestraUtilidad(p, l, rng) {
  if (esVetado(p, l)) return -Infinity;
  let u = 0;
  for (const k of atributosDe(l)) { const { m, v } = peso(p, k); u += m + Math.sqrt(v) * normal(rng); }
  return u;
}
// Ordena candidatas para una persona con una sola muestra de pesos coherente (misma muestra para todas).
export function ordenarThompson(perfil, lugares, rng = Math.random) {
  const ws = {};
  const w = k => ws[k] ??= peso(perfil, k).m + Math.sqrt(peso(perfil, k).v) * normal(rng);
  const pts = lugares.map(l => ({ l, u: esVetado(perfil, l) ? -Infinity : [...atributosDe(l)].reduce((s, k) => s + w(k), 0) }));
  return pts.sort((a, b) => b.u - a.u).map(x => x.l);
}

// ---------- Producto de Nash con veto duro y plan separado como desacuerdo ----------
// uO, uL: funciones lugar -> utilidad por persona (o perfiles). desacuerdo: utilidad de su mejor plan solo.
// Puntaje: producto de ganancias si ambas > 0; si no, el mínimo (<= 0), siempre debajo de cualquier producto positivo;
// veto de cualquiera = -Infinity. Invariante a la escala de cada persona porque el producto lo es.
export function ordenarNash(lugares, uO, uL, desacuerdo = { osv: 0, lau: 0 }) {
  const fO = typeof uO === 'function' ? uO : l => utilidadVeto(uO, l);
  const fL = typeof uL === 'function' ? uL : l => utilidadVeto(uL, l);
  const filas = lugares.map(l => {
    const go = fO(l) - desacuerdo.osv, gl = fL(l) - desacuerdo.lau;
    const veto = go === -Infinity || gl === -Infinity || Number.isNaN(go) || Number.isNaN(gl);
    const ambos = !veto && go > 0 && gl > 0;
    const score = veto ? -Infinity : ambos ? go * gl : Math.min(go, gl);
    return { lugar: l, ganancia: { osv: go, lau: gl }, score, veto, separar: !veto && !ambos };
  });
  return filas.sort((a, b) => b.score - a.score);
}
// ¿conviene juntos? Si nadie queda con ganancia positiva para ambos, se propone separados con reencuentro.
export const proponerSeparados = filas => !filas.some(f => !f.veto && !f.separar);

// ---------- Libro de concesiones ----------
// Costo de ceder: cuánto pierde quien cede respecto a su mejor candidata, en la escala de su propia utilidad
// (rango de candidatas), así 0 = cedió nada, 1 = cedió todo su rango. Candidatas vetadas no entran en el rango.
export function costoCeder(utilidades, elegidaIdx) {
  const f = utilidades.filter(Number.isFinite);
  if (!f.length || !Number.isFinite(utilidades[elegidaIdx])) return 0;
  const mx = Math.max(...f), mn = Math.min(...f);
  return mx === mn ? 0 : (mx - utilidades[elegidaIdx]) / (mx - mn);
}
// slots con decidido_por (quien impuso su opción) y costo_cesion opcional (lo que cedió el OTRO; por omisión 1).
export function libroDeConcesiones(slots) {
  const lib = { osv: 0, lau: 0 };
  for (const s of slots) {
    if (!s.decidido_por) continue;
    const cedio = s.decidido_por === 'osv' ? 'lau' : 'osv';
    lib[cedio] += s.costo_cesion ?? 1;
  }
  return lib;
}
// Reemplazo propuesto de turnoEmpate: decide quien más ha cedido (costo acumulado). Si la diferencia es
// menor que `tolerancia` (empate de libro), cae a la alternancia de reglas.js (el que no decidió el último; sin historia, lau).
// Con todos los costos = 1 y decisiones alternadas es idéntico a turnoEmpate; difiere a propósito cuando una
// persona ha cedido más veces seguidas (p. ej. osv, osv, lau: debe decidir lau, turnoEmpate daría osv).
// Sin historia no decide nadie hasta que los dos acuerden quién elige primero (`primero`), igual que turnoEmpate en reglas.js.
export function proximoDecide(slots, { tolerancia = 0.25, primero = null } = {}) {
  const lib = libroDeConcesiones(slots);
  const dif = lib.osv - lib.lau;
  if (Math.abs(dif) > tolerancia) return dif > 0 ? 'osv' : 'lau';
  return alternar(slots, primero);
}
function alternar(slots, primero = null) {
  const ult = slots.filter(s => s.decidido_por).sort((a, b) => (b.editado || '').localeCompare(a.editado || ''))[0];
  return ult ? (ult.decidido_por === 'osv' ? 'lau' : 'osv') : (primero === 'osv' || primero === 'lau' ? primero : null);
}
export const turnoEmpateLibro = proximoDecide;

// ---------- Calificación con piso de confianza ----------
// Estrellas (1..max) -> proporción p=(r-1)/(max-1); Wilson inferior con n reseñas; vuelve a estrellas.
// Conservador (una reseña de estrellas varía menos que un Bernoulli), por eso es un piso, no una estimación.
export function pisoWilson(rating, n, { max = 5, z = 1.96 } = {}) {
  if (!(n > 0) || !Number.isFinite(rating)) return 1;
  const p = Math.min(1, Math.max(0, (rating - 1) / (max - 1)));
  const z2 = z * z, den = 1 + z2 / n;
  const lo = (p + z2 / (2 * n) - z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / den;
  return 1 + (max - 1) * Math.max(0, lo);
}
// Alternativa bayesiana: encoge hacia la media previa C con peso de m reseñas.
export function calificacionBayes(rating, n, { prior = 4.3, m = 50 } = {}) {
  return n > 0 ? (n * rating + m * prior) / (n + m) : prior;
}
export const comparaCalificaciones = (a, b, o) => pisoWilson(b.rating, b.n, o) - pisoWilson(a.rating, a.n, o); // para sort

// ---------- Cuota del rol osv por día (restricción de cartera) ----------
// 2 de 3 comidas con opción de carne o mariscos; en la lectura confirmada: comida y cena, salvo que el desayuno ya la cumpla
// (equivale a contar >= 2 de 3). Un slot cumple si alguna opción viva (no vetada) ofrece carne o mariscos.
const PROTEINA = ['carne', 'mariscos'];
export const ofreceProteina = l => PROTEINA.some(k => atributosDe(l).has(k)) || l?.proteina === true;
// slotsDia: [{momento:'desayuno'|'comida'|'cena', opciones:[lugar], elegido?:lugar}]; vetadoPor: perfil del rol lau (opcional)
export function cuotaDia(slotsDia, { minimo = 2, perfilLau = null } = {}) {
  const viva = l => !(perfilLau && esVetado(perfilLau, l)) && l?.veredicto !== 'TRAMPA';
  const info = slotsDia.map(s => {
    const ops = (s.opciones || []).filter(viva);
    const firme = s.elegido ? ofreceProteina(s.elegido) : false;
    const posible = s.elegido ? firme : ops.some(ofreceProteina);
    return { momento: s.momento, firme, posible };
  });
  const firmes = info.filter(i => i.firme).length, posibles = info.filter(i => i.posible).length;
  const estado = firmes >= minimo ? 'cumple' : posibles >= minimo ? 'posible' : 'imposible';
  // Slots que hay que cuidar: si los posibles son justo el mínimo, todos los posibles se vuelven obligatorios.
  const obligar = estado === 'posible' && posibles === minimo ? info.filter(i => i.posible && !i.firme).map(i => i.momento) : [];
  return { estado, firmes, posibles, obligar, falta: Math.max(0, minimo - firmes) };
}
// Filtro de candidatas de un slot dado el resto del día: si el slot es obligatorio, solo las que ofrecen proteína.
export function filtrarPorCuota(slotsDia, momento, opts) {
  const c = cuotaDia(slotsDia, opts);
  const s = slotsDia.find(x => x.momento === momento);
  if (!s) return [];
  return c.obligar.includes(momento) ? s.opciones.filter(ofreceProteina) : s.opciones;
}
