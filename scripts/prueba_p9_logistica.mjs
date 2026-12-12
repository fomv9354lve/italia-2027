// R9 · l_logistica: traslados (C07.1, S04.2, T14), requisito frente a registro (Q10, C07.2, S04.6, T10), día de cambio (S04.3),
// repetidos y traslado insuficiente (S04.1, T23), margen (S04.4, T24), sugerencias (S04.5), llegada al aeropuerto (P01.1).
// Correr: node scripts/prueba_p9_logistica.mjs
import assert from 'node:assert';
import { revisar, coberturaViaje, cadenaCambio, configurarFechas, NOMBRES, setIdioma, NO_REQUIERE_BOLETO } from '../web/reglas.js';
import { contextoDesdePlan, evaluar } from '../web/motor/margen.js';
import { elegirAncla } from '../web/recos.js';
import { veredicto } from '../web/margen_ui.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('es');
const hoy = new Date('2032-04-01T12:00:00Z');
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = d <= 6 ? 'Roma' : d <= 9 ? 'Nápoles' : d <= 13 ? 'Florencia' : d <= 15 ? 'Siena' : 'Venecia';
const base = { lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], ciudades };
const rev = (e, r) => revisar({ ...base, ...e }, hoy).filter(h => !r || h.regla === r);
let n = 0; const t = (nombre, f) => { f(); n++; console.log('  ok ' + nombre); };

t('T14/C07.1 fecha límite de compra posterior al día del traslado: aviso con la fecha, en español', () => {
  const h = rev({ traslados: [{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', boleto: null, compra_antes: '2032-06-30' }] }, 'traslado_limite_invalido');
  assert.equal(h.length, 1); assert.match(h[0].txt, /30 de junio/); assert.match(h[0].txt, /posterior al traslado/);
});
t('T14 una fecha límite anterior al traslado no avisa; con boleto o «no requiere» tampoco', () => {
  assert.equal(rev({ traslados: [{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', compra_antes: '2032-03-01' }] }, 'traslado_limite_invalido').length, 0);
  assert.equal(rev({ traslados: [{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', boleto: 'X1', compra_antes: '2032-06-30' }] }, 'traslado_limite_invalido').length, 0);
  assert.equal(rev({ traslados: [{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', boleto: NO_REQUIERE_BOLETO, compra_antes: '2032-06-30' }] }, 'traslado_limite_invalido').length, 0);
});
t('T14/S04.2 tren nocturno (sale 23:10, llega 06:20): ocupa hasta la medianoche, choca con lo de las 23:30 y no con lo del día siguiente', () => {
  const noct = { id: 'tn', d: 7, de: 'Roma', a: 'Nápoles', sale: '23:10', llega: '06:20', boleto: 'X' };
  const c = rev({ traslados: [noct], plan: [{ id: 'p', d: 7, h: '23:30', quien: 'ambos', txt: 'Última copa', dur_min: 30 }] }, 'choque_horario');
  assert.equal(c.length, 1);
  assert.equal(rev({ traslados: [noct], plan: [{ id: 'p', d: 8, h: '09:00', quien: 'ambos', txt: 'Museo', dur_min: 60 }] }, 'choque_horario').length, 0);
});
t('Q10/T14 requisito frente a registro: sin traslado, sin boleto, con boleto, no requiere; cancelar reactiva', () => {
  const est = trs => coberturaViaje({ ciudades, traslados: trs }).tramos.find(x => x.d === 7).estado;
  assert.equal(est([]), 'sin_traslado');
  assert.equal(est([{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles' }]), 'sin_boleto');
  assert.equal(est([{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', boleto: 'ABC' }]), 'con_boleto');
  assert.equal(est([{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', boleto: NO_REQUIERE_BOLETO }]), 'no_requiere');
  assert.equal(est([{ id: 'a', d: 7, de: 'Roma', a: 'Nápoles', boleto: 'ABC', borrado: '2032-04-01' }]), 'sin_traslado');
});
t('S04.6 una excursión (otro día, misma base) no cubre ni crea un requisito: los 4 tramos siguen siendo los del itinerario', () => {
  const c = coberturaViaje({ ciudades, traslados: [{ id: 'x', d: 8, de: 'Nápoles', a: 'Pompeya', boleto: NO_REQUIERE_BOLETO }] });
  assert.equal(c.tramosTotal, 4); assert.equal(c.tramos.filter(x => x.estado === 'sin_traslado').length, 4);
});

t('S04.1/T23 posible repetido: mismo lugar, 09:30 y 10:00, sin duración ni coordenadas', () => {
  const plan = [{ id: 'm1', d: 8, h: '09:30', quien: 'ambos', txt: 'Museo Archeologico Nazionale (MANN)' }, { id: 'm2', d: 8, h: '10:00', quien: 'ambos', txt: 'Museo Archeologico Nazionale' }];
  const h = rev({ plan }, 'mismo_lugar'); assert.equal(h.length, 1); assert.match(h[0].txt, /Posible repetido/); assert.match(h[0].txt, /decides/);
  assert.equal(rev({ plan }, 'choque_horario').length, 0);
});
t('S04.1 no es repetido: horas lejanas, personas distintas o nombres distintos', () => {
  const m = (id, h, q, txt) => ({ id, d: 8, h, quien: q, txt });
  assert.equal(rev({ plan: [m('a', '09:30', 'ambos', 'Museo Archeologico Nazionale'), m('b', '14:00', 'ambos', 'Museo Archeologico Nazionale')] }, 'mismo_lugar').length, 0);
  assert.equal(rev({ plan: [m('a', '09:30', 'osv', 'Museo Archeologico Nazionale'), m('b', '10:00', 'lau', 'Museo Archeologico Nazionale')] }, 'mismo_lugar').length, 0);
  assert.equal(rev({ plan: [m('a', '09:30', 'ambos', 'Museo Archeologico Nazionale'), m('b', '10:00', 'ambos', 'Cena en Trastevere')] }, 'mismo_lugar').length, 0);
});
t('T23 dos cenas individuales de personas distintas a la misma hora no chocan', () => {
  const plan = [{ id: 's1', d: 4, h: '20:00', quien: 'osv', txt: 'Cena de Teo (sola)', dur_min: 90 }, { id: 's2', d: 4, h: '20:30', quien: 'lau', txt: 'Cena de Mia (sola)', dur_min: 90 }];
  assert.equal(rev({ plan }).filter(h => ['choque_horario', 'mismo_lugar', 'traslado_corto'].includes(h.regla)).length, 0);
});
t('S04.1 traslado insuficiente: 10 min entre dos citas a unos 2 km, etiquetado como estimación', () => {
  const plan = [{ id: 'a', d: 4, h: '10:00', quien: 'ambos', txt: 'Coliseo', dur_min: 60, lat: 41.8902, lng: 12.4922 }, { id: 'b', d: 4, h: '11:10', quien: 'ambos', txt: 'Galleria Borghese', dur_min: 60, lat: 41.9142, lng: 12.4921 }];
  const h = rev({ plan }, 'traslado_corto'); assert.equal(h.length, 1); assert.match(h[0].txt, /estimación en línea recta/); assert.match(h[0].txt, /10 min|hay 10 min/);
});
t('S04.1 traslado insuficiente: con tiempo de ruta del estado se dice «ruta»; sin coordenadas no se inventa nada', () => {
  const plan = [{ id: 'a', d: 4, h: '10:00', quien: 'ambos', txt: 'A', dur_min: 60, lat: 41.8902, lng: 12.4922 }, { id: 'b', d: 4, h: '11:10', quien: 'ambos', txt: 'B', dur_min: 60, lat: 41.9142, lng: 12.4921 }];
  const h = rev({ plan, tiempoEntre: () => ({ min: 40, fuente: 'ruta' }) }, 'traslado_corto'); assert.equal(h.length, 1); assert.match(h[0].txt, /40 min \(ruta\)/);
  assert.equal(rev({ plan: plan.map(p => ({ ...p, lat: undefined, lng: undefined })) }, 'traslado_corto').length, 0);
  assert.equal(rev({ plan: [plan[0], { ...plan[1], h: '11:50' }] }, 'traslado_corto').length, 0);
});

const dia = (extra = {}) => ({ d: 7, ciudades, hoteles: [{ id: 'h1', ciudad: 'Roma', desde: 3, hasta: 7, checkout: '11:00', nombre: 'Hotel Roma' }, { id: 'h2', ciudad: 'Nápoles', desde: 7, hasta: 10, checkin: '15:00', nombre: 'Hotel Napoli' }],
  traslados: [{ id: 't', d: 7, de: 'Roma', a: 'Nápoles', sale: '10:00', llega: '11:10', estacion_sale: 'Termini', estacion_llega: 'Napoli Centrale' }], plan: [{ id: 'p', d: 7, h: '16:00', quien: 'ambos', txt: 'Museo' }], ...extra });
t('S04.3 cadena completa en orden y con margen no comprobado, sin problemas', () => {
  const c = cadenaCambio(dia());
  assert.deepEqual(c.eslabones.map(e => e.k), ['salida_hotel', 'traslado', 'llegada', 'entrada_hotel', 'primera_actividad']);
  assert.equal(c.problemas.length, 0); assert.equal(c.libre.min, 230); assert.equal(c.margen.estado, 'no_comprobado');
});
t('S04.3 el traslado llega después de la primera actividad: no cabe', () => {
  const c = cadenaCambio(dia({ plan: [{ id: 'p', d: 7, h: '10:30', quien: 'ambos', txt: 'Museo' }], traslados: [{ id: 't', d: 7, de: 'Roma', a: 'Nápoles', sale: '09:00', llega: '11:10' }] }));
  assert.equal(c.problemas[0].regla, 'llega_tras_primera');
  assert.equal(rev({ plan: [{ id: 'p', d: 7, h: '10:30', quien: 'ambos', txt: 'Museo' }], traslados: [{ id: 't', d: 7, de: 'Roma', a: 'Nápoles', sale: '09:00', llega: '11:10' }] }, 'cambio_no_cabe').length, 1);
});
t('S04.3 actividad antes de la hora de entrada: maletas', () => {
  const c = cadenaCambio(dia({ plan: [{ id: 'p', d: 7, h: '12:30', quien: 'ambos', txt: 'Museo' }] }));
  assert.equal(c.problemas[0].regla, 'actividad_antes_entrada'); assert.equal(c.libre, undefined);
});
t('S04.3 sin hotel ni horas: cada eslabón sin dato queda no conocido, sin inventar nada', () => {
  const c = cadenaCambio({ d: 7, ciudades });
  assert.ok(c.eslabones.every(e => e.conocido === false)); assert.equal(c.problemas.length, 0); assert.equal(c.libre, undefined); assert.equal(c.margen, undefined);
  assert.equal(cadenaCambio({ d: 8, ciudades }), null);
});

const plan4 = [{ id: 'a', d: 5, h: '10:00', quien: 'osv', txt: 'Paseo de Teo', dur_min: 60, lat: 41.9, lng: 12.5 }, { id: 'r', d: 5, h: '12:00', quien: 'osv', txt: 'Comida reservada', reservado: true, dur_min: 60, lat: 41.9, lng: 12.5 }, { id: 'j', d: 5, h: '16:00', quien: 'ambos', txt: 'Encuentro en la plaza', lat: 41.9, lng: 12.5 }];
const ctxM = (plan, extra = {}) => contextoDesdePlan({ p: plan[0], plan, yo: 'osv', otro: 'lau', coords: p => p.lat ? [p.lat, p.lng] : null, traslado: () => ({ min: 10, fuente: 'estimado' }), ciudad: 'Roma', nombre: x => NOMBRES[x], ...extra });
t('S04.4 el ancla sigue siendo el encuentro de los dos, y avisa del compromiso propio que cae antes', () => {
  const c = ctxM(plan4); assert.equal(c.encuentro.id, 'j'); assert.ok(c.advertencias.some(a => a.codigo === 'compromiso_propio_antes' && /Comida reservada \(12:00\)/.test(a.textos[0])));
});
t('S04.4/T24 sin encuentro posterior: la causa se dice (solo un compromiso propio; ninguno; sin hora)', () => {
  const sin = ctxM(plan4.slice(0, 2)); assert.equal(sin.causa.codigo, 'solo_propio'); assert.equal(sin.causa.h, '12:00');
  const v = veredicto(evaluar(sin, {}), sin, {}); assert.equal(v.est, 'sin_ancla'); assert.match(v.lineas[0].texto, /Comida reservada.*12:00.*solo tuyo/);
  const nada = ctxM(plan4.slice(0, 1)); assert.equal(nada.causa.codigo, 'sin_encuentro');
  assert.match(veredicto(evaluar(nada, {}), nada, {}).lineas[0].texto, /sin choques registrados: después de esto no hay un encuentro con Mia ni una reserva tuya hoy\. Impacto de traslado desconocido/i); // v51 (N2): antes «no hay nada después que dependa de esto»
  const sh = ctxM([{ ...plan4[0], h: null }, plan4[2]]); assert.equal(sh.causa.codigo, 'sin_hora'); assert.equal(sh.encuentro, null);
});
t('S04.4 un traslado propio con hora también cuenta como compromiso siguiente', () => {
  const c = ctxM(plan4.slice(0, 1), { traslados: [{ id: 'tt', d: 5, de: 'Roma', a: 'Nápoles', sale: '13:00', quien: 'ambos' }] });
  assert.equal(c.causa.codigo, 'solo_propio'); assert.match(c.causa.nombre, /Roma → Nápoles/);
});
t('T24 sin ruta y sin coordenadas: no hay hora inventada (el motor sigue indeterminado)', () => {
  const sin = ctxM([plan4[0], { ...plan4[2], lat: undefined, lng: undefined }]); const r = evaluar(sin, { osv: 10 });
  assert.equal(r.resultado, 'indeterminado');
});

t('S04.5 el ancla de las sugerencias: de día manda sobre el bar de las 22:30; con hora de referencia, lo más cercano en el tiempo', () => {
  const pts = [{ nombre: 'Panteón', lat: 41.8986, lng: 12.4769, h: '15:00' }, { nombre: 'Drink Kong', lat: 41.8955, lng: 12.4724, h: '22:30' }];
  assert.equal(elegirAncla(41.8955, 12.4724, pts, null).nombre, 'Panteón');
  assert.equal(elegirAncla(41.8955, 12.4724, pts, null, '22:30').nombre, 'Drink Kong');
  assert.equal(elegirAncla(41.8955, 12.4724, pts, null, '14:00').nombre, 'Panteón');
  assert.equal(elegirAncla(41.8955, 12.4724, [pts[1]], null).nombre, 'Drink Kong');
  assert.equal(elegirAncla(41.8955, 12.4724, [], { nombre: 'Hotel', lat: 41.9, lng: 12.5 }).tipo, 'hospedaje');
});

const f03 = [{ id: 'fco', d: 3, h: '10:20', quien: 'lau', txt: 'Mia aterriza en Fiumicino (FCO)', dur_min: 0 }, { id: 'enc', d: 3, h: '11:00', quien: 'ambos', txt: 'Encuentro con Mia en Termini', dur_min: 30 }];
t('P01.1 aterriza 10:20, encuentro 11:00: quedan 40 min, y si no hay punto en el mapa lo dice', () => {
  const h = rev({ plan: f03 }, 'colchon_vuelo'); assert.equal(h.length, 1); assert.match(h[0].txt, /quedan solo 40 minutos/); assert.match(h[0].txt, /Falta el punto del encuentro en el mapa/);
  const con = rev({ plan: [f03[0], { ...f03[1], lat: 41.9, lng: 12.5 }] }, 'colchon_vuelo'); assert.equal(con.length, 1); assert.doesNotMatch(con[0].txt, /Falta el punto/);
});
t('P01.1 el primer encuentro no depende de la marca «los dos»; los siguientes aterrizajes sí', () => {
  const solo = [f03[0], { ...f03[1], quien: 'lau' }];
  assert.equal(rev({ plan: solo }, 'colchon_vuelo').length, 1);
  const segundo = [{ id: 'v1', d: 3, h: '08:00', quien: 'lau', txt: 'Mia aterriza en Fiumicino (FCO)', dur_min: 0 }, { id: 'v2', d: 3, h: '14:00', quien: 'lau', txt: 'Mia aterriza en Ciampino', dur_min: 0 }, { id: 'x', d: 3, h: '14:30', quien: 'lau', txt: 'Café de Mia' }];
  assert.equal(rev({ plan: segundo }, 'colchon_vuelo').length, 0);
});
console.log(`ok ${n} pruebas de p9 logística`);
