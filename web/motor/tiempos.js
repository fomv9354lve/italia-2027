// Matriz de tiempos (docs/MOTOR_RUTAS.md §4). Módulo puro, sin DOM ni red propia: el fetch lo inyecta la app.
//  Capa 0: haversine × factor de ciudad (misma fórmula que app.js: ×1.3, a pie 4.5 km/h). Siempre disponible, sin red.
//  Capa 1: Google Routes computeRouteMatrix (WALK) solo para finalistas y pares cercanos, con caché 24 h y cuota mensual.
// La llave NO vive aquí: la lee la Edge Function supabase/functions/rutas (GOOGLE_PLACES_KEY en Deno.env).

export const FACTOR_CIUDAD = Object.freeze({ Roma: 1.3, 'Nápoles': 1.3, Pompeya: 1.3, Florencia: 1.3, Siena: 1.3, 'San Gimignano': 1.3, Venecia: 1.3 }); // no calibrados; Venecia seguramente > 1.3
export const FACTOR_DEFECTO = 1.3;
export const VELOCIDAD_PIE_KMH = 4.5;
export const LIMITE_ELEMENTOS = Object.freeze({ WALK: 625, TRANSIT: 100 });
export const CERCA_MAX_M = 2500;      // solo se pide a Routes lo que está a menos de 2.5 km
export const TRANSITO_MIN_M = 1200;   // tránsito solo en tramos de más de 1.2 km
export const TOPE_SUAVE_MES = 8000;
export const CACHE_MS = 24 * 3600e3;
export const FIELD_MASK_MATRIZ = 'originIndex,destinationIndex,duration,distanceMeters,status,condition';

export function distM(a, b) {
  const R = 6371008.8, rad = Math.PI / 180;
  const df = (b.lat - a.lat) * rad, dl = (b.lng - a.lng) * rad;
  const h = Math.sin(df / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Minutos (decimales, sin redondear) a pie entre a y b por la capa 0. Simétrica y cumple la desigualdad triangular. */
export function minutosCapa0(a, b, ciudad, factores = FACTOR_CIUDAD) {
  const f = factores[ciudad] ?? FACTOR_DEFECTO;
  return (distM(a, b) * f / 1000) / VELOCIDAD_PIE_KMH * 60;
}

/** Capa 0 como función (a,b)→minutos, lista para el solver. */
export const tiempoCapa0 = (ciudad, factores) => (a, b) => minutosCapa0(a, b, ciudad, factores);

// ---------- Caché ----------
export class CacheTiempos {
  constructor(ahora = () => Date.now(), ttl = CACHE_MS) { this.m = new Map(); this.ahora = ahora; this.ttl = ttl; }
  static clave(idA, idB, modo = 'WALK') { return `${idA}|${idB}|${modo}`; }
  get(idA, idB, modo = 'WALK') {
    const k = CacheTiempos.clave(idA, idB, modo), e = this.m.get(k);
    if (!e) return null;
    if (this.ahora() - e.t > this.ttl) { this.m.delete(k); return null; }
    return e.v;
  }
  set(idA, idB, v, modo = 'WALK') { this.m.set(CacheTiempos.clave(idA, idB, modo), { t: this.ahora(), v }); }
  get size() { return this.m.size; }
  toJSON() { return [...this.m]; }
  static desde(arr, ahora, ttl) { const c = new CacheTiempos(ahora, ttl); for (const [k, e] of arr || []) c.m.set(k, e); return c; }
}

// ---------- Contador de cuota ----------
// Cuenta ELEMENTOS (origen×destino). Que 1 evento de cobro = 1 elemento: no confirmado en la documentación (§4.1); se cuenta así por prudencia.
export class Cuota {
  constructor({ tope = TOPE_SUAVE_MES, ahora = () => new Date(), usado = 0, mes = null } = {}) {
    this.tope = tope; this.ahora = ahora; this.usado = usado; this.mes = mes || this.mesActual();
  }
  mesActual() { const d = this.ahora(); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; }
  _rodar() { const m = this.mesActual(); if (m !== this.mes) { this.mes = m; this.usado = 0; } }
  restante() { this._rodar(); return Math.max(0, this.tope - this.usado); }
  puede(n) { return n <= this.restante(); }
  registrar(n) { this._rodar(); this.usado += n; }
  toJSON() { return { mes: this.mes, usado: this.usado, tope: this.tope }; }
  static desde(o, ahora) { return new Cuota({ tope: o?.tope, usado: o?.usado || 0, mes: o?.mes, ahora }); }
}

// ---------- Adaptador Routes computeRouteMatrix ----------
const pt = n => n.placeId ? { waypoint: { placeId: n.placeId } } : { waypoint: { location: { latLng: { latitude: n.lat, longitude: n.lng } } } };

/** Cuerpo de POST https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix (con X-Goog-FieldMask = FIELD_MASK_MATRIZ). */
export function cuerpoMatriz(origenes, destinos, modo = 'WALK') {
  if (!LIMITE_ELEMENTOS[modo]) throw new Error('modo no soportado: ' + modo);
  if (origenes.length * destinos.length > LIMITE_ELEMENTOS[modo]) throw new Error('matriz sobre el tope de ' + LIMITE_ELEMENTOS[modo]);
  return { origins: origenes.map(pt), destinations: destinos.map(pt), travelMode: modo };
}

const segundos = d => { const m = /^(\d+(?:\.\d+)?)s$/.exec(String(d || '')); return m ? Number(m[1]) : null; };

/** Respuesta de Routes (arreglo de elementos) → [{i, j, min, metros}] solo de los que traen ruta. */
export function leerMatriz(elementos) {
  const out = [];
  for (const e of Array.isArray(elementos) ? elementos : []) {
    if (!e || (e.status && e.status.code)) continue;                     // status vacío = OK
    if (e.condition && e.condition !== 'ROUTE_EXISTS') continue;
    const s = segundos(e.duration); if (s == null || !Number.isInteger(e.originIndex) || !Number.isInteger(e.destinationIndex)) continue;
    out.push({ i: e.originIndex, j: e.destinationIndex, min: s / 60, metros: e.distanceMeters ?? null });
  }
  return out;
}

/** Parte los pares pendientes en peticiones que respetan el tope. Devuelve [{origenes:[idx], destinos:[idx]}]. */
export function planLotes(pares, modo = 'WALK') {
  const lim = LIMITE_ELEMENTOS[modo];
  const por = new Map();
  for (const [i, j] of pares) { if (!por.has(i)) por.set(i, []); por.get(i).push(j); }
  const origs = [...por.keys()], dests = [...new Set(pares.map(p => p[1]))];
  // Una sola petición si el producto cabe y no paga mucho más que lo pedido; si no, por fila (1×k): paga exactamente lo pendiente.
  if (origs.length * dests.length <= lim && origs.length * dests.length <= 2 * pares.length) return [{ origenes: origs, destinos: dests }];
  const lotes = [];
  for (const [i, js] of por) for (let k = 0; k < js.length; k += lim) lotes.push({ origenes: [i], destinos: js.slice(k, k + lim) });
  return lotes;
}

/**
 * Matriz de minutos para `nodos` [{id, lat, lng, placeId?}].
 * opciones: { ciudad, modo:'WALK', fetchRoutes:async(cuerpo,mascara)→elementos, cache, cuota, factores, ahora }
 * Sin fetchRoutes, sin cuota o con error de red: devuelve la capa 0 (nunca lanza por red).
 * → { min:Float64Array(n*n, fila-mayor), fuente:Uint8Array(n*n) (0 capa0, 1 Routes, 2 caché), peticiones, elementos, fallback:bool|motivo }
 */
export async function matrizTiempos(nodos, opciones = {}) {
  const { ciudad, modo = 'WALK', fetchRoutes, cache, cuota, factores } = opciones;
  const n = nodos.length;
  const min = new Float64Array(n * n), fuente = new Uint8Array(n * n);
  const pend = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j) continue;
    min[i * n + j] = minutosCapa0(nodos[i], nodos[j], ciudad, factores);
    const c = cache?.get(nodos[i].id, nodos[j].id, modo);
    if (c) { min[i * n + j] = c.min; fuente[i * n + j] = 2; continue; }
    const d = distM(nodos[i], nodos[j]);
    if (d > CERCA_MAX_M) continue;
    if (modo === 'TRANSIT' && d <= TRANSITO_MIN_M) continue;
    pend.push([i, j]);
  }
  const r = { min, fuente, peticiones: 0, elementos: 0, fallback: false };
  if (!pend.length) return r;
  if (typeof fetchRoutes !== 'function') { r.fallback = 'sin red'; return r; }
  for (const lote of planLotes(pend, modo)) {
    const costo = lote.origenes.length * lote.destinos.length;
    if (cuota && !cuota.puede(costo)) { r.fallback = 'cuota'; break; }
    let els;
    try { els = await fetchRoutes(cuerpoMatriz(lote.origenes.map(i => nodos[i]), lote.destinos.map(j => nodos[j]), modo), FIELD_MASK_MATRIZ); }
    catch (e) { r.fallback = 'error de red'; break; }
    r.peticiones++; r.elementos += costo; cuota?.registrar(costo);
    for (const e of leerMatriz(els)) {
      const i = lote.origenes[e.i], j = lote.destinos[e.j];
      if (i == null || j == null || i === j) continue;
      min[i * n + j] = e.min; fuente[i * n + j] = 1;
      cache?.set(nodos[i].id, nodos[j].id, { min: e.min, metros: e.metros }, modo);
    }
  }
  return r;
}

/** Matriz → función (a,b)→minutos por id, para el solver. Si un par no está, cae a capa 0. */
export function comoFuncion(nodos, resultado, ciudad, factores) {
  const idx = new Map(nodos.map((x, i) => [x.id, i])), n = nodos.length;
  return (a, b) => {
    const i = idx.get(a.id), j = idx.get(b.id);
    return i != null && j != null ? (i === j ? 0 : resultado.min[i * n + j]) : minutosCapa0(a, b, ciudad, factores);
  };
}

// ---------- Capa 1 en el cliente (ola 4): tiempos de ruta para pares sueltos de un día ----------
export const LOTE_ELEMENTOS_DIA = 100; // k orígenes × k destinos con k ≤ 10: cabe en el tope de la función (valhalla.js) y en LIMITE_ELEMENTOS.WALK

/**
 * Respuesta de la función `rutas` → { real:[{i,j,min,metros}], estimado:bool, respaldo:bool }.
 *   arreglo de elementos (formato Routes, también el que arma valhalla.js) → ruta real;
 *   objeto {estimado:true,...} (con o sin respaldo:true) → NO es ruta: el cliente se queda con la capa 0.
 */
export function leerRespuestaRutas(resp) {
  if (Array.isArray(resp)) return { real: leerMatriz(resp), estimado: false, respaldo: false };
  return { real: [], estimado: true, respaldo: !!(resp && resp.respaldo) || !(resp && resp.estimado) };
}

/**
 * Pide UNA matriz por lote para los pares pendientes (a→b) y guarda en la caché lo que vuelve como ruta real.
 * pares: [{a:{id,lat,lng}, b:{id,lat,lng}}]  · pedir: async(cuerpo)→respuesta de la función `rutas` (la app lo conecta a la sesión).
 * Se saltan los pares ya en caché y los de más de CERCA_MAX_M. Un lote junta pares mientras haya ≤10 orígenes y ≤10 destinos distintos.
 * Nunca lanza: → { peticiones, reales, estimados, fallback:false|motivo }.
 */
export async function tiemposDePares(pares, { pedir, cache, modo = 'WALK' } = {}) {
  const r = { peticiones: 0, reales: 0, estimados: 0, fallback: false };
  const pend = []; const vistos = new Set();
  for (const p of pares || []) {
    const k = CacheTiempos.clave(p.a.id, p.b.id, modo);
    if (vistos.has(k) || cache?.get(p.a.id, p.b.id, modo) || distM(p.a, p.b) > CERCA_MAX_M) continue;
    vistos.add(k); pend.push(p);
  }
  if (!pend.length) return r;
  if (typeof pedir !== 'function') { r.fallback = 'sin red'; return r; }
  const raiz = Math.floor(Math.sqrt(Math.min(LOTE_ELEMENTOS_DIA, LIMITE_ELEMENTOS[modo])));
  const lotes = []; let cur = null;
  for (const p of pend) {
    if (!cur || (!cur.o.has(p.a.id) && cur.o.size >= raiz) || (!cur.d.has(p.b.id) && cur.d.size >= raiz)) { cur = { o: new Map(), d: new Map() }; lotes.push(cur); }
    cur.o.set(p.a.id, p.a); cur.d.set(p.b.id, p.b);
  }
  for (const l of lotes) {
    const O = [...l.o.values()], D = [...l.d.values()];
    let resp;
    try { resp = await pedir(cuerpoMatriz(O, D, modo)); } catch (e) { r.fallback = 'error de red'; break; }
    r.peticiones++;
    const lei = leerRespuestaRutas(resp);
    if (lei.estimado) { r.estimados++; r.fallback = lei.respaldo ? 'respaldo' : 'estimado'; break; } // el servidor no está dando rutas: no se piden los demás lotes
    for (const e of lei.real) {
      const a = O[e.i], b = D[e.j]; if (!a || !b || a.id === b.id) continue;
      cache?.set(a.id, b.id, { min: e.min, metros: e.metros }, modo); r.reales++;
    }
  }
  return r;
}
