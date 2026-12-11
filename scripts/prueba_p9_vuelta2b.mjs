// Road to 9.0 · vuelta 2 · paquete s_vuelta2b: lógica pura. Correr: node scripts/prueba_p9_vuelta2b.mjs
// Para comprobar que FALLA contra la base: WEB_DIR=/ruta/a/la/base/web node scripts/prueba_p9_vuelta2b.mjs
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const WEB = process.env.WEB_DIR ? resolve(process.env.WEB_DIR) : fileURLToPath(new URL('../web', import.meta.url));
const imp = f => import(pathToFileURL(resolve(WEB, f)).href);
const R = await imp('reglas.js'), L = await imp('reservas_logica.js');
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); Object.assign(R.NOMBRES, { osv: 'Teo', lau: 'Mia' });
let n = 0, fallas = 0;
const ok = (nom, f) => { try { f(); n++; console.log('  ok', nom); } catch (e) { fallas++; console.log('  FALLA', nom, '|', String(e.message).split('\n')[0].slice(0, 300)); process.exitCode = 1; } };
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = d <= 6 ? 'Roma' : d <= 9 ? 'Nápoles' : d <= 13 ? 'Florencia' : d <= 15 ? 'Siena' : 'Venecia';
const A = (id, d, txt, x = {}) => ({ id, d, h: '10:00', txt, boleto_obligatorio: true, ...x });

// ---- D-R1: filas de prueba fuera de toda cuenta, una sola cuenta para portada y sección ----
const base = [A('a', 5, 'Galleria Borghese'), A('b', 11, 'Galería Uffizi', { reservado: 'UF-1' }), A('c', 16, 'Bienal')];
const escenarios = {
  'sin filas de prueba': base,
  'con una fila de prueba (origen)': [...base, A('q1', 6, 'Entrada QA', { origen: 'prueba' })],
  'con una fila de prueba (fuente) reservada': [...base, A('q2', 7, 'Entrada QA 2', { fuente: 'prueba', reservado: 'X-1' })],
  'con una cancelada': [...base, A('k', 12, 'Museo cancelado', { reservado: 'K-1', cancelada: true })],
  'con una reservada para otro día': [...base, A('o', 13, 'Museo otro día', { reservado: 'O-1', reservado_d: 12 })],
  'con borrada y de prueba juntas': [...base, A('z', 14, 'Borrada', { borrado: '2032-04-01' }), A('q3', 15, 'QA', { origen: 'prueba', boleto_obligatorio: true })],
};
ok('D-R1 requisitos() no incluye filas de prueba (origen ni fuente)', () => {
  assert.equal(L.requisitos(escenarios['con una fila de prueba (origen)']).length, 3);
  assert.equal(L.requisitos(escenarios['con una fila de prueba (fuente) reservada']).length, 3);
  assert.ok(!L.requisitos(escenarios['con borrada y de prueba juntas']).some(p => p.id === 'q3' || p.id === 'z'));
});
ok('D-R1 ordenarReservas() (la lista de la sección) no trae filas de prueba', () => {
  assert.ok(!L.ordenarReservas(escenarios['con una fila de prueba (origen)']).some(x => x.p.id === 'q1'));
});
ok('D-R1 requisitosPrueba() las entrega aparte para rotularlas «Prueba»', () => {
  assert.deepEqual(L.requisitosPrueba(escenarios['con una fila de prueba (origen)']).map(p => p.id), ['q1']);
  assert.deepEqual(L.requisitosPrueba(escenarios['con una fila de prueba (fuente) reservada']).map(p => p.id), ['q2']);
});
ok('D-R1 la cuenta de la portada y la de la sección salen de la misma función, en todos los escenarios', () => {
  for (const [nom, plan] of Object.entries(escenarios)) {
    const c = L.cuentaReservas(plan), seccion = L.ordenarReservas(plan);
    assert.equal(c.total, seccion.length, nom + ': total'); assert.equal(c.ok, seccion.filter(x => !x.pendiente).length, nom + ': reservadas');
    assert.equal(c.total, L.requisitos(plan).length, nom + ': requisitos');
  }
  assert.deepEqual(L.cuentaReservas(escenarios['con una fila de prueba (origen)']), L.cuentaReservas(escenarios['sin filas de prueba']));
  assert.deepEqual(L.cuentaReservas(escenarios['con una cancelada']), { total: 4, ok: 1 });
  assert.deepEqual(L.cuentaReservas(escenarios['con una reservada para otro día']), { total: 4, ok: 1 });
});
ok('D-R1 el índice de Documentos no trae filas de prueba (actividad, hotel ni traslado)', () => {
  const f = L.indiceDocs({ hoteles: [{ id: 'h1', nombre: 'H', desde: 3, confirmacion: 'C', origen: 'prueba' }], traslados: [{ id: 't1', de: 'Roma', a: 'Nápoles', d: 7, fuente: 'prueba' }], plan: escenarios['con una fila de prueba (origen)'], guardados: new Map() });
  assert.deepEqual(f.map(x => x.id).sort(), ['a', 'b', 'c']);
});

// ---- D-D1: archivo obsoleto ----
ok('D-D1 cambia el código desde que se guardó: motivo «codigo»', () => assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: 'ZZZ999' }, { d: 5, codigo: 'AAA111' }), ['codigo']));
ok('D-D1 cambia el día de la actividad (5 a 8): motivo «dia»', () => assert.deepEqual(L.motivosObsoleto({ d: 8, codigo: 'AAA111' }, { d: 5, codigo: 'AAA111' }), ['dia']));
ok('D-D1 cambia el día del traslado (7 a 9) y el del hotel', () => { assert.deepEqual(L.motivosObsoleto({ d: 9, codigo: '' }, { d: 7, codigo: '' }), ['dia']); assert.deepEqual(L.motivosObsoleto({ d: 12 }, { d: 10, codigo: '' }), ['dia']); });
ok('D-D1 sin cambios no hay aviso; el código que aparece después de guardar no es cambio', () => { assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: 'A' }, { d: 5, codigo: 'A' }), []); assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: 'A' }, { d: 5, codigo: '' }), []); });
ok('D-D1 se quita el código que tenía: motivo «codigo»', () => assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: '' }, { d: 5, codigo: 'A' }), ['codigo']));
ok('D-D1 archivo viejo sin código anotado: sin falso aviso si no hay nada que comparar', () => { assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: '' }, { d: 5 }), []); assert.deepEqual(L.motivosObsoleto({ d: 5 }, { d: 5, titulo: 'x' }), []); });
ok('D-D1 archivo viejo con código hoy: se dice «sin_registro» (no se puede saber), y si el día cambió también «dia»', () => { assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: 'A' }, { d: 5 }), ['sin_registro']); assert.deepEqual(L.motivosObsoleto({ d: 6, codigo: 'A' }, { d: 5 }), ['dia', 'sin_registro']); });
ok('D-D1 sin archivo guardado no hay motivo', () => assert.deepEqual(L.motivosObsoleto({ d: 5, codigo: 'A' }, undefined), []));

// ---- D-T1: traslado del día anterior o siguiente ----
const ruta = H => H.filter(h => h.regla === 'traslado_falta' || h.regla === 'traslado_sin_boleto');
const tramos = tras => R.tramosViaje(d => ciudades[d], tras);
ok('D-T1 un traslado Roma→Nápoles del día 6 cubre el tramo del 7 y dice el desfase (sin segundo renglón)', () => {
  const t = { id: 't', d: 6, de: 'Roma', a: 'Nápoles', boleto: 'Q1' }, x = tramos([t]);
  assert.equal(x.length, 4); assert.equal(x[0].t, t); assert.equal(x[0].desfase, -1); assert.ok(x.slice(1).every(y => !y.t));
  const c = R.coberturaViaje({ ciudades, traslados: [t] });
  assert.equal(c.tramosResueltos, 1); assert.equal(c.tramosTotal, 4); assert.equal(c.tramos[0].estado, 'con_boleto');
});
ok('D-T1 lo mismo un día después (8) y con el nombre de la ciudad en inglés', () => {
  assert.equal(tramos([{ id: 't', d: 8, de: 'Rome', a: 'Naples', boleto: 'Q' }])[0].desfase, 1);
});
ok('D-T1 Pendientes y portada no suman un «falta» extra: 3 pendientes, no 4', () => {
  const H = ruta(R.revisar({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [{ id: 't', d: 6, de: 'Roma', a: 'Nápoles', boleto: 'Q1' }], pagos: [], tareas: [], plan: [], ciudades }, new Date('2032-04-01T12:00:00Z')));
  assert.equal(H.filter(h => h.regla === 'traslado_falta').length, 3); assert.equal(H.filter(h => h.regla === 'traslado_sin_boleto').length, 0);
});
ok('D-T1 dos días de distancia no cubre; otra ruta tampoco', () => {
  assert.ok(!tramos([{ id: 't', d: 5, de: 'Roma', a: 'Nápoles', boleto: 'Q' }])[0].t);
  assert.ok(!tramos([{ id: 't', d: 6, de: 'Roma', a: 'Florencia', boleto: 'Q' }])[0].t);
});
ok('D-T1 si hay dos candidatos (6 y 8) no se elige: «posibles», tramo sin cubrir', () => {
  const a = { id: 'a', d: 6, de: 'Roma', a: 'Nápoles', boleto: 'Q' }, b = { id: 'b', d: 8, de: 'Roma', a: 'Nápoles', boleto: 'Q2' }, x = tramos([a, b]);
  assert.ok(!x[0].t); assert.deepEqual(x[0].posibles.map(p => p.id), ['a', 'b']);
  assert.equal(R.coberturaViaje({ ciudades, traslados: [a, b] }).tramosResueltos, 0);
});
ok('D-T1 el día exacto manda: con traslado del 7 y otro del 6, el del 7 cubre y el del 6 queda suelto', () => {
  const a = { id: 'a', d: 6, de: 'Roma', a: 'Nápoles', boleto: 'Q' }, b = { id: 'b', d: 7, de: 'Roma', a: 'Nápoles', boleto: 'Q2' }, x = tramos([a, b]);
  assert.equal(x[0].t, b); assert.equal(x[0].desfase, undefined); assert.ok(!x[0].posibles);
});
ok('D-T1 un traslado nunca cubre dos tramos', () => {
  const t = { id: 't', d: 6, de: 'Roma', a: 'Nápoles', boleto: 'Q' }; assert.equal(tramos([t]).filter(x => x.t === t).length, 1);
});
ok('D-T1 se conservan T14: sin registros 4 tramos; traslado del día exacto; fecha vacía no cubre', () => {
  assert.equal(tramos([]).length, 4);
  assert.equal(tramos([{ id: 't', d: 7, de: 'Roma', a: 'Nápoles' }])[0].t.id, 't');
  assert.ok(!tramos([{ id: 't', d: null, de: 'Roma', a: 'Nápoles' }])[0].t); assert.ok(!tramos([{ id: 't', d: '', de: 'Roma', a: 'Nápoles' }])[0].t);
});

// ---- D-G1: quién elige primero ----
const emp = x => [{ id: 'empate', texto: 'x', osv: true, lau: true, version: 1, primer_turno: null, ...x }];
ok('D-G1 una sola persona eligió: NO está acordado y se sabe quién falta', () => {
  const e = R.primerTurnoEstado(emp({ primer_turno_osv: 'lau' }));
  assert.equal(e.estado, 'falta_uno'); assert.equal(e.acordado, null); assert.equal(e.picks.osv, 'lau'); assert.equal(e.picks.lau, null);
  assert.equal(R.primerTurnoAcordado(emp({ primer_turno_osv: 'lau' })), null);
});
ok('D-G1 eligieron distinto: «distintos», nada acordado', () => { const e = R.primerTurnoEstado(emp({ primer_turno_osv: 'lau', primer_turno_lau: 'osv' })); assert.equal(e.estado, 'distintos'); assert.equal(e.acordado, null); });
ok('D-G1 acordado solo cuando lo dice el servidor (primer_turno), no por las elecciones sueltas', () => {
  const sin = R.primerTurnoEstado(emp({ primer_turno_osv: 'lau', primer_turno_lau: 'lau' })); assert.equal(sin.estado, 'coinciden'); assert.equal(sin.acordado, null);
  const e = R.primerTurnoEstado(emp({ primer_turno_osv: 'lau', primer_turno_lau: 'lau', primer_turno: 'lau' })); assert.equal(e.estado, 'acordado'); assert.equal(e.acordado, 'lau');
});
ok('D-G1 nadie eligió: «ninguno»; sin fila empate no hay estado', () => { assert.equal(R.primerTurnoEstado(emp({})).estado, 'ninguno'); assert.equal(R.primerTurnoEstado([]), null); });

// ---- D-R3 (T16): una obligación, una fila; la fecha distinta queda como posible repetido ----
ok('D-R3 tarea y entrada de la misma actividad con fecha distinta: no se fusiona en silencio, se cuenta como posible', () => {
  const plan = [A('r9-bienal', 16, 'Bienal de Arquitectura: Giardini y Arsenale')];
  const H = R.revisar({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan, ciudades }, new Date('2032-04-01T12:00:00Z')).filter(h => h.regla === 'entrada_sin_reserva');
  const t = (fecha, txt) => ({ id: 'tt', txt, fecha, dueno: 'ambos' });
  const misma = R.contarFalta(H, [t('2032-05-16', 'Comprar boletos de la Bienal')], { plan }), otra = R.contarFalta(H, [t('2032-05-17', 'Comprar boletos de la Bienal')], { plan });
  assert.equal(misma.unidas, 1); assert.equal(misma.total, H.length);
  assert.equal(otra.unidas, 0); assert.equal(otra.posibles, 1); assert.equal(otra.total, H.length + 1);
});

console.log(`\n${n} bien, ${fallas} fallas`);
