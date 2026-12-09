// Pruebas de «me sigue» (web/motor/sigue.js). Uso: node scripts/prueba_sigue.mjs → termina en «ok N pruebas»
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as s from '../web/motor/sigue.js';
import { benvenutiHTML, webSegura, irA } from '../web/sigue_ui.js';
import { setIdioma, configurarFechas } from '../web/reglas.js';
const conf = c => { if (c?.inicio) configurarFechas(c); return s.configurarViaje(c); }; // app.js llama a las dos tras el login

const RECOS = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8'));
const TRANSP = JSON.parse(readFileSync(new URL('../datos/transporte_oficial.json', import.meta.url), 'utf8'));
let n = 0;
const prueba = (nombre, f) => { try { const r = f(); if (r === 'salto') throw new Error('una prueba no puede saltarse'); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };
const roma = (iso) => new Date(iso); // ISO con zona explícita

// Itinerario SINTÉTICO de prueba: las ciudades son de mentira; el módulo público no trae ninguno.
const DIA_SINT = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 3, ['Roma', 'Roma', 'Roma', 'Roma', 'Nápoles', 'Nápoles', 'Pompeya', 'Florencia', 'Florencia', 'Florencia', 'Florencia', 'Siena', 'San Gimignano', 'Venecia', 'Venecia', 'Venecia'][i]]));
const NOCHE_SINT = { ...DIA_SINT, 9: 'Nápoles', 15: 'Siena' };
const CFG = { inicio: '2029-09-03', fin: '2029-09-18', ciudad_dia: DIA_SINT, ciudad_noche: NOCHE_SINT };

prueba('PUBLICACIÓN: sin configurar no hay itinerario ni datos inventados; el código no trae fechas ni mapa día→ciudad', () => {
  assert.equal(s.viajeConfigurado(), false);
  assert.equal(s.diaDelViaje(roma('2029-09-05T12:00:00+02:00')), null);
  assert.equal(s.ciudadActual({ ubicacion: true, pos: { lat: 41.89, lng: 12.49, t: '2029-09-05T09:55:00Z' }, ahora: roma('2029-09-05T12:00:00+02:00') }), null);
  assert.equal(s.esDiaDelViaje(5), false); assert.equal(s.ciudadDelDia(5), null); assert.equal(s.ciudadDeLaNoche(9), null);
  assert.deepEqual(s.diasDelViaje(), []); assert.equal(s.mesDelViaje(), null);
  assert.equal(s.sumarMinutosRoma({ d: 5, h: '10:00' }, 10), null);
  assert.equal('CIUDAD_DIA' in s || 'CIUDAD_NOCHE' in s, false, 'siguen exportadas');
  const fuente = readFileSync(new URL('../web/motor/sigue.js', import.meta.url), 'utf8');
  assert.ok(!/2027-05|\b\d{1,2}\s*:\s*['"](Roma|N[aá]poles|Pompeya|Florencia|Siena|San Gimignano|Venecia)['"]/.test(fuente), 'fechas o mapa día→ciudad en sigue.js');
  for (const f of ['reencuentro.js', 'compromiso.js']) assert.ok(!/2027-05|\b\d{1,2}\s*:\s*['"](Roma|N[aá]poles|Venecia)['"]/.test(readFileSync(new URL(`../web/motor/${f}`, import.meta.url), 'utf8')), f);
  for (const f of ['reencuentro_ui.js', 'compromiso_ui.js', 'sigue_ui.js', 'boletos_ui.js']) assert.ok(!/2027-05|\b\d{1,2}\s*:\s*['"](Roma|N[aá]poles|Venecia)['"]/.test(readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8')), f);
});

prueba('configurarViaje valida y deja sin configurar si los datos son malos', () => {
  for (const mal of [null, {}, { ...CFG, inicio: '2029-13-01' }, { ...CFG, fin: '2029-10-18' }, { ...CFG, inicio: '2029-09-19' }, { ...CFG, ciudad_dia: {} }, { ...CFG, ciudad_dia: { 3: 'X', 40: 'Y' } }, { ...CFG, ciudad_dia: { 3: '' } }, { ...CFG, ciudad_noche: { 99: 'Z' } }]) {
    assert.equal(conf(CFG), true); assert.equal(conf(mal), false, JSON.stringify(mal)); assert.equal(s.viajeConfigurado(), false);
  }
  assert.equal(conf(CFG), true); assert.equal(s.viajeConfigurado(), true);
  assert.deepEqual(s.mesDelViaje(), { anio: 2029, mes: 9 });
  assert.equal(s.ciudadDelDia(9), 'Pompeya'); assert.equal(s.ciudadDeLaNoche(9), 'Nápoles'); assert.equal(s.ciudadDelDia(19), null);
  assert.equal(s.diasDelViaje().length, 16);
  assert.equal(conf({ ...CFG, ciudad_noche: undefined }), true); assert.equal(s.ciudadDeLaNoche(9), 'Pompeya'); // sin noche = igual al día
  assert.equal(conf(CFG), true);
});

prueba('horario de verano con Intl Europe/Rome: 28-mar-2027 y 31-oct-2027', () => {
  const mar = { inicio: '2027-03-26', fin: '2027-03-31', ciudad_dia: { 26: 'A', 27: 'A', 28: 'A', 29: 'A', 30: 'A', 31: 'A' } };
  assert.equal(conf(mar), true);
  assert.equal(s.horaRoma(new Date('2027-03-28T00:59:59Z')), '01:59');
  assert.equal(s.horaRoma(new Date('2027-03-28T01:00:00Z')), '03:00');   // salto: no existe 02:xx
  assert.equal(s.horaRoma(new Date('2027-03-27T23:00:00Z')), '00:00');   // medianoche: nunca «24:00»
  assert.equal(s.diaDelViaje(new Date('2027-03-27T22:59:59Z')), 27); assert.equal(s.diaDelViaje(new Date('2027-03-27T23:00:00Z')), 28);
  assert.equal(s.diaDelViaje(new Date('2027-03-31T21:59:59Z')), 31); assert.equal(s.diaDelViaje(new Date('2027-03-31T22:00:00Z')), null); // 00:00 del 1-abr (ya verano)
  assert.deepEqual(s.sumarMinutosRoma({ d: 28, h: '01:55' }, 10), { d: 28, h: '03:05' });   // 10 min reales
  assert.deepEqual(s.sumarMinutosRoma({ d: 27, h: '23:55' }, 70), { d: 28, h: '01:05' });
  assert.deepEqual(s.sumarMinutosRoma({ d: 28, h: '00:30' }, 120), { d: 28, h: '03:30' });  // 02:30 no existe: 2 h reales
  assert.deepEqual(s.sumarMinutosRoma({ d: 29, h: '10:00' }, 30), { d: 29, h: '10:30' });
  const oct = { inicio: '2027-10-29', fin: '2027-10-31', ciudad_dia: { 29: 'A', 30: 'A', 31: 'A' } };
  assert.equal(conf(oct), true);
  assert.equal(s.horaRoma(new Date('2027-10-30T23:59:00Z')), '01:59');
  assert.equal(s.horaRoma(new Date('2027-10-31T00:30:00Z')), '02:30');   // todavía verano
  assert.equal(s.horaRoma(new Date('2027-10-31T00:59:59Z')), '02:59');
  assert.equal(s.horaRoma(new Date('2027-10-31T01:00:00Z')), '02:00');   // se repite la hora
  assert.equal(s.horaRoma(new Date('2027-10-31T01:30:00Z')), '02:30');
  assert.equal(s.horaRoma(new Date('2027-10-31T02:00:00Z')), '03:00');
  assert.equal(s.diaDelViaje(new Date('2027-10-31T22:59:00Z')), 31); assert.equal(s.diaDelViaje(new Date('2027-10-31T23:00:00Z')), null); // 00:00 del 1-nov
  assert.deepEqual(s.sumarMinutosRoma({ d: 31, h: '01:55' }, 10), { d: 31, h: '02:05' });
  assert.deepEqual(s.sumarMinutosRoma({ d: 31, h: '02:30' }, 60), { d: 31, h: '02:30' });   // la primera 02:30 (verano) + 1 h real = la segunda
  assert.deepEqual(s.sumarMinutosRoma({ d: 31, h: '02:30' }, 120), { d: 31, h: '03:30' });
  assert.equal(s.sumarMinutosRoma({ d: 31, h: '23:50' }, 20), null); // 1-nov: fuera del viaje
  assert.equal(conf(CFG), true);
});

prueba('día del viaje por hora de Roma', () => {
  assert.equal(conf(CFG), true);
  assert.equal(s.diaDelViaje(roma('2029-09-02T23:30:00+02:00')), null);
  assert.equal(s.diaDelViaje(roma('2029-09-02T22:30:00Z')), 3);          // 00:30 en Roma ya es 3
  assert.equal(s.diaDelViaje(roma('2029-09-18T21:00:00+02:00')), 18);
  assert.equal(s.diaDelViaje(roma('2029-09-19T08:00:00+02:00')), null);
  assert.equal(s.diaDelViaje(roma('2026-12-09T12:00:00Z')), null);
});

prueba('ciudad por GPS', () => {
  assert.equal(s.ciudadPorGPS({ lat: 41.8902, lng: 12.4922 }), 'Roma');      // Coliseo
  assert.equal(s.ciudadPorGPS({ lat: 40.7484, lng: 14.4848 }), 'Pompeya');   // ruinas, no Nápoles
  assert.equal(s.ciudadPorGPS({ lat: 40.8518, lng: 14.2681 }), 'Nápoles');
  assert.equal(s.ciudadPorGPS({ lat: 43.4677, lng: 11.0432 }), 'San Gimignano');
  assert.equal(s.ciudadPorGPS({ lat: 45.4343, lng: 12.3388 }), 'Venecia');
  assert.equal(s.ciudadPorGPS({ lat: 44.49, lng: 11.34 }), null);            // Bolonia: fuera del viaje
  assert.equal(s.ciudadPorGPS(null), null);
  assert.equal(s.ciudadPorGPS({ lat: NaN, lng: 1 }), null);
});

const POMPEYA = { lat: 40.7484, lng: 14.4848 };
prueba('ciudad actual: GPS solo con ubicación prendida, hora válida y reciente', () => {
  const ahora = roma('2029-09-07T12:00:00+02:00'); // día 7: Nápoles por fecha
  const ok = { ...POMPEYA, t: '2029-09-07T09:55:00Z' };
  const r = s.ciudadActual({ ubicacion: true, pos: ok, ahora });
  assert.equal(r.ciudad, 'Pompeya'); assert.equal(r.fuente, 'gps'); assert.deepEqual(r.pos, ok);
  const porFecha = x => { const c = s.ciudadActual({ ubicacion: true, pos: x, ahora }); assert.equal(c.ciudad, 'Nápoles'); assert.equal(c.fuente, 'fecha'); assert.equal(c.pos, null); };
  assert.equal(s.ciudadActual({ ubicacion: false, pos: ok, ahora }).fuente, 'fecha');
  porFecha({ ...POMPEYA, t: '2029-09-07T08:00:00Z' });   // vieja
  porFecha({ ...POMPEYA });                              // sin hora (M9)
  porFecha({ ...POMPEYA, t: '2029-09-07T12:00:00Z' });   // futura (M9)
  porFecha({ ...POMPEYA, t: 'no es fecha' });
  porFecha({ lat: '40.7', lng: '14.4', t: '2029-09-07T09:59:00Z' }); // coordenadas en texto
  porFecha({ lat: 44.49, lng: 11.34, t: '2029-09-07T09:59:00Z' });   // fuera de las ciudades
  // Fuera del viaje el GPS no inventa viaje (M9)
  assert.equal(s.ciudadActual({ ubicacion: true, pos: { ...POMPEYA, t: '2026-12-09T11:59:00Z' }, ahora: roma('2026-12-09T12:00:00Z') }), null);
});

prueba('Benvenuti una vez por ciudad', () => {
  let v = [];
  assert.equal(s.tocaBenvenuti('Roma', v), true);
  v = s.marcarVista('Roma', v);
  assert.equal(s.tocaBenvenuti('Roma', v), false);
  assert.equal(s.marcarVista('Roma', v), v);
  assert.equal(s.tocaBenvenuti('Nápoles', v), true);
  assert.equal(s.tocaBenvenuti(null, v), false);
});

prueba('hotel de la noche', () => {
  const H = [{ nombre: 'A', desde: 3, hasta: 7 }, { nombre: 'B', desde: 7, hasta: 10 }];
  assert.equal(s.hotelDeLaNoche(H, 6).nombre, 'A');
  assert.equal(s.hotelDeLaNoche(H, 7).nombre, 'B');
  assert.equal(s.hotelDeLaNoche(H, 10), null);
  assert.equal(s.hotelDeLaNoche(H, null), null);
});

prueba('estado ahora: tramos [apertura, cierre), medianoche y sin hora (M10)', () => {
  const bar = { horario: { lun: [['20:00', '02:00']], mar: [['12:00', '15:00'], ['19:00', '23:00']] } };
  // 3 de septiembre de 2029 es lunes, 4 martes
  assert.equal(s.estadoAhora(bar, 4, '01:00'), 'abierto');        // arrastre del lunes
  assert.equal(s.estadoAhora(bar, 4, '02:00'), 'cerrado_ahora');  // hora exacta de cierre: cerrado
  assert.equal(s.estadoAhora(bar, 4, '15:00'), 'cerrado_ahora');
  assert.equal(s.estadoAhora(bar, 4, '16:30'), 'cerrado_ahora');  // pausa entre servicios: no «cerrado hoy»
  assert.equal(s.estadoAhora(bar, 4, '12:00'), 'abierto');
  assert.equal(s.estadoAhora(bar, 3, '23:30'), 'abierto');
  assert.equal(s.estadoAhora(bar, 4, null), null);                // sin hora no se afirma «ahora»
  assert.equal(s.estadoAhora(bar, 4, '25:99'), null);
  assert.equal(s.estadoAhora(bar, 5, '12:00'), null);             // miércoles sin dato
  assert.equal(s.estadoAhora({ horario: { mie: [] } }, 5, '12:00'), 'cerrado_hoy');
  assert.equal(s.estadoAhora({ cierra: 'Mondays' }, 3, '12:00'), 'cerrado_hoy');
  assert.equal(s.estadoAhora({ dias_cerrado: ['lunes'] }, 3, null), 'cerrado_hoy');
  assert.equal(s.estadoAhora({}, 3, '12:00'), null);
  assert.equal(s.estadoAhora({ horario: bar.horario }, null, '12:00'), null);
  // Codex: el tramo del lunes 20:00–02:00 no se pierde si falta la entrada del martes
  const soloLun = { horario: { lun: [['20:00', '02:00']] } };
  assert.equal(s.estadoAhora(soloLun, 4, '01:00'), 'abierto'); assert.equal(s.estadoAhora(soloLun, 4, '02:00'), null); assert.equal(s.estadoAhora(soloLun, 4, null), null);
  assert.equal(s.estadoAhora(bar, 4, '24:30'), null);
});

prueba('recos: abiertas, sin dato, cerradas ahora, cerradas hoy; luego cercanía', () => {
  const R = [
    { id: 'lejos', ciudad: 'Roma', lat: 41.95, lng: 12.5 },
    { id: 'cerca', ciudad: 'Roma', lat: 41.891, lng: 12.493 },
    { id: 'cerradoLunes', ciudad: 'Roma', lat: 41.8903, lng: 12.4923, cierra: 'Mondays' },
    { id: 'conHorario', ciudad: 'Roma', lat: 41.96, lng: 12.5, horario: { lun: [['09:00', '19:00']] } },
    { id: 'sinCoords', ciudad: 'Roma', lat: 41.9 },
    { id: 'otra', ciudad: 'Venecia', lat: 45.43, lng: 12.33 },
  ];
  const AH = roma('2029-09-03T10:05:00+02:00'), pos = { lat: 41.8902, lng: 12.4922, t: '2029-09-03T10:00:00+02:00' }, K = { ubicacion: true, ahora: AH };
  const o = s.ordenarRecos(R, { ciudad: 'Roma', pos, d: 3, h: '10:00', ...K });
  assert.deepEqual(o.map(x => x.r.id), ['conHorario', 'cerca', 'lejos', 'sinCoords', 'cerradoLunes']);
  assert.equal(o.find(x => x.r.id === 'sinCoords').m, null);     // sin longitud: sin distancia, sin NaN (M9)
  assert.ok(o[1].m < o[2].m);
  const tarde = s.ordenarRecos(R, { ciudad: 'Roma', pos, d: 3, h: '22:00', ...K });
  assert.deepEqual(tarde.slice(-2).map(x => x.r.id), ['conHorario', 'cerradoLunes']);
  assert.equal(tarde.at(-2).estado, 'cerrado_ahora');
  // Codex: sin consentimiento, sin hora, vieja o futura NO se calcula distancia en ordenarRecos
  for (const [etq, p, o2] of [['sin consentimiento', pos, { ubicacion: false, ahora: AH }], ['sin hora', { lat: pos.lat, lng: pos.lng }, K], ['vieja', { ...pos, t: '2029-09-03T08:00:00+02:00' }, K], ['futura', { ...pos, t: '2029-09-03T12:00:00+02:00' }, K], ['fecha ajena', pos, { ubicacion: true, ahora: roma('2029-09-06T10:05:00+02:00') }]]) {
    const x = s.ordenarRecos(R, { ciudad: 'Roma', pos: p, d: 3, h: '10:00', ...o2 }); assert.ok(x.every(y => y.m === null), etq);
  }
  assert.ok(s.ordenarRecos(R, { ciudad: 'Roma', pos, d: 3, h: '10:00' }).every(y => y.m === null), 'sin ubicacion/ahora: sin distancia');
  const sinPos = s.ordenarRecos(R, { ciudad: 'Roma', d: 4 });
  assert.deepEqual(sinPos.map(x => x.r.id), ['lejos', 'cerca', 'cerradoLunes', 'conHorario', 'sinCoords']);
  assert.ok(sinPos.every(x => x.m === null));
});

prueba('recos reales: alguna con cierre sale cerrada algún día del viaje', () => {
  const conCierre = RECOS.filter(x => (x.dias_cerrado || []).length || x.cierra);
  assert.ok(conCierre.length > 0, 'los datos ya no traen ninguna reco con día de cierre: revisar la prueba');
  for (const r of conCierre) assert.ok(s.diasDelViaje().some(d => s.estadoAhora(r, d, null) === 'cerrado_hoy'), `${r.id} nunca sale cerrado`);
});

prueba('tarjeta Benvenuti con datos reales; transporte solo de la propia ciudad (M11)', () => {
  const pos = { lat: 41.8902, lng: 12.4922, t: '2029-09-04T10:55:00+02:00' };
  const b = s.benvenuti('Roma', { d: 4, hoteles: [{ nombre: 'H', desde: 3, hasta: 7 }], transporte: TRANSP, clima: { tipo: 'sol', t: 23, real: false }, recos: RECOS, pos, h: '11:00', ubicacion: true, ahora: roma('2029-09-04T11:00:00+02:00') });
  assert.equal(b.acento, '--acento');
  assert.equal(b.hotel.nombre, 'H');
  assert.match(b.moverse.operador, /ATAC/);
  assert.equal(b.cerca.length, 3);
  assert.ok(b.cerca.every(x => x.r.ciudad === 'Roma'));
  for (const c of ['Siena', 'San Gimignano', 'Pompeya']) assert.equal(s.benvenuti(c, { d: 14, transporte: TRANSP, recos: RECOS }).moverse, null, c);
  for (const c of ['Roma', 'Nápoles', 'Florencia', 'Venecia']) assert.ok(s.benvenuti(c, { transporte: TRANSP }).moverse, c);
  assert.equal(s.benvenuti(null), null);
  assert.equal(s.benvenuti('Bolonia'), null);
  for (const c of Object.keys(s.CENTROS)) assert.ok(s.ACENTO[c], c);
});

prueba('HTML de la tarjeta: escapa, valida enlaces y es accesible (A8, B1, B2)', () => {
  setIdioma('es');
  const malo = {
    ciudad: 'Roma', acento: '--acento);background:url(x)', clima: { tipo: 'sol', t: 22, real: true }, dia: null,
    hotel: { nombre: '<img src=x onerror=1>&', lat: '41.9"><script>', lng: 12.5, checkin: '15:00' },
    moverse: { operador: 'ATAC', pago: 'tap', sitio: 'file:///etc/passwd' },
    cerca: [{ r: { nombre: 'A<b>', lat: 41.9, lng: 12.49 }, estado: 'abierto', m: 120 }, { r: { nombre: 'Sin', lat: 41.9 }, estado: null, m: null }],
  };
  const html = benvenutiHTML(malo, 'gps');
  assert.ok(!/<img|<script|A<b>/.test(html), 'etiquetas sin escapar'); assert.match(html, /A&lt;b&gt;/);
  assert.ok(!html.includes('file:'), 'esquema no https en Boletos');
  assert.ok(!html.includes('url(x)'), 'acento fuera de la paleta');
  assert.match(html, /--bv:var\(--acento\)/);
  assert.ok(!/role="dialog"/.test(html));
  assert.match(html, /<section class="benvenuti"[^>]*aria-labelledby="bv-roma"/);
  assert.match(html, /<h2 id="bv-roma">/);
  assert.equal((html.match(/href=/g) || []).length, 1);             // solo A<b> tiene coordenadas válidas
  assert.match(html, /travelmode=walking/);
  assert.match(html, /abierto ahora/);
  assert.ok(!/undefined|NaN|\[object/.test(html));
  assert.equal(webSegura('javascript:alert(1)'), null);
  assert.equal(webSegura('http://x.it'), null);
  assert.equal(webSegura('https://www.atac.roma.it/x'), 'https://www.atac.roma.it/x');
  assert.equal(irA(91, 0), null);
  const real = s.benvenuti('Florencia', { d: 11, transporte: TRANSP, recos: RECOS, clima: { tipo: 'lluvia', t: 21, real: true } });
  const h2 = benvenutiHTML(real, 'fecha');
  assert.match(h2, /Benvenuti a Florencia/);
  assert.match(h2, /Según la fecha del itinerario/);
  assert.ok(!/undefined|NaN|\[object/.test(h2));
  assert.equal(benvenutiHTML(null), '');
});

console.log(`ok ${n} pruebas`);
