// Pruebas de «Elegir hotel» (web/motor/hoteles_eval.js y web/hoteles_eval_ui.js). Datos sintéticos: lugares públicos, nadie en particular.
// Uso: nice -n 15 node scripts/prueba_hoteles_eval.mjs → termina en «ok N pruebas»
import assert from 'node:assert/strict';
import { evaluarHotel as ev, compararHoteles as cmp, costoTotal as costo } from '../web/motor/hoteles_eval.js';
import { hotelesEvalHTML, hotelesEvalListaHTML, montarHotelesEval, aplanarHotel } from '../web/hoteles_eval_ui.js';
import { setIdioma } from '../web/reglas.js';
{ const { configurarAnio } = await import('../web/hoteles.js'); configurarAnio(2029, 9); } // las fechas del viaje las fija la app tras el login

let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };
const HOY = new Date('2026-12-09T12:00:00Z');
const NOCHES = [1, 2, 3];

// Plan sintético alrededor del Panteón (Roma) y cerca de San Marco (Venecia)
const PLAN = [
  { d: 1, h: '09:00', quien: 'ambos', txt: 'Panteón', lat: 41.8986, lng: 12.4769 },
  { d: 1, h: '14:00', quien: 'a1', txt: 'Mercado', lat: 41.8986, lng: 12.4769 },
  { d: 1, h: '16:00', quien: 'osv', txt: 'Museo', lat: 41.9029, lng: 12.4534 },
  { d: 2, h: '10:00', quien: 'lau', txt: 'Plaza Navona', lat: 41.8992, lng: 12.4731 },
  { d: 2, h: '08:30', quien: 'ambos', txt: 'Fontana', lat: 41.9009, lng: 12.4833 },
  { d: 3, h: '11:00', quien: 'ambos', txt: 'Foro', lat: 41.8925, lng: 12.4853 },
  { d: 9, h: '10:00', quien: 'ambos', txt: 'Otro día', lat: 41.8986, lng: 12.4769 },
];
const mk = (id, o = {}) => ({
  id, nombre: 'Hotel ' + id, ciudad: 'Roma', noches: NOCHES, nivel: '€€€', lat: 41.8995, lng: 12.4770,
  precio_noche_ref_eur: { valor: 150, fuente_url: 'https://x.example/p', fecha: '2026-11-01', estimado: false },
  cancelacion: 'Gratis hasta 48 h',
  calificaciones: [{ fuente: 'Booking', valor: 9, escala: 10, fecha: '2026-10-01', url: 'https://x.example/r' }],
  pareja: { cama_matrimonial: true, silencio: { valor: 'alto', evidencia: 'patio interior', url: 'https://x.example/s' }, ascensor: true, aire: true, desayuno_vegetariano: true, tassa_aparte: false },
  llegada: { nombre: 'Estación Test', tipo: 'estacion', lat: 41.9009, lng: 12.5016, puentes_venecia: null },
  contras: [], web_oficial: 'https://hotel.example/', ...o,
});
const cerca = mk('cerca'), lejos = mk('lejos', { lat: 41.9400, lng: 12.5600 });
const razon = (r, lado, re) => r['razones_' + lado].some(x => re.test(x.es));

prueba('junto al plan contra lejos: minutos, redondeo a 5 y etiqueta aprox.', () => {
  const a = ev(cerca, { plan: PLAN, noches: NOCHES }), b = ev(lejos, { plan: PLAN, noches: NOCHES });
  assert.equal(a.aprox, true); assert.equal(a.a_pie.todos.aprox, true);
  for (const x of [a.a_pie.todos.mediana, a.a_pie.todos.peor, a.primera_salida.mediana, a.a_llegada.min, b.a_pie.todos.mediana]) assert.equal(x % 5, 0, 'múltiplo de 5');
  assert.ok(a.a_pie.todos.mediana <= 10, String(a.a_pie.todos.mediana)); assert.ok(b.a_pie.todos.mediana >= 40);
  assert.equal(a.a_pie.todos.n, 5);                       // el día 9 no es noche del hotel: fuera
  assert.equal(a.a_pie.osv.n, 1); assert.equal(a.a_pie.lau.n, 1); assert.equal(a.a_pie.ambos.n, 3); // quien inválido 'a1' descartado de los carriles
  assert.deepEqual(a.primera_salida.por_dia.map(x => x.d), [1, 2, 3]);
  const c = cmp([lejos, cerca], { plan: PLAN, noches: NOCHES, hoy: HOY });
  assert.deepEqual(c.ranking.map(r => r.id), ['cerca', 'lejos']);
  assert.ok(c.ranking[0].puntaje > c.ranking[1].puntaje);
  assert.ok(razon(c.ranking[0], 'favor', /min a pie de media a lo del día \(aprox\.\)/)); assert.ok(razon(c.ranking[1], 'contra', /taxi recomendado \(≈\d+ min\) a lo del día/)); assert.ok(!razon(c.ranking[1], 'contra', /hasta \d+ min a pie/));
  // fórmula: distM × 1.3 a 4.5 km/h; 0.8 km en línea recta × 1.3 a 4.5 km/h ≈ 13.9 min → 15 (con factor 1.0 daría 10)
  const u = ev({ ...cerca, lat: 0, lng: 0 }, { plan: [{ d: 1, h: '09:00', quien: 'ambos', lat: 0, lng: 0.007194 }], noches: [1] });
  assert.equal(u.a_pie.todos.mediana, 15);
});

prueba('Venecia: puentes con maleta', () => {
  const ven = (id, p) => mk(id, { ciudad: 'Venecia', lat: 45.4340, lng: 12.3380, llegada: { nombre: 'Embarcadero Test', tipo: 'embarcadero', lat: 45.4345, lng: 12.3300, puentes_venecia: p } });
  const plan = [{ d: 1, h: '10:00', quien: 'ambos', lat: 45.4340, lng: 12.3380 }];
  const r = cmp([ven('muchos', 5), ven('pocos', 0), ven('nose', null)], { plan, noches: [1, 2], hoy: HOY }).ranking;
  const por = id => r.find(x => x.id === id);
  assert.equal(por('pocos').eval.a_llegada.puentes, 0); assert.ok(razon(por('pocos'), 'favor', /0 puentes desde Embarcadero Test/));
  assert.ok(razon(por('muchos'), 'contra', /5 puentes/)); assert.ok(por('pocos').puntaje > por('muchos').puntaje);
  assert.ok(por('nose').eval.faltan_datos.includes('puentes_venecia')); assert.ok(razon(por('nose'), 'contra', /sin dato: .*puentes/));
  assert.ok(!razon(por('nose'), 'favor', /puente/));
});

prueba('día de traslado: llegada y salida con maleta, sin contar actividades fuera de sus noches', () => {
  const e = ev(mk('t', { noches: [1, 2] }), { plan: PLAN, noches: [1, 2] });
  assert.deepEqual(e.a_llegada.dias, [1, 3]); assert.equal(e.a_llegada.nombre, 'Estación Test'); assert.equal(e.a_llegada.min % 5, 0);
  assert.equal(e.a_pie.todos.n, 4);                                      // el día 3 no es noche suya
  const cubre = ev(mk('t', { noches: [1, 2] }), { plan: PLAN, noches: [1, 2, 3] });
  assert.deepEqual(cubre.noches_cubiertas, [1, 2]); assert.deepEqual(cubre.noches_sin_cubrir, [3]); assert.ok(cubre.faltan_datos.includes('noches_sin_cubrir'));
  const c = cmp([mk('t', { noches: [1, 2] }), mk('u')], { plan: PLAN, noches: [1, 2, 3], hoy: HOY }).ranking;
  assert.equal(c[0].id, 'u'); assert.ok(razon(c[1], 'contra', /no cubre las noches 3/));
});

prueba('dato desconocido no suma', () => {
  const sabe = mk('sabe'), nose = mk('nose', { pareja: { ...mk('x').pareja, silencio: undefined }, calificaciones: [], llegada: undefined });
  const c = cmp([nose, sabe], { plan: PLAN, noches: NOCHES, hoy: HOY }).ranking;
  assert.equal(c[0].id, 'sabe'); assert.ok(c[0].puntaje > c[1].puntaje);
  assert.equal(c[1].partes.silencio, 0); assert.equal(c[1].partes.calidad, 0);
  for (const k of ['silencio', 'calificaciones', 'llegada']) assert.ok(c[1].eval.faltan_datos.includes(k), k);
  assert.ok(razon(c[1], 'contra', /sin dato: .*silencio/));
  // silencio «alto» sin cita no pasa de la mitad; calificación vieja o inválida no es buena
  assert.equal(cmp([mk('s', { pareja: { ...mk('x').pareja, silencio: { valor: 'alto' } } })], { plan: PLAN, hoy: HOY }).ranking[0].partes.silencio, 0.5);
  const vieja = cmp([mk('v', { calificaciones: [{ fuente: 'X', valor: 9.5, escala: 10, fecha: '2019-01-01' }] })], { plan: PLAN, hoy: HOY }).ranking[0];
  assert.ok(vieja.partes.calidad <= 0.5); assert.ok(razon(vieja, 'contra', /no es reciente/));
  const mala = cmp([mk('m', { calificaciones: [{ fuente: 'X', valor: 11, escala: 10, fecha: '2026-10-01' }, { fuente: 'Y', valor: 'a', escala: 10 }] })], { plan: PLAN, hoy: HOY }).ranking[0];
  assert.equal(mala.partes.calidad, 0); assert.ok(mala.eval.faltan_datos.includes('calificaciones'));
  assert.equal(costo(mk('p', { precio_noche_ref_eur: { valor: 'caro' } }), 3).total, null);
});

prueba('sin presupuesto agrupa por nivel; con presupuesto penaliza el precio', () => {
  const caro = mk('caro', { nivel: '€€€€', precio_noche_ref_eur: { valor: 400, estimado: false } });
  const barato = mk('barato', { nivel: '€€', precio_noche_ref_eur: { valor: 90, estimado: false } });
  const sin = cmp([caro, cerca, barato], { plan: PLAN, noches: NOCHES, hoy: HOY });
  assert.equal(sin.agrupado, true); assert.equal(sin.pesos.precio, 0);
  assert.deepEqual(sin.grupos.map(g => g.nivel), ['€€', '€€€', '€€€€']);
  assert.deepEqual(sin.ranking.map(r => r.id), ['barato', 'cerca', 'caro']);          // por nivel, no por precio
  assert.ok(!sin.ranking.some(r => razon(r, 'contra', /presupuesto/)));
  assert.equal(sin.ranking[0].puntaje, sin.ranking[2].puntaje);                       // el precio no restó
  const con = cmp([caro, cerca, barato], { plan: PLAN, noches: NOCHES, presupuesto_noche: 160, hoy: HOY });
  assert.equal(con.agrupado, false); assert.deepEqual(con.grupos, []);
  const c = id => con.ranking.find(r => r.id === id);
  assert.ok(c('caro').puntaje < c('cerca').puntaje); assert.ok(razon(c('caro'), 'contra', /pasa del presupuesto/)); assert.ok(razon(c('barato'), 'favor', /dentro del presupuesto/));
  assert.equal(con.ranking[2].id, 'caro');
  // presupuesto inválido = sin presupuesto
  assert.equal(cmp([cerca], { plan: PLAN, presupuesto_noche: -5, hoy: HOY }).agrupado, true);
  assert.equal(cmp([cerca], { plan: PLAN, presupuesto_noche: 'x', hoy: HOY }).agrupado, true);
  // precio estimado vale menos que confirmado
  const est = cmp([mk('e', { precio_noche_ref_eur: { valor: 90, estimado: true } }), barato], { plan: PLAN, presupuesto_noche: 160, hoy: HOY }).ranking;
  assert.equal(est[0].id, 'barato'); assert.ok(razon(est[1], 'favor', /estimado/));
  // los pesos se pueden cambiar
  const solo = cmp([cerca, lejos], { plan: PLAN, noches: NOCHES, pesos: { ubicacion: 0, silencio: 1, calidad: 0, precio: 0 }, hoy: HOY });
  assert.equal(solo.ranking[0].puntaje, solo.ranking[1].puntaje); assert.ok(solo.ranking[0].empate);
});

prueba('costo total: estimado, redondeado, con tassa si se sabe', () => {
  const a = costo(mk('c', { precio_noche_ref_eur: { valor: 133, estimado: true } }), 3);
  assert.equal(a.total, 400); assert.equal(a.estimado, true); assert.equal(a.precio_estimado, true); assert.equal(a.noches, 3); assert.equal(a.tassa.incluida, false);
  const b = costo(mk('c', { pareja: { ...mk('x').pareja, tassa_aparte: 7 } }), [1, 2, 3]);
  assert.equal(b.tassa.incluida, true); assert.equal(b.tassa.total, 42); assert.equal(b.total, 490);
  const c = costo(mk('c', { pareja: { ...mk('x').pareja, tassa_aparte: true } }), 2);
  assert.equal(c.tassa.pendiente, true); assert.equal(c.tassa.incluida, false); assert.equal(c.total, 300);
  assert.equal(costo(mk('c'), 0).total, null); assert.equal(costo(null, 2).total, null);
  assert.equal(costo(mk('c', { noches: [1, 2] })).noches, 2);
});

prueba('empate explicado', () => {
  const a = mk('a', { nombre: 'Alfa' }), b = mk('b', { nombre: 'Beta' });
  const r = cmp([b, a], { plan: PLAN, noches: NOCHES, hoy: HOY }).ranking;
  assert.deepEqual(r.map(x => x.id), ['a', 'b']);
  assert.match(r[0].empate.es, /Empata con Beta \(\d+\/100 aprox\.\); sin diferencia en los criterios: orden alfabético/); assert.deepEqual(r[0].empate.con, ['b']);
  assert.match(r[0].empate.en, /Tied with Beta/);
  // mismo puntaje en banda de 5 pero distinto silencio: la frase nombra el criterio que desempata
  const c = mk('c', { nombre: 'Gama', lat: 41.8996, lng: 12.4770 });
  const r2 = cmp([c, a], { plan: PLAN, noches: NOCHES, hoy: HOY }).ranking;
  if (r2[0].puntaje === r2[1].puntaje) assert.match(r2[0].empate.es, /pasa delante por ubicación|sin diferencia/);
  assert.equal(cmp([a], { plan: PLAN, hoy: HOY }).ranking[0].empate, null);
});

prueba('coordenadas inválidas: se descartan, no se arreglan', () => {
  const plan = [...PLAN, { d: 1, h: '12:00', quien: 'ambos', lat: '41.9', lng: 12.4 }, { d: 1, h: '12:30', quien: 'ambos', lat: NaN, lng: 1 }, { d: 1, h: '13:00', quien: 'ambos', lat: 95, lng: 12 }, { d: 1, h: '13:30', quien: 'ambos' }];
  const e = ev(cerca, { plan, noches: NOCHES });
  assert.equal(e.a_pie.todos.n, 5); assert.equal(e.actividades_descartadas, 4);
  const sinCoord = ev(mk('s', { lat: null, lng: 'x' }), { plan, noches: NOCHES });
  assert.equal(sinCoord.a_pie, null); assert.equal(sinCoord.a_llegada, null); assert.ok(sinCoord.faltan_datos.includes('coordenadas_hotel'));
  const r = cmp([mk('s', { lat: 999, lng: 0 }), cerca], { plan, noches: NOCHES, hoy: HOY }).ranking;
  assert.equal(r[0].id, 'cerca'); assert.ok(razon(r[1], 'contra', /sin dato: ubicación/));
  const l = ev(mk('l', { llegada: { nombre: 'X', lat: 200, lng: 0 } }), { plan, noches: NOCHES });
  assert.equal(l.a_llegada, null); assert.ok(l.faltan_datos.includes('coordenadas_llegada'));
  const vacio = ev(cerca, { plan: [], noches: NOCHES });
  assert.equal(vacio.a_pie.todos, null); assert.ok(vacio.faltan_datos.includes('plan_con_coordenadas'));
  assert.doesNotThrow(() => { ev(null); ev(undefined, undefined); cmp(null); cmp([null, 3, {}]); costo(undefined); });
  assert.equal(cmp([]).ranking.length, 0);
});

prueba('HTML: bilingüe, tarjetas, filtro, ligas https, sin NaN', () => {
  setIdioma('es');
  const lista = [cerca, lejos, mk('caro', { nivel: '€€€€', precio_noche_ref_eur: { valor: 400, estimado: true } })];
  const h = hotelesEvalHTML({ hoteles: lista, plan: PLAN, ciudad: 'Roma', noches: NOCHES, hoy: HOY });
  assert.match(h, /<h2 id="he-titulo">Elegir hotel · Roma/); assert.match(h, /Costo total estimado/); assert.match(h, /A pie a lo del día/); assert.match(h, /Llegada con maleta/);
  assert.match(h, /Silencio/); assert.match(h, /patio interior/); assert.match(h, /Booking · 2026-10-01/); assert.match(h, /Web oficial/); assert.match(h, /Buscar con fechas/);
  assert.match(h, /Booking con fechas/); assert.match(h, /checkin=2029-09-01&amp;checkout=2029-09-04/); assert.match(h, /aprox\./); assert.match(h, /Presupuesto por noche/);
  assert.match(h, /name="presupuesto"/); assert.match(h, /Sin presupuesto: agrupados por nivel/);
  assert.equal((h.match(/<article/g) || []).length, 3);
  assert.ok(!/undefined|NaN|\[object|role="dialog"/.test(h), h.match(/.{30}(undefined|NaN|\[object).{30}/)?.[0]);
  for (const m of h.matchAll(/href="([^"]*)"/g)) assert.match(m[1].replace(/&amp;/g, '&'), /^https:\/\//);
  assert.ok(!/href="[^"]*"[^ >]/.test(h));
  const con = hotelesEvalHTML({ hoteles: lista, plan: PLAN, ciudad: 'Roma', noches: NOCHES, presupuesto: '160', hoy: HOY });
  assert.match(con, /pasa del presupuesto/); assert.ok(!/Sin presupuesto/.test(con)); assert.match(con, /value="160"/);
  const dentro = hotelesEvalListaHTML({ hoteles: lista, plan: PLAN, ciudad: 'Roma', noches: NOCHES, presupuesto: 160, soloDentro: true, hoy: HOY });
  assert.equal((dentro.match(/<article/g) || []).length, 2);
  assert.match(hotelesEvalListaHTML({ hoteles: lista, plan: PLAN, ciudad: 'Roma', noches: NOCHES, presupuesto: 10, soloDentro: true, hoy: HOY }), /Ningún hotel cabe/);
  assert.match(hotelesEvalListaHTML({ hoteles: lista, plan: PLAN, ciudad: 'Siena', noches: NOCHES }), /Todavía no hay hoteles/);
  setIdioma('en');
  const en = hotelesEvalHTML({ hoteles: lista, plan: PLAN, ciudad: 'Roma', noches: NOCHES, hoy: HOY });
  assert.match(en, /Choose a hotel/); assert.match(en, /Estimated total/); assert.match(en, /Arrival with luggage/); assert.match(en, /Official website/); assert.match(en, /Budget per night/);
  assert.ok(!new RegExp(['Os' + 'valdo', 'La' + 'ura', 'La' + 'u\\b'].join('|')).test(en + h));
  setIdioma('es');
  assert.doesNotThrow(() => hotelesEvalHTML({})); assert.doesNotThrow(() => hotelesEvalHTML({ hoteles: [null, {}, { id: 1 }], ciudad: undefined }));
  // montar: pinta y reacciona al filtro (contenedor mínimo sin DOM)
  const oyentes = {}; let lista_ = { innerHTML: '' };
  const cont = { innerHTML: '', querySelector: s => s === '.he-lista' ? lista_ : null, addEventListener: (t, f) => { oyentes[t] = f; }, removeEventListener: t => { delete oyentes[t]; } };
  const fuera = montarHotelesEval(cont, { hoteles: lista, plan: PLAN, ciudad: 'Roma', noches: NOCHES, hoy: HOY });
  assert.match(cont.innerHTML, /class="he"/); assert.equal(typeof oyentes.input, 'function');
  lista_.innerHTML = '';
  oyentes.input({ target: { name: 'presupuesto', value: '160' } });
  assert.match(lista_.innerHTML, /pasa del presupuesto/);
  oyentes.change({ target: { name: 'solo_dentro', checked: true } });
  assert.equal((lista_.innerHTML.match(/<article/g) || []).length, 2);
  fuera(); assert.equal(Object.keys(oyentes).length, 0);
  assert.equal(montarHotelesEval(null, {})(), undefined);
});

prueba('XSS: nombres, citas, zonas y ligas', () => {
  setIdioma('es');
  const X = '"><script>alert(1)</script><img src=x onerror=1>';
  const mal = mk('mal', {
    nombre: X, zona: X, cancelacion: X, contras: [X], web_oficial: 'javascript:alert(1)',
    pareja: { ...mk('x').pareja, silencio: { valor: 'alto', evidencia: X, url: 'javascript:alert(1)' } },
    llegada: { nombre: X, tipo: 'estacion', lat: 41.9009, lng: 12.5016 },
    calificaciones: [{ fuente: X, valor: 9, escala: 10, fecha: X, url: 'http://x.example/' }],
  });
  const h = hotelesEvalHTML({ hoteles: [mal], plan: PLAN, ciudad: 'Roma', noches: NOCHES, presupuesto: '"><x', hoy: HOY });
  assert.ok(!/<script|<img|<x|onerror=1">/.test(h), h.match(/.{40}<(script|img|x).{40}/)?.[0]);
  assert.ok(!h.includes('javascript:')); assert.ok(!/href="http:/.test(h));
  assert.ok(h.includes('&lt;script&gt;'));
  const sinWeb = hotelesEvalHTML({ hoteles: [{ ...mal, web_oficial: 'https://u:p@evil.example/' }], plan: PLAN, ciudad: 'Roma', noches: NOCHES, hoy: HOY });
  assert.ok(!/Web oficial<\/a>|evil\.example/.test(sinWeb));
  const ok = hotelesEvalHTML({ hoteles: [{ ...mk('ok'), web_oficial: 'https://hotel.example/a?b=1&c="' }], plan: PLAN, ciudad: 'Roma', noches: NOCHES, hoy: HOY });
  assert.ok(!/ href="[^"]*"[^ >]/.test(ok)); assert.match(ok, /Web oficial/);
  // ciudad hostil en el encabezado y razones con la cita
  const c = cmp([mal], { plan: PLAN, noches: NOCHES, hoy: HOY }).ranking[0];
  assert.ok(c.razones_favor.some(x => x.es.includes('(cita)')));
  assert.ok(!hotelesEvalHTML({ hoteles: [], ciudad: X, noches: NOCHES }).includes('<script'));
  setIdioma('es');
});

// Casos del plan real, con datos sintéticos de la misma forma
const NAP = { lat: 40.8500, lng: 14.2500 };
const planNap = [
  { d: 1, h: '09:00', quien: 'ambos', lat: 40.8518, lng: 14.2681 }, { d: 1, h: '12:00', quien: 'osv', lat: 40.8470, lng: 14.2530 },
  { d: 2, h: '10:00', quien: 'ambos', lat: 40.7484, lng: 14.4897 }, { d: 2, h: '13:00', quien: 'ambos', lat: 40.7490, lng: 14.4850 },   // excursión a unos 22 km
  { d: 3, h: '09:30', quien: 'lau', lat: 40.8400, lng: 14.2480 },
];
const nap = (id, o = {}) => mk(id, { ciudad: 'Nápoles', noches: [1, 2, 3], ...NAP, llegada: { nombre: 'Estación Test', tipo: 'estacion', lat: 40.8530, lng: 14.2580 }, ...o });

prueba('excursiones: no cuentan a pie; se mide a la estación y el umbral es parámetro', () => {
  const e = ev(nap('n'), { plan: planNap, noches: [1, 2, 3] });
  assert.equal(e.a_pie.todos.n, 3); assert.ok(e.a_pie.todos.peor <= 30, String(e.a_pie.todos.peor));
  assert.equal(e.excursiones.length, 1); assert.equal(e.excursiones[0].d, 2); assert.equal(e.excursiones[0].n, 2); assert.equal(e.excursiones[0].salida, 'Estación Test');
  assert.equal(e.excursiones[0].min % 5, 0); assert.ok(e.excursiones[0].min <= 30);
  assert.deepEqual(e.primera_salida.por_dia.map(x => x.d), [1, 3]);                  // el día de excursión no tiene «primera salida a pie»
  const c = cmp([nap('n')], { plan: planNap, noches: [1, 2, 3], hoy: HOY }).ranking[0];
  assert.ok(![...c.razones_favor, ...c.razones_contra].some(x => /hasta \d{3}|\b[1-9]\d\d min a pie/.test(x.es)), JSON.stringify(c.razones_contra));
  assert.ok([...c.razones_favor, ...c.razones_contra].some(x => /^Día de excursión \(día 2\): \d+ min a Estación Test/.test(x.es)));
  const todo = ev(nap('n'), { plan: planNap, noches: [1, 2, 3], umbral_excursion_m: 100000 });   // umbral enorme: nada es excursión
  assert.equal(todo.excursiones.length, 0); assert.equal(todo.a_pie.todos.n, 5); assert.ok(todo.a_pie.todos.peor >= 300);
  // sin estación conocida: se dice que falta, no se inventa
  const sin = ev(nap('n', { llegada: undefined }), { plan: planNap, noches: [1, 2, 3] });
  assert.equal(sin.excursiones[0].min, null); assert.ok(sin.faltan_datos.includes('llegada_para_excursion'));
  setIdioma('es'); const h = hotelesEvalHTML({ hoteles: [nap('n')], plan: planNap, ciudad: 'Nápoles', noches: [1, 2, 3], hoy: HOY });
  assert.match(h, /Día de excursión/); assert.match(h, /min a la estación/); assert.ok(!/\b[1-9]\d\d min/.test(h.replace(/\d{4}-\d\d-\d\d/g, '')));
});

prueba('taxi: tramos largos y maleta pesada se resuelven en taxi, y la penalización tiene techo', () => {
  const lejano = (id, km) => nap(id, { lat: 40.8500 + km / 111, llegada: { nombre: 'Estación Test', tipo: 'estacion', lat: 40.8530 + km / 111, lng: 14.2720 } });
  const A = cmp([lejano('a', 5), lejano('b', 12)], { plan: planNap.filter(p => p.d !== 2), noches: [1, 3], hoy: HOY }).ranking;
  assert.equal(A[0].partes.ubicacion, A[1].partes.ubicacion);                        // pasado el techo, más lejos no castiga más
  const r = A[0];
  assert.ok(razon(r, 'contra', /taxi recomendado \(≈\d+ min\) a lo del día: a pie serían \d+ min \(aprox\.\)/));
  assert.ok(razon(r, 'contra', /llegada con maleta: taxi recomendado \(≈\d+ min\) desde Estación Test/));
  assert.ok(![...r.razones_contra, ...r.razones_favor].some(x => /\b[4-9]\d min con maleta/.test(x.es)));
  assert.equal(r.eval.a_llegada.taxi, true); assert.equal(r.eval.a_llegada.taxi_min % 5, 0);
  // a 14 min con maleta todavía se camina; a más de 15, taxi
  const justo = ev(nap('j', { lat: 40.8530, lng: 14.2580 + 0.0095 }), { plan: planNap, noches: [1] }); assert.equal(justo.a_llegada.taxi, false);
  setIdioma('es'); assert.match(hotelesEvalHTML({ hoteles: [lejano('a', 5)], plan: planNap, ciudad: 'Nápoles', noches: [1, 3], hoy: HOY }), /Taxi recomendado \(≈\d+ min\)/);
});

prueba('ruido: mixto no es pro, el contra de ruido va primero y las razones se ordenan por peso', () => {
  const ruidoso = nap('plaza', { nombre: 'Plaza', pareja: { ...mk('x').pareja, silencio: { valor: 'mixto', evidencia: 'doble cristal aísla de noche', url: 'https://x.example/s' } },
    contras: ['El desayuno se cobra aparte.', 'Condena judicial por ruido nocturno en la plaza.', 'Baños chicos.'] });
  const quieto = nap('quieto', { nombre: 'Quieto' });
  const r = cmp([ruidoso, quieto], { plan: planNap.filter(p => p.d !== 2), noches: [1, 3], hoy: HOY }).ranking;
  const p = r.find(x => x.id === 'plaza'), q = r.find(x => x.id === 'quieto');
  assert.match(p.razones_contra[0].es, /^ruido: Condena judicial por ruido nocturno/);
  assert.ok(!p.razones_favor.some(x => /silencio/.test(x.es))); assert.ok(p.partes.silencio <= 0.4);
  assert.ok(p.razones_contra.some(x => /silencio mixto: doble cristal/.test(x.es)));
  assert.equal(r[0].id, 'quieto'); assert.ok(q.razones_favor.some(x => /^silencio: patio interior \(cita\)/.test(x.es)));
  for (const x of r) for (const l of [x.razones_favor, x.razones_contra]) assert.ok(l.every((y, i) => i === 0 || l[i - 1].peso >= y.peso), 'orden por peso');
  // «ruidoso» tampoco es pro; «tranquilo» con un contra de ruido tampoco
  const rr = ev1 => cmp([nap('z', ev1)], { plan: planNap, noches: [1, 3], hoy: HOY }).ranking[0];
  const a = rr({ pareja: { ...mk('x').pareja, silencio: { valor: 'ruidoso', evidencia: 'calle de bares' } } });
  assert.equal(a.partes.silencio, 0); assert.ok(!a.razones_favor.some(x => /silencio/.test(x.es)));
  const b = rr({ contras: ['Calle con ruido de noche.'] });
  assert.ok(b.partes.silencio <= 0.4); assert.ok(!b.razones_favor.some(x => /silencio/.test(x.es))); assert.match(b.razones_contra[0].es, /^ruido:/);
  // el ruido de un aparato de aire no cuenta como ruido de la calle
  const c = rr({ contras: ['En algunas habitaciones el aire es un aparato portátil que hace ruido.'] });
  assert.equal(c.partes.silencio, 1); assert.ok(!c.razones_contra.some(x => /^ruido:/.test(x.es)));
});

prueba('puentes de Venecia: campos nuevos, campo viejo y «0 min» jamás es un contra', () => {
  const ven = l => mk('v', { ciudad: 'Venecia', lat: 45.4417, lng: 12.3308, llegada: { nombre: 'San Stae (ACTV)', tipo: 'embarcadero', lat: 45.4418, lng: 12.3308, ...l } });
  const plan = [{ d: 1, h: '10:00', quien: 'ambos', lat: 45.4340, lng: 12.3380 }];
  const rr = l => cmp([ven(l)], { plan, noches: [1, 2], hoy: HOY }).ranking[0];
  const a = rr({ puentes_desde_llegada: 0, puentes_a_pie_desde_estacion: 4, linea: 'vaporetto 1' });
  assert.equal(a.eval.a_llegada.puentes_desde_llegada, 0); assert.equal(a.eval.a_llegada.puentes_a_pie_desde_estacion, 4);
  assert.ok(a.razones_favor.some(x => x.es === '0 puentes desde San Stae (ACTV) (vaporetto 1); a pie desde la estación, 4'), JSON.stringify(a.razones_favor));
  assert.ok(![...a.razones_contra].some(x => /(^|\D)0 min|puente/.test(x.es)));
  const vieja = rr({ puentes_venecia: 4 });
  assert.equal(vieja.eval.a_llegada.puentes_desde_llegada, 4); assert.ok(vieja.razones_contra.some(x => /4 puentes con maleta desde San Stae/.test(x.es)));
  assert.ok(!vieja.eval.faltan_datos.includes('puentes_venecia'));
  const nuevo = rr({ puentes_desde_llegada: 1, puentes_venecia: 9 }); assert.equal(nuevo.eval.a_llegada.puentes, 1);   // el nuevo manda
  assert.ok(rr({}).eval.faltan_datos.includes('puentes_venecia'));
  assert.ok(![a, vieja, nuevo].some(r => r.razones_contra.some(x => /^0 min/.test(x.es))));
  setIdioma('es'); const h = hotelesEvalHTML({ hoteles: [ven({ puentes_desde_llegada: 0, puentes_a_pie_desde_estacion: 4 })], plan, ciudad: 'Venecia', noches: [1, 2], hoy: HOY });
  assert.match(h, /0 puentes; a pie desde la estación, 4/); setIdioma('en');
  assert.match(hotelesEvalHTML({ hoteles: [ven({ puentes_desde_llegada: 0, puentes_a_pie_desde_estacion: 4 })], plan, ciudad: 'Venecia', noches: [1, 2], hoy: HOY }), /0 bridges; on foot from the station, 4/); setIdioma('es');
});

prueba('fila de lugares tipo hotel (ficha en la columna jsonb `hotel`) se aplana y da lista para Roma', () => {
  // Forma en que llega de Supabase: columnas de lugares + `hotel` con el resto (como lo escribe scripts/cargar_hoteles.mjs)
  const fila = h => { const { id, nombre, ciudad, lat, lng, ...resto } = h;
    return { id: 'hotel-' + id, tipo: 'hotel', nombre, ciudad, lat, lng, barrio: null, web: null, fuente: 'investigación', nota: 'por qué', borrado: null, hotel: resto }; };
  const filas = [fila(mk('a')), fila(mk('b', { nivel: '€€' }))];
  setIdioma('es');
  const planas = filas.map(aplanarHotel);
  assert.equal(planas[0].id, 'hotel-a'); assert.equal(planas[0].tipo, 'hotel'); assert.ok(planas[0].llegada && planas[0].pareja);
  const h = hotelesEvalListaHTML({ hoteles: planas, plan: PLAN, ciudad: 'Roma', noches: NOCHES, hoy: HOY });
  assert.match(h, /Hotel a/); assert.match(h, /Hotel b/);
  const r = cmp(planas, { plan: PLAN, noches: NOCHES, hoy: HOY });
  assert.equal(r.ranking.length, 2); assert.ok(!r.ranking[0].eval.faltan_datos.includes('llegada'), JSON.stringify(r.ranking[0].eval.faltan_datos));
  // sin aplanar, la ficha queda escondida en `hotel` y al asesor le faltan los datos: la guardia de que el aplanado importa
  const sin = cmp(filas, { plan: PLAN, noches: NOCHES, hoy: HOY });
  assert.ok(sin.ranking.length === 0 || sin.ranking[0].eval.faltan_datos.length > r.ranking[0].eval.faltan_datos.length);
  // las columnas mandan sobre la ficha
  assert.equal(aplanarHotel({ id: 'hotel-x', nombre: 'Columna', hotel: { nombre: 'Ficha', nivel: '€€' } }).nombre, 'Columna');
  assert.deepEqual(aplanarHotel({ id: 'y', hotel: null }), { id: 'y', hotel: null });
});

console.log(`ok ${n} pruebas`);
