// v51 · disponibilidad por persona (A1–A4, B1), remates de votos (V1–V3), asistente (C2, idioma) y segunda auditoría (N1–N7). Sin modelos, sin red.
// Lógica pura de web/reglas.js, web/motor/margen.js, web/margen_ui.js, web/recos.js y web/comer.js con el viaje de la demo (Teo y Mia, 2032-05-03 a 2032-05-18);
// lo de servidor y pantalla se comprueba por texto (SQL, app.js, prompt). La conducta en pantalla está en scripts/prueba_v51.py.
// Correr: node scripts/prueba_v51.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const G = await import('../web/reglas.js'), M = await import('../web/motor/margen.js'), MU = await import('../web/margen_ui.js'), R = await import('../web/recos.js'), C = await import('../web/comer.js');
const RAIZ = decodeURIComponent(new URL('../', import.meta.url).pathname), leer = p => readFileSync(RAIZ + p, 'utf8');
G.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(G.NOMBRES, { osv: 'Teo', lau: 'Mia' }); G.setIdioma('es');
let n = 0, f = 0;
const ok = (nombre, fn) => { try { fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 300)); } };
const A = leer('web/app.js'), SQL = leer('supabase/migraciones/2026-12-10_r9_u_votos.sql'), LOG = leer('supabase/functions/agente/logica.js'), SW = leer('web/sw.js');

const SALIDA18 = [{ id: 'a', d: 18, h: '10:45', quien: 'ambos', txt: 'Al aeropuerto' }, { id: 'v', d: 18, h: '12:45', quien: 'ambos', txt: 'Vuelo de regreso' }];
const disp = (d, quien, plan, extra = {}) => G.disponibilidadDia({ d, quien, plan, traslados: [], comidas: [], ultimoDia: 18, ...extra });

console.log('A3 · duración de traslados escrita en el texto');
ok('durDeTexto: «(unas 4 h)» 240, «2 h 30» 150, «1h15» 75, «90 min» 90; «a las 21 h» y «Cena 21h» no son duraciones', () => {
  assert.equal(G.durDeTexto('Traslado a Venecia (unas 4 h)'), 240); assert.equal(G.durDeTexto('Tren 2 h 30'), 150); assert.equal(G.durDeTexto('Bus 1h15'), 75);
  assert.equal(G.durDeTexto('Ferry 90 min'), 90); assert.equal(G.durDeTexto('Cena a las 21 h'), null); assert.equal(G.durDeTexto('Cena 21h'), null);
});
ok('duracionPlan: traslado «(unas 4 h)» dura 240 min (fuente texto); un traslado sin llegada es desconocido', () => {
  const t = G.duracionPlan({ d: 13, h: '09:00', quien: 'ambos', txt: 'Traslado a Venecia (unas 4 h)' }); assert.equal(t.min, 240); assert.equal(t.fuente, 'texto');
  const s = G.duracionPlan({ d: 13, h: '09:00', quien: 'ambos', txt: 'Traslado a Venecia' }); assert.equal(s.desconocida, true);
  const anotada = G.duracionPlan({ d: 13, h: '09:00', quien: 'ambos', txt: 'Traslado a Venecia (unas 4 h)', dur_min: 200 }); assert.equal(anotada.min, 200); assert.equal(anotada.fuente, 'anotada');
});
ok('disponibilidadDia: el traslado de 4 h ocupa a los dos de 09:00 a 13:00; sin llegada ocupa el resto del día', () => {
  const con = disp(13, 'lau', [{ id: 't', d: 13, h: '09:00', quien: 'ambos', txt: 'Traslado a Venecia (unas 4 h)' }]);
  assert.ok(con.ocupados.some(o => o.a === 540 && o.fin === 780), JSON.stringify(con.ocupados));
  const sin = disp(13, 'lau', [{ id: 't', d: 13, h: '09:00', quien: 'ambos', txt: 'Traslado a Venecia' }]);
  assert.ok(sin.ocupados.some(o => o.a === 540 && o.fin >= 1440), JSON.stringify(sin.ocupados));
});

console.log('A1 · «Agregar al día» con disponibilidad por persona');
ok('el último día, con salida al aeropuerto 10:45 (vuelo 12:45), una visita de 2 h que abre 10:30 NO cabe y el motivo es la salida', () => {
  const d = disp(18, 'ambos', SALIDA18); assert.equal(d.hasta, 645); assert.equal(d.porHasta.tipo, 'aeropuerto');
  const h = G.huecoDisponible({ disp: d, dur: 120, franjas: [[630, 1080]] }); assert.equal(h.cabe, false); assert.equal(h.motivo, 'salida');
  const t = G.textoNoCabe(h, { nombre: 'Torcello', d: 18, quien: 'ambos', yo: 'osv' });
  assert.match(t, /^Torcello no cabe el 18 de mayo: ese día salen al aeropuerto a las 10:45 \(vuelo a las 12:45\)/); assert.match(t, /abre a las 10:30/); assert.match(t, /15 min libres/); assert.match(t, /unas 2 h/);
});
ok('solo Mia sale: para Teo sí cabe; para los dos no, y el texto dice que sale Mia', () => {
  const plan = SALIDA18.map(p => ({ ...p, quien: 'lau' }));
  assert.equal(G.huecoDisponible({ disp: disp(18, 'osv', plan), dur: 120, franjas: [[630, 1080]] }).cabe, true);
  const h = G.huecoDisponible({ disp: disp(18, 'ambos', plan), dur: 120, franjas: [[630, 1080]] }); assert.equal(h.cabe, false);
  assert.match(G.textoNoCabe(h, { nombre: 'X', d: 18, quien: 'ambos', yo: 'osv' }), /Mia sale al aeropuerto/);
});
ok('el día 17 (sin salida) cabe a la hora en que abre (10:30)', () => {
  const h = G.huecoDisponible({ disp: disp(17, 'ambos', []), dur: 120, franjas: [[630, 1080]] }); assert.equal(h.cabe, true); assert.equal(h.ini, 630);
});
ok('el día de llegada (3) a los dos no les cabe antes de que Mia aterrice + 75 min; después sí', () => {
  const plan = [{ id: 'p1', d: 3, h: '07:55', quien: 'osv', txt: 'Aterrizas en Fiumicino' }, { id: 'p2', d: 3, h: '10:20', quien: 'lau', txt: 'Aterriza Mia en Fiumicino' }];
  const d = disp(3, 'ambos', plan); assert.equal(d.desde, 695);
  const h = G.huecoDisponible({ disp: d, dur: 60, franjas: null }); assert.equal(h.cabe, true); assert.ok(h.ini >= 695);
});
ok('cerrado ese día: franjas vacías → motivo «cerrado»; horario por texto «10:30-18:00» → [[630, 1080]]', () => {
  assert.equal(G.huecoDisponible({ disp: disp(17, 'ambos', []), dur: 60, franjas: [] }).motivo, 'cerrado');
  assert.deepEqual(G.franjasDe({ lugar: null, texto: '10:30-18:00', d: 17 }), [[630, 1080]]);
  assert.equal(G.franjasDe({ lugar: null, texto: 'Las fuentes dan 15 a 17 EUR', d: 17 }), null);
});
ok('app.js: si no cabe, no escribe (sale antes de guardar), dice «No se guardó» y ofrece otra fecha; guarda lat/lng de la recomendación (A2)', () => {
  const i = A.indexOf("$('#dia').querySelectorAll('[data-reco]')"), blk = A.slice(i, i + 5000);
  assert.ok(blk.indexOf('if (!hu.cabe)') > 0 && blk.indexOf('if (!hu.cabe)') < blk.indexOf("tabla: 'plan'") || !blk.includes("tabla: 'plan'"));
  assert.match(blk, /No se guardó/); assert.match(blk, /textoNoCabe\(/); assert.match(blk, /\.\.\.punto/);
});

console.log('A4 · aterrizaje justo antes de un encuentro');
const PLAN3 = [{ id: 'p1', d: 3, h: '07:55', quien: 'osv', txt: 'Aterrizas en Fiumicino', lat: 41.8, lng: 12.25 }, { id: 'p2', d: 3, h: '10:20', quien: 'lau', txt: 'Aterriza Mia en Fiumicino' }, { id: 'p3', d: 3, h: '11:00', quien: 'ambos', txt: 'Leonardo Express a Termini', dur_min: 60 }];
ok('llegadasTrasAterrizaje: Mia aterriza 10:20 → llegaría 11:35–11:50, no a las 11:00 (40 min)', () => {
  const xs = G.llegadasTrasAterrizaje({ d: 3, plan: PLAN3 }); assert.equal(xs.length, 1); assert.equal(xs[0].id, 'p3'); assert.equal(xs[0].quien, 'lau');
  assert.match(G.textoLlegadaTrasAterrizaje(xs[0], 'osv'), /Mia aterriza a las 10:20: con 75 a 90 min de migración y equipaje llegaría hacia las 11:35–11:50, no a las 11:00 \(quedan 40 min\)/);
  assert.match(G.textoLlegadaTrasAterrizaje(xs[0], 'lau'), /^Aterrizas a las 10:20/);
});
ok('contextoDesdePlan (simulador de Teo): supone que Mia llega entre 11:35 y 11:50 por el aterrizaje, no a las 11:00', () => {
  const ctx = M.contextoDesdePlan({ p: PLAN3[0], plan: PLAN3, yo: 'osv', otro: 'lau', nombre: x => G.NOMBRES[x], coords: p => p.lat ? [p.lat, p.lng] : null, traslado: () => ({ min: 10, fuente: 'estimado' }), ciudad: 'Roma', esAterrizaje: p => /aterriz/i.test(p.txt) });
  const o = ctx.actores?.find(a => a.id === 'lau'); assert.ok(o, JSON.stringify(ctx).slice(0, 300));
  assert.equal(o.supuesto?.fuente, 'aterrizaje'); assert.deepEqual(o.llegada?.min, { d: 3, h: '11:35' }); assert.deepEqual(o.llegada?.max, { d: 3, h: '11:50' });
});
ok('contextoDesdePlan (simulador de Mia): su aterrizaje sin duración cuenta 75 min y lo advierte', () => {
  const ctx = M.contextoDesdePlan({ p: PLAN3[1], plan: PLAN3, yo: 'lau', otro: 'osv', nombre: x => G.NOMBRES[x], coords: p => p.lat ? [p.lat, p.lng] : null, traslado: () => ({ min: 10, fuente: 'estimado' }), ciudad: 'Roma', esAterrizaje: p => /aterriz/i.test(p.txt) });
  assert.ok((ctx.advertencias || []).some(x => x.codigo === 'margen_aterrizaje' && x.min === 75 && x.max === 90), JSON.stringify(ctx.advertencias));
});

console.log('B1 · Comer y la disponibilidad por persona');
ok('comidaFuera: el último día con salida 10:45 la comida y la cena quedan después de la salida; el desayuno no', () => {
  const d = disp(18, 'osv', SALIDA18);
  assert.equal(G.comidaFuera({ disp: d, momento: 'comida', dur: 90 })?.motivo, 'salida'); assert.equal(G.comidaFuera({ disp: d, momento: 'cena', dur: 90 })?.motivo, 'salida');
  assert.equal(G.comidaFuera({ disp: d, momento: 'desayuno', dur: 45 }), null);
  assert.match(G.textoComidaFuera(G.comidaFuera({ disp: d, momento: 'comida', dur: 90 }), { quien: 'osv', yo: 'osv', momento: 'comida' }), /10:45/);
});
ok('comerHTML: con `fuera` el bloque de almuerzo no ofrece lugares y lo dice', () => {
  const h = C.comerHTML ? C.comerHTML.toString() : ''; assert.match(h, /fuera/); assert.match(leer('web/comer.js'), /comida-fuera/);
});
ok('app.js: choqueComida cuenta los traslados del día (clave «tras:»)', () => { assert.match(A, /choqueComida/); assert.match(A, /tras:/); });

console.log('V1 · aceptar el lugar del otro no gasta el turno del empate');
ok('servidor (r9_u_votos.sql, elegir_slot): el camino de aceptación deja decidido_por en null; el turno solo cuenta lo decidido por empate', () => {
  const i = SQL.lastIndexOf('create or replace function public.elegir_slot'), F = SQL.slice(i, SQL.indexOf('$$;', i));
  assert.match(F, /aceptable_tras_voto/); assert.match(F, /decidido_por\s*=\s*v_decide/);
  assert.match(F, /v_decide\s+text\s*(:=\s*null)?\s*;|v_decide\s+text\s*;/i);
  const asign = [...F.matchAll(/v_decide\s*:=\s*([^;]+);/g)].map(m => m[1]); assert.ok(asign.length >= 1 && asign.every(x => !/aceptable/.test(x)), asign.join(' | '));
});
ok('demo (app.js, elegir_slot) y cliente: `por` (decidido_por) solo se marca en empate; aceptar el lugar del otro lo deja en null', () => {
  const i = A.indexOf('elegir_slot: ({ p_slot, p_lugar })'), blk = A.slice(i, A.indexOf("return { data: { estado: 'elegido' } }", i));
  const asign = [...blk.matchAll(/\bpor = ([^;]+);/g)].map(m => m[0]); assert.deepEqual(asign, ['por = null;', 'por = YO;'], asign.join(' | '));
  assert.match(blk, /else if \(r\.tipo === 'empate'\) \{[^}]*por = YO; \}/); assert.match(blk, /else if \(!DD\.aceptar\.includes\(p_lugar\)\)/);
  assert.match(A, /\$\{r\?\.tipo === 'empate' \? `data-por="\$\{esc\(YO\)\}"` : ''\}/); assert.match(A, /decidido_por: b\.dataset\.por \|\| null/);
});
ok('reglas.js turnoEmpate: un slot elegido sin decidido_por (aceptado) no mueve el turno', () => {
  const base = [{ id: 's1', d: 4, momento: 'cena', estado: 'elegido', elegido: 'l1', decidido_por: null }];
  const conAcept = G.turnoEmpate(base, 'osv'), sinNada = G.turnoEmpate([], 'osv'); assert.equal(conAcept, sinNada);
  assert.notEqual(G.turnoEmpate([{ ...base[0], decidido_por: 'osv' }], 'osv'), sinNada);
});

console.log('V2 · «Volver a votar» también sin resultado');
ok('app.js: una ronda con salida sin callejón (sinResultado) ofrece avisoVolverAVotar y el clic lo acepta', () => {
  assert.match(A, /const sinResultado = !!salida && !callejon;/); assert.match(A, /callejon \|\| \(SELLADO\(\) && haySalidaDeVoto\(/);
});

console.log('V3 · «traslado sin boleto» solo en Pendientes');
ok('app.js: SOLO_EN_PENDIENTES filtra el aviso del Día y la fila del traslado ya no dice «falta el boleto»', () => {
  assert.match(A, /const SOLO_EN_PENDIENTES = new Set\(\['traslado_sin_boleto'\]\)/);
  assert.ok(!/falta el boleto/.test(A.slice(A.indexOf('tras-fila'), A.indexOf('tras-fila') + 1500)));
});

console.log('C2 e idioma · prompt del asistente (solo texto)');
ok('C2: ante «¿qué me falta?» general primero dice por dónde empezar por fecha y luego ofrece el detalle', () => {
  assert.match(LOG, /where to start/i); assert.match(LOG, /by date/i); assert.match(LOG, /offer/i);
});
ok('Idioma: responde en el idioma del mensaje aunque la app esté en otro', () => {
  assert.match(LOG, /Reply in the language of the user\\'s message/); assert.match(LOG, /interface language never decides it/);
});

console.log('N · segunda auditoría');
ok('N4: durHM 80 → «1 h 20 min», 120 → «2 h», 45 → «45 min»; la tarjeta de recomendación ya no dice «1.3 h»', () => {
  assert.equal(G.durHM(80), '1 h 20 min'); assert.equal(G.durHM(120), '2 h'); assert.equal(G.durHM(45), '45 min');
  const h = R.recosHTML('Roma', 'osv', 'Mia', [], { osv: 'Teo', lau: 'Mia' }, 4, [{ id: 'x', nombre: 'Prueba', ciudad: 'Roma', para: 'ambos', dur_min: 80, lat: 41.9, lng: 12.5 }]);
  assert.match(h, /~1 h 20 min/); assert.ok(!/1\.3 h/.test(h));
});
ok('N1: la tarjeta separa la afinidad del encaje con el día y marca el traslado «sin verificar» si solo hay línea recta', () => {
  const r = { id: 'x', nombre: 'Prueba', ciudad: 'Roma', para: 'ambos', dur_min: 60, lat: 41.9, lng: 12.5 };
  const h = R.recosHTML('Roma', 'osv', 'Mia', [], { osv: 'Teo', lau: 'Mia' }, 4, [r], [{ nombre: 'Algo', lat: 41.91, lng: 12.49, h: '10:00' }], null, null, () => ['Horario habitual: 10:00–18:00', 'Posible choque: a esa hora Mia tiene «Museo» (11:00)']);
  assert.match(h, /Encaje con este día/); assert.match(h, /Horario habitual: 10:00–18:00/); assert.match(h, /Posible choque/); assert.match(h, /Traslado: sin verificar \(solo distancia en línea recta/);
  assert.match(leer('web/recos.js'), /No cambia con el día/);
});
ok('N6: «Reopened and verified» sin verificación con fuente: el chip dice qué afirma la nota y qué no está verificado', () => {
  G.setIdioma('en'); const h = R.fichaHTML({ id: 'y', nombre: 'Y', ciudad: 'Roma', para: 'ambos', por_que: { en: 'Reopened and verified; strong for both.', es: 'Reabierto y verificado; fuerte para ambos.' } }, 4, 'en');
  G.setIdioma('es'); assert.ok(!/Details unverified/.test(h), h.slice(0, 300)); assert.match(h, /Reopening: per the card's note/); assert.match(h, /Not verified: May hours and the transfer/);
  const h2 = R.fichaHTML({ id: 'z', nombre: 'Z', ciudad: 'Roma', para: 'ambos', nota: { en: 'Reopened Apr 2026; 10-18.', es: 'Reabierto abr 2026; 10-18.' } }, 4, 'es');
  assert.match(h2, /Reapertura: según la nota de la ficha \(abr 2026\)/);
});
ok('N3: a más de 3 km en línea recta el enlace no es a pie (transporte público)', () => {
  // v53 (DIA-05): el «Ir» de app.js ya no lleva su propio umbral: usa la regla única de reglas.js (enlaceDeDistancia); a más de 3 km sin taxi, transporte público.
  assert.match(leer('web/recos.js'), /travelmode=\$\{lejos \? 'transit' : 'walking'\}/); assert.match(A, /travelmode=\$\{enlaceDeDistancia\(m, taxiBase\(CIUDAD\[DIA\]\)\)\}/);
  assert.equal(G.enlaceDeDistancia(3500, null), 'transit'); assert.equal(G.enlaceDeDistancia(500, null), 'walking');
  const lejos = R.recosHTML('Roma', 'osv', 'Mia', [], {}, 4, [{ id: 'x', nombre: 'Lejos', ciudad: 'Roma', para: 'ambos', lat: 41.83, lng: 12.47 }], [{ nombre: 'Centro', lat: 41.9, lng: 12.5, h: '10:00' }]);
  assert.match(lejos, /travelmode=transit/);
  const cerca = R.recosHTML('Roma', 'osv', 'Mia', [], {}, 4, [{ id: 'x', nombre: 'Cerca', ciudad: 'Roma', para: 'ambos', lat: 41.901, lng: 12.5 }], [{ nombre: 'Centro', lat: 41.9, lng: 12.5, h: '10:00' }]);
  assert.match(cerca, /travelmode=walking/);
});
ok('N2: sin encuentro ni reserva después: «Sin choques registrados» e «Impacto de traslado desconocido», nunca «sin consecuencias»', () => {
  const plan = [{ id: 'q', d: 5, h: '18:00', quien: 'osv', txt: 'Paseo suelto' }];
  const ctx = M.contextoDesdePlan({ p: plan[0], plan, yo: 'osv', otro: 'lau', nombre: x => G.NOMBRES[x], coords: () => null, traslado: () => null, ciudad: 'Roma' });
  assert.equal(ctx.causa?.codigo, 'sin_encuentro'); assert.equal(ctx.causa?.sin_punto, true);
  const ui = leer('web/margen_ui.js'); assert.match(ui, /Sin choques registrados/); assert.match(ui, /Impacto de traslado desconocido/); assert.ok(!/sin consecuencias/i.test(ui.replace(/\/\/.*$/gm, '')));
});
ok('N5: la pastilla del encabezado dice de qué es y tiene nombre accesible', () => {
  assert.match(A, /Pendiente \(\$\{n\}\) por enviar/); assert.match(A, /b\.setAttribute\('aria-label'/);
});
ok('N7: la barra sin conexión dice la hora de la última sincronización correcta cuando no dice ya la hora de lo guardado', () => {
  assert.match(A, /Última sincronización correcta/); assert.match(A, /\(h && !\(PEND > 0\) \|\| FALLAS\.size \? '' : \(horaSync\(\) \? '\.' : ''\) \+ horaSync\(\)\)/);
});

console.log('Caché');
ok('sw.js sube a it27-v51 o posterior', () => { const m = /const V = 'it27-v(\d+)'/.exec(SW); assert.ok(m && +m[1] >= 51); });

console.log(`\n${n} bien, ${f} mal`);
process.exit(f ? 1 : 0);
