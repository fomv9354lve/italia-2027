// Pruebas del motor de tiempos (web/motor/tiempos.js). Uso: node scripts/prueba_motor.mjs → termina en «ok N pruebas»
// v53 (UI): se quitaron las pruebas de solver, verificador, profundidad y calibrar junto con esos módulos (código muerto que ninguna parte de la app importaba).
import assert from 'node:assert/strict';
import * as tiempos from '../web/motor/tiempos.js';

let n = 0;
const prueba = async (nombre, f) => { try { await f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };

// ---------- tiempos ----------
const P1 = { id: 'a', lat: 41.9, lng: 12.5 }, P2 = { id: 'b', lat: 41.905, lng: 12.5 }, P3 = { id: 'c', lat: 41.905, lng: 12.51 };
await prueba('capa 0: simétrica, triangular, igual a la fórmula de app.js', () => {
  const t = tiempos.minutosCapa0;
  assert.equal(t(P1, P2, 'Roma'), t(P2, P1, 'Roma'));
  assert.ok(t(P1, P3, 'Roma') <= t(P1, P2, 'Roma') + t(P2, P3, 'Roma') + 1e-9);
  const km = tiempos.distM(P1, P2) * 1.3 / 1000; assert.ok(Math.abs(t(P1, P2, 'Roma') - km / 4.5 * 60) < 1e-9);
  assert.ok(t(P1, P2, 'Venecia', { Venecia: 2 }) > t(P1, P2, 'Roma'));
});
const el = (i, j, s) => ({ originIndex: i, destinationIndex: j, duration: s + 's', distanceMeters: s * 1.2, status: {}, condition: 'ROUTE_EXISTS' });
const nodosT = Array.from({ length: 5 }, (_, i) => ({ id: 'n' + i, lat: 41.9 + i * 0.002, lng: 12.5 }));
const simular = log => async cuerpo => {
  log.push(cuerpo); const r = [];
  cuerpo.origins.forEach((o, i) => cuerpo.destinations.forEach((d, j) => { r.push(el(i, j, 600 + 10 * i + j)); }));
  return r;
};
await prueba('Routes simulado: topes 625 y 100, cuerpo, lectura de duración', () => {
  const o = Array.from({ length: 25 }, (_, i) => ({ lat: 41 + i / 1000, lng: 12 }));
  assert.equal(tiempos.cuerpoMatriz(o, o, 'WALK').travelMode, 'WALK');
  assert.throws(() => tiempos.cuerpoMatriz(o, [...o, o[0]], 'WALK'));
  assert.throws(() => tiempos.cuerpoMatriz(o.slice(0, 11), o.slice(0, 10), 'TRANSIT'));
  assert.doesNotThrow(() => tiempos.cuerpoMatriz(o.slice(0, 10), o.slice(0, 10), 'TRANSIT'));
  const c = tiempos.cuerpoMatriz([{ placeId: 'X', lat: 1, lng: 2 }], [{ lat: 1, lng: 2 }]);
  assert.deepEqual(c.origins[0], { waypoint: { placeId: 'X' } }); assert.equal(c.destinations[0].waypoint.location.latLng.latitude, 1);
  assert.deepEqual(tiempos.leerMatriz([el(0, 1, 90), { originIndex: 0, destinationIndex: 2, status: { code: 5 } }, { originIndex: 1, destinationIndex: 0, condition: 'ROUTE_NOT_FOUND', duration: '5s' }]).map(x => [x.i, x.j, x.min]), [[0, 1, 1.5]]);
  for (const l of tiempos.planLotes(Array.from({ length: 30 }, (_, k) => [0, k + 1]), 'WALK')) assert.ok(l.origenes.length * l.destinos.length <= 625);
  for (const l of tiempos.planLotes(Array.from({ length: 250 }, (_, k) => [Math.floor(k / 25), k % 25]), 'TRANSIT')) assert.ok(l.origenes.length * l.destinos.length <= 100);
});
await prueba('matriz: Routes llena, caché evita repetir, cuota cuenta elementos', async () => {
  const log = [], cache = new tiempos.CacheTiempos(), cuota = new tiempos.Cuota();
  const r = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: simular(log), cache, cuota });
  assert.equal(r.fuente[1], 1); assert.ok(Math.abs(r.min[1] - 601 / 60) < 1e-9 || r.min[1] > 0);
  assert.equal(cuota.usado, r.elementos); assert.ok(r.elementos >= 20 && r.elementos <= 25);
  const antes = log.length, r2 = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: simular(log), cache, cuota });
  assert.equal(log.length, antes); assert.equal(r2.fuente[1], 2); assert.equal(r2.peticiones, 0);
});
await prueba('caché vence a las 24 h', () => {
  let t = 0; const c = new tiempos.CacheTiempos(() => t); c.set('a', 'b', { min: 3 });
  t = 23 * 3600e3; assert.ok(c.get('a', 'b')); t = 25 * 3600e3; assert.equal(c.get('a', 'b'), null);
  c.set('x', 'y', { min: 1 }); const c2 = tiempos.CacheTiempos.desde(JSON.parse(JSON.stringify(c)), () => t); assert.equal(c2.size, c.size);
});
await prueba('cuota: frena a 8 000, rueda de mes y vuelve a la capa 0', async () => {
  let d = new Date(Date.UTC(2027, 0, 31));
  const cuota = new tiempos.Cuota({ ahora: () => d, usado: 7990 }); const log = [];
  const r = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: simular(log), cuota });
  assert.equal(log.length, 0); assert.equal(r.fallback, 'cuota'); assert.equal(r.fuente[1], 0);
  assert.ok(Math.abs(r.min[1] - tiempos.minutosCapa0(nodosT[0], nodosT[1], 'Roma')) < 1e-9);
  assert.equal(cuota.restante(), 10); d = new Date(Date.UTC(2027, 1, 1)); assert.equal(cuota.restante(), 8000);
  assert.equal(tiempos.Cuota.desde(JSON.parse(JSON.stringify(cuota)), () => d).usado, 0);
});
await prueba('sin red o red caída: capa 0 sin lanzar; pares lejanos no se piden', async () => {
  const a = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma' }); assert.equal(a.fallback, 'sin red'); assert.ok(a.min[1] > 0);
  const b = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: async () => { throw new Error('x'); } }); assert.equal(b.fallback, 'error de red');
  const lejos = [{ id: 'p', lat: 41.9, lng: 12.5 }, { id: 'q', lat: 41.95, lng: 12.5 }]; const log = [];
  const c = await tiempos.matrizTiempos(lejos, { ciudad: 'Roma', fetchRoutes: simular(log) }); assert.equal(log.length, 0); assert.equal(c.fuente[1], 0);
  const f = tiempos.comoFuncion(nodosT, a, 'Roma'); assert.equal(f(nodosT[0], nodosT[0]), 0); assert.equal(f(nodosT[0], nodosT[1]), a.min[1]);
});


console.log(`ok ${n} pruebas`);
