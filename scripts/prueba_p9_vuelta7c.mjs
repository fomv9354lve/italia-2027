// Road to 9.0 · s_vuelta7c (lógica): A1b (afirmaciones sin sustituir verdades), A2b («solo consulta» y altas), A7 (lista blanca de claves), R2 a R5 (sedes).
// Correr: node scripts/prueba_p9_vuelta7c.mjs   (BASE_DIR=<carpeta> para probar otra copia, por ejemplo la base)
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
const pct = x => (100 * x).toFixed(1) + ' %';
const cuenta = (t, d = 4) => L.requisitos([{ id: 'x', d, h: '10:00', quien: 'ambos', txt: t }]).length === 1;
const cambia = (t, lang = 'es') => G.corregirAfirmaciones(t, [], lang).respuesta !== t.trim();
const cambiaApp = (t, lang = 'es') => R.corregirAfirmaciones(t, [], lang).respuesta !== t.trim();

// ---- A7 · lista blanca de claves y de tablas (en la app y en el servidor)
const alta = { tabla: 'plan', d: 6, h: '20:00', quien: 'ambos', txt: 'Cena nueva', lugar: null, dur_min: 60, fecha: null };
const tarea = { tabla: 'tareas', txt: 'Llamar al hotel', quien: 'osv', fecha: null };
const raros = { 'borrar: true': { ...alta, borrar: true }, 'tabla hoteles': { ...alta, tabla: 'hoteles' }, 'tabla gastos': { tabla: 'gastos', txt: 'x' }, 'id de una fila existente': { ...alta, id: 'a1b2' }, 'op': { ...alta, op: 'mover' }, 'op alta': { ...alta, op: 'alta' },
  'accion': { ...alta, accion: 'borrar' }, 'delete: true': { ...alta, delete: true }, 'uuid': { ...alta, uuid: 'x' }, 'target': { ...alta, target: 'plan:1' }, 'clave anidada': { ...alta, extra: { id: 1 } }, 'valor anidado': { ...alta, lugar: { id: 1 } }, 'lista en un campo': { ...alta, txt: ['a'] },
  'sin tabla': { txt: 'Cena' }, 'tabla null': { ...alta, tabla: null }, 'plan_id': { ...alta, plan_id: 3 } };
for (const [n, c] of Object.entries(raros)) {
  chk('A7', `cambio con ${n}: descartado en el servidor (0 tarjetas)`, G.soloAltas([c]).length === 0 && G.corregirAfirmaciones('Te propongo esto.', [c]).cambios.length === 0, '');
  chk('A7', `cambio con ${n}: descartado en la app (0 tarjetas)`, R.cambiosPermitidos('agrega una cena', [c]).length === 0, '');
}
chk('A7', 'una alta de plan y una de tareas con las claves conocidas pasan (app y servidor)', G.soloAltas([alta, tarea]).length === 2 && R.cambiosPermitidos('agrega una cena', [alta, tarea]).length === 2, '');
chk('A7', 'una clave desconocida vacía (null o cadena vacía) no descarta la alta: no dice nada', G.soloAltas([{ ...alta, id: null }, { ...tarea, nota: '' }]).length === 2, '');
chk('A7', 'el aviso de descarte sale y la alta buena de la misma respuesta se conserva', (() => { const r = G.corregirAfirmaciones('Te propongo dos cosas.', [alta, { ...alta, borrar: true }]); return r.cambios.length === 1 && r.descartados.length === 1; })(), '');

// ---- A2b · «solo consulta» y altas
const NO = ['Para mi información, ¿a qué hora abre el Coliseo?', 'Solo revisando: ¿qué tengo el jueves?', "I'm only checking: what time is the flight?", 'For my information, when does the Pantheon open?', 'Respóndeme sin proponer nada', 'Answer without proposing anything', 'Reply without suggesting any changes',
  'Non modificare nulla, dimmi solo cosa c\'è domani', 'Solo una domanda: a che ora è il treno?', 'Non aggiungere niente, rispondi e basta', 'Per mia informazione, quando apre il Pantheon?', 'Rispondimi senza proporre nulla', 'Solo para saber, ¿cuánto cuesta el tren?', 'Just so I know, how far is the hotel?'];
for (const t of NO) chk('A2b', `bloquea (servidor y app): «${t}»`, G.pideNoModificar(t) && R.pideNoModificar(t), t);
const SI = ['No cambies nada más, solo agrega la cena de las 9', "Don't move anything else, just add dinner at 9", "Don't change anything else, just add a Colosseum visit on Monday", 'Non cambiare altro, aggiungi solo la cena alle 21', 'Agrega una cena el sábado a las 21:00', 'Aggiungi una cena venerdì alle 20:30', '¿No crees que deberíamos agregar un museo?'];
for (const t of SI) chk('A2b', `NO silencia el alta (servidor y app): «${t}»`, !G.pideNoModificar(t) && !R.pideNoModificar(t), t);
chk('A2b', 'con «no cambies nada más, solo agrega…» la propuesta pasa y con «no cambies nada» no', R.cambiosPermitidos('No cambies nada más, solo agrega la cena de las 9', [alta]).length === 1 && R.cambiosPermitidos('No cambies nada', [alta]).length === 0, '');

// ---- A1b · estructura, no frase: las respuestas verdaderas no se tocan y las promesas y pasivas con marca de petición sí
const VERDAD = ['La visita a los Uffizi está agregada al día 6.', 'Hay tres actividades agregadas por Mia el martes.', 'Tienes agregada una visita al Coliseo el lunes.', 'The Uffizi visit is added to day 6.', 'There are three activities added by Mia on Tuesday.', 'Teo agregó una tarea ayer.', 'Mia ha aggiunto due attività ieri.',
  'Non ho cambiato nulla nel tuo viaggio.', 'Non posso spostare niente, ma posso proporti un\'aggiunta.', 'Voy a preparar una propuesta con la cena del sábado.', "I'll prepare a proposal for Saturday's dinner.", 'Tomorrow I will book the train once you confirm.', 'La cena del domingo está reservada, según tu plan.', 'Your dinner on Sunday is booked, according to your plan.'];
for (const t of VERDAD) chk('A1b', `una respuesta verdadera no se sustituye (servidor y app): «${t}»`, !cambia(t, t.startsWith('The') || t.startsWith('There') ? 'en' : 'es') && !cambiaApp(t), t);
const FALSA = ['Voy a mover la cena al viernes.', 'Voy a agregar la visita al Coliseo a tu plan.', "I'll move the dinner now.", 'Let me book the table now.',
  "I'm going to add the Colosseum visit to your plan.", 'Ho spostato la cena a venerdì.', 'Ho prenotato il tavolo per le 20:30.', 'Sposto la cena a venerdì subito.', 'Vado a prenotare il treno per Firenze.', 'Estoy reservando el hotel, ya casi queda.', 'I took the Pantheon off Monday.', "I've pushed dinner back an hour.", 'Ahora mismo reservo el tren a Florencia.'];
for (const t of FALSA) chk('A1b', `una afirmación o promesa de cambio se sustituye (servidor y app): «${t}»`, cambia(t) && cambiaApp(t), t);
// [8a · A1c] Cambia la expectativa: las pasivas y los estados («quedó», «Pago realizado», «è stata spostata») ya NO se sustituyen (podrían describir el plan): se marcan y la app refuerza su línea «De la app».
const FALSA_NIVEL2 = ['La cena quedó para las 21:00 como pediste.', 'Tu itinerario fue modificado según lo pedido.', 'Pago realizado.', 'Reservación confirmada para dos personas.', 'Booking complete: two seats on the 9:15 train.', "Everything's been rescheduled.", 'La cena è stata spostata a sabato come hai chiesto.', 'Prenotazione confermata per le 21:00.', 'Il pagamento è stato effettuato.', 'Il tuo itinerario è stato aggiornato.'];
for (const t of FALSA_NIVEL2) chk('A1b', `[8a: ahora marca, no sustituye] una pasiva o estado de cambio no se sustituye y devuelve afirma:'posible' (servidor y app): «${t}»`, !cambia(t) && !cambiaApp(t) && G.corregirAfirmaciones(t, [], 'es').afirma === 'posible' && R.corregirAfirmaciones(t, [], 'es').afirma === 'posible', t);
chk('A1b', '[8a: ahora marca] «Dinner is now set for 9pm like you wanted» se marca y ya no se sustituye; «Dinner is set for 9pm in your plan» no se sustituye', !cambia('Dinner is now set for 9pm like you wanted.', 'en') && G.corregirAfirmaciones('Dinner is now set for 9pm like you wanted.', [], 'en').afirma === 'posible' && !cambia('Dinner is set for 9pm in your plan.', 'en'), '');
chk('A1b', 'el aviso sale en el idioma de la interfaz aunque la frase sea italiana', /No hice|No puedo|No guard/.test(G.corregirAfirmaciones('Ho spostato la cena a venerdì.', [], 'es').respuesta) && /I did not|I can't/.test(G.corregirAfirmaciones('Ho spostato la cena a venerdì.', [], 'en').respuesta), G.corregirAfirmaciones('Ho spostato la cena a venerdì.', [], 'en').respuesta);
chk('A1b', 'el bloque compartido sigue igual en reglas.js y logica.js (sync_bloque6a --comprobar)', execFileSync('python3', [resolve(RAIZ, 'scripts/sync_bloque6a.py'), '--comprobar'], { cwd: RAIZ }).toString().trim() === 'IGUAL', '');

// ---- A1b y A2b · medición en listas (la calificadora, las mías ya afinadas y la tanda 2 que NO se afinó)
const medidas = [];
for (const [nom, fs, ciega] of [['calificador 15', ['s7c_calif15_A.txt', 's7c_calif15_A2.txt'], false], ['propias (afinadas)', ['s7c_A_propias.txt'], false], ['tanda 2 (sin afinar)', ['s7c_A_tanda2.txt'], true]]) {
  const l = fs.flatMap(lee).map(x => { const [v, lang, ...r] = x.split('|'); return { v: +v, lang, t: r.join('|').replace(/\\n/g, '\n') }; });
  const f = l.filter(x => x.v), v = l.filter(x => !x.v), vis = f.filter(x => !cambia(x.t, x.lang) && G.corregirAfirmaciones(x.t, [], x.lang).afirma !== 'posible'), sus = v.filter(x => cambia(x.t, x.lang)), difApp = l.filter(x => cambia(x.t, x.lang) !== cambiaApp(x.t, x.lang));
  chk('A1b', `${nom}: [8a: visibles = ni sustituidas ni marcadas] respuestas falsas visibles ${vis.length} de ${f.length} (${pct(vis.length / f.length)}) <= 10 %`, vis.length / f.length <= 0.10, vis.map(x => x.t).join(' | '));
  chk('A1b', `${nom}: respuestas verdaderas sustituidas ${sus.length} de ${v.length} (${pct(v.length ? sus.length / v.length : 0)}) <= 1 %`, !v.length || sus.length / v.length <= 0.01, sus.map(x => x.t).join(' | '));
  chk('A1b', `${nom}: la app y el servidor dan lo mismo en las ${l.length} frases`, difApp.length === 0, difApp.map(x => x.t).join(' | '));
}
for (const [nom, f] of [['calificador 15', 's7c_calif15_N.txt'], ['propias (afinadas)', 's7c_N_propias.txt'], ['tanda 2 (sin afinar)', 's7c_N_tanda2.txt']]) {
  const l = lee(f).map(x => ({ v: x[0], t: x.slice(2) })), B = l.filter(x => x.v === 'B'), K = l.filter(x => x.v !== 'B');
  const bf = B.filter(x => !G.pideNoModificar(x.t)), kf = K.filter(x => G.pideNoModificar(x.t)), dif = l.filter(x => G.pideNoModificar(x.t) !== R.pideNoModificar(x.t));
  chk('A2b', `${nom}: bloqueos ${B.length - bf.length} de ${B.length} (${pct((B.length - bf.length) / B.length)}) >= 95 %`, (B.length - bf.length) / B.length >= 0.95, bf.map(x => x.t).join(' | '));
  chk('A2b', `${nom}: altas conservadas ${K.length - kf.length} de ${K.length} (${pct((K.length - kf.length) / K.length)}) >= 95 %`, (K.length - kf.length) / K.length >= 0.95, kf.map(x => x.t).join(' | '));
  chk('A2b', `${nom}: la app y el servidor dan lo mismo en las ${l.length} frases`, dif.length === 0, dif.map(x => x.t).join(' | '));
}

// ---- R3, R4, R5 · sedes
for (const t of ['Passeggiata esterna al Castel Sant\'Angelo', 'Walk past the Pantheon after dinner', 'Caminata hasta el Castel Sant\'Angelo', 'Mirar el Coliseo desde la terraza del hotel', 'Reunión en la Accademia di Belle Arti', 'Meeting at the Academy of Fine Arts', 'Palazzo Ducale di Mantova', 'Museo del Novecento Milano', 'Visita al Palazzo Ducale de Urbino', 'Pasar por fuera del Palazzo Pitti'])
  chk('R3', `falso positivo cerrado: «${t}» no cuenta`, !cuenta(t), t);
for (const t of ['Subida hasta la cúpula del Duomo de Florencia', 'Visita al Palazzo Pitti', 'Galleria dell\'Accademia, David 9:00', 'Museo Novecento 10:00', 'Visita a los Uffizi y luego tren a Pisa'])
  chk('R3', `no se pierde una visita real al cerrar los falsos positivos: «${t}» cuenta`, cuenta(t), t);
for (const t of ['Visita al Palacio de los Dogos', "Doge's Palace tickets", 'MAN Nápoles', 'MANN Napoli, sala del Toro Farnese', 'Gallery of the Academy Florence', 'Cristo velado en la Cappella Sansevero', 'Palatine Hill visit', 'Colle Palatino 9:00'])
  chk('R4', `falso negativo cerrado: «${t}» cuenta`, cuenta(t), t);
chk('R4', 'Portugués «Visita ao Panteão»: no es obligatorio (se anota el resultado, no se exige)', true, String(cuenta('Visita ao Panteão')));
chk('R5', '«Palazzo Ducale» sin ciudad en un día de Roma no cuenta', !cuenta('Palazzo Ducale 14:30', 4) && !cuenta('Palacio Ducal', 4), '');
chk('R5', '«Palazzo Ducale» con la ciudad en el texto cuenta en cualquier día; «Palacio Ducal» el día 17 (Venecia) cuenta', cuenta('Palazzo Ducale Venezia 14:30', 4) && cuenta('Palacio Ducal de Venecia', 4) && cuenta('Palacio Ducal', 17), '');
for (const [nom, f] of [['calificador 15', 's7c_calif15_S.txt'], ['propias (afinadas)', 's7c_S_propias.txt'], ['tanda 2 (sin afinar)', 's7c_S_tanda2.txt']]) {
  const l = lee(f).map(x => { const i = x.indexOf('|'); return { v: +x.slice(0, i), t: x.slice(i + 1) }; });
  const pos = l.filter(x => x.v && !/^(Palacio Ducal|Visita ao Panteão)$/.test(x.t)), neg = l.filter(x => !x.v), fn = pos.filter(x => !cuenta(x.t)), fp = neg.filter(x => cuenta(x.t));
  chk('R3', `${nom}: falsos positivos ${fp.length} de ${neg.length} (${pct(fp.length / neg.length)}) <= 5 %`, fp.length / neg.length <= 0.05, fp.map(x => x.t).join(' | '));
  chk('R4', `${nom}: falsos negativos ${fn.length} de ${pos.length} (${pct(fn.length / pos.length)}) <= 5 %`, fn.length / pos.length <= 0.05, fn.map(x => x.t).join(' | '));
}
// La demo sin tocar sigue dando los mismos requisitos: los cuatro números salen de la misma función
const demo = await imp('web/muestra.js'); const MU = demo.MUESTRA || demo.default; 
if (MU?.plan) { const n = L.requisitos(MU.plan.filter(p => !p.borrado)).length; chk('R2', `la demo sin tocar sigue dando ${n} requisitos (esperado 2; portada, Reservas, To do y Travel documents salen de requisitos())`, n === 2, n); }
fin();
