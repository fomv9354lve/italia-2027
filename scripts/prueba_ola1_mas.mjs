// Ola 1 · paquete Más: lógica pura (historial, exportar, contraste). Correr: node scripts/prueba_ola1_mas.mjs
import { histFila, histLista, paqueteDatos, nombreArchivoDatos, contraste } from '../web/mas_ola1.js';
let ok = 0, mal = 0; const t = (n, c, x = '') => { if (c) { ok++; console.log('  ✓', n); } else { mal++; console.log('  ✗', n, x); } };
const R = { osv: 'Teo', lau: 'Mia' };
const f = (tabla, accion, quien, antes, despues) => ({ tabla, accion, quien, t: '2032-05-04T10:00:00Z', antes, despues });
console.log('Historial en lenguaje de viajero (LED-111)');
t('«postgres, insert in lugares» no se muestra', histFila(f('lugares', 'INSERT', 'postgres', null, { nombre: 'X' }), R, true) === null);
t('operación interna (votos, bitacora, posiciones) se omite', ['votos', 'bitacora', 'posiciones'].every(x => histFila(f(x, 'UPDATE', 'osv', {}, {}), R, true) === null));
// R5-1 (v53): toda fila de la bitácora sale con la misma forma; sin `detalle` la pantalla de Actividad entera dejaba de pintarse.
{ const filas = [f('plan', 'UPDATE', 'osv', { txt: 'Paseo', h: '10:00' }, { txt: 'Paseo', h: '11:30' }), f('perfil', 'UPDATE', 'lau', {}, {}), f('tareas', 'DELETE', 'osv', { txt: 'X' }, null), f('plan', 'UPDATE', 'osv', { txt: 'Paseo', borrado: false }, { txt: 'Paseo', borrado: true })];
  t('mover hora, perfil, quitar y borrar traen fila, completo y detalle', [true, false].every(en => filas.every(x => { const h = histFila(x, R, en); return h && Array.isArray(h.detalle) && typeof h.completo === 'string' && 'fila' in h && h.tabla; })));
  t('mover hora dice antes y después', JSON.stringify(histFila(filas[0], R, false).detalle).includes('10:00')); }
t('insert de Teo en inglés', histFila(f('lugares', 'INSERT', 'osv', null, { nombre: 'Pantheon' }), R, true).texto === 'Teo added a place: “Pantheon”');
t('insert de Mia en español', histFila(f('tareas', 'INSERT', 'lau', null, { txt: 'Revisar ETIAS' }), R, false).texto === 'Mia agregó una tarea: «Revisar ETIAS»');
t('un UPDATE que pone borrado se cuenta como «quitó», no como cambio', histFila(f('plan', 'UPDATE', 'osv', { txt: 'Cena', borrado: null }, { txt: 'Cena', borrado: '2032-05-04' }), R, false).texto === 'Teo quitó un punto del plan: «Cena»');
t('quitar el borrado es «restauró»', /restored/.test(histFila(f('plan', 'UPDATE', 'lau', { txt: 'Cena', borrado: 'x' }, { txt: 'Cena', borrado: null }), R, true).texto));
t('DELETE usa el nombre de antes', /removed a hotel: “Hotel Sole”/.test(histFila(f('hoteles', 'DELETE', 'osv', { nombre: 'Hotel Sole' }, null), R, true).texto));
t('traslado: de → a', /Roma → Florencia/.test(histFila(f('traslados', 'INSERT', 'osv', null, { de: 'Roma', a: 'Florencia' }), R, false).texto));
t('sin valores internos a la vista (osv, lau, nombres de tabla)', !/\b(osv|lau|insert|update|lugares)\b/i.test(histFila(f('lugares', 'UPDATE', 'osv', { nombre: 'A' }, { nombre: 'B' }), R, false).texto));
t('perfil: «actualizó sus preferencias de viaje»', histFila(f('perfil', 'UPDATE', 'lau', {}, {}), R, false).texto === 'Mia actualizó sus preferencias de viaje' && /updated their travel preferences/.test(histFila(f('perfil', 'UPDATE', 'osv', {}, {}), R, true).texto));
t('plan: cambio de hora = «movió X a las 12:00»', histFila(f('plan', 'UPDATE', 'osv', { txt: 'Comida', h: '13:00' }, { txt: 'Comida', h: '12:00' }), R, false).texto === 'Teo movió «Comida» a las 12:00');
const l = histLista([f('plan', 'INSERT', 'postgres', null, {}), f('tareas', 'INSERT', 'osv', null, { txt: 'A' }), f('tareas', 'INSERT', 'osv', null, { txt: 'A' }), f('pagos', 'INSERT', 'lau', null, { comercio: 'Bar', monto: 5, moneda: 'EUR' })], R, true, 25);
t('la lista quita internos y repetidos seguidos', l.length === 2 && /Bar, 5 EUR/.test(l[1].texto), JSON.stringify(l));
t('tope de filas', histLista(Array.from({ length: 50 }, (_, i) => ({ ...f('tareas', 'INSERT', 'osv', null, { txt: 'T' + i }), t: new Date(2032, 4, 1, 0, i).toISOString() })), R, true, 25).length === 25);
console.log('Exportar datos propios (LED-169)');
const p = paqueteDatos({ tareas: [{ id: 1 }], plan: [] }, { viajero: 'Teo' });
t('el paquete lleva fecha, viajero y todas las tablas cargadas', p.exportado && p.viajero === 'Teo' && Object.keys(p.tablas).join() === 'plan,tareas' && p.tablas.tareas[0].id === 1);
t('se puede serializar a JSON', JSON.parse(JSON.stringify(p)).tablas.tareas.length === 1);
t('nombre de archivo con fecha', nombreArchivoDatos(new Date('2032-05-04T12:00:00Z')) === 'insieme-mis-datos-2032-05-04.json');
console.log('Contraste (LED-119)');
t('#AE336E sobre blanco ≥ 4.5', contraste('#AE336E', '#FFFFFF') >= 4.5);
t('#c2186b es menos que #AE336E sobre blanco no: ambos pasan 4.5', contraste('#c2186b', '#FFFFFF') >= 4.5);
console.log(`\n${ok} de ${ok + mal} pruebas pasaron`); process.exit(mal ? 1 : 0);
