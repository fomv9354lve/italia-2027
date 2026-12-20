// Ola 4 · paquete falta: reglas puras (orden por consecuencia, mismo lugar cargado dos veces, conteo único).
import assert from 'node:assert';
import { revisar, ordenarFalta, grupoFalta, mismoLugar, contarFalta, configurarFechas, NOMBRES, setIdioma } from '../web/reglas.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('es');
const hoy = new Date('2032-04-01T12:00:00Z');
// orden: (a) tarea vencida o a <=30 días, (b) choque, (c) hospedaje (decisión del dueño, 16-dic-2026), (d) boleto, (e) voto, (f) lo demás; dentro, por fecha
const items = [
  { regla: 'ancla_sin_decidir', d: 4 }, { regla: 'noche_sin_hotel', d: 5 }, { regla: 'entrada_sin_reserva', d: 9, limite: '2032-04-10' },
  { regla: 'colchon_vuelo', d: 3 }, { tarea: true, fecha: '2032-04-20' }, { regla: 'cerrado', d: 3 }, { tarea: true, fecha: '2032-03-01' },
  { tarea: true, fecha: '2032-09-01' }, { tarea: true }, { tarea: true, importante: true }, { regla: 'entrada_sin_reserva', d: 4, limite: '2032-04-05' },
];
const o = ordenarFalta(items, hoy);
assert.deepEqual(o.map(h => grupoFalta(h, hoy)), [0, 0, 0, 1, 2, 3, 3, 4, 5, 5, 5], 'grupos en orden');
assert.deepEqual(o.slice(4, 7).map(h => h.regla), ['noche_sin_hotel', 'entrada_sin_reserva', 'entrada_sin_reserva'], 'el hospedaje va antes que las entradas');
assert.equal(o[0].fecha, '2032-03-01'); assert.equal(o[1].fecha, '2032-04-20'); assert.equal(o[2].importante, true);
assert.equal(o[5].limite, '2032-04-05', 'dentro del grupo, por fecha límite');
assert.ok(grupoFalta({ tarea: true, fecha: '2032-05-01' }, hoy) === 0 && grupoFalta({ tarea: true, fecha: '2032-05-02' }, hoy) === 5, '30 días exactos entra, 31 no');
assert.equal(grupoFalta({ tarea: true }, hoy), 5, 'sin fecha no sube');
// mismo lugar
const lug = {};
assert.ok(mismoLugar({ lugar_id: 'x', txt: 'A' }, { lugar_id: 'x', txt: 'B' }, lug), 'mismo id');
const P = (txt, lat, lng) => ({ txt, lat, lng });
assert.ok(mismoLugar(P('Museo Nacional', 40.8, 14.25), P('Museo Nacional (MANN)', 40.80027, 14.25), lug), '30 m y nombre contenido');
assert.ok(!mismoLugar(P('Museo Nacional', 40.8, 14.25), P('Pizzeria Da Michele', 40.80027, 14.25), lug), '30 m y nombres distintos');
assert.ok(!mismoLugar(P('Museo Nacional', 40.8, 14.25), P('Museo Nacional', 40.8045, 14.25), lug), '500 m');
// revisar: mismo lugar sale con su regla y no como choque; nombres distintos sí es choque
const base = { lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], ciudades: {} };
let H = revisar({ ...base, plan: [{ id: 'a', d: 8, h: '09:30', dur_min: 150, quien: 'ambos', txt: 'Museo Nacional', lat: 40.8, lng: 14.25 }, { id: 'b', d: 8, h: '10:00', dur_min: 150, quien: 'ambos', txt: 'Museo Nacional (MANN)', lat: 40.80027, lng: 14.25 }] }, hoy);
assert.equal(H.filter(h => h.regla === 'mismo_lugar').length, 1); assert.equal(H.filter(h => h.regla === 'choque_horario').length, 0);
assert.match(H.find(h => h.regla === 'mismo_lugar').txt, /Parece el mismo lugar cargado dos veces/); assert.equal(H.find(h => h.regla === 'mismo_lugar').evidencia.id, 'b');
H = revisar({ ...base, plan: [{ id: 'a', d: 8, h: '09:30', dur_min: 150, quien: 'ambos', txt: 'Museo Nacional', lat: 40.8, lng: 14.25 }, { id: 'b', d: 8, h: '10:00', dur_min: 150, quien: 'ambos', txt: 'Pizzeria', lat: 40.80027, lng: 14.25 }] }, hoy);
assert.equal(H.filter(h => h.regla === 'choque_horario').length, 1);
// conteo: itinerario (rojo/ámbar, sin 'tarea' ni info) + tareas abiertas
const c = contarFalta([{ sev: 'rojo', regla: 'x' }, { sev: 'ambar', regla: 'y' }, { sev: 'info', regla: 'z' }, { sev: 'rojo', regla: 'tarea' }], [{ id: 1 }, { id: 2, hecho: true }, { id: 3, borrado: '2032-01-01' }, { id: 4 }]);
// w_todo_trip (A11, A1): el resultado trae además cuántos pendientes ya tienen fecha límite y cuántas tareas repiten algo ya cubierto; aquí ninguno.
assert.deepEqual(c, { total: 4, itinerario: 2, tareas: 2, conFecha: 0, cubiertas: 0 });
console.log('ok: prueba_ola4_falta.mjs');
