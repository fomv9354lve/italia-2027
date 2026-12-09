// Pruebas de «Reencuentro» (web/motor/reencuentro.js y web/reencuentro_ui.js).
// Uso: node scripts/prueba_reencuentro.mjs → termina en «ok N pruebas». También con TZ=America/Toronto.
import assert from 'node:assert/strict';
import * as r from '../web/motor/reencuentro.js';
import { reencuentroHTML, compartirAviso, montarReencuentro } from '../web/reencuentro_ui.js';
import { setIdioma, configurarFechas } from '../web/reglas.js';
import { configurarViaje } from '../web/motor/sigue.js';
// Viaje SINTÉTICO de prueba; app.js lo inyecta tras el login.
const CFG = { inicio: '2029-09-03', fin: '2029-09-18', ciudad_dia: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 3, 'Ciudad'])) };
configurarFechas(CFG); configurarViaje(CFG);

let n = 0;
const prueba = async (nombre, f) => { try { await f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };
const PANTHEON = { nombre: 'Pantheon', lat: 41.8986, lng: 12.4769 };
const COLISEO = { lat: 41.8902, lng: 12.4922 };
const AHORA = new Date('2029-09-04T10:00:00Z'); // 12:00 en Roma
const pos = { ...COLISEO, t: '2029-09-04T09:55:00Z' };

await prueba('ejemplo del encargo: +10 a las 11:00', () => {
  setIdioma('es');
  const m = r.mensajeTarde({ minutos: 10, encuentro: { d: 4, h: '11:00', lugar: PANTHEON }, idioma: 'es' });
  assert.equal(m.texto, 'Llego 10 min tarde. Nos vemos a las 11:10 (hora de Italia) en Pantheon. Pin: https://www.google.com/maps/search/?api=1&query=41.8986,12.4769');
  assert.deepEqual(m.hora_nueva, { d: 4, h: '11:10' });
  const en = r.mensajeTarde({ minutos: 10, encuentro: { d: 4, h: '11:00', lugar: PANTHEON }, idioma: 'en' });
  assert.match(en.texto, /^I'm 10 min late\. See you at 11:10 \(Italy time\) at Pantheon\. Pin: https:/);
});

await prueba('+10 cruza la medianoche y cambia el día', () => {
  const m = r.mensajeTarde({ minutos: 10, encuentro: { d: 4, h: '23:55', lugar: PANTHEON } });
  assert.deepEqual(m.hora_nueva, { d: 5, h: '00:05' });
  assert.match(m.texto, /el 5 de septiembre a las 00:05/);
  assert.deepEqual(r.mensajeTarde({ minutos: 5, encuentro: { d: 4, h: '23:55', lugar: PANTHEON } }).hora_nueva, { d: 5, h: '00:00' });
  assert.deepEqual(r.mensajeTarde({ minutos: 5, encuentro: { d: 4, h: '23:54', lugar: PANTHEON } }).hora_nueva, { d: 4, h: '23:59' });
  assert.equal(r.mensajeTarde({ minutos: 0, encuentro: { d: 4, h: '10:00' } }), null);
  assert.equal(r.mensajeTarde({ minutos: 10, encuentro: { d: 4, h: '25:00' } }), null);
  assert.equal(r.mensajeTarde({ minutos: 1.5, encuentro: { d: 4, h: '10:00' } }), null);
});

await prueba('el reloj del teléfono no cuenta (hora de Roma, también con TZ=America/Toronto)', () => {
  // 06:00 en Toronto = 12:00 en Roma. La hora nueva sale del encuentro, no del reloj; «ahora» sale de Roma.
  const ahora = new Date('2029-09-04T10:00:00Z');
  const m = r.mensajeTarde({ minutos: 15, encuentro: { d: 4, h: '12:00', lugar: PANTHEON } });
  assert.equal(m.hora_nueva.h, '12:15');
  const html = reencuentroHTML({ encuentro: { d: 4, h: '12:15', lugar: PANTHEON }, ahora });
  assert.match(html, /ahora 12:00/);
  assert.ok(!/ahora 06:00/.test(html));
});

await prueba('URL codificada con nombre malicioso: no rompe el texto ni mete saltos', () => {
  const malo = { nombre: 'Bar <script>alert(1)</script>\n&x=1 "ñ"', lat: 41.9, lng: 12.5 };
  const m = r.mensajeTarde({ minutos: 5, encuentro: { d: 4, h: '10:00', lugar: malo } });
  assert.ok(!/[\n\r]/.test(m.texto));
  assert.equal((m.texto.match(/Pin: (\S+)$/) || [])[1], 'https://www.google.com/maps/search/?api=1&query=41.9,12.5');
  assert.equal(r.ligaPin({ lat: '41.9&evil=1', lng: 12.5 }), null);
  assert.equal(new URL(r.ligaPin(PANTHEON)).searchParams.get('query'), '41.8986,12.4769');
});

await prueba('coordenadas inválidas: sin pin', () => {
  for (const lg of [{ nombre: 'X', lat: 91, lng: 0 }, { nombre: 'X', lat: NaN, lng: 0 }, { nombre: 'X' }, { nombre: 'X', lat: 10, lng: 181 }, null]) {
    const m = r.mensajeTarde({ minutos: 10, encuentro: { d: 4, h: '11:00', lugar: lg } });
    assert.ok(m && !/Pin:|http/.test(m.texto), JSON.stringify(lg));
  }
});

await prueba('rumbo conocido: Coliseo → Panteón, ~1.57 km al noroeste (934 m al norte, 1267 m al oeste)', () => {
  const x = r.rumbo(pos, PANTHEON, { ahora: AHORA });
  assert.ok(x.m > 1540 && x.m < 1610, `m=${x.m}`);
  assert.equal(x.cardinal_es, 'noroeste'); assert.equal(x.cardinal_en, 'northwest');
  assert.ok(x.grados > 292 && x.grados < 338, `grados=${x.grados}`);
  assert.equal(x.minutos_a_pie_aprox, Math.round(x.m * 1.3 / 75));
  assert.equal(r.rumbo({ lat: 0, lng: 0, t: pos.t }, { lat: 0, lng: 1 }, { ahora: new Date(pos.t) }).cardinal_es, 'este');
  assert.equal(r.rumbo({ lat: 0, lng: 0, t: pos.t }, { lat: -1, lng: 0 }, { ahora: new Date(pos.t) }).cardinal_es, 'sur');
});

await prueba('GPS viejo, sin hora, futuro o fuera de rango → null', () => {
  assert.equal(r.rumbo({ ...COLISEO, t: '2029-09-04T09:00:00Z' }, PANTHEON, { ahora: AHORA }), null); // 60 min
  assert.equal(r.rumbo({ ...COLISEO }, PANTHEON, { ahora: AHORA }), null);
  assert.equal(r.rumbo({ ...COLISEO, t: '2029-09-04T11:00:00Z' }, PANTHEON, { ahora: AHORA }), null);
  assert.equal(r.rumbo({ lat: 95, lng: 0, t: pos.t }, PANTHEON, { ahora: AHORA }), null);
  assert.equal(r.rumbo(null, PANTHEON, { ahora: AHORA }), null);
  assert.equal(r.rumbo(pos, { lat: NaN, lng: 1 }, { ahora: AHORA }), null);
});

await prueba('giro de la flecha', () => {
  assert.equal(r.giroFlecha(315, 0), 315); assert.equal(r.giroFlecha(0, 90), 270); assert.equal(r.giroFlecha(10, null), null);
});

await prueba('estadoAviso nunca dice visto ni avisado', () => {
  const vistos = new Set();
  for (const enCola of [true, false]) for (const confirmadoServidor of [true, false]) for (const compartido of [true, false]) vistos.add(r.estadoAviso({ enCola, confirmadoServidor, compartido }));
  assert.deepEqual([...vistos].sort(), ['compartido', 'enviado', 'guardado_aqui', 'sin_guardar']);
  assert.equal(r.estadoAviso({ compartido: true }), 'compartido');
  assert.equal(r.estadoAviso({ compartido: true, enCola: true }), 'guardado_aqui');
  assert.equal(r.estadoAviso({ confirmadoServidor: true, compartido: true }), 'enviado');
  assert.equal(r.estadoAviso(), 'sin_guardar'); // Codex: sin escritor nunca «guardado»
  for (const est of ['guardado_aqui', 'enviado', 'compartido', 'sin_guardar', 'rechazado']) for (const idioma of ['es', 'en']) {
    setIdioma(idioma);
    const h = reencuentroHTML({ encuentro: { d: 4, h: '11:00', lugar: PANTHEON }, estado: est });
    assert.ok(!/\bvisto|\bvista|avisado|\bseen\b|\bread by|delivered|entregado/i.test(h.replace(/ni si lo leyeron|if it was sent or read/g, '')), `${est}/${idioma}`);
  }
  setIdioma('es');
});

await prueba('HTML con entradas maliciosas: todo escapado, ligas solo https', () => {
  setIdioma('es');
  const h = reencuentroHTML({ encuentro: { d: 4, h: '11:00', lugar: { nombre: '"><img src=x onerror=alert(1)>', lat: 41.9, lng: 12.5 } }, estado: 'x"><b>' });
  assert.ok(!/<img|<script|onerror=alert\(1\)>|<b>x/.test(h.replace('&lt;img', '')), h);
  assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.ok(![...h.matchAll(/href="([^"]*)"/g)].some(m => !m[1].startsWith('https://')));
  assert.ok(!/undefined|NaN|\[object|role="dialog"/.test(h));
  assert.equal(reencuentroHTML({ encuentro: { d: 4, h: '"><script>', lugar: PANTHEON } }), '');
  assert.equal(reencuentroHTML({}), '');
  const sd = reencuentroHTML({ encuentro: { d: 4, h: '11:00', lugar: PANTHEON }, rumbo: r.rumbo(pos, PANTHEON, { ahora: AHORA }), brujula: { disponible: true, activa: false } });
  assert.match(sd, /noroeste/); assert.match(sd, /aproximado/); assert.match(sd, /Usar brújula/); assert.ok(!/re-flecha/.test(sd));
  const fl = reencuentroHTML({ encuentro: { d: 4, h: '11:00', lugar: PANTHEON }, rumbo: r.rumbo(pos, PANTHEON, { ahora: AHORA }), brujula: { disponible: true, activa: true, giro: 45 } });
  assert.match(fl, /rotate\(45deg\)/);
  assert.match(reencuentroHTML({ encuentro: { d: 4, h: '11:00' }, rumbo: null }), /Sin ubicación reciente/);
});

await prueba('compartirAviso: share, wa.me codificado, portapapeles, o nada', async () => {
  const t = 'Llego 10 min tarde & más? #1';
  let dado; assert.equal(await compartirAviso(t, { navigator: { share: async o => { dado = o; } } }), 'share'); assert.equal(dado.text, t);
  let url; assert.equal(await compartirAviso(t, { navigator: {}, open: u => { url = u; return {}; } }), 'whatsapp');
  assert.equal(url, `https://wa.me/?text=${encodeURIComponent(t)}`); assert.ok(!/[ &#]/.test(url.split('text=')[1]));
  let copiado; assert.equal(await compartirAviso(t, { navigator: { clipboard: { writeText: async x => { copiado = x; } } } }), 'copia'); assert.equal(copiado, t);
  assert.equal(await compartirAviso(t, { navigator: { share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } } }), null);
  assert.equal(await compartirAviso(t, { navigator: { share: async () => { throw new Error('no'); } }, open: u => { url = u; return {}; } }), 'whatsapp');
  assert.equal(await compartirAviso('', { navigator: {} }), null);
  assert.equal(await compartirAviso(t, {}), null);
});

await prueba('montar: un toque en +10 guarda en la cola, comparte y el estado es honesto', async () => {
  setIdioma('es');
  let click, html = '', llamadas = [], dadas = [];
  const cont = { addEventListener: (_, f) => { click = f; }, set innerHTML(v) { html = v; }, get innerHTML() { return html; } };
  const env = { navigator: { share: async o => { dadas.push(o.text); } }, DeviceOrientationEvent: function () { } };
  const m = montarReencuentro(cont, { encuentro: { d: 4, h: '23:55', lugar: PANTHEON }, pos, ahora: () => AHORA, env, alCambiarHora: async x => { llamadas.push(x); return { enCola: true }; } });
  assert.match(html, /23:55/); assert.match(html, /Pantheon/);
  const boton = min => ({ target: { closest: () => ({ dataset: { re: 'tarde', min: String(min) } }) } });
  await click(boton(10));
  assert.equal(llamadas.length, 1); assert.deepEqual([llamadas[0].d, llamadas[0].h, llamadas[0].minutos], [5, '00:05', 10]);
  assert.match(dadas[0], /Llego 10 min tarde/); assert.match(html, /Guardado en este teléfono/); assert.match(html, /00:05/);
  await click(boton(5)); // se acumula sobre la hora original
  assert.equal(llamadas[1].minutos, 15); assert.equal(llamadas[1].h, '00:10');
  assert.match(html, /Unos \d+ min a pie/);
  llamadas.length = 0;
  const m2 = montarReencuentro({ addEventListener: (_, f) => { click = f; }, set innerHTML(v) { html = v; } }, { encuentro: { d: 4, h: '10:00', lugar: PANTHEON }, env: { navigator: { share: async () => { } } }, alCambiarHora: async () => ({ confirmadoServidor: true }) });
  await click(boton(5)); assert.match(html, /Enviado al plan compartido/);
  const m3 = montarReencuentro({ addEventListener: (_, f) => { click = f; }, set innerHTML(v) { html = v; } }, { encuentro: { d: 4, h: '10:00', lugar: PANTHEON }, env: {}, alCambiarHora: async () => { throw new Error('x'); } });
  await click(boton(5)); assert.match(html, /No se pudo guardar el cambio/); assert.ok(!/visto|avisado|Pendiente de enviar|Guardado en este/i.test(html)); assert.match(html, /<b>10:00<\/b>/); // Codex: el rechazo restaura la hora
  assert.ok(m.render && m.actualizar && m2 && m3);
});

await prueba('montar: la brújula pide permiso en iOS solo dentro del toque', async () => {
  let click, html = '', pedido = 0, oyentes = [];
  const cont = { addEventListener: (_, f) => { click = f; }, set innerHTML(v) { html = v; } };
  const env = { DeviceOrientationEvent: { requestPermission: async () => { pedido++; return 'granted'; } }, addEventListener: (t, f) => oyentes.push([t, f]) };
  montarReencuentro(cont, { encuentro: { d: 4, h: '10:00', lugar: PANTHEON }, pos, ahora: () => AHORA, env });
  assert.equal(pedido, 0); assert.match(html, /Usar brújula/);
  await click({ target: { closest: () => ({ dataset: { re: 'brujula' } }) } });
  assert.equal(pedido, 1); assert.ok(oyentes.length >= 1);
  assert.ok(!/re-flecha/.test(html), 'sin lectura de brújula no hay flecha');
  oyentes[0][1]({ webkitCompassHeading: 90 });
  assert.match(html, /rotate\(2\d\dde?g?|rotate\(\d+deg\)/);
  assert.ok(!/Usar brújula/.test(html));
});

// ---- Casos de Codex (9-dic) ----
const montaCon = (opc, enc = { d: 4, h: '10:00', lugar: PANTHEON }) => {
  let click, html = '';
  const cont = { addEventListener: (_, f) => { click = f; }, set innerHTML(v) { html = v; }, get innerHTML() { return html; } };
  const m = montarReencuentro(cont, { encuentro: enc, ...opc });
  const boton = min => click({ target: { closest: () => ({ dataset: { re: 'tarde', min: String(min) } }) } });
  return { m, boton, html: () => html };
};
const dif = () => { let ok, mal; const p = new Promise((a, b) => { ok = a; mal = b; }); return { p, ok, mal }; };

await prueba('Codex: sin escritor y sin compartir no dice «Guardado» y no cambia la hora', async () => {
  setIdioma('es');
  const t = montaCon({ env: {} });
  await t.boton(10);
  assert.ok(!/Guardado|Pendiente de enviar/.test(t.html()), t.html()); assert.match(t.html(), /Sin guardar ni enviar/); assert.match(t.html(), /<b>10:00<\/b>/);
  const c = montaCon({ env: { navigator: { share: async () => { } } } }); // sin escritor pero compartido: honesto, tampoco «Guardado»
  await c.boton(10); assert.match(c.html(), /Mensaje abierto para enviar/); assert.ok(!/Guardado en este/.test(c.html()));
});

await prueba('Codex: un rechazo restaura la hora confirmada y el estado', async () => {
  setIdioma('es');
  let modo = 'ok';
  const t = montaCon({ env: {}, alCambiarHora: async () => { if (modo === 'mal') throw new Error('no'); if (modo === 'falso') return { ok: false }; return { enCola: true }; } });
  await t.boton(10); assert.match(t.html(), /<b>10:10<\/b>/); assert.match(t.html(), /Guardado en este teléfono/);
  modo = 'mal'; await t.boton(5);                       // acumularía 15 → 10:15; el rechazo vuelve a 10:10
  assert.match(t.html(), /<b>10:10<\/b>/); assert.match(t.html(), /No se pudo guardar el cambio/); assert.ok(!/Guardado en este|Pendiente/.test(t.html()));
  modo = 'ok'; await t.boton(5); assert.match(t.html(), /<b>10:15<\/b>/, 'los minutos acumulados también volvieron a 10');
  modo = 'falso'; await t.boton(5); assert.match(t.html(), /<b>10:15<\/b>/); assert.match(t.html(), /No se pudo guardar/);
});

await prueba('Codex: una confirmación vieja no pinta como enviada una propuesta nueva en cola', async () => {
  setIdioma('es');
  const a = dif(), b = dif(), cola = [a, b];
  const t = montaCon({ env: {}, alCambiarHora: () => cola.shift().p });
  const p1 = t.boton(5), p2 = t.boton(5);
  a.ok({ confirmadoServidor: true }); await p1;
  assert.ok(!/Enviado al plan/.test(t.html()), 'la confirmación de +5 no es la de +10');
  b.ok({ enCola: true }); await p2;
  assert.match(t.html(), /Guardado en este teléfono/); assert.ok(!/Enviado al plan/.test(t.html())); assert.match(t.html(), /<b>10:10<\/b>/);
  // y si la vieja se confirma y la nueva se rechaza, vuelve a la vieja (la última confirmada)
  const c = dif(), d = dif(), q = [c, d], u = montaCon({ env: {}, alCambiarHora: () => q.shift().p });
  const r1 = u.boton(5), r2 = u.boton(5); c.ok({ confirmadoServidor: true }); await r1; d.mal(new Error('x')); await r2;
  assert.match(u.html(), /<b>10:05<\/b>/); assert.match(u.html(), /No se pudo guardar/);
});

await prueba('Codex: el fallback no afirma abrir WhatsApp si open devuelve null', async () => {
  const t = 'Llego 5 min tarde';
  assert.equal(await compartirAviso(t, { navigator: {}, open: () => null }), null);
  let copiado; assert.equal(await compartirAviso(t, { navigator: { clipboard: { writeText: async x => { copiado = x; } } }, open: () => null }), 'copia'); assert.equal(copiado, t);
  assert.equal(await compartirAviso(t, { navigator: {}, open: () => { throw new Error('bloqueado'); } }), null);
});

await prueba('horario de verano y fuera del viaje en sumarMinutos / mensajeTarde', () => {
  configurarFechas({ inicio: '2027-03-26', fin: '2027-03-31' }); configurarViaje({ inicio: '2027-03-26', fin: '2027-03-31', ciudad_dia: { 26: 'A', 27: 'A', 28: 'A', 29: 'A', 30: 'A', 31: 'A' } });
  assert.deepEqual(r.sumarMinutos({ d: 28, h: '01:55' }, 10), { d: 28, h: '03:05' });
  assert.deepEqual(r.mensajeTarde({ minutos: 10, encuentro: { d: 28, h: '01:55' } }).hora_nueva, { d: 28, h: '03:05' });
  assert.equal(r.mensajeTarde({ minutos: 10, encuentro: { d: 31, h: '23:55' } }), null); // 1-abr: fuera del viaje
  assert.equal(r.mensajeTarde({ minutos: 10, encuentro: { d: 20, h: '10:00' } }), null);
  configurarFechas(CFG); configurarViaje(null);
  assert.equal(r.mensajeTarde({ minutos: 10, encuentro: { d: 4, h: '10:00' } }), null, 'sin viaje configurado no hay hora');
  assert.equal(reencuentroHTML({ encuentro: { d: 4, h: '10:00' } }).includes('de septiembre'), false);
  configurarViaje(CFG);
});

console.log(`ok ${n} pruebas`);
