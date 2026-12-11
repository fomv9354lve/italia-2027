// Road to 9.0 · o_moverse_recos (Node): Q08, C05.1, C05.2 (datos de transporte) y P01.2, P01.3 (recomendaciones).
// Correr: node scripts/prueba_p9_moverse_recos.mjs
process.env.TZ = 'America/Toronto';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const { setIdioma } = await import('../web/reglas.js');
const R = await import('../web/recos.js');
const T = JSON.parse(readFileSync(new URL('../datos/transporte_oficial.json', import.meta.url), 'utf8'));
const RECOS = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8'));
let n = 0; const ok = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };
const SIETE = ['Roma', 'Nápoles', 'Pompeya', 'Florencia', 'Siena', 'San Gimignano', 'Venecia'];

ok('C05.1: los siete destinos tienen guía breve y resumen en es y en', () => {
  for (const c of SIETE) {
    const d = T.ciudades[c]; assert.ok(d, c); assert.ok(d.breve?.length >= 1, c + ' sin guía breve');
    assert.ok(d.resumen?.es && d.resumen?.en, c + ' sin resumen');
    for (const r of d.breve) { assert.ok(r.es && r.en && r.k?.es && r.k?.en, c + ' fila sin textos'); assert.match(r.url, /^https:\/\//, c + ' fila sin enlace de acción'); assert.ok(r.accion?.es && r.accion?.en, c + ' fila sin etiqueta de acción'); }
  }
});
ok('C05.1: ningún renglón de la guía se repite entre ciudades', () => {
  for (const idi of ['es', 'en']) { const t = SIETE.flatMap(c => [T.ciudades[c].resumen[idi], ...T.ciudades[c].breve.map(r => r[idi])]); assert.equal(new Set(t).size, t.length); }
});
ok('C05.1: las ciudades con aeropuerto lo traen en la guía', () => {
  for (const c of ['Roma', 'Nápoles', 'Florencia', 'Venecia']) assert.ok(T.ciudades[c].breve.some(r => r.k.es === 'Aeropuerto'), c);
});
ok('Q08/C05.2: cada tarifa dice para quién vale, su unidad y su vigencia (o que está sin confirmar)', () => {
  let nt = 0;
  for (const c of SIETE) {
    const bs = [...(T.ciudades[c].transporte_publico?.boletos || []), ...(T.ciudades[c].guia?.precio ? [T.ciudades[c].guia.precio] : [])];
    for (const b of bs) { nt++; assert.ok(b.para?.es && b.para?.en, c + ' tarifa sin «para quién»: ' + (b.tipo || b.es)); assert.ok(b.unidad?.es && b.unidad?.en, c + ' sin unidad'); assert.ok(b.vigente_desde || b.tarifa_vigencia || b.estado === 'sin_confirmar', c + ' sin vigencia ni estado: ' + (b.tipo || b.es)); }
  }
  assert.ok(nt >= 20, 'tarifas revisadas: ' + nt);
});
ok('Q08: sin confirmar no lleva cifra firme: Florencia y Pompeya dicen cuándo se intentó y por qué', () => {
  for (const b of [...T.ciudades.Florencia.transporte_publico.boletos, T.ciudades.Pompeya.guia.precio]) { assert.equal(b.estado, 'sin_confirmar'); assert.match(b.intento, /^2026-12-10$/); }
  for (const b of T.ciudades.Florencia.transporte_publico.boletos) assert.ok(b.motivo?.es && b.motivo?.en);
  assert.equal(T.ciudades.Pompeya.guia.precio.eur, undefined);
});
ok('Q08/T08: la tarifa de 1.50 de Venecia de red completa es solo para titulares de Venezia Unica y la de visitante va aparte', () => {
  const bs = T.ciudades.Venecia.transporte_publico.boletos, t = bs.find(b => b.solo_titulares);
  assert.ok(t && t.eur === 1.5 && /Venezia Unica/.test(t.para.es) && /No es para visitantes/.test(t.para.es) && /Not for visitors/.test(t.para.en));
  const v = bs.find(b => b.eur === 9.5); assert.ok(/Cualquier viajero/.test(v.para.es));
  const bus = bs.find(b => b.eur === 1.5 && !b.solo_titulares); assert.ok(/no vaporetto/.test(bus.para.es));
});
ok('C05.2: las cifras de la guía breve coinciden con las del detalle', () => {
  const eur = (c, i) => T.ciudades[c].transporte_publico.boletos[i].eur;
  assert.match(T.ciudades.Roma.breve[0].es, new RegExp(eur('Roma', 0).toFixed(2))); assert.match(T.ciudades['Nápoles'].breve[0].es, new RegExp(eur('Nápoles', 0).toFixed(2)));
  assert.match(T.ciudades['San Gimignano'].breve[0].es, new RegExp(T.ciudades['San Gimignano'].guia.precio.eur.toFixed(2)));
});

// P01.2
const mat = RECOS.find(r => r.id === 'mattatoio-testaccio'), fan = RECOS.find(r => r.id === 'fanfulla-5a');
ok('P01.2: Mattatoio trae horario con estado contradictorio y no se afirma abierto', () => {
  assert.equal(mat.horario_estado, 'conflicto'); assert.ok(mat.horario.es && mat.horario.en); assert.notEqual(mat.abierto_mayo_2027, true); assert.equal(mat.abierto_mayo_2027, 'unknown');
  for (const idi of ['es', 'en']) { const h = R.horarioInfo(mat, idi); assert.equal(h.conflicto, true); assert.equal(h.firme, false); }
  setIdioma('es'); assert.match(R.fichaHTML(mat, 4, 'es'), /Las fuentes no coinciden en el horario/);
  setIdioma('en'); assert.match(R.fichaHTML(mat, 4, 'en'), /Sources disagree on the hours/); setIdioma('es');
  assert.equal(R.estadoDatos(mat, 'es').verificado?.fecha, '2026-12-09');
});
ok('P01.2: inscripción ARCI se distingue de un boleto y no lleva aviso de fraude', () => {
  assert.equal(fan.compra_oficial.tipo, 'membresia'); const c = R.compraOficial(fan, 'es'); assert.equal(c.tipo, 'membresia'); assert.equal(c.aviso, '');
  setIdioma('es'); const h = R.fichaHTML(fan, 4, 'es'); assert.match(h, /Inscripción ARCI \(no es boleto\)/); assert.doesNotMatch(h, /Compra oficial|revendedores|falso|ficha-aviso/);
  setIdioma('en'); assert.match(R.fichaHTML(fan, 4, 'en'), /ARCI membership \(not a ticket\)/); setIdioma('es');
});
ok('P01.2: ninguna ficha repite una alerta de fraude general; el aviso solo sale si la ficha trae el suyo', () => {
  for (const r of RECOS) { const c = R.compraOficial(r, 'es'); if (!c) continue; assert.equal(c.aviso, ''); assert.equal(c.tipo, r.id === 'fanfulla-5a' ? 'membresia' : 'boleto'); }
  const h = R.fichaHTML({ id: 'x', criterios: { fit_lau: 1, fit_osv: 1, singularidad: 1, esfuerzo: 1, foto: 1, mayo_2027: 1 }, compra_oficial: { url: 'https://a.it', aviso: { es: 'Ojo con X', en: 'Beware of X' } } }, 4, 'es'); assert.match(h, /Ojo con X/);
});

// P01.3
ok('P01.3: nota ponderada 25/25/20/10/10/10, suma 100 y seis dimensiones visibles', () => {
  assert.deepEqual(R.PESOS, { fit_lau: 25, fit_osv: 25, singularidad: 20, esfuerzo: 10, foto: 10, mayo_2027: 10 }); assert.equal(Object.values(R.PESOS).reduce((a, b) => a + b), 100);
  for (const r of RECOS) { const p = R.puntajes(r); assert.equal(p.length, 6, r.id); assert.equal(p.reduce((a, x) => a + x.peso, 0), 100); }
});
ok('P01.3: redondeo determinista, un decimal, la mitad sube', () => {
  const c = (a, b, s, e, f, m) => ({ fit_lau: a, fit_osv: b, singularidad: s, esfuerzo: e, foto: f, mayo_2027: m });
  assert.equal(R.notaTotal(c(3, 3, 3, 3, 3, 3)), 3); assert.equal(R.notaTotal(c(1, 1, 1, 1, 1, 1)), 1);
  assert.equal(R.notaTotal(c(2, 3, 3, 1, 2, 2)), 2.4); // 2.35 sube a 2.4
  assert.equal(R.notaTotal(c(2, 3, 2, 2, 2, 1)), 2.2); // 2.15 sube a 2.2
  assert.equal(R.notaTotal(c(1, 1, 1, 1, 1, 2)), 1.1); // 1.10 exacto
  let medios = 0; for (const r of RECOS) { const x = r.criterios, s = Object.entries(R.PESOS).reduce((a, [k, w]) => a + w * x[k], 0); if (s % 10 === 5) { medios++; assert.equal(R.notaTotal(x), (Math.floor(s / 10) + 1) / 10); } assert.equal(R.notaTotal(x), R.notaTotal({ ...x })); }
  assert.ok(medios > 0, 'hay sumas en .5: ' + medios);
});
ok('P01.3: el redondeo se dice en pantalla (es y en)', () => {
  const r = RECOS.find(x => x.criterios); setIdioma('es'); const a = R.fichaHTML(r, 4, 'es'); setIdioma('en'); const b = R.fichaHTML(r, 4, 'en'); setIdioma('es'); assert.match(a, /la mitad sube/); assert.match(b, /a half rounds up/);
});
console.log(`ok ${n} pruebas`);
