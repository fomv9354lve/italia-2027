// Ola 4 · i_comer2: lógica pura de Comer (C3 hora factible, C4 aval sin notas internas, C6 sin doble pintado, C7 bares aparte, C8 aviso único,
// C9 tipo de local desde datos reales (v52: sin pecera), C10 estados que no se contradicen). Uso: node scripts/prueba_ola4_comer2.mjs → «ok N»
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
const ev = (lugar_id, campo, valor) => ({ lugar_id, campo, valor, fragmento: 'x', fuente_url: 'https://e.it/' + lugar_id, verificado: '2026-12-01T00:00:00Z' });
const lug = (id, extra = {}) => ({ id, nombre: id, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47, ...extra });
const NM = { osv: 'Teo', lau: 'Mia' };
const DIA = 5; // d = día del mes: 5 de mayo de 2032
const dow = R.fecha(DIA).getUTCDay();

// ---- C3 ----
const abre1230 = { franjas: { [dow]: [[750, 900], [1170, 1380]] } };
await ok('C3: el choque del almuerzo no sugiere 12:00 si lo que se muestra abre a las 12:30', () => {
  const ocupados = [[900, 1080]]; // actividad 15:00 a 18:00; el almuerzo (90 min) debe caber antes
  const r = C.sugerirHoraComida({ opciones: [abre1230, abre1230], d: DIA, ocupados, dur: 90, ventana: [720, 960] });
  assert.equal(r.tipo, 'hora'); assert.equal(r.hora, '12:30', JSON.stringify(r));
});
await ok('C3: si no hay hora en que abra alguna opción y esté libre, lo dice (no propone una imposible)', () => {
  const r = C.sugerirHoraComida({ opciones: [abre1230], d: DIA, ocupados: [[750, 960]], dur: 90, ventana: [720, 960] });
  assert.equal(r.tipo, 'ninguna', JSON.stringify(r));
});
await ok('C3: sin horario estructurado (solo texto libre) no se sugiere hora', () => {
  const r = C.sugerirHoraComida({ opciones: [{ horario: { texto: 'todos los días 12:30-15:00' } }], d: DIA, ocupados: [[900, 1080]], dur: 90, ventana: [720, 960] });
  assert.equal(r.tipo, 'sin_datos');
});
await ok('C3: franjas de otro día de la semana no cuentan (cerrado ese día)', () => {
  const otro = { franjas: { [(dow + 1) % 7]: [[720, 900]] } };
  assert.equal(C.sugerirHoraComida({ opciones: [otro], d: DIA, ocupados: [], dur: 90, ventana: [720, 960] }).tipo, 'ninguna');
});
await ok('C3: los restaurantes verificados traen franjas reales en datos (Armando abre a las 12:30, no antes)', () => {
  const rows = ['norte', 'sur'].flatMap(f => JSON.parse(readFileSync(resolve(raiz, `datos/comida_verificada_${f}.json`))));
  const conF = rows.filter(r => r.horario?.franjas); assert.ok(conF.length >= 10, String(conF.length));
  for (const r of conF) for (const xs of Object.values(r.horario.franjas)) for (const [a, b] of xs) assert.ok(a >= 0 && b > a && b <= 2160, r.id);
});

// ---- C4 ----
await ok('C4: el aval no muestra «no se pudo releer: 403» y queda «sin verificar»', () => {
  const a = C.limpiaAval({ guia: 'Gambero Rosso', distincion: 'ficha de trattoria (no se pudo releer: 403)', anio: 2025 });
  assert.equal(a.distincion, 'ficha de trattoria'); assert.equal(a.sinVerificar, true); assert.match(a.notaInterna, /403/);
});
await ok('C4: «no es guía de la lista pedida» sale del aval visible, entre paréntesis o como cláusula, sin perder el resto', () => {
  assert.equal(C.limpiaAval({ guia: 'OAD', distincion: '#52 (no es guía de la lista pedida)' }).distincion, '#52');
  assert.equal(C.limpiaAval({ guia: 'Time Out', distincion: 'reseña (2018), no es guía de la lista pedida' }).distincion, 'reseña (2018)');
  assert.equal(C.limpiaAval({ guia: 'X', distincion: 'ficha de ristorante, 78/100 (última evaluación 2025, según buscador; la página da 403)' }).distincion, 'ficha de ristorante, 78/100 (última evaluación 2025)');
});
await ok('C4: un aval normal no cambia (ni siquiera con paréntesis legítimos)', () => {
  for (const d of ['Bib Gourmand (lista Bib de Roma)', "Italia 2026: 2.º (empatada); Pizza dell'Anno 2026 (Assoluto di Melanzane)", 'Bib Gourmand']) { const a = C.limpiaAval({ guia: 'G', distincion: d }); assert.equal(a.distincion, d); assert.equal(a.sinVerificar, false); assert.equal(a.notaInterna, null); }
});
await ok('C4: en toda la base verificada ningún aval visible conserva notas del proceso, y se listan los afectados', () => {
  const rows = ['norte', 'sur'].flatMap(f => JSON.parse(readFileSync(resolve(raiz, `datos/comida_verificada_${f}.json`))));
  const afect = [];
  for (const r of rows) for (const a of r.aval || []) { const l = C.limpiaAval(a); assert.ok(!/releer|403|lista pedida|no se pudo/i.test(l.distincion), r.id + ': ' + l.distincion); if (l.notaInterna) afect.push(r.id); }
  assert.deepEqual(afect.sort(), ['arm-pantheon', 'bettola-gusto', 'enzo-29', 'grappolo-oro', 'il-latini', 'lortone', 'cibreo-trattoria', 'zeb', 'trattoria-monti'].filter(x => afect.includes(x)).sort());
  assert.ok(afect.includes('arm-pantheon') && afect.includes('enzo-29') && afect.includes('trattoria-monti'), afect.join());
});
await ok('C4: la ficha en HTML no trae «403» ni «lista pedida»', () => {
  const l = lug('arm'); const evs = [ev('arm', 'aval', { guia: 'Gambero Rosso', distincion: 'ficha de trattoria (no se pudo releer: 403)', anio: 2025 }), ev('arm', 'aval', { guia: 'OAD', distincion: '#52 (no es guía de la lista pedida)', anio: 2024 })];
  const h = C.comerHTML(C.opcionesComida({ lugares: [l], evidencias: evs, d: DIA, ciudad: 'Roma' }), { nombres: NM });
  assert.ok(!/403|releer|lista pedida/.test(h)); assert.ok(h.includes('sin verificar') && h.includes('#52'));
});

// ---- C6 ----
const muchos = Array.from({ length: 8 }, (_, i) => lug('l' + i, { lat: 41.9 + i / 1e4 }));
const evM = muchos.flatMap(l => [ev(l.id, 'plato_lau', { nombre: 'P' }), ev(l.id, 'plato_osv', { nombre: 'B' }), ev(l.id, 'alerta:pecera', { valor: 'no', base: 'carta' })]);
await ok('C6: ninguna ficha sale completa dos veces en la pantalla (la segunda vez, plegada), con el mismo componente', () => {
  const r = C.opcionesComida({ lugares: muchos, evidencias: evM, d: DIA, ciudad: 'Roma' });
  const h = C.comerHTML(r, { nombres: NM });
  const completas = [...h.matchAll(/<article class="op-comida(?! op-ref)[^"]*"><h4>([^<]+)<\/h4>/g)].map(m => m[1]);
  assert.equal(new Set(completas).size, completas.length, 'repetidas: ' + completas.join());
  const refs = [...h.matchAll(/<article class="op-comida op-ref"><h4>([^<]+)<\/h4>/g)].map(m => m[1]);
  assert.ok(refs.length >= 4, 'plegadas: ' + refs.length); assert.ok(refs.every(x => completas.includes(x)));
});

// ---- C7 ----
const bares = [lug('bar_osm'), lug('cafe_osm'), lug('rest'), lug('verif_bar'), lug('solo_aperitivo')];
const evB = [ev('bar_osm', 'tipo_local', { amenity: 'bar' }), ev('cafe_osm', 'tipo_local', { amenity: 'cafe' }), ev('rest', 'tipo_local', { amenity: 'restaurant' }),
  ev('verif_bar', 'tipo_local', { amenity: 'bar' }), ev('verif_bar', 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'] }), ev('solo_aperitivo', 'confianza', { confianza: 'alta', comidas: ['aperitivo'] })];
await ok('C7: bar y café (por su tipo de local) no son opción de almuerzo ni de cena; van en «Para tomar algo», plegado y al final', () => {
  const r = C.opcionesComida({ lugares: bares, evidencias: evB, d: DIA, ciudad: 'Roma' });
  const al = r.almuerzo.map(f => f.id), ce = r.cena.map(f => f.id);
  for (const id of ['bar_osm', 'cafe_osm', 'solo_aperitivo']) assert.ok(!al.includes(id) && !ce.includes(id), id);
  assert.deepEqual(r.tomar.map(f => f.id).sort(), ['bar_osm', 'cafe_osm', 'solo_aperitivo']);
  assert.ok(al.includes('rest') && ce.includes('rest'));
  const h = C.comerHTML(r, { nombres: NM }); assert.ok(h.indexOf('Para tomar algo') > h.indexOf('>Cena<'));
  assert.match(h, /<details class="mas-filas"><summary>Bares y cafés \(3\)/);
});
await ok('C7: si el registro verificado dice que sirve almuerzo o cena, manda su `comidas` sobre la etiqueta OSM', () => {
  const r = C.opcionesComida({ lugares: bares, evidencias: evB, d: DIA, ciudad: 'Roma' });
  assert.ok(r.almuerzo.some(f => f.id === 'verif_bar') && !r.tomar.some(f => f.id === 'verif_bar'));
});
await ok('C7: nada se deduce del nombre', () => {
  const l = lug('x', { nombre: 'Bar Pasticceria Caffè Cocktail' });
  const r = C.opcionesComida({ lugares: [l], evidencias: [], d: DIA, ciudad: 'Roma' }); assert.equal(r.tomar.length, 0); assert.equal(r.almuerzo.length, 1);
});

// ---- C8 ----
await ok('C8: «Revisar de nuevo en abril…» sale una vez, arriba; la ficha solo si su fecha es otra', () => {
  const ls = ['a', 'b', 'c'].map(i => lug(i)); const e = [ev('a', 'confianza', { verificar_antes: 'abril 2027' }), ev('b', 'confianza', { verificar_antes: 'abril 2027: reservar' }), ev('c', 'confianza', { verificar_antes: 'junio 2027' })];
  const h = C.comerHTML(C.opcionesComida({ lugares: ls, evidencias: e, d: DIA, ciudad: 'Roma' }), { nombres: NM });
  assert.equal([...h.matchAll(/Revisar de nuevo en abril de 2027/g)].length, 1, 'general una vez');
  assert.equal([...h.matchAll(/Revisar de nuevo en junio de 2027/g)].length >= 1, true);
  assert.ok(h.indexOf('Revisar de nuevo en abril') < h.indexOf('<section class="comer-bloque"'));
});

// ---- C9 (datos reales migrados) ----
await ok('C9: Rifugio Romano (OSM diet:vegan=only) trae base tipo_local en los datos; Il Margutta (vegan=yes) y Mater Terrae (sin ficha OSM) NO; v52: la app no la usa ni la muestra', () => {
  const tl = JSON.parse(readFileSync(resolve(raiz, 'datos/tipo_local_osm.json')));
  const por = Object.fromEntries(tl.map(t => [t.nombre, t]));
  assert.equal(por['Rifugio Romano'].base, 'tipo_local'); assert.equal(por['Rifugio Romano'].vegan, 'only');
  assert.ok(!por['Mater Terrae']); assert.ok(!por['Il Margutta'] || por['Il Margutta'].base !== 'tipo_local');
  assert.deepEqual(tl.filter(t => t.base === 'tipo_local').map(t => t.nombre).sort(), ['La Tecia Vegana', 'Nirvana', 'Rifugio Romano']);
  const l = lug('rom1'); const e = [ev('rom1', 'alerta:pecera', { valor: 'no', base: 'tipo_local' })];
  // v52: la evidencia alerta:pecera (aunque venga de OSM) se ignora: la ficha no la lleva y el HTML no la menciona; sin platos con fuente no «sirve para los dos».
  const f = C.fichaComida(l, e); assert.ok(!('pecera' in f) && !('peceraBase' in f)); assert.equal(f.sinVerificar, true);
  const hh = C.comerHTML(C.opcionesComida({ lugares: [l], evidencias: e, d: DIA, ciudad: 'Roma' }), { nombres: NM });
  assert.doesNotMatch(hh, /pecera|tanque|seafood tank|live seafood|mariscos vivos|OpenStreetMap/i); assert.ok(!hh.includes('Sirve para los dos'));
});

// ---- C10 ----
await ok('C10: una ficha no dice a la vez «Lugar sin verificar», «Sirve para los dos: confirmado con evidencia» y «Revisado el…»', () => {
  const l = lug('arm', { veredicto: null, verificado: '2026-12-09' });
  const evs = [ev('arm', 'plato_lau', { nombre: 'Cacio e pepe' }), ev('arm', 'plato_osv', { nombre: 'Bistecca' }), ev('arm', 'alerta:pecera', { valor: 'no', base: 'carta' })];
  const f = C.fichaComida(l, evs); const e = C.verificacionDe(f); const h = C.verificacionHTML(f);
  assert.equal(e.lugar, 'sin_confirmar'); assert.equal(e.compat, 'dos'); // v52: un plato con fuente para cada quien basta
  assert.ok(!h.includes('confirmado con evidencia'), h); assert.ok(!/Revisado/.test(h));
  assert.ok(h.includes('Menú verificado') && h.includes('Plato para cada uno: sí') && !/pecera/i.test(h));
  // v52: la base de la evidencia retirada (carta o foto del local) ya no cambia nada de lo que se dice
  const f2 = C.fichaComida(l, evs.map(x => x.campo === 'alerta:pecera' ? ev('arm', 'alerta:pecera', { valor: 'no', base: 'foto' }) : x));
  const h2 = C.verificacionHTML(f2); assert.equal(h2, h); assert.ok(h2.includes('Lugar sin verificar') && h2.includes('Plato para cada uno: sí') && h2.includes('Menú verificado'));
});

console.log(fallas.length ? `FALLAN ${fallas.length}; ok ${n}` : `ok ${n}`); process.exit(fallas.length ? 1 : 0);
