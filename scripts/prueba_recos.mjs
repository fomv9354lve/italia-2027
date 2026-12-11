// Pruebas de las tarjetas de recomendaciones y de «Eat» (hallazgos BUG-06, BUG-07, BUG-09 y la fila «Eat» de la auditoría 5).
// Uso: node scripts/prueba_recos.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const R = await import('../web/recos.js'), C = await import('../web/comer.js'), G = await import('../web/reglas.js');
Object.assign(G.NOMBRES, { osv: 'Teo', lau: 'Mia' });
let n = 0; const ok = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };
const reco = (o = {}) => ({ id: 'r', nombre: 'Lugar', ciudad: 'Roma', lat: 1, lng: 1, para: 'ambos', dur_min: 30, cierra: null, nota: null, foto: 'f', foto_autor: 'a', foto_licencia: 'l', foto_pagina: 'p', para_osv: { en: 'x.', es: 'x.' }, para_lau: { en: 'y.', es: 'y.' }, por_que: { en: 'Porque.', es: 'Porque.' }, ...o });
const NM = { osv: 'Teo', lau: 'Mia' };
const VER = { fuente: 'https://f.it/a', fecha: '2026-12-09' };

console.log('1. Horario en conflicto o sin confirmar');
G.setIdioma('en');
ok('conflicto: no sale como dato firme, sale «según X, por confirmar»', () => {
  const h = R.fichaHTML(reco({ horario: '18:30-02:00', horario_estado: 'conflicto', horario_fuente: 'https://www.bar.example/info' }), 1);
  assert.ok(h.includes('Sources disagree on the hours') && h.includes('according to bar.example, 18:30-02:00'));
  assert.ok(!h.includes('Hours: 18:30') && h.includes('To confirm: hours'));
});
ok('sin estado ni verificación tampoco es firme; en español dice «según»', () => {
  G.setIdioma('es'); const h = R.fichaHTML(reco({ horario: { en: '9-17', es: '9-17' } }), 1);
  assert.ok(h.includes('Horario por confirmar') && h.includes('sin confirmar, 9-17') && !h.includes('Horario: 9-17')); G.setIdioma('en');
});
ok('caso positivo: confirmado y verificado se muestra como horario', () => {
  const h = R.fichaHTML(reco({ horario: '9-17', horario_estado: 'confirmado', verificado: VER }), 1);
  assert.ok(h.includes('Hours: 9-17') && !h.includes('to confirm') && h.includes('Verified on Dec 9, 2026'));
});

console.log('2. Tres estados de datos');
ok('verificado', () => assert.equal(R.estadoDatos(reco({ verificado: VER })).tipo, 'verificado'));
ok('por confirmar dice qué dato (campo explícito y desde la nota)', () => {
  assert.deepEqual(R.estadoDatos(reco({ por_confirmar: ['precio'] })).datos, ['precio']);
  const e = R.estadoDatos(reco({ nota: { en: 'Free entry; confirm opening hours.', es: 'x' } })); assert.equal(e.tipo, 'por_confirmar'); assert.deepEqual(e.datos, ['horario']);
  assert.ok(R.fichaHTML(reco({ nota: { en: 'Price sources conflict (10 to 22).', es: 'x' } }), 1).includes('To confirm: price'));
});
ok('todavía no se puede saber para la fecha (abierto_mayo_2027 unknown)', () => {
  const h = R.fichaHTML(reco({ abierto_mayo_2027: 'unknown', verificado: VER }), 1);
  assert.ok(h.includes("Can&#39;t") === false && h.includes("Can't be known yet for your trip dates") && !h.includes('Verified on'));
});
ok('sin datos que distingan queda «Details unverified» (no se inventa)', () => {
  const e = R.estadoDatos(reco({ nota: { en: 'Open daily.', es: 'Abre diario.' } })); assert.equal(e.tipo, 'sin_verificar');
  assert.ok(R.fichaHTML(reco(), 1).includes('Details unverified'));
});
ok('negativo: una tarjeta verificada no dice «por confirmar» ni «unverified»', () => { const h = R.fichaHTML(reco({ verificado: VER }), 1); assert.ok(!/To confirm|unverified|Can't be known/.test(h)); });

console.log('3. Puntajes');
const C1 = { fit_lau: 2, fit_osv: 3, singularidad: 3, esfuerzo: 3, foto: 3, mayo_2027: 3, total: 2.75 }, C2 = { fit_lau: 3, fit_osv: 3, singularidad: 3, esfuerzo: 3, foto: 2, mayo_2027: 3, total: 2.9 };
ok('Ola 4: se muestran los seis criterios, también Photo y May 2027, para que la nota se pueda reconstruir', () => {
  const h = R.fichaHTML(reco({ criterios: C1 }), 1); assert.ok(/Photo/.test(h) && /May 2027/.test(h) && h.includes('Uniqueness') && h.includes('Ease'));
  assert.equal(R.puntajes(reco({ criterios: C1 })).length, 6);
});
ok('misma suma, notas distintas: la nota sale de pesos, es reproducible y se explica', () => {
  assert.equal(R.notaTotal(C1), 2.8); assert.equal(R.notaTotal(C2), 2.9);
  assert.ok(R.fichaHTML(reco({ criterios: C1 }), 1).includes('Compatibility 2.8/3') && R.fichaHTML(reco({ criterios: C1 }), 1).includes('weighs most'));
  assert.equal(R.notaTotal({ ...C1 }), R.notaTotal({ ...C1, total: 1 }), 'dos lugares con los mismos criterios dan la misma nota');
});
ok('la nota calculada coincide con la guardada en todos los lugares de datos/recomendaciones.json', () => {
  const lista = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8')); let k = 0;
  for (const r of lista) { const c = r.criterios; if (!c || !Number.isFinite(c.total)) continue; k++; assert.ok(Math.abs(R.notaTotal(c) - c.total) <= 0.05 + 1e-9, `${r.id}: ${R.notaTotal(c)} vs ${c.total}`); }
  assert.ok(k > 5);
});
ok('negativo: con criterios incompletos usa el total guardado; sin nada, no hay nota', () => { assert.equal(R.notaTotal({ fit_lau: 3, total: 2.5 }), 2.5); assert.equal(R.notaTotal({}), null); assert.equal(R.notaTotal(null), null); });

console.log('4. Jerarquía de títulos');
ok('el nombre del lugar es h3 bajo el h2 de la sección, y el CSS lo cubre', () => {
  const h = R.recosHTML('Roma', 'osv', 'Mia', [], NM, 1, [reco()]);
  assert.equal((h.match(/<h2/g) || []).length, 1); assert.ok(/<h3>Lugar<\/h3>/.test(h) && h.indexOf('<h2') < h.indexOf('<h3'));
  const css = readFileSync(new URL('../web/recos.css', import.meta.url), 'utf8'); assert.ok(/\.reco h3\{/.test(css) && !/\.reco h2/.test(css));
});

console.log('5. Eat');
const lug = (id, o = {}) => ({ id, nombre: id, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.5, ...o });
const ev = (lugar_id, campo, valor, extra = {}) => ({ id: lugar_id + campo, lugar_id, campo, valor, fragmento: valor.texto || valor.nombre || campo, fuente_url: 'https://e.it/' + lugar_id, verificado: '2026-12-01T00:00:00Z', ...extra });
ok('un hotel no es un lugar para comer; sin tipo, el nombre de alojamiento tampoco', () => {
  const lugares = [lug('h', { nombre: 'The Fifteen Keys Hotel', tipo: 'hotel' }), lug('s', { nombre: 'Hotel Sin Tipo', tipo: null }), lug('t', { tipo: null, nombre: 'Trattoria X' }), lug('c')];
  const r = C.opcionesComida({ lugares, d: 3, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.5 } });
  assert.deepEqual(r.todos.map(f => f.id).sort(), ['c', 't']); assert.ok(C.esLugarDeComer(lug('c')) && !C.esLugarDeComer({ tipo: 'hotel' }));
  assert.deepEqual(C.cercaDeComer({ lugares, d: 3, ciudad: 'Roma', centro: { lat: 41.9, lng: 12.5 } }).map(f => f.id).sort(), ['c', 't']);
});
ok('el resultado dice qué sitio es, desde dónde se camina y el estado del horario', () => {
  G.setIdioma('en'); const lugares = [lug('c', { lat: 41.9005 })], evidencias = [ev('c', 'horario', { texto: '12-15', dias_cerrado: [0] })];
  const r = C.opcionesComida({ lugares, evidencias, d: 3, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.5 } });
  const h = C.comerHTML({ ...r, ahora: r.ahora }, { nombres: NM, hoy: true });
  assert.ok(!h.includes('Place to eat') && h.includes('min on foot, estimated in a straight line from your location') && !h.includes('Hours confirmed') && h.includes('<dt>Hours</dt><dd>')); // ola 1: sin etiqueta repetida; la caminata dice que es en línea recta
  assert.ok(C.comerHTML(C.opcionesComida({ lugares, evidencias, d: 3, ciudad: 'Roma', pos: { lat: 41.9, lng: 12.5 }, origen: 'the hotel' }), { nombres: NM }).includes('from the hotel'));
});
ok('horario en conflicto: ni abre ni cierra como hecho; sale «según X, por confirmar»', () => {
  G.setIdioma('en'); const lugares = [lug('k')], evidencias = [ev('k', 'horario', { texto: 'Fuentes en conflicto: domingo cerrado', dias_cerrado: [0] })];
  const r = C.opcionesComida({ lugares, evidencias, d: 0, ciudad: 'Roma' }); assert.equal(r.todos.length, 1, 'no se descarta por un cierre que no es firme'); assert.equal(r.todos[0].abierto, null);
  const h = C.comerHTML(r, { nombres: NM }); assert.ok(h.includes('according to e.it') && h.includes('Sources disagree') && !h.includes('Hours confirmed'));
});
ok('negativo: horario confirmado con día de cierre sí descarta ese día', () => {
  const r = C.opcionesComida({ lugares: [lug('k')], evidencias: [ev('k', 'horario', { texto: '12-15; cierra domingo', dias_cerrado: [0] })], d: 0, ciudad: 'Roma' }); assert.equal(r.todos.length, 0);
});
const dia = 3, base = ['a', 'b', 'c', 'd'].map(i => lug(i, { lat: 41.9 + (i.charCodeAt(0) - 97) / 1000 }));
ok('comida y cena ya no repiten los mismos tres primeros', () => {
  const evidencias = base.map(l => ev(l.id, 'confianza', { confianza: 'alta' }));
  const r = C.opcionesComida({ lugares: base, evidencias, d: dia, ciudad: 'Roma', n: 2 });
  assert.deepEqual(r.almuerzo.slice(0, 2).map(f => f.id), ['a', 'b']); assert.deepEqual(r.cena.slice(0, 2).map(f => f.id), ['c', 'd']);
  assert.equal(r.cena.length, 4, 'nada se pierde: los repetidos bajan al final de la cena');
});
ok('un lugar que sirve las dos sí repite, y se nota', () => {
  const evidencias = base.map(l => ev(l.id, 'confianza', { confianza: 'alta', ...(l.id === 'a' ? { comidas: ['almuerzo', 'cena'] } : {}) }));
  const r = C.opcionesComida({ lugares: base, evidencias, d: dia, ciudad: 'Roma', n: 2 });
  assert.equal(r.cena[0].id, 'a'); assert.equal(r.cena[0].tambien, 'ambas'); G.setIdioma('en');
  assert.ok(C.comerHTML(r, { nombres: NM, n: 2 }).includes('Lunch and dinner'));
});
ok('si no hay otra opción para la cena, se repite y se avisa «También en el almuerzo»', () => {
  G.setIdioma('es'); const r = C.opcionesComida({ lugares: [lug('a')], d: dia, ciudad: 'Roma' });
  assert.equal(r.cena[0].tambien, 'almuerzo'); assert.ok(C.comerHTML(r, { nombres: NM }).includes('También en el almuerzo'));
});
ok('se conservan los platos sugeridos para cada viajero', () => {
  G.setIdioma('en'); const lugares = [lug('a')], evidencias = [ev('a', 'plato_lau', { nombre: 'Cacio e pepe' }), ev('a', 'plato_osv', { nombre: 'Abbacchio' })];
  const h = C.comerHTML(C.opcionesComida({ lugares, evidencias, d: dia, ciudad: 'Roma' }), { nombres: NM });
  assert.ok(h.includes('Cacio e pepe') && h.includes('Abbacchio') && h.includes('For Mia') && h.includes('For Teo'));
});
console.log(`ok ${n} pruebas`);
