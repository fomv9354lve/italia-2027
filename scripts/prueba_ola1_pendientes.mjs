// Ola 1 · paquete 3: reglas puras de Pendientes (conteos que cuadran, tiempo libre, orden por ventana de reserva, cancelación gratis).
import assert from 'node:assert';
import { revisar, conteos, elegirPrimero, configurarFechas, NOMBRES, setIdioma } from '../web/reglas.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('en');
const base = { lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], ciudades: {} };
const hoy = new Date('2032-04-01T12:00:00Z');
// 108: el tiempo libre ya no es un déficit (info, con palabras de tiempo libre)
let H = revisar({ ...base, plan: [{ id: 'a', d: 4, h: '09:00', quien: 'lau', txt: 'Museo', dur_min: 60 }] }, hoy).filter(h => h.regla === 'lau_vacio');
assert.ok(H.length >= 1 && H.every(h => h.sev === 'info' && /free time/i.test(h.txt) && !/nothing planned from/.test(h.txt)), JSON.stringify(H[0]));
// 106: entradas por ventana de reserva (compra_antes), no por día de visita
const plan = [{ id: 'tarde', d: 5, h: '10:00', quien: 'ambos', txt: 'Visita A', boleto_obligatorio: true, compra_antes: '2032-06-01' }, { id: 'pronto', d: 12, h: '10:00', quien: 'ambos', txt: 'Visita B', boleto_obligatorio: true, compra_antes: '2032-04-20' }];
H = revisar({ ...base, plan }, hoy).filter(h => h.regla === 'entrada_sin_reserva');
assert.deepEqual(H.map(h => h.evidencia.id), ['pronto', 'tarde'], 'la ventana que cierra antes va primero aunque la visita sea después');
// 106: traslados con ruta
H = revisar({ ...base, ciudades: Object.fromEntries([[3, 'Roma'], [4, 'Roma'], [5, 'Nápoles']]) }, hoy).filter(h => h.regla === 'traslado_falta');
assert.equal(H.length, 1); assert.equal(H[0].ruta, 'Rome → Naples');
H = revisar({ ...base, ciudades: { 3: 'Roma', 4: 'Nápoles' }, traslados: [{ id: 't', d: 4, de: 'Roma', a: 'Nápoles', compra_antes: '2032-04-05' }] }, hoy).filter(h => h.regla === 'traslado_sin_boleto');
assert.equal(H[0].ruta, 'Rome → Naples'); assert.equal(H[0].limite, '2032-04-05');
// 105: las partes suman el total
const E = { ...base, ciudades: Object.fromEntries([[3, 'Roma'], [4, 'Roma'], [5, 'Florencia'], [6, 'Venecia']]), plan, pagos: [{ id: 'g', monto: 20, moneda: 'EUR', fecha: '2032-03-01' }] };
const c = conteos(revisar(E, hoy));
assert.equal(c.reservar + c.decidir + c.otros, c.pend); assert.ok(c.pend > 0 && c.reservar > 0 && c.otros > 0, JSON.stringify(c));
assert.equal(conteos([]).pend, 0); assert.equal(conteos(undefined).otros, 0);
// 154: cancelación gratis que vence pronto, solo con la fecha puesta
const hot = { id: 'h', nombre: 'Hotel Demo', ciudad: 'Roma', desde: 3, hasta: 5 };
const dentro = d => new Date(hoy.getTime() + d * 864e5).toISOString().slice(0, 10);
const cancela = h => revisar({ ...base, hoteles: [h] }, hoy).filter(x => x.regla === 'cancelacion_hotel');
assert.equal(cancela(hot).length, 0); assert.equal(cancela({ ...hot, cancela_hasta: dentro(30) }).length, 0); assert.equal(cancela({ ...hot, cancela_hasta: dentro(-2) }).length, 0);
let k = cancela({ ...hot, cancela_hasta: dentro(5) }); assert.equal(k.length, 1); assert.equal(k[0].sev, 'ambar'); assert.ok(/free cancellation ends in 5 days/.test(k[0].txt));
k = cancela({ ...hot, cancela_hasta: dentro(1) }); assert.equal(k[0].sev, 'rojo');
setIdioma('es'); assert.ok(/cancelación gratis termina en 5 días/.test(cancela({ ...hot, cancela_hasta: dentro(5) })[0].txt));
// APERTURA: empieza antes de la hora que dice la nota de la ficha; sin dato, nada; con horario por día manda el horario
const museo = { id: 'mu', nombre: 'Museo Demo', tipo: 'actividad', nota: 'Abre a las 09:00 y cierra a las 18:00' };
const ap = (l, h) => revisar({ ...base, lugares: [l], plan: [{ id: 'v', d: 4, h, quien: 'ambos', txt: 'Visita', lugar_id: l.id }] }, hoy).filter(x => x.regla === 'antes_apertura');
setIdioma('en'); let q = ap(museo, '08:30'); assert.equal(q.length, 1); assert.ok(/starts at 08:30/.test(q[0].txt) && /opens at 09:00/.test(q[0].txt));
assert.equal(ap(museo, '09:00').length, 0); assert.equal(ap(museo, '10:00').length, 0);
assert.equal(ap({ ...museo, nota: 'Reservar con anticipación' }, '08:30').length, 0, 'sin horario en los datos no se avisa');
assert.equal(ap({ ...museo, horario: { mar: [['09:00', '18:00']] } }, '08:30').length, 0, 'con horario por día lo cubre «cerrado», no este aviso');
// T02: lo primero sale de datos (responsable, fecha límite, día), no de buscar el nombre en el texto
const A = [{ regla: 'x', sev: 'rojo', d: 9, txt: 'Mia: algo', responsable: 'osv' }, { regla: 'y', sev: 'rojo', d: 5, txt: 'Teo: otra cosa', responsable: 'lau', limite: '2032-06-01' }, { regla: 'z', sev: 'rojo', d: 7, responsable: 'lau', limite: '2032-05-01', txt: 'sin nombres' }, { regla: 'w', sev: 'ambar', d: 1, responsable: 'osv', txt: 'x' }];
// v53 (PEND-05): «Lo primero» = la cabeza del orden de la lista (ordenarFalta: grupo por consecuencia, luego fecha límite o día), igual para los dos;
// sigue saliendo de datos (límite y día), nunca del nombre escrito en el texto. Antes: solo rojos y primero lo de quien mira (otra regla que la lista).
assert.equal(elegirPrimero(A, 'lau').regla, 'z', 'la fecha límite que cierra antes (1 de mayo), en la misma regla de la lista');
assert.equal(elegirPrimero(A, 'osv').regla, 'z', 'la misma cabeza para los dos: no depende de quién mira');
assert.equal(elegirPrimero(A.filter(h => h.regla !== 'z'), 'osv').regla, 'w', 'sin ese, lo del día 1 va antes que lo del 9 o el límite de junio, aunque sea ámbar');
assert.equal(elegirPrimero([{ regla: 'noche_sin_hotel', sev: 'rojo', d: 3, txt: 'h' }, { regla: 'colchon_vuelo', sev: 'ambar', d: 3, txt: 'c' }], 'osv').regla, 'colchon_vuelo', 'un choque de horario va antes que el hotel, como en la lista');
assert.equal(elegirPrimero([{ regla: 'a', sev: 'info', txt: 'x' }], 'osv'), null);
console.log('ok prueba_ola1_pendientes.mjs');
