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
