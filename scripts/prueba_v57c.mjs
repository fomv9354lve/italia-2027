// v57-c · reglas puras: medio del plan y aeropuerto, comida que ya fija el plan, año en las fechas. Sin red. Correr: node scripts/prueba_v57c.mjs
import assert from 'node:assert/strict';
import { aeropuertoDelTramo, medioDelTramo, fijaLaComida, fechaTxt, configurarFechas, revisar, setIdioma } from '../web/reglas.js';
import { AEROPUERTOS } from '../web/paquete.js';
import { leerConfirmacion } from '../web/bandeja.js';
setIdioma('es');
let n = 0; const t = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };
const FCO = [41.8003, 12.2389], CENTRO = [41.8986, 12.4769], LEJOS = [41.93, 12.50];
const R = AEROPUERTOS.Roma;
t('aeropuerto ↔ centro, en los dos sentidos; fuera del centro no es «en centro»; dos puntos urbanos no son de aeropuerto', () => {
  assert.equal(aeropuertoDelTramo(FCO, CENTRO, R).enCentro, true); assert.equal(aeropuertoDelTramo(CENTRO, FCO, R).enCentro, true);
  assert.equal(aeropuertoDelTramo(FCO, LEJOS, R).enCentro, false); assert.equal(aeropuertoDelTramo(CENTRO, LEJOS, R), null); assert.equal(aeropuertoDelTramo(FCO, CENTRO, undefined), null);
});
t('el Leonardo Express de otra actividad del día manda en el tramo de aeropuerto; en un tramo urbano no', () => {
  const delDia = [{ txt: 'Leonardo Express a Termini' }];
  assert.equal(medioDelTramo({ delDia, aeropuerto: true }), 'leonardo'); assert.equal(medioDelTramo({ delDia, aeropuerto: false }), null);
});
t('nota y medio cuentan; taxi escrito gana; un tren a otra ciudad no cambia el camino a la estación ni al aeropuerto', () => {
  assert.equal(medioDelTramo({ hacia: [{ txt: 'Panteón', nota: 'Vamos en metro' }] }), 'metro');
  assert.equal(medioDelTramo({ hacia: [{ txt: 'Panteón', nota: 'A 200 metros del hotel' }] }), null);
  assert.equal(medioDelTramo({ de: [{ medio: 'Bus al centro' }], aeropuerto: true }), 'bus');
  assert.equal(medioDelTramo({ hacia: [{ txt: 'Taxi al hotel' }], delDia: [{ txt: 'Leonardo Express' }], aeropuerto: true }), null);
  assert.equal(medioDelTramo({ hacia: [{ txt: 'Tren a Florencia' }] }), null);
  assert.equal(medioDelTramo({ delDia: [{ txt: 'Tren a Florencia' }], aeropuerto: true }), null);
});
const lug = { x: { id: 'x', nombre: 'Osteria Uno', tipo: 'comida' }, c: { id: 'c', nombre: 'Trattoria Dos', tipo: 'comida' } };
const slot = { id: 's', d: 3, momento: 'cena', estado: 'abierto', h: '20:30' }, cands = [{ slot_id: 's', lugar_id: 'c' }];
const p = o => ({ id: 'p', d: 3, h: '20:30', quien: 'ambos', txt: 'Osteria Uno', lugar_id: 'x', ...o });
t('un restaurante de los dos a la hora de la cena fija la cena aunque no sea candidata', () => {
  assert.equal(fijaLaComida(p(), slot, cands, lug), true);
  assert.equal(fijaLaComida(p({ lugar_id: null, txt: 'Cena con la familia' }), slot, cands, lug), true);
});
t('no la fija: otra hora, de una sola persona, propuesta sin aceptar, o algo que no es comida', () => {
  for (const o of [{ h: '17:00' }, { h: '13:00' }, { quien: 'osv' }, { propuesta_por: 'lau' }, { lugar_id: null, txt: 'Paseo' }, { lugar_id: null, txt: 'Paseo después de la cena' }, { lugar_id: null, txt: 'Comprar comida para el tren' }, { cancelada: true }])
    assert.equal(fijaLaComida(p(o), slot, cands, lug), false, JSON.stringify(o));
});
t('el aviso de «cena sin decidir» desaparece cuando el plan ya la fija', () => {
  configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
  const E = { plan: [], slots: [slot], candidatas: cands, votos: [], lugares: Object.values(lug), acuerdos: [], hoteles: [], traslados: [], tareas: [], perfil: [], ciudades: {} };
  const hay = plan => revisar({ ...E, plan }, new Date('2032-04-01')).some(h => h.regla === 'ancla_sin_decidir');
  assert.equal(hay([]), true); assert.equal(hay([p()]), false);
});
t('el año se dice solo cuando no es el del viaje ni el actual', () => {
  configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
  assert.equal(fechaTxt('2032-03-15'), '15 de marzo'); assert.equal(fechaTxt(`${new Date().getFullYear()}-03-15`), '15 de marzo');
  assert.equal(fechaTxt('2031-03-15'), '15 de marzo de 2031'); assert.equal(fechaTxt('2033-01-02'), '2 de enero de 2033');
});
t('el lector no se traba con una tira larga de espacios (texto de un correo HTML)', () => {
  const t0 = Date.now(); leerConfirmacion('Treno' + ' '.repeat(19000) + 'x\nDeparture: Roma'); assert.ok(Date.now() - t0 < 1500);
});
console.log(`${n} pruebas, 0 fallas`);
