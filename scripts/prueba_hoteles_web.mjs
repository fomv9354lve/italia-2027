// web/hoteles.js (lo que corre en el teléfono) debe dar los mismos enlaces que supabase/functions/hoteles/logica.js, y ser lógica pura.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as W from '../web/hoteles.js';
import * as S from '../supabase/functions/hoteles/logica.js';
W.configurarAnio(2029, 9); // la app lo fija tras el login con la fila del viaje
let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('✗ ' + nombre + '\n  ' + e.message.split('\n')[0]); process.exitCode = 1; } };
const b = { ciudad: 'Nápoles', entrada: '2029-09-07', salida: '2029-09-09', adultos: 2, web: 'https://hotel.example/it' };
ok('mismos enlaces que el servidor (Maps, Booking, web oficial)', () => {
  const a = W.enlacesHotel(b), s = S.enlaces(b);
  assert.deepEqual(a.enlaces.map(x => [x.id, x.url, x.fechas_prellenadas]), s.enlaces.map(x => [x.id, x.url, x.fechas_prellenadas]));
});
ok('Booking lleva las fechas y los adultos; Maps no (y lo dice)', () => {
  const e = W.enlacesHotel(b).enlaces, bk = new URL(e.find(x => x.id === 'booking').url).searchParams;
  assert.equal(bk.get('checkin'), '2029-09-07'); assert.equal(bk.get('checkout'), '2029-09-09'); assert.equal(bk.get('group_adults'), '2');
  assert.equal(e.find(x => x.id === 'maps').fechas_prellenadas, false); assert.equal(e.find(x => x.id === 'booking').fechas_prellenadas, true);
});
ok('la web oficial solo se acepta https y sin credenciales; sin web no hay enlace oficial', () => {
  assert.equal(W.webOficial('http://x.it'), null); assert.equal(W.webOficial('javascript:alert(1)'), null); assert.equal(W.webOficial('https://u:p@x.it'), null);
  assert.ok(!W.enlacesHotel({ ...b, web: undefined }).enlaces.some(x => x.id === 'oficial'));
});
ok('valida igual que el servidor: fechas malas, salida antes de entrada, más de 30 noches, adultos', () => {
  for (const m of [{ entrada: '2029-13-01' }, { salida: '2029-09-07' }, { salida: '2029-09-06' }, { salida: '2027-07-01' }, { adultos: 9 }, { ciudad: '  ' }]) assert.equal(W.validarBusqueda({ ...b, ...m }).ok, S.validarBusqueda({ ...b, ...m }).ok, JSON.stringify(m));
});
ok('rangoNoches: de la primera noche sin hotel al día de salida, y nunca pasa del 18', () => {
  const C = Object.fromEntries([3, 4, 5, 6, 7, 8, 9, 16, 17, 18].map(d => [d, d < 7 ? 'Roma' : d < 10 ? 'Nápoles' : 'Venecia']));
  assert.deepEqual(W.rangoNoches(C, 'Roma', 3), { desde: 3, hasta: 7 }); assert.deepEqual(W.rangoNoches(C, 'Nápoles', 8), { desde: 8, hasta: 10 });
  assert.deepEqual(W.rangoNoches(C, 'Venecia', 16), { desde: 16, hasta: 18 }); assert.deepEqual(W.rangoNoches(C, 'Venecia', 18), { desde: 18, hasta: 19 });
});
ok('diaISO pone dos dígitos', () => { assert.equal(W.diaISO(7), '2029-09-07'); assert.equal(W.diaISO(18), '2029-09-18'); });
ok('trenes: Trenitalia e Italo con la fecha de ese día; sin día válido no hay enlaces', () => {
  const t = W.enlacesTren({ d: 7, de: 'Roma Termini', a: 'Napoli Centrale' });
  assert.equal(t.fecha, '2029-09-07'); assert.deepEqual(t.enlaces.map(x => x.id), ['trenitalia', 'italo']); assert.ok(t.enlaces.every(x => x.url.startsWith('https://')));
  assert.equal(W.enlacesTren({ d: 0 }).ok, false);
});
ok('sin configurar, diaISO no inventa fecha', () => { W.configurarAnio(null, null); assert.equal(W.diaISO(7), ''); W.configurarAnio(2029, 9); });
ok('hoteles.js es pura: sin DOM, fetch ni imports', () => { const t = readFileSync(new URL('../web/hoteles.js', import.meta.url), 'utf8'); assert.doesNotMatch(t, /document\.|window\.|fetch\(|^import /m); });
if (!process.exitCode) console.log('ok ' + n);
