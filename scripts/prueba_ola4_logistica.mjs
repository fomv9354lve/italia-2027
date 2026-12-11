// Ola 4 · logística: agrupar y ordenar resultados del buscador de lugares (web/lugares_cliente.js) y estancia por ciudad (web/hoteles.js). Sin red.
import assert from 'node:assert/strict';
import { agruparYOrdenar, mismoSitio, completitudDireccion } from '../web/lugares_cliente.js';
import { estanciaCiudad } from '../web/hoteles.js';
let n = 0; const ok = (t, f) => { f(); n++; };
const R = (place_id, nombre, secundario, lat, lng, extra = {}) => ({ place_id, nombre, secundario, lat, lng, ...extra });
const M = 0.000009; // grados de latitud por metro, aprox.
ok('mismo id: se agrupan en uno y queda el de dirección completa', () => {
  const r = agruparYOrdenar([R('osm-way-1', 'Centrale Montemartini', 'Ostiense, Rome', 41.8665, 12.478), R('osm-way-1', 'Centrale Montemartini', 'Via Ostiense 106, Rome', 41.8665, 12.478)]);
  assert.equal(r.length, 1); assert.equal(r[0].secundario, 'Via Ostiense 106, Rome');
});
ok('mismo nombre y 30 m: se agrupan', () => {
  const r = agruparYOrdenar([R('a', 'Centrale Montemartini', 'Ostiense, Rome', 41.8665, 12.478), R('b', 'centrale  montemartini'.replace('  ', ' '), 'Via Ostiense 106, Rome', 41.8665 + 30 * M, 12.478)]);
  assert.equal(r.length, 1); assert.equal(r[0].place_id, 'b');
});
ok('mismo nombre y 400 m: NO se agrupan, pero el de dirección completa va arriba', () => {
  const r = agruparYOrdenar([R('a', 'Centrale Montemartini', 'Ostiense, Rome', 41.8665, 12.478), R('b', 'Centrale Montemartini', 'Via Ostiense 106, Rome', 41.8665 + 400 * M, 12.478)]);
  assert.deepEqual(r.map(x => x.place_id), ['b', 'a']);
});
ok('nombres distintos en el mismo punto: NO se agrupan y conservan su orden', () => {
  const r = agruparYOrdenar([R('a', 'Bar Uno', 'Roma', 41.9, 12.5), R('b', 'Museo Dos', 'Via Roma 1, Roma', 41.9, 12.5)]);
  assert.deepEqual(r.map(x => x.place_id), ['a', 'b']); assert.equal(mismoSitio(r[0], r[1]), false);
});
ok('sin coordenadas y sin id común no hay evidencia: se quedan los dos', () => {
  assert.equal(agruparYOrdenar([R('a', 'X', 'Roma', null, null), R('b', 'X', 'Via Y 2, Roma', null, null)]).length, 2);
});
ok('la dirección completa pesa más que la corta; lista vacía o rara no rompe', () => {
  assert.ok(completitudDireccion({ secundario: 'Via Ostiense 106, Rome' }) > completitudDireccion({ secundario: 'Ostiense, Rome' }));
  assert.deepEqual(agruparYOrdenar(null), []); assert.deepEqual(agruparYOrdenar([]), []);
});
ok('estancia por ciudad: primera racha de noches de ESA ciudad, no la del día en curso', () => {
  const noche = {}; for (let d = 3; d < 7; d++) noche[d] = 'Roma'; for (let d = 7; d < 11; d++) noche[d] = 'Florencia'; for (let d = 11; d <= 18; d++) noche[d] = d < 13 ? 'Siena' : 'Venecia';
  assert.deepEqual(estanciaCiudad(noche, 'Venecia', 3, 18), { desde: 13, hasta: 18 });
  assert.deepEqual(estanciaCiudad(noche, 'Roma', 3, 18), { desde: 3, hasta: 7 });
  assert.equal(estanciaCiudad(noche, 'Pompeya', 3, 18), null);
});
console.log(`ok ${n} pruebas de ola4 logística`);
