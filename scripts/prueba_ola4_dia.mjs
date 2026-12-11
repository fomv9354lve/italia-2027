// Ola 4 · paquete «dia»: reglas puras (ancla de la distancia de las recomendaciones; hueco tras aterrizar). Correr: node scripts/prueba_ola4_dia.mjs
import assert from 'node:assert/strict';
import { elegirAncla, distTxt } from '../web/recos.js';
import { esAterrizaje, partirHuecoAterrizaje, MARGEN_ATERRIZAJE } from '../web/reglas.js';
let n = 0; const ok = (nom, f) => { f(); n++; };
// Lugar recomendado cerca del Panteón (Roma). Metros por grado de latitud ≈ 111 km.
const lugar = [41.8986, 12.4769];
const cerca = { nombre: 'Café junto al Panteón', lat: 41.8990, lng: 12.4770, h: '10:00' };
const media = { nombre: 'Museo en Trastevere', lat: 41.8900, lng: 12.4700, h: '13:00' };
const lejos = { nombre: 'Bar nocturno lejano', lat: 41.9600, lng: 12.5500, h: '22:30' };

ok('día con tres actividades con coordenadas: elige la más cercana, no la última', () => {
  const a = elegirAncla(...lugar, [cerca, media, lejos], null);
  assert.equal(a.nombre, 'Café junto al Panteón'); assert.equal(a.h, '10:00'); assert.equal(a.tipo, 'actividad'); assert.ok(a.m < 100);
  const b = elegirAncla(...lugar, [lejos, media, cerca], null);   // el orden de la lista no cambia el resultado
  assert.equal(b.nombre, cerca.nombre);
});
ok('la más lejana y la última del día solo se elige si es la única con coordenadas', () => {
  assert.equal(elegirAncla(...lugar, [{ nombre: 'Sin punto', h: '09:00' }, lejos], null).nombre, 'Bar nocturno lejano');
});
ok('día sin coordenadas pero con hospedaje con coordenadas: elige el hospedaje', () => {
  const a = elegirAncla(...lugar, [{ nombre: 'Sin punto', h: '09:00' }, { nombre: 'Otro', lat: null, lng: null }], { nombre: 'Hotel Roma', lat: 41.9, lng: 12.48 });
  assert.equal(a.tipo, 'hospedaje'); assert.equal(a.nombre, 'Hotel Roma'); assert.ok(a.m > 0 && a.m < 1000);
});
ok('hospedaje sin coordenadas, o día sin nada: no hay ancla (no se pinta distancia)', () => {
  assert.equal(elegirAncla(...lugar, [], { nombre: 'Hotel', lat: null, lng: null }), null);
  assert.equal(elegirAncla(...lugar, [], { nombre: 'Hotel' }), null);
  assert.equal(elegirAncla(...lugar, [], null), null);
  assert.equal(elegirAncla(...lugar, undefined, undefined), null);
  assert.equal(elegirAncla(NaN, 12.4, [cerca], null), null);
});
ok('empate de distancia: la actividad más temprana', () => {
  const tarde = { nombre: 'Tarde', lat: 41.9006, lng: 12.4769, h: '18:00' }, temprano = { nombre: 'Temprano', lat: 41.9006, lng: 12.4769, h: '09:30' };
  assert.equal(elegirAncla(...lugar, [tarde, temprano], null).nombre, 'Temprano');
  assert.equal(elegirAncla(...lugar, [temprano, tarde], null).nombre, 'Temprano');
});
ok('distTxt sigue igual (km con un decimal desde 950 m)', () => { assert.equal(distTxt(1234), '1.2 km'); assert.equal(distTxt(400), '400 m'); });

ok('esAterrizaje reconoce llegadas en avión y no un tren ni un despegue', () => {
  assert.ok(esAterrizaje({ txt: 'Aterrizas en Fiumicino' })); assert.ok(esAterrizaje({ txt: 'x', txt_en: 'You land at Fiumicino' }));
  assert.ok(!esAterrizaje({ txt: 'Leonardo Express a Termini' })); assert.ok(!esAterrizaje({ txt: 'Despegue a las 9' }));
});
ok('margen = el de la regla de «colchón de aterrizaje» (75 a 90), una sola fuente', () => { assert.deepEqual(MARGEN_ATERRIZAJE, { min: 75, max: 90 }); });
ok('hueco de 60 min tras aterrizar: todo es margen y se avisa que es justo', () => {
  assert.deepEqual(partirHuecoAterrizaje(60), { margen: 60, libre: 0, justo: true });
});
ok('hueco de 125 min: 90 de margen y 35 libres', () => {
  assert.deepEqual(partirHuecoAterrizaje(125), { margen: 90, libre: 35, justo: false });
});
ok('límites: 75 ya no es justo; 90 no deja libre', () => {
  assert.equal(partirHuecoAterrizaje(75).justo, false); assert.deepEqual(partirHuecoAterrizaje(90), { margen: 90, libre: 0, justo: false });
});
console.log(`prueba_ola4_dia.mjs: ${n} comprobaciones pasan`);
