// Ola 1 · paquete 4: oráculo financiero del saldo (LED-008, S01, S03), duplicados (LED-009), consolidado (LED-160/161) y asistente en el servidor
// (LED-174, 180, 183, 010). Funciones reales, datos ficticios (Teo = osv, Mia = lau). Uso: node scripts/prueba_ola1_gastos.mjs
import assert from 'node:assert/strict';
import { saldo, aEur } from '../web/reglas.js';
import { posiblesDuplicados, porTipo, consolidado, ultimaImportacion, clavePar } from '../web/gastos_logica.js';
import { construirContexto, SISTEMA_CHAT, distanciaM, discrepanciasComerDia, normalizarTicket } from '../supabase/functions/agente/logica.js';

let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };
let k = 0;
const P = o => ({ id: 'p' + (k++), fecha: '2032-05-04T10:00:00Z', moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', ...o });
const TC = { r: { EUR: 1, MXN: 20, USD: 1.1 } };

// ---- LED-008: el oráculo ----
ok('redondeo: 0.01 a medias no deja medio centavo; quien pagó absorbe el centavo impar', () => { const r = saldo([P({ monto: 0.01 })], TC); assert.equal(r.saldo, 0); assert.equal(r.gastado, 0.01); });
ok('redondeo: 0.03 a medias (3 centavos) = 1 centavo debido, no 0.015', () => assert.equal(saldo([P({ monto: 0.03 })], TC).saldo, 0.01));
ok('sin ruido de coma flotante: 0.1 + 0.2 a medias', () => { const r = saldo([P({ monto: 0.1 }), P({ monto: 0.2 })], TC); assert.equal(r.saldo, 0.15); assert.equal(r.gastado, 0.3); });
ok('1.005 EUR no se queda en 1.00 por la coma flotante', () => assert.equal(saldo([P({ monto: 1.005, reparto: 'lau' })], TC).gastado, 1.01));
ok('reembolso (importe negativo) resta de forma simétrica: 100 a medias y -40 a medias = 30', () => assert.equal(saldo([P({ monto: 100 }), P({ monto: -40 })], TC).saldo, 30));
ok('reembolso impar simétrico: -0.03 a medias = -0.01', () => assert.equal(saldo([P({ monto: -0.03 })], TC).saldo, -0.01));
ok('el mismo pago dos veces (mismo id: eco local + servidor, reintento) cuenta una vez', () => assert.equal(saldo([P({ id: 'a', monto: 10 }), P({ id: 'a', monto: 10 })], TC).saldo, 5));
ok('la misma huella (aviso bancario reintentado) cuenta una vez', () => assert.equal(saldo([P({ huella: 'h', monto: 10 }), P({ huella: 'h', monto: 10 })], TC).saldo, 5));
ok('dos compras iguales SIN huella ni id repetido son dos compras (no se fusionan)', () => assert.equal(saldo([P({ monto: 10 }), P({ monto: 10 })], TC).saldo, 10));
ok('borrado (también «borrado concurrente» de la otra persona) no cuenta', () => assert.equal(saldo([P({ monto: 10, borrado: '2032-05-05T00:00:00Z' })], TC).saldo, 0));
ok('pago previo al viaje cuenta igual en el saldo', () => assert.equal(saldo([P({ monto: 10, previo: true })], TC).saldo, 5));
ok('personal propio: pagó Teo y es de Teo = 0; pagó Mia y es de Teo = Teo le debe todo', () => { assert.equal(saldo([P({ monto: 10, reparto: 'osv' })], TC).saldo, 0); assert.equal(saldo([P({ monto: 10, reparto: 'osv', pagado_por: 'lau' })], TC).saldo, -10); });
ok('reparto uno/otro: pagó Teo y es de Mia = Mia le debe todo', () => assert.equal(saldo([P({ monto: 10, reparto: 'lau' })], TC).saldo, 10));
ok('las tres formas juntas suman al centavo', () => assert.equal(saldo([P({ monto: 30 }), P({ monto: 10, reparto: 'osv', pagado_por: 'lau' }), P({ monto: 7.5, reparto: 'lau' })], TC).saldo, 15 - 10 + 7.5));
ok('dos monedas con tipo de cambio fijado en cada pago (tc_eur)', () => { const r = saldo([P({ monto: 200, moneda: 'MXN', tc_eur: 20 }), P({ monto: 22, moneda: 'USD', tc_eur: 1.1 })], TC); assert.equal(r.gastado, 30); assert.equal(r.saldo, 15); });
ok('monto_eur guardado manda sobre todo', () => assert.equal(saldo([P({ monto: 200, moneda: 'MXN', monto_eur: 9.5, tc_eur: 20 })], TC).gastado, 9.5));
ok('un reparto desconocido o un pagador vacío no se adivinan: van a «incompletos», no al saldo', () => { const r = saldo([P({ monto: 10, reparto: 'xx' }), P({ monto: 10, pagado_por: null })], TC); assert.equal(r.saldo, 0); assert.equal(r.incompletos.length, 2); });
ok('un importe no numérico no vuelve NaN todo el saldo', () => { const r = saldo([P({ monto: 'abc' }), P({ monto: 10 })], TC); assert.equal(r.saldo, 5); assert.equal(r.incompletos.length, 1); });
ok('la suma que da cero sale 0, no -0', () => assert.ok(Object.is(saldo([P({ monto: 10 }), P({ monto: 10, pagado_por: 'lau' })], TC).saldo, 0)));

// ---- S01: gasto del viaje vs liquidación ----
ok('S01: un pago sin repartir cuenta en el gasto (gastado) pero NO en el saldo ni en lo liquidado', () => { const r = saldo([P({ monto: 23.5, reparto: null })], TC); assert.equal(r.gastado, 23.5); assert.equal(r.saldo, 0); assert.equal(r.liquidado, 0); });
ok('S01: repartidos + sin repartir: gastado = todo; liquidado = lo repartido', () => { const r = saldo([P({ monto: 100 }), P({ monto: 20, reparto: null })], TC); assert.equal(r.gastado, 120); assert.equal(r.liquidado, 100); assert.equal(r.saldo, 50); });
ok('S01: un pago en otra moneda sin conversión confirmada no se suma a ciegas: va a sinTC aunque no esté repartido', () => { const r = saldo([P({ monto: 40, moneda: 'USD', reparto: null, bruto: { conversion: 'pendiente' } }), P({ monto: 10, reparto: null })], TC); assert.equal(r.gastado, 10); assert.equal(r.sinTC.length, 1); });
// ---- S03: el tipo de cambio queda fijado por transacción ----
ok('S03: sin monto_eur ni tc_eur NO se usa el tipo de cambio de hoy: queda pendiente', () => { assert.equal(aEur({ monto: 410, moneda: 'MXN' }, TC), null); const r = saldo([P({ monto: 410, moneda: 'MXN' })], TC); assert.equal(r.sinTC.length, 1); assert.equal(r.saldo, 0); });
ok('S03: cambiar el tipo de cambio de hoy no mueve un pago viejo que ya tiene el suyo', () => { const p = P({ monto: 200, moneda: 'MXN', tc_eur: 20 }); assert.equal(aEur(p, { r: { MXN: 20 } }), 10); assert.equal(aEur(p, { r: { MXN: 25 } }), 10); });

// ---- LED-009: duplicados entre importación y captura ----
const ban = P({ id: 'ban', monto: 23.5, fuente: 'banco', comercio: 'Trattoria Prueba', reparto: null }), tic = P({ id: 'tic', monto: 23.5, fuente: 'ticket', comercio: 'trattoria prueba', fecha: '2032-05-04' });
ok('aviso del banco + foto del ticket del mismo importe, día y comercio = posible duplicado (no se fusionan)', () => { const d = posiblesDuplicados([ban, tic]); assert.equal(d.length, 1); assert.equal(d[0].importado.id, 'ban'); });
ok('un día de diferencia entre el cargo y el ticket sigue señalándose; tres días no', () => { assert.equal(posiblesDuplicados([ban, { ...tic, fecha: '2032-05-05' }]).length, 1); assert.equal(posiblesDuplicados([ban, { ...tic, fecha: '2032-05-07' }]).length, 0); });
ok('otro importe, otra moneda u otro comercio no se señalan', () => { assert.equal(posiblesDuplicados([ban, { ...tic, monto: 23.6 }]).length, 0); assert.equal(posiblesDuplicados([ban, { ...tic, moneda: 'USD' }]).length, 0); assert.equal(posiblesDuplicados([ban, { ...tic, comercio: 'Gelateria' }]).length, 0); });
ok('dos avisos iguales (dos cafés de verdad) o dos capturas iguales NO se señalan', () => { assert.equal(posiblesDuplicados([ban, { ...ban, id: 'b2' }]).length, 0); assert.equal(posiblesDuplicados([tic, { ...tic, id: 't2' }]).length, 0); });
ok('lo que la persona dijo que es distinto se recuerda; lo borrado no cuenta', () => { assert.equal(posiblesDuplicados([ban, tic], new Set([clavePar(ban, tic)])).length, 0); assert.equal(posiblesDuplicados([ban, { ...tic, borrado: 'x' }]).length, 0); });
ok('una importación llega sin reparto y por eso no entra al saldo hasta que alguien elige', () => assert.equal(saldo([ban], TC).saldo, 0));
ok('última importación: la más reciente y cuántas van', () => { const u = ultimaImportacion([ban, P({ id: 'b3', fuente: 'banco', monto: 5, fecha: '2032-05-09T10:00:00Z', comercio: 'Bar' }), tic]); assert.equal(u.n, 2); assert.equal(u.comercio, 'Bar'); assert.equal(ultimaImportacion([tic]), null); });

// ---- LED-160/161: consolidado ----
ok('consolidado: pagado separado de estimado; sin costo no se inventa; presupuesto resta', () => {
  const c = consolidado({ pagos: [P({ monto: 100 }), P({ monto: 20, reparto: null })], hoteles: [{ id: 'h1', nombre: 'Hotel Uno', ciudad: 'Roma', costo_eur: 450 }, { id: 'h2', nombre: 'Hotel Dos' }], traslados: [{ id: 't1', de: 'A', a: 'B', costo_eur: 35 }, { id: 't2', de: 'B', a: 'C', costo_eur: null }, { id: 't3', de: 'C', a: 'D', borrado: 'x', costo_eur: 99 }], presupuesto: { total_eur: 6000 }, tc: TC });
  assert.equal(c.pagado.total, 120); assert.equal(c.estimado.total, 485); assert.equal(c.estimado.hoteles.sinCosto, 1); assert.equal(c.estimado.traslados.lineas.length, 2);
  assert.equal(c.restantePagado, 5880); assert.equal(c.restanteEstimado, 5395);
});
ok('consolidado sin presupuesto y con costos basura (negativos, texto) los trata como «sin costo»', () => { const c = consolidado({ pagos: [], hoteles: [{ id: 'h', costo_eur: -5 }, { id: 'h2', costo_eur: 'x' }], traslados: [], presupuesto: undefined, tc: TC }); assert.equal(c.estimado.total, 0); assert.equal(c.estimado.hoteles.sinCosto, 2); assert.equal(c.presupuesto, null); assert.equal(c.restantePagado, null); });
ok('porTipo: compartido, de uno, de otro y sin repartir; pendientes de convertir aparte', () => { const r = porTipo([P({ monto: 100 }), P({ monto: 20, reparto: 'osv' }), P({ monto: 7, reparto: 'lau' }), P({ monto: 3, reparto: null }), P({ monto: 50, moneda: 'USD' })], TC); assert.deepEqual([r.compartido, r.osv, r.lau, r.sinRepartir, r.pendientes.length], [100, 20, 7, 3, 1]); });

// ---- Asistente en el servidor ----
const viaje = { inicio: '2032-05-03', fin: '2032-05-18', ciudad_dia: { 4: 'Roma' }, ciudad_noche: { 4: 'Roma' } };
const plan = [{ id: 'a', d: 4, h: '10:00', dur_min: 60, quien: 'ambos', txt: 'Museo de ejemplo', lat: 41.9, lng: 12.48 }, { id: 'b', d: 4, h: '13:00', dur_min: 60, quien: 'ambos', txt: 'Comida', lugar: 'Trattoria Uno', lugar_id: 'l1', lat: 41.91, lng: 12.5 }, { id: 'c', d: 4, h: '17:00', dur_min: 30, quien: 'ambos', txt: 'Paseo sin sitio' }];
ok('LED-183: la distancia es en línea recta y solo cuando las dos actividades tienen ubicación', () => { assert.ok(distanciaM(plan[0], plan[1]) > 1000); assert.equal(distanciaM(plan[1], plan[2]), null); });
ok('LED-183: el contexto da distancias calculadas, dice «sin ubicación» y que la actividad propuesta no tiene ubicación conocida', () => {
  const c = construirContexto({ plan, viaje, d: 4, ahora: new Date('2032-05-04T08:00:00Z') });
  assert.match(c, /1→2: \d+ m en línea recta; 2→3: sin ubicación/); assert.match(c, /NO son tiempos de traslado/); assert.match(c, /UBICACION DE UNA ACTIVIDAD NUEVA[^\n]*desconocida/);
});
ok('LED-183: el sistema prohíbe juzgar el traslado a una actividad sin ubicación', () => assert.match(SISTEMA_CHAT(''), /do NOT judge or estimate the transfer/));
const slots = [{ d: 4, momento: 'comida', estado: 'reservado', elegido: 'l2', reserva_hora: '14:00' }, { d: 4, momento: 'cena', estado: 'elegido', elegido: 'l1', h: '21:00' }, { d: 4, momento: 'desayuno', estado: 'abierto', elegido: null }];
const lugares = [{ id: 'l1', nombre: 'Trattoria Uno', ciudad: 'Roma' }, { id: 'l2', nombre: 'Osteria Dos', ciudad: 'Roma' }];
ok('LED-174: discrepancias Comer/Día: lo elegido que el plan no tiene y la hora distinta; un slot abierto no choca', () => {
  const d = discrepanciasComerDia(slots, plan, lugares, 4);
  assert.equal(d.length, 2); assert.match(d[0], /comida elegido en «Osteria Dos» a las 14:00 \(reservado\), pero el plan del día no lo incluye/); assert.match(d[1], /cena en «Trattoria Uno» a las 21:00, pero el plan lo pone a las 13:00/);
});
ok('LED-174: sin discrepancias lo dice, y sin comidas cargadas también', () => {
  assert.match(construirContexto({ plan, viaje, d: 4, slots: [], lugares }), /DISCREPANCIAS COMER\/DIA DEL DIA 4: ninguna/);
  assert.match(construirContexto({ plan, viaje, d: 4, lugares }), /no se cargaron las comidas/);
  assert.match(construirContexto({ plan, viaje, d: 4, slots, lugares }), /DISCREPANCIAS COMER\/DIA DEL DIA 4 \(calculadas\)/);
});
ok('LED-180: la regla de «2 de cada 3» es del viaje y el modelo debe decir de dónde sale', () => { const s = SISTEMA_CHAT(''); assert.match(s, /2 of every 3 meals/); assert.match(s, /trip rules, not profile answers/); });
ok('LED-010: el ticket se sanea y trae confianza por campo; una moneda fuera de las cuatro no se adivina', () => {
  const t = normalizarTicket({ monto: '12.345', moneda: 'GBP', comercio: null, fecha: '2032-05-04', confianza: { monto: 'alta' } });
  assert.equal(t.monto, 12.35); assert.equal(t.moneda, null); assert.equal(t.confianza.moneda, 'baja'); assert.equal(t.confianza.monto, 'alta'); assert.equal(t.confianza.comercio, 'baja');
  assert.equal(normalizarTicket({ monto: -3, moneda: 'EUR' }).monto, null); assert.equal(normalizarTicket({ monto: 5, moneda: 'EUR', fecha: 'ayer' }).fecha, null);
});
console.log(`ok ${n} pruebas del paquete 4 (Gastos y asistente)`);
