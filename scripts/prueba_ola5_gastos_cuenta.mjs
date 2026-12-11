// Ola 5 · gastos y cuenta: lógica pura del diálogo de conflicto (H4). Uso: node scripts/prueba_ola5_gastos_cuenta.mjs
import assert from 'node:assert/strict';
import { entradasVisibles, choquesVisibles, campoDueno, esCampoInterno } from '../web/reglas.js';
let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };
ok('monto_eur y tc_eur son internos y no salen', () => assert.deepEqual(entradasVisibles({ id: 'x', monto: 99, monto_eur: 99, tc_eur: 1 }), [['monto', 99]]));
ok('id y borrado no salen; el resto sí, una vez', () => assert.deepEqual(entradasVisibles({ id: 'x', borrado: null, comercio: 'Bar', nota: 'a' }).map(e => e[0]), ['comercio', 'nota']));
ok('lat y lng salen en un solo renglón', () => assert.deepEqual(entradasVisibles({ lat: 41.9, lng: 12.5 }), [['lat', '41.9, 12.5']]));
ok('lng sola sí sale', () => assert.deepEqual(entradasVisibles({ lng: 12.5 }), [['lng', 12.5]]));
ok('choquesVisibles quita internos y la longitud si hay latitud', () => assert.deepEqual(choquesVisibles([{ campo: 'monto' }, { campo: 'monto_eur' }, { campo: 'lat' }, { campo: 'lng' }]).map(x => x.campo), ['monto', 'lat']));
ok('campoDueno', () => { assert.equal(campoDueno('monto_eur'), 'monto'); assert.equal(campoDueno('tc_eur'), 'monto'); assert.equal(campoDueno('lng'), 'lat'); assert.equal(campoDueno('nota'), 'nota'); });
ok('esCampoInterno', () => { assert.ok(esCampoInterno('huella')); assert.ok(!esCampoInterno('comercio')); });
console.log(`${n} pasan, 0 fallan de ${n}`);
