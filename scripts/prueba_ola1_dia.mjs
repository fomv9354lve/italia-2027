// Ola 1 · paquete Día: lógica pura. Tarjeta «Ahora» (LED-042), sin repetir la cabeza (LED-109), barrido de cambio de horario (LED-067),
// confirmación y llegada en el bloque de reencuentro (LED-034). Datos sintéticos (Teo = osv, Mia = lau; viajes ficticios de 2032).
// Uso: nice -n 15 node scripts/prueba_ola1_dia.mjs → termina en «ok N pruebas»
import assert from 'node:assert/strict';
import { proximoCompromiso as pc } from '../web/motor/compromiso.js';
import { compromisoHTML } from '../web/compromiso_ui.js';
import { reencuentroHTML } from '../web/reencuentro_ui.js';
import { setIdioma, configurarFechas } from '../web/reglas.js';
import { configurarViaje, diaDelViaje, horaRoma, sumarMinutosRoma } from '../web/motor/sigue.js';

process.env.TZ = 'America/Mexico_City'; // el reloj del teléfono no debe influir
let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };
const viaje = (inicio, fin, d0, d1) => { const c = { inicio, fin, ciudad_dia: Object.fromEntries(Array.from({ length: d1 - d0 + 1 }, (_, i) => [d0 + i, 'Roma'])) }; configurarFechas(c); configurarViaje(c); };
const R = iso => new Date(iso);

viaje('2032-05-03', '2032-05-18', 3, 18); setIdioma('en');
const PLAN = [
  { id: 'p3', d: 3, h: '11:00', quien: 'ambos', txt: 'Tren al centro', dur_min: 60 },
  { id: 'p4', d: 3, h: '15:00', quien: 'ambos', txt: 'Panteón', txt_en: 'Pantheon', dur_min: 120 },
  { id: 'p5', d: 3, h: '22:30', quien: 'osv', txt: 'Bar de prueba' },
];

prueba('LED-042: a las 15:30 la actividad de los dos en curso es la cabeza, y lo de las 22:30 queda como «después»', () => {
  const c = pc({ plan: PLAN, yo: 'osv', ahora: R('2032-05-03T13:30:00Z') });
  assert.equal(c.en_curso, true); assert.equal(c.texto, 'Panteón'); assert.equal(c.h, '15:00'); assert.equal(c.fin, '17:00');
  assert.equal(c.despues.h, '22:30'); assert.equal(c.despues.texto, 'Bar de prueba');
  const h = compromisoHTML(c);
  assert.match(h, /<h2 id="pc-titulo">Now<\/h2>/); assert.match(h, /After this/); assert.doesNotMatch(h, /Next commitment · Next/);
});
prueba('LED-042: al terminar (17:05) ya no está en curso y la cabeza es lo siguiente', () => {
  const c = pc({ plan: PLAN, yo: 'osv', ahora: R('2032-05-03T15:05:00Z') });
  assert.ok(!c.en_curso); assert.equal(c.texto, 'Bar de prueba');
  assert.match(compromisoHTML(c), /Next commitment · Activity/);
});
prueba('LED-042: sin duración anotada no se inventa que sigue en curso', () => {
  const c = pc({ plan: [{ ...PLAN[1], dur_min: null }, PLAN[2]], yo: 'osv', ahora: R('2032-05-03T13:30:00Z') });
  assert.ok(!c.en_curso); assert.equal(c.texto, 'Bar de prueba');
});
prueba('LED-042: una actividad individual mía en curso no tapa el reencuentro (sigue la regla de antes)', () => {
  const c = pc({ plan: [{ id: 'a', d: 3, h: '13:00', quien: 'osv', txt: 'Museo de Teo', dur_min: 120 }, { id: 'b', d: 3, h: '16:00', quien: 'ambos', txt: 'Café' }], yo: 'osv', ahora: R('2032-05-03T11:30:00Z') });
  assert.ok(!c.en_curso); assert.equal(c.tipo, 'reencuentro'); assert.equal(c.texto, 'Café');
});
prueba('LED-109: la cabeza no se repite en «Mientras tanto»', () => {
  const c = pc({ plan: PLAN, yo: 'osv', ahora: R('2032-05-03T19:00:00Z') });
  assert.equal(c.texto, 'Bar de prueba'); assert.deepEqual(c.mio, []);
  assert.equal((compromisoHTML(c).match(/Bar de prueba/g) || []).length, 1);
});

prueba('LED-067: barrido del cambio de horario de primavera (28-mar-2032): reloj de Roma continuo, día 28 de 23 h', () => {
  viaje('2032-03-26', '2032-03-31', 26, 31);
  const vistas = new Set(); let dPrev = 0;
  for (let t = Date.parse('2032-03-27T23:00:00Z'); t < Date.parse('2032-03-28T22:00:00Z'); t += 60000) {
    const d = diaDelViaje(new Date(t)), h = horaRoma(new Date(t));
    assert.match(h, /^([01]\d|2[0-3]):[0-5]\d$/); assert.ok(d >= dPrev); dPrev = d; if (d === 28) vistas.add(h);
  }
  assert.equal(vistas.size, 23 * 60); assert.ok(!vistas.has('02:30'));
  assert.deepEqual(sumarMinutosRoma({ d: 28, h: '01:55' }, 10), { d: 28, h: '03:05' });
  const c = pc({ plan: [{ id: 'x', d: 28, h: '01:30', quien: 'ambos', txt: 'Paseo', dur_min: 60 }], yo: 'lau', ahora: R('2032-03-28T00:40:00Z') }); // 01:40 en Roma
  assert.equal(c.en_curso, true); assert.equal(c.fin, '03:30');
});
prueba('LED-067: barrido del cambio de horario de otoño (31-oct-2032): día 31 de 25 h, la hora repetida no rompe el reloj', () => {
  viaje('2032-10-28', '2032-10-31', 28, 31);
  let total = 0, dPrev = 0;
  for (let t = Date.parse('2032-10-30T22:00:00Z'); t < Date.parse('2032-10-31T23:00:00Z'); t += 60000) {
    const d = diaDelViaje(new Date(t)); assert.ok(d >= dPrev); dPrev = d; if (d === 31) total++;
    assert.match(horaRoma(new Date(t)), /^([01]\d|2[0-3]):[0-5]\d$/);
  }
  assert.equal(total, 25 * 60);
  assert.deepEqual(sumarMinutosRoma({ d: 31, h: '02:50' }, 20), { d: 31, h: '02:10' }); // 02:50 de verano + 20 min = 02:10 de invierno
  assert.deepEqual(sumarMinutosRoma({ d: 30, h: '23:30' }, 60), { d: 31, h: '00:30' }); // pasar la medianoche cambia de día
});

prueba('LED-034: el bloque de reencuentro pregunta antes de avisar, y en modo llegada dice que la hora acordada no se mueve', () => {
  viaje('2032-05-03', '2032-05-18', 3, 18); setIdioma('en');
  const enc = { d: 3, h: '11:00', lugar: { nombre: 'Plaza de prueba', lat: 41.9, lng: 12.48 } };
  const p = reencuentroHTML({ encuentro: enc, original: '11:00', titulo: 'Café', propuesta: { min: 10, total: 10, h: '11:10' }, llegada: true });
  assert.match(p, /Share that you(&#39;|')ll arrive ~11:10 \(10 min late\)\?/); assert.match(p, /The meet-up time stays at 11:00/);
  assert.match(p, /data-re="si"/); assert.match(p, /data-re="no"/); assert.doesNotMatch(p, /data-re="tarde"/);
  const v = reencuentroHTML({ encuentro: { ...enc, h: '11:10' }, original: '11:00', titulo: 'Café', llegada: true });
  assert.match(v, /~11:10/); assert.match(v, /The meet-up stays at 11:00/); assert.doesNotMatch(v, /New time/);
  const viejo = reencuentroHTML({ encuentro: { ...enc, h: '11:10' }, original: '11:00', titulo: 'Café' });
  assert.match(viejo, /New time, it was 11:00/); // sin la columna llega_h se conserva el modo anterior
});

console.log(`ok ${n} pruebas`);
