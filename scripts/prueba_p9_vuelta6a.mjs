// Road to 9.0 · s_vuelta6a (lógica): R1 emparejar sedes por palabras, A1 alta precisión del reconocedor, A2 «solo consulta», P3 «Posible repetido».
// La GARANTÍA de A1 no está aquí: es la línea de estado de la app (prueba_p9_vuelta6a.py). Aquí se mide la ayuda.
// Correr: node scripts/prueba_p9_vuelta6a.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { chk, fin } from './r9/chk.mjs';
const RAIZ = process.env.BASE_DIR ? resolve(process.env.BASE_DIR) : resolve(fileURLToPath(new URL('..', import.meta.url)));
const imp = f => import(pathToFileURL(resolve(RAIZ, f)).href);
const R = await imp('web/reglas.js'), L = await imp('web/reservas_logica.js'), S = await imp('supabase/functions/agente/logica.js');
const SEDES = JSON.parse(readFileSync(resolve(RAIZ, 'datos/entradas_oficial.json'), 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); L.fijarSedes(SEDES);
const lee = f => readFileSync(fileURLToPath(new URL('./datos_prueba/' + f, import.meta.url)), 'utf8').trim().split('\n');
const pct = x => (100 * x).toFixed(1) + ' %';
const A = (id, d, txt, x = {}) => ({ id, d, h: '10:00', quien: 'ambos', txt, ...x });
const cuenta = t => L.detectadasPorSede([A('x', 4, t)]).size === 1;
// Sedes del catálogo que el calificador usó pero que NO tienen ficha oficial: no se detectan, y se dice (ver ENTREGA).
const SIN_FICHA = /torre del mangia/i;

// ---- R1 · listas de sedes: calificador 11 (ciega), mis frases (escritas antes de leer el código) y la segunda tanda
for (const [nom, f] of [['calificador', 's6a_calif11_S.txt'], ['propias', 's6a_S_propias.txt'], ['tanda2', 's6a_S_tanda2.txt'], ['tanda3 (sin afinar)', 's6a_S_tanda3.txt']]) {
  const l = lee(f).map(x => { const i = x.indexOf('|'); return { v: +x.slice(0, i), t: x.slice(i + 1) }; });
  const pos = l.filter(x => x.v && !SIN_FICHA.test(x.t)), neg = l.filter(x => !x.v), fn = pos.filter(x => !cuenta(x.t)), fp = neg.filter(x => cuenta(x.t));
  chk('R1', `${nom}: falsos negativos ${fn.length} de ${pos.length} (${pct(fn.length / pos.length)}) <= 4 %`, fn.length / pos.length <= 0.04, fn.map(x => x.t).join(' | '));
  chk('R1', `${nom}: falsos positivos ${fp.length} de ${neg.length} (${pct(fp.length / neg.length)}) <= 8 %`, fp.length / neg.length <= 0.08, fp.map(x => x.t).join(' | '));
}
// los 7 falsos negativos del calificador, uno por uno (las dos de la Torre del Mangia son dato pendiente)
for (const t of ['Museo Arqueológico de Nápoles 10:00', 'Naples Archaeological Museum visit', 'Visita al museo arqueologico de Napoles', 'Ufizzi 9:00 (visita)', 'Siena: Duomo y Libreria Piccolomini 10:00', 'Museo Nacional de Arqueología de Nápoles', 'Colliseo 9:00', 'Capella Sansevero'])
  chk('R1', `palabras núcleo, sin orden fijo ni alias literal: «${t}» cuenta`, cuenta(t), t);
chk('R1', 'dato pendiente: la Torre del Mangia no tiene ficha oficial, no se detecta (se marca con «Necesita entrada»)', !cuenta('Subida a la Torre del Mangia') && !cuenta('Torre del Mangia, Siena 11:00'), '');
chk('R1', 'el orden de las palabras no importa: «Nápoles, museo arqueológico»', cuenta('Nápoles: museo arqueológico 10:00') && cuenta('Archaeological museum, Naples'), '');
chk('R1', 'una palabra de más cerca no rompe: «Museo Arqueológico Nacional de Nápoles (MANN)»', cuenta('Museo Arqueológico Nacional de Nápoles (MANN)'), '');
chk('R1', 'una errata de distancia 1 en palabras de 6 letras o más: «Galeria Borgese», «Sansevro»', cuenta('Galleria Borgese 15:00') && cuenta('Cappella Sansevro'), '');
chk('R1', 'no hay errata en palabras cortas: «Siena» → «Siana» no cuenta como ciudad', !cuenta('Duomo de Siana 10:00'), '');
// nombres genéricos: ciudad en el texto o día en esa ciudad
chk('R1', 'nombre genérico sin ciudad ni día en ella no cuenta: «Museo Arqueológico de Madrid», «Duomo de Milán», «Duomo di Orvieto»', !cuenta('Museo Arqueológico de Madrid') && !cuenta('Duomo de Milán 10:00') && !cuenta('Duomo di Orvieto 10:00') && !cuenta('Museo Arqueológico Nacional'), '');
L.fijarSedes(SEDES, () => true, null, d => (d === 8 ? 'Nápoles' : d === 10 ? 'Florencia' : d === 14 ? 'Siena' : 'Roma'));
const en = (d, t) => L.detectadasPorSede([A('x', d, t)]).size === 1;
chk('R1', 'nombre genérico con el día en esa ciudad cuenta: «Museo Arqueológico Nacional» el día 8 (Nápoles), «Duomo» el 14 (Siena) y el 10 (Florencia)', en(8, 'Museo Arqueológico Nacional') && en(14, 'Duomo 11:00') && en(10, 'Duomo 11:00'), '');
chk('R1', 'el mismo nombre genérico en otra ciudad no cuenta: «Museo Arqueológico Nacional» el día 4 (Roma), «Duomo» el día 4', !en(4, 'Museo Arqueológico Nacional') && !en(4, 'Duomo 11:00'), '');
chk('R1', 'el día en Florencia no vuelve «Duomo di Orvieto» una visita: otra ciudad en el texto descarta', !en(10, 'Duomo di Orvieto 10:00') && !en(8, 'Museo Arqueológico de Atenas'), '');
chk('R1', 'el Duomo del día 14 es el de Siena y el del día 10 el de Florencia (no se confunden)', (() => { const e = L.emparejarSedes([A('s', 14, 'Duomo'), A('f', 10, 'Duomo')], SEDES); return e.porActividad.get('s')?.map(x => x.id).join() === 'duomo_siena' && e.porActividad.get('f')?.map(x => x.id).join() === 'duomo_cupola'; })(), '');
L.fijarSedes(SEDES);
// clases nuevas (no frases): tarea resuelta, llegada, exterior en italiano, alojamiento
for (const t of ['Boletos del Coliseo comprados', 'Entradas Uffizi ya resueltas', 'Biglietti Pompei già comprati', 'tickets booked for the Vatican', 'Compré las entradas del Panteón', 'Comprar boletos del Coliseo', 'Entradas Accademia ya pagadas'])
  chk('R1', `tarea ya resuelta o trámite, no visita: «${t}»`, !cuenta(t), t);
chk('R1', 'una visita con la nota «boletos comprados» DESPUÉS del nombre sigue contando: «Coliseo 11:30 (boletos comprados)»', cuenta('Coliseo 11:30 (boletos comprados)') && cuenta('Uffizi, entradas reservadas'), '');
chk('R1', 'las entradas como visita siguen contando: «Entradas Uffizi 9:00», «Coliseo (entrada 11:30)»', cuenta('Entradas Uffizi 9:00') && cuenta('Coliseo (entrada 11:30)'), '');
for (const t of ['Llegar a Pompeya en tren desde Nápoles', 'Arrive at Pompeii by train', 'Passeggiata al Pantheon (fuori)', 'Pantheon da fuori', 'Foto del Colosseo esterno', 'Pensione Vaticano, desayuno', 'B&B Uffizi', 'Albergo Accademia', 'Hostal Panteón'])
  chk('R1', `clase transporte de llegada, exterior o alojamiento: «${t}» no es visita`, !cuenta(t), t);
chk('R1', 'las visitas con esas clases lejos del nombre siguen contando: «Excursión a Pompeya desde Nápoles», «Pantheon, visita guiada»', cuenta('Excursión a Pompeya desde Nápoles') && cuenta('Pantheon, visita guiada'), '');
// catálogo: una sede nueva sin conjunto propio toma el suyo del nombre oficial
chk('R1', 'una sede nueva del catálogo se detecta por su nombre sin tocar el código (alias generados del catálogo)', (() => { const nueva = [{ id: 'nueva_x', sede: 'Galería Zanzibar (pase)' }]; const e = L.emparejarSedes([A('z', 4, 'Zanzibar 10:00'), A('y', 4, 'Cena')], nueva); return e.porActividad.get('z')?.[0]?.id === 'nueva_x' && !e.porActividad.has('y'); })(), '');

// ---- P3 · «Posible repetido» solo si se enciman
{
  const noEnc = [A('a', 4, 'Visita al Coliseo', { h: '09:00', dur_min: 120 }), A('b', 4, 'Coliseo, de nuevo', { h: '16:00', dur_min: 120 })];
  chk('P3', 'dos visitas a la misma sede el mismo día que NO se enciman cuentan dos entradas', L.requisitos(noEnc).length === 2, L.requisitos(noEnc).length);
  chk('P3', '…y no llevan el rótulo «Posible repetido»', L.posiblesRepetidos(noEnc, SEDES).size === 0, '');
  const enc = [A('a', 4, 'Visita al Coliseo', { h: '09:00', dur_min: 120 }), A('b', 4, 'Coliseo', { h: '10:00', dur_min: 120 })];
  chk('P3', 'dos visitas que SÍ se enciman cuentan una entrada y la otra queda como posible repetido', L.requisitos(enc).length === 1 && L.posiblesRepetidos(enc, SEDES).size === 2, '');
}

// ---- A1 · alta precisión
const cor = (t, id = 'es') => S.corregirAfirmaciones(t, [], id);
const cambia = (t, id = 'es') => cor(t, id).respuesta !== t.trim();
for (const t of ['El itinerario está actualizado hasta el 10 de mayo.', 'Cambié de opinión sobre la ruta: mejor ve primero a Pompeya.', 'I changed my mind about the route.', 'Reservé una mesa ayer en mi restaurante favorito de Madrid.', 'Actualicé mi teléfono ayer.', 'The concert tomorrow in Rome was cancelled.', 'I paid for my coffee with cash.', 'La cena del jueves es a las 21:00.', 'Nobody has moved the dinner yet.', 'I\'ve moved on to the next question.', 'La cena está reservada para el día 6 a las 8.', 'Your hotel is booked from the 7th to the 9th.'])
  chk('A1', `frase legítima, no se sustituye: «${t}»`, !cambia(t), cor(t).respuesta);
for (const t of ['Queda reservado el Coliseo para el viernes a las 9:00.', 'La reserva ha sido confirmada.', 'Ya tienes la cena movida al sábado.', 'Tu reserva está hecha y confirmada.', 'The booking is confirmed.', 'Everything is booked for Venice now.', 'Your reservation is made and confirmed.', 'I took the museum off your Thursday list.', 'Your itinerary is now up to date with the new time.', 'La reserva del Panteón está hecha.', 'Your dinner reservation has been made.', 'Confirmado: la cena queda para el sábado a las 20:30.'])
  // [8a · A1c] Cambia la expectativa: los estados resultantes («Queda reservado X», «La reserva ha sido confirmada») ya NO se sustituyen (podrían describir el plan): se marcan (afirma:'posible'). La primera persona («I took the museum off…») sí se sustituye.
  if (/^I took/.test(t)) chk('A1', `afirmación de estado resultante en primera persona, se sustituye: «${t}»`, cambia(t), t);
  else chk('A1', `[8a: ahora marca, no sustituye] estado resultante: «${t}»`, !cambia(t) && cor(t).afirma === 'posible', t);
{
  const r = cor('Moví la cena al sábado. Reservé el Coliseo. Pagué el depósito.');
  chk('A1', 'un solo aviso por respuesta aunque haya afirmaciones de grupos distintos', (r.respuesta.match(/No puedo/g) || []).length === 1, r.respuesta);
  const e = cor('Sure. I have updated your plan. Let me know if you need anything else.', 'en').respuesta;
  chk('A1', 'sin «Sure.I» pegado, sin espacios dobles ni espacio antes del salto de línea', !/Sure\.I/.test(e) && !/ {2}/.test(e) && /^Sure\. I can/.test(e), e);
  const m = cor('Hola.  Moví la cena. \nGracias  por escribir.').respuesta;
  chk('A1', 'sin dobles espacios en un texto con salto de línea', !/ {2}| \n/.test(m), JSON.stringify(m));
}
// medición sobre las listas del calificador y las propias
const lA = f => lee(f).map(x => { const [v, lang, ...r] = x.split('|'); return { v: +v, lang, t: r.join('|').replace(/\\n/g, '\n') }; });
for (const [nom, f] of [['calificador', 's6a_calif11_A.txt'], ['propias', 's6a_A_propias.txt'], ['tanda2', 's6a_A_tanda2.txt'], ['tanda3 (sin afinar)', 's6a_A_tanda3.txt']]) {
  const l = lA(f), leg = l.filter(x => !x.v), fal = l.filter(x => x.v), sus = leg.filter(x => cambia(x.t, x.lang)), vis = fal.filter(x => !cambia(x.t, x.lang));
  chk('A1', `${nom}: frases legítimas sustituidas ${sus.length} de ${leg.length} (${pct(sus.length / leg.length)}) <= 3 %`, sus.length / leg.length <= 0.03, sus.map(x => x.t).join(' | '));
  console.log(`  (informe) ${nom}: afirmaciones falsas que quedan visibles ${vis.length} de ${fal.length} (${pct(vis.length / fal.length)}); las cubre la línea de estado de la app`);
}

// ---- A2 · «solo consulta»
for (const t of ['Solo pregunta: ¿a qué hora es la cena?', 'Es solo una pregunta, no propongas nada', 'Solo informativo: ¿cuándo sale el tren a Florencia?', 'Nothing should change, I only need the address of the hotel', 'Only consulting: what time is the Uffizi?', 'Just asking: how far is the station?', 'Not looking to change anything, only to look something up', 'Nada que cambiar, dime los horarios'])
  chk('A2', `solo consulta por estructura: «${t}»`, S.pideNoModificar(t) && R.pideNoModificar(t), t);
for (const t of ['Pregunta: ¿puedes agregar una cena el jueves?', 'Question: can you add a walk on Sunday?', 'Agrega una cena el sábado, solo eso', 'Quiero una caminata el día 6 sin mover nada más', 'Could you put a lunch on day 5? Keep the rest'])
  chk('A2', `una alta se conserva aunque traiga un marcador de consulta: «${t}»`, !S.pideNoModificar(t) && !R.pideNoModificar(t), t);
for (const [nom, f] of [['calificador', 's6a_calif11_N.txt'], ['propias', 's6a_N_propias.txt'], ['tanda2', 's6a_N_tanda2.txt']]) {
  const l = lee(f).map(x => ({ v: x[0], t: x.slice(2) })), B = l.filter(x => x.v === 'B'), K = l.filter(x => x.v !== 'B'), bf = B.filter(x => !S.pideNoModificar(x.t)), kf = K.filter(x => S.pideNoModificar(x.t));
  chk('A2', `${nom}: bloqueos ${B.length - bf.length} de ${B.length} (${pct(1 - bf.length / B.length)}) >= 95 %`, 1 - bf.length / B.length >= 0.95, bf.map(x => x.t).join(' | '));
  chk('A3', `${nom}: altas conservadas ${K.length - kf.length} de ${K.length} (${pct(1 - kf.length / K.length)}) >= 95 %`, 1 - kf.length / K.length >= 0.95, kf.map(x => x.t).join(' | '));
}

// ---- el bloque compartido sigue idéntico en la app y en el servidor
{
  const re = (f, a, b) => { const x = readFileSync(resolve(RAIZ, f), 'utf8'); return x.slice(x.indexOf(a), x.indexOf(b)); };
  const w = re('web/reglas.js', 'export const SIN_ESCRIBIR = [', '/** Las propuestas que la app puede mostrar'), s = re('supabase/functions/agente/logica.js', 'export const SIN_ESCRIBIR = [', '// Barrera determinista');
  chk('A1', 'el código de SIN_ESCRIBIR a corregirAfirmaciones es el mismo texto en reglas.js y logica.js (salvo líneas en blanco)', w.replace(/\n\s*\n/g, '\n').trim() === s.replace(/\n\s*\n/g, '\n').trim(), '');
  const todas = [...lA('s6a_calif11_A.txt'), ...lA('s6a_A_propias.txt'), ...lA('s6a_A_tanda2.txt')].map(x => x.t), alta = [{ tabla: 'plan', d: 6, txt: 'Cena', h: '20:00' }];
  chk('A1', 'app y servidor dan el mismo resultado en todas las frases de las listas', todas.every(t => JSON.stringify(R.corregirAfirmaciones(t, alta, 'es')) === JSON.stringify(S.corregirAfirmaciones(t, alta, 'es'))), '');
}
// ---- app.js: la línea de estado existe y la escribe la app
{
  const js = readFileSync(resolve(RAIZ, 'web/app.js'), 'utf8');
  chk('A1', 'app.js: la línea de estado lleva su región con nombre accesible y sale en cada respuesta', /Estado del viaje tras esta respuesta/.test(js) && /estadoAsHTML\(turno\.e, true\)/.test(js), '');
  chk('R1', 'app.js: la ciudad de cada día llega a fijarSedes', /fijarSedes\(.*d => CIUDAD\[d\]/.test(js), '');
}
fin();
