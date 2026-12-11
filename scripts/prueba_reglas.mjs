import { revisar, resultado, abre, dow, resumen, configurarFechas, NOMBRES } from '../web/reglas.js';
// Las fechas del viaje ya no viven en web/ (salen de Supabase tras el login): la prueba las fija como lo haría la app.
configurarFechas({ inicio: '2029-09-03', fin: '2029-09-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' });
import assert from 'node:assert';
assert.equal(dow(3), 'lun'); assert.equal(dow(9), 'dom'); assert.equal(dow(17), 'lun');
const L = [{ id: 'arm', nombre: 'Armando', tipo: 'comida', horario: { lun: [['12:30', '15:00'], ['19:00', '23:00']], dom: null }, fuente: 'x', verificado: '2026-12-08' },
           { id: 'tav', nombre: 'Taverna', tipo: 'comida', veredicto: 'TRAMPA' },
           { id: 'uff', nombre: 'Uffizi', tipo: 'actividad', horario: { lun: null } }];
assert.equal(abre(L[0], 3, '20:30'), true); assert.equal(abre(L[0], 3, '17:00'), false); assert.equal(abre(L[0], 9), false); assert.equal(abre(L[2], 10, '09:00'), false);
const S = [{ id: 'd03-cena', d: 3, momento: 'cena', ancla: true, estado: 'abierto' }];
const C = [{ slot_id: 'd03-cena', lugar_id: 'arm' }, { slot_id: 'd03-cena', lugar_id: 'tav' }];
assert.equal(resultado(S[0], C, [], 'lau').tipo, 'sin_votos');
assert.deepEqual(resultado(S[0], C, [{ slot_id: 'd03-cena', lugar_id: 'arm', rol: 'osv', valor: 'si' }], 'lau'), { tipo: 'esperando', falta: 'lau' });
assert.equal(resultado(S[0], C, [{ slot_id: 'd03-cena', lugar_id: 'arm', rol: 'osv', valor: 'si' }, { slot_id: 'd03-cena', lugar_id: 'arm', rol: 'lau', valor: 'si' }], 'lau').lugar_id, 'arm');
assert.equal(resultado(S[0], C, [{ slot_id: 'd03-cena', lugar_id: 'arm', rol: 'osv', valor: 'si' }, { slot_id: 'd03-cena', lugar_id: 'arm', rol: 'lau', valor: 'veto' }, { slot_id: 'd03-cena', lugar_id: 'tav', rol: 'lau', valor: 'si' }], 'lau').tipo, 'esperando'); // A5: el ♥ de osv a arm cae con el veto de lau; solo queda el ♥ de lau a tav, falta osv (antes daba «empate» con una sola opción)
const E = { lugares: L, slots: [{ ...S[0], estado: 'elegido', elegido: 'arm', h: '20:15' }], candidatas: C, votos: [],
  plan: [{ id: 'p1', d: 3, h: '20:30', quien: 'ambos', txt: 'Cena', lugar_id: 'tav' }, { id: 'p2', d: 10, h: '09:00', quien: 'ambos', txt: 'Uffizi', lugar_id: 'uff', boleto_obligatorio: true }],
  hoteles: [], traslados: [], pagos: [{ id: 'g', monto: 20, moneda: 'EUR', fecha: '2026-12-01' }], tareas: [], ciudades: Object.fromEntries([[3, 'Roma'], [7, 'Nápoles'], [6, 'Roma']]) };
const H = revisar(E, new Date('2026-12-08'));
const reglas = new Set(H.map(h => h.regla));
for (const r of ['noche_sin_hotel', 'traslado_falta', 'entrada_sin_reserva', 'ancla_sin_reserva', 'cerrado', 'doble_comida', 'trampa', 'pago_sin_clasificar', 'lau_vacio']) assert.ok(reglas.has(r), 'falta ' + r);
console.log('ok', H.length, 'hallazgos', JSON.stringify(resumen(H)));

// ===== Horarios por persona: choque_horario, llega_tarde, colchon_vuelo (auditorías H-07 y BUG-05) =====
const R = (plan, traslados = [], regla) => revisar({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados, pagos: [], tareas: [], ciudades: {}, plan }, new Date('2026-12-08')).filter(h => !regla || h.regla === regla);
const P = (id, h, quien, txt, extra = {}) => ({ id, d: 4, h, quien, txt, ...extra });
// choque_horario: positivo (misma persona), un solo aviso por par, con las dos actividades y las horas
let c = R([P('a', '10:00', 'osv', 'Museo', { dur_min: 90 }), P('b', '11:00', 'osv', 'Comida', { dur_min: 60 })], [], 'choque_horario');
assert.equal(c.length, 1); assert.equal(c[0].sev, 'ambar'); assert.ok(c[0].txt.includes('Museo') && c[0].txt.includes('Comida') && c[0].txt.includes('10:00') && c[0].txt.includes('11:00'));
assert.ok(c[0].txt.includes('Teo') && !/\bosv\b/.test(c[0].txt));
// compartida contra individual que empieza dentro de ella: choque para esa persona; con duración estimada (60 min)
c = R([P('a', '10:00', 'ambos', 'Paseo', { dur_min: 120 }), P('b', '11:00', 'lau', 'Tienda')], [], 'choque_horario');
assert.equal(c.length, 1); assert.ok(c[0].txt.includes('Mia'));
// dos compartidas encimadas: un solo aviso
assert.equal(R([P('a', '10:00', 'ambos', 'A', { dur_min: 60 }), P('b', '10:30', 'ambos', 'B', { dur_min: 60 })], [], 'choque_horario').length, 1);
// negativo: personas distintas en paralelo; límite: se tocan sin enciman; pasar de medianoche solo cuenta el mismo día
assert.equal(R([P('a', '13:00', 'osv', 'A', { dur_min: 90 }), P('b', '13:00', 'lau', 'B', { dur_min: 90 })], [], 'choque_horario').length, 0);
assert.equal(R([P('a', '10:00', 'osv', 'A', { dur_min: 60 }), P('b', '11:00', 'ambos', 'B', { dur_min: 60 })], [], 'choque_horario').length, 0);
assert.equal(R([P('a', '22:30', 'osv', 'Bar', { dur_min: 120 }), { ...P('b', '00:30', 'osv', 'Desayuno'), d: 5 }], [], 'choque_horario').length, 0);
assert.equal(R([P('a', '22:30', 'osv', 'Bar', { dur_min: 120 }), P('b', '23:45', 'osv', 'Taxi', { dur_min: 15 })], [], 'choque_horario').length, 1);
// fila borrada y fila sin hora: se ignoran
assert.equal(R([P('a', '10:00', 'osv', 'A', { dur_min: 90 }), P('b', '10:30', 'osv', 'B', { dur_min: 60, borrado: true })], [], 'choque_horario').length, 0);
assert.equal(R([P('a', '10:00', 'osv', 'A', { dur_min: 90 }), P('b', '', 'osv', 'B', { dur_min: 60 }), P('c', null, 'osv', 'C')], [], 'choque_horario').length, 0);
// llega_tarde: sin minutos anotados (estimado 60), con anotados pero la regla 8 ya avisa (no se duplica), y después de empezar la compartida
c = R([P('a', '10:00', 'lau', 'Villa'), P('b', '10:45', 'ambos', 'Cafe', { dur_min: 30 })], [], 'llega_tarde');
assert.equal(c.length, 1); assert.equal(c[0].sev, 'ambar'); assert.ok(c[0].txt.includes('11:00') && c[0].txt.includes('10:45') && c[0].txt.includes('Mia'));
assert.equal(R([P('a', '10:00', 'lau', 'Villa', { dur_min: 60 }), P('b', '10:30', 'ambos', 'Cafe', { dur_min: 30 })], [], 'llega_tarde').length, 0);
assert.equal(R([P('a', '10:00', 'lau', 'Villa', { dur_min: 60 }), P('b', '10:30', 'ambos', 'Cafe', { dur_min: 30 })], [], 'reencuentro').length, 1);
assert.equal(R([P('a', '10:00', 'lau', 'Villa'), P('b', '11:00', 'ambos', 'Cafe')], [], 'llega_tarde').length, 0); // límite: termina justo cuando empieza
assert.equal(R([P('a', '10:00', 'lau', 'Villa'), P('b', '10:30', 'ambos', 'Cafe', { borrado: true })], [], 'llega_tarde').length, 0);
assert.equal(R([P('a', '', 'lau', 'Villa'), P('b', '10:30', 'ambos', 'Cafe')], [], 'llega_tarde').length, 0);
// traslado de una persona con sale y llega
c = R([P('b', '10:30', 'ambos', 'Cafe')], [{ id: 't', d: 4, de: 'Roma', a: 'Napoles', sale: '09:00', llega: '11:00', medio: 'Tren', quien: 'lau' }], 'llega_tarde');
assert.equal(c.length, 1);
assert.equal(R([P('b', '10:30', 'ambos', 'Cafe')], [{ id: 't', d: 4, de: 'Roma', a: 'Napoles', sale: '09:00', medio: 'Tren', quien: 'lau' }], 'llega_tarde').length, 0); // sin hora de llegada no se inventa
// colchon_vuelo: positivo, límites 74/75, aterrizaje sin aviso si no hay compartida, borrada, sin hora, traslado en avión
c = R([P('a', '10:20', 'lau', 'Aterriza en Fiumicino'), P('b', '11:00', 'ambos', 'Tren')], [], 'colchon_vuelo');
assert.equal(c.length, 1); assert.equal(c[0].sev, 'ambar'); assert.ok(c[0].txt.includes('40') && c[0].txt.includes('75') && c[0].txt.includes('90') && c[0].txt.includes('Mia'));
assert.equal(R([P('a', '10:00', 'lau', 'Aterriza en Fiumicino'), P('b', '11:14', 'ambos', 'Tren')], [], 'colchon_vuelo').length, 1);
assert.equal(R([P('a', '10:00', 'lau', 'Aterriza en Fiumicino'), P('b', '11:15', 'ambos', 'Tren')], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('a', '10:00', 'lau', 'Aterriza en Fiumicino')], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('a', '10:00', 'lau', 'Aterriza en Fiumicino'), P('b', '10:30', 'ambos', 'Tren', { borrado: true })], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('a', '', 'lau', 'Aterriza en Fiumicino'), P('b', '10:30', 'ambos', 'Tren')], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('a', '10:00', 'lau', 'Salida del vuelo, despega'), P('b', '10:30', 'ambos', 'Tren')], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('a', '10:00', 'lau', 'Landmark tour'), P('b', '10:30', 'ambos', 'Tren')], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('a', '10:00', 'lau', 'Aterriza en Fiumicino'), { ...P('b', '10:30', 'ambos', 'Tren'), d: 5 }], [], 'colchon_vuelo').length, 0);
assert.equal(R([P('b', '12:00', 'ambos', 'Comida')], [{ id: 'v', d: 4, de: 'Madrid', a: 'Roma', sale: '09:00', llega: '11:30', medio: 'Vuelo directo', quien: 'osv' }], 'colchon_vuelo').length, 1);
assert.equal(R([P('b', '12:00', 'ambos', 'Comida')], [{ id: 'v', d: 4, de: 'Roma', a: 'Napoles', sale: '09:00', llega: '11:30', medio: 'Tren Frecciarossa' }], 'colchon_vuelo').length, 0);
// un aterrizaje no dispara «se enciman» ni «llega tarde» por sí solo
assert.equal(R([P('a', '10:20', 'lau', 'Aterriza en Fiumicino'), P('b', '11:00', 'ambos', 'Tren', { dur_min: 60 })]).filter(h => h.regla === 'choque_horario' || h.regla === 'llega_tarde').length, 0);
// la demo: solo debe salir el aviso verdadero del aterrizaje de la segunda persona (40 min antes del tren compartido)
{ const M = (await import('../web/muestra.js')).default; configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
  const nuevos = revisar(M, new Date('2026-12-09')).filter(h => ['choque_horario', 'llega_tarde', 'colchon_vuelo'].includes(h.regla));
  assert.deepEqual(nuevos.map(h => h.regla), ['colchon_vuelo']); configurarFechas({ inicio: '2029-09-03', fin: '2029-09-18' }); }
// revisión independiente del 9-dic: sin duración anotada no se afirma un choque (los 60 min son estimación), y el mismo vuelo en plan y traslados no choca consigo mismo
assert.equal(R([P('a', '09:00', 'ambos', 'Salida del hotel'), P('b', '09:30', 'ambos', 'Desayuno')], [], 'choque_horario').length, 0);
assert.equal(R([P('a', '09:00', 'ambos', 'Museo', { dur_min: 90 }), P('b', '09:30', 'ambos', 'Desayuno')], [], 'choque_horario').length, 1); // con duración anotada sí
assert.equal(R([P('a', '08:00', 'ambos', 'Vuelo a Roma')], [{ id: 'v', d: 4, de: 'Madrid', a: 'Roma', sale: '07:30', llega: '09:30', medio: 'Vuelo directo' }], 'choque_horario').length, 0);
assert.equal(R([P('a', '08:00', 'ambos', 'Desayuno largo', { dur_min: 60 })], [{ id: 'v', d: 4, de: 'Madrid', a: 'Roma', sale: '07:30', llega: '09:30', medio: 'Vuelo directo' }], 'choque_horario').length, 1); // otra cosa durante el vuelo sí
// segunda revisión: misma hora de inicio sí es choque aunque no haya duración, y no depende del orden de los ids; «planetario» o «landmark» no son vuelos
assert.equal(R([P('a', '20:00', 'ambos', 'Cena'), P('b', '20:00', 'ambos', 'Show')], [], 'choque_horario').length, 1);
assert.equal(R([P('b', '20:00', 'ambos', 'Cena', { dur_min: 90 }), P('a', '20:00', 'ambos', 'Show')], [], 'choque_horario').length, 1);
assert.equal(R([P('a', '20:00', 'ambos', 'Cena', { dur_min: 90 }), P('b', '20:00', 'ambos', 'Show')], [], 'choque_horario').length, 1);
assert.equal(R([P('a', '08:00', 'ambos', 'Planetario y landmark tour', { dur_min: 60 })], [{ id: 'v', d: 4, de: 'Madrid', a: 'Roma', sale: '07:30', llega: '09:30', medio: 'Vuelo directo' }], 'choque_horario').length, 1);
console.log('ok horarios por persona');
