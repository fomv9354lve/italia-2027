// Road to 9.0 · k_acuerdos_comer (lógica pura): Q04, Q05, Q06, S03.1, S03.5, S01.4, C03.1, C03.3. Uso: node scripts/prueba_p9_acuerdos_comer.mjs
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { F01, F02, F06 } from './r9/fixtures.mjs';
const WEB = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const R = await import(join(WEB, 'reglas.js')), C = await import(join(WEB, 'comer.js'));
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es');
let n = 0; const fallas = [];
const ok = (nombre, f) => { try { f(); n++; } catch (e) { fallas.push(nombre); console.error('✗ ' + nombre + '\n  ' + String(e.message).split('\n')[0]); } };
const slot = { id: 's', d: 4, momento: 'cena', ancla: true, estado: 'abierto' }, cs = ['a', 'b', 'c'].map(l => ({ slot_id: 's', lugar_id: l }));
const v = (rol, l, valor) => ({ slot_id: 's', rol, lugar_id: l, valor });
ok('Q06: puedeVotar sigue a los tres acuerdos de voto, con versión', () => {
  assert.equal(R.puedeVotar(F06(0)), false); assert.equal(R.puedeVotar(F06(5)), true);
  assert.equal(R.puedeVotar(F06(5).map(a => ({ ...a, version: 2, acepta_version: 1 }))), false);
  assert.equal(R.puedeVotar(F06(5).map(a => ['candado', 'anclas'].includes(a.id) ? { ...a, osv: false } : a)), true, 'candado y anclas no bloquean el voto');
});
ok('Q06: puedeEnviarVoto con 5 argumentos considera los acuerdos', () => {
  const vs = [v('osv', 'a', 'si')];
  assert.equal(R.puedeEnviarVoto(vs, [], 's', 'osv', F06(0)), false); assert.equal(R.puedeEnviarVoto(vs, [], 's', 'osv', F06(5)), true);
});
ok('Q06: To do con 0/5 marca aceptar_acuerdos, no votar', () => {
  const f = F01(), E = { lugares: [], slots: f.slots.slice(0, 3), candidatas: f.candidatas, votos: [], votos_enviados: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], acuerdos: F06(0), ciudades: f.ciudades, yo: 'osv' };
  const h = R.revisar(E, new Date('2026-12-10T12:00:00Z')).filter(x => x.regla === 'ancla_sin_decidir');
  assert.equal(h.length, 3); assert.ok(h.every(x => x.accion === 'aceptar_acuerdos'));
});
ok('S03.1/T20: cero coincidencias es sin_decision; veto total es ninguna; nunca se elige una vetada', () => {
  assert.equal(R.resultado(slot, cs, [v('osv', 'a', 'si'), v('lau', 'b', 'si')], 'lau').tipo, 'sin_decision');
  assert.equal(R.resultado(slot, cs, [v('osv', 'a', 'veto'), v('lau', 'b', 'veto'), v('osv', 'c', 'veto')], 'lau').tipo, 'ninguna');
});
ok('S03.1: un empate sin primer turno acordado queda sin decisión; con turno, alterna', () => {
  const dos = [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'si'), v('lau', 'b', 'si')];
  const sin = R.resultado(slot, cs, dos, R.turnoEmpate([], null));
  assert.equal(sin.tipo, 'sin_decision'); assert.equal(sin.motivo, 'primer_turno');
  assert.equal(R.resultado(slot, cs, dos, R.turnoEmpate([], 'osv')).decide, 'osv');
  assert.equal(R.turnoEmpate([{ id: 'x', decidido_por: 'osv', decidido_en: '2026-12-01T00:00:00Z' }], null), 'lau', 'con historia se alterna');
});
ok('S03.1: repetir el cálculo no alterna dos veces', () => {
  const h = [{ id: 'x', decidido_por: 'lau', decidido_en: '2026-12-01T00:00:00Z' }];
  assert.equal(R.turnoEmpate(h), R.turnoEmpate([...h, { ...h[0] }]));
});
ok('S03.2/T22: validarAnclas reporta dos anclas el mismo día', () => {
  assert.deepEqual(R.validarAnclas([{ id: 'a', d: 4, ancla: true }, { id: 'b', d: 4, ancla: true }, { id: 'c', d: 5, ancla: true }]), [{ d: 4, ids: ['a', 'b'] }]);
});
ok('Q05/C03.1: una cena del plan sale solo en la cena; sin slot explícito no se infiere', () => {
  const f = F02(), arm = f.lugares.find(l => l.id === 'arm');
  const o = C.opcionesComida({ lugares: [arm], evidencias: f.evidencias, d: 3, ciudad: 'Roma', slots: f.slots, candidatas: f.candidatas });
  assert.ok(!o.almuerzo.some(x => x.id === 'arm') && o.cena.some(x => x.id === 'arm' && x.delPlan === 'plan'));
  const o2 = C.opcionesComida({ lugares: [arm], evidencias: f.evidencias, d: 3, ciudad: 'Roma' });
  assert.ok(o2.almuerzo.some(x => x.id === 'arm') && o2.cena.some(x => x.id === 'arm'), 'sin dato explícito queda como alternativa en las dos (no se afirma)');
});
ok('Q04/T04: sin fuente en los platos no es «Sirve para los dos»', () => {
  const f = F02(), rif = f.lugares.find(l => l.id === 'rif'), fr = C.fichaComida(rif, f.evidencias);
  assert.equal(C.platosConFuente(fr), false); assert.ok(!('pecera' in fr));
});
ok('Q04 (v52): con un plato con fuente para cada quien sí sirve para los dos; la evidencia retirada no cambia nada', () => {
  const f = F02(), arm = f.lugares.find(l => l.id === 'arm');
  assert.equal(C.platosConFuente(C.fichaComida(arm, f.evidencias)), true);
  const ev = f.evidencias.map(e => e.lugar_id === 'arm' && e.campo === 'alerta:pecera' ? { ...e, valor: { valor: 'si', base: 'llamada' } } : e);
  assert.deepEqual(C.fichaComida(arm, ev), C.fichaComida(arm, f.evidencias));
  assert.ok(C.opcionesComida({ lugares: [{ ...arm, tanque: true }], evidencias: ev, d: 3, ciudad: 'Roma' }).cena.some(x => x.id === 'arm' && x.cumple), 'un lugar con tanque: true no se esconde');
});
ok('S01.4: estado de evidencia por campo (verificado, parcial, contradictorio, desconocido, caducado)', () => {
  const f = F02(), seu = C.fichaComida(f.lugares.find(l => l.id === 'seu'), f.evidencias), rif = C.fichaComida(f.lugares.find(l => l.id === 'rif'), f.evidencias);
  assert.equal(seu.estados.horario, 'contradictorio'); assert.equal(rif.estados.ella, 'desconocido'); assert.deepEqual(Object.keys(rif.estados).sort(), ['el', 'ella', 'horario']);
  const ev = [...f.evidencias, { lugar_id: 'arm', campo: 'horario', valor: { texto: 'a diario' }, fuente_url: 'https://e.test/h', verificado: '2026-01-01T00:00:00Z' }, { lugar_id: 'arm', campo: 'confianza', valor: { verificar_antes: 'abril 2026' }, fuente_url: null, verificado: null }];
  assert.equal(C.fichaComida(f.lugares.find(l => l.id === 'arm'), ev, new Date('2026-12-10T00:00:00Z')).estados.horario, 'caducado');
});
ok('C03.2: un bar por tipo de local no es opción de comida (el dato de tres locales lo decide el dueño)', () => {
  const f = F02(), o = C.opcionesComida({ lugares: f.lugares, evidencias: f.evidencias, d: 4, ciudad: 'Roma' });
  assert.ok(![...o.almuerzo, ...o.cena].some(x => x.id === 'dk'));
});
if (fallas.length) { console.error(`FALLAS ${fallas.length}`); process.exit(1); }
console.log(`ok ${n}`);
