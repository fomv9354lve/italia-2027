// Road to 9.0 · integrador: defectos que solo aparecieron al unir paquetes.
import assert from 'node:assert/strict';
import { mismoNombreEntreIdiomas, parecenLaMismaVisita } from '../web/reglas.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓', t); };
ok('«misma visita»: un número distinto distingue dos actividades (no son el mismo lugar cargado dos veces)', () => {
  for (const [a, b] of [['Plan sf 0', 'Plan sf 1'], ['Tour parte 1', 'Tour parte 2'], ['Uffizi sala 3', 'Uffizi sala 4'], ['Cena día 1', 'Cena día 2']]) {
    assert.equal(mismoNombreEntreIdiomas({ txt: a }, { txt: b }), false, `${a} / ${b}`);
    assert.equal(parecenLaMismaVisita({ txt: a }, { txt: b }, {}), false, `${a} / ${b}`);
  }
});
ok('«misma visita»: el mismo museo en dos idiomas, con o sin sigla, sigue contando como posible repetido', () => {
  assert.equal(mismoNombreEntreIdiomas({ txt: 'Museo Arqueológico Nacional' }, { txt: 'Museo Archeologico Nazionale (MANN)' }), true);
  assert.equal(mismoNombreEntreIdiomas({ txt: 'MANN' }, { txt: 'Museo Archeologico Nazionale (MANN)' }), true);
  assert.equal(parecenLaMismaVisita({ txt: 'Tour parte 2' }, { txt: 'Tour parte 2' }, {}), true); // el nombre idéntico lo resuelve la regla general
});
// Revisión de servidor, tercera pasada (P3-N7): abre() juzga el horario igual que private.lugar_cerrado. Mal formado = «no se sabe» (nunca «cerrado»), y no truena.
{
  const { abre } = await import('../web/reglas.js');
  const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'], todos = v => Object.fromEntries(DIAS.map(k => [k, v]));
  const caso = (horario, h = '20:15') => abre({ id: 'x', horario }, 5, h);
  ok('abre(): horario bien formado decide (null o [] en el día = cerrado; franja que cubre = abre; ninguna cubre = cerrado; cruza la medianoche)', () => {
    assert.equal(caso(todos(null)), false); assert.equal(caso(todos([])), false);
    assert.equal(caso(todos([['19:00', '23:00']])), true); assert.equal(caso(todos([['12:00', '15:00']])), false);
    assert.equal(caso(todos([['19:00', '01:00']]), '23:30'), true); assert.equal(caso(todos([['12:00', '15:00'], ['19:30', '22:30']])), true);
  });
  ok('abre(): horario mal formado no es «cerrado» ni truena (texto, número, objeto, franja incompleta, hora rara, horario que no es objeto)', () => {
    for (const malo of [todos('cerrado'), todos('12:00-15:00'), todos(0), todos(false), todos({ a: 1 }), todos([['12:00']]), todos([['doce', '15:00']]), todos(['12:00', '15:00']), todos([null]), 'lunes cerrado', 7, ['lun'], true])
      assert.equal(caso(malo), null, JSON.stringify(malo));
    assert.equal(caso(todos([['12:00', '15:00']]), 'tarde'), null);
    assert.equal(caso({}), null); assert.equal(caso(undefined), null); assert.equal(caso(null), null);
  });
  // Revisión de servidor, cuarta pasada (P3-N13): la hora del slot con espacios se recorta, como hace el servidor con btrim.
  ok('abre(): la hora del slot con espacios decide igual que sin ellos', () => {
    const H = todos([['19:00', '23:00']]);
    for (const h of [' 20:15', '20:15 ', '  20:15  ', '\t20:15\n']) assert.equal(caso(H, h), true, JSON.stringify(h));
    assert.equal(caso(todos([['12:00', '15:00']]), ' 20:15 '), false);
    assert.equal(caso(H, '   '), caso(H, ''));
  });
}
console.log(`ok ${n} pruebas del integrador`);
// El perfil no se guarda si no se pudo leer y no hay copia (se escribiría un perfil vacío encima del real).
import { readFileSync as leeArch } from 'node:fs';
{
  const app = leeArch(new URL('../web/app.js', import.meta.url), 'utf8');
  const cuerpo = app.slice(app.indexOf('async function escribe(tabla, fila, onConflict, opc = {}) {'), app.indexOf('async function escribe(tabla, fila, onConflict, opc = {}) {') + 900);
  ok('escribe(): la guarda del perfil sin cargar va antes de cualquier escritura', () => { assert.match(cuerpo, /tabla === 'perfil' && sinCopiaDe\(\['perfil'\], FALLAS, CARGADAS\)\.length\) \{ toast\(/); assert.ok(cuerpo.indexOf("tabla === 'perfil'") < cuerpo.indexOf('return false') ); });
  console.log(`ok ${n} pruebas del integrador (con la guarda del perfil)`);
}
