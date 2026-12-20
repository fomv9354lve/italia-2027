// Ola 4 · b_comer: cierre por fecha + servicio (lógica pura); v52: la evidencia retirada alerta:pecera ya no cuenta ni se muestra. Uso: node scripts/prueba_ola4_comer.mjs → «ok N»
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
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } }); assert.ok(h.includes('el horario no está confirmado')); /* v53: se dice una vez arriba, no en cada ficha */ assert.ok(!h.includes('Horario sin confirmar'));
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
// v52: la pecera era una anécdota, no una regla. La evidencia `alerta:pecera` sigue en la base, pero la app la ignora: no cambia la ficha, el orden ni el texto.
const SIN_PECERA = /pecera|tanque|seafood tank|live seafood|mariscos vivos/i;
await ok('v52: la evidencia retirada (alerta:pecera) no cambia la ficha, sea cual sea su base o valor', () => {
  const sola = C.fichaComida(LUG[0], platos('miercoles'));
  for (const [b, v] of [['carta', 'no'], ['evidencia', 'no'], ['foto', 'no'], ['resena', 'no'], ['llamada', 'no'], ['inferido', 'no'], ['tipo_local', 'no'], ['carta', 'desconocido'], ['foto', 'si']]) {
    const f = C.fichaComida(LUG[0], [...platos('miercoles'), ev('miercoles', 'alerta:pecera', { valor: v, base: b })]);
    assert.deepEqual(f, sola, `${b}/${v}`); assert.equal(C.platosConFuente(f), true);
  }
  assert.ok(!('pecera' in sola) && !('estados' in sola && 'pecera' in sola.estados));
  assert.equal(typeof C.cumpleDos, 'undefined'); assert.equal(typeof C.sirveParaLosDos, 'undefined');
});
await ok('v52 orden: a igualdad de lo demás gana la cercanía (la evidencia retirada no ordena)', () => {
  const l2 = [{ id: 'carta1', nombre: 'A', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47 }, { id: 'foto1', nombre: 'B', tipo: 'comida', ciudad: 'Roma', lat: 41.95, lng: 12.5 }];
  const e2 = [...platos('carta1'), ev('carta1', 'alerta:pecera', { valor: 'no', base: 'carta' }), ...platos('foto1'), ev('foto1', 'alerta:pecera', { valor: 'no', base: 'foto' })];
  const o = C.opcionesComida({ lugares: l2, evidencias: e2, d: JUE, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.47 } }).cena.map(x => x.id);
  assert.deepEqual(o, ['carta1', 'foto1']);
});
await ok('v52: con un plato con fuente para cada quien todos sirven para los dos; un lugar con `tanque: true` no se esconde', () => {
  const mk = (id, base, v = 'no') => [...platos(id), ev(id, 'alerta:pecera', { valor: v, base })];
  const l = ['tl', 'fm', 'ca', 'inf'].map((id, i) => ({ id, nombre: id, tipo: 'comida', ciudad: 'Roma', lat: 41.9 + i / 1000, lng: 12.47, ...(id === 'inf' ? { tanque: true } : {}) }));
  const e = [...mk('tl', 'tipo_local'), ...mk('fm', 'formato'), ...mk('ca', 'carta'), ...mk('inf', 'inferido', 'si')];
  const r = C.opcionesComida({ lugares: l, evidencias: e, d: JUE, ciudad: 'Roma' });
  assert.deepEqual(r.almuerzo.map(x => x.id), ['ca', 'fm', 'inf', 'tl']); assert.ok(r.almuerzo.every(x => x.cumple));
  const cerca = C.cercaDeComer({ lugares: l, evidencias: e, d: JUE, ciudad: 'Roma', centro: { lat: 41.9, lng: 12.47 } });
  assert.ok(cerca.some(x => x.id === 'inf'), 'cercaDeComer tampoco lo esconde');
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } });
  assert.doesNotMatch(h, SIN_PECERA); assert.ok(!h.includes('OpenStreetMap'));
});
await ok('etiqueta: «Sirve para los dos» = un plato con fuente para cada quien, sin matiz de pecera', () => {
  const h = C.comerHTML(C.opcionesComida({ lugares: LUG, evidencias: EVS, d: JUE, ciudad: 'Roma' }), { nombres: { osv: 'Teo', lau: 'Mia' } });
  assert.ok(h.includes('<span class="chip ok">Sirve para los dos</span>'));
  assert.doesNotMatch(h, SIN_PECERA);
  assert.ok(h.includes('Orden: primero lo que sirve para los dos (un plato con fuente para cada quien), luego lo abierto en esa comida, luego lo más cercano'));
  assert.ok(h.includes('Un plato para Mia es una restricción.'));
  R.setIdioma('en'); const hEn = C.comerHTML(C.opcionesComida({ lugares: LUG, evidencias: EVS, d: JUE, ciudad: 'Roma' }), { nombres: { osv: 'Teo', lau: 'Mia' } }); R.setIdioma('es');
  assert.ok(hEn.includes('Works for both of you')); assert.doesNotMatch(hEn, SIN_PECERA);
});
await ok('etiquetas con objeto: menú verificado, horario verificado (fecha), plato para cada uno; sin «Lugar verificado» genérico ni pecera', () => {
  const l = { id: 'v', nombre: 'V', tipo: 'comida', ciudad: 'Roma', veredicto: 'QUEDA', fuente: 'https://e.it/v', verificado: '2026-12-01' };
  const h = C.verificacionLugarHTML(l, [...platos('v'), ev('v', 'alerta:pecera', { valor: 'no', base: 'carta' }), ev('v', 'horario', { texto: 'x', dias_cerrado: [] })]);
  for (const t of ['Menú verificado (1 de diciembre de 2026)', 'Plato para cada uno: sí', 'Horario verificado (1 de diciembre de 2026)']) assert.ok(h.includes(t), t);
  assert.doesNotMatch(h, SIN_PECERA);
  assert.ok(!h.includes('Lugar verificado'));
  assert.ok(C.verificacionLugarHTML({ ...l, veredicto: null, verificado: null }, []).includes('Lugar sin verificar'));
});
await ok('datos: los 51 restaurantes traen cierres_servicio; Grappolo cierra el miércoles al almuerzo', () => {
  const todos = ['norte', 'sur'].flatMap(z => JSON.parse(readFileSync(resolve(raiz, `datos/comida_verificada_${z}.json`), 'utf8')));
  assert.equal(todos.length, 51);
  for (const r of todos) assert.ok(Array.isArray(r.horario.cierres_servicio), r.id);
  assert.deepEqual(todos.find(r => r.id === 'grappolo-oro').horario.cierres_servicio, [{ dia: 3, servicio: 'almuerzo' }]);
  // caso real: con los datos reales cargados como evidencias, el miércoles 5 no lo ofrece al almuerzo
  const g = todos.find(r => r.id === 'grappolo-oro');
  const evs = [ev('g', 'plato_lau', { nombre: 'a' }), ev('g', 'plato_osv', { nombre: 'b' }), ev('g', 'horario', { texto: g.horario.texto, dias_cerrado: g.horario.dias_cerrado, cierres_servicio: g.horario.cierres_servicio })];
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
