// R9 · h_obligaciones: una sola cuenta de cobertura (S01.1, C04.1, C09.1, P05.1), sin doble conteo (S01.3, P02.1),
// filas de prueba aisladas (Q07, T36), entorno de los precios de hoteles (Q03, C04.2). Correr: node scripts/prueba_p9_obligaciones.mjs
import assert from 'node:assert';
import { revisar, coberturaViaje, vincularTareas, contarFalta, esPrueba, NO_REQUIERE_BOLETO, configurarFechas, NOMBRES, setIdioma, DIAS } from '../web/reglas.js';
import { entornoDeLlave } from '../supabase/functions/hoteles/logica.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('en');
const hoy = new Date('2032-04-01T12:00:00Z');
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = d <= 6 ? 'Roma' : d <= 9 ? 'Nápoles' : d <= 13 ? 'Florencia' : d <= 15 ? 'Siena' : 'Venecia';
const vacio = { lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], ciudades };
let n = 0; const t = (nombre, f) => { f(); n++; console.log('  ok ' + nombre); };
const ruta = H => H.filter(h => h.regla === 'traslado_falta' || h.regla === 'traslado_sin_boleto');

t('S01.1 viaje vacío: 15 noches, 5 bases y 4 tramos exigidos sin ningún registro (F01)', () => {
  const c = coberturaViaje({ ciudades });
  assert.equal(c.nochesTotal, 15); assert.equal(c.nochesCubiertas, 0); assert.equal(c.bases.length, 5);
  assert.deepEqual(c.bases.map(b => [b.ciudad, b.nNoches]), [['Roma', 4], ['Nápoles', 3], ['Florencia', 4], ['Siena', 2], ['Venecia', 2]]);
  assert.equal(c.tramosTotal, 4); assert.equal(c.tramosResueltos, 0); assert.ok(c.tramos.every(x => x.estado === 'sin_traslado'));
  assert.equal(c.pendientes, 19);
});
t('C04.1/T13 un hotel de 2 noches en una base de 4 deja 2 de 4: parcial, no «listo»', () => {
  const c = coberturaViaje({ ciudades, hoteles: [{ id: 'h', desde: 3, hasta: 5 }] });
  const roma = c.bases[0]; assert.equal(roma.cubiertas, 2); assert.equal(roma.nNoches, 4); assert.equal(roma.estado, 'parcial');
  assert.deepEqual(roma.huecos, [{ desde: 5, hasta: 7 }]); assert.equal(c.nochesCubiertas, 2); assert.equal(c.basesCompletas, 0);
  assert.equal(c.bases[1].estado, 'sin_hotel');
});
t('T13 editar y quitar un hotel recalcula la noche exacta; un hotel borrado no cubre', () => {
  const h = { id: 'h', desde: 3, hasta: 7 };
  assert.equal(coberturaViaje({ ciudades, hoteles: [h] }).bases[0].estado, 'cubierta');
  assert.equal(coberturaViaje({ ciudades, hoteles: [{ ...h, hasta: 6 }] }).bases[0].cubiertas, 3);
  assert.equal(coberturaViaje({ ciudades, hoteles: [{ ...h, borrado: '2032-04-01' }] }).nochesCubiertas, 0);
  const dos = coberturaViaje({ ciudades, hoteles: [{ id: 'a', desde: 3, hasta: 6 }, { id: 'b', desde: 5, hasta: 8 }] });
  assert.equal(dos.nochesCubiertas, 5, 'dos hoteles que se traslapan no cuentan una noche dos veces');
});
t('T13 un hotel de otra base no cubre las noches de Roma: la cobertura es por base y por fecha', () => {
  const c = coberturaViaje({ ciudades, hoteles: [{ id: 'n', ciudad: 'Napoles', desde: 3, hasta: 7 }] });
  assert.equal(c.nochesCubiertas, 0); assert.equal(coberturaViaje({ ciudades, hoteles: [{ id: 'n', ciudad: 'Rome', desde: 3, hasta: 7 }] }).nochesCubiertas, 4, 'el nombre en inglés cuenta como la misma ciudad');
  assert.equal(coberturaViaje({ ciudades, hoteles: [{ id: 'n', desde: 3, hasta: 7 }] }).nochesCubiertas, 4, 'sin ciudad en el hotel solo cuenta la fecha');
});
t('S01.1 todo cubierto: 15 de 15, 5 bases completas, sin pendientes', () => {
  const hoteles = [[3, 7], [7, 10], [10, 14], [14, 16], [16, 18]].map(([desde, hasta], i) => ({ id: 'h' + i, desde, hasta, confirmacion: 'C' + i })); // ronda 2: con número de confirmación (sin él, la base queda «registrada, sin confirmar»)
  const tras = [7, 10, 14, 16].map(d => ({ id: 't' + d, d, de: ciudades[d - 1], a: ciudades[d], boleto: 'ABC' }));
  const c = coberturaViaje({ ciudades, hoteles, traslados: tras });
  assert.equal(c.nochesCubiertas, 15); assert.equal(c.basesCompletas, 5); assert.equal(c.tramosResueltos, 4); assert.equal(c.pendientes, 0);
  assert.equal(revisar({ ...vacio, hoteles, traslados: tras }, hoy).filter(h => h.regla === 'noche_sin_hotel' || h.regla.startsWith('traslado')).length, 0);
});
t('C09.1/P05.1 los pendientes de la portada y los avisos de Pendientes salen del mismo cálculo', () => {
  const E = { ...vacio, hoteles: [{ id: 'h', desde: 3, hasta: 5 }], traslados: [{ id: 't', d: 7, de: 'Roma', a: 'Nápoles' }] };
  const c = coberturaViaje(E), H = revisar(E, hoy);
  assert.equal(H.filter(h => h.regla === 'noche_sin_hotel').length, c.nochesFaltan.length);
  assert.equal(ruta(H).length, c.tramosPend.length);
  assert.equal(c.pendientes, c.nochesFaltan.length + c.tramosPend.length);
});
t('S01.1 «no requiere boleto» es una decisión explícita y resuelve el tramo; sin ella el tramo sigue pendiente', () => {
  const E = { ...vacio, traslados: [{ id: 't', d: 7, de: 'Roma', a: 'Nápoles', boleto: NO_REQUIERE_BOLETO }, { id: 'u', d: 10, de: 'Nápoles', a: 'Florencia' }] };
  const c = coberturaViaje(E);
  assert.equal(c.tramos.find(x => x.d === 7).estado, 'no_requiere'); assert.equal(c.tramos.find(x => x.d === 10).estado, 'sin_boleto');
  assert.equal(c.tramosResueltos, 1);
  const H = ruta(revisar(E, hoy)); assert.ok(!H.some(h => h.d === 7), 'el tramo sin boleto necesario no genera aviso'); assert.ok(H.some(h => h.d === 10 && h.regla === 'traslado_sin_boleto'));
});
t('Q07/T07 una fila de prueba no entra en cobertura, pendientes ni tareas, y sigue en los datos', () => {
  assert.equal(esPrueba({ origen: 'prueba' }), true); assert.equal(esPrueba({ fuente: 'prueba' }), true); assert.equal(esPrueba({ origen: 'manual' }), false); assert.equal(esPrueba(null), false);
  const hotelQA = { id: 'q', desde: 3, hasta: 18, origen: 'prueba' };
  assert.equal(coberturaViaje({ ciudades, hoteles: [hotelQA] }).nochesCubiertas, 0, 'el hotel de prueba no cubre noches reales');
  const trasQA = { id: 'q', d: 7, de: 'Roma', a: 'Nápoles', boleto: 'X', origen: 'prueba' };
  assert.equal(coberturaViaje({ ciudades, traslados: [trasQA] }).tramosResueltos, 0);
  const base = { ...vacio, plan: [{ id: 'p', d: 5, h: '10:00', quien: 'ambos', txt: 'AUDIT V45', boleto_obligatorio: true, origen: 'prueba' }], tareas: [{ id: 'k', txt: 'AUDIT prueba', fecha: '2032-04-10', origen: 'prueba' }] };
  const H = revisar(base, hoy); assert.ok(!H.some(h => h.regla === 'entrada_sin_reserva' || h.regla === 'tarea'), 'ni la entrada ni la tarea de prueba generan avisos');
  assert.equal(contarFalta(H, base.tareas).tareas, 0);
  assert.ok(revisar({ ...base, plan: [{ ...base.plan[0], origen: 'manual' }] }, hoy).some(h => h.regla === 'entrada_sin_reserva'), 'sin la marca, la misma fila sí cuenta');
});
t('S01.3/T16 una tarea y un aviso con la misma entidad y fecha se cuentan una vez', () => {
  const plan = [{ id: 'uf', d: 9, h: '10:00', quien: 'ambos', txt: 'Galería Uffizi', boleto_obligatorio: true }];
  const tareas = [{ id: 'k', txt: 'Comprar entradas Uffizi', fecha: '2032-05-09' }];
  const H = revisar({ ...vacio, plan, tareas }, hoy).filter(h => h.sev !== 'info' && h.regla !== 'tarea' && h.regla !== 'noche_sin_hotel' && !h.regla.startsWith('traslado'));
  const v = vincularTareas(H, tareas, { plan }); assert.equal(v.unidos.length, 1); assert.equal(v.posibles.length, 0);
  const sin = contarFalta(H, tareas), con = contarFalta(H, tareas, { plan });
  assert.equal(sin.total, 2); assert.equal(con.total, 1); assert.equal(con.unidas, 1); assert.equal(con.itinerario + con.tareas, con.total);
});
t('S01.3 si no es inequívoco, queda «posible repetido» y se cuentan las dos (nada se fusiona en silencio)', () => {
  const plan = [{ id: 'uf', d: 9, h: '10:00', quien: 'ambos', txt: 'Galería Uffizi', boleto_obligatorio: true }];
  const H = revisar({ ...vacio, plan }, hoy).filter(h => h.regla === 'entrada_sin_reserva');
  // w_todo_trip (A1): sin ninguna fecha ya NO es dudoso (nada contradice la obligación): se une y dice que no trae fecha. Aquí solo queda la fecha que contradice.
  for (const fecha of ['2032-05-17']) {
    const tareas = [{ id: 'k', txt: 'Comprar entradas Uffizi', fecha }];
    const v = vincularTareas(H, tareas, { plan }); assert.equal(v.unidos.length, 0); assert.equal(v.posibles.length, 1);
    const c = contarFalta(H, tareas, { plan }); assert.equal(c.total, 2); assert.equal(c.posibles, 1);
  }
  const dos = [{ id: 'k1', txt: 'Comprar entradas Uffizi', fecha: '2032-05-09' }, { id: 'k2', txt: 'Uffizi entradas', fecha: '2032-05-09' }];
  const v2 = vincularTareas(H, dos, { plan }); assert.equal(v2.unidos.length, 0); assert.equal(v2.posibles.length, 2, 'dos candidatas para un aviso: decide la persona');
});
t('S01.3/A1 una tarea sin fecha y misma entidad (única) se une al aviso y se cuenta una vez', () => {
  const plan = [{ id: 'uf', d: 9, h: '10:00', quien: 'ambos', txt: 'Galería Uffizi', boleto_obligatorio: true }], tareas = [{ id: 'k', txt: 'Comprar entradas Uffizi', fecha: null }];
  const H = revisar({ ...vacio, plan }, hoy).filter(h => h.regla === 'entrada_sin_reserva');
  const v = vincularTareas(H, tareas, { plan }); assert.equal(v.unidos.length, 1); assert.equal(v.unidos[0].sinFecha, true); assert.equal(v.posibles.length, 0);
  assert.equal(contarFalta(H, tareas, { plan }).total, 1);
});
t('S01.3 una tarea hecha no confirma la reserva: el aviso sigue y se señala', () => {
  const plan = [{ id: 'uf', d: 9, h: '10:00', quien: 'ambos', txt: 'Galería Uffizi', boleto_obligatorio: true }];
  const tareas = [{ id: 'k', txt: 'Comprar entradas Uffizi', fecha: '2032-05-09', hecho: true }];
  const H = revisar({ ...vacio, plan, tareas }, hoy).filter(h => h.regla === 'entrada_sin_reserva');
  assert.equal(H.length, 1); const v = vincularTareas(H, tareas, { plan }); assert.equal(v.hechasSinConfirmar.length, 1);
  assert.equal(contarFalta(H, tareas, { plan }).total, 1);
});
t('S01.3 tarea de traslado y de hotel con ciudades y fecha exactas se unen al aviso', () => {
  const tareas = [{ id: 'a', txt: 'Boletos tren Roma Napoles', fecha: '2032-05-07' }, { id: 'b', txt: 'Reservar hotel en Florencia', fecha: '2032-05-10' }];
  const H = revisar({ ...vacio, tareas }, hoy).filter(h => h.regla === 'traslado_falta' || (h.regla === 'noche_sin_hotel' && h.d === 10)); // en la app los avisos de noches ya vienen agrupados por estancia
  const v = vincularTareas(H, tareas, { plan: [] });
  assert.ok(v.unidos.some(x => x.t.id === 'a' && x.h.regla === 'traslado_falta'), 'tren Roma-Nápoles'); assert.ok(v.unidos.some(x => x.t.id === 'b' && x.h.regla === 'noche_sin_hotel'), 'hotel Florencia');
});
t('Q03/C04.2 el entorno de la llave: solo una llave de producción quita el aviso de prueba', () => {
  assert.deepEqual(entornoDeLlave('sand_abc'), { sandbox: true, entorno: 'prueba' });
  assert.deepEqual(entornoDeLlave(''), { sandbox: true, entorno: 'prueba' });
  assert.deepEqual(entornoDeLlave('algo_raro'), { sandbox: true, entorno: 'prueba' });
  assert.deepEqual(entornoDeLlave('prod_abc'), { sandbox: false, entorno: 'produccion' });
  assert.equal(entornoDeLlave('prod_abc', 'prueba').sandbox, true); assert.equal(entornoDeLlave('sand_abc', 'produccion').sandbox, false);
});
assert.equal(DIAS.length, 16);
console.log(`ok ${n} pruebas de p9 obligaciones`);
