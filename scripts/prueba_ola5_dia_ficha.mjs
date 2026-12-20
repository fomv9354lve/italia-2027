// Ola 5 · d_dia_ficha · lógica pura: LED-192 (tramo contra horario), LED-131/186 (dirección repetida), LED-067 (sin hora).
import { revisar, abre, configurarFechas, NOMBRES } from '../web/reglas.js';
import assert from 'node:assert';
configurarFechas({ inicio: '2029-09-03', fin: '2029-09-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' });
// Duomo ficticio: abre 8:30-12:30 y 14:00-18:00 (cierre de mediodía), los lunes (d 3)
const duomo = { id: 'duo', nombre: 'Duomo', tipo: 'actividad', horario: { lun: [['08:30', '12:30'], ['14:00', '18:00']] } };
// LED-192
assert.equal(abre(duomo, 3, '12:00'), true, 'sin duración, como hoy: la hora de inicio abre');
assert.equal(abre(duomo, 3, '12:00', 0), true, 'duración 0 = sin duración');
assert.equal(abre(duomo, 3, '12:00', 30), true, 'tramo 12:00-12:30 cabe');
assert.equal(abre(duomo, 3, '12:00', 90), false, 'LED-192: 12:00 + 90 min cruza el cierre de mediodía');
assert.equal(abre(duomo, 3, '16:30', 120), false, 'LED-192: 16:30 + 120 min pasa del cierre de las 18:00');
assert.equal(abre(duomo, 3, '14:00', 240), true, '14:00 + 240 = 18:00 justo al cierre');
assert.equal(abre(duomo, 3, '09:00', 60), true);
assert.equal(abre(duomo, 3, null, 90), true, 'sin hora: no se evalúa');
const E = base => ({ lugares: [duomo], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], ciudades: { 3: 'Florencia' }, plan: base });
const cerrados = plan => revisar(E(plan), new Date('2026-12-08')).filter(h => h.regla === 'cerrado');
assert.equal(cerrados([{ id: 'a', d: 3, h: '12:00', dur_min: 90, quien: 'ambos', txt: 'Duomo', lugar_id: 'duo' }]).length, 1, 'LED-192: el aviso sale cuando el tramo cruza el cierre');
assert.equal(cerrados([{ id: 'a', d: 3, h: '12:00', quien: 'ambos', txt: 'Duomo', lugar_id: 'duo' }]).length, 0, 'sin duración: como hoy, no avisa');
assert.equal(cerrados([{ id: 'a', d: 3, h: '12:00', dur_min: 30, quien: 'ambos', txt: 'Duomo', lugar_id: 'duo' }]).length, 1 - 1, 'tramo que cabe: no avisa');
// LED-067: sin hora no revienta ni participa en choques
const sinH = [{ id: 'z', d: 3, h: '', quien: 'osv', txt: 'Largo sin hora', dur_min: 900 }, { id: 'j', d: 3, h: '13:00', quien: 'ambos', txt: 'Reencuentro', reencuentro: true }, { id: 'a', d: 3, h: '', quien: 'ambos', txt: 'Pasear', dur_min: 120 }, { id: 'b', d: 3, h: null, quien: 'ambos', txt: 'Otra', lugar_id: 'duo' }, { id: 'c', d: 3, h: '10:00', quien: 'ambos', txt: 'Cafe', dur_min: 60 }];
const H = revisar(E(sinH), new Date('2026-12-08'));
assert.ok(!H.some(h => ['choque', 'choque_horario', 'cerrado', 'reencuentro', 'llega_tarde', 'mismo_lugar'].includes(h.regla)), 'LED-067: una actividad sin hora no genera choque ni cierre ' + JSON.stringify(H.map(h => h.regla)));
console.log('prueba_ola5_dia_ficha.mjs: todo bien');
// LED-131 y LED-186: dirección igual al nombre
const { direccionRepiteNombre: rep } = await import('../web/lugares_cliente.js');
assert.equal(rep('Duomo di Firenze', 'Duomo di Firenze'), true);
assert.equal(rep('Basílica de San Pedro', 'basilica de san pedro.'), true, 'sin acentos ni mayúsculas');
assert.equal(rep('Piazza del Duomo', 'Duomo'), true, 'solo repite parte del nombre');
assert.equal(rep('Ponte Vecchio', 'Ponte Vecchio, 50125 Firenze'), false, 'agrega CP y ciudad: sí es dirección');
assert.equal(rep('Pantheon', 'Piazza della Rotonda, 00186 Roma'), false);
assert.equal(rep('Pantheon', ''), false); assert.equal(rep('Pantheon', null), false);
console.log('ok: prueba_ola5_dia_ficha.mjs, direcciones bien');
