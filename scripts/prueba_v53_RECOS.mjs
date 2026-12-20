// v53 · paquete RECOS: horarios estructurados (COMER-01), puntaje en dos partes (COMER-03), mismas recomendaciones en los dos idiomas (COMER-05),
// sucursales (COMER-06), cancelar búsquedas (COMER-09), apóstrofo (COMER-15), apertura de venta honesta (PEND-04) y cierres semanales públicos (DAT-05).
// Uso: node scripts/prueba_v53_RECOS.mjs  (sale con código distinto de 0 si algo falla)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const H0 = await import('../web/hoteles.js'), R = await import('../web/recos.js'), G = await import('../web/reglas.js'), LC = await import('../web/lugares_cliente.js'), RL = await import('../web/reservas_logica.js'), P = await import('../web/datos_publicos.js');
G.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); // lun 3 ... dom 9
Object.assign(G.NOMBRES, { osv: 'Teo', lau: 'Mia' });
const RECOS = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8'));
const por = id => RECOS.find(r => r.id === id);
let n = 0, fallas = 0; const ok = (nombre, f) => { try { const x = f(); if (x && x.then) throw new Error('usa okA'); n++; console.log('  ✓', nombre); } catch (e) { fallas++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0]); } };
const okA = async (nombre, f) => { try { await f(); n++; console.log('  ✓', nombre); } catch (e) { fallas++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0]); } };

console.log('COMER-01 · horario estructurado');
G.setIdioma('es');
ok('hay 28 o más recomendaciones con horario (antes 2) y 15 con consulta del 2026-12-12', () => {
  assert.ok(RECOS.filter(r => r.horario).length >= 28);
  assert.equal(RECOS.filter(r => r.horario_fecha === '2026-12-12').length, 15);
});
ok('Museo del Cristallo: el domingo 9 solo cabe de 14:00 a 19:00 y el lunes 3 está cerrado (por cierra)', () => {
  assert.deepEqual(R.franjasHorarioReco(por('museo-cristallo-colle'), 9), [[840, 1140]]);
  assert.ok(R.cerradoEseDia(por('museo-cristallo-colle'), 3));
});
ok('horario distinto por día: Galileo martes 9:30-13:00, lunes 9:30-18:00; Purgatorio domingo 10-14', () => {
  assert.deepEqual(R.franjasHorarioReco(por('museo-galileo'), 4), [[570, 780]]);
  assert.deepEqual(R.franjasHorarioReco(por('museo-galileo'), 3), [[570, 1080]]);
  assert.deepEqual(R.franjasHorarioReco(por('purgatorio-ad-arco'), 9), [[600, 840]]);
  assert.deepEqual(R.franjasHorarioReco(por('galleria-continua'), 8), [[600, 780], [840, 1140]]);
});
ok('un día que el texto no lista es «no se sabe» (null), no «cerrado»; sin horario también null', () => {
  assert.equal(R.franjasHorarioReco(por('le-murate-mad'), 9), null);
  assert.equal(R.franjasHorarioReco(por('pantheon'), 3), null);
});
ok('todo horario nuevo es legible por el motor al menos un día de los 16 (salvo el bar que cruza la medianoche)', () => {
  for (const r of RECOS.filter(x => x.horario && x.id !== 'sparwasser-pigneto' && x.id !== 'mattatoio-testaccio')) {
    const hay = G.DIAS.some(d => R.franjasHorarioReco(r, d)?.length);
    assert.ok(hay, r.id);
  }
});
ok('se dice fuente y fecha de consulta en la ficha; sin fuente comprobada no es firme', () => {
  const f = R.fichaHTML(por('museo-galileo'), 3, 'es');
  assert.match(f, /Horario: Lun, mié-dom 9:30-18:00; mar 9:30-13:00 <small>\(según museogalileo\.it, consultado el 12 dic 2026\)/);
  const c = R.fichaHTML(por('museo-cristallo-colle'), 3, 'es');
  assert.match(c, /Las fuentes no coinciden en el horario/); assert.match(c, /consultado el 12 dic 2026/);
  assert.doesNotMatch(c, /Reabierto y verificado/);
});
ok('lo que dice la app: «Agregar al día» avisa que el horario no está comprobado y «Hueco libre» lo marca', () => {
  const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
  assert.match(app, /const sinHorario = franjasReco\(r, DIA\) === null/);
  assert.match(app, /El horario no está comprobado: confirma que esté abierto a esa hora antes de ir\./);
  assert.match(app, /\(su horario no está comprobado\)/);
});

console.log('COMER-03 · puntaje');
ok('mismos pesos y mismo orden; gusto 70 % y logística 30 %; la nota no cambia', () => {
  assert.deepEqual(R.PESOS, { fit_lau: 25, fit_osv: 25, singularidad: 20, esfuerzo: 10, foto: 10, mayo_2027: 10 });
  const c = { fit_lau: 3, fit_osv: 3, singularidad: 2, esfuerzo: 1, foto: 3, mayo_2027: 2 };
  assert.equal(R.notaTotal(c), 2.5);
  const d = R.desglosePuntaje(c); assert.deepEqual([d.gusto.peso, d.logistica.peso], [70, 30]); assert.equal(d.gusto.nota, 2.7); assert.equal(d.logistica.nota, 2);
  assert.equal(R.desglosePuntaje({ fit_lau: 3 }), null);
});
ok('la ficha se llama «Puntaje de la ficha» / «Card score» y muestra gusto y logística', () => {
  const r = { ...por('quartiere-coppede'), criterios: { fit_lau: 3, fit_osv: 3, singularidad: 2, esfuerzo: 1, foto: 3, mayo_2027: 2, total: 2.5 } };
  G.setIdioma('es'); let h = R.fichaHTML(r, 3, 'es'); assert.match(h, /Puntaje de la ficha 2\.5\/3/); assert.match(h, /Gusto 2\.7\/3 \(70 %\) · Logística 2\.0\/3 \(30 %\)/); assert.doesNotMatch(h, /afinidad con ustedes/);
  G.setIdioma('en'); h = R.fichaHTML(r, 3, 'en'); assert.match(h, /Card score 2\.5\/3/); assert.match(h, /Taste 2\.7\/3 \(70 %\) · Logistics 2\.0\/3 \(30 %\)/); G.setIdioma('es');
});
ok('COMER-12: un criterio fuera de 0-3 se acota', () => { assert.equal(R.notaTotal({ fit_lau: 7, fit_osv: 3, singularidad: 3, esfuerzo: 3, foto: 3, mayo_2027: 3 }), 3); assert.equal(R.notaTotal({ fit_lau: -1, fit_osv: 0, singularidad: 0, esfuerzo: 0, foto: 0, mayo_2027: 0 }), 0); });

console.log('COMER-05 · mismas recomendaciones en los dos idiomas');
ok('el plan trae «Panteón, Navona y Trevi» / «Pantheon, Navona and Trevi»: con los dos textos el resultado es igual en es y en en', () => {
  const lista = [por('pantheon'), por('capuchin-crypt')], plan = ['Panteón, Navona y Trevi', 'Pantheon, Navona and Trevi'];
  const nombres = h => [...h.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m => m[1]).sort();
  G.setIdioma('es'); const es = nombres(R.recosHTML('Roma', 'osv', 'Mia', plan, { osv: 'Teo', lau: 'Mia' }, 3, lista));
  G.setIdioma('en'); const en = nombres(R.recosHTML('Roma', 'osv', 'Mia', plan, { osv: 'Teo', lau: 'Mia' }, 3, lista)); G.setIdioma('es');
  assert.deepEqual(es, en); assert.ok(!es.includes('Pantheon'), 'ya está en el plan de ese día');
});
ok('por id del lugar: «id:pantheon» en el plan lo oculta; otro día sin él, sigue saliendo', () => {
  const lista = [por('pantheon')], nom = { osv: 'Teo', lau: 'Mia' };
  assert.doesNotMatch(R.recosHTML('Roma', 'osv', 'Mia', ['id:pantheon'], nom, 3, lista), /<h3>/);
  assert.match(R.recosHTML('Roma', 'osv', 'Mia', [], nom, 4, lista), /<h3>Pantheon<\/h3>/);
});
ok('app.js pasa solo el plan de ESTE día y ambos idiomas', () => { assert.match(readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'), /vivos\(E\.plan\)\.filter\(p => p\.d === DIA\)\.flatMap\(p => \[p\.txt, p\.txt_en,/); });

console.log('COMER-06/09/15 · buscador');
const feat = (id, nombre, lng, lat) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { name: nombre, osm_type: 'N', osm_id: id, city: 'Roma', countrycode: 'IT', osm_key: 'amenity' } });
ok('dos sucursales con el mismo nombre y ciudad a 7 km se conservan; la misma a 30 m se agrupa', () => {
  assert.equal(LC.dePhoton({ features: [feat(1, 'Pizzeria Roma', 12.50, 41.90), feat(2, 'Pizzeria Roma', 12.58, 41.93)] }).length, 2);
  assert.equal(LC.dePhoton({ features: [feat(1, 'Pizzeria Roma', 12.5000, 41.9000), feat(2, 'Pizzeria Roma', 12.5002, 41.9001)] }).length, 1);
  assert.equal(LC.dePhoton({ features: [feat(1, 'Pizzeria Roma', 12.5, 41.9), feat(1, 'Pizzeria Roma', 12.5, 41.9)] }).length, 1);
});
ok('COMER-15: «Sant’Eustachio» y «Sant Eustachio» a pocos metros son el mismo sitio', () => {
  assert.equal(LC.mismoSitio({ nombre: 'Sant’Eustachio', lat: 41.8984, lng: 12.4753 }, { nombre: 'Sant Eustachio', lat: 41.89842, lng: 12.47531 }), true);
});
await okA('COMER-09: buscarPhoton pasa una señal que se cancela con la búsqueda siguiente', async () => {
  const ac = new AbortController(); let vista = null;
  const pedir = (u, i) => { vista = i.signal; return new Promise((res, rej) => i.signal.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError')))); };
  const p = LC.buscarPhoton({ texto: 'pizza', pedir, signal: ac.signal, plazoMs: 5000 });
  ac.abort(); await assert.rejects(p); assert.ok(vista && vista.aborted);
  const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
  assert.match(app, /BUSQ\.ac\?\.abort\(\); const ac = BUSQ\.ac = new AbortController\(\)/); assert.match(app, /signal: ac\.signal/);
});

console.log('PEND-04 · apertura de venta');
ok('enlaceDeSede dice si la fecha es calculada (habitual) o fija', () => {
  assert.equal(RL.enlaceDeSede({ id: 'a', estado: 'oficial', venta_desde: '2026-12-01' }, { d: 4 }).venta_calculada, false);
  assert.equal(RL.enlaceDeSede({ id: 'b', estado: 'parcial', venta_dias_antes: 60 }, { d: 10 }).venta_calculada, true);
  assert.equal(RL.enlaceDeSede({ id: 'c', estado: 'parcial' }, { d: 10 }).venta_calculada, false);
});
ok('la pantalla ya no afirma «Ya está a la venta» ni «Detectado por la sede»', () => {
  const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /'Ya está a la venta'|'Tickets are on sale now'|'Detectado por la sede'|'Detected from the official site'/);
  assert.match(app, /Según lo consultado el \$\{c\}/); assert.match(app, /Coincide por nombre con una sede de entradas/);
});

console.log('PEND-03 · huéspedes');
ok('el selector llega a 4 y el aviso de 5 o más dice el motivo real', () => {
  const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
  assert.match(app, /\[1, 2, 3, 4\]\.map\(n => `<option value="\$\{n\}" \$\{n === 2/); assert.doesNotMatch(app, /\[1, 2, 3, 4, 5, 6\]\.map\(n => `<option/);
  const H = H0; assert.equal(H.enlacesHotel({ ciudad: 'Firenze', entrada: '2032-05-07', salida: '2032-05-10', adultos: 5 }).motivo, 'bad_adults');
});

console.log('DAT-05 · cierres semanales de sedes');
ok('las sedes con cierre semanal traen horario {dia: null} y reglas.abre() lo entiende', () => {
  const s = id => P.ENTRADAS.sedes.find(x => x.id === id);
  assert.deepEqual(s('maxxi').horario, { lun: null }); assert.deepEqual(s('novecento').horario, { jue: null }); assert.deepEqual(s('mann').horario, { mar: null });
  assert.equal(G.abre(s('novecento'), 6, '12:00'), false, 'jueves 6 de mayo de 2032'); // lun 3 -> jue 6
  assert.equal(G.abre(s('novecento'), 7, '12:00'), null, 'viernes: no se sabe, no se inventa');
  assert.equal(G.abre(s('maxxi'), 3, '12:00'), false);
});

console.log(`\n${n} bien, ${fallas} mal`); process.exit(fallas ? 1 : 0);
