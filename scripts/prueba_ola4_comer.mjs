// Ola 4 · b_comer: cierre por fecha + servicio y pecera por tipo de evidencia (lógica pura). Uso: node scripts/prueba_ola4_comer.mjs → «ok N»
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const R = await import('../web/reglas.js');
const C = await import('../web/comer.js');
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
R.setIdioma('es');
let n = 0; const fallas = [];
const ok = async (nombre, f) => { try { await f(); n++; } catch (e) { fallas.push(nombre); console.error('✗ ' + nombre + '\n  ' + String(e.message).split('\n')[0]); } };
// 5 de mayo de 2032 = miércoles (3), 6 = jueves, 4 = martes, 9 = domingo
const MIE = 5, JUE = 6, MAR = 4, DOM = 9;
const LUG = ['miercoles', 'cierra_martes', 'sin_horario', 'abierto'].map((id, i) => ({ id, nombre: id, tipo: 'comida', ciudad: 'Roma', lat: 41.9 + i / 1000, lng: 12.47 }));
const ev = (lugar_id, campo, valor) => ({ lugar_id, campo, valor, fragmento: 'x', fuente_url: 'https://e.it/' + lugar_id, verificado: '2026-12-01T00:00:00Z' });
const platos = id => [ev(id, 'plato_lau', { nombre: 'Pasta' }), ev(id, 'plato_osv', { nombre: 'Bistecca' })];
const EVS = [
  ...platos('miercoles'), ev('miercoles', 'alerta:pecera', { valor: 'no', base: 'carta' }), ev('miercoles', 'horario', { texto: 'los miércoles cerrado al mediodía (solo cena)', dias_cerrado: [], cierres_servicio: [{ dia: 3, servicio: 'almuerzo' }] }), ev('miercoles', 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'] }),
  ...platos('cierra_martes'), ev('cierra_martes', 'alerta:pecera', { valor: 'no', base: 'carta' }), ev('cierra_martes', 'horario', { texto: 'martes cerrado', dias_cerrado: [2] }), ev('cierra_martes', 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'] }),
  ...platos('abierto'), ev('abierto', 'alerta:pecera', { valor: 'no', base: 'foto' }), ev('abierto', 'horario', { texto: 'todos los días', dias_cerrado: [], cierres_servicio: [] }), ev('abierto', 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'] }),
  ...platos('sin_horario'), ev('sin_horario', 'alerta:pecera', { valor: 'no', base: 'carta' }), ev('sin_horario', 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'] }),
];
const ids = (d, m) => C.opcionesComida({ lugares: LUG, evidencias: EVS, d, ciudad: 'Roma' })[m].map(o => o.id);
await ok('miércoles al almuerzo: el cierre parcial lo saca; sigue en la cena', () => {
  assert.ok(!ids(MIE, 'almuerzo').includes('miercoles'), ids(MIE, 'almuerzo').join());
  assert.ok(ids(MIE, 'cena').includes('miercoles'));
});
await ok('jueves al almuerzo: el mismo restaurante sí entra', () => assert.ok(ids(JUE, 'almuerzo').includes('miercoles')));
await ok('día de cierre completo (martes): fuera del almuerzo y de la cena', () => {
  assert.ok(!ids(MAR, 'almuerzo').includes('cierra_martes') && !ids(MAR, 'cena').includes('cierra_martes'));
  assert.ok(ids(JUE, 'almuerzo').includes('cierra_martes'));
});
await ok('sin datos de horario: entra en los dos servicios, marcado «horario sin confirmar»', () => {
  const r = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: MIE, ciudad: 'Roma' });
  for (const m of ['almuerzo', 'cena']) { const f = r[m].find(o => o.id === 'sin_horario'); assert.ok(f, m); assert.equal(f.abierto, null); assert.equal(f.horarioEstado, 'sin_confirmar'); }
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } }); assert.ok(h.includes('Horario sin confirmar'));
});
await ok('función pura abreEseServicio: true / false / null', () => {
  const f = id => C.fichaComida(LUG.find(l => l.id === id), EVS);
  assert.equal(C.abreEseServicio(f('miercoles'), MIE, 'almuerzo'), false); assert.equal(C.abreEseServicio(f('miercoles'), MIE, 'cena'), null);
  assert.equal(C.abreEseServicio(f('cierra_martes'), MAR, 'cena'), false); assert.equal(C.abreEseServicio(f('sin_horario'), MIE, 'almuerzo'), null);
  assert.equal(C.abreEseServicio(f('abierto'), DOM, 'almuerzo'), null);
});
await ok('se evalúa antes de ordenar: el que cierra ese servicio no ocupa un lugar aunque cumpla y esté más cerca', () => {
  const a = ids(MIE, 'almuerzo'); assert.deepEqual([...a].sort(), ['abierto', 'cierra_martes', 'sin_horario']);
  const near = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: MIE, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.47 } }).almuerzo.map(o => o.id);
  assert.ok(!near.includes('miercoles'), near.join());
  assert.equal(ids(MIE, 'cena').length, 4);
});
await ok('pecera: «carta» confirma platos pero no el local; foto/reseña/llamada sí; «evidencia» antiguo cuenta como carta', () => {
  const f = (b, v = 'no') => C.fichaComida(LUG[0], [...platos('miercoles'), ev('miercoles', 'alerta:pecera', { valor: v, base: b })]);
  assert.equal(f('carta').pecera, 'carta'); assert.equal(f('evidencia').pecera, 'carta');
  for (const b of ['foto', 'resena', 'llamada']) assert.equal(f(b).pecera, 'local');
  assert.equal(f('inferido').pecera, 'inferido'); assert.equal(f('carta', 'desconocido').pecera, 'desconocido');
  assert.equal(C.cumpleDos(f('carta')), true); assert.equal(C.cumpleDos(f('inferido')), false);
});
await ok('orden: a igualdad de lo demás, la pecera confirmada va primero aunque la de carta esté más cerca', () => {
  const l2 = [{ id: 'carta1', nombre: 'A', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47 }, { id: 'foto1', nombre: 'B', tipo: 'comida', ciudad: 'Roma', lat: 41.95, lng: 12.5 }];
  const e2 = [...platos('carta1'), ev('carta1', 'alerta:pecera', { valor: 'no', base: 'carta' }), ...platos('foto1'), ev('foto1', 'alerta:pecera', { valor: 'no', base: 'foto' })];
  const o = C.opcionesComida({ lugares: l2, evidencias: e2, d: JUE, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.47 } }).cena.map(x => x.id);
  assert.deepEqual(o, ['foto1', 'carta1']);
});
await ok('pecera «tipo_local» (clasificación, no prueba) no cuenta confirmada ni cumple; «formato» va después de la carta y antes que lo sin confirmar a secas', () => {
  const mk = (id, base, v = 'no') => [...platos(id), ev(id, 'alerta:pecera', { valor: v, base })];
  const l = ['tl', 'fm', 'ca', 'inf'].map((id, i) => ({ id, nombre: id, tipo: 'comida', ciudad: 'Roma', lat: 41.9 + i / 1000, lng: 12.47 }));
  const e = [...mk('tl', 'tipo_local'), ...mk('fm', 'formato'), ...mk('ca', 'carta'), ...mk('inf', 'inferido')];
  const r = C.opcionesComida({ lugares: l, evidencias: e, d: JUE, ciudad: 'Roma' });
  // R9 (Q04): «tipo_local» es una clasificación de OpenStreetMap, NO prueba de ausencia de pecera: ya no cuenta confirmada ni cumple para los dos.
  assert.deepEqual(r.almuerzo.map(x => x.id), ['ca', 'fm', 'tl', 'inf']);
  assert.equal(r.almuerzo[0].pecera, 'carta'); assert.equal(r.almuerzo[1].pecera, 'formato'); assert.equal(r.almuerzo[1].cumple, true); assert.equal(r.almuerzo[2].pecera, 'clasificacion'); assert.equal(r.almuerzo[2].cumple, false); assert.equal(r.almuerzo[3].cumple, false);
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } });
  assert.ok(!h.includes('Sin pecera: cocina vegetariana') && h.includes('OpenStreetMap lo clasifica como vegetariano') && h.includes('Pecera: improbable por tipo de local (sin confirmar)'));
});
await ok('etiqueta: «Sirve para los dos» solo sin matiz si la pecera es del local; con carta dice «pecera sin confirmar»', () => {
  const h = C.comerHTML(C.opcionesComida({ lugares: LUG, evidencias: EVS, d: JUE, ciudad: 'Roma' }), { nombres: { osv: 'Teo', lau: 'Mia' } });
  assert.ok(h.includes('Plato para cada uno: sí · pecera sin confirmar') && !h.includes('Sirve para los dos · pecera'));
  assert.ok(h.includes('Pecera: sin confirmar (la carta no lista mariscos vivos)'));
  assert.ok(h.includes('Sin pecera: con evidencia del local (foto)'));
  assert.ok(!/Sin pecera: con evidencia(?! del local)/.test(h));
  });
await ok('etiquetas con objeto: menú verificado, horario verificado (fecha), pecera sin confirmar; sin «Lugar verificado» genérico', () => {
  const l = { id: 'v', nombre: 'V', tipo: 'comida', ciudad: 'Roma', veredicto: 'QUEDA', fuente: 'https://e.it/v', verificado: '2026-12-01' };
  const h = C.verificacionLugarHTML(l, [...platos('v'), ev('v', 'alerta:pecera', { valor: 'no', base: 'carta' }), ev('v', 'horario', { texto: 'x', dias_cerrado: [] })]);
  for (const t of ['Menú verificado (1 de diciembre de 2026)', 'Plato para cada uno: sí', 'Pecera: sin confirmar (solo la carta)', 'Horario verificado (1 de diciembre de 2026)']) assert.ok(h.includes(t), t);
  assert.ok(!h.includes('Lugar verificado'));
  assert.ok(C.verificacionLugarHTML({ ...l, veredicto: null, verificado: null }, []).includes('Lugar sin verificar'));
});
await ok('datos: los 51 restaurantes traen cierres_servicio y base de pecera clasificada; Grappolo cierra el miércoles al almuerzo', () => {
  const todos = ['norte', 'sur'].flatMap(z => JSON.parse(readFileSync(resolve(raiz, `datos/comida_verificada_${z}.json`), 'utf8')));
  assert.equal(todos.length, 51);
  for (const r of todos) { assert.ok(Array.isArray(r.horario.cierres_servicio), r.id); assert.ok(['carta', 'foto', 'resena', 'llamada', 'inferido', 'formato', 'tipo_local'].includes(r.pecera.base), r.id); }
  assert.deepEqual(todos.find(r => r.id === 'grappolo-oro').horario.cierres_servicio, [{ dia: 3, servicio: 'almuerzo' }]);
  // caso real: con los datos reales cargados como evidencias, el miércoles 5 no lo ofrece al almuerzo
  const g = todos.find(r => r.id === 'grappolo-oro');
  const evs = [ev('g', 'plato_lau', { nombre: 'a' }), ev('g', 'plato_osv', { nombre: 'b' }), ev('g', 'alerta:pecera', { valor: g.pecera.valor, base: g.pecera.base }), ev('g', 'horario', { texto: g.horario.texto, dias_cerrado: g.horario.dias_cerrado, cierres_servicio: g.horario.cierres_servicio })];
  const l = [{ id: 'g', nombre: 'G', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.4 }];
  const r = C.opcionesComida({ lugares: l, evidencias: evs, d: MIE, ciudad: 'Roma' });
  assert.deepEqual([r.almuerzo.length, r.cena.length], [0, 1]);
});
await ok('SQL 5_comer.sql: idempotente (solo update), con begin/commit y comprobación final', () => {
  const q = readFileSync(resolve(raiz, 'datos/aplicar/5_comer.sql'), 'utf8');
  assert.match(q, /^begin;/m); assert.match(q, /commit;\s*$/); assert.match(q, /raise exception/); assert.doesNotMatch(q, /\b(insert|delete|drop)\b/i);
  assert.equal((q.match(/\('[a-z0-9-]+', '\[/g) || []).length, 51);
});
console.log(fallas.length ? `FALLAS ${fallas.length}` : `ok ${n}`); process.exit(fallas.length ? 1 : 0);
