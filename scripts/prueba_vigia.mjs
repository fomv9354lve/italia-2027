// Pruebas del vigía de entorno, SIN red: solo las funciones puras de supabase/functions/vigia/logica.js.
// Usa muestras reales de contenido público bajadas el 9-dic-2026 en scripts/fixtures/.
// Correr: node scripts/prueba_vigia.mjs   →   termina en «ok N pruebas»
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as LR from '../supabase/functions/vigia/logica.js';
import { VIAJE, CAL } from './fixtures/viaje_sintetico.mjs'; // viaje sintético: en producción lo lee vigia de public.viaje

// Las funciones de la lógica reciben el calendario (`cal`, de calendarioDe(fila de viaje)) como parámetro: aquí se fija el del viaje sintético.
const L = { ...LR,
  armarFila: f => LR.armarFila(f, CAL), filasMeteoalarm: (e, r, fuente) => LR.filasMeteoalarm(e, r, CAL, fuente),
  filasRoma: (feed, plan, r, fuente, paradas) => LR.filasRoma(feed, plan, r, CAL, fuente, paradas),
  filaDeExtraccion: (ext, u, id, r, lector = 'noticias', feed = null) => LR.filaDeExtraccion(ext, u, id, r, lector, feed, CAL),
  filaTren: (t, e, r, u) => LR.filaTren(t, e, r, u, CAL) };
const FX = fileURLToPath(new URL('./fixtures/', import.meta.url));
const lee = n => fs.readFileSync(FX + n);
let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLÓ:', nombre, '\n ', e.message); process.exit(1); } };
const REV = '2026-12-09T12:00:00.000Z';
const bi = (es, en = es) => ({ es, en });

// ── Fixtures reales ──
const atom = L.leerAtom(lee('meteoalarm_italy.atom').toString('utf8'));
const feedRoma = JSON.parse(lee('roma_service_alerts.json')); // el .pb ya decodificado (ver abajo la prueba que lo decodifica de verdad)
const rss = L.leerRss(lee('romatoday.rss').toString('utf8'));

// ── Fechas, regiones y ciudad ──
prueba('el día 3 del viaje sintético en Roma empieza a las 22:00 UTC del 2 (hora de verano)', () => assert.equal(new Date(CAL.inicioDia(3)).toISOString(), '2029-09-02T22:00:00.000Z'));
prueba('calendarioDe: sin fila o con fila inválida no hay calendario (nada inventado)', () => { assert.equal(L.calendarioDe(null), null); assert.equal(L.calendarioDe({ ...VIAJE, fin: '2029-10-02' }), null); assert.equal(L.calendarioDe({ ...VIAJE, ciudad_dia: {} }), null); });
prueba('calendarioDe: el horario de invierno usa +01:00 (otro mes, mismo código)', () => { const c = L.calendarioDe({ inicio: '2029-12-03', fin: '2029-12-04', ciudad_dia: { 3: 'Roma', 4: 'Roma' } }); assert.equal(new Date(c.inicioDia(3)).toISOString(), '2029-12-02T23:00:00.000Z'); });
prueba('sin calendario (sin fila de viaje) ninguna función arma avisos', () => {
  assert.equal(LR.armarFila({ id: 'x:1', tipo: 'huelga', ciudad: 'Roma', d: 4, titulo: bi('H'), accion: bi('C'), fuente: 'https://romamobilita.it', revisado: REV }, null), null); assert.deepEqual(LR.filasMeteoalarm(atom, REV, null), []); assert.deepEqual(LR.filasRoma(feedRoma, [], REV, null), []);
  assert.equal(LR.filaDeExtraccion({ relevante: true, d: 8, ciudad: 'Nápoles', tipo: 'huelga', titulo: bi('x'), accion: bi('y') }, 'https://a.it/x', 'g', REV, 'noticias', null, null), null);
  assert.equal(LR.filaTren({ traslado_id: 't', d: 7, de: 'A', a: 'B', operador: 'Trenitalia' }, null, REV, 'http://x', null), null);
});
prueba('calendarioDe: la ciudad de la noche sale de ciudad_noche y por defecto es la del día', () => { assert.equal(CAL.ciudadNoche[9], 'Nápoles'); assert.equal(CAL.ciudad[9], 'Pompeya'); assert.equal(CAL.ciudadNoche[4], 'Roma'); });
prueba('diaDeViaje ubica un instante dentro del viaje y rechaza fuera', () => { assert.equal(CAL.diaDeViaje(Date.parse('2029-09-10T10:00:00+02:00')), 10); assert.equal(CAL.diaDeViaje(Date.parse('2029-09-19T10:00:00+02:00')), null); });
prueba('diasEnVentana: un aviso del 5 al 8 toca 5 y 6 en Lazio', () => assert.deepEqual(L.diasEnVentana(Date.parse('2029-09-05T08:00:00+02:00'), Date.parse('2029-09-08T08:00:00+02:00'), CAL.regionDias.Lazio, CAL), [5, 6]));
prueba('diasEnVentana: lo que termina antes del viaje no toca ningún día', () => assert.deepEqual(L.diasEnVentana(Date.parse('2026-12-10T18:00:00Z'), Date.parse('2026-12-10T22:59:00Z'), undefined, CAL), []));
prueba('diasEnVentana: sin fin cubre todo desde el inicio', () => assert.deepEqual(L.diasEnVentana(Date.parse('2029-09-17T00:00:00+02:00'), null, undefined, CAL), [17, 18]));
prueba('ciudadCoincide ignora acentos y acepta la ciudad de la noche', () => { assert.ok(L.ciudadCoincide('napoles', 7, CAL)); assert.ok(L.ciudadCoincide('Nápoles', 9, CAL)); assert.ok(!L.ciudadCoincide('Roma', 7, CAL)); });

// ── Huella ──
prueba('huella es estable y distingue fuente e id', () => {
  assert.equal(L.huella('roma', '123#4'), L.huella('roma', '123#4'));
  assert.notEqual(L.huella('roma', '123#4'), L.huella('roma', '123#5'));
  assert.notEqual(L.huella('roma', 'x'), L.huella('tren', 'x'));
  assert.match(L.huella('roma', 'x'), /^roma:[0-9a-f]{16}$/);
});

// ── Armado de la fila ──
const base = { id: 'x:1', tipo: 'huelga', ciudad: 'Roma', d: 4, titulo: bi('Huelga'), accion: bi('Camina'), para: 'ambos', severidad: 'ambar', fuente: 'https://romamobilita.it', revisado: REV };
prueba('armarFila: una fila completa pasa y lleva fuente y hora', () => { const f = L.armarFila(base); assert.equal(f.fuente, 'https://romamobilita.it'); assert.equal(f.revisado, REV); assert.equal(f.borrado, null); });
prueba('armarFila: sin fuente o con fuente que no es URL no hay aviso', () => { assert.equal(L.armarFila({ ...base, fuente: '' }), null); assert.equal(L.armarFila({ ...base, fuente: 'romatoday' }), null); });
prueba('armarFila: sin acción concreta no hay aviso', () => { assert.equal(L.armarFila({ ...base, accion: { en: '', es: '' } }), null); assert.equal(L.armarFila({ ...base, accion: undefined }), null); });
prueba('armarFila: día fuera del viaje o ciudad que no es la de ese día se descartan', () => { assert.equal(L.armarFila({ ...base, d: 20 }), null); assert.equal(L.armarFila({ ...base, d: 8 }), null); });
prueba('armarFila: sin día y sin plan cruzado no cruza nada', () => { assert.equal(L.armarFila({ ...base, d: null }), null); assert.ok(L.armarFila({ ...base, d: null, afecta: ['t1'] })); });
prueba('armarFila: seguridad siempre va a osv, aunque pidan ambos', () => assert.equal(L.armarFila({ ...base, tipo: 'seguridad', para: 'ambos' }).para, 'osv'));
prueba('armarFila: huelga de transporte siempre va a ambos', () => assert.equal(L.armarFila({ ...base, tipo: 'huelga', para: 'osv' }).para, 'ambos'));
prueba('armarFila: severidad desconocida cae en info', () => assert.equal(L.armarFila({ ...base, severidad: 'grave' }).severidad, 'info'));

// ── Meteoalarm (feed real) ──
prueba('Meteoalarm real: se leen las 20 entradas con región, evento y fechas', () => {
  assert.equal(atom.length, 20);
  const laz = atom.find(e => e.area === 'Lazio');
  assert.match(laz.evento, /^Yellow .* Warning$/); assert.ok(Number.isFinite(laz.inicio) && Number.isFinite(laz.fin)); assert.match(laz.enlace, /^https:\/\/meteoalarm\.org/);
});
prueba('Meteoalarm real: hoy (dic-2026) nada cae en los días del viaje', () => assert.equal(L.filasMeteoalarm(atom, REV).length, 0));
prueba('Meteoalarm real: de amarillo para arriba y solo regiones y fechas del viaje', () => {
  // Misma muestra real, con las fechas movidas a mayo de 2027 (Lazio 5-7 mayo, Veneto 20 mayo = fuera del viaje).
  const mover = (e, ini, fin) => ({ ...e, inicio: Date.parse(ini), fin: Date.parse(fin) });
  const laz = atom.find(e => e.area === 'Lazio'), ven = atom.find(e => e.area === 'Veneto'), otra = atom.find(e => e.area === 'Piemonte');
  const filas = L.filasMeteoalarm([mover(laz, '2029-09-05T08:00:00+02:00', '2029-09-07T08:00:00+02:00'), mover(ven, '2029-09-20T08:00:00+02:00', '2029-09-21T08:00:00+02:00'), mover(otra, '2029-09-05T08:00:00+02:00', '2029-09-07T08:00:00+02:00')], REV);
  assert.deepEqual(filas.map(f => f.d), [5, 6, 7].filter(d => d <= 6)); // Lazio solo cubre los días 3-6: el 7 ya es Nápoles
  assert.ok(filas.every(f => f.ciudad === 'Roma' && f.tipo === 'clima' && f.para === 'ambos' && f.fuente.startsWith('https://meteoalarm.org') && f.revisado === REV));
  assert.equal(new Set(filas.map(f => f.id)).size, filas.length);
});
prueba('nivelMeteoalarm: amarillo, naranja y rojo; verde no se muestra', () => {
  assert.equal(L.nivelMeteoalarm('Orange Wind Warning', 'Severe'), 'orange'); assert.equal(L.nivelMeteoalarm('Red Flood Warning', ''), 'red');
  assert.equal(L.nivelMeteoalarm('Green', 'Minor'), null); assert.equal(L.nivelMeteoalarm('', 'Moderate'), 'yellow');
});
prueba('Meteoalarm: naranja pasa a severidad ámbar y rojo a rojo; la acción cambia', () => {
  const e = { id: 'z', area: 'Toscana', evento: 'Orange Rain Warning', severidad: 'Severe', inicio: Date.parse('2029-09-11T00:00:00+02:00'), fin: Date.parse('2029-09-11T20:00:00+02:00'), enlace: 'https://meteoalarm.org?geocode=EMMA_ID:IT009' };
  const [f] = L.filasMeteoalarm([e, { ...e, id: 'r', evento: 'Red Rain Warning', severidad: 'Extreme' }], REV);
  assert.equal(f.severidad, 'ambar'); assert.equal(f.d, 11); assert.equal(f.ciudad, 'Florencia'); assert.match(f.titulo.es, /lluvia/);
  assert.equal(L.filasMeteoalarm([{ ...e, id: 'r', evento: 'Red Rain Warning', severidad: 'Extreme' }], REV)[0].severidad, 'rojo');
});

// ── Roma GTFS-RT ──
const plan = [
  { id: 'p1', d: 4, txt: 'Visita al Colosseo', lugar: 'Piazza del Colosseo', lat: 41.8902, lng: 12.4922 },
  { id: 'p2', d: 5, txt: 'Cena en Trastevere', lugar: 'Via della Scala, Trastevere', lat: 41.8898, lng: 12.4690 },
  { id: 'p3', d: 6, txt: 'Bus 64 a San Pietro', lugar: 'Basilica di San Pietro' },
];
const MAY = { start: Date.parse('2029-09-01T00:00:00Z') / 1000, end: Date.parse('2029-09-31T00:00:00Z') / 1000 };
const aviso = (id, rutas, titulo, desc = '', periodo = MAY, stops = []) => ({ id, alert: { activePeriod: [periodo], informedEntity: [...rutas.map(routeId => ({ routeId })), ...stops.map(stopId => ({ stopId }))], effect: 'DETOUR', headerText: { translation: [{ text: titulo, language: 'it' }] }, descriptionText: { translation: [{ text: desc, language: 'it' }] } } });
prueba('Roma real: son 88 avisos, todos con línea y sin coordenadas', () => { assert.equal(feedRoma.entity.length, 88); assert.ok(feedRoma.entity.every(e => e.alert.informedEntity.some(x => x.routeId) && !e.alert.informedEntity.some(x => x.stopId))); });
prueba('Roma real: ningún aviso vigente cubre los días 3-6 de mayo de 2027 → nada se guarda', () => assert.equal(L.filasRoma(feedRoma, plan, REV).length, 0));
prueba('Roma real: con el periodo movido a mayo y sin líneas ni calles del plan, todo queda fuera', () => {
  const movido = { ...feedRoma, entity: feedRoma.entity.map(e => ({ ...e, alert: { ...e.alert, activePeriod: [MAY] } })) };
  const solo = [{ id: 'x', d: 4, txt: 'Paseo', lugar: 'Zona sin nombre' }];
  assert.equal(L.filasRoma(movido, solo, REV).length, 0);
});
prueba('Roma real: con la línea 64 en el plan, entran los avisos de la 64 (sin coordenadas, por lineas_usadas)', () => {
  const movido = { ...feedRoma, entity: feedRoma.entity.map(e => ({ ...e, alert: { ...e.alert, activePeriod: [MAY] } })) };
  const hay = movido.entity.filter(e => e.alert.informedEntity.some(x => x.routeId === '64')).length;
  const filas = L.filasRoma(movido, plan, REV);
  const de64 = filas.filter(f => f.d === 6 && f.bruto.rutas.includes('64')); // el día 6 es el del bus 64
  assert.equal(de64.length, hay); assert.ok(filas.every(f => f.d === 6 || f.bruto.coincidencia !== 'linea' || f.bruto.rutas.every(r => r === '64' || L.lineasUsadas(plan).has(r))));
  assert.ok(filas.every(f => f.ciudad === 'Roma' && f.fuente.endsWith('.pb') && f.revisado === REV && f.tipo === 'transporte'));
});
prueba('Roma: aviso que nombra una calle del plan de ese día entra solo ese día', () => {
  const feed = { entity: [aviso('a1', ['999'], 'Chiusura temporanea', 'Via della Scala chiusa per lavori.')] };
  const f = L.filasRoma(feed, plan, REV);
  assert.equal(f.length, 1); assert.equal(f[0].d, 5); assert.deepEqual(f[0].afecta, ['p2']); assert.equal(f[0].bruto.coincidencia, 'calle');
});
prueba('Roma: aviso de una línea que no usan y sin calles del plan se deja fuera', () => assert.equal(L.filasRoma({ entity: [aviso('a2', ['3'], 'Deviazione', 'Via Appia Nuova')] }, plan, REV).length, 0));
prueba('Roma: aviso fuera de fechas (termina antes de mayo) se deja fuera aunque coincida la calle', () => assert.equal(L.filasRoma({ entity: [aviso('a3', ['64'], 'Bus 64', 'x', { start: 1, end: Date.parse('2029-08-01Z') / 1000 })] }, plan, REV).length, 0));
prueba('Roma: aviso borrado en el feed no cuenta', () => assert.equal(L.filasRoma({ entity: [{ ...aviso('a4', ['64'], 'Bus 64'), isDeleted: true }] }, plan, REV).length, 0));
prueba('cercanía: Colosseo está a ~700 m de Trastevere-Scala y dentro del radio de sí mismo', () => {
  const colosseo = { lat: 41.8902, lng: 12.4922 };
  assert.ok(L.cercaDe({ lat: 41.8905, lng: 12.4925 }, plan)); assert.ok(!L.cercaDe({ lat: 41.9, lng: 12.6 }, plan));
  assert.ok(L.distanciaM(colosseo, { lat: 41.8898, lng: 12.4690 }) > 1500);
});
prueba('Roma: con coordenadas de parada cerca de un lugar del plan, entra por cercanía', () => {
  const feed = { entity: [aviso('a5', [], 'Fermata soppressa', 'Servizio modificato', MAY, ['S1'])] };
  const f = L.filasRoma(feed, plan, REV, undefined, { S1: { lat: 41.8903, lng: 12.4925 } });
  assert.equal(f.length, 1); assert.equal(f[0].d, 4); assert.equal(f[0].bruto.coincidencia, 'cercania');
});
prueba('lineasUsadas: lee «bus 64», «metro B», «tram 8» y lineas_usadas explícitas', () => {
  const s = L.lineasUsadas([{ txt: 'Bus 64 a San Pietro' }, { txt: 'Metro B hasta Colosseo', lineas_usadas: ['H', '40'] }, { nota: 'tram 8 a Trastevere' }]);
  assert.deepEqual([...s].sort(), ['40', '64', '8', 'B', 'H']);
});

// ── Pb real: decodificación con gtfs-realtime-bindings si está instalado (en Deno va con npm:) ──
let bindings = null; try { bindings = (await import('gtfs-realtime-bindings')).default; } catch { /* sin la librería: se omite */ }
if (bindings) prueba('Roma real: el .pb decodifica a los mismos 88 avisos del fixture JSON', () => {
  const m = bindings.transit_realtime.FeedMessage.decode(new Uint8Array(lee('roma_service_alerts.pb')));
  const o = bindings.transit_realtime.FeedMessage.toObject(m, { longs: Number, enums: String, defaults: false });
  assert.equal(o.entity.length, 88); assert.equal(L.textoAviso(o.entity[0].alert.headerText), L.textoAviso(feedRoma.entity[0].alert.headerText));
}); else console.log('(se omite la decodificación del .pb: no está instalado gtfs-realtime-bindings en este entorno)');

// ── Noticias ──
prueba('RSS real: RomaToday se lee en artículos con título, enlace y fecha', () => { assert.ok(rss.length >= 10); assert.ok(rss.every(i => i.titulo && /^https?:\/\//.test(i.enlace) && Number.isFinite(i.fecha))); });
prueba('candidatosNoticias: solo pasan los que traen palabras clave y se descarta lo viejo', () => {
  const ahora = Date.parse('2026-12-09T12:00:00Z');
  const items = [{ titulo: 'Sciopero dei mezzi venerdì', fecha: ahora - 86400e3 }, { titulo: 'Nuovo liceo internazionale', fecha: ahora }, { titulo: 'Chiusura Colosseo', fecha: ahora - 90 * 86400e3 }, { titulo: 'Corteo in centro', descripcion: 'deviazione bus', fecha: ahora }];
  assert.deepEqual(L.candidatosNoticias(items, { ahora }).map(i => i.titulo), ['Sciopero dei mezzi venerdì', 'Corteo in centro']);
  assert.ok(L.candidatosNoticias(rss, { ahora }).length <= 25);
});
prueba('lineasClave: de una página saca solo las líneas con palabras clave', () => assert.deepEqual(L.lineasClave('Orari\nSciopero 8 maggio dalle 9 alle 17\nContatti\nChiusura linea Roma-Napoli'), ['Sciopero 8 maggio dalle 9 alle 17', 'Chiusura linea Roma-Napoli']));
prueba('textoDeHtml: quita etiquetas, scripts y entidades', () => assert.equal(L.textoDeHtml('<div><script>x()</script><p>Sciopero &amp; chiusura</p><p>Fine</p></div>'), 'Sciopero & chiusura\nFine'));
const ext = o => ({ relevante: true, d: 8, ciudad: 'Nápoles', tipo: 'huelga', titulo: bi('Huelga de transporte en Nápoles'), accion: bi('Muévanse a pie'), para: 'osv', ...o });
prueba('filaDeExtraccion: huelga de transporte va a ambos, con la fuente del artículo', () => { const f = L.filaDeExtraccion(ext(), 'https://www.napolitoday.it/a.html', 'g1', REV); assert.equal(f.para, 'ambos'); assert.equal(f.fuente, 'https://www.napolitoday.it/a.html'); assert.equal(f.ciudad, 'Nápoles'); assert.equal(f.d, 8); });
prueba('filaDeExtraccion: seguridad va a osv aunque el agente diga ambos', () => assert.equal(L.filaDeExtraccion(ext({ tipo: 'seguridad', para: 'ambos' }), 'https://www.napolitoday.it/b.html', 'g2', REV).para, 'osv'));
prueba('filaDeExtraccion: lo no relevante, fuera del viaje, de otra ciudad o sin URL se descarta', () => {
  const u = 'https://www.napolitoday.it/c.html';
  assert.equal(L.filaDeExtraccion(ext({ relevante: false }), u, 'g', REV), null); assert.equal(L.filaDeExtraccion(ext({ d: 25 }), u, 'g', REV), null);
  assert.equal(L.filaDeExtraccion(ext({ ciudad: 'Roma' }), u, 'g', REV), null); assert.equal(L.filaDeExtraccion(ext(), '', 'g', REV), null); assert.equal(L.filaDeExtraccion(ext({ d: null }), u, 'g', REV), null);
});

// ── Trenes ──
const trasl = [
  { id: 't1', d: 7, de: 'Roma Termini', a: 'Napoli Centrale', medio: 'Frecciarossa 9612', boleto: 'ABC123' },
  { id: 't2', d: 10, de: 'Napoli', a: 'Firenze SMN', medio: 'Italo', nota: 'Treno 8905', boleto: null },
  { id: 't3', d: 9, de: 'Napoli', a: 'Pompei', medio: 'Circumvesuviana' },
  { id: 't4', d: 5, de: 'Hotel', a: 'Aeropuerto', medio: 'taxi' },
  { id: 't5', d: 14, de: 'Firenze', a: 'Siena', medio: 'tren regional', borrado: '2026-12-01' },
];
prueba('trenesDeTraslados: toma los de tren, saca número y operador, y deja fuera taxi y borrados', () => {
  const t = L.trenesDeTraslados(trasl);
  assert.deepEqual(t.map(x => [x.traslado_id, x.numero, x.operador]), [['t1', '9612', 'Trenitalia'], ['t2', '8905', 'Italo']]);
  assert.ok(!L.esTren('taxi') && L.esTren('Tren regional') && L.esTren('Frecciarossa'));
});
prueba('estadoAndamento: lee retraso y supresión de ViaggiaTreno', () => { assert.deepEqual(L.estadoAndamento({ ritardo: 25, stazioneUltimoRilevamento: 'Roma' }), { ritardo: 25, suprimido: false, ultimo: 'Roma' }); assert.equal(L.estadoAndamento({ ritardo: 0, provvedimento: 1 }).suprimido, true); assert.equal(L.estadoAndamento(null), null); });
const tr = L.trenesDeTraslados(trasl)[0];
prueba('filaTren: si ViaggiaTreno falla la fila dice «revisar en Trenitalia», fuente oficial y marca no oficial', () => {
  const f = L.filaTren(tr, null, REV, 'http://x'); assert.equal(f.fuente, L.PAGINA_TRENITALIA); assert.match(f.accion.es, /Revisar en Trenitalia/); assert.equal(f.bruto.oficial, false); assert.deepEqual(f.afecta, ['t1']); assert.equal(f.d, 7); assert.equal(f.ciudad, 'Nápoles');
});
prueba('filaTren: retraso fuerte avisa con la fuente de ViaggiaTreno marcada como no oficial; puntual no genera aviso', () => {
  const url = 'http://www.viaggiatreno.it/infomobilita/resteasy/viaggiatreno/andamentoTreno/S08409/9612/1';
  const f = L.filaTren(tr, { ritardo: 70, suprimido: false }, REV, url); assert.equal(f.severidad, 'ambar'); assert.equal(f.fuente, url); assert.equal(f.bruto.oficial, false); assert.equal(f.bruto.fuente_no_oficial, 'ViaggiaTreno');
  assert.equal(L.filaTren(tr, { ritardo: 3, suprimido: false }, REV, url), null);
  assert.equal(L.filaTren(tr, { ritardo: 0, suprimido: true }, REV, url).severidad, 'rojo');
});

// ── [ronda 5] Ya no hay «obsoletos»: la ausencia en una lectura no da de baja nada (ver prueba_cierre_codex.mjs, familia Vigía) ──
prueba('sin bajas por ausencia: la lógica ya no exporta idsObsoletos ni conservarNoticias', () => {
  assert.equal(L.idsObsoletos, undefined); assert.equal(L.conservarNoticias, undefined);
});

// ---- Ronda 2 parte A (Codex): M8 ----
prueba('M8: un RSS truncado después del primer elemento NO se acepta como feed de un elemento', () => {
  const xml = lee('romatoday.rss').toString('utf8');
  const corte = xml.slice(0, xml.indexOf('</item>') + 7); // termina tras el primer <item>…</item>, sin </channel></rss>
  assert.throws(() => L.leerRss(corte), /rss_invalido/);
  assert.throws(() => L.leerRss(xml.slice(0, xml.indexOf('</item>') - 40)), /rss_invalido/, 'cortado dentro del elemento');
  assert.ok(L.leerRss(xml).length > 1, 'el completo sigue leyéndose');
});
prueba('M8: una página HTML de mantenimiento no se lee como «cero entradas Atom»; un Atom válido y vacío sí', () => {
  assert.throws(() => L.leerAtom('<!DOCTYPE html><html><body><h1>Maintenance</h1></body></html>'), /atom_invalido/);
  assert.throws(() => L.leerRss('<html><body>503 Service Unavailable</body></html>'), /rss_invalido/);
  const atomTrunco = lee('meteoalarm_italy.atom').toString('utf8'); assert.throws(() => L.leerAtom(atomTrunco.slice(0, atomTrunco.length >> 1)), /atom_invalido/);
  assert.deepEqual(L.leerAtom('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>x</title></feed>'), []);
  assert.deepEqual(L.leerRss('<?xml version="1.0"?><rss version="2.0"><channel><title>x</title></channel></rss>'), []);
});
prueba('M8: la huella de una página se marca como vista DESPUÉS de escribir, no antes', () => {
  const v = fs.readFileSync(new URL('../supabase/functions/vigia/index.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(v, /paginasVistas\.set\(url, sello\);\s*\n\s*\} catch/, 'no se marca dentro del lector');
  assert.match(v, /confirmar/); assert.match(v, /await r\.confirmar\?\.\(\)/);
  assert.ok(v.indexOf('await r.confirmar?.()') > v.indexOf("sb.rpc('vigia_aplicar'"), 'confirmar va después de la RPC que aplica altas y bajas');
});

console.log(`ok ${n} pruebas`);
