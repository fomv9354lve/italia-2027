// v57: una apertura de venta que ya pasó nunca se anuncia en futuro. Demo 2032, sin red.
// Correr: node scripts/prueba_v57_venta.mjs (sale con 1 si algo falla).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const L = await import('../web/reservas_logica.js'), app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓', t); };
const hoy = '2031-12-23', v = (abre, o = {}) => L.estadoVenta(abre, { hoy, ...o });
ok('futura: todavía no llega, se consultara cuando se consultara', () => { assert.equal(v('2032-03-09', { consultado: hoy }), 'futura'); assert.equal(v('2032-03-09', { calculada: true }), 'futura'); });
ok('pasada y consultada ese día o después, con fecha fija: abierta', () => { assert.equal(v('2031-12-14', { consultado: '2031-12-16' }), 'abierta'); assert.equal(v('2031-12-14', { consultado: '2031-12-14' }), 'abierta'); });
ok('pasada sin confirmación (consultada antes, sin consulta o calculada): debía abrir', () => {
  assert.equal(v('2031-12-14', { consultado: '2031-12-12' }), 'debia'); assert.equal(v('2031-12-14'), 'debia');
  assert.equal(v('2031-12-14', { consultado: '2031-12-16', calculada: true }), 'debia'); assert.equal(v(hoy, { calculada: true }), 'debia');
});
ok('el enlace de la sede lleva su propia fecha de consulta', () => {
  assert.equal(L.enlaceDeSede({ id: 'a', venta_desde: '2031-12-14', venta_consultado: '2031-12-16' }).venta_consultado, '2031-12-16');
  assert.equal(L.enlaceDeSede({ id: 'b' }).venta_consultado, null);
});
ok('la pantalla usa estadoVenta y dice «ya está en venta» o «compruébalo en la página oficial», en los dos idiomas', () => {
  assert.match(app, /estadoVenta\(abre, \{ hoy:/);
  for (const t of ['ya está en venta', 'tickets are now being sold', 'compruébalo en la página oficial', 'check the official page']) assert.ok(app.includes(t), t);
});
console.log(`${n} bien, 0 mal`);
