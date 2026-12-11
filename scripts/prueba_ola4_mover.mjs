// Ola 4 · mover de día: diasQueEncajan informa, no bloquea y no inventa.
import assert from 'node:assert';
import { diasQueEncajan, configurarFechas, NOMBRES, setIdioma, DIAS } from '../web/reglas.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('es');
// Noches: 3-6 Roma, 7-10 Florencia (el 7 es día de cambio de ciudad)
const ciudades = {}; DIAS.forEach(d => { ciudades[d] = d <= 6 ? 'Roma' : 'Florencia'; });
const E = (extra = {}) => ({ plan: [], traslados: [], lugares: [], ciudades, ...extra });
const por = (r, d) => r.find(x => x.d === d);
let act = { id: 'a', d: 4, h: '10:00', quien: 'ambos', txt: 'Museo', dur_min: 60 };
// siempre un resultado por día y el día actual marcado
let r = diasQueEncajan(act, E({ plan: [act] }));
assert.deepEqual(r.map(x => x.d), DIAS); assert.equal(por(r, 4).actual, true); assert.equal(r.filter(x => x.actual).length, 1);
// 1. ciudad distinta: no encaja, con la ciudad
assert.equal(por(r, 9).nivel, 'no_encaja'); assert.ok(por(r, 9).razones.some(t => /ese día están en Florencia/.test(t)), JSON.stringify(por(r, 9)));
assert.equal(por(r, 5).nivel, 'encaja'); assert.deepEqual(por(r, 5).razones, []);
// 2. día de cambio de ciudad: cuenta para las dos, con aviso (y la hora del traslado si se conoce)
assert.equal(por(r, 7).nivel, 'con_aviso'); assert.ok(/cambio de ciudad/.test(por(r, 7).razones[0]), por(r, 7).razones[0]);
r = diasQueEncajan(act, E({ traslados: [{ id: 't', d: 7, de: 'Roma', a: 'Florencia', sale: '10:00' }] }));
assert.ok(/salen de Roma a las 10:00/.test(por(r, 7).razones[0]), por(r, 7).razones[0]);
const enF = diasQueEncajan({ ...act, d: 9 }, E()); assert.equal(por(enF, 7).nivel, 'con_aviso'); assert.equal(por(enF, 6).nivel, 'no_encaja');
// 3. cierre con dato estructurado (el 3 de mayo de 2032 es lunes → 10, 17 lunes; el 4 martes)
const lug = { id: 'mus', nombre: 'Museo', ciudad: 'Roma', cierra: 'Mondays' };
r = diasQueEncajan({ ...act, lugar_id: 'mus' }, E({ lugares: [lug] }));
assert.equal(por(r, 3).nivel, 'no_encaja'); assert.ok(/cierra los lunes/.test(por(r, 3).razones.join()), JSON.stringify(por(r, 3)));
assert.equal(por(r, 5).nivel, 'encaja');
// 4. sin dato de cierre no se afirma nada: ni cierra ni abre
r = diasQueEncajan({ ...act, lugar_id: 'mus' }, E({ lugares: [{ id: 'mus', nombre: 'Museo', ciudad: 'Roma' }] }));
assert.equal(por(r, 3).nivel, 'encaja'); assert.ok(!por(r, 3).razones.some(t => /cierra|abre|closed/i.test(t)), JSON.stringify(por(r, 3)));
// 5. choque con franja libre sugerida
const otra = { id: 'b', d: 5, h: '10:00', quien: 'ambos', txt: 'Foro', dur_min: 120 };
r = diasQueEncajan(act, E({ plan: [act, otra] }));
assert.equal(por(r, 5).nivel, 'con_aviso'); assert.ok(/se cruza con Foro, 10:00/.test(por(r, 5).razones[0]), por(r, 5).razones[0]);
assert.match(por(r, 5).hora_libre, /^\d\d:\d\d$/); assert.equal(por(r, 5).hora_libre, '09:00');
// ... de otra persona no choca
r = diasQueEncajan({ ...act, quien: 'lau' }, E({ plan: [{ ...otra, quien: 'osv' }] })); assert.equal(por(r, 5).nivel, 'encaja');
// 6. choque sin franja: el día lleno de 08:00 a 23:00
const lleno = [{ id: 'l1', d: 5, h: '08:00', quien: 'ambos', txt: 'Todo el día', dur_min: 900 }];
r = diasQueEncajan(act, E({ plan: lleno })); assert.equal(por(r, 5).nivel, 'con_aviso'); assert.equal(por(r, 5).hora_libre, undefined);
// 7. con reserva hecha: cualquier otro día es con_aviso, y recuerda compra_antes
r = diasQueEncajan({ ...act, reservado: 'ABC123', compra_antes: '2032-04-01' }, E());
assert.equal(por(r, 5).nivel, 'con_aviso'); assert.ok(/ya tiene reserva: habría que cambiarla/.test(por(r, 5).razones[0]) && /2032-04-01/.test(por(r, 5).razones[0]));
assert.equal(por(r, 9).nivel, 'no_encaja'); assert.equal(por(r, 4).nivel, 'encaja');
// 8. sin hora no hay choque que evaluar
r = diasQueEncajan({ ...act, h: null }, E({ plan: [otra] })); assert.equal(por(r, 5).nivel, 'encaja'); assert.equal(por(r, 5).hora_libre, undefined);
// sin datos de ciudad no se afirma nada de ciudad
r = diasQueEncajan(act, { plan: [], traslados: [], lugares: [], ciudades: {} }); assert.ok(r.every(x => x.nivel === 'encaja'));
// nunca se bloquea: no hay ningún campo que impida elegir
assert.ok(r.every(x => !('bloqueado' in x)));
// inglés
setIdioma('en'); r = diasQueEncajan(act, E()); assert.ok(/they are in Florence that day/.test(por(r, 9).razones[0]), por(r, 9).razones[0]);
// mover es un cambio normal de la actividad: el historial lo cuenta como «Actividad del viaje» (misma tabla plan, mismo texto de editar)
import { histLista } from '../web/mas_ola1.js';
const hist = histLista([{ tabla: 'plan', accion: 'UPDATE', quien: 'osv', t: '2032-05-01T10:00:00Z', antes: { d: 4, txt: 'Museo' }, despues: { d: 6, txt: 'Museo' } }], { osv: 'Teo', lau: 'Mia' }, false, 5);
assert.equal(hist.length, 1); assert.ok(/Museo/.test(hist[0].texto), hist[0].texto);
console.log('prueba_ola4_mover.mjs: ok');
