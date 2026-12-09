// Calibración de la profundidad con el juego de los 30 lugares (docs/MOTOR_RUTAS.md §1.5 y §7 paso 1). Módulo puro.
// Una persona del viaje etiqueta cada lugar «turista / mixto / local»; aquí se mide Spearman contra prof y se ajustan los pesos por mínimos
// cuadrados no negativos con suma 1. Criterio de aceptación del diseño: Spearman ≥ 0.6.
import { CLAVES, PESOS, profundidad } from './profundidad.js';

export const ETIQUETA_VALOR = Object.freeze({ turista: 0, mixto: 0.5, local: 1 });
export const UMBRAL_SPEARMAN = 0.6;

/** Rangos con promedio en empates (base 1). */
export function rangos(x) {
  const idx = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), r = new Array(x.length);
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const prom = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = prom;
    i = j + 1;
  }
  return r;
}

/** Spearman = Pearson de los rangos (correcto con empates). null si falta varianza o hay menos de 3 pares. */
export function spearman(x, y) {
  if (x.length !== y.length || x.length < 3) return null;
  const a = rangos(x), b = rangos(y), n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return saa === 0 || sbb === 0 ? null : sab / Math.sqrt(saa * sbb);
}

function resolverLineal(A, b) { // Gauss con pivoteo parcial; null si singular
  const n = b.length, M = A.map((f, i) => [...f, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; }
  return x;
}

/** NNLS de Lawson–Hanson: min ‖Ax − b‖² con x ≥ 0. A es filas × columnas (arreglo de filas). */
export function nnls(A, b, maxIter = 200) {
  const m = A.length, n = A[0].length, x = new Array(n).fill(0), pasivo = new Array(n).fill(false);
  const resid = () => b.map((bi, i) => bi - A[i].reduce((s, a, j) => s + a * x[j], 0));
  const grad = () => { const r = resid(); return Array.from({ length: n }, (_, j) => A.reduce((s, f, i) => s + f[j] * r[i], 0)); };
  const sub = (P) => { // mínimos cuadrados libres sobre las columnas pasivas
    const idx = P.map((p, j) => p ? j : -1).filter(j => j >= 0);
    const G = idx.map(a => idx.map(c => A.reduce((s, f) => s + f[a] * f[c], 0)));
    const h = idx.map(a => A.reduce((s, f, i) => s + f[a] * b[i], 0));
    const z = resolverLineal(G, h); const out = new Array(n).fill(0);
    if (!z) return null; idx.forEach((j, k) => { out[j] = z[k]; }); return out;
  };
  for (let it = 0; it < maxIter; it++) {
    const w = grad(); let t = -1, wm = 1e-12;
    for (let j = 0; j < n; j++) if (!pasivo[j] && w[j] > wm) { wm = w[j]; t = j; }
    if (t < 0) break;
    pasivo[t] = true;
    for (let k = 0; k < maxIter; k++) {
      const z = sub(pasivo); if (!z) { pasivo[t] = false; return x; }
      if (pasivo.every((p, j) => !p || z[j] > 1e-12)) { for (let j = 0; j < n; j++) x[j] = z[j]; break; }
      let alfa = Infinity; for (let j = 0; j < n; j++) if (pasivo[j] && z[j] <= 1e-12) alfa = Math.min(alfa, x[j] / (x[j] - z[j]));
      for (let j = 0; j < n; j++) x[j] += alfa * (z[j] - x[j]);
      for (let j = 0; j < n; j++) if (pasivo[j] && Math.abs(x[j]) < 1e-12) { x[j] = 0; pasivo[j] = false; }
    }
  }
  return x;
}

/** Normaliza a suma 1 (si todo es 0 devuelve los pesos de partida). */
export function normalizar(w, respaldo = PESOS) {
  const s = CLAVES.reduce((a, k) => a + (w[k] || 0), 0);
  return s > 0 ? Object.fromEntries(CLAVES.map(k => [k, (w[k] || 0) / s])) : { ...respaldo };
}

/**
 * Ajusta pesos: prof ≈ calidad·Σ w_k·c_k contra la etiqueta (0, 0.5, 1) por NNLS, con la suma 1 impuesta por una fila de restricción
 * muy pesada y luego renormalizada exactamente. items: [{etiqueta:'turista'|'mixto'|'local' o número, calidad, comp:{clave:valor}}].
 */
export function ajustarPesos(items, { lambdaSuma = 30 } = {}) {
  if (items.length < 3) return { pesos: { ...PESOS }, motivo: 'pocos datos' };
  const A = items.map(it => CLAVES.map(k => it.calidad * it.comp[k])), b = items.map(it => etiquetaNum(it.etiqueta));
  A.push(CLAVES.map(() => lambdaSuma)); b.push(lambdaSuma);
  const w = nnls(A, b);
  return { pesos: normalizar(Object.fromEntries(CLAVES.map((k, j) => [k, w[j]]))), motivo: null };
}

export function etiquetaNum(e) { return typeof e === 'number' ? e : ETIQUETA_VALOR[e]; }

/** Evalúa pesos sobre los lugares etiquetados → { spearman, prof:[…], etiquetas:[…] }. */
export function evaluar(items, pesos = PESOS) {
  const prof = items.map(it => it.calidad * CLAVES.reduce((s, k) => s + (pesos[k] || 0) * it.comp[k], 0));
  const etiquetas = items.map(it => etiquetaNum(it.etiqueta));
  return { spearman: spearman(prof, etiquetas), prof, etiquetas };
}

/** Deja un lugar fuera, ajusta con el resto y predice el que quedó fuera: Spearman honesto (no entrenado en lo que se evalúa). */
export function validacionCruzada(items) {
  const pred = items.map((_, i) => {
    const w = ajustarPesos(items.filter((__, j) => j !== i)).pesos, it = items[i];
    return it.calidad * CLAVES.reduce((s, k) => s + w[k] * it.comp[k], 0);
  });
  return spearman(pred, items.map(it => etiquetaNum(it.etiqueta)));
}

/**
 * Corre la calibración completa. lugares: [{...lugar, etiqueta}], ctxPorCiudad: {ciudad: ctx de profundidad}.
 * → { spearmanInicial, spearmanAjustado, spearmanCruzado, pesos, aceptable, recomendacion }
 */
export function calibrar(lugares, ctxPorCiudad = {}) {
  const items = lugares.filter(l => l.etiqueta in ETIQUETA_VALOR || typeof l.etiqueta === 'number').map(l => {
    const ns = lugares.filter(o => o.ciudad === l.ciudad).map(o => o.n);
    const r = profundidad(l, { ...(ctxPorCiudad[l.ciudad] || {}), ns });
    return { id: l.id, etiqueta: l.etiqueta, calidad: r.calidad, comp: r.comp };
  });
  const ini = evaluar(items, PESOS), aj = ajustarPesos(items), fin = evaluar(items, aj.pesos), cv = items.length >= 6 ? validacionCruzada(items) : null;
  const aceptable = cv != null ? cv >= UMBRAL_SPEARMAN : (fin.spearman ?? -1) >= UMBRAL_SPEARMAN;
  return {
    n: items.length, spearmanInicial: ini.spearman, spearmanAjustado: fin.spearman, spearmanCruzado: cv, pesos: aj.pesos, aceptable,
    recomendacion: aceptable ? 'usar los pesos ajustados' : 'no llega a 0.6: bajar a la señal que más pese; no agregar complejidad',
  };
}

/**
 * Elige los lugares del juego: n (30) repartidos por ciudad y por cuartiles de prof, para que haya de todo (íconos, joyas y medios).
 * Determinista con la semilla. candidatos: [{id, ciudad, prof}] → ids.
 */
export function armarJuego(candidatos, n = 30, semilla = 7) {
  let a = semilla >>> 0 || 1; const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  const orden = [...candidatos].sort((x, y) => x.prof - y.prof || String(x.id).localeCompare(String(y.id)));
  const cuartiles = [0, 1, 2, 3].map(q => orden.filter((_, i) => Math.floor(i * 4 / orden.length) === q));
  const elegidos = [], usados = new Set(), ciudades = new Map();
  for (let ronda = 0; elegidos.length < Math.min(n, candidatos.length) && ronda < candidatos.length * 4; ronda++) {
    const q = cuartiles[ronda % 4].filter(c => !usados.has(c.id));
    if (!q.length) continue;
    q.sort((x, y) => (ciudades.get(x.ciudad) || 0) - (ciudades.get(y.ciudad) || 0) || rnd() - 0.5);
    const c = q[0]; usados.add(c.id); ciudades.set(c.ciudad, (ciudades.get(c.ciudad) || 0) + 1); elegidos.push(c.id);
  }
  return elegidos;
}
