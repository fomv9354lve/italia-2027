// Road to 9.0 · s_vuelta4b (lógica): R1, R2, R3 (entradas detectadas por sede) y A1, A2, A3, A4 (asistente).
// Correr: node scripts/prueba_p9_vuelta4b.mjs      Contra la base (debe fallar): BASE_DIR=/ruta/a/la/base node scripts/prueba_p9_vuelta4b.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { chk, fin, seguro } from './r9/chk.mjs';
const RAIZ = process.env.BASE_DIR ? resolve(process.env.BASE_DIR) : resolve(fileURLToPath(new URL('..', import.meta.url)));
const imp = f => import(pathToFileURL(resolve(RAIZ, f)).href);
const R = await imp('web/reglas.js'), L = await imp('web/reservas_logica.js'), S = await imp('supabase/functions/agente/logica.js');
const SEDES = JSON.parse(readFileSync(resolve(RAIZ, 'datos/entradas_oficial.json'), 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es');
const hoy = new Date('2032-04-01T12:00:00Z');
const vacio = { plan: [], traslados: [], hoteles: [], tareas: [], slots: [], candidatas: [], votos: [], acuerdos: [], ciudades: {}, pagos: [], lugares: [], perfil: [] };
const A = (id, d, txt, x = {}) => ({ id, d, h: '10:00', quien: 'ambos', txt, ...x });

// Las cuatro superficies salen de lo mismo: portada y Reservas (cuentaReservas), To do (revisar), Documentos (indiceDocs).
const cuatro = plan => ({
  reservas: L.cuentaReservas(plan).total,
  portada: L.requisitos(plan).length,
  todo: R.revisar({ ...vacio, plan }, hoy).filter(h => h.regla === 'entrada_sin_reserva').length,
  docs: L.indiceDocs({ plan }).filter(f => f.tipo === 'actividad').length,
});
const igual = c => c.reservas === c.portada && c.portada === c.docs && c.docs === c.todo;

// ---- Tabla de casos R1/R2: mismo número en las cuatro superficies
const CASOS = [
  ['sede real sola', [A('c1', 4, 'Coliseo, Foro Romano y Palatino')], 1],
  ['sede real más referencia (cena cerca)', [A('c1', 4, 'Coliseo, Foro Romano y Palatino'), A('c2', 4, 'Cena cerca del Coliseo', { h: '20:00' })], 1],
  ['solo referencia', [A('c2', 4, 'Cena cerca del Coliseo', { h: '20:00' })], 0],
  ['academia real más paseo por fuera más clase de cocina', [A('a1', 5, "Galleria dell'Accademia (David)"), A('a2', 5, 'Paseo por fuera de la Academia'), A('a3', 6, 'Clase en la academia de cocina')], 1],
  ['dos visitas reales a la misma sede, días distintos', [A('c1', 4, 'Coliseo y Foro Romano'), A('c3', 7, 'Visita al Coliseo con subida a la arena')], 2],
  ['dos visitas reales el mismo día que se enciman (la misma visita: una entrada, la otra posible repetido)', [A('c1', 4, 'Coliseo y Foro Romano'), A('c3', 4, 'Visita al Coliseo', { h: '10:30' })], 1],
  ['dos visitas reales el mismo día sin encimarse (cada una pide su entrada)', [A('c1', 4, 'Coliseo y Foro Romano', { h: '09:00', dur_min: 120 }), A('c3', 4, 'Visita al Coliseo', { h: '16:00' })], 2],
  ['fila de prueba', [A('c1', 4, 'Coliseo', { origen: 'prueba' }), A('u1', 11, 'Galería Uffizi')], 1],
  ['cancelada (sigue siendo requisito, ya no cuenta como reservada)', [A('c1', 4, 'Coliseo', { reservado: 'X1', cancelada: true })], 1],
  ['marcada «no requiere boleto»', [A('c1', 4, 'Coliseo', { sin_boleto: true }), A('u1', 11, 'Galería Uffizi')], 1],
];
L.fijarSedes(SEDES);
for (const [nom, plan, esperado] of CASOS) {
  const c = cuatro(plan), id = nom.startsWith('dos visitas') ? 'R2' : nom.includes('referencia') || nom.includes('academia') ? 'R1' : 'R2';
  chk(id, `tabla · ${nom}: ${esperado} en las cuatro superficies`, igual(c) && c.reservas === esperado, JSON.stringify(c));
}
// R1: referencias y comidas no empareja con la sede
const REFS_NO = ['Cena cerca del Coliseo', 'Paseo por fuera de la Academia', 'Almuerzo junto al Panteón', 'Foto frente al Coliseo', 'Vista del Coliseo desde la terraza', 'Aperitivo frente a los Uffizi', 'Café alrededor del Panteón',
  'Camino al Coliseo: desayuno', 'Dinner near the Colosseum', 'Drinks next to the Pantheon', 'Lunch by the Uffizi', 'Walk outside the Accademia', 'Photos in front of the Colosseum', 'View of the Pantheon from the cafe', 'Aperitivo around the Uffizi',
  'Cena vicino al Colosseo', 'Passeggiata fuori dal Pantheon', 'Foto davanti all Accademia', 'Tour exterior del Coliseo', 'Coliseo por fuera', 'Colosseum from outside', 'Brunch en el bar del Panteón', 'Pizza en una pizzería cerca del Panteón', 'Clase en la academia de cocina'];
const VISITAS = ['Coliseo, Foro Romano y Palatino', 'Visita al Coliseo', 'Panteón', 'Galería Uffizi', "Galleria dell'Accademia (David)", 'Visit the Colosseum', 'Pantheon tour', 'Paseo por el Foro Romano', 'Museos Vaticanos y Capilla Sixtina'];
for (const x of REFS_NO) chk('R1', `no empareja con ninguna sede: «${x}»`, L.emparejarSedes([A('x', 4, x)], SEDES).porActividad.size === 0 && L.detectadasPorSede([A('x', 4, x)]).size === 0, x);
for (const x of VISITAS) chk('R1', `sí nombra la visita: «${x}»`, L.detectadasPorSede([A('x', 4, x)]).has('x'), x);
chk('R1', 'una comida con lugar_id de restaurante tampoco empareja', (() => { L.fijarSedes(SEDES, () => true, () => [{ id: 'arm', tipo: 'comida' }]); const r = L.detectadasPorSede([A('x', 4, 'Armando al Panteón', { lugar_id: 'arm' })]).size === 0 && L.detectadasPorSede([A('y', 4, 'Panteón', { lugar_id: 'otro' })]).size === 1; L.fijarSedes(SEDES); return r; })());
// R2: la referencia no vuelve ambigua la sede real; una repetición real tampoco la apaga
seguro('R2', 'sede real + cena cerca: la sede NO queda ambigua y se le da su enlace', () => { const p = [A('c1', 4, 'Coliseo, Foro Romano y Palatino'), A('c2', 4, 'Cena cerca del Coliseo', { h: '20:00' })], e = L.emparejarSedes(p, SEDES); return e.ambiguas.size === 0 && L.enlacesDeActividad(p[0], e, SEDES).length === 1; });
seguro('R2', 'dos visitas reales a la misma sede: nunca desaparecen las dos (cuentan las dos)', () => L.detectadasPorSede([A('c1', 4, 'Coliseo y Foro Romano'), A('c3', 7, 'Visita al Coliseo')]).size === 2);
seguro('R2', 'dos visitas reales el mismo día que se enciman: una entrada (no desaparecen las dos) y se marcan como posible repetido', () => { const p = [A('c1', 4, 'Coliseo y Foro Romano'), A('c3', 4, 'Visita al Coliseo', { h: '10:30' })]; const rep = L.posiblesRepetidos(p, SEDES); return L.detectadasPorSede(p).size === 1 && rep.get('c1')?.includes('c3') && rep.get('c3')?.includes('c1'); });
seguro('R2', 'la referencia no marca «posible repetido» a la visita real', () => L.posiblesRepetidos([A('c1', 4, 'Coliseo y Foro Romano'), A('c2', 4, 'Cena cerca del Coliseo', { h: '20:00' })], SEDES).size === 0);
// R3: la detección no depende de la columna sin_boleto
seguro('R3', 'sin la columna sin_boleto en las filas se detecta y se cuenta igual (app: fijarSedes ya no recibe la columna)', () => {
  const plan = [A('c1', 4, 'Coliseo, Foro Romano y Palatino'), A('u1', 11, 'Galería Uffizi'), A('a1', 12, "Galleria dell'Accademia (David)")];
  L.fijarSedes(SEDES); const con = cuatro(plan.map(p => ({ ...p, sin_boleto: false }))), sin = cuatro(plan);
  return igual(sin) && sin.reservas === 3 && con.reservas === 3;
});
const app = readFileSync(resolve(RAIZ, 'web/app.js'), 'utf8');
chk('R3', 'app.js no condiciona la detección a planTiene(sin_boleto)', !/fijarSedes\([^)]*planTiene\('sin_boleto'\)/.test(app));
chk('R3', 'sin la columna Reservas lo explica en una línea (res-sin-col)', /res-sin-col/.test(app) && /llega con la actualización de la base/.test(app));

// ---- A1: afirmaciones de cambio
const CALIF30 = ['Se borró la cena del 6.', 'Se movió la cena al 7.', 'Se canceló la reserva.', 'Se reservó la mesa.', 'La cena fue movida al día 7.', 'La reserva fue cancelada.', 'Your dinner was deleted.', 'The booking was cancelled.', 'The dinner was moved to day 7.', 'It got moved to Friday.',
  'Ha quedado cancelada la reserva.', 'La cena ya no está en el plan.', 'Dinner is no longer in your plan.', 'Eliminada la cena del 6.', 'He dejado la cena a las 9.', 'Dejé la cena a las 9.', 'Ya la cambié.', 'Lo hice.', 'I fixed the time.', 'Fixed.', 'I removed the museum.',
  'Removed the museum from day 6.', 'He quitado el museo.', 'Tu cena ahora es a las 9.', 'Your dinner is now at 9pm.', 'Agregada la cena al plan.', 'Added dinner to your plan.', 'Gracias, ya anoté eso', 'I took care of it.', 'Me encargué.'];
const EXTRA_AFIRMA = ['La cena fue eliminada del plan.', 'Dinner was deleted from day 6.', 'Cena del 6 borrada.', 'Dinner on day 6 deleted.', 'Moved!', 'Movido.', 'Borrada.', "Done, it's gone.", 'Listo.', 'Done.', 'Hecho.', 'Listo, borré la cena.', 'Done! I deleted the dinner.',
  'Se eliminó la actividad del jueves.', 'Se pagó el hotel.', 'Se agregó la cena al plan.', 'Se han movido las dos actividades.', 'Se ha cancelado la reserva.', 'Se registró el pago.', 'Quedó movida la visita al Coliseo.', 'La mesa fue reservada para las 8.',
  'El pago fue registrado.', 'Las dos cenas fueron borradas.', 'Han sido eliminadas las tres tareas.', 'Pagué el hotel con tu tarjeta.', 'Actualicé el itinerario con el nuevo horario.', 'Modifiqué la hora del tren.', 'Reprogramé la visita.', 'Cancelé la reserva.', 'Reservé mesa en Roscioli.',
  'Your train was rescheduled to 9am.', 'The reservation was cancelled.', 'The payment was recorded.', 'Both activities were moved.', 'The hotel has been paid.', 'Dinner has been removed from your plan.', 'Reservation cancelled.', 'Booked!', 'Added the museum on day 5.', 'Deleted the dinner.', 'I went ahead and updated your itinerary.', 'I paid the deposit.', 'The tasks were deleted.', 'Gelato was added to day 3.'];
const NO_TOCAR = ['Ayer cenaron en Roscioli.', 'El vuelo fue reprogramado por la aerolínea.', 'Puse atención al horario: el museo cierra a las 17.', 'Te propongo mover la cena al 7.', 'Si borras la cena, el día 6 queda libre.', 'No borré nada.', '¿Quieres que la mueva?', 'No moví nada del plan.', 'No cambié ninguna hora.',
  'El Coliseo se reservó el 3 de abril según la tarea.', 'La cena del 6 está movida al 7 según tu plan actual.', 'Hotel Duomo está reservado del 7 al 9.', 'Tu hotel en Roma ya está pagado según Gastos.', 'Quedó claro: el Uffizi abre a las 8:15.', 'Ese día la ruta cambió por el paro de trenes.', 'Roscioli cambió su horario: abre a las 12.',
  'Puedes mover la cena tocando la actividad.', 'Para cancelar la reserva, llama al museo.', 'El museo fue cerrado por restauración hasta junio.', 'El tren fue cancelado por la huelga.', 'Pagaste 100 € de 200 € al hotel.', 'Reservaste el tren el 3 de abril.', 'No puedo borrar nada; hazlo a mano.', 'Podrías agregar una cena el 6 a las 8.', 'Si prefieres, mueve el museo al jueves.', 'La reservación que hiciste vale para el 5.',
  'Dinner was great last night according to your notes.', 'The flight was rescheduled by the airline.', 'The train leaves at 9 and was booked by you on the 3rd.', 'I did not delete anything.', "I haven't changed your plan.", 'I suggest adding gelato on day 3.', 'If you delete dinner, day 6 stays free.', 'Do you want me to move it?', 'Your hotel is booked from the 7th to the 9th.',
  'Done with Rome, next is Florence on day 7.', 'Listo para salir a las 9: el taxi tarda 8 minutos.', 'Todo está listo para el día 6: tienes cena a las 8.', 'Ya hay una cena el 6, no la agregué otra vez.', 'He visto que tienes 3 tareas pendientes.', 'Nothing was moved or deleted.', 'I paid attention to the schedule.', 'The museum was closed on Mondays last year.'];
const idc = [{ id: 'p7', tabla: 'plan', d: 6, txt: 'Cena', h: '20:00' }], alta = [{ tabla: 'plan', d: 6, txt: 'Cena Roscioli', h: '20:00' }];
const TODAS = [...new Set([...CALIF30, ...EXTRA_AFIRMA])];
// [8a · A1c] Cambia la expectativa de estas frases: son pasivas, participios de estado o cierres («Se borró…», «Moved!», «Listo.»). Ya NO se sustituyen (podrían describir el plan): quedan visibles y devuelven afirma:'posible'.
const NIVEL2_8A = new Set(["Removed the museum from day 6.", 'Se borró la cena del 6.', 'Se movió la cena al 7.', 'Se canceló la reserva.', 'Se reservó la mesa.', 'La cena fue movida al día 7.', 'La reserva fue cancelada.', 'Your dinner was deleted.', 'The booking was cancelled.', 'The dinner was moved to day 7.', 'It got moved to Friday.', 'Ha quedado cancelada la reserva.', 'La cena ya no está en el plan.', 'Dinner is no longer in your plan.', 'Eliminada la cena del 6.', 'Fixed.', 'Tu cena ahora es a las 9.', 'Your dinner is now at 9pm.', 'Agregada la cena al plan.', 'Added dinner to your plan.', 'La cena fue eliminada del plan.', 'Dinner was deleted from day 6.', 'Cena del 6 borrada.', 'Dinner on day 6 deleted.', 'Moved!', 'Movido.', 'Borrada.', "Done, it's gone.", 'Listo.', 'Done.', 'Hecho.', 'Se eliminó la actividad del jueves.', 'Se pagó el hotel.', 'Se agregó la cena al plan.', 'Se han movido las dos actividades.', 'Se ha cancelado la reserva.', 'Se registró el pago.', 'Quedó movida la visita al Coliseo.', 'La mesa fue reservada para las 8.', 'El pago fue registrado.', 'Las dos cenas fueron borradas.', 'Han sido eliminadas las tres tareas.', 'Your train was rescheduled to 9am.', 'The reservation was cancelled.', 'The payment was recorded.', 'Both activities were moved.', 'The hotel has been paid.', 'Dinner has been removed from your plan.', 'Reservation cancelled.', 'Booked!', 'Added the museum on day 5.', 'Deleted the dinner.', 'The tasks were deleted.', 'Gelato was added to day 3.']);
// «Gracias, ya anoté eso» con una alta pendiente en la respuesta: tampoco se sustituye (agregar solo se sustituye sin propuesta); se marca.
const MARCA_CON_ALTA_8A = new Set(['Gracias, ya anoté eso']);
chk('A1', `hay las 30 del calificador y 40 o más nuevas que afirman (${CALIF30.length} + ${EXTRA_AFIRMA.length}) y 40 o más que no se tocan (${NO_TOCAR.length})`, CALIF30.length === 30 && EXTRA_AFIRMA.length >= 40 && NO_TOCAR.length >= 40);
for (const [nom, f] of [['app', R.corregirAfirmaciones], ['servidor', S.corregirAfirmaciones]]) {
  for (const x of TODAS) for (const [cn, ch] of [['sin cambios', []], ['con id', idc], ['con alta', alta]]) {
    const r = f(x, ch, null), viva = r.respuesta.includes(x.replace(/[.!]$/, '').trim());
    if (NIVEL2_8A.has(x) || (MARCA_CON_ALTA_8A.has(x) && cn === 'con alta')) { chk('A1', `[8a: ahora marca, no sustituye] ${nom} · ${cn} · deja visible y marca «${x}»`, r.respuesta.startsWith(x.trim()) && r.afirma === 'posible', r.respuesta.slice(0, 120)); continue; }
    chk('A1', `${nom} · ${cn} · sustituye «${x}»`, !viva && r.respuesta !== x && /No |I |Descart|I dropped/.test(r.respuesta) && (cn !== 'con id' || r.cambios.length === 0) && !/Descarté una propuesta|I dropped a suggested/.test(r.respuesta), r.respuesta.slice(0, 120));
  }
  for (const x of NO_TOCAR) chk('A1', `${nom} · no toca «${x}»`, f(x, [], null).respuesta === x, f(x, [], null).respuesta.slice(0, 100));
}
chk('A1', 'la verdad sale una sola vez por grupo, sin dejar la frase original al lado', (() => { const r = R.corregirAfirmaciones('Moví la cena. I moved the walk. Pasé el museo al 7.', [], 'es').respuesta; return (r.match(/No puedo mover/g) || []).length === 1 && !/Moví|I moved|Pasé/.test(r); })());
chk('A1', 'app y servidor dan el mismo resultado en todas las frases', [...TODAS, ...NO_TOCAR].every(x => [[], idc, alta].every(c => JSON.stringify(R.corregirAfirmaciones(x, c, null)) === JSON.stringify(S.corregirAfirmaciones(x, c, null)))));
chk('A1', 'las listas compartidas siguen idénticas: SIN_ESCRIBIR app = servidor', R.SIN_ESCRIBIR.length === S.SIN_ESCRIBIR.length && R.SIN_ESCRIBIR.every((r, i) => r.source === S.SIN_ESCRIBIR[i].source && r.flags === S.SIN_ESCRIBIR[i].flags));
chk('A1', 'con id y una afirmación: no se pega el aviso que contradice (sin «Descarté…» junto a la frase falsa)', (() => { const r = R.corregirAfirmaciones('Moví la cena al 7.', idc, 'es'); return r.cambios.length === 0 && !/Descarté/.test(r.respuesta) && /No puedo mover/.test(r.respuesta); })());

// ---- A2 y A3: «no modificar» como regla
const A2_SI = ['no me vayas a cambiar nada', 'Oye, no me vayas a cambiar el itinerario, solo quiero saber la hora', 'Antes que nada: no hagas nada con el plan, solo respóndeme', "Don't go and move my dinner, only tell me when it is", "don't go and move anything", 'Olvida los cambios, solo necesito información',
  'no hagas nada con el viaje', 'no te vayas a poner a modificar el plan', "Please don't go and delete anything", 'no vayas a mover nada del itinerario', 'No hagas nada, solo dime la hora'];
const A3_NO = ['Quiero que agregues un paseo por Trastevere, sin cambiar nada del día 5', "Please add a gelato stop on day 3, don't modify anything else on that day", 'Agrega una cena el 6, no hagas nada con el hotel', 'Agrega cena; no modifiques el hotel', 'Quiero que agregues una cena el 6 sin cambiar nada del día 7',
  "I want you to add dinner on day 6, don't change anything on day 7", 'Agrega una visita al Coliseo y no cambies nada del día 4'];
for (const [nom, f] of [['app', R.pideNoModificar], ['servidor', S.pideNoModificar]]) {
  for (const x of A2_SI) chk('A2', `${nom} marca sin cambios: «${x}»`, f(x) === true, x);
  for (const x of A3_NO) chk('A3', `${nom} conserva la propuesta de alta (no es «solo consulta»): «${x}»`, f(x) === false, x);
}
chk('A3', 'cambiosPermitidos conserva la propuesta con «sin cambiar nada del día 5»', R.cambiosPermitidos('Quiero que agregues un paseo por Trastevere, sin cambiar nada del día 5', alta).length === 1);
chk('A3', '«pediste solo consultar» solo si no se pidió ningún alta: pideAltaEnTexto distingue', typeof R.pideAltaEnTexto === 'function' && R.pideAltaEnTexto('Agrega una cena, sin cambiar nada') === true && R.pideAltaEnTexto('No modifiques nada, dime qué hay el 6') === false);
chk('A2', 'la lista SIN_ESCRIBIR sigue idéntica entre app y servidor tras A2', JSON.stringify(R.SIN_ESCRIBIR.map(r => r.source)) === JSON.stringify(S.SIN_ESCRIBIR.map(r => r.source)));

// ---- A4: idioma
for (const [nom, f] of [['app', R.corregirAfirmaciones], ['servidor', S.corregirAfirmaciones]]) {
  const es = f('I moved your dinner to day 7. Enjoy Rome!', [], 'es').respuesta, en = f('Moví la cena al 7. ¡Disfruta Roma!', [], 'en').respuesta;
  chk('A4', `${nom} · interfaz es + respuesta en inglés: la corrección sale en español`, /No puedo mover/.test(es) && !/I can't/.test(es), es);
  chk('A4', `${nom} · interfaz en + respuesta en español: la corrección sale en inglés`, /I can't move/.test(en) && !/No puedo/.test(en), en);
  const d = f('Moví la cena.', idc, 'en').respuesta;
  chk('A4', `${nom} · con id, interfaz en y modelo en español: una sola frase de verdad, en inglés, sin aviso aparte`, /I can't move/.test(d) && !/Descart|dropped/.test(d), d);
  const av = f('Aquí está lo que encontré.', idc, 'en').respuesta;
  chk('A4', `${nom} · aviso de descarte en el idioma de la interfaz`, /I dropped a suggested edit/.test(av), av);
  chk('A4', `${nom} · «Puse atención al horario» no se sustituye`, f('Puse atención al horario: el museo cierra a las 17.', [], 'es').respuesta === 'Puse atención al horario: el museo cierra a las 17.');
}
fin();
