// Ola 4 · «Rutas»: traducción a Valhalla (con la petición y respuesta REALES guardadas en scripts/fixtures/valhalla_*_roma.json),
// respaldo ante error / tiempo agotado / respuesta rara, límite de 1 por segundo, que SOLO viajen coordenadas, y el lado cliente (tiemposDePares).
// Uso: node scripts/prueba_ola4_rutas.mjs → termina en «ok N comprobaciones». Sin red: el fetch es de mentira.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aSolicitudValhalla, deValhalla, matrizValhalla, crearLimitador, respaldo, USER_AGENT, URL_VALHALLA, TOPE_ELEMENTOS } from '../supabase/functions/rutas/valhalla.js';
import { cuerpoMatriz, leerMatriz, leerRespuestaRutas, tiemposDePares, CacheTiempos, minutosCapa0 } from '../web/motor/tiempos.js';

let n = 0;
const caso = async (id, f) => { try { await f(); n++; console.log('  ok', id); } catch (e) { console.error('FALLA', id, '\n', e.stack); process.exit(1); } };
const fx = f => JSON.parse(readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8'));
const real = fx('valhalla_respuesta_roma.json'), pet = fx('valhalla_peticion_roma.json');
const wp = (lat, lng, extra = {}) => ({ waypoint: { location: { latLng: { latitude: lat, longitude: lng } } }, ...extra });
const O = [wp(41.8902, 12.4922), wp(41.9009, 12.4833)], D = [wp(41.8986, 12.4769), wp(41.9022, 12.4531)];
const ok = (cuerpo, status = 200) => async () => ({ ok: status < 400, status, json: async () => cuerpo });
const sinEspera = () => async () => {};

await caso('01 la petición que armamos es la misma que se mandó de verdad (y que el servidor contestó con el fixture)', () => {
  const { cuerpo, oi, di } = aSolicitudValhalla(O, D);
  assert.deepEqual(cuerpo, pet); assert.deepEqual(oi, [0, 1]); assert.deepEqual(di, [0, 1]);
  assert.equal(cuerpo.costing, 'pedestrian');
});

await caso('02 ida y vuelta con la respuesta real: segundos → «NNs», kilómetros → metros, mismo formato que leerMatriz', () => {
  const els = deValhalla(real, [0, 1], [0, 1]);
  assert.equal(els.length, 4);
  assert.deepEqual(els[0], { originIndex: 0, destinationIndex: 0, duration: '1682s', distanceMeters: 2231, condition: 'ROUTE_EXISTS' });
  const l = leerMatriz(els);
  assert.equal(l.length, 4); assert.ok(Math.abs(l[0].min - 1682 / 60) < 1e-9); assert.equal(l[0].metros, 2231);
  assert.ok(Math.abs(l[2].min - 503 / 60) < 1e-9); assert.equal(l[2].i, 1); assert.equal(l[2].j, 0);
});

await caso('03 de punta a punta con fetch de mentira: devuelve elementos reales, con User-Agent propio, POST y sin llaves', async () => {
  const llamadas = [];
  const f = async (url, o) => { llamadas.push({ url, o }); return { ok: true, status: 200, json: async () => real }; };
  const r = await matrizValhalla(O, D, { fetch: f, limitador: sinEspera() });
  assert.ok(Array.isArray(r)); assert.equal(leerMatriz(r).length, 4);
  assert.equal(llamadas.length, 1); assert.equal(llamadas[0].url, URL_VALHALLA); assert.equal(llamadas[0].o.method, 'POST');
  assert.equal(llamadas[0].o.headers['user-agent'], 'Insieme-viaje/1 (app privada de dos viajeros)'); assert.equal(USER_AGENT, llamadas[0].o.headers['user-agent']);
  assert.deepEqual(Object.keys(llamadas[0].o.headers).sort(), ['content-type', 'user-agent']);
  assert.ok(!/@/.test(USER_AGENT));
});

await caso('04 solo viajan coordenadas: nombres, ids, placeId, etiquetas y campos extra de la petición NO salen', async () => {
  const sucio = (lat, lng) => ({ ...wp(lat, lng), nombre: 'Casa de Teo', id: 'uid-123', placeId: 'ChIJsecreto', rol: 'osv', email: 'x@y.z', posicion_en_vivo: true });
  const llamadas = [];
  const f = async (url, o) => { llamadas.push(o); return { ok: true, status: 200, json: async () => real }; };
  await matrizValhalla([sucio(41.8902, 12.4922), sucio(41.9009, 12.4833)], [sucio(41.8986, 12.4769), sucio(41.9022, 12.4531)], { fetch: f, limitador: sinEspera() });
  const cuerpo = JSON.parse(llamadas[0].body);
  assert.deepEqual(Object.keys(cuerpo).sort(), ['costing', 'sources', 'targets', 'units', 'verbose']);
  for (const p of [...cuerpo.sources, ...cuerpo.targets]) { assert.deepEqual(Object.keys(p).sort(), ['lat', 'lon']); assert.ok(typeof p.lat === 'number' && typeof p.lon === 'number'); }
  const texto = llamadas[0].body;
  for (const prohibido of ['Casa', 'Teo', 'uid-123', 'ChIJ', 'osv', '@', 'posicion']) assert.ok(!texto.includes(prohibido), prohibido);
  // las únicas cadenas del cuerpo son las dos constantes del servicio
  const cadenas = []; JSON.stringify(cuerpo, (k, v) => { if (typeof v === 'string') cadenas.push(v); return v; });
  assert.deepEqual(cadenas.sort(), ['kilometers', 'pedestrian']);
  assert.deepEqual(Object.keys(llamadas[0]).sort(), ['body', 'headers', 'method', 'signal']);
});

await caso('05 error del servidor (500) → un reintento y, si sigue, estimado con respaldo:true (nunca lanza)', async () => {
  let k = 0; const f = async () => { k++; return { ok: false, status: 500, json: async () => ({}) }; };
  const r = await matrizValhalla(O, D, { fetch: f, limitador: sinEspera() });
  assert.equal(k, 2, 'un intento + UN reintento');
  assert.equal(r.estimado, true); assert.equal(r.respaldo, true); assert.equal(r.fuente, 'linea_recta'); assert.equal(r.motivo, 'http 500'); assert.equal(r.min.length, 4);
  assert.ok(r.min.every(e => e.min > 0));
});

await caso('06 error del servidor que se arregla en el reintento → ruta real', async () => {
  let k = 0; const f = async () => { k++; return k === 1 ? { ok: false, status: 503, json: async () => ({}) } : { ok: true, status: 200, json: async () => real }; };
  const r = await matrizValhalla(O, D, { fetch: f, limitador: sinEspera() });
  assert.equal(k, 2); assert.ok(Array.isArray(r) && r.length === 4);
});

await caso('07 error 400 (punto sin calle) no se reintenta: respaldo directo', async () => {
  let k = 0; const f = async () => { k++; return { ok: false, status: 400, json: async () => ({ error_code: 171, error: 'No suitable edges near location' }) }; };
  const r = await matrizValhalla(O, D, { fetch: f, limitador: sinEspera() });
  assert.equal(k, 1); assert.equal(r.respaldo, true); assert.equal(r.motivo, 'http 400');
});

await caso('08 tiempo agotado: se aborta, un reintento y respaldo', async () => {
  let k = 0, abortos = 0;
  const f = (url, o) => { k++; return new Promise((_, rej) => o.signal.addEventListener('abort', () => { abortos++; rej(new Error('abortado')); })); };
  const t0 = Date.now();
  const r = await matrizValhalla(O, D, { fetch: f, limitador: sinEspera(), tiempoMs: 30 });
  assert.equal(k, 2); assert.equal(abortos, 2); assert.equal(r.respaldo, true); assert.equal(r.motivo, 'tiempo agotado'); assert.ok(Date.now() - t0 < 2000);
});

await caso('09 error de red (fetch lanza) y respuesta que no es JSON o con otra forma: respaldo', async () => {
  const r1 = await matrizValhalla(O, D, { fetch: async () => { throw new TypeError('fallo de red'); }, limitador: sinEspera() });
  assert.equal(r1.respaldo, true); assert.equal(r1.motivo, 'red');
  const r2 = await matrizValhalla(O, D, { fetch: async () => ({ ok: true, status: 200, json: async () => { throw new Error('no json'); } }), limitador: sinEspera() });
  assert.equal(r2.respaldo, true); assert.equal(r2.motivo, 'respuesta ilegible');
  const r3 = await matrizValhalla(O, D, { fetch: ok({ algo: 'raro' }), limitador: sinEspera() });
  assert.equal(r3.respaldo, true); assert.equal(r3.motivo, 'respuesta inesperada');
});

await caso('10 par sin ruta (time null): no entra a leerMatriz y el cliente conserva la capa 0 para ese par', async () => {
  const resp = { sources_to_targets: [[{ from_index: 0, to_index: 0, time: 600, distance: 0.8 }, { from_index: 0, to_index: 1, time: null, distance: null }], [{ from_index: 1, to_index: 0, time: 300, distance: 0.4 }, { from_index: 1, to_index: 1, time: 0, distance: 0 }]] };
  const r = await matrizValhalla(O, D, { fetch: ok(resp), limitador: sinEspera() });
  assert.equal(r.find(e => e.originIndex === 0 && e.destinationIndex === 1).condition, 'ROUTE_NOT_FOUND');
  const l = leerMatriz(r); assert.equal(l.length, 3); assert.ok(!l.some(e => e.i === 0 && e.j === 1));
});

await caso('11 puntos sin coordenadas (solo placeId) no viajan; sin ningún punto con coordenadas ni se llama a la red', async () => {
  let k = 0; const f = async () => { k++; return { ok: true, status: 200, json: async () => ({ sources_to_targets: [[{ from_index: 0, to_index: 0, time: 120, distance: 0.1 }]] }) }; };
  const r = await matrizValhalla([{ waypoint: { placeId: 'ChIJabcdefghijk' } }, O[0]], [D[0]], { fetch: f, limitador: sinEspera() });
  assert.equal(k, 1); assert.deepEqual(r.map(e => [e.originIndex, e.destinationIndex]), [[1, 0]]); // el índice vuelve a la posición ORIGINAL
  const solo = await matrizValhalla([{ waypoint: { placeId: 'ChIJabcdefghijk' } }], [D[0]], { fetch: f, limitador: sinEspera() });
  assert.equal(k, 1); assert.equal(solo.respaldo, true); assert.equal(solo.min[0].min, null);
});

await caso('12 candado de 1 por segundo: salidas simultáneas (y el reintento) quedan separadas por la separación pedida', async () => {
  // reloj real con separación corta (150 ms): el candado es el mismo, solo cambia la constante
  const lim = crearLimitador({ separacion: 150 });
  const salidas = []; const f = async () => { salidas.push(Date.now()); return { ok: true, status: 200, json: async () => real }; };
  await Promise.all([1, 2, 3].map(() => matrizValhalla(O, D, { fetch: f, limitador: lim })));
  assert.equal(salidas.length, 3);
  for (let i = 1; i < salidas.length; i++) assert.ok(salidas[i] - salidas[i - 1] >= 140, `salidas ${salidas}`);
  salidas.length = 0;
  const g = async () => { salidas.push(Date.now()); return { ok: false, status: 502, json: async () => ({}) }; };
  await matrizValhalla(O, D, { fetch: g, limitador: lim });
  assert.equal(salidas.length, 2); assert.ok(salidas[1] - salidas[0] >= 140);
  // la separación por omisión del módulo cumple la regla de FOSSGIS
  const { SEPARACION_MS } = await import('../supabase/functions/rutas/valhalla.js'); assert.ok(SEPARACION_MS >= 1000);
});

await caso('13 tope de elementos: el de Valhalla (100) es menor que el de la función (625)', () => { assert.ok(TOPE_ELEMENTOS <= 100 && TOPE_ELEMENTOS < 625); });

await caso('14 el estimado de respaldo es la capa 0 del cliente (mismo número) y se distingue de una ruta', () => {
  const r = respaldo(O, D, 'prueba');
  const a = { lat: 41.8902, lng: 12.4922 }, b = { lat: 41.8986, lng: 12.4769 };
  assert.ok(Math.abs(r.min[0].min - minutosCapa0(a, b, 'Roma')) < 1e-9);
  const lei = leerRespuestaRutas(r); assert.deepEqual([lei.estimado, lei.respaldo, lei.real.length], [true, true, 0]);
  const lei2 = leerRespuestaRutas({ estimado: true, fuente: 'linea_recta', modo: 'WALK', min: [] }); assert.deepEqual([lei2.estimado, lei2.respaldo], [true, false]);
  const lei3 = leerRespuestaRutas(deValhalla(real, [0, 1], [0, 1])); assert.deepEqual([lei3.estimado, lei3.real.length], [false, 4]);
  assert.equal(leerRespuestaRutas(null).estimado, true);
});

// ---- lado cliente ----
const nodo = (lat, lng) => ({ id: lat.toFixed(5) + ',' + lng.toFixed(5), lat, lng });
const P = [nodo(41.8902, 12.4922), nodo(41.8920, 12.4900), nodo(41.8950, 12.4870), nodo(41.8986, 12.4769)];
const consecutivos = pts => pts.slice(0, -1).map((a, i) => ({ a, b: pts[i + 1] }));

await caso('15 cliente: UNA petición para los pares consecutivos de un día; guarda ruta en caché; segunda vez no pide nada', async () => {
  const cache = new CacheTiempos(); const cuerpos = [];
  const pedir = async cuerpo => { cuerpos.push(cuerpo); return cuerpo.origins.flatMap((_, i) => cuerpo.destinations.map((_, j) => ({ originIndex: i, destinationIndex: j, duration: `${(i + 1) * 300 + j * 10}s`, distanceMeters: 500, condition: 'ROUTE_EXISTS' }))); };
  const r = await tiemposDePares(consecutivos(P), { pedir, cache });
  assert.equal(r.peticiones, 1); assert.equal(cuerpos.length, 1); assert.equal(cuerpos[0].travelMode, 'WALK');
  assert.equal(cuerpos[0].origins.length, 3); assert.equal(cuerpos[0].destinations.length, 3);
  assert.deepEqual(cuerpos[0].origins[0], { waypoint: { location: { latLng: { latitude: 41.8902, longitude: 12.4922 } } } });
  const g = cache.get(P[0].id, P[1].id); assert.ok(g && Math.abs(g.min - 5) < 1e-9, JSON.stringify(g));
  const r2 = await tiemposDePares(consecutivos(P), { pedir, cache }); assert.equal(r2.peticiones, 0); assert.equal(cuerpos.length, 1);
});

await caso('16 cliente: pares a más de CERCA_MAX_M no se piden; más de 10 pares se parten en lotes de ≤100 elementos', async () => {
  const lejos = nodo(41.9500, 12.5500), cuerpos = [];
  const pedir = async c => { cuerpos.push(c); return []; };
  const r = await tiemposDePares([{ a: P[0], b: lejos }], { pedir, cache: new CacheTiempos() }); assert.equal(r.peticiones, 0);
  const muchos = Array.from({ length: 25 }, (_, i) => nodo(41.89 + i * 0.0002, 12.49 + i * 0.0002));
  await tiemposDePares(consecutivos(muchos), { pedir, cache: new CacheTiempos() });
  assert.ok(cuerpos.length >= 3 && cuerpos.length <= 4, 'lotes: ' + cuerpos.length);
  assert.ok(cuerpos.every(c => c.origins.length * c.destinations.length <= 100));
});

await caso('17 cliente: estimado o respaldo no entra a la caché de rutas; error de red no lanza ni deja basura', async () => {
  const cache = new CacheTiempos();
  const a = await tiemposDePares(consecutivos(P), { pedir: async () => respaldo([], [], 'x'), cache });
  assert.equal(a.reales, 0); assert.equal(a.fallback, 'respaldo'); assert.equal(cache.size, 0);
  { let n = 0; const muchos = Array.from({ length: 24 }, (_, i) => ({ a: { id: 'x' + i, lat: 41.9 + i * 0.001, lng: 12.5 }, b: { id: 'y' + i, lat: 41.9005 + i * 0.001, lng: 12.5 } }));
    const m = await tiemposDePares(muchos, { pedir: async () => { n++; return respaldo([], [], 'x'); }, cache }); assert.equal(n, 1, 'con respaldo no se piden los demás lotes'); assert.equal(m.fallback, 'respaldo'); }
  const b = await tiemposDePares(consecutivos(P), { pedir: async () => { throw new Error('sin red'); }, cache });
  assert.equal(b.fallback, 'error de red'); assert.equal(cache.size, 0);
  const c = await tiemposDePares(consecutivos(P), { cache }); assert.equal(c.fallback, 'sin red');
});

await caso('18 index.ts (no ejecutable aquí: sin Deno): Valhalla solo con RUTAS_PROVEEDOR=valhalla y solo WALK; la rama de Google sigue intacta', () => {
  const ts = readFileSync(new URL('../supabase/functions/rutas/index.ts', import.meta.url), 'utf8');
  assert.ok(/const VALHALLA = Deno\.env\.get\('RUTAS_PROVEEDOR'\) === 'valhalla'/.test(ts));
  assert.ok(/const aValhalla = VALHALLA && modo === 'WALK'/.test(ts));
  assert.equal((ts.match(/matrizValhalla\(/g) || []).length, 1); assert.ok(/if \(aValhalla\) \{[\s\S]{0,400}cuota\(sb, 'valhalla:global', 45, 60, 1\) === 'agotada'\) return json\(respaldo\(o, d, 'cupo global'\)\);\s*return json\(await matrizValhalla/.test(ts), 'cupo global compartido antes de salir a Valhalla');
  assert.ok(/Math\.abs\(w\.waypoint\.location\.latLng\.latitude\) <= 90 && Math\.abs\(w\.waypoint\.location\.latLng\.longitude\) <= 180/.test(ts), 'coordenadas fuera de rango se rechazan antes de la cuota');
  assert.ok(/if \(!LLAVE && !aValhalla\) return json\(matrizEstimada/.test(ts));
  assert.ok(ts.includes("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix") && ts.includes("'X-Goog-Api-Key': LLAVE"));
  assert.ok(ts.indexOf('respuestaCuota(await cuota(') < ts.indexOf('matrizValhalla(o, d'), 'la cuota por persona va antes de salir');
});

console.log(`ok ${n} comprobaciones`);
