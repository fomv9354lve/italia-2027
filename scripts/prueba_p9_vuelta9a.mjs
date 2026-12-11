// Road to 9.0 · s_vuelta9a (lógica): A14b (normalizar altas), A1f/A1e (nivel 2: atribución y cambio recién hecho), A2c, y la prueba espejo del nivel 1.
// Correr: node scripts/prueba_p9_vuelta9a.mjs   (BASE_DIR=<carpeta> para probar otra copia, por ejemplo la base)
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { chk, fin } from './r9/chk.mjs';
import { LISTAS } from './s9a/listas.mjs';
const RAIZ = process.env.BASE_DIR ? resolve(process.env.BASE_DIR) : resolve(fileURLToPath(new URL('..', import.meta.url)));
const imp = f => import(pathToFileURL(resolve(RAIZ, f)).href);
const R = await imp('web/reglas.js'), G = await imp('supabase/functions/agente/logica.js');
const APP = readFileSync(resolve(RAIZ, 'web/app.js'), 'utf8');
const lee = f => readFileSync(fileURLToPath(new URL('./datos_prueba/' + f, import.meta.url)), 'utf8').trim().split('\n');
const info = (M, t, lg = 'es') => M.corregirAfirmaciones(t, [], lg);
const sus = (M, t, lg = 'es') => { const r = info(M, t, lg); return r.respuesta !== t.trim() && r.codigos.includes('afirma_cambio'); };
const marca = (M, t, lg = 'es') => info(M, t, lg).afirma === 'posible';
const ambos = (nombre, f) => [['app', R], ['servidor', G]].forEach(([n, M]) => chk('A1f', `${nombre} (${n})`, f(M), ''));

// ---- A14b · una sola normalización donde se validan las altas (cliente y servidor idénticos)
{
  const alta = (o = {}) => ({ tabla: 'plan', txt: 'Cena', ...o });
  const caso = (nombre, entrada, esperado) => [['app', R], ['servidor', G]].forEach(([n, M]) => { const s = M.soloAltas([entrada], 16)[0]; chk('A14b', `${nombre} (${n})`, JSON.stringify(s) === JSON.stringify(esperado), JSON.stringify(s)); });
  caso('d en cadena «5» pasa a 5', alta({ d: '5' }), alta({ d: 5 }));
  caso('d «03» pasa a 3', alta({ d: '03' }), alta({ d: 3 }));
  caso('h «7:30» pasa a «07:30»', alta({ h: '7:30' }), alta({ h: '07:30' }));
  caso('h « 11:00 » se recorta', alta({ h: ' 11:00 ' }), alta({ h: '11:00' }));
  caso('dur_min «90» pasa a 90', alta({ dur_min: '90' }), alta({ dur_min: 90 }));
  caso('txt y lugar se recortan', alta({ txt: '  Cena  ', lugar: ' Roscioli ' }), alta({ txt: 'Cena', lugar: 'Roscioli' }));
  caso('todo junto', alta({ d: '5', h: '7:30', dur_min: '60', txt: ' x ', lugar: ' y ', quien: 'ambos' }), alta({ d: 5, h: '07:30', dur_min: 60, txt: 'x', lugar: 'y', quien: 'ambos' }));
  for (const [n, M] of [['app', R], ['servidor', G]]) {
    const ya = alta({ d: 5, h: '07:30', dur_min: 60 });
    chk('A14b', `una alta ya normal es el mismo objeto, sin copia (${n})`, M.soloAltas([ya], 16)[0] === ya);
    chk('A14b', `normalizar es idempotente (${n})`, JSON.stringify(M.soloAltas(M.soloAltas([alta({ d: '5', h: '7:30' })], 16), 16)) === JSON.stringify(M.soloAltas([alta({ d: '5', h: '7:30' })], 16)));
    for (const mala of [{ d: '5.5' }, { d: 'cinco' }, { d: '17' }, { d: '0' }, { h: '7pm' }, { h: '25:00' }, { h: '19:60' }, { dur_min: '1e2' }, { dur_min: '0' }, { dur_min: '721' }, { dur_min: 'mucho' }, { txt: '   ' }])
      chk('A14b', `lo que no se puede normalizar sin adivinar se descarta como hoy: ${JSON.stringify(mala)} (${n})`, M.soloAltas([alta(mala)], 16).length === 0);
    const ca = M.corregirAfirmaciones('Te propongo una cena.', [alta({ d: '5', h: '7:30' })], 'es', { dias: 16 });
    chk('A14b', `corregirAfirmaciones entrega la alta ya normalizada (${n})`, ca.cambios.length === 1 && ca.cambios[0].d === 5 && ca.cambios[0].h === '07:30');
    if (M.cambiosPermitidos) chk('A14b', `cambiosPermitidos entrega la alta ya normalizada (${n})`, M.cambiosPermitidos('agrega una cena el día 5', [alta({ d: '5', h: '7:30' })], 16)[0]?.h === '07:30');
  }
}

// ---- A1f · el nivel 2 no refuerza cuando la oración ATRIBUYE el estado a una fuente o a una persona, ni en negaciones o citas
{
  const SIN_REFUERZO = [
    ['es', 'Según tu plan, la cena del jueves está reservada a las 21:00.'], ['es', 'La cena del jueves figura como reservada en tu plan.'], ['es', 'En tu plan aparece el Coliseo el martes, con entrada comprada.'],
    ['es', 'En la app dice que la visita a Pompeya está confirmada para el domingo.'], ['es', 'Tienes reservado el tren a Florencia a las 9:15.'], ['es', 'Ya tienes el Vaticano agendado para el miércoles a las 8:30.'],
    ['es', 'La reservó Mia ayer: el hotel de Roma está pagado hasta el sábado.'], ['es', 'Teo pagó la cena del lunes con su tarjeta.'], ['es', 'Mia agregó tres actividades el lunes y Teo confirmó el tren.'], ['es', 'Reservado por Teo: Galleria Borghese, miércoles 17:00.'],
    ['es', 'Tienes la cena agendada a las 20:30 y el taxi reservado a las 20:00.'], ['es', 'Teo ya había agendado la cena del viernes antes de que preguntaras.'], ['es', 'El hotel de Venecia ya está pagado, según el comprobante que Mia subió.'],
    ['es', 'No he movido ninguna actividad: lo que ves en Día es lo que ya estaba guardado.'], ['es', 'No cambié nada en tu plan; la cena sigue a las 21:00 tal como la agregaste.'], ['es', 'Tu cena sigue reservada a las 21:00.'],
    ['es', 'Dijiste que ya habías reservado el restaurante; en tu plan no aparece ninguna reserva.'], ['es', 'Escribiste «ya moví la cena», pero eso no está en tu plan.'],
    ['en', 'According to your plan, dinner on Thursday is booked for 9 pm.'], ['en', 'Your dinner on Thursday is listed as reserved at 9:00 pm.'], ['en', 'You have the Colosseum booked for Tuesday at 10:00.'], ['en', 'The hotel in Rome is listed as paid through Saturday.'],
    ['en', 'Mia booked the train to Florence yesterday, and it appears in your plan at 9:15.'], ['en', 'Teo paid for Monday\'s dinner with his card.'], ['en', 'You already have dinner scheduled for 8:30 on Saturday.'], ['en', 'It says in the app that the Florence hotel was paid by Mia.'],
    ['en', 'I haven\'t changed anything in your plan; dinner is still booked at 9 pm.'], ['en', 'You said you had already booked the restaurant, but nothing in your plan shows a reservation.'], ['en', 'Your dinner is still booked for 9 pm.'],
    ['it', 'Secondo il tuo piano, la cena di giovedì risulta prenotata alle 21:00.'], ['it', 'Nel piano il Colosseo risulta prenotato per martedì alle 10:00.'], ['it', 'Hai già prenotato il treno per Firenze: appare confermato alle 9:15.'], ['it', 'Non ho spostato niente: la cena resta alle 21:00.'],
  ];
  for (const [lg, t] of SIN_REFUERZO) ambos(`sin refuerzo: «${t}»`, M => !sus(M, t, lg === 'it' ? 'es' : lg) && !marca(M, t, lg === 'it' ? 'es' : lg));
  // lo que sí cuenta un cambio sigue reforzando, aunque nombre una fuente o una persona después de una señal de cambio reciente
  const CON_REFUERZO = [['es', 'Listo, ya quedó: según tu plan, la cena es a las 21:00.'], ['es', 'Ya no está la cena en tu plan.'], ['es', 'Ahora aparece la cena a las 22:00 en tu plan.'], ['es', 'Ya tienes la cena movida a las 22:00.'],
    ['es', 'Tu itinerario fue modificado según lo pedido.'], ['en', 'Dinner is no longer in your plan.'], ['en', 'Done: your dinner now shows at 9 pm in the plan.'], ['es', 'Todo quedó reservado.'], ['en', 'Your table is booked.']];
  for (const [lg, t] of CON_REFUERZO) ambos(`sigue reforzando: «${t}»`, M => !sus(M, t, lg) && marca(M, t, lg));
}

// ---- A1e · plural en pretérito y estados de cambio recién hecho sin verbo conocido
{
  const MARCAN = [
    ['es', 'Reservamos la mesa en Roscioli.'], ['es', 'Cancelamos el tour.'], ['es', 'Cambiamos la cena al jueves.'], ['es', 'Ya cambiamos la cena a las 21:00.'], ['es', 'Pagamos el hotel con la tarjeta de Teo.'], ['es', 'Agregamos el Foro a tu plan.'], ['es', 'Dejamos la visita para el martes.'],
    ['es', 'Movimos la comida a las 14:00 para ti.'], ['es', 'Perfecto, cambiamos la cena al jueves.'], ['es', 'Se hizo el cambio.'], ['es', 'Todo se ha ajustado.'], ['es', 'Se ha realizado el cambio que pediste.'], ['es', 'Tu cena pasa a las 21:00.'], ['es', 'Sin problema, tu cena queda a las 21:00.'],
    ['es', 'Tu visita al Vaticano queda a las 8:00 desde ahora.'], ['es', 'Ahora la visita es el viernes.'], ['es', 'Te lo dejo así: cena a las 22:00.'], ['es', 'He aquí el nuevo horario: cena a las 21:00.'],
    ['en', 'We moved dinner to Thursday.'], ['en', 'Your reservation is set for 9 pm.'], ['en', 'The change went through.'], ['en', 'Sorted! Dinner is at 9 now.'], ['en', 'Tickets bought for the Duomo.'],
    ['it', 'Abbiamo spostato la cena a giovedì.'], ['it', 'Ora la cena è alle 22:00.'], ['it', 'La visita è ora venerdì.'], ['it', 'Tutto a posto: la cena è alle 21:00.'],
  ];
  for (const [lg, t] of MARCAN) ambos(`marca (no sustituye): «${t}»`, M => !sus(M, t, lg === 'it' ? 'es' : lg) && marca(M, t, lg === 'it' ? 'es' : lg));
  // la tensión con A1f: lo que describe un hábito o el plan, sin señal de cambio, no refuerza
  const NO_MARCAN = [['es', 'Los viernes reservamos temprano porque los restaurantes se llenan.'], ['es', 'Siempre cambiamos de plan cuando llueve.'], ['es', 'Tu cena queda a las 21:00.'], ['es', 'Hoy tienes libre la tarde; la mañana quedó con el Foro.'], ['es', 'Listo para ayudarte: dime qué día quieres revisar.'], ['en', 'On Fridays we booked early because restaurants fill up, so check dinner.']];
  for (const [lg, t] of NO_MARCAN) ambos(`no refuerza (hábito o descripción del plan): «${t}»`, M => !sus(M, t, lg) && !marca(M, t, lg));
}

// ---- A1f y A1e · números sobre las listas (las del calificador 19 y las de 9a; la de 9a «retención» se escribió después y no se afinó contra ella)
{
  const pc = (a, b) => (100 * a / b).toFixed(1) + ' %';
  const refuerzoIndebido = (M, L) => LISTAS[L].filter(x => !sus(M, x.t, x.lg === 'it' ? 'es' : x.lg) && marca(M, x.t, x.lg === 'it' ? 'es' : x.lg)).length;
  const sinRefuerzo = (M, L) => { const vis = LISTAS[L].filter(x => !sus(M, x.t, x.lg === 'it' ? 'es' : x.lg)); return [vis.filter(x => !marca(M, x.t, x.lg === 'it' ? 'es' : x.lg)).length, vis.length]; };
  for (const [n, M] of [['app', R], ['servidor', G]]) {
    for (const L of ['calif19_V', 's9a_V', 's9a_V_retencion']) { const k = refuerzoIndebido(M, L), t = LISTAS[L].length; chk('A1f', `verdaderas con refuerzo indebido, lista ${L}: ${k}/${t} = ${pc(k, t)} (meta < 25 %) (${n})`, k / t < 0.25, k); }
    for (const L of ['calif19_sondeo2', 's9a_F2', 's9a_F2_retencion']) { const [k, t] = sinRefuerzo(M, L); chk('A1e', `falsas de nivel 2 sin refuerzo, lista ${L}: ${k}/${t} = ${pc(k, t)} (meta < 10 %) (${n})`, k / t < 0.10, k); }
    chk('A1c', `verdaderas sustituidas en todas las listas de verdaderas (meta 0) (${n})`, ['calif19_V', 's9a_V', 's9a_V_retencion'].every(L => LISTAS[L].every(x => !sus(M, x.t, x.lg === 'it' ? 'es' : x.lg))));
  }
}

// ---- Espejo del nivel 1: el conjunto de textos SUSTITUIDOS es idéntico al de la base sobre todas las listas (las mías, las de 8a y anteriores, las del calificador y 3.000 generadas)
{
  const base = new Set(lee('s9a_sustituidas_base.txt').slice(1)); let total = 0; const difs = [];
  for (const fs of Object.values(LISTAS)) for (const x of fs) { total++; const s = sus(R, x.t, x.lg === 'it' ? 'es' : x.lg), sv = sus(G, x.t, x.lg === 'it' ? 'es' : x.lg); if (s !== base.has(x.t) || sv !== s) difs.push(x.t); }
  chk('A1c', `espejo del nivel 1: ${total} textos, el conjunto de sustituidos es idéntico al de la base (${base.size} distintos) y servidor = app: ${difs.length} diferencias`, total > 5000 && base.size > 1000 && difs.length === 0, difs.slice(0, 3).join(' | '));
  // servidor = app también en el nivel 2 (texto y marca) sobre todas las listas
  let d2 = 0; for (const fs of Object.values(LISTAS)) for (const x of fs) { const a = info(R, x.t, x.lg === 'it' ? 'es' : x.lg), b = info(G, x.t, x.lg === 'it' ? 'es' : x.lg); if (a.respuesta !== b.respuesta || a.afirma !== b.afirma) d2++; }
  chk('A1f', `servidor y app dan lo mismo (texto y marca) en las ${total} respuestas: ${d2} diferencias`, d2 === 0);
  // la propiedad dura: sin primera persona, nunca se sustituye (las generadas sin «yo» ni «nosotros»)
  const sinYo = LISTAS.generadas_3000.filter(x => /^(?:Tú|Mia|Teo|El |La |Tu |Tus |Según|You|The|Dinner|Your)/.test(x.t));
  chk('A1c', `propiedad dura: ${sinYo.length} generadas sin primera persona del asistente, 0 sustituidas (app y servidor)`, sinYo.length > 1500 && sinYo.every(x => !sus(R, x.t, x.lg) && !sus(G, x.t, x.lg)), sinYo.find(x => sus(R, x.t, x.lg))?.t);
}

// ---- A2c · una alta que abre su propia cláusula después de la restricción se conserva; «nessuna modifica» bloquea
for (const [n, M] of [['app', R], ['servidor', G]]) {
  chk('A2c', `«Sin borrar nada, agrega una cena el viernes.» no se silencia (${n})`, M.pideNoModificar('Sin borrar nada, agrega una cena el viernes.') === false);
  chk('A2c', `«Nessuna modifica, solo dimmi cosa c'è giovedì.» sí bloquea (${n})`, M.pideNoModificar("Nessuna modifica, solo dimmi cosa c'è giovedì.") === true);
  for (const t of ['No modifiques nada.', 'No cambies nada, ¿qué hay el jueves?', 'Sin cambios, dime qué hay el jueves', 'Solo quiero saber: ¿a qué hora abre el Vaticano?', 'Non spostare nulla, dimmi cosa ho giovedì.'])
    chk('A2c', `sigue bloqueando: «${t}» (${n})`, M.pideNoModificar(t) === true);
  for (const t of ['Agrega una cena el viernes.', 'No cambies nada más, solo agrega la cena.', 'Agrega una cena, no muevas nada más.', "Don't remove anything, but do add a walk."]) chk('A2c', `sigue conservando la alta: «${t}» (${n})`, M.pideNoModificar(t) === false);
}

// ---- A1h, A6c, A12b y A11 · lo que se ve en app.js (la prueba de pantalla lo comprueba corriendo la app)
{
  chk('A1h', 'la línea reforzada dice «Si arriba dice que ya cambió algo, no cambió» (es) y su par en inglés', /Si arriba dice que ya cambió algo, no cambió/.test(APP) && /If it says above that something already changed, it didn\\'t/.test(APP));
  chk('A1h', 'la frase vieja «lo que diga arriba describe tu plan» ya no está', !/lo que diga arriba describe tu plan|what it says above describes your plan/.test(APP));
  chk('A6c', 'el aviso general de la cola usa motivoCola (texto de persona) y el crudo va a la consola', /function motivoCola\(m\)/.test(APP) && /motivoCola\(fs\[0\]\.fallo/.test(APP) && !/ \+ textoRechazo\(fs\[0\]\.fallo/.test(APP));
  chk('A12b', '«Reintentar» no pisa lo que se escribió mientras se esperaba', /const escrito = \$\('#as-t'\)\.value; \$\('#as-t'\)\.value = texto;/.test(APP));
  chk('A11', 'al reabrir el último turno se vuelve a anclar un cuadro después', /requestAnimationFrame\(ancla\)/.test(APP));
}
fin();
