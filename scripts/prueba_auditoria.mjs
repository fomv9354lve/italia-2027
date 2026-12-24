// Pruebas de la auditoría del 9-dic (docs/AUDITORIA_2026-12-09.md). Correr: node scripts/prueba_auditoria.mjs
process.env.TZ = 'America/Toronto'; // A4: zona al oeste de UTC, donde fallaba
const { aEur, saldo, fechaTxt, fechaCal, resultado, cierraDia, abre, estadoVerificacion, revisar, aTi, setIdioma } = await import('../web/reglas.js');
const { bi, lineaPara, recosHTML, fichaHTML, compraOficial, fechaCorta, cerradoEseDia, puntajes } = await import('../web/recos.js');
import assert from 'node:assert';
// Los nombres ya no viven en web/ (salen de miembros tras el login): la prueba los pone como lo haría la app.
{ const { NOMBRES } = await import('../web/reglas.js'); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); }
{ const { configurarFechas } = await import('../web/reglas.js'); configurarFechas({ inicio: '2029-09-03', fin: '2029-09-18' }); }
import { readFileSync as _rf } from 'node:fs'; const require_fs = () => ({ readFileSync: _rf });
let n = 0; const ok = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };

console.log('C2 saldo con otras monedas');
const TC = { r: { EUR: 1, MXN: 20.5, CAD: 1.5, USD: 1.08 } };
ok('EUR pasa igual', () => assert.equal(aEur({ monto: 30, moneda: 'EUR' }, TC), 30));
ok('MXN usa el TC fijado en el pago (tc_eur), no 20 fijo', () => assert.equal(aEur({ monto: 410, moneda: 'MXN', tc_eur: 20.5 }, TC), 20));
ok('[ola 1 S03] sin tc_eur ni monto_eur NO se recalcula con el TC de hoy: queda pendiente', () => assert.equal(aEur({ monto: 410, moneda: 'MXN' }, TC), null));
ok('CAD ya no se toma como EUR', () => assert.equal(aEur({ monto: 150, moneda: 'CAD', tc_eur: 1.5 }, TC), 100));
ok('monto_eur guardado manda sobre el TC del día', () => assert.equal(aEur({ monto: 150, moneda: 'CAD', monto_eur: 95 }, TC), 95));
ok('sin TC no adivina', () => assert.equal(aEur({ monto: 100, moneda: 'USD' }, null), null));
ok('saldo mezclado', () => {
  const ps = [{ monto: 40, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' },   // lau debe 20
              { monto: 150, moneda: 'CAD', tc_eur: 1.5, pagado_por: 'lau', reparto: 'osv' },    // osv debe 100
              { monto: 999, moneda: 'EUR', pagado_por: 'osv', reparto: null },     // sin repartir: fuera
              { monto: 50, moneda: 'EUR', pagado_por: 'osv', reparto: 'lau', borrado: '2029-09-04' }]; // borrado: fuera
  const r = saldo(ps, TC); assert.equal(r.saldo, -80); assert.equal(r.liquidado, 140); assert.equal(r.gastado, 1139); /* [ola 1 S01] el gasto del viaje incluye lo no repartido */ assert.equal(r.sinTC.length, 0);
});
ok('sin TC el pago queda aparte y se cuenta', () => {
  const r = saldo([{ monto: 100, moneda: 'USD', pagado_por: 'osv', reparto: 'mitad' }, { monto: 10, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' }], null);
  assert.equal(r.saldo, 5); assert.equal(r.sinTC.length, 1);
});

console.log('A4 fechas de calendario');
ok('2027-03-15 es 15 de marzo (en Toronto)', () => { setIdioma('es'); assert.match(fechaTxt('2027-03-15'), /^15 de marzo( de 2027)?$/); setIdioma('en'); assert.match(fechaTxt('2027-03-15'), /^March 15(, 2027)?$/); }); // v57: el año se añade si no es el del viaje ni el actual; aquí lo que se prueba es que no se corra el día
ok('fechaCal no corre el día en ningún día del año', () => { for (const f of ['2027-01-01', '2029-09-03', '2027-12-31']) { const c = fechaCal(f); assert.equal(`${c.y}-${String(c.m + 1).padStart(2, '0')}-${String(c.d).padStart(2, '0')}`, f); } });
ok('un instante con hora sí usa la hora local', () => assert.equal(fechaCal('2026-12-07T02:00:00Z').d, 6));

console.log('A5 votos, dos votantes y 1 a 3 candidatas');
const sl = { id: 's' }; const cd = n => Array.from({ length: n }, (_, i) => ({ slot_id: 's', lugar_id: 'abc'[i] }));
const v = (r, l, x) => ({ slot_id: 's', lugar_id: l, rol: r, valor: x });
const R = (n, vs) => resultado(sl, cd(n), vs, 'lau');
ok('sin votos', () => assert.equal(R(2, []).tipo, 'sin_votos'));
ok('1 cand: ♥ de uno espera al otro', () => assert.deepEqual(R(1, [v('osv', 'a', 'si')]), { tipo: 'esperando', falta: 'lau' }));
ok('1 cand: ♥ de los dos elige', () => assert.deepEqual(R(1, [v('osv', 'a', 'si'), v('lau', 'a', 'si')]), { tipo: 'elegida', lugar_id: 'a' }));
ok('1 cand: ✕ de uno la quita y no queda ninguna', () => assert.equal(R(1, [v('lau', 'a', 'veto')]).tipo, 'ninguna'));
ok('1 cand: ♥ de uno + ✕ del otro = vetada, no «sin votos»', () => { assert.equal(R(1, [v('osv', 'a', 'si'), v('lau', 'a', 'veto')]).tipo, 'ninguna'); assert.equal(R(1, [v('osv', 'a', 'veto'), v('lau', 'a', 'si')]).tipo, 'ninguna'); });
ok('1 cand: doble veto = ninguna, sin empate de cero opciones', () => assert.equal(R(1, [v('osv', 'a', 'veto'), v('lau', 'a', 'veto')]).tipo, 'ninguna'));
ok('2 cands: todas vetadas = ninguna', () => assert.equal(R(2, [v('osv', 'a', 'veto'), v('lau', 'b', 'veto')]).tipo, 'ninguna'));
ok('2 cands: ♥ sobre lo que el otro vetó ya no da empate con una opción', () => { const r = R(2, [v('osv', 'a', 'si'), v('lau', 'a', 'veto'), v('lau', 'b', 'si')]); assert.deepEqual(r, { tipo: 'esperando', falta: 'osv' }); });
// Road to 9 (S03.1): ♥ cruzado sin ninguna coincidencia ya no es empate: queda sin decisión y nadie elige por el otro.
ok('2 cands: ♥ cruzado sin vetos = sin decisión (sin coincidencia), no empate', () => assert.deepEqual(R(2, [v('osv', 'a', 'si'), v('lau', 'b', 'si')]), { tipo: 'sin_decision', motivo: 'sin_coincidencia', opciones: ['a', 'b'] }));
ok('2 cands: ♥ de los dos a una y ✕ a la otra = elegida', () => assert.deepEqual(R(2, [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'veto')]), { tipo: 'elegida', lugar_id: 'a' }));
ok('2 cands: un veto sin ♥ no es empate ni elegida', () => assert.equal(R(2, [v('osv', 'a', 'veto')]).tipo, 'sin_votos'));
ok('3 cands: ♥♥ a una, otra con veto y la tercera sin votos = elegida', () => assert.equal(R(3, [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('lau', 'b', 'veto')]).lugar_id, 'a'));
ok('3 cands: ♥♥ a dos = empate solo entre esas', () => assert.deepEqual(R(3, [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'si'), v('lau', 'b', 'si')]).opciones, ['a', 'b']));
ok('3 cands: un veto saca una del empate doble y queda la otra elegida', () => assert.equal(R(3, [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'si'), v('lau', 'b', 'si'), v('osv', 'a', 'veto')]).lugar_id, 'b'));
ok('3 cands: ♥ cruzado y la tercera vetada = empate sin la vetada', () => assert.deepEqual(R(3, [v('osv', 'a', 'si'), v('lau', 'b', 'si'), v('lau', 'c', 'veto')]).opciones, ['a', 'b']));
ok('3 cands: las tres vetadas = ninguna', () => assert.equal(R(3, [v('osv', 'a', 'veto'), v('osv', 'b', 'veto'), v('lau', 'c', 'veto')]).tipo, 'ninguna'));
ok('3 cands: ♥ de uno solo en una viva espera al otro', () => assert.deepEqual(R(3, [v('lau', 'c', 'si'), v('osv', 'a', 'veto')]), { tipo: 'esperando', falta: 'osv' }));

console.log('A6 «Verificado» solo con evidencia, horario desconocido y día de cierre');
ok('QUEDA sin fuente ni fecha = sin confirmar', () => { assert.equal(estadoVerificacion({ veredicto: 'QUEDA' }), 'SIN_CONFIRMAR'); assert.equal(estadoVerificacion({ veredicto: 'QUEDA', fuente: 'x' }), 'SIN_CONFIRMAR'); assert.equal(estadoVerificacion({ veredicto: 'QUEDA', verificado: '2026-12-01' }), 'SIN_CONFIRMAR'); });
ok('QUEDA con fuente y fecha = verificado', () => assert.equal(estadoVerificacion({ veredicto: 'QUEDA', fuente: 'x', verificado: '2026-12-01' }), 'QUEDA'));
ok('otros veredictos no cambian', () => assert.equal(estadoVerificacion({ veredicto: 'TRAMPA' }), 'TRAMPA'));
ok('cierraDia: lunes, miércoles, primer y último lunes', () => { assert.ok(cierraDia('Mondays', 3)); assert.ok(!cierraDia('Mondays', 4)); assert.ok(cierraDia('lunes', 10)); assert.ok(cierraDia('Wednesdays', 5)); assert.ok(cierraDia('First and last Monday of the month', 3)); assert.ok(!cierraDia('First and last Monday of the month', 10)); assert.ok(!cierraDia(null, 3)); });
const colline = { id: 'col', nombre: 'Colline Emiliane', tipo: 'comida', cierra: 'Mondays' };
ok('Colline Emiliane (cierra lunes, sin horario): abre() es false el lunes 3 y null el martes', () => { assert.equal(abre(colline, 3, '20:00'), false); assert.equal(abre(colline, 4, '20:00'), null); });
const base = { slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], ciudades: {} };
ok('lugar en el plan sin horario = hallazgo horario_desconocido', () => { const H = revisar({ ...base, lugares: [{ id: 'x', nombre: 'Sin horario', tipo: 'comida' }], plan: [{ id: 'p', d: 4, h: '13:00', quien: 'ambos', txt: 'Comida', lugar_id: 'x' }] }, new Date('2026-12-09')); assert.ok(H.some(h => h.regla === 'horario_desconocido' && h.d === 4)); });
ok('Colline el lunes 3 en el plan = hallazgo cerrado', () => { const H = revisar({ ...base, lugares: [colline], plan: [{ id: 'p', d: 3, h: '20:00', quien: 'ambos', txt: 'Cena', lugar_id: 'col' }] }, new Date('2026-12-09')); assert.ok(H.some(h => h.regla === 'cerrado' && h.d === 3)); });
ok('Colline como candidata de una cena ancla el lunes 3 = hallazgo candidata_cerrada', () => { const H = revisar({ ...base, lugares: [colline], slots: [{ id: 's3', d: 3, momento: 'cena', ancla: true, estado: 'abierto' }], candidatas: [{ slot_id: 's3', lugar_id: 'col' }] }, new Date('2026-12-09')); assert.ok(H.some(h => h.regla === 'candidata_cerrada' && h.d === 3)); });

console.log('A7 recomendaciones');
const reco = (o = {}) => ({ id: 'r', nombre: 'Lugar de prueba', ciudad: 'Roma', lat: 1, lng: 1, para: 'ambos', dur_min: 30, cierra: null, nota: null, foto: 'f', foto_autor: 'a', foto_licencia: 'l', foto_pagina: 'p', para_osv: { en: 'Linea para el.', es: 'Linea para el es.' }, para_lau: { en: 'Linea para ella.', es: 'Linea para ella es.' }, ...o });
const NM = { osv: 'Teo', lau: 'Mia' };
ok('él ve para_osv y ella ve para_lau', () => { assert.equal(lineaPara(reco(), 'osv', 'en', NM), 'Linea para el.'); assert.equal(lineaPara(reco(), 'lau', 'en', NM), 'Linea para ella.'); });
ok('nunca habla de quien lee en tercera persona (Teo\'s pick)', () => { const r = reco({ para_osv: { en: 'Empty arches, very surreal; Teo\'s pick, but you will love the photos.', es: 'Arcos vacíos; plan de Teo, pero tú sacas fotos.' } }); assert.equal(lineaPara(r, 'osv', 'en', NM), 'Empty arches, very surreal.'); assert.equal(lineaPara(r, 'osv', 'es', NM), 'Arcos vacíos.'); assert.ok(!/Teo/.test(lineaPara(r, 'osv', 'en', NM))); });
ok('nombrar al otro sí se permite, y usa su nombre completo', () => assert.equal(lineaPara(reco({ para_osv: { en: 'Short visit, and Mia will love it.', es: '' } }), 'osv', 'en', NM), 'Short visit, and Mia will love it.'));
ok('P9: ninguna ficha tiene los textos cruzados (para_osv no nombra a Teo; para_lau no nombra a Mia)', () => {
  const { readFileSync } = require_fs(); const datos = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8')), malas = [];
  for (const r of datos) for (const i of ['en', 'es']) { if (new RegExp('\\b(' + ['Os' + 'v', 'Os' + 'valdo'].join('|') + ')\\b').test(r.para_osv?.[i] || '')) malas.push(r.id + '.para_osv.' + i); if (new RegExp('\\b(' + ['La' + 'u', 'La' + 'ura'].join('|') + ')\\b').test(r.para_lau?.[i] || '')) malas.push(r.id + '.para_lau.' + i); }
  assert.deepEqual(malas, []);
  const c = datos.find(r => r.id === 'eur-palazzo-civilta-italiana'); assert.ok(/Rationalist/.test(c.para_osv.en) && new RegExp('Os' + "v's pick").test(c.para_lau.en));
});
ok('MAXXI cierra lunes: sin «Add to the day» el lunes 3, con él el martes 4', () => {
  const m = reco({ id: 'maxxi', nombre: 'MAXXI', cierra: 'Mondays' });
  const lun = recosHTML('Roma', 'osv', 'Mia', [], NM, 3, [m]), mar = recosHTML('Roma', 'osv', 'Mia', [], NM, 4, [m]);
  assert.ok(!lun.includes('data-reco') && lun.includes('Closed that day')); assert.ok(mar.includes('data-reco') && !mar.includes('Closed that day'));
});
ok('la nota de dudas (precios en conflicto) se muestra en letra chica', () => assert.ok(recosHTML('Roma', 'osv', 'Mia', [], NM, 4, [reco({ nota: 'Price sources conflict (10 to 22)' })]).includes('<small class="reco-nota">Price sources conflict (10 to 22)</small>')));

console.log('A8 aTi solo reescribe frases de reglas');
setIdioma('en');
ok('frase de regla: «waiting for Teo\'s vote» pasa a «for your vote»', () => { assert.equal(aTi({ regla: 'ancla_sin_decidir', txt: 'Dinner, May 3: waiting for Teo\'s vote' }, 'osv'), 'Dinner, May 3: waiting for your vote'); assert.equal(aTi({ regla: 'ancla_sin_decidir', txt: 'Dinner, May 3: tie, Teo decides' }, 'osv'), 'Dinner, May 3: tie, you decide'); });
ok('contenido de la gente no se toca: «Aterriza Teo en Fiumicino»', () => { const t = 'Aterriza Teo en Fiumicino: falta comprar la entrada'; assert.equal(aTi({ regla: 'entrada_sin_reserva', txt: t }, 'osv'), t); assert.ok(!/Aterriza you/.test(aTi({ regla: 'entrada_sin_reserva', txt: t }, 'osv'))); });
ok('tareas y fichas con el nombre tampoco', () => { for (const regla of ['tarea', 'ficha_sin_fuente', 'trampa', 'reencuentro']) { const t = 'Teo: Casa Teo'; assert.equal(aTi({ regla, txt: t }, 'osv'), t); } });
console.log('Ficha técnica de recomendaciones');
setIdioma('es');
const crit = { fit_lau: 3, fit_osv: 2, singularidad: 3, esfuerzo: 1, foto: 3, mayo_2027: 3, total: 2.5 };
ok('puntajes: 6 barras con ancho proporcional a 3', () => { const p = puntajes(reco({ criterios: crit })); assert.equal(p.length, 6); assert.equal(p.find(x => x.k === 'esfuerzo').pct, 33); assert.equal(p[0].pct, 100); assert.deepEqual(puntajes(reco()), []); });
ok('fechaCorta en los dos idiomas y sin fecha válida = vacío', () => { assert.equal(fechaCorta('2026-12-09', 'es'), '9 dic 2026'); assert.equal(fechaCorta('2026-12-09', 'en'), 'Dec 9, 2026'); assert.equal(fechaCorta('xx'), ''); assert.equal(fechaCorta(null), ''); });
ok('compraOficial: URL suelta, objeto, http no seguro y vacío', () => {
  assert.equal(compraOficial(reco({ compra_oficial: 'https://a.it/' }), 'es').url, 'https://a.it/');
  assert.equal(compraOficial(reco({ compra_oficial: 'https://a.it/' }), 'es').aviso, ''); // R9 P01.2: sin aviso general de fraude; solo el que traiga la ficha
  const o = compraOficial(reco({ compra_oficial: { url: 'https://b.it', como: { es: 'En línea', en: 'Online' }, aviso: { es: 'Ojo', en: 'Careful' } } }), 'en'); assert.equal(o.como, 'Online'); assert.equal(o.aviso, 'Careful');
  assert.equal(compraOficial(reco({ compra_oficial: 'javascript:alert(1)' })), null); assert.equal(compraOficial(reco({ compra_oficial: 'http://x.it' })), null); assert.equal(compraOficial(reco()), null);
});
ok('cerradoEseDia: dias_cerrado Tuesday cierra el martes 4 y no el miércoles 5', () => { const r = reco({ dias_cerrado: ['Tuesday'] }); assert.ok(cerradoEseDia(r, 4)); assert.ok(!cerradoEseDia(r, 5)); assert.ok(!cerradoEseDia(r, null)); assert.ok(cerradoEseDia(reco({ dias_cerrado: ['martes'] }), 4)); });
ok('ficha: sin datos nuevos no pinta nada; con ellos es plegable y sin aviso general de fraude', () => {
  assert.ok(!fichaHTML(reco(), 4).includes('<details'));
  const h = fichaHTML(reco({ criterios: crit, por_que: { en: 'Because.', es: 'Porque sí.' }, compra_oficial: 'https://a.it/', verificado: { fuente: 'https://f.it/', fecha: '2026-12-09' } }), 4);
  assert.ok(h.includes('<details class="ficha"><summary><span>Por qué te lo recomendamos</span>') && h.includes('<p class="ficha-uno">Porque sí.</p>')); assert.equal((h.match(/class="barra"/g) || []).length, 6); assert.ok(/Foto/.test(h) && /Mayo 2027/.test(h)); // Ola 4: se muestran los seis criterios (antes se ocultaban Foto y Mayo 2027)
  assert.ok(h.includes('href="https://a.it/"') && !h.includes('revendedores') && !h.includes('ficha-aviso')); assert.ok(h.includes('Verificado el 9 dic 2026') && h.includes('href="https://f.it/"') && h.indexOf('Verificado el') < h.indexOf('<details')); assert.ok(!h.includes('Cerrado ese día'));
});
ok('ficha: verificado null = «Sin confirmar»; fuente no https tampoco cuenta', () => { assert.ok(fichaHTML(reco({ por_que: { en: 'x', es: 'y' }, verificado: null }), 4).includes('Datos sin verificar')); assert.ok(fichaHTML(reco({ por_que: { en: 'x', es: 'y' }, verificado: { fuente: 'http://f.it', fecha: '2026-12-09' } }), 4).includes('Datos sin verificar')); });
ok('ficha: «Cerrado ese día» por dias_cerrado, y un solo idioma (inglés)', () => {
  assert.ok(fichaHTML(reco({ dias_cerrado: ['Tuesday'] }), 4).includes('Cerrado ese día'));
  setIdioma('en'); const h = fichaHTML(reco({ criterios: crit, por_que: { en: 'Because.', es: 'Porque sí.' }, verificado: null }), 4);
  assert.ok(h.includes('Why we recommend it') && h.includes('Details unverified') && !/Por qué|sin verificar|Porque/.test(h)); setIdioma('es');
});
ok('recosHTML sigue igual de firma: con dias_cerrado el martes no ofrece «Agregar al día»', () => { const m = reco({ dias_cerrado: ['Tuesday'], por_que: { en: 'x', es: 'y' } }); const t = recosHTML('Roma', 'osv', 'Mia', [], NM, 4, [m]); assert.ok(!t.includes('data-reco') && t.includes('Cerrado ese día') && t.includes('<details class="ficha">')); });

console.log('Frente datos: JSON bilingüe, ficha y favicon');
const { readFileSync, existsSync } = await import('node:fs');
const LEER = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const demo = JSON.parse(LEER('datos/demo.json')), RECOS = JSON.parse(LEER('datos/recomendaciones.json'));
ok('los JSON parsean y recomendaciones es una lista', () => { assert.ok(Array.isArray(RECOS) && RECOS.length > 0); assert.ok(demo.plan.length > 0); });
ok('demo.json: todo campo visible tiene su hermano _en', () => {
  const CAMPOS = { plan: ['txt', 'lugar', 'nota', 'alerta'], tareas: ['txt'], traslados: ['de', 'a', 'medio'], hoteles: ['ciudad'], acuerdos: ['texto'], sugerencias: ['txt'] };
  for (const [tabla, cs] of Object.entries(CAMPOS)) for (const fila of demo[tabla] || []) for (const c of cs) if (fila[c] != null) { assert.ok(typeof fila[c] === 'string' && fila[c], `${tabla}.${c}`); assert.ok(typeof fila[c + '_en'] === 'string' && fila[c + '_en'], `${tabla}.${c}_en falta en ${fila.id}`); }
  assert.equal(demo.hoteles[0].ciudad_en, 'Rome'); assert.equal(demo.traslados[0].a_en, 'Naples');
});
ok('recomendaciones: nota, compra_nota y cierra_txt son {en, es} y compra_oficial es objeto con https', () => {
  for (const r of RECOS) {
    for (const k of ['nota', 'compra_nota']) assert.ok(r[k]?.en && r[k]?.es, `${r.id}.${k}`);
    if (r.cierra) assert.ok(r.cierra_txt?.en && r.cierra_txt?.es, `${r.id}.cierra_txt`);
    if (r.compra_oficial) { assert.equal(typeof r.compra_oficial, 'object', r.id); assert.ok(/^https:\/\//.test(r.compra_oficial.url), r.id); assert.ok(r.compra_oficial.como?.en && r.compra_oficial.como?.es, r.id); }
  }
});
ok('fotos: las 3 de Lighthouse existen local y cada reco tiene foto (local o remota de respaldo), autor, licencia y página', () => {
  for (const id of ['quartiere-coppede', 'santa-prassede', 'santa-maria-trastevere']) assert.ok(existsSync(new URL(`../web/fotos/${id}.jpg`, import.meta.url)), id);
  // Una recomendación sin foto libre lo declara con foto_sin {en, es} y entonces no lleva foto ni crédito; todas las demás llevan foto y crédito completo.
  for (const r of RECOS) { if (r.foto_sin) { assert.ok(r.foto_sin.en && r.foto_sin.es && !r.foto && !r.foto_autor && !existsSync(new URL(`../web/fotos/${r.id}.jpg`, import.meta.url)), `${r.id}: foto_sin con foto`); continue; } assert.ok(existsSync(new URL(`../web/fotos/${r.id}.jpg`, import.meta.url)) || /^https:\/\//.test(r.foto), r.id); assert.ok(r.foto_autor && r.foto_licencia && /^https:\/\/commons\.wikimedia\.org\//.test(r.foto_pagina), r.id); }
  assert.ok(RECOS.filter(r => r.foto_sin).length <= 4, 'más de 4 recomendaciones sin foto'); // vuelta5b: forte-prenestino pasó a foto_sin (autor «Enviar a un amigo» era texto de interfaz)
});
ok('favicon: index.html enlaza el icono del kit de marca y solo hay Arial sin font-weight 900 en recos.css', () => {
  assert.ok(/<link rel="icon" href="marca\/app-icon-micro\.svg"/.test(LEER('web/index.html'))); assert.ok(existsSync(new URL('../web/marca/app-icon-micro.svg', import.meta.url)));
  assert.ok(!/font-weight:\s*900/.test(LEER('web/recos.css')));
});
ok('recos.js lee string viejo u objeto y en EN no mezcla idiomas (sin tildes ni palabras en español)', () => {
  setIdioma('en');
  assert.equal(bi('viejo'), 'viejo'); assert.equal(bi({ en: 'a', es: 'b' }), 'a'); assert.equal(bi(null), '');
  const ESP = /[áéíóúñ¿¡]|\b(Cerrado|Compra|Verificado|sin verificar|Agregar|Para ti|Para los dos|Por qué|cierra|reservar|Ir\b)/;
  const lista = RECOS.map(r => ({ ...r, dias_cerrado: r.dias_cerrado }));
  const html = recosHTML('Roma', 'osv', 'Mia', [], NM, 4, lista) + recosHTML('Nápoles', 'lau', 'Teo', [], NM, 4, lista) + recosHTML('Florencia', 'osv', 'Mia', [], NM, 5, lista) + recosHTML('Venecia', 'lau', 'Teo', [], NM, 4, lista);
  const visible = html.replace(/<figcaption>.*?<\/figcaption>/gs, ' ').replace(/<[^>]+>/g, ' ').replace(/Día de Muertos|Dalí|Coppedè|Nápoles/g, ' ').replace(/https?:\S+/g, '');
  assert.ok(visible.length > 500); const mal = visible.match(new RegExp(ESP.source + '.*', 'g')); assert.equal(mal, null, String(mal && mal[0]).slice(0, 80));
  setIdioma('es');
  const hes = recosHTML('Roma', 'osv', 'Mia', [], NM, 4, lista).replace(/<[^>]+>/g, ' ');
  assert.ok(!/Open-air street|Free entry|Open daily/.test(hes));
});

console.log('ok', n, 'pruebas');
