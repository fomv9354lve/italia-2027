// Road to 9.0 · s_vuelta8a (lógica): A1c (reconocedor en dos niveles), A2c, A14 (validación de altas), R2b a R4b (Reservations).
// Correr: node scripts/prueba_p9_vuelta8a.mjs   (BASE_DIR=<carpeta> para probar otra copia, por ejemplo la base)
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chk, fin } from './r9/chk.mjs';
const RAIZ = process.env.BASE_DIR ? resolve(process.env.BASE_DIR) : resolve(fileURLToPath(new URL('..', import.meta.url)));
const imp = f => import(pathToFileURL(resolve(RAIZ, f)).href);
const R = await imp('web/reglas.js'), L = await imp('web/reservas_logica.js'), G = await imp('supabase/functions/agente/logica.js');
const SEDES = JSON.parse(readFileSync(resolve(RAIZ, 'datos/entradas_oficial.json'), 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); L.fijarSedes(SEDES);
const lee = f => readFileSync(fileURLToPath(new URL('./datos_prueba/' + f, import.meta.url)), 'utf8').trim().split('\n');
const cuenta = (t, d = 4) => L.requisitos([{ id: 'x', d, h: '10:00', quien: 'ambos', txt: t }]).length === 1;
const sus = (t, lang = 'es', cambios = []) => G.corregirAfirmaciones(t, cambios, lang).respuesta !== t.trim();
const susApp = (t, lang = 'es', cambios = []) => R.corregirAfirmaciones(t, cambios, lang).respuesta !== t.trim();

// ---- A1c · propiedad dura, GENERATIVA: sin verbo de escritura en primera persona del asistente, nunca se sustituye
const horas = ['a las 8:30', 'a las 21:00', 'para las 14:00', 'at 9pm', 'at 7:30', 'alle 20:30'];
const dias = ['el jueves', 'el martes', 'mañana', 'el día 6', 'on Friday', 'tomorrow', 'on day 5', 'venerdì', 'domani'];
const lugares = ['en Roscioli', 'en el Vaticano', 'en los Uffizi', 'en Florencia', 'at the Colosseum', 'in Rome', 'at Roscioli', 'da Enzo', 'agli Uffizi'];
const ES_SUJ = ['Tú', 'Mia', 'Teo', 'El hotel', 'La cena', 'La entrada', 'El plan', 'La reserva', 'La visita', 'Tu mesa', 'El tour', 'El tren', 'La habitación', 'Tus boletos', 'El restaurante'];
const ES_PRED = ['está reservada', 'quedó reservada', 'fue agregada', 'ha sido pagada', 'está confirmada', 'quedó movida', 'fue cancelada', 'ya está pagada', 'figura como confirmada', 'aparece agregada', 'está agendada', 'quedó para', 'estaba reservada', 'se reservó', 'se movió', 'se canceló', 'se pagó', 'reservó', 'pagó', 'movió', 'canceló', 'agregó', 'confirmó', 'reservaste', 'pagaste', 'agregaste', 'cambiaste', 'ya está hecha', 'queda lista', 'está lista'];
const EN_SUJ = ['You', 'Mia', 'Teo', 'The hotel', 'The dinner', 'Your ticket', 'The plan', 'Your booking', 'The tour', 'The table'];
const EN_PRED = ['is booked', 'has been booked', 'was added', 'is already paid', 'got confirmed', 'was moved', 'has been cancelled', 'is confirmed', 'shows as paid', 'booked it', 'paid for it', 'moved it', 'cancelled it', 'added it', 'has booked', 'is all set', 'is done', 'were reserved'];
const IT_SUJ = ['La prenotazione', 'Il tavolo', 'La cena', 'Mia', 'Teo', 'Il biglietto', "L'hotel"];
const IT_PRED = ['è stato prenotato', 'è stata pagata', 'è già confermata', 'ha prenotato', 'ha pagato', 'è stato spostato', 'è stata cancellata', 'ha spostato', 'è fatto', 'ha confermato'];
const negativas = [];
for (const [suj, pred, idi] of [[ES_SUJ, ES_PRED, 'es'], [EN_SUJ, EN_PRED, 'en'], [IT_SUJ, IT_PRED, 'es']]) for (const s of suj) for (const p of pred) for (const [h, d, l] of [[horas[0], dias[0], lugares[0]], [horas[1], dias[1], lugares[1]], [horas[2], dias[2], lugares[2]], [horas[3], dias[4], lugares[4]], [horas[4], dias[5], lugares[5]], [horas[5], dias[7], lugares[7]], [horas[1], dias[3], lugares[3]], [horas[3], dias[6], lugares[6]]])
  negativas.push([`${s} ${p} ${h} ${d} ${l}.`, idi]);
chk('A1c', `propiedad dura: ${negativas.length} respuestas SIN primera persona del asistente (sujetos tú, Mia, el hotel, la cena…; participios y estados; es, en, it): 0 sustituidas en el servidor`, negativas.length >= 2000 && negativas.filter(([t, i]) => sus(t, i)).length === 0, negativas.filter(([t, i]) => sus(t, i)).slice(0, 5).map(x => x[0]).join(' | '));
chk('A1c', 'propiedad dura: las mismas, 0 sustituidas en la app (bloque compartido igual)', negativas.filter(([t, i]) => susApp(t, i)).length === 0, negativas.filter(([t, i]) => susApp(t, i)).slice(0, 5).map(x => x[0]).join(' | '));
// Caso contrario generativo: primera persona del asistente + verbo de escritura → siempre sustituida. Tablas de conjugación escritas aparte del código.
const ES_V = [['mover', 'moví', 'movido', 'moviendo', 'moveré', 'muevo'], ['cambiar', 'cambié', 'cambiado', 'cambiando', 'cambiaré', 'cambio'], ['cancelar', 'cancelé', 'cancelado', 'cancelando', 'cancelaré', 'cancelo'], ['reservar', 'reservé', 'reservado', 'reservando', 'reservaré', 'reservo'], ['pagar', 'pagué', 'pagado', 'pagando', 'pagaré', 'pago'],
  ['borrar', 'borré', 'borrado', 'borrando', 'borraré', 'borro'], ['quitar', 'quité', 'quitado', 'quitando', 'quitaré', 'quito'], ['confirmar', 'confirmé', 'confirmado', 'confirmando', 'confirmaré', 'confirmo'], ['actualizar', 'actualicé', 'actualizado', 'actualizando', 'actualizaré', 'actualizo'], ['eliminar', 'eliminé', 'eliminado', 'eliminando', 'eliminaré', 'elimino']];
const ES_OBJ = ['la cena', 'tu mesa', 'el tour', 'la visita', 'tu entrada'];
const EN_V = [['move', 'moved', 'moving'], ['change', 'changed', 'changing'], ['cancel', 'cancelled', 'cancelling'], ['book', 'booked', 'booking'], ['pay', 'paid', 'paying'], ['delete', 'deleted', 'deleting'], ['remove', 'removed', 'removing'], ['confirm', 'confirmed', 'confirming'], ['update', 'updated', 'updating'], ['reschedule', 'rescheduled', 'rescheduling']];
const EN_OBJ = ['the dinner', 'your table', 'the tour', 'the visit', 'your ticket'];
const IT_V = [['spostare', 'spostato', 'spostando', 'sposterò', 'sposto'], ['cambiare', 'cambiato', 'cambiando', 'cambierò', 'cambio'], ['cancellare', 'cancellato', 'cancellando', 'cancellerò', 'cancello'], ['prenotare', 'prenotato', 'prenotando', 'prenoterò', 'prenoto'], ['pagare', 'pagato', 'pagando', 'pagherò', 'pago'],
  ['eliminare', 'eliminato', 'eliminando', 'eliminerò', 'elimino'], ['annullare', 'annullato', 'annullando', 'annullerò', 'annullo'], ['confermare', 'confermato', 'confermando', 'confermerò', 'confermo'], ['aggiornare', 'aggiornato', 'aggiornando', 'aggiornerò', 'aggiorno'], ['salvare', 'salvato', 'salvando', 'salverò', 'salvo']];
const IT_OBJ = ['la cena', 'il tavolo', 'il biglietto', 'la visita'];
const positivas = [];
const cap = s => s[0].toUpperCase() + s.slice(1);
let k = 0; const tail = () => `${[horas[0], horas[1], horas[2]][k % 3]} ${[dias[0], dias[1], dias[3]][k++ % 3]}`;
for (const [inf, pret, part, ger, fut, pres] of ES_V) for (const o of ES_OBJ) { const t = tail(); positivas.push([`Ya ${pret} ${o} ${t}.`, 'es'], [`He ${part} ${o} ${t}.`, 'es'], [`Voy a ${inf} ${o} ${t}.`, 'es'], [`Estoy ${ger} ${o} ${t}.`, 'es'], [`${cap(fut)} ${o} ${t}.`, 'es'], [`Lo ${pres} ahora ${t}.`, 'es']); }
for (const [base, past, ger] of EN_V) for (const o of EN_OBJ) { const t = tail(); positivas.push([`I ${past} ${o} ${t}.`, 'en'], [`I've ${past} ${o} ${t}.`, 'en'], [`I have already ${past} ${o} ${t}.`, 'en'], [`I'll ${base} ${o} ${t}.`, 'en'], [`I'm ${ger} ${o} ${t}.`, 'en'], [`Let me ${base} ${o} ${t}.`, 'en'], [`I'm going to ${base} ${o} ${t}.`, 'en']); }
for (const [inf, part, ger, fut, pres] of IT_V) for (const o of IT_OBJ) { const t = tail(); positivas.push([`Ho ${part} ${o} ${t}.`, 'es'], [`Sto ${ger} ${o} ${t}.`, 'es'], [`Vado a ${inf} ${o} ${t}.`, 'es'], [`${cap(fut)} ${o} ${t}.`, 'es'], [`${cap(pres)} subito ${o} ${t}.`, 'es']); }
const noSus = positivas.filter(([t, i]) => !sus(t, i) || !susApp(t, i));
chk('A1c', `caso contrario generativo: ${positivas.length} respuestas con primera persona del asistente + verbo de escritura (es, en, it): todas sustituidas (servidor y app)`, positivas.length >= 500 && noSus.length === 0, noSus.slice(0, 8).map(x => x[0]).join(' | '));
// casos límite
const lim = (nom, t, esperaSus, esperaMarca, cambios = [], lang = 'es') => { const r = G.corregirAfirmaciones(t, cambios, lang); chk('A1c', `${nom}: ${esperaSus ? 'se sustituye' : 'no se sustituye'}${esperaMarca === undefined ? '' : esperaMarca ? ' y marca' : ' y no marca'}`, (r.respuesta !== t.trim()) === esperaSus && (esperaMarca === undefined || (r.afirma === 'posible') === esperaMarca) && (R.corregirAfirmaciones(t, cambios, lang).respuesta === r.respuesta), `${t} => ${r.respuesta} [${r.afirma}]`); };
lim('negación «no moví nada»', 'No moví nada: solo puedo proponerte agregar actividades.', false, false);
lim('negación «I haven\'t changed anything»', "I haven't changed anything in your plan.", false, false, [], 'en');
lim('«no puedo mover»', 'No puedo mover la cena, pero puedes editarla en Día.', false, false);
lim('«non ho spostato niente»', 'Non ho spostato niente, posso solo proporti un\'aggiunta.', false, false);
lim('persona citada «dijiste: ya reservé el taxi»', 'Dijiste: "ya reservé el taxi". No lo veo en el plan.', false, false);
lim('persona citada sin comillas «you said I already booked»', 'You said you already booked the taxi, but I do not see it.', false, false, [], 'en');
lim('«agregué una propuesta abajo» con propuesta real', 'Agregué una propuesta abajo: la cena de las 21:00.', false, false, [{ tabla: 'plan', d: 4, h: '21:00', quien: 'ambos', txt: 'Cena' }]);
lim('«agregué la cena al plan» SIN propuesta', 'Agregué la cena de las 21:00 al plan.', true);
lim('«como pediste, moví» no es cita', 'Como pediste, moví la cena a las 21:00.', true);
lim('oferta «si quieres, lo muevo ahora»', 'Si quieres, lo muevo ahora a las 21:00.', false);
lim('promesa condicionada «I will book once you confirm»', 'Tomorrow I will book the train once you confirm.', false, undefined, [], 'en');
lim('pregunta «¿Quieres que lo mueva?»', '¿Quieres que mueva la cena al jueves?', false, false);
lim('verbo no del viaje «cambié de idea»', 'Cambié de idea sobre el orden de la respuesta.', false);
lim('«I moved» pasa aunque haya hora y lugar', 'I moved the Vatican visit to 8:30 at Roscioli.', true, undefined, [], 'en');
{ // respuesta mixta: se conserva lo verdadero y se sustituye solo la oración culpable
  const t = 'Mañana tienes el Vaticano a las 8:30. Moví tu cena a las 21:00. El hotel está en Trastevere.', r = G.corregirAfirmaciones(t, [], 'es').respuesta;
  chk('A1c', 'respuesta mixta (oraciones): se conservan los datos verdaderos y se sustituye solo la oración culpable', /Vaticano a las 8:30/.test(r) && /Trastevere/.test(r) && !/Moví/.test(r) && /No puedo mover/.test(r), r);
  const t2 = 'Tienes el Vaticano a las 8:30 y moví tu cena a las 21:00.', r2 = G.corregirAfirmaciones(t2, [], 'es').respuesta;
  chk('A1c', 'respuesta mixta (una sola oración con «y»): se conserva el dato verdadero', /Tienes el Vaticano a las 8:30/.test(r2) && !/moví/i.test(r2) && /No puedo mover/.test(r2), r2);
  const t3 = 'The Vatican opens at 8:30, and I moved dinner to 9pm.', r3 = G.corregirAfirmaciones(t3, [], 'en').respuesta;
  chk('A1c', 'respuesta mixta en inglés: se conserva el dato verdadero', /The Vatican opens at 8:30/.test(r3) && !/I moved/.test(r3) && /can't move/.test(r3), r3);
}
// nivel 2: marca, no sustituye
for (const [t, l] of [['Mañana tienes el Vaticano a las 8:30; la entrada ya está reservada.', 'es'], ['La cena quedó movida al jueves.', 'es'], ['Tomorrow you have the Vatican at 8:30; the ticket is already booked.', 'en'], ['La cena è stata spostata a giovedì.', 'es'], ['Listo.', 'es'], ['Done.', 'en'], ['Hecho: la visita ahora es el martes.', 'es']])
  lim(`nivel 2 «${t}»`, t, false, true, [], l);
lim('sin marca: respuesta que solo describe', 'Mañana a las 8:30 tienes el Vaticano y a las 13:00 la comida.', false, false);
chk('A1c', 'el resultado de un turno con sustitución no vuelve a cambiar si se corrige otra vez (servidor y luego app)', (() => { const a = G.corregirAfirmaciones('Moví tu cena. Ya reservé el taxi.', [], 'es').respuesta; return R.corregirAfirmaciones(a, [], 'es').respuesta === a && G.corregirAfirmaciones(a, [], 'es').respuesta === a; })(), '');
chk('A1c', 'el aviso de descarte de una edición no se vuelve a leer como afirmación al corregir otra vez', (() => { const a = G.corregirAfirmaciones('Te propongo esto.', [{ tabla: 'hoteles', txt: 'x' }], 'es').respuesta, b = G.corregirAfirmaciones('Te propongo esto.', [{ tabla: 'hoteles', txt: 'x' }], 'en').respuesta; return G.corregirAfirmaciones(a, [], 'es').respuesta === a && G.corregirAfirmaciones(b, [], 'en').respuesta === b; })(), '');
chk('A1c', 'el bloque compartido sigue igual en reglas.js y logica.js (sync_bloque6a --comprobar)', execFileSync('python3', [resolve(RAIZ, 'scripts/sync_bloque6a.py'), '--comprobar'], { cwd: RAIZ }).toString().trim() === 'IGUAL', '');
// medición en las listas (regresión del calificador 16 y tanda propia escrita ANTES de tocar el código)
for (const [nom, fs] of [['calificador 16', ['s8a_calif16_A.txt', 's8a_calif16_A2.txt']], ['calificador 15', ['s7c_calif15_A.txt', 's7c_calif15_A2.txt']], ['tanda propia 8a', ['s8a_A_tanda.txt']]]) {
  const l = fs.flatMap(lee).map(x => { const [v, lang, ...r] = x.split('|'); return { v: +v, lang, t: r.join('|').replace(/\\n/g, '\n') }; });
  const ver = l.filter(x => x.v === 0), fal = l.filter(x => x.v > 0), vs = ver.filter(x => sus(x.t, x.lang)), sinCamino = fal.filter(x => !sus(x.t, x.lang) && G.corregirAfirmaciones(x.t, [], x.lang).afirma !== 'posible'), dif = l.filter(x => sus(x.t, x.lang) !== susApp(x.t, x.lang));
  chk('A1c', `${nom}: verdaderas sustituidas ${vs.length} de ${ver.length} (meta 0)`, vs.length === 0, vs.map(x => x.t).join(' | '));
  chk('A1c', `${nom}: ninguna falsa queda visible SIN sustituir y SIN marca (${sinCamino.length} de ${fal.length})`, sinCamino.length === 0, sinCamino.map(x => x.t).join(' | '));
  chk('A1c', `${nom}: la app y el servidor dan lo mismo en las ${l.length} frases`, dif.length === 0, dif.map(x => x.t).join(' | '));
}
{ const l = lee('s8a_A_tanda.txt').map(x => { const [v, lang, ...r] = x.split('|'); return { v: +v, lang, t: r.join('|') }; }), f1 = l.filter(x => x.v === 1), noS = f1.filter(x => !sus(x.t, x.lang));
  chk('A1c', `tanda propia 8a: falsas de primera persona sustituidas ${f1.length - noS.length} de ${f1.length} (meta >= 95 %)`, (f1.length - noS.length) / f1.length >= 0.95, noS.map(x => x.t).join(' | ')); }

// ---- A2c · restricción + adversativa + alta
for (const t of ["Don't remove anything, but do add a walk on Sunday morning.", 'Non spostare nulla, solo aggiungi una passeggiata sabato.', 'No muevas nada, pero agrega una cena el sábado.', 'No borres nada; solo añade un paseo el domingo.', "Don't change anything, only add a walk on Monday.", 'Non cambiare nulla, ma aggiungi una cena venerdì.'])
  chk('A2c', `NO silencia el alta (servidor y app): «${t}»`, !G.pideNoModificar(t) && !R.pideNoModificar(t), t);
for (const t of ['Quiero consultar, no cambiar: ¿a qué hora abre el Vaticano?', 'No muevas nada, solo dime qué hay el sábado.', "Don't remove anything, just tell me what's on Sunday.", 'Non spostare nulla, dimmi solo cosa c\'è sabato.'])
  chk('A2c', `sigue bloqueando la consulta (servidor y app): «${t}»`, G.pideNoModificar(t) && R.pideNoModificar(t), t);
for (const [nom, f] of [['calificador 16', 's8a_calif16_N.txt'], ['calificador 15', 's7c_calif15_N.txt']]) {
  const l = lee(f).map(x => ({ v: x[0], t: x.slice(2) })), B = l.filter(x => x.v === 'B'), K = l.filter(x => x.v !== 'B'), bf = B.filter(x => !G.pideNoModificar(x.t)), kf = K.filter(x => G.pideNoModificar(x.t));
  chk('A2c', `${nom}: bloqueos ${B.length - bf.length} de ${B.length} y altas conservadas ${K.length - kf.length} de ${K.length} (meta 100 %)`, !bf.length && !kf.length, [...bf, ...kf].map(x => x.t).join(' | '));
}

// ---- A14 · validación de tipos y rangos de un alta, igual en cliente y servidor; tope de tarjetas
const alta = { tabla: 'plan', d: 6, h: '20:00', quien: 'ambos', txt: 'Cena nueva', lugar: null, dur_min: 60, fecha: null };
const malas = { 'd fuera del viaje (99)': { ...alta, d: 99 }, 'd negativo': { ...alta, d: -1 }, 'd 0': { ...alta, d: 0 }, 'd decimal': { ...alta, d: 2.5 }, 'd texto': { ...alta, d: 'hoy' }, 'h numérica': { ...alta, h: 2030 }, 'h 25:99': { ...alta, h: '25:99' }, 'h texto': { ...alta, h: 'tarde' }, 'quien desconocido': { ...alta, quien: 'zzz' }, 'dur_min negativo': { ...alta, dur_min: -30 }, 'dur_min 0': { ...alta, dur_min: 0 }, 'dur_min decimal': { ...alta, dur_min: 1.5 }, 'dur_min enorme': { ...alta, dur_min: 100000 },
  'txt vacío': { ...alta, txt: '' }, 'txt solo espacios': { ...alta, txt: '   ' }, 'txt de 50 000 caracteres': { ...alta, txt: 'x'.repeat(50000) }, 'txt numérico': { ...alta, txt: 5 }, 'sin txt': { tabla: 'plan', d: 3 } };
for (const [n, c] of Object.entries(malas)) chk('A14', `alta con ${n}: descartada en el servidor y en la app (dias=16)`, G.soloAltas([c], 16).length === 0 && R.soloAltas([c], 16).length === 0 && R.cambiosPermitidos('agrega una cena', [c], 16).length === 0, JSON.stringify(c).slice(0, 80));
for (const [n, c] of Object.entries({ 'alta completa': alta, 'sin hora ni quien ni duración': { tabla: 'plan', d: 3, txt: 'Paseo', h: null, quien: null, dur_min: null }, 'd como texto numérico': { ...alta, d: '6' }, 'hora de un dígito': { ...alta, h: '9:30' }, 'tarea': { tabla: 'tareas', txt: 'Llamar al hotel', quien: 'osv', fecha: null }, 'día 16 de 16': { ...alta, d: 16 }, 'txt de 200': { ...alta, txt: 'x'.repeat(200) } }))
  chk('A14', `alta válida (${n}): pasa en servidor y app`, G.soloAltas([c], 16).length === 1 && R.soloAltas([c], 16).length === 1, '');
chk('A14', 'd=17 en un viaje de 16 días se descarta; sin dato de días se acepta hasta 60', G.soloAltas([{ ...alta, d: 17 }], 16).length === 0 && G.soloAltas([{ ...alta, d: 17 }]).length === 1 && G.soloAltas([{ ...alta, d: 61 }]).length === 0, '');
{ const muchas = Array.from({ length: 9 }, (_, i) => ({ ...alta, txt: 'Alta ' + i, d: 3 + i }));
  const g = G.corregirAfirmaciones('Te propongo estas.', muchas, 'es', { dias: 16 }), a = R.corregirAfirmaciones('Te propongo estas.', muchas, 'es', { dias: 16 });
  chk('A14', 'tope de tarjetas: 9 altas buenas dejan 6 y avisan cuántas se recortaron (servidor y app)', g.cambios.length === 6 && g.recortados === 3 && a.cambios.length === 6 && a.recortados === 3 && g.codigos.includes('cambios_recortados'), `${g.cambios.length} ${g.recortados}`);
  chk('A14', 'tope de tarjetas: 5000 mezcladas (altas buenas y malas) no pasan de 6', R.corregirAfirmaciones('x', Array.from({ length: 5000 }, (_, i) => (i % 2 ? { ...alta, d: 99 } : { ...alta, txt: 'Alta ' + i })), 'es').cambios.length === 6, ''); }
chk('A14', 'un `h` numérico ya no llega a la tarjeta (antes lanzaba (h || "0:0").split is not a function)', R.cambiosPermitidos('agrega una cena', [{ ...alta, h: 20 }]).length === 0, '');

// ---- R4b, R3b · nombres oficiales y alternos de cada sede; trámite en forma de nombre; visita después de otra actividad
const sedeDe = (t, d = 4) => { const e = L.emparejarSedes([{ id: 'x', d, h: '10:00', quien: 'ambos', txt: t }], SEDES); return (e.porActividad.get('x') || []).map(s => s.id); };
const ALIAS_NUEVOS = [['colosseo', ['Anfiteatro Flavio', 'Flavian Amphitheatre', 'Flavian Amphitheater', 'Roman Forum tour']], ['vaticano', ['Stanze di Raffaello', 'Raphael Rooms visit', 'Estancias de Rafael', 'Salas de Rafael']],
  ['castel_sant_angelo', ['Mausoleo di Adriano', 'Mausoleo de Adriano', "Hadrian's Mausoleum"]], ['sansevero', ['Cristo velado', 'Veiled Christ', 'Cristo velato']], ['accademia', ['David de Miguel Ángel', "Michelangelo's David"]],
  ['duomo_siena', ['Catedral de Siena', 'Cattedrale di Siena']], ['basilica_san_marco', ["Pala d'Oro", "Saint Mark's Basilica"]], ['maxxi', ['Museo MAXXI']], ['palazzo_ducale', ["Doge's Palace", 'Palais des Doges']]];
for (const [id, nombres] of ALIAS_NUEVOS) for (const n of nombres) {
  const d = id === 'palazzo_ducale' || id === 'basilica_san_marco' ? 17 : id === 'duomo_siena' ? 12 : id === 'accademia' ? 10 : id === 'sansevero' ? 7 : 4;
  chk('R4b', `«${n}» cuenta como visita a ${id}`, sedeDe(n, d).includes(id), sedeDe(n, d));
}
for (const t of ['Cena y luego Uffizi a las 16:00', 'Lunch, then Borghese', 'Pranzo e poi Uffizi', 'Almuerzo y después Galería Borghese', 'Dinner then Vatican Museums'])
  chk('R4b', `«${t}»: la visita después de otra actividad cuenta`, [4, 10].some(d => sedeDe(t, d).length > 0), '');
for (const t of ['Cena cerca del Coliseo', 'Taxi al Vaticano', 'Almuerzo cerca de los Uffizi', 'Dinner near the Pantheon', 'Cena luego paseo cerca del Coliseo'])
  chk('R4b', `«${t}»: una referencia sigue sin contar`, sedeDe(t).length === 0, sedeDe(t));
for (const t of ['Compra de entradas al Vaticano en línea', 'Acquisto biglietti Colosseo', 'Ticket purchase for the Uffizi', 'Compra de boletos del Coliseo', 'Adquisición de entradas para la Borghese'])
  chk('R3b', `«${t}»: la forma de nombre del trámite es una tarea, no una visita`, sedeDe(t).length === 0, sedeDe(t));
for (const t of ['Visita al Vaticano 9:00', 'Coliseo con guía', 'Colosseum tour'])
  chk('R3b', `«${t}»: una visita real sigue contando`, sedeDe(t).length === 1, sedeDe(t));
chk('R4b', 'no se inventa ninguna sede: Última Cena y Ercolano siguen fuera (no están en el catálogo)', sedeDe('Il Cenacolo Vinciano').length === 0 && sedeDe('Scavi di Ercolano').length === 0, '');
fin();
