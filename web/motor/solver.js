// Solver de un día para UNA persona (docs/MOTOR_RUTAS.md §3). Puro, síncrono, sin dependencias de DOM ni red.
// Orienteering con ventanas de horario DURAS: inserción + búsqueda local + perturbación (ILS) y DP exacto (Held-Karp con etiquetas
// de Pareto tiempo/camino) cuando hay ≤ 14 candidatos, y como pulido del resultado de la heurística.
//
// Instancia:
//  { ciudad, inicio:{lat,lng}, fin?:{lat,lng} (por omisión = inicio), t0, tFin  (minutos desde 00:00; hay que estar de vuelta en `fin` antes de tFin),
//    candidatos:[{id, lat, lng, premio, dur, ventanas:[[a,b],...] (minutos del día; el servicio debe caber ENTERO en una), obligatorio?, meta?}],
//    vetos?:[id], tiempo?:(a,b)→min (por omisión capa 0), lambda?:0.004 (premio por minuto caminado), phi?:0.01 (extra por minuto sobre cap),
//    capCaminado?:150, inicial?:[id] (arranque en caliente) }
// Objetivo: Σ premio − lambda·caminado − phi·max(0, caminado − cap). Un obligatorio suma +1000 al premio interno (se reporta en `faltantes` si no cupo).
// Esperar está permitido y no cuesta. Llegar antes nunca perjudica: por eso el DP es exacto con etiquetas (t, caminado).
import { minutosCapa0 } from './tiempos.js';

const EPS = 1e-9, BONO_OBLIGATORIO = 1000;

function rng(semilla) { let a = (semilla >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Prepara la instancia: índices 0..n-1 candidatos, n = inicio, n+1 = fin. Descarta vetados y los que no caben ni solos. */
export function prepararProblema(inst) {
  const vetos = new Set(inst.vetos || []);
  const omitidos = [];
  const tiempo = inst.tiempo || ((a, b) => minutosCapa0(a, b, inst.ciudad));
  const ini = inst.inicio, fin = inst.fin || inst.inicio;
  const cands = [];
  for (const c of inst.candidatos || []) {
    if (vetos.has(c.id)) { omitidos.push({ id: c.id, motivo: 'veto' }); continue; }
    cands.push(c);
  }
  const nodos = [...cands, ini, fin];
  const N = nodos.length, T = new Float64Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j) T[i * N + j] = tiempo(nodos[i], nodos[j]);
  const P = { inst, cands: [], N, T, H: 0, F: 0, t0: inst.t0, tFin: inst.tFin, lam: inst.lambda ?? 0.004, phi: inst.phi ?? 0.01, cap: inst.capCaminado ?? 150, omitidos, tiempo };
  // Filtro: llegar desde el inicio, servir y volver a tiempo.
  const viables = [];
  cands.forEach((c, k) => {
    const vent = [...(c.ventanas || [[0, 1440]])].sort((x, y) => x[0] - y[0]);
    const premio = c.premio + (c.obligatorio ? BONO_OBLIGATORIO : 0);
    const d = { ...c, ventanas: vent, premioInt: premio, k };
    viables.push(d);
  });
  // Reindexar sólo viables
  const idxViable = [], mapa = [];
  viables.forEach(v => {
    const ida = T[v.k * N + (N - 2)], vuelta = T[v.k * N + (N - 1)];
    const s = inicioServicio(v, inst.t0 + ida);
    if (s < 0 || s + v.dur + vuelta > inst.tFin + EPS) { omitidos.push({ id: v.id, motivo: 'no cabe en el día' }); return; }
    idxViable.push(v);
  });
  const n = idxViable.length, M = n + 2, T2 = new Float64Array(M * M);
  const orig = [...idxViable.map(v => v.k), N - 2, N - 1];
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) T2[i * M + j] = T[orig[i] * N + orig[j]];
  P.cands = idxViable; P.n = n; P.N = M; P.T = T2; P.H = n; P.F = n + 1;
  P.dur = Float64Array.from(idxViable.map(v => v.dur)); P.prem = Float64Array.from(idxViable.map(v => v.premioInt));
  P.vent = idxViable.map(v => v.ventanas);
  P.obl = idxViable.map(v => !!v.obligatorio);
  return P;
}

function inicioServicio(c, t) {
  for (const [a, b] of c.ventanas) { const s = t > a ? t : a; if (s + c.dur <= b + EPS) return s; }
  return -1;
}
function ES(P, j, t) {
  const v = P.vent[j], d = P.dur[j];
  for (let k = 0; k < v.length; k++) { const a = v[k][0], b = v[k][1], s = t > a ? t : a; if (s + d <= b + EPS) return s; }
  return -1;
}
const costoCamino = (P, w) => P.lam * w + (w > P.cap ? P.phi * (w - P.cap) : 0);

/** Objetivo de una ruta (arreglo de índices) o -Infinity si es inviable. */
function valor(P, ruta) {
  const { T, N } = P;
  let t = P.t0, pos = P.H, w = 0, pr = 0;
  for (let k = 0; k < ruta.length; k++) {
    const j = ruta[k], d = T[pos * N + j];
    w += d; t += d;
    const s = ES(P, j, t); if (s < 0) return -Infinity;
    t = s + P.dur[j]; pr += P.prem[j]; pos = j;
  }
  const d = T[pos * N + P.F]; w += d; t += d;
  if (t > P.tFin + EPS) return -Infinity;
  return pr - costoCamino(P, w);
}

function insertarGreedy(P, ruta, prohibidos, enRuta) {
  for (;;) {
    let mejor = valor(P, ruta), bj = -1, bp = -1;
    for (let j = 0; j < P.n; j++) {
      if (enRuta[j] || (prohibidos && prohibidos[j])) continue;
      for (let p = 0; p <= ruta.length; p++) {
        ruta.splice(p, 0, j); const v = valor(P, ruta); ruta.splice(p, 1);
        if (v > mejor + EPS) { mejor = v; bj = j; bp = p; }
      }
    }
    if (bj < 0) return mejor;
    ruta.splice(bp, 0, bj); enRuta[bj] = 1;
  }
}

function busquedaLocal(P, ruta, enRuta) {
  let actual = valor(P, ruta);
  for (let mejoro = true; mejoro;) {
    mejoro = false;
    // quitar
    for (let p = 0; p < ruta.length; p++) {
      const j = ruta[p]; ruta.splice(p, 1); const v = valor(P, ruta);
      if (v > actual + EPS) { actual = v; enRuta[j] = 0; mejoro = true; p--; } else ruta.splice(p, 0, j);
    }
    // reubicar
    for (let p = 0; p < ruta.length; p++) {
      const j = ruta[p]; ruta.splice(p, 1);
      let bv = actual, bq = -1;
      for (let q = 0; q <= ruta.length; q++) { if (q === p) continue; ruta.splice(q, 0, j); const v = valor(P, ruta); ruta.splice(q, 1); if (v > bv + EPS) { bv = v; bq = q; } }
      if (bq >= 0) { ruta.splice(bq, 0, j); actual = bv; mejoro = true; } else ruta.splice(p, 0, j);
    }
    // 2-opt
    for (let a = 0; a < ruta.length - 1; a++) for (let b = a + 1; b < ruta.length; b++) {
      const r2 = ruta.slice(0, a).concat(ruta.slice(a, b + 1).reverse(), ruta.slice(b + 1)), v = valor(P, r2);
      if (v > actual + EPS) { ruta.splice(0, ruta.length, ...r2); actual = v; mejoro = true; }
    }
    // intercambiar con uno fuera de la ruta
    for (let p = 0; p < ruta.length; p++) {
      const j = ruta[p];
      for (let c = 0; c < P.n; c++) {
        if (enRuta[c]) continue;
        ruta[p] = c; const v = valor(P, ruta);
        if (v > actual + EPS) { actual = v; enRuta[j] = 0; enRuta[c] = 1; mejoro = true; break; } else ruta[p] = j;
      }
    }
    // insertar
    const v2 = insertarGreedy(P, ruta, null, enRuta);
    if (v2 > actual + EPS) { actual = v2; mejoro = true; }
  }
  return actual;
}

/**
 * DP exacto sobre el subconjunto `idxs` (≤ 14 índices del problema). Etiquetas (t, w) por estado (mascara, último); el objetivo es
 * monótono en w y la factibilidad en t, así que la dominancia de Pareto es exacta. Devuelve {ruta:[idx], valor}.
 */
export function dpExacto(P, idxs) {
  const m = idxs.length;
  if (m > 14) throw new Error('DP: más de 14 candidatos');
  const { T, N } = P, full = 1 << m;
  const premM = new Float64Array(full);
  for (let mk = 1; mk < full; mk++) { const b = 31 - Math.clz32(mk & -mk), j = idxs[b]; premM[mk] = premM[mk & (mk - 1)] + P.prem[j]; }
  const labT = [], labW = [], labPrev = [], labNode = [], vivo = [];
  const estados = new Array(full * m);
  const nuevo = (t, w, prev, nodo) => { labT.push(t); labW.push(w); labPrev.push(prev); labNode.push(nodo); vivo.push(1); return labT.length - 1; };
  const agregar = (mk, b, t, w, prev) => {
    const key = mk * m + b; let L = estados[key];
    if (!L) L = estados[key] = [];
    for (let i = 0; i < L.length; i++) { const l = L[i]; if (labT[l] <= t + 1e-12 && labW[l] <= w + 1e-12) return; }
    for (let i = L.length - 1; i >= 0; i--) { const l = L[i]; if (t <= labT[l] + 1e-12 && w <= labW[l] + 1e-12) { vivo[l] = 0; L.splice(i, 1); } }
    L.push(nuevo(t, w, prev, b));
  };
  let mejor = { v: 0, label: -1 };
  for (let b = 0; b < m; b++) {
    const j = idxs[b], d = T[P.H * N + j], s = ES(P, j, P.t0 + d);
    if (s >= 0) agregar(1 << b, b, s + P.dur[j], d, -1);
  }
  for (let mk = 1; mk < full; mk++) {
    for (let b = 0; b < m; b++) {
      const L = estados[mk * m + b]; if (!L) continue;
      const j = idxs[b];
      for (let li = 0; li < L.length; li++) {
        const l = L[li]; if (!vivo[l]) continue;
        const t = labT[l], w = labW[l];
        // cerrar la ruta aquí (los obligatorios pesan +1000 en el premio, igual que en la heurística)
        const dv = T[j * N + P.F];
        if (t + dv <= P.tFin + EPS) { const v = premM[mk] - costoCamino(P, w + dv); if (v > mejor.v + EPS) mejor = { v, label: l }; }
        for (let c = 0; c < m; c++) {
          if (mk & (1 << c)) continue;
          const k = idxs[c], d = T[j * N + k], s = ES(P, k, t + d);
          if (s < 0) continue;
          agregar(mk | (1 << c), c, s + P.dur[k], w + d, l);
        }
      }
    }
  }
  const ruta = [];
  for (let l = mejor.label; l >= 0; l = labPrev[l]) ruta.push(idxs[labNode[l]]);
  ruta.reverse();
  return { ruta, valor: mejor.label < 0 ? 0 : mejor.v };
}

/** Evalúa una ruta de ids contra una instancia: { factible, valor }. Atajo de pruebas y de la app (misma lógica que el solver). */
export function evaluarRuta(inst, ids) {
  const P = prepararProblema({ ...inst, vetos: [] });
  const pos = new Map(P.cands.map((c, i) => [c.id, i]));
  const r = ids.map(id => pos.get(id));
  if (r.some(x => x === undefined)) return { factible: false, valor: -Infinity };
  const v = valor(P, r);
  return { factible: v > -Infinity, valor: v };
}

function itinerario(P, ruta) {
  const { T, N } = P, out = [];
  let t = P.t0, pos = P.H, w = 0;
  for (const j of ruta) {
    const d = T[pos * N + j]; w += d; t += d;
    const llegada = t, s = ES(P, j, t);
    const c = P.cands[j], v = c.ventanas.find(([a, b]) => s >= a - EPS && s + c.dur <= b + EPS);
    out.push({ id: c.id, camino: d, llegada, inicio: s, fin: s + c.dur, espera: s - llegada, ventana: v, holgura: v ? v[1] - (s + c.dur) : null, premio: c.premio, meta: c.meta });
    t = s + c.dur; pos = j;
  }
  const d = T[pos * N + P.F]; w += d;
  return { paradas: out, regreso: t + d, caminado: w };
}

/**
 * Resuelve el día. opts: { semilla=1, iter=60, presupuestoMs=250, maxDP=14 }.
 * → { paradas:[{id,llegada,inicio,fin,espera,ventana,holgura,camino,premio}], regreso, caminado, premio, objetivo, metodo, iteraciones, ms, omitidos, faltantes }
 * Con la misma semilla e iteraciones, el mismo resultado (el presupuesto de ms solo corta si se agota).
 */
export function resolverDia(inst, opts = {}) {
  const ahora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const t0r = ahora();
  const { semilla = 1, iter = 60, presupuestoMs = 250, maxDP = 14 } = opts;
  { const vistos = new Set(); for (const c of inst.candidatos || []) { if (vistos.has(c.id)) throw new Error('resolverDia: id de candidato repetido: ' + c.id); vistos.add(c.id); } }
  const P = prepararProblema(inst), rnd = rng(semilla), n = P.n;
  let ruta, metodo, iteraciones = 0;
  if (n <= maxDP) {
    ruta = dpExacto(P, [...Array(n).keys()]).ruta; metodo = 'dp';
  } else {
    const enRuta = new Uint8Array(n);
    ruta = [];
    if (inst.inicial) { // arranque en caliente: conserva el orden previo mientras sea factible
      const pos = new Map(P.cands.map((c, i) => [c.id, i]));
      for (const id of inst.inicial) { const j = pos.get(id); if (j === undefined || enRuta[j]) continue; ruta.push(j); if (valor(P, ruta) === -Infinity) ruta.pop(); else enRuta[j] = 1; }
    }
    insertarGreedy(P, ruta, null, enRuta);
    let mejorV = busquedaLocal(P, ruta, enRuta), mejor = ruta.slice();
    for (; iteraciones < iter && ahora() - t0r < presupuestoMs; iteraciones++) {
      const r = mejor.slice(), er = new Uint8Array(n); r.forEach(j => { er[j] = 1; });
      const tabu = new Uint8Array(n), k = 1 + Math.floor(rnd() * Math.min(3, Math.max(1, r.length)));
      for (let q = 0; q < k && r.length; q++) { const p = Math.floor(rnd() * r.length), j = r.splice(p, 1)[0]; er[j] = 0; tabu[j] = 1; }
      insertarGreedy(P, r, tabu, er);
      const v = busquedaLocal(P, r, er);
      if (v >= mejorV - EPS) { if (v > mejorV + EPS || r.length !== mejor.length) { mejorV = v; mejor = r.slice(); } }
    }
    ruta = mejor; metodo = 'ils';
    // Pulido exacto: la ruta + los mejores sobrantes hasta 14 (por premio), reordenados y filtrados por el DP.
    const sel = new Set(ruta), extra = [...Array(n).keys()].filter(j => !sel.has(j)).sort((a, b) => P.prem[b] - P.prem[a]);
    const conj = ruta.slice(); for (const j of extra) { if (conj.length >= Math.min(14, maxDP)) break; conj.push(j); }
    if (conj.length <= 14) { const d = dpExacto(P, conj); if (d.valor > valor(P, ruta) + EPS) { ruta = d.ruta; metodo = 'ils+dp'; } }
  }
  const it = itinerario(P, ruta), enR = new Set(ruta.map(j => P.cands[j].id));
  const omitidos = [...P.omitidos];
  P.cands.forEach(c => { if (!enR.has(c.id)) omitidos.push({ id: c.id, motivo: 'no rinde o no cabe' }); });
  const premio = it.paradas.reduce((a, p) => a + p.premio, 0);
  const faltantes = P.cands.filter(c => c.obligatorio && !enR.has(c.id)).map(c => c.id)
    .concat(P.omitidos.filter(o => o.motivo === 'no cabe en el día' && (inst.candidatos.find(c => c.id === o.id) || {}).obligatorio).map(o => o.id));
  return { paradas: it.paradas, regreso: it.regreso, caminado: it.caminado, premio, objetivo: premio - costoCamino(P, it.caminado), metodo, iteraciones, ms: ahora() - t0r, omitidos, faltantes };
}
