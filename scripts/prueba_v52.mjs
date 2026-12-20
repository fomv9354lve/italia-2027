// v52 · la pecera (tanque de mariscos vivos) era una anécdota, no una regla: deja de ser criterio y de mostrarse. Sin modelos, sin red.
// Lógica pura de web/comer.js, web/reglas.js y web/r9_carga.js con el viaje de la demo (Teo y Mia);
// lo de pantalla, servidor y estilos se comprueba por texto. La conducta en pantalla está en scripts/prueba_v52.py.
// Correr: node scripts/prueba_v52.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const G = await import('../web/reglas.js'), C = await import('../web/comer.js'), K = await import('../web/r9_carga.js');
const CL = await import('../supabase/functions/concierge/logica.js'), AG = await import('../supabase/functions/agente/logica.js');
const RAIZ = decodeURIComponent(new URL('../', import.meta.url).pathname), leer = p => readFileSync(RAIZ + p, 'utf8');
G.configurarFechas({ inicio: '2038-05-03', fin: '2038-05-18' }); Object.assign(G.NOMBRES, { osv: 'Teo', lau: 'Mia' }); G.setIdioma('es');
let n = 0, f = 0;
const ok = (nombre, fn) => { try { fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 300)); } };
const PROHIBIDO = /pecera|tanque|seafood tank|live seafood|mariscos vivos/i;
const A = leer('web/app.js'), CO = leer('web/comer.js');

const ev = (lugar_id, campo, valor, extra = {}) => ({ lugar_id, campo, valor, fragmento: 'x', fuente_url: 'https://e.test/' + lugar_id, verificado: '2037-12-01T00:00:00Z', ...extra });
const platos = id => [ev(id, 'plato_lau', { nombre: 'Gnocchi' }), ev(id, 'plato_osv', { nombre: 'Bistecca' })];
const L = (id, x = {}) => ({ id, nombre: 'Lugar ' + id, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47, ...x });

console.log('1 · «Sirve para los dos» = un plato con fuente para cada quien');
ok('comer.js ya no exporta cumpleDos ni sirveParaLosDos; platosConFuente es el único criterio', () => {
  assert.equal(C.cumpleDos, undefined); assert.equal(C.sirveParaLosDos, undefined);
  assert.equal(C.platosConFuente({ ella: { fuente: 'u' }, el: { fuente: 'u' } }), true);
  assert.equal(C.platosConFuente({ ella: { fuente: 'u' }, el: { fuente: '' } }), false);
});
ok('un lugar con plato con fuente para cada quien cumple, lleva el chip «Sirve para los dos» y «Plato para cada uno: sí», sin matiz', () => {
  const r = C.opcionesComida({ lugares: [L('a')], evidencias: platos('a'), d: 5, ciudad: 'Roma' });
  assert.equal(r.cena[0].cumple, true);
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } });
  assert.match(h, /<span class="chip ok">Sirve para los dos<\/span>/); assert.match(h, /Plato para cada uno: sí/); assert.doesNotMatch(h, PROHIBIDO);
});
ok('sin fuente en un plato no cumple ni lleva el chip', () => {
  const r = C.opcionesComida({ lugares: [L('b', { ella: 'Pasta', el: 'Carne' })], evidencias: [], d: 5, ciudad: 'Roma' });
  assert.equal(r.cena[0].cumple, false); assert.doesNotMatch(C.comerHTML(r, {}), /Sirve para los dos/);
});
ok('verificacionDe: compat es «dos» o «sin_evidencia» (sin «dos_pecera_sin_confirmar») y ya no trae la lista `falta`', () => {
  const e1 = C.verificacionDe(C.fichaComida(L('a'), platos('a'))), e2 = C.verificacionDe(C.fichaComida(L('c'), []));
  assert.equal(e1.compat, 'dos'); assert.equal(e2.compat, 'sin_evidencia'); assert.ok(!('falta' in e1));
});

console.log('2 · la evidencia retirada se ignora (sigue en la base, no en la app)');
ok('alerta:pecera, de cualquier base o valor, no cambia la ficha', () => {
  const base = C.fichaComida(L('a'), platos('a'));
  for (const v of [{ valor: 'si' }, { valor: 'no', base: 'foto' }, { valor: 'no', base: 'carta' }, { valor: 'no', base: 'tipo_local' }, { valor: 'desconocido' }])
    assert.deepEqual(C.fichaComida(L('a'), [...platos('a'), ev('a', 'alerta:pecera', v)]), base, JSON.stringify(v));
  assert.ok(!Object.keys(base).some(k => /pecera/i.test(k)) && !Object.keys(base.estados).some(k => /pecera/i.test(k)));
});
ok('una cita del concierge con el tema retirado (cita:mariscos_vivos) no sale en «Citas, no verificadas»', () => {
  const cita = (campo, texto) => ev('a', campo, { tipo: 'cita' }, { fragmento: texto });
  const fc = C.fichaComida(L('a'), [...platos('a'), cita('cita:mariscos_vivos', 'Hay una pecera junto a la puerta'), cita('cita:reservas', 'Reservas con 30 días')]);
  assert.deepEqual(fc.citas.map(([t]) => t), ['cita:reservas']);
  assert.doesNotMatch(C.opcionHTML(fc, {}), PROHIBIDO);
});
ok('solo con la evidencia retirada el lugar sigue «sin verificar» (no cuenta como evidencia)', () => {
  assert.equal(C.fichaComida(L('q'), [ev('q', 'alerta:pecera', { valor: 'no', base: 'foto' })]).sinVerificar, true);
});

console.log('3 · un lugar con `tanque: true` se muestra como cualquier otro');
ok('opcionesComida y cercaDeComer no lo esconden ni lo bajan', () => {
  const ls = [L('t', { tanque: true, lat: 41.9001 }), L('u', { lat: 41.95 })], evs = [...platos('t'), ...platos('u'), ev('t', 'alerta:pecera', { valor: 'si' })];
  const r = C.opcionesComida({ lugares: ls, evidencias: evs, d: 5, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.47 } });
  assert.deepEqual(r.cena.map(x => x.id), ['t', 'u']); assert.ok(r.cena[0].cumple);
  assert.deepEqual(C.cercaDeComer({ lugares: ls, evidencias: evs, d: 5, ciudad: 'Roma', centro: { lat: 41.9, lng: 12.47 } }).map(x => x.id), ['t', 'u']);
  assert.doesNotMatch(C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } }), PROHIBIDO);
});
ok('revisar() ya no da el aviso rojo de pecera para un lugar del plan con `tanque: true`', () => {
  const E = { plan: [{ id: 'p1', d: 5, h: '20:00', quien: 'ambos', txt: 'Cena', lugar_id: 't' }], lugares: [L('t', { tanque: true, fuente: 'https://e.test/t', verificado: new Date().toISOString().slice(0, 10) })], hoteles: [], traslados: [], pagos: [], slots: [], candidatas: [], votos: [], tareas: [], ciudades: {} };
  const hs = G.revisar(E);
  assert.ok(!hs.some(h => h.regla === 'tanque' || PROHIBIDO.test(h.txt)), JSON.stringify(hs.map(h => h.regla)));
});
ok('r9_carga: ninguna regla «tanque» en las dependencias de avisos', () => { assert.ok(!('tanque' in K.DEPENDE_REGLA)); });

console.log('4 · textos en español e inglés');
for (const idioma of ['es', 'en']) ok(`${idioma}: orden, nota y aviso sin carga no mencionan la pecera; el orden dice «plato con fuente para cada quien»`, () => {
  G.setIdioma(idioma);
  const r = C.opcionesComida({ lugares: [L('a')], evidencias: platos('a'), d: 5, ciudad: 'Roma' });
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } }), hNC = C.comerHTML({ ...r, sinEvidencias: true }, { nombres: { osv: 'Teo', lau: 'Mia' } });
  assert.doesNotMatch(h + hNC, PROHIBIDO);
  assert.match(h, idioma === 'es' ? /un plato con fuente para cada quien/ : /a dish with a source for each/);
  assert.match(h, idioma === 'es' ? /Un plato para Mia es una restricción\./ : /A dish for Mia is a restriction\./);
  G.setIdioma('es');
});

console.log('5 · app.js: perfil, avisos y Comer');
ok('se fueron evitaTanque, sinDatoPecera, el filtro de ocultos y los chips de pecera', () => {
  for (const x of ['evitaTanque', 'sinDatoPecera', 'VER_OCULTOS', "acc === 'ocultos'", 'chip tanque', 'sin-dato-pecera', 'l.tanque', "'tanque'", 'tanque:']) assert.ok(!A.includes(x), x);
});
ok('perfil: «evito» ofrece solo «Nothing in particular» y «No seafood at all»; la respuesta vieja se muestra como «Nothing in particular»', () => {
  assert.match(A, /evito: \['Nothing in particular', 'No seafood at all'\]/);
  const m = /const EVITO_RETIRADO = (\/[^/]+\/i), evitoVigente = v => EVITO_RETIRADO\.test\(v \|\| ''\) \? 'Nothing in particular' : v;/.exec(A); assert.ok(m, 'evitoVigente');
  const evitoVigente = new Function(`const EVITO_RETIRADO = ${m[1]}; return v => EVITO_RETIRADO.test(v || '') ? 'Nothing in particular' : v;`)();
  assert.equal(evitoVigente('No live seafood tanks'), 'Nothing in particular'); assert.equal(evitoVigente('No seafood at all'), 'No seafood at all'); assert.equal(evitoVigente(undefined), undefined);
  assert.match(A, /const r = \{ \.\.\.\(p\?\.respuestas \|\| \{\}\), \.\.\.\(BORRADOR_PERFIL \|\| \{\}\) \};\n  r\.op_evito = evitoVigente\(r\.op_evito\);/);
});
ok('reglas del viaje (perfil y asistente) y avisos/acciones sin pecera', () => {
  const rv = /const reglasViajeBase = \(\) => YO === 'lau'\n([^;]+;[^;]+;[^;]+;[^;]+;[^;]+);/.exec(A)?.[1] || ''; assert.ok(rv && !PROHIBIDO.test(rv) && /vegetarian/.test(rv), rv);
  assert.ok(!/AVISO_RECORDATORIO = new Set\([^)]*'tanque'/.test(A));
  assert.doesNotMatch(AG.REGLAS_COMIDA, PROHIBIDO); assert.match(AG.REGLAS_COMIDA, /vegetarian/);
});

console.log('6 · servidor (concierge)');
ok('el concierge ya no ofrece el tema de mariscos vivos y lo descarta si el modelo lo devuelve', () => {
  assert.ok(!CL.CAMPOS.includes('cita:mariscos_vivos') && !CL.TEMAS['cita:mariscos_vivos']);
  const r = CL.construirFilas({ items: [{ campo: 'cita:mariscos_vivos', fuente_id: 'w', fragmento: 'Cacio e pepe fatto in casa' }], fuentes: [{ id: 'w', tipo: 'web_oficial', url: 'https://e.test/w', texto: 'Cacio e pepe fatto in casa' }], lugar_id: 'g:x', ahora: Date.parse('2037-12-01T00:00:00Z') });
  assert.deepEqual([r.filas.length, r.descartados.map(d => d.motivo)], [0, ['campo']]);
  assert.doesNotMatch(leer('supabase/functions/concierge/index.ts'), /mariscos_vivos|seafood|tank/i);
});
ok('la respuesta retirada del perfil no viaja al modelo del concierge', () => {
  assert.deepEqual(JSON.parse(CL.preferenciasParaIa([{ rol: 'lau', respuestas: { op_comida: 'Vegetarian, with cheese and eggs', op_evito: 'No live seafood tanks' } }])), [{ rol: 'lau', comida: 'Vegetarian, with cheese and eggs' }]);
  assert.deepEqual(JSON.parse(CL.preferenciasParaIa([{ rol: 'osv', respuestas: { op_evito: 'No seafood at all' } }])), [{ rol: 'osv', evito: 'No seafood at all' }]);
});

console.log('7 · demo, estilos, caché y barrido');
ok('la demo no trae evidencias alerta:pecera ni lugares con `tanque`', () => {
  const M = leer('web/muestra.js'); assert.doesNotMatch(M, PROHIBIDO);
});
ok('estilos sin .chip.tanque ni clases de pecera', () => {
  for (const css of readdirSync(RAIZ + 'web').filter(x => x.endsWith('.css'))) assert.doesNotMatch(leer('web/' + css), /\.tanque\b|pecera/, css);
});
ok('sw.js va en it27-v52 o posterior', () => { assert.match(leer('web/sw.js'), /const V = 'it27-v(5[2-9]|[6-9]\d)'/); });
ok('barrido de web/ y supabase/functions/: la única mención es el nombre del campo retirado que la app ignora (comer.js)', () => {
  const hits = [];
  const recorre = dir => { for (const e of readdirSync(RAIZ + dir, { withFileTypes: true })) { const p = dir + '/' + e.name; if (e.isDirectory()) recorre(p); else if (/\.(js|ts|css|html|webmanifest|json|txt)$/.test(e.name)) leer(p).split('\n').forEach((l, i) => PROHIBIDO.test(l) && hits.push(`${p}:${i + 1}`)); } };
  recorre('web'); recorre('supabase/functions');
  assert.deepEqual(hits, [`web/comer.js:${CO.split('\n').findIndex(l => l.startsWith('const CAMPOS_RETIRADOS = new Set([\'alerta:pecera\', \'cita:mariscos_vivos\']);')) + 1}`]);
});

console.log(`\n${n} bien, ${f} con falla`);
process.exit(f ? 1 : 0);
