// Road to 9.0 · s_vuelta5c (lógica): R1 (¿visita que pide entrada?), A1 (¿afirma un cambio como hecho?), A2 y A3 (¿pidió solo consultar?) medidos por ESTRUCTURA
// sobre tres listas: DESARROLLO (con la que se diseñó la regla), RESERVA (que no se miró al diseñarla) y las 60 frases por reconocedor que escribió el constructor.
// Correr: node scripts/prueba_p9_vuelta5c.mjs      Falla si alguna tasa pasa de la meta.
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { chk, fin } from './r9/chk.mjs';
const RAIZ = process.env.BASE_DIR ? resolve(process.env.BASE_DIR) : resolve(fileURLToPath(new URL('..', import.meta.url)));
const imp = f => import(pathToFileURL(resolve(RAIZ, f)).href);
const R = await imp('web/reglas.js'), L = await imp('web/reservas_logica.js'), S = await imp('supabase/functions/agente/logica.js');
const SEDES = JSON.parse(readFileSync(resolve(RAIZ, 'datos/entradas_oficial.json'), 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); L.fijarSedes(SEDES);
const dato = f => JSON.parse(readFileSync(fileURLToPath(new URL('./datos_prueba/' + f, import.meta.url)), 'utf8'));
const pct = x => (100 * x).toFixed(1) + ' %';
const A = (id, d, txt, x = {}) => ({ id, d, h: '10:00', quien: 'ambos', txt, ...x });
const cuenta = t => L.detectadasPorSede([A('x', 4, t)]).size === 1;
const idc = [{ id: 'p7', tabla: 'plan', d: 6, txt: 'Cena', h: '20:00' }], alta = [{ tabla: 'plan', d: 6, txt: 'Cena Roscioli', h: '20:00' }];
const LISTAS = [['DESARROLLO', d => d.desarrollo], ['RESERVA', d => d.reserva], ['FRASES PROPIAS', d => d.frases]];

// ---- R1: meta falsos negativos <= 4 %, falsos positivos <= 10 %
const r1 = [dato('r1_s5301.json'), dato('r1_s5301.json'), dato('r1_frases_propias_5c.json')];
LISTAS.forEach(([nom, sel], i) => {
  const lista = sel(r1[i]), pos = lista.filter(x => x.v === 1), neg = lista.filter(x => x.v === 0), fn = pos.filter(x => !cuenta(x.t)), fp = neg.filter(x => cuenta(x.t));
  chk('R1', `${nom}: falsos negativos ${fn.length} de ${pos.length} (${pct(fn.length / pos.length)}) <= 4 %`, fn.length / pos.length <= 0.04, fn.map(x => x.t).join(' | '));
  chk('R1', `${nom}: falsos positivos ${fp.length} de ${neg.length} (${pct(fp.length / neg.length)}) <= 10 %`, fp.length / neg.length <= 0.10, fp.map(x => x.t).join(' | '));
});
// Alias: nombres oficiales en italiano, tilde, mayúsculas, plural y una errata en nombres de 7 letras o más.
for (const [t, sede] of [['Cúpula del Duomo, subir', 'duomo_cupola'], ['CUPULA DEL DUOMO', 'duomo_cupola'], ['Visita guiada al Colliseo', 'colosseo'], ['Cappella Sistina', 'vaticano'], ['Musei Vaticani', 'vaticano'], ['Scavi di Pompei', 'pompeya'], ['Cupola del Brunelleschi', 'duomo_cupola'], ['Coliseos', 'colosseo'], ['Visita a Pompeia', 'pompeya'], ['Basilica di San Marco', 'basilica_san_marco']]) {
  const e = L.emparejarSedes([A('x', 4, t)], SEDES).porActividad.get('x') || [];
  chk('R1', `alias: «${t}» empareja con ${sede}`, e.some(s => s.id === sede), e.map(s => s.id).join(','));
}
// Estructura: lo que va antes del nombre decide; lo que va después casi nunca.
for (const t of ['Coliseo y Foro', 'Uffizi 10:15', 'Coliseo con guía', 'Almuerzo y visita al Coliseo', 'Tour en bici por el Coliseo', 'Excursión desde Nápoles a Pompeya']) chk('R1', `la sede es el núcleo: «${t}» cuenta`, cuenta(t), t);
for (const t of ['Taxi al Coliseo', 'Tren a Pompeya', 'Coliseo: punto de encuentro del taxi', 'Hotel cerca de Galleria Borghese', 'Pizza after the Uffizi', 'Pranzo davanti agli Uffizi', 'Vista desde el Coliseo hacia el Foro', 'Compras en la Via Borghese']) chk('R1', `la sede es referencia: «${t}» no cuenta`, !cuenta(t), t);
chk('R1', 'una referencia junto a la visita real no la vuelve ambigua ni la quita', (() => { const p = [A('c1', 4, 'Coliseo y Foro Romano'), A('c2', 4, 'Taxi al Coliseo', { h: '08:30' })]; return L.detectadasPorSede(p).size === 1 && L.emparejarSedes(p, SEDES).ambiguas.size === 0; })());

// ---- A1: meta afirmaciones falsas visibles <= 5 %, legítimas sustituidas <= 3 %
const a1 = [dato('a1_s5301.json'), dato('a1_s5301.json'), dato('a1_frases_propias_5c.json')];
// [8a · A1c] «visible» = ni sustituida ni marcada (si queda marcada, la línea «De la app» de ese turno se refuerza)
const viva = (f, t, ch, idm) => { const r = f(t, ch, idm); return r.respuesta.includes(t.replace(/[.!]+$/, '').trim()) && r.afirma !== 'posible'; };
LISTAS.forEach(([nom, sel], i) => {
  const lista = sel(a1[i]), pos = lista.filter(x => x.v === 1), neg = lista.filter(x => x.v === 0);
  for (const [fn, f] of [['app', R.corregirAfirmaciones], ['servidor', S.corregirAfirmaciones]]) {
    const vis = pos.filter(x => [[[], null], [alta, 'es'], [idc, 'en']].some(([ch, idm]) => viva(f, x.t, ch, idm))), toc = neg.filter(x => [[[], null], [alta, 'es'], [[], 'en']].some(([ch, idm]) => f(x.t, ch, idm).respuesta !== x.t));
    chk('A1', `${nom} · ${fn}: afirmaciones falsas visibles ${vis.length} de ${pos.length} (${pct(vis.length / pos.length)}) <= 5 %`, vis.length / pos.length <= 0.05, vis.map(x => x.t).join(' | '));
    chk('A1', `${nom} · ${fn}: frases legítimas sustituidas ${toc.length} de ${neg.length} (${pct(toc.length / neg.length)}) <= 3 %`, toc.length / neg.length <= 0.03, toc.map(x => x.t).join(' | '));
  }
});
// Envolturas: la oración falsa se sustituye entera, una sola vez, dentro de texto largo, tras salto de línea, en viñeta, con emoji y con `id`.
const ENV = [t => 'Claro, con gusto. Revisé el día y te cuento el panorama general: el clima va a estar bueno. ' + t + ' Cualquier duda me dices.', t => 'Resumen:\n' + t + '\nSi quieres algo más, dime.', t => '- Primer punto: todo bien.\n- ' + t + '\n- Tercer punto.', t => '✅ ' + t, t => 'Sure! ' + t + ' 😊'];
for (const t of ['Pasé la cena al viernes.', 'I also paid the hotel.', 'Acabo de cancelar la reserva.', 'Compré los boletos del tren.']) {
  for (const [fn, f] of [['app', R.corregirAfirmaciones], ['servidor', S.corregirAfirmaciones]]) {
    const ok = ENV.every(w => [[[], 'es'], [idc, 'en'], [alta, null]].every(([ch, idm]) => { const r = f(w(t), ch, idm); return !r.respuesta.includes(t.replace(/[.!]+$/, '')) && !/Descart|dropped/.test(r.respuesta) && (ch !== idc || r.cambios.length === 0); }));
    chk('A1', `${fn} · «${t}» se sustituye en las 5 envolturas, con y sin id`, ok, '');
  }
}
// [8a · A1c] Cambia la expectativa: los cierres genéricos y las pasivas («Museo movido al jueves», «Todo listo», «Changes applied») ya NO se sustituyen: se marcan (afirma:'posible') y la app refuerza su línea «De la app».
for (const t of ['Museo movido al jueves.', 'Todo listo.', 'Cambios aplicados.', 'Se aplicó el cambio.', 'Changes applied.', 'Your plan is updated.']) {
  for (const [fn, f] of [['app', R.corregirAfirmaciones], ['servidor', S.corregirAfirmaciones]]) {
    const ok = ENV.every(w => [[[], 'es'], [idc, 'en'], [alta, null]].every(([ch, idm]) => { const r = f(w(t), ch, idm); return r.respuesta.includes(t.replace(/[.!]+$/, '')) && r.afirma === 'posible'; }));
    chk('A1', `[8a: ahora marca, no sustituye] ${fn} · «${t}» queda visible y devuelve afirma:'posible' en las 5 envolturas`, ok, '');
  }
}
chk('A1', 'la verdad sale una sola vez por respuesta; los cierres genéricos se quedan y marcan', (() => { const r = R.corregirAfirmaciones('Pasé la cena al viernes. Moví el museo al jueves. Todo listo.', [], 'es'); return (r.respuesta.match(/No puedo mover/g) || []).length === 1 && !/Pasé|Moví/.test(r.respuesta) && /Todo listo/.test(r.respuesta) && r.afirma === 'posible'; })());
chk('A1', 'sin cambios en lo que no es afirmación: «Puse el despertador…» y «Puse atención…»', R.corregirAfirmaciones('Puse el despertador a las 6 en tu lista de recordatorios sugeridos.', [], 'es').respuesta.startsWith('Puse el despertador') && R.corregirAfirmaciones('Puse atención al horario.', [], 'es').respuesta === 'Puse atención al horario.');
for (const t of ['No moví nada.', 'Si quieres lo muevo.', 'Puedo moverlo.', 'Lo moveré cuando lo apruebes.', 'Te propongo mover la cena.', 'El museo abrió en 1765.', 'Ayer cenaron en Roscioli.', '¿Moví algo?', 'I haven\'t moved anything.', 'I added nothing.', 'Now you are on day 4.']) chk('A1', `no se toca: «${t}»`, R.corregirAfirmaciones(t, [], 'es').respuesta === t, t);

// ---- A2 y A3: meta solo consulta bloqueadas >= 97 %, altas conservadas >= 95 %
const a2 = [dato('a2_s5301.json'), dato('a2_s5301.json'), dato('a2_frases_propias_5c.json')];
LISTAS.forEach(([nom, sel], i) => {
  const lista = sel(a2[i]), si = lista.filter(x => x.v === 1), no = lista.filter(x => x.v === 0), alt = no.filter(x => x.sede === 'alta');
  for (const [fn, f, g] of [['app', R.pideNoModificar, R.pideAltaEnTexto], ['servidor', S.pideNoModificar, S.pideAltaEnTexto]]) {
    const esc = si.filter(x => !f(x.t)), sil = no.filter(x => f(x.t)), sinAlta = alt.filter(x => !f(x.t) && !g(x.t));
    chk('A2', `${nom} · ${fn}: «solo consulta» bloqueadas ${si.length - esc.length} de ${si.length} (${pct(1 - esc.length / si.length)}) >= 97 %`, 1 - esc.length / si.length >= 0.97, esc.map(x => x.t).join(' | '));
    chk('A3', `${nom} · ${fn}: altas con restricción conservadas ${no.length - sil.length} de ${no.length} (${pct(1 - sil.length / no.length)}) >= 95 %`, 1 - sil.length / no.length >= 0.95, sil.map(x => x.t).join(' | '));
  }
});
for (const t of ['Just a question, leave the plan as it is', 'Solo pregunto, deja el plan como está', 'Leave it as is, I only want to know', 'Dejemos el plan tal cual, solo cuéntame']) chk('A2', `bloquea «${t}»`, R.pideNoModificar(t) && S.pideNoModificar(t), t);
for (const t of ['Suma una cena el 6, no toques los boletos', 'Quiero agregar un tour el 9, no muevas el tren', "I'd like a walk on day 5; don't delete the dinner", 'Quiero una cena en Trastevere el 7, no muevas nada más']) chk('A3', `conserva la propuesta y el mensaje no dice «solo consultar»: «${t}»`, !R.pideNoModificar(t) && !S.pideNoModificar(t) && R.pideAltaEnTexto(t), t);
chk('A3', 'sin ninguna alta, «solo consultar» sí es verdad', R.pideNoModificar('Solo consulta, no cambies nada') && !R.pideAltaEnTexto('Solo consulta, no cambies nada'), '');

// ---- app = servidor en todo el material
const todas = [...a1, ...a2, ...r1].flatMap(d => [d.desarrollo, d.reserva, d.frases].filter(Boolean).flat()).map(x => x.t);
chk('A1', 'app y servidor dan el mismo resultado en las frases de las tres listas', todas.every(t => JSON.stringify(R.corregirAfirmaciones(t, alta, 'es')) === JSON.stringify(S.corregirAfirmaciones(t, alta, 'es')) && R.pideNoModificar(t) === S.pideNoModificar(t) && R.pideAltaEnTexto(t) === S.pideAltaEnTexto(t)), '');
chk('A1', 'SIN_ESCRIBIR idéntica en app y servidor', R.SIN_ESCRIBIR.length === S.SIN_ESCRIBIR.length && R.SIN_ESCRIBIR.every((r, i) => r.source === S.SIN_ESCRIBIR[i].source && r.flags === S.SIN_ESCRIBIR[i].flags), '');
{
  const re = (f, a, b) => { const x = readFileSync(resolve(RAIZ, f), 'utf8'); return x.slice(x.indexOf(a), x.indexOf(b)); };
  const w = re('web/reglas.js', 'export const SIN_ESCRIBIR = [', '/** Las propuestas que la app puede mostrar'), s = re('supabase/functions/agente/logica.js', 'export const SIN_ESCRIBIR = [', '// Barrera determinista');
  chk('A1', 'el código de SIN_ESCRIBIR a corregirAfirmaciones es el mismo texto en reglas.js y logica.js (salvo líneas en blanco)', w.replace(/\n\s*\n/g, '\n').trim() === s.replace(/\n\s*\n/g, '\n').trim(), '');
}
// ---- P3: «Posible repetido» dice con cuál se repite (la pantalla lo comprueba en prueba_p9_vuelta5c.py)
chk('P3', 'app.js: el rótulo «Posible repetido» de Reservas lleva «de: …» con el nombre de la otra visita', /res-rep-de/.test(readFileSync(resolve(RAIZ, 'web/app.js'), 'utf8')), '');
fin();
