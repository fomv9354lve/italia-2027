// Pruebas de «Próximo compromiso» (web/motor/compromiso.js y web/compromiso_ui.js). Datos sintéticos.
// Uso: nice -n 15 node scripts/prueba_compromiso.mjs → termina en «ok N pruebas»
import assert from 'node:assert/strict';
import { proximoCompromiso as pc, lecturaBoleto } from '../web/motor/compromiso.js';
import { compromisoHTML } from '../web/compromiso_ui.js';
import { setIdioma, configurarFechas } from '../web/reglas.js';
import { configurarViaje } from '../web/motor/sigue.js';
// Viaje SINTÉTICO de prueba; app.js lo inyecta tras el login.
const CFG = { inicio: '2029-09-03', fin: '2029-09-18', ciudad_dia: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 3, 'Ciudad'])) };
configurarFechas(CFG); configurarViaje(CFG);

let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };
const R = iso => new Date(iso);
process.env.TZ = 'America/Toronto'; // el reloj del teléfono: no debe influir

const LUG = [{ id: 'fuente', nombre: 'Fontana de prueba', lat: 41.9, lng: 12.48 }];
const PLAN = [
  { id: 'a', d: 5, h: '09:00', quien: 'ambos', txt: 'Desayuno juntos', txt_en: 'Breakfast together', dur_min: 45 },
  { id: 'b', d: 5, h: '10:00', quien: 'osv', txt: 'Museo solo él', txt_en: 'Museum, him' },
  { id: 'c', d: 5, h: '10:30', quien: 'lau', txt: 'Mercado ella', txt_en: 'Market, her', dur_min: 60 },
  { id: 'd', d: 5, h: '13:00', quien: 'ambos', txt: 'Comida', lugar_id: 'fuente', reservado: 'RES-123' },
  { id: 'e', d: 6, h: '00:30', quien: 'osv', txt: 'Bar de madrugada' },
  { id: 'f', d: 6, h: '18:00', quien: 'ambos', txt: 'Concierto', boleto_obligatorio: true },
];
const TRAS = [{ id: 't', d: 7, sale: '10:00', llega: '11:10', de: 'Roma', a: 'Nápoles', medio: 'Tren', medio_en: 'Train', quien: 'ambos', boleto: 'ABC123' }];
const base = { plan: PLAN, traslados: TRAS, hoteles: [], lugares: LUG };

prueba('fuera del viaje: null', () => {
  assert.equal(pc({ ...base, yo: 'osv', ahora: R('2029-09-02T20:00:00Z') }), null);   // 22:00 del 2 en Roma
  assert.equal(pc({ ...base, yo: 'osv', ahora: R('2029-09-18T23:00:00Z') }), null);   // ya es 19 en Roma
  assert.equal(pc({ ...base, yo: 'osv', ahora: R('2026-12-09T12:00:00Z') }), null);
  assert.equal(pc({ ...base, yo: 'otro', ahora: R('2029-09-05T07:00:00Z') }), null);
});

prueba('cruce de medianoche en Roma con el reloj en Toronto', () => {
  // 21:45Z = 23:45 del 5 en Roma (17:45 en Toronto): lo siguiente del organizador es el bar del día 6 a las 00:30,
  // que lo separa de la otra persona hasta el concierto de las 18:00 del 6
  const c = pc({ ...base, yo: 'osv', ahora: R('2029-09-05T21:45:00Z') });
  assert.equal(c.tipo, 'actividad'); assert.equal(c.d, 6); assert.equal(c.h, '00:30'); assert.equal(c.encuentro.h, '18:00');
  assert.deepEqual(c.mio.map(x => x.texto), []); assert.deepEqual(c.otro, []); // LED-109 (ola 1): la cabeza ya es el título, no se repite en «mientras tanto»
  // 22:10Z = 00:10 del 6 en Roma (18:10 del 5 en Toronto): el día ya es 6, no se vuelve a la comida del 5
  assert.equal(pc({ ...base, yo: 'osv', ahora: R('2029-09-05T22:10:00Z') }).d, 6);
  assert.equal(pc({ ...base, yo: 'osv', ahora: R('2029-09-05T22:10:00Z') }).h, '00:30');
  assert.equal(pc({ ...base, yo: 'lau', ahora: R('2029-09-05T22:10:00Z') }).h, '18:00');
  // Sin la comida del 5 de por medio: el bar mismo cuenta a las 00:30 exactas y un minuto después ya no
  const sol = [{ d: 6, h: '00:30', quien: 'osv', txt: 'Bar' }];
  assert.equal(pc({ plan: sol, yo: 'osv', ahora: R('2029-09-05T22:30:00Z') }).h, '00:30');
  assert.equal(pc({ plan: sol, yo: 'osv', ahora: R('2029-09-05T22:31:00Z') }), null);
  // Un minuto antes de medianoche en Roma el reloj de Toronto marca otro día y otra hora: da igual
  assert.equal(pc({ plan: [{ d: 5, h: '23:59', quien: 'ambos', txt: 'Cena' }], yo: 'lau', ahora: R('2029-09-05T21:58:00Z') }).h, '23:59');
  assert.equal(pc({ plan: [{ d: 5, h: '23:59', quien: 'ambos', txt: 'Cena' }], yo: 'lau', ahora: R('2029-09-05T22:00:00Z') }), null);
});

prueba('separados: lo siguiente es la cita personal; el reencuentro va aparte', () => {
  const c = pc({ ...base, yo: 'osv', ahora: R('2029-09-05T07:50:00Z') }); // 09:50 Roma, ya desayunaron (ola 1: a las 09:30 el desayuno de 09:00 + 45 min sigue en curso, LED-042)
  assert.equal(c.tipo, 'actividad'); assert.equal(c.h, '10:00'); assert.equal(c.d, 5); assert.equal(c.texto, 'Museo solo él');
  assert.equal(c.encuentro.h, '13:00'); assert.equal(c.encuentro.lugar.nombre, 'Fontana de prueba'); assert.equal(c.encuentro.lugar.lat, 41.9);
  assert.deepEqual(c.mio.map(x => x.texto), []); // LED-109 (ola 1): antes repetía la cabeza («Museo solo él»)
  assert.deepEqual(c.otro.map(x => x.texto), ['Mercado ella']);
  assert.equal(c.otro_quien, 'lau'); assert.equal(c.fin, null);
  // Ya pasó lo personal: lo siguiente SÍ es el reencuentro, con lo que hizo cada quien
  const l = pc({ ...base, yo: 'lau', ahora: R('2029-09-05T10:00:00Z') }); // 12:00 Roma
  assert.equal(l.tipo, 'reencuentro'); assert.equal(l.h, '13:00'); assert.deepEqual(l.otro.map(x => x.texto), ['Museo solo él']); assert.deepEqual(l.mio.map(x => x.texto), ['Mercado ella']);
  assert.equal(l.lugar.nombre, 'Fontana de prueba');
  // Boleto del reencuentro: código guardado, pero «local» solo si el llamador lo afirma
  const m = pc({ ...base, yo: 'osv', ahora: R('2029-09-05T09:30:00Z') }); // 11:30
  assert.equal(m.tipo, 'reencuentro'); assert.equal(m.boleto.codigo, 'RES-123'); assert.equal(m.boleto.local, false);
  assert.equal(pc({ ...base, yo: 'osv', ahora: R('2029-09-05T09:30:00Z'), datosLocales: true }).boleto.local, true);
});

prueba('juntos: actividad, y solo con duración hay hora de fin', () => {
  const c = pc({ ...base, yo: 'lau', ahora: R('2029-09-05T06:00:00Z') }); // 08:00 Roma
  assert.equal(c.tipo, 'actividad'); assert.equal(c.h, '09:00'); assert.equal(c.fin, '09:45'); assert.deepEqual(c.mio, []);
});

prueba('actividad individual sin duración y sin encuentro: no inventa fin ni reencuentro', () => {
  const p = [{ d: 8, h: '21:00', quien: 'osv', txt: 'Paseo' }, { d: 8, h: '22:00', quien: 'lau', txt: 'Libro' }];
  const c = pc({ plan: p, yo: 'osv', ahora: R('2029-09-08T18:00:00Z') });
  assert.equal(c.tipo, 'actividad'); assert.equal(c.fin, null); assert.equal(c.lugar, null);
  assert.deepEqual(c.otro.map(x => x.texto), ['Libro']);
  // duración inválida no produce fin
  for (const dur_min of [0, -5, NaN, '60', null]) assert.equal(pc({ plan: [{ d: 8, h: '21:00', quien: 'ambos', txt: 'x', dur_min }], yo: 'osv', ahora: R('2029-09-08T18:00:00Z') }).fin, null, String(dur_min));
});

prueba('traslado con boleto y sin boleto', () => {
  const c = pc({ ...base, yo: 'osv', ahora: R('2029-09-07T05:00:00Z') });
  assert.equal(c.tipo, 'traslado'); assert.equal(c.h, '10:00'); assert.equal(c.llega, '11:10'); assert.equal(c.ruta.a, 'Nápoles');
  assert.equal(c.boleto.codigo, 'ABC123'); assert.equal(c.boleto.url, null); assert.equal(c.boleto.tiene, true);
  const u = pc({ traslados: [{ ...TRAS[0], boleto: 'https://trenes.example/b/1' }], yo: 'lau', ahora: R('2029-09-07T05:00:00Z') });
  assert.equal(u.boleto.url, 'https://trenes.example/b/1'); assert.equal(u.boleto.codigo, null);
  const s = pc({ traslados: [{ ...TRAS[0], boleto: null }], yo: 'lau', ahora: R('2029-09-07T05:00:00Z') });
  assert.equal(s.boleto.tiene, false); assert.equal(s.boleto.obligatorio, true); assert.equal(s.boleto.local, false);
  assert.equal(pc({ traslados: [{ ...TRAS[0], quien: 'lau' }], yo: 'osv', ahora: R('2029-09-07T05:00:00Z') }), null); // no es suyo
  assert.equal(pc({ traslados: [{ ...TRAS[0], borrado: '2027-01-01' }], yo: 'osv', ahora: R('2029-09-07T05:00:00Z') }), null);
  // boleto con esquema peligroso o http: nunca es liga
  for (const v of ['javascript:alert(1)', 'http://x.it', 'file:///etc/passwd']) assert.equal(lecturaBoleto(v).url, null, v);
  assert.equal(lecturaBoleto(null), null);
  assert.deepEqual(lecturaBoleto(null, { obligatorio: true }), { codigo: null, url: null, tiene: false, obligatorio: true, local: false });
  assert.equal(lecturaBoleto('X', { datosLocales: true }).local, true);
});

prueba('coordenadas: solo par numérico en rango', () => {
  const mk = (lat, lng) => pc({ plan: [{ d: 9, h: '10:00', quien: 'ambos', txt: 'x', lugar: 'Plaza', lat, lng }], yo: 'osv', ahora: R('2029-09-09T05:00:00Z') }).lugar;
  assert.deepEqual(mk(41.9, 12.5), { nombre: 'Plaza', lat: 41.9, lng: 12.5 });
  for (const [a, b] of [['41.9', '12.5'], [91, 0], [0, 181], [NaN, 1], [null, null], [41.9, undefined]]) { const l = mk(a, b); assert.equal(l.lat, null, String([a, b])); assert.equal(l.lng, null); }
});

prueba('HTML: reencuentro, traslado, honestidad del boleto, bilingüe', () => {
  setIdioma('es');
  const r = pc({ ...base, yo: 'osv', ahora: R('2029-09-05T09:30:00Z'), datosLocales: true });
  const h = compromisoHTML(r);
  assert.match(h, /<section class="compromiso"[^>]*aria-labelledby="pc-titulo"/); assert.match(h, /<h2 id="pc-titulo">Próximo compromiso/);
  assert.match(h, /<b>13:00<\/b>/); assert.match(h, /hora de Roma/); assert.match(h, /Fontana de prueba/); assert.match(h, /Punto de encuentro/);
  assert.match(h, /travelmode=walking/); assert.match(h, /Guardado en este teléfono/); assert.match(h, /RES-123/);
  assert.match(h, /Mercado ella/); assert.match(h, /Mientras tanto/);
  assert.ok(!/role="dialog"|undefined|NaN|\[object/.test(h));
  assert.match(compromisoHTML(pc({ ...base, yo: 'osv', ahora: R('2029-09-05T09:30:00Z') })), /Sin confirmar que esté en este teléfono/);
  assert.ok(!/Guardado en este teléfono/.test(compromisoHTML(pc({ ...base, yo: 'osv', ahora: R('2029-09-05T09:30:00Z') }))));
  const t = compromisoHTML(pc({ ...base, yo: 'osv', ahora: R('2029-09-07T05:00:00Z') }));
  assert.match(t, /Roma → Nápoles/); assert.match(t, /ABC123/); assert.match(t, /10:00/);
  const sin = compromisoHTML(pc({ traslados: [{ ...TRAS[0], boleto: null }], yo: 'lau', ahora: R('2029-09-07T05:00:00Z') }));
  assert.match(sin, /Falta el boleto/); assert.ok(!/Guardado en este tel/.test(sin));
  const liga = compromisoHTML(pc({ traslados: [{ ...TRAS[0], boleto: 'https://trenes.example/b/1' }], yo: 'lau', ahora: R('2029-09-07T05:00:00Z'), datosLocales: true }));
  assert.match(liga, /Abrir boleto/); assert.match(liga, /necesita red/);
  setIdioma('en');
  const en = compromisoHTML(r);
  assert.match(en, /Next commitment/); assert.match(en, /Rome time/); assert.match(en, /Saved on this phone/); assert.match(en, /Market, her/); assert.match(en, /Meeting point/);
  setIdioma('es');
  assert.equal(compromisoHTML(null), '');
});

prueba('HTML: datos maliciosos escapados, ligas y coordenadas validadas', () => {
  setIdioma('es');
  const mal = {
    tipo: 'reencuentro', yo: 'osv', otro_quien: 'lau', d: 5, h: '13:00', fin: '"><script>', texto: '<img src=x onerror=1>', texto_en: null,
    lugar: { nombre: '"><script>alert(1)</script>', lat: '41.9"><x', lng: 12.5 },
    boleto: { codigo: '<b>X</b>', url: 'javascript:alert(1)', tiene: true, obligatorio: true, local: true },
    ruta: null, mio: [{ h: '<i>', texto: '<u>yo</u>' }], otro: [{ h: '10:00', texto: '&"\'' }],
  };
  const h = compromisoHTML(mal);
  assert.ok(!/<img|<script|<b>X|<u>|<i>|<x/.test(h), h);
  assert.ok(!h.includes('javascript:'));
  assert.equal((h.match(/href=/g) || []).length, 0);         // coordenada inválida y liga no https: ninguna liga
  assert.ok(!h.includes('until'));                            // fin inválido descartado
  assert.equal(compromisoHTML({ ...mal, h: '99:99' }), '');
  const ok = compromisoHTML({ ...mal, lugar: { nombre: 'P', lat: 41.9, lng: 12.5 }, boleto: { codigo: null, url: 'https://x.it/a?b=1&c="', tiene: true, obligatorio: false, local: true } });
  assert.equal((ok.match(/href=/g) || []).length, 2);
  assert.ok(!/ href="[^"]*"[^ >]/.test(ok));
});

// ---- Casos de Codex (9-dic) ----
prueba('Codex: una cita personal a las 13:00 no la desplaza un reencuentro a las 20:00', () => {
  const p = [{ id: 'x', d: 6, h: '13:00', quien: 'lau', txt: 'Cita de Mia', txt_en: 'Mia appointment' }, { id: 'y', d: 6, h: '20:00', quien: 'ambos', txt: 'Cena', lugar: 'Plaza', lat: 41.9, lng: 12.5 }];
  const c = pc({ plan: p, yo: 'lau', ahora: R('2029-09-06T08:00:00Z') }); // 10:00 Roma
  assert.equal(c.tipo, 'actividad'); assert.equal(c.h, '13:00'); assert.equal(c.texto, 'Cita de Mia');
  assert.equal(c.encuentro.h, '20:00'); assert.equal(c.encuentro.lugar.nombre, 'Plaza');
  const o = pc({ plan: p, yo: 'osv', ahora: R('2029-09-06T08:00:00Z') }); // Teo no tiene la cita: lo suyo es la cena
  assert.equal(o.tipo, 'reencuentro'); assert.equal(o.h, '20:00'); assert.equal(o.encuentro, null); assert.deepEqual(o.otro.map(x => x.texto), ['Cita de Mia']);
  setIdioma('es');
  const h = compromisoHTML(c);
  assert.match(h, /<b>13:00<\/b>/); assert.match(h, /Cita de Mia/); assert.match(h, /Después se ven/); assert.match(h, /20:00 · Plaza/);
  // Lo personal posterior al encuentro no se cuela en «mientras tanto»
  const q = [...p, { id: 'z', d: 6, h: '22:00', quien: 'lau', txt: 'Luego de la cena' }];
  const q2 = [...q, { id: 'y2', d: 6, h: '15:00', quien: 'lau', txt: 'Paseo de Mia' }]; // LED-109 (ola 1): la cabeza («Cita de Mia») ya no se repite
  assert.deepEqual(pc({ plan: q2, yo: 'lau', ahora: R('2029-09-06T08:00:00Z') }).mio.map(x => x.texto), ['Paseo de Mia']);
});

prueba('Codex: 24:30 y horas inválidas se rechazan; días fuera del viaje no cuentan', () => {
  const ahora = R('2029-09-09T05:00:00Z');
  for (const h of ['24:30', '24:00', '25:00', '12:60', 'a:b', '']) assert.equal(pc({ plan: [{ d: 9, h, quien: 'ambos', txt: 'x' }], yo: 'osv', ahora }), null, h);
  assert.equal(pc({ plan: [{ d: 9, h: '23:59', quien: 'ambos', txt: 'x' }], yo: 'osv', ahora }).h, '23:59');
  assert.equal(pc({ traslados: [{ ...TRAS[0], d: 7, sale: '24:30' }], yo: 'osv', ahora: R('2029-09-07T05:00:00Z') }), null);
  // día 19 y día 2 (fuera del rango), también si «ahora» está dentro del viaje
  for (const d of [19, 2, 0, 40, 5.5, '9']) assert.equal(pc({ plan: [{ d, h: '23:00', quien: 'ambos', txt: 'x' }], yo: 'osv', ahora: R('2029-09-09T05:00:00Z') }), null, String(d));
  assert.equal(pc({ plan: [{ d: 19, h: '10:00', quien: 'ambos', txt: 'x' }], yo: 'osv', ahora: R('2029-09-18T07:00:00Z') }), null);
  // Sin viaje configurado no hay compromiso, ni con datos válidos
  configurarViaje(null);
  assert.equal(pc({ plan: PLAN, yo: 'osv', ahora: R('2029-09-05T07:30:00Z') }), null);
  configurarViaje(CFG);
});

prueba('Codex: un fin después de medianoche muestra el cambio de fecha', () => {
  const p = [{ id: 'n', d: 8, h: '23:30', quien: 'ambos', txt: 'Concierto largo', dur_min: 90 }];
  const c = pc({ plan: p, yo: 'osv', ahora: R('2029-09-08T18:00:00Z') });
  assert.equal(c.fin, '01:00'); assert.equal(c.fin_d, 9);
  setIdioma('es'); assert.match(compromisoHTML(c), /hasta 01:00 \([^)]*9[^)]*\)/);
  assert.equal(pc({ plan: [{ id: 'n', d: 8, h: '20:00', quien: 'ambos', txt: 'x', dur_min: 60 }], yo: 'osv', ahora: R('2029-09-08T16:00:00Z') }).fin_d, 8);
  assert.doesNotMatch(compromisoHTML(pc({ plan: [{ id: 'n', d: 8, h: '20:00', quien: 'ambos', txt: 'x', dur_min: 60 }], yo: 'osv', ahora: R('2029-09-08T16:00:00Z') })), /\(/);
  // fin fuera del viaje (día 18 a las 23:30 + 90 min) → sin fin, no un día inventado
  assert.equal(pc({ plan: [{ id: 'n', d: 18, h: '23:30', quien: 'ambos', txt: 'x', dur_min: 90 }], yo: 'osv', ahora: R('2029-09-18T18:00:00Z') }).fin, null);
});

prueba('Codex: una liga https nunca queda «Guardado en este teléfono» por un booleano', () => {
  const liga = 'https://trenes.example/b/1';
  assert.equal(lecturaBoleto(liga, { datosLocales: true }).local, false);
  assert.equal(lecturaBoleto('COD', { datosLocales: true }).local, true);
  assert.equal(lecturaBoleto(liga, { archivoLocal: true }).local, true); // solo con el archivo comprobado
  const t = [{ ...TRAS[0], id: 'trn', boleto: liga }];
  const ahora = R('2029-09-07T05:00:00Z');
  setIdioma('es');
  const sin = pc({ traslados: t, yo: 'lau', ahora, datosLocales: true });
  assert.equal(sin.boleto.local, false); assert.ok(!/Guardado en este teléfono/.test(compromisoHTML(sin)));
  const con = pc({ traslados: t, yo: 'lau', ahora, datosLocales: true, boletosGuardados: new Set(['trn']) });
  assert.equal(con.boleto.local, true); assert.match(compromisoHTML(con), /Guardado en este teléfono/);
  assert.equal(pc({ traslados: t, yo: 'lau', ahora, boletosGuardados: ['otro'] }).boleto.local, false);
});

console.log(`ok ${n} pruebas`);
