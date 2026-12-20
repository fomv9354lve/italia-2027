// v53 · paquete MOTOR: choques, huecos, tramos y cobertura (hallazgos ASI-01, PEND-01/02/05/06, DIA-01..06/13/16, COMER-02/04).
// Lógica pura de web/reglas.js y web/comer.js con el viaje de la demo (Teo y Mia, 2032); lo de pantalla se revisa por texto de web/app.js
// y la conducta en pantalla está en scripts/prueba_v53_motor.py. Sin red. Correr: node scripts/prueba_v53_motor.mjs (sale con 1 si algo falla).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const G = await import('../web/reglas.js'), C = await import('../web/comer.js');
const M = (await import('../web/muestra.js')).default;
const RAIZ = decodeURIComponent(new URL('../', import.meta.url).pathname), A = readFileSync(RAIZ + 'web/app.js', 'utf8');
G.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(G.NOMBRES, { osv: 'Teo', lau: 'Mia' }); G.setIdioma('es');
let n = 0, f = 0;
const ok = (nombre, fn) => { try { fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 400)); } };
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = d <= 6 ? 'Roma' : d <= 10 ? 'Florencia' : d === 11 ? 'Siena' : d === 12 ? 'San Gimignano' : 'Venecia';
const base = { hoteles: [], traslados: [], pagos: [], lugares: [], slots: [], candidatas: [], votos: [], acuerdos: [], ciudades, tareas: [], posiciones: [] };
const rev = (E, regla) => G.revisar({ ...base, ...E }, new Date('2026-12-12T12:00:00Z')).filter(h => !regla || h.regla === regla);
const fila = (id, x) => ({ id, d: 6, ...x });

console.log('ASI-01 · una propuesta del asistente pasa por la misma regla de «no cabe» que «Agregar al día»');
const ED = { ...M, slots: M.slots || [] };
const prop = (d, h, quien, txt = 'Visita de prueba', dur_min = 60) => ({ tabla: 'plan', d, h, quien, txt, lugar: null, dur_min });
ok('día 7, 11:00, los dos: el tren Roma → Florencia sale a las 10:00 sin hora de llegada → no cabe y no se guarda', () => {
  const v = G.revalidarPropuesta(prop(7, '11:00', 'ambos'), ED, undefined);
  assert.equal(v.ok, false); assert.equal(v.motivo, 'no_cabe');
  assert.match(v.texto, /no cabe el 7 de mayo a las 11:00/); assert.match(v.texto, /Roma → Florencia sale a las 10:00/); assert.match(v.texto, /No se guardó/);
});
ok('día 3, 08:30, Teo: aterriza a las 07:55 y necesita 75 a 90 min → no cabe; dice desde cuándo sí', () => {
  const v = G.revalidarPropuesta(prop(3, '08:30', 'osv'), ED, undefined);
  assert.equal(v.ok, false); assert.match(v.texto, /aterriza a las 07:55/); assert.match(v.texto, /75 a 90 min/); assert.match(v.texto, /desde las 09:10/);
});
ok('día 3, 06:00 (antes de aterrizar) tampoco cabe', () => assert.equal(G.revalidarPropuesta(prop(3, '06:00', 'osv'), ED, undefined).ok, false));
ok('encima de una actividad NO reservada (día 6, 10:30, Mercado de Testaccio 10:00-11:30): no cabe, como en «Agregar al día»', () => {
  const v = G.revalidarPropuesta(prop(6, '10:30', 'ambos'), ED, undefined); assert.equal(v.ok, false); assert.match(v.texto, /Mercado de Testaccio/);
});
ok('una que cabe se guarda (día 8, 11:00; día 7, 08:00 antes del tren; día 3, 09:10 justo al terminar el margen)', () => {
  for (const c of [prop(8, '11:00', 'ambos'), prop(7, '08:00', 'ambos'), prop(3, '09:10', 'osv')]) assert.deepEqual(G.revalidarPropuesta(c, ED, undefined), { ok: true }, JSON.stringify(c));
});
ok('terminar después de medianoche sin salida ese día no es «no cabe» (día 8, 23:30, 45 min)', () => {
  assert.deepEqual(G.revalidarPropuesta({ ...prop(8, '23:30', 'ambos'), dur_min: 45 }, ED, undefined), { ok: true });
});
ok('con la disponibilidad que pasa la app (encaje.disp = disponibilidadDia) da lo mismo; sin hora o sin participante no se compara', () => {
  const disp = G.disponibilidadDia({ d: 7, quien: 'ambos', plan: M.plan, traslados: M.traslados, ultimoDia: 18 });
  assert.equal(G.revalidarPropuesta(prop(7, '11:00', 'ambos'), ED, undefined, null, { disp, yo: 'osv' }).motivo, 'no_cabe');
  assert.equal(G.noCabePropuesta({ ...prop(7, '11:00', 'ambos'), h: null }, ED), null); assert.equal(G.noCabePropuesta({ ...prop(7, '11:00', 'ambos'), quien: null }, ED), null);
});
ok('el horario del lugar cuenta: un lugar cerrado ese día no cabe', () => {
  const E2 = { ...ED, lugares: [...M.lugares, { id: 'zz', nombre: 'Museo Cerrado', horario: { sab: null, dom: null, lun: null, mar: null, mie: null, jue: null, vie: null } }] };
  assert.match(G.noCabePropuesta({ ...prop(8, '11:00', 'ambos', 'Museo Cerrado'), lugar: 'Museo Cerrado' }, E2), /cierra/);
});
ok('app.js: la tarjeta («Afecta») y el guardado usan noCabePropuesta / revalidarPropuesta con la disponibilidad del Día (dispDia)', () => {
  assert.match(A, /const nc = noCabePropuesta\(c, E, encajeAs\(c\)\); if \(nc\) return/);
  assert.match(A, /c\._encaje = encajeAs\(/); assert.match(A, /const encajeAs = c => .*dispDia\(d, c\.quien\)/);
});

console.log('PEND-01 · el traslado del tramo tiene que ser del mismo par (origen y destino)');
const cob = traslados => G.coberturaViaje({ ciudades, hoteles: [], traslados });
for (const [de, a] of [['Paris', 'Londres'], ['Florencia', 'Roma'], ['Roma', 'Venecia']]) ok(`un traslado ${de} → ${a} el día 7 NO resuelve Roma → Florencia`, () => {
  const t = cob([{ id: 'g', d: 7, de, a, boleto: 'ABC' }]).tramos.find(x => x.d === 7);
  assert.equal(t.estado, 'sin_traslado'); assert.equal(t.t, undefined);
  assert.equal(rev({ traslados: [{ id: 'g', d: 7, de, a, boleto: 'ABC' }] }, 'traslado_falta').filter(h => h.d === 7).length, 1);
});
ok('el del mismo par sí, escrito en español, inglés, italiano o con la estación', () => {
  for (const [de, a] of [['Roma', 'Florencia'], ['Rome', 'Florence'], ['Roma', 'Firenze'], ['Roma Termini', 'Firenze S.M.N.']]) assert.equal(cob([{ id: 'g', d: 7, de, a, boleto: 'X' }]).tramos.find(x => x.d === 7).estado, 'con_boleto', `${de} → ${a}`);
});
ok('la cadena del día de cambio tampoco toma un traslado ajeno de ese día', () => {
  const c = G.cadenaCambio({ d: 7, ciudades, traslados: [{ id: 'g', d: 7, de: 'Paris', a: 'Londres', sale: '09:00', llega: '10:00' }] });
  assert.equal(c.eslabones.find(e => e.k === 'traslado').conocido, false);
});

console.log('DIA-04/05/06 · una sola regla de modo y minutos entre dos puntos');
const MONTE = [41.8676, 12.4778], NAVONA = [41.8992, 12.4731], TARIFA = { s: 3, min: 5, km: 1.2 };
ok('Montemartini → Piazza Navona con tarifa de taxi: ~11 min en taxi, y el enlace va en coche', () => {
  const t = G.tramoEstimado(MONTE, NAVONA, { tarifa: TARIFA }); assert.equal(t.modo, 'driving'); assert.equal(t.min, 11); assert.equal(t.enlace, 'driving');
});
ok('el aviso «traslado insuficiente» usa el mismo tramo que el Día: con taxi ya no dice «62 min a pie» (hay 30 y caben 11)', () => {
  G.fijarTramo((a, b) => G.tramoEstimado(a, b, { tarifa: TARIFA }));
  try {
    const plan = [fila('x', { h: '15:00', quien: 'osv', txt: 'Visita extra', dur_min: 60, lat: MONTE[0], lng: MONTE[1] }), fila('y', { h: '16:30', quien: 'ambos', txt: 'Café', dur_min: 60, lat: NAVONA[0], lng: NAVONA[1] })];
    assert.equal(rev({ plan }, 'traslado_corto').length, 0);
    const h = rev({ plan: [plan[0], { ...plan[1], h: '16:05' }] }, 'traslado_corto'); assert.equal(h.length, 1); assert.match(h[0].txt, /11 min \(estimación en línea recta, en taxi\)/); assert.doesNotMatch(h[0].txt, /a pie/);
  } finally { G.fijarTramo(null); }
});
ok('sin tarifa (Venecia) y a más de 3 km en línea recta: transporte público, sin minutos inventados (no «82 min a pie»)', () => {
  const t = G.tramoEstimado([45.4380, 12.3180], [45.4120, 12.3700]); assert.equal(t.modo, 'transit'); assert.equal(t.min, null); assert.equal(t.enlace, 'transit');
});
ok('entre ciudades (Florencia → Roma): nunca a pie ni en taxi, sin minutos; con o sin tarifa', () => {
  for (const tarifa of [null, TARIFA]) { const t = G.tramoEstimado([43.7678, 11.2553], [41.8986, 12.4769], { tarifa }); assert.equal(t.modo, 'otra_ciudad'); assert.equal(t.min, null); assert.notEqual(t.enlace, 'walking'); assert.notEqual(t.enlace, 'driving'); }
});
ok('cerca (menos de 2 km de recorrido): a pie con los mismos minutos que antes (línea recta × 1.3 a 4.5 km/h)', () => {
  const t = G.tramoEstimado([41.8986, 12.4769], [41.8992, 12.4731], { tarifa: TARIFA }); assert.equal(t.modo, 'walking'); assert.ok(t.min >= 1 && t.min <= 6, String(t.min));
});
ok('el enlace por distancia (tarjeta «Lo siguiente», «Ir») sale de la misma regla que el tramo', () => {
  for (const [a, b] of [[MONTE, NAVONA], [[41.8986, 12.4769], [41.8992, 12.4731]], [[43.7678, 11.2553], [41.8986, 12.4769]]]) for (const tarifa of [null, TARIFA]) {
    const t = G.tramoEstimado(a, b, { tarifa }), m = (t.km / G.REGLA_TRAMO.factor) * 1000; assert.equal(G.enlaceDeDistancia(m, tarifa), t.enlace);
  }
  assert.equal(G.enlaceDeDistancia(null), 'walking');
});
{ // Comer, Benvenuti y Reencuentro: el «Ir» usa la misma regla con su distancia (a pie cerca, transporte público lejos, a pie si no se sabe)
  const S = await import('../web/sigue_ui.js');
  ok('sigue_ui.irA: sin distancia a pie; a 500 m a pie; a 5 km transporte público', () => {
    assert.match(S.irA(41.9, 12.5), /travelmode=walking/); assert.match(S.irA(41.9, 12.5, 500), /travelmode=walking/); assert.match(S.irA(41.9, 12.5, 5000), /travelmode=transit/);
  });
  ok('comer.js y reencuentro_ui.js pasan su distancia a la regla única', () => {
    assert.match(readFileSync(RAIZ + 'web/comer.js', 'utf8'), /travelmode=\$\{enlaceDeDistancia\(f\.m\)\}/); assert.match(readFileSync(RAIZ + 'web/reencuentro_ui.js', 'utf8'), /irA\(lg\.lat, lg\.lng, rb\?\.m \?\? null\)/);
  });
}
ok('un tramo entre ciudades con 20 min de hueco sí avisa, con «al menos» y sin modo inventado', () => {
  const h = rev({ plan: [fila('a', { h: '10:00', quien: 'osv', txt: 'Uffizi', dur_min: 60, lat: 43.7678, lng: 11.2553 }), fila('b', { h: '11:20', quien: 'osv', txt: 'Pantheon visita', dur_min: 60, lat: 41.8986, lng: 12.4769 })] }, 'traslado_corto');
  assert.equal(h.length, 1); assert.match(h[0].txt, /al menos \d+ min \(otra ciudad: depende del traslado\)/);
});
ok('app.js: el tramo, «Lo siguiente», la simulación («Ver ruta») y los «Ir» usan la regla única; nada de travelmode=walking fijo en el hilo', () => {
  assert.match(A, /const t = tramoEstimado\(a, b, \{ tarifa: taxiBase\(ciudad\) \}\)/);
  assert.match(A, /fijarTramo\(\(a, b, ciudad\) => tramoEntre\(a, b, ciudad\)\)/);
  assert.match(A, /rutaUrl: \(a, b\) => irDe\(a, b, tramoEntre\(a, b, CIUDAD\[p\.d\]\)\?\.enlace \|\| 'walking'\)/);
  assert.match(A, /irDe\(c1, c2, tramo\.enlace\)/); assert.match(A, /enlaceDeDistancia\(m, taxiBase\(CIUDAD\[DIA\]\)\)/);
  assert.doesNotMatch(A, /rutaUrl: \(a, b\) => irDe\(a, b, 'walking'\)/); assert.doesNotMatch(A, /LEJOS_A_PIE_M/);
});

console.log('DIA-02/03/16 · choque posible, choque entre días, repetido en dos idiomas');
const C_ = plan => rev({ plan: plan.map((p, i) => fila('c' + i, p)) }).map(h => h.regla).filter(r => /choque|mismo_lugar|llega_tarde/.test(r));
ok('C05: dos compartidas sin duración, 10:00 y 10:30 → choque POSIBLE (no silencio, no confirmado)', () => assert.deepEqual(C_([{ h: '10:00', quien: 'ambos', txt: 'Museo Alfa' }, { h: '10:30', quien: 'ambos', txt: 'Mercado Beta' }]), ['choque_posible']));
ok('C07: dur_min 0 es «no se sabe», no cero → choque posible', () => assert.deepEqual(C_([{ h: '10:00', quien: 'ambos', txt: 'Museo Alfa', dur_min: 0 }, { h: '10:20', quien: 'ambos', txt: 'Mercado Beta', dur_min: 60 }]), ['choque_posible']));
ok('C05b: a la misma hora sí es seguro → choque confirmado', () => assert.deepEqual(C_([{ h: '10:00', quien: 'ambos', txt: 'Museo Alfa' }, { h: '10:00', quien: 'ambos', txt: 'Mercado Beta' }]), ['choque_horario']));
ok('con duraciones anotadas sigue siendo confirmado, y el texto del posible dice que falta la duración', () => {
  assert.deepEqual(C_([{ h: '10:00', quien: 'osv', txt: 'Museo Alfa', dur_min: 90 }, { h: '11:00', quien: 'osv', txt: 'Mercado Beta', dur_min: 60 }]), ['choque_horario']);
  const h = rev({ plan: [fila('a', { h: '10:00', quien: 'ambos', txt: 'Museo Alfa' }), fila('b', { h: '10:30', quien: 'ambos', txt: 'Mercado Beta' })] }, 'choque_posible')[0];
  assert.match(h.txt, /podrían encimarse/); assert.match(h.txt, /sin duración/); assert.equal(h.sev, 'ambar');
});
ok('personas distintas en paralelo, sin duración: nada', () => assert.deepEqual(C_([{ h: '10:00', quien: 'osv', txt: 'Museo Alfa' }, { h: '10:30', quien: 'lau', txt: 'Mercado Beta' }]), []));
ok('C08: 23:00 + 180 min y 00:30 del día siguiente, misma persona → choque entre días; C08b (08:00) → nada', () => {
  const p = [{ h: '23:00', quien: 'osv', txt: 'Bar Alfa', dur_min: 180 }];
  const h = rev({ plan: [fila('a', p[0]), { id: 'b', d: 7, h: '00:30', quien: 'osv', txt: 'Club Beta', dur_min: 60 }] }, 'choque_horario');
  assert.equal(h.length, 1); assert.equal(h[0].d, 7); assert.match(h[0].txt, /día anterior, 23:00-02:00/);
  assert.equal(rev({ plan: [fila('a', p[0]), { id: 'b', d: 7, h: '08:00', quien: 'osv', txt: 'Tour Beta', dur_min: 60 }] }, 'choque_horario').length, 0);
});
ok('DIA-16: Panteón / Pantheon y Foro Romano / Roman Forum se avisan como posible repetido, no como encime', () => {
  assert.deepEqual(C_([{ h: '10:00', quien: 'ambos', txt: 'Panteón', dur_min: 60 }, { h: '10:20', quien: 'ambos', txt: 'Pantheon', dur_min: 60 }]), ['mismo_lugar']);
  assert.deepEqual(C_([{ h: '10:00', quien: 'ambos', txt: 'Foro Romano', dur_min: 60 }, { h: '10:30', quien: 'ambos', txt: 'Roman Forum', dur_min: 60 }]), ['mismo_lugar']);
});
ok('app.js: choque_posible lleva a «Ver el día» en Pendientes y está en el grupo de horario', () => { assert.match(A, /choque_posible: \[tr\('See the day', 'Ver el día'\), 'dia'\]/); assert.equal(G.grupoFalta({ regla: 'choque_posible' }), 1); });

console.log('DIA-13 · el último día sin hora de salida no es «tiempo libre»');
ok('sin vuelo ni traslado de salida el día 18: no hay «Tiempo libre de Mia»; con vuelo a las 15:00, sí (hasta el vuelo)', () => {
  assert.equal(rev({}, 'lau_vacio').filter(h => h.d === 18).length, 0);
  const h = rev({ plan: [{ id: 'v', d: 18, h: '15:00', quien: 'ambos', txt: 'Vuelo de regreso' }] }, 'lau_vacio').filter(h => h.d === 18);
  assert.equal(h.length, 1); assert.match(h[0].txt, /15:00/);
});

console.log('COMER-02 · «Hueco libre» es el hueco real; la hora propuesta va aparte');
ok('día 3, Mia: aterriza 10:20 y Leonardo Express 11:00-12:00; el libre real es de 12:00 a 15:00 y la propuesta 12:00-12:30', () => {
  const disp = G.disponibilidadDia({ d: 3, quien: 'lau', plan: M.plan, traslados: M.traslados, ultimoDia: 18 });
  const hu = G.huecoDisponible({ disp, dur: 30 });
  assert.equal(hu.cabe, true); assert.equal(hu.ini, 720); assert.equal(hu.fin, 750); assert.equal(hu.libreDesde, 720); assert.equal(hu.libreHasta, 900);
});
ok('app.js: el encaje rotula «Hueco libre» con libreDesde–libreHasta y «Hora propuesta» con ini–fin', () => {
  assert.match(A, /Hueco libre: de \$\{hhmm\(hu\.libreDesde \?\? hu\.ini\)\} a \$\{hhmm\(hu\.libreHasta \?\? hu\.fin\)\}/); assert.match(A, /Hora propuesta: de \$\{hhmm\(hu\.ini\)\} a \$\{hhmm\(hu\.fin\)\}/);
});

console.log('COMER-04 · Eat y la tarjeta de voto, una sola regla de «cerrado ese día»');
ok('Armando con horario estructurado {mar: null} y sin evidencias: el martes no se ofrece; el lunes sí', () => {
  const arm = { ...M.lugares.find(l => l.id === 'arm'), horario: { ...M.lugares.find(l => l.id === 'arm').horario, mar: null } };
  const dMar = G.DIAS.find(d => G.dow(d) === 'mar'), dLun = G.DIAS.find(d => G.dow(d) === 'lun');
  const fi = C.fichaComida(arm, []); assert.equal(C.abreEseDia(fi, dMar), false); assert.equal(G.abre(arm, dMar, '20:15'), false);
  assert.notEqual(C.abreEseDia(fi, dLun), false);
  const ids = d => { const r = C.opcionesComida({ lugares: [arm], evidencias: [], d, ciudad: 'Roma' }); return Object.values(r).flat().filter(x => x && x.id).map(x => x.id); };
  assert.ok(!ids(dMar).includes('arm'), 'el martes no aparece'); assert.ok(ids(dLun).includes('arm'), 'el lunes sí');
});

console.log('PEND-05 · «Lo primero» = la cabeza del orden de la lista');
ok('con un choque de horario (ámbar, grupo 1) y un hotel faltante (rojo, grupo 3), los dos abren con el choque', () => {
  const xs = [{ regla: 'noche_sin_hotel', sev: 'rojo', d: 7, txt: 'h' }, { regla: 'colchon_vuelo', sev: 'ambar', d: 3, txt: 'c' }];
  assert.equal(G.elegirPrimero(xs, 'osv'), G.ordenarFalta(xs)[0]); assert.equal(G.elegirPrimero(xs, 'osv').regla, 'colchon_vuelo');
  assert.equal(G.elegirPrimero([{ regla: 'x', sev: 'info', txt: 'i' }], 'osv'), null);
});

console.log('PEND-06 · hotel registrado sin número de confirmación ≠ confirmado');
ok('cubre la noche (no se vuelve a pedir) pero la base lo cuenta como sin confirmar; con número, confirmada', () => {
  const sin = G.coberturaViaje({ ciudades, hoteles: [{ id: 'h', ciudad: 'Roma', desde: 3, hasta: 7 }] }).bases[0];
  assert.equal(sin.estado, 'cubierta'); assert.equal(sin.sinConfirmar, 4);
  const con = G.coberturaViaje({ ciudades, hoteles: [{ id: 'h', ciudad: 'Roma', desde: 3, hasta: 7, confirmacion: 'ABC123' }] }).bases[0];
  assert.equal(con.sinConfirmar, 0);
  assert.match(A, /Registrada, sin confirmar/); assert.match(A, /sin número de confirmación/);
});

console.log('PEND-02 y DIA-01 · lo de pantalla (la conducta está en prueba_v53_motor.py)');
ok('app.js: To do agrupa las noches sin hotel por hueco seguido y «Buscar hotel» lleva su salida (hasta)', () => {
  assert.match(A, /hasta: ds\[ds\.length - 1\] \+ 1, ciudad: c, noches: ds/); assert.match(A, /botonesHotel\(h\.d, h\.ciudad \|\| CIUDAD_NOCHE\[h\.d\] \|\| '', h\.hasta \?\? ''\)/);
});
ok('app.js: «Qué» con solo espacios no se guarda', () => assert.match(A, /if \(!String\(f\.txt \?\? ''\)\.trim\(\)\) return \{ aviso: tr\('Write what it is\.', 'Escribe qué es\.'\) \}/));

console.log(`\n${n} bien, ${f} mal`);
if (f) process.exit(1);
