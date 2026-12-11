// Ola 5 · remates: lógica pura. Uso: node scripts/prueba_ola5_remates.mjs → «ok N comprobaciones».
import assert from 'node:assert/strict';
import { evaluar, instante } from '../web/motor/margen.js';
import { veredicto } from '../web/margen_ui.js';
import { setIdioma, reservadoDAlMover, NOMBRES } from '../web/reglas.js';
import { recosHTML, cierraTexto, nombreReco } from '../web/recos.js';
import { readFileSync } from 'node:fs';
Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' });
const RECOS = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8'));
const CIUDADES = [['Roma', 'osv'], ['Nápoles', 'lau'], ['Florencia', 'osv'], ['Venecia', 'lau'], ['Siena', 'osv'], ['Pompeya', 'lau']];
const html = id => CIUDADES.map(([c, y]) => recosHTML(c, y, 'Mia', [], { osv: 'Teo', lau: 'Mia' }, 4, RECOS)).join('');
const tarjeta = (h, id) => { const i = h.indexOf(`data-reco="${id}"`); return i < 0 ? '' : h.slice(Math.max(0, h.lastIndexOf('<article', i)), h.indexOf('</article>', i)); };
let n = 0;
const ok = (id, f) => { try { f(); n++; console.log('  ok', id); } catch (e) { console.error('FALLA', id, '\n', e.stack); process.exit(1); } };
const D = 5, t = h => instante({ d: D, h });
const actor = (id, h) => ({ id, nombre: id === 'A' ? 'Teo' : 'Mia', llegada: { d: D, h }, modo: 'continuo', evidencia: 'verificada' });
const ctx = T => ({ zona: 'Europe/Rome', actores: [actor('A', '19:45'), actor('B', '20:00')], encuentro: null, reserva: { R: { d: D, h: '20:30' }, nombre: 'Cena', T, colchon: 10 } });
const res = T => evaluar(ctx(T)).compromisos.find(c => c.id === 'reserva');

ok('P1 ruta real de 20 min: el límite baja 2 min (colchón mínimo)', () => {
  assert.equal(res({ min: 20, fuente: 'ruta' }).limite, t('20:30') - 22 - 10);
});
ok('P1 ruta real de 40 min: el colchón es el 10 % (4 min)', () => {
  assert.equal(res({ min: 40, fuente: 'ruta' }).limite, t('20:30') - 44 - 10);
});
ok('P1 ruta real de 5 min: el colchón es de 2 min, no de 0,5', () => {
  assert.equal(res({ min: 5, fuente: 'ruta' }).limite, t('20:30') - 7 - 10);
});
ok('P1 un tiempo dado por el viajero no se ensancha', () => {
  assert.equal(res({ min: 20, fuente: 'dado' }).limite, t('20:30') - 20 - 10);
});
ok('P1 el estimado (capa 0) sigue con su ensanche de siempre', () => {
  const c = res({ min: 20, fuente: 'estimado' });
  assert.equal(c.tramo.lo, 16); assert.equal(c.tramo.hi, 33);
});
ok('P1 el veredicto con ruta real escribe el supuesto del colchón, en es y en en', () => {
  const e = { zona: 'Europe/Rome', ciudad: 'Roma', actores: [{ id: 'A', nombre: 'Teo', modo: 'continuo', evidencia: 'verificada', listo: { d: D, h: '19:00' }, tramo: { min: 20, fuente: 'ruta', modo: 'walking' } }, actor('B', '19:50')],
    encuentro: { id: 'e', h: { d: D, h: '20:00' }, nombre: 'Cena', tipo: 'ancla_dura', tolerancia: 0, anticipacion: 0, tolerancia_fuente: 'dato' } };
  for (const [id, re] of [['en', /real route.*\+2 min/i], ['es', /ruta real.*\+2 min/i]]) {
    setIdioma(id);
    const r = evaluar(e), v = veredicto(r, e, { demoras: {} });
    assert.ok(v.lineas.some(l => l.k === 'supuesto' && re.test(l.texto)), id + ': ' + JSON.stringify(v.lineas));
  }
  setIdioma('es');
});
ok('P2 reservadoDAlMover: con reserva y otro día guarda el día original', () => {
  assert.equal(reservadoDAlMover({ d: 4, reservado: 'sí' }, 6), 4);
  assert.equal(reservadoDAlMover({ d: 6, reservado: 'ABC', reservado_d: 4 }, 7), 4);
});
ok('P2 reservadoDAlMover: volver al día de la reserva, sin reserva o mismo día da null', () => {
  assert.equal(reservadoDAlMover({ d: 6, reservado: 'sí', reservado_d: 4 }, 4), null);
  assert.equal(reservadoDAlMover({ d: 4, reservado: null }, 6), null);
  assert.equal(reservadoDAlMover({ d: 4, reservado: 'sí' }, 4), null);
  assert.equal(reservadoDAlMover({}, 6), null);
});
ok('P3 Fallani: no dice «closed Sunday not listed» ni «cierra: domingo no listado», y dice que no publica horario', () => {
  const f = RECOS.find(r => r.id === 'fallani-venezia');
  setIdioma('en'); const en = tarjeta(html(), 'fallani-venezia').replace(/<[^>]+>/g, ' ');
  setIdioma('es'); const es = tarjeta(html(), 'fallani-venezia').replace(/<[^>]+>/g, ' ');
  assert.ok(en, 'tarjeta en'); assert.ok(!/closed[^·]*not listed/i.test(en), en); assert.ok(/Sunday: no hours published/.test(en), en); assert.ok(!/closed Sunday/i.test(en));
  assert.ok(!/cierra:[^·]*no listado/i.test(es), es); assert.ok(/Domingo: sin horario publicado/.test(es), es); assert.ok(!/cierra: domingo/i.test(es));
  assert.equal(f.cierra, null);
});
ok('P3 ninguna de las 55 arma una frase de cierre rota (sin «not listed», sin «closed» delante de una frase que no es día)', () => {
  for (const idioma of ['en', 'es']) {
    setIdioma(idioma); const h = html();
    for (const r of RECOS.filter(r => r.cierra || r.cierra_txt)) {
      const t = tarjeta(h, r.id); if (!t) continue; const meta = t.replace(/<[^>]+>/g, ' ');
      assert.ok(!/(closed|cierra:)[^·]*(not listed|no listado)|undefined|null/.test(meta), r.id + ' ' + idioma + ': ' + meta.slice(0, 200));
    }
  }
  setIdioma('es');
});
ok('P4 nombres: ningún nombre_en ni nombre en inglés lleva palabras en español; nombre se conserva igual', () => {
  const ESPN = /\((?:[^)]*\b(encuadernación|librería|café y|taller|serigrafía|clase de|voga|viernes|subida)\b)|históricos| y Piazza/i;
  const con = RECOS.filter(r => r.nombre_en);
  assert.ok(con.length >= 6, 'nombre_en en ' + con.length);
  for (const r of con) assert.ok(!ESPN.test(r.nombre_en), r.id + ': ' + r.nombre_en);
  for (const id of ['ateliergk', 'todo-modo-firenze', 'fallani-venezia', 'garbatella-lotti', 'row-venice', 'cupola-brunelleschi', 'mercato-produttori-lizza-viernes']) assert.ok(RECOS.find(r => r.id === id)?.nombre_en, 'falta nombre_en en ' + id);
  setIdioma('en'); assert.equal(nombreReco({ nombre: 'A (taller)', nombre_en: 'A (workshop)' }), 'A (workshop)'); assert.equal(nombreReco({ nombre: 'Pantheon' }), 'Pantheon');
  setIdioma('es'); assert.equal(nombreReco({ nombre: 'A (taller)', nombre_en: 'A (workshop)' }), 'A (taller)');
});
ok('P4 en EN las tarjetas muestran nombre_en y en ES el nombre de siempre', () => {
  setIdioma('en'); const en = html(); setIdioma('es'); const es = html();
  for (const r of RECOS.filter(r => r.nombre_en)) {
    const te = tarjeta(en, r.id), ts = tarjeta(es, r.id); if (!te) continue;
    assert.ok(te.includes(`<h3>${r.nombre_en.replace(/&/g, '&amp;')}</h3>`) && !te.includes(r.nombre + '</h3>'), r.id + ' en');
    assert.ok(ts.includes(`<h3>${r.nombre.replace(/&/g, '&amp;')}</h3>`), r.id + ' es');
  }
});
console.log(`ok ${n} comprobaciones`);
