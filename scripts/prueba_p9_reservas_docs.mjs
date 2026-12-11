// Road to 9.0 · paquete i_reservas_docs: lógica pura de Reservas y Documentos de viaje. Correr: node scripts/prueba_p9_reservas_docs.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../web/reglas.js';
import * as L from '../web/reservas_logica.js';
R.configurarFechas({ inicio: '2038-05-03', fin: '2038-05-18' }); R.setIdioma('es');
const DATOS = JSON.parse(readFileSync(new URL('../datos/entradas_oficial.json', import.meta.url), 'utf8')), SEDES = DATOS.sedes;
const DIAS = Array.from({ length: 16 }, (_, i) => i + 3);
let n = 0; const ok = (nom, f) => { try { f(); n++; console.log('  ok', nom); } catch (e) { console.log('  FALLA', nom, '|', e.message.split('\n')[0]); process.exitCode = 1; } };
const A = (id, d, h, txt, x = {}) => ({ id, d, h, txt, boleto_obligatorio: true, ...x });
const plan = [A('p3', 3, '15:00', 'Panteón, Piazza Navona y Fontana di Trevi'), A('p4', 4, '09:30', 'Coliseo, Foro Romano y Palatino', { compra_antes: '2038-04-04' }),
  A('p11', 11, '09:00', 'Galería Uffizi', { reservado: 'UF-1' }), A('p12', 12, '09:00', 'Galería de la Academia (David)'), A('p16', 16, '15:00', 'Bienal de Arquitectura: Giardini y Arsenale', { compra_antes: '2038-03-31' }),
  A('p17', 17, '09:30', 'Basílica de San Marcos y Palacio Ducal'), A('p5', 5, '17:00', 'Galleria Borghese'), { id: 'cena', d: 3, h: '21:00', txt: 'Cena en Trastevere' }];

ok('Q11 emparejar: Coliseo, Uffizi y Academia salen cada uno con su sede', () => {
  const emp = L.emparejarSedes(plan, SEDES), id = p => (emp.porActividad.get(p) || []).map(s => s.id);
  assert.deepEqual(id('p4'), ['colosseo']); assert.deepEqual(id('p11'), ['uffizi']); assert.deepEqual(id('p12'), ['accademia']); assert.deepEqual(id('p3'), ['panteon']); assert.deepEqual(id('p16'), ['biennale']);
  assert.equal(emp.porActividad.has('cena'), false, 'una cena no tiene sede');
});
ok('Q11 actividad agrupada: San Marcos y Palacio Ducal dan dos enlaces, una sola fila', () => {
  const emp = L.emparejarSedes(plan, SEDES), e = L.enlacesDeActividad(plan.find(p => p.id === 'p17'), emp, SEDES);
  assert.deepEqual(e.map(x => x.sede).sort(), ['basilica_san_marco', 'palazzo_ducale']); assert.ok(e.every(x => x.url.startsWith('https://')));
});
ok('Q11 estados: oficial, parcial y no confirmado (sin enlace)', () => {
  const emp = L.emparejarSedes(plan, SEDES), g = id => L.enlacesDeActividad(plan.find(p => p.id === id), emp, SEDES)[0];
  assert.equal(g('p16').estado, 'oficial'); assert.equal(g('p4').estado, 'parcial'); assert.ok(g('p4').url);
  assert.equal(g('p5').estado, 'no_confirmado'); assert.equal(g('p5').url, '', 'no confirmado no ofrece enlace');
  assert.equal(g('p16').venta_abre, '2026-12-01');
});
ok('Q11 emparejamiento dudoso: el MANN duplicado no recibe enlace', () => {
  const dup = [A('m1', 8, '09:30', 'Museo Arqueológico Nacional'), A('m2', 8, '10:00', 'Museo Archeologico Nazionale di Napoli (MANN)')];
  const emp = L.emparejarSedes(dup, SEDES); assert.ok(emp.ambiguas.has('mann'));
  assert.deepEqual(L.enlacesDeActividad(dup[0], emp, SEDES), []); assert.deepEqual(L.enlacesDeActividad(dup[1], emp, SEDES), []);
  const sola = L.emparejarSedes([dup[0]], SEDES); assert.equal(L.enlacesDeActividad(dup[0], sola, SEDES)[0].sede, 'mann');
});
ok('Q11 un duomo de Siena no se confunde con la cúpula de Florencia; sin datos, sin enlaces', () => {
  const emp = L.emparejarSedes([A('s', 14, '13:00', 'Duomo de Siena'), A('f', 10, '14:30', 'Duomo y Piazza della Signoria')], SEDES);
  assert.deepEqual(emp.porActividad.get('s').map(x => x.id), ['duomo_siena']); assert.deepEqual(emp.porActividad.get('f').map(x => x.id), ['duomo_cupola']);
  assert.deepEqual(L.enlacesDeActividad(plan[0], L.emparejarSedes(plan, []), []), []);
});
ok('Q11 solo https y solo de los datos', () => {
  assert.equal(L.httpsUrl('http://x.it'), ''); assert.equal(L.httpsUrl('javascript:alert(1)'), ''); assert.equal(L.httpsUrl('//x.it'), ''); assert.equal(L.httpsUrl('https://x.it/a'), 'https://x.it/a');
  const malo = L.enlaceDeSede({ id: 'x', sede: 'X', compra_oficial: 'http://inseguro.it', estado: 'oficial' }); assert.equal(malo.url, '');
  const emp = L.emparejarSedes(plan, SEDES), todas = plan.flatMap(p => L.enlacesDeActividad(p, emp, SEDES)), deDatos = new Set(SEDES.map(s => L.httpsUrl(s.compra_oficial)));
  assert.ok(todas.filter(e => e.url).every(e => deDatos.has(e.url)));
});
ok('C01.2 orden: plazo conocido primero (el más cercano arriba), luego plazo desconocido, al final lo reservado', () => {
  const o = L.ordenarReservas(plan).map(x => x.p.id);
  assert.deepEqual(o, ['p16', 'p4', 'p3', 'p5', 'p12', 'p17', 'p11']);
  const f = L.ordenarReservas(plan); assert.equal(f[0].plazo, '2038-03-31'); assert.equal(f[2].plazo, null, 'plazo desconocido es null, no «sin plazo»'); assert.equal(f.at(-1).pendiente, false);
});
ok('C01.1 T15 estados separados: gratis, impaga, parcial, pagada, cancelada', () => {
  const pagos = [{ plan_id: 'b', monto_eur: 20 }, { plan_id: 'c', monto_eur: 50 }, { plan_id: 'd', monto_eur: 30 }];
  const e = (p) => L.estadoReserva({ d: 4, ...p }, { pagos });
  assert.equal(e({ id: 'a', reservado: 'X1', costo_eur: 0 }).pago.tipo, 'gratis');
  assert.equal(e({ id: 'z', reservado: 'X1', costo_eur: 40 }).pago.tipo, 'sin_pagar');
  const par = e({ id: 'b', reservado: 'X1', costo_eur: 50 }); assert.equal(par.pago.tipo, 'parcial'); assert.equal(par.pago.pagado, 20);
  assert.equal(e({ id: 'c', reservado: 'X1', costo_eur: 50 }).pago.tipo, 'pagado');
  const can = e({ id: 'd', reservado: 'X1', costo_eur: 30, cancelada: true }); assert.equal(can.conf, 'cancelada'); assert.equal(can.pago.tipo, 'pagado', 'cancelar no borra el pago: son cosas distintas'); assert.equal(can.cancelada, true);
  assert.equal(e({ id: 'q', costo_eur: null }).pago.tipo, 'sin_dato', 'sin costo anotado es desconocido, no cero'); assert.equal(e({ id: 'q' }).conf, 'sin_reservar');
  assert.equal(e({ id: 'q', reservado: 'sí' }).codigo, '', '«sí» es reservado sin código'); assert.equal(e({ id: 'q', reservado: 'sí' }).conf, 'reservada');
  assert.equal(e({ id: 'q', reservado: 'X', reservado_d: 9 }).conf, 'otro_dia');
  assert.equal(L.estadoReserva({ id: 'a', d: 4, reservado: 'X', cancelada: true }, { tieneCancelada: false }).conf, 'reservada', 'sin la columna en la base no se afirma cancelación');
});
ok('C01.1 una cancelada no cuenta como reservada y sigue siendo pendiente', () => {
  assert.equal(L.reservaVigente({ d: 4, reservado: 'X' }), true); assert.equal(L.reservaVigente({ d: 4, reservado: 'X', cancelada: true }), false); assert.equal(L.reservaVigente({ d: 4, reservado: 'X', reservado_d: 5 }), false);
  const o = L.ordenarReservas([A('c', 4, '10:00', 'Uffizi', { reservado: 'X', cancelada: true })]); assert.equal(o[0].pendiente, true);
  const h = R.revisar({ plan: [A('c', 4, '10:00', 'Uffizi', { reservado: 'X', cancelada: true })], hoteles: [], traslados: [], slots: [], tareas: [], hoy: new Date('2038-03-01T12:00:00Z') });
  assert.ok(h.some(x => x.regla === 'entrada_sin_reserva'), 'To do vuelve a pedir la entrada');
});
ok('S01.2 denominador: sale del plan, no es un número fijo', () => {
  assert.equal(L.requisitos(plan).length, 7);
  assert.equal(L.requisitos([...plan, A('x', 9, '09:00', 'Pompeya')]).length, 8);
  assert.equal(L.requisitos(plan.filter(p => p.id !== 'p3')).length, 6);
  assert.equal(L.requisitos(plan.map(p => p.id === 'p3' ? { ...p, borrado: '2038-01-01' } : p)).length, 6, 'lo borrado no cuenta');
  assert.equal(L.requisitos(plan.map(p => p.id === 'p12' ? { ...p, boleto_obligatorio: false } : p)).length, 6);
  assert.equal(L.requisitos([]).length, 0);
});
ok('P02.2 T16 Bienal 16 contra 17: dos sentidos, nunca uno solo', () => {
  const t = { id: 't1', txt: 'Comprar boletos Bienal', fecha: '2038-05-17' }, sf = L.sentidosFecha(t, plan, DIAS);
  assert.equal(sf.actividad.id, 'p16'); assert.equal(sf.fechaPlan, '2038-05-16');
  assert.deepEqual(sf.igualarTarea, { id: 't1', fecha: '2038-05-16' }); assert.deepEqual(sf.moverPlan, { id: 'p16', d: 17 });
  const t2 = { id: 't2', txt: 'Bienal, lun 17' }, s2 = L.sentidosFecha(t2, plan, DIAS);
  assert.equal(s2.igualarTarea, null, 'solo texto: se edita la tarea'); assert.deepEqual(s2.editarTarea, { id: 't2' }); assert.deepEqual(s2.moverPlan, { id: 'p16', d: 17 });
  assert.equal(L.sentidosFecha({ id: 't3', txt: 'Comprar boletos Bienal', fecha: '2038-05-16' }, plan, DIAS), null, 'si coinciden no hay aviso');
  assert.equal(L.sentidosFecha({ id: 't4', txt: 'Revisar pasaportes', fecha: '2038-05-17' }, plan, DIAS), null);
});
ok('P02.2 MANN duplicado probable: 09:30 y 10:00 el mismo día se señalan, y se quedan las dos', () => {
  const dup = [A('m1', 8, '09:30', 'Museo Arqueológico Nacional'), A('m2', 8, '10:00', 'Museo Archeologico Nazionale di Napoli (MANN)'), A('o', 9, '09:30', 'Museo Arqueológico Nacional')];
  const r = L.posiblesRepetidos(dup, SEDES); assert.deepEqual(r.get('m1'), ['m2']); assert.deepEqual(r.get('m2'), ['m1']);
  assert.equal(L.posiblesRepetidos(plan, SEDES).size, 0, 'sin repetidos no hay marca');
  assert.equal(L.requisitos(dup).length, 3, 'no se borra ni se junta nada solo');
});
ok('C02.1 índice único: estancia, vuelo, traslado y actividad; código y archivo por separado', () => {
  const hot = [{ id: 'h1', nombre: 'Hotel A', desde: 3, hasta: 7, confirmacion: 'HB1', pagado_por: 'osv', cancela_hasta: '2038-04-20' }, { id: 'h2', nombre: 'Hotel B', desde: 7, hasta: 9 }];
  const tr = [{ id: 't1', d: 3, de: 'Casa', a: 'Roma', medio: 'Vuelo', boleto: 'AB12' }, { id: 't2', d: 7, de: 'Roma', a: 'Nápoles', medio: 'Tren', boleto: '' }];
  const g = new Map([['hotel:h1', { bytes: 10 }], ['p11', { bytes: 5 }]]);
  const f = L.indiceDocs({ hoteles: hot, traslados: tr, plan, guardados: g }), por = id => f.find(x => x.id === id);
  assert.deepEqual(f.map(x => x.tipo).filter((v, i, a) => a.indexOf(v) === i).sort(), ['actividad', 'estancia', 'traslado', 'vuelo']);
  assert.equal(por('h1').codigo, 'HB1'); assert.equal(por('h1').archivo, 'guardado'); assert.equal(por('h2').archivo, 'sin_archivo'); assert.equal(por('h2').codigo, '');
  assert.equal(por('t1').tipo, 'vuelo'); assert.equal(por('t1').archivo, 'no_guardado'); assert.equal(por('t1').codigo, 'AB12'); assert.equal(por('t2').codigo, '', 'sin código no se inventa uno');
  assert.equal(por('p11').archivo, 'guardado'); assert.equal(por('p11').codigo, 'UF-1'); assert.equal(por('p12').archivo, 'no_guardado');
  assert.equal(L.llaveArchivo.actividad(plan[0]), 'p3', 'misma llave que usan Día y la ficha: sin archivos duplicados');
});
ok('C02.3 T26 honestidad por dispositivo: sin lectura del teléfono no se afirma nada del archivo', () => {
  const f = L.indiceDocs({ hoteles: [{ id: 'h1', nombre: 'A', desde: 3, confirmacion: 'X' }], traslados: [], plan: [], guardados: null });
  assert.equal(f[0].archivo, 'sin_leer'); assert.notEqual(f[0].archivo, 'guardado');
  const v = L.indiceDocs({ hoteles: [{ id: 'h1', nombre: 'A', desde: 3, confirmacion: 'X' }], guardados: new Map() }); assert.equal(v[0].archivo, 'no_guardado', 'otro teléfono u otra cuenta: no guardado aquí');
});
ok('S05.5 archivos huérfanos: se señalan, no se pierden en silencio', () => {
  const g = [{ reserva_id: 'p11' }, { reserva_id: 'hotel:h1' }, { reserva_id: 'borrada' }, { reserva_id: 'hotel:viejo' }];
  const h = L.archivosHuerfanos({ guardados: g, hoteles: [{ id: 'h1' }], traslados: [], plan });
  assert.deepEqual(h.map(x => x.reserva_id), ['borrada', 'hotel:viejo']);
  assert.deepEqual(L.archivosHuerfanos({ guardados: g, hoteles: [{ id: 'otro' }], traslados: [], plan: plan.map(p => ({ ...p, borrado: 'x' })) }).length, 4, 'una reserva borrada deja su archivo huérfano');
  assert.deepEqual(L.archivosHuerfanos({ guardados: g }), [], 'sin viaje cargado no se afirma nada');
});
console.log(n + ' comprobaciones'); if (process.exitCode) console.log('HAY FALLAS');
