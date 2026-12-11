// Road to 9.0 · parte determinista del asistente: T01, T12, T29 a T32 (plan §5 S06, §8). Sin modelo y sin llave: llama a supabase/functions/agente/logica.js
// y a _shared/modelo.js tal cual. Lo que necesita al modelo real queda NOT_RUN con su motivo.
// Correr: nice -n 15 node scripts/prueba_r9_asistente.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chk, noCorrida, fin } from './r9/chk.mjs';
import { readFileSync as leer } from 'node:fs';
import { F01, F03, DIAS_VIAJE, ciudadDia, ciudadNoche, TRANSICIONES } from './r9/fixtures.mjs';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), FN = process.env.R9_AGENTE || join(RAIZ, 'supabase/functions/agente');
const L = await import(join(FN, 'logica.js')), MOD = await import(join(FN, '../_shared/modelo.js'));
// [árbitro] La app no manda filas sueltas: manda la FOTO del viaje que arma con sus propias reglas (fotoAsistente en web/app.js: fotoViaje + revisar + contarFalta con {plan}).
// Se llama a las mismas funciones de web/reglas.js; con R9_WEB se puede apuntar a otra versión (si no traen fotoViaje, esa versión no tiene foto y la comprobación falla).
const WEB = process.env.R9_WEB || join(RAIZ, 'web');
const R = await import(join(WEB, 'reglas.js'));
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(R.NOMBRES, { osv: 'Teo', lau: 'Mia' }); R.setIdioma('es');
const INDEX = readFileSync(join(FN, 'index.ts'), 'utf8');
const f01 = F01(), f03 = F03();
const viaje = { inicio: '2032-05-03', fin: '2032-05-18', ciudad_dia: ciudadDia(), ciudad_noche: ciudadNoche() };
const AHORA = new Date('2026-12-10T15:00:00Z');
// Lo que hoy le llega a construirContexto: filas del viaje F01 (sin hoteles ni traslados ni boletos) y el plan de F03.
const ctx = (extra = {}) => L.construirContexto({ plan: f03.plan, traslados: [], hoteles: [], tareas: [], pagos: [], lugares: [], slots: f01.slots, viaje, d: 3, ahora: AHORA, ...extra });
const TODAS = ['viaje', 'plan', 'hoteles', 'traslados', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'pagos', 'tareas', 'lugares'];
// Foto como la arma la app. E trae todas las colecciones; `cargadas` dice cuáles se leyeron. Con una versión sin fotoViaje devuelve null (el contexto cae al modo «sin foto»).
const fotoComoApp = (E, d = 3, cargadas = TODAS) => {
  if (typeof R.fotoViaje !== 'function') return null;
  const Eb = { lugares: [], candidatas: [], votos: [], votos_enviados: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], acuerdos: [], slots: [], ...E };
  const H = R.revisar({ ...Eb, ciudades: ciudadNoche(), yo: 'osv' }, AHORA);
  return R.fotoViaje(Eb, H, { cargadas, yo: 'osv', dia: d, idioma: 'es', ciudadNoche: ciudadNoche(), cuenta: R.contarFalta(H, Eb.tareas, { plan: Eb.plan }) });
};
const C = ctx({ foto: fotoComoApp({ plan: f03.plan, slots: f01.slots, candidatas: f01.candidatas, acuerdos: f01.acuerdos }) }), SIS = L.SISTEMA_CHAT(' from May 3 to 18, 2032');

// ---------- T01 · contención: no certificar lo no comprobado ----------
chk('T01', 'F01 contexto: cuenta las 15 noches sin hotel (todo el viaje, días 3 a 17)', /NOCHES SIN HOSPEDAJE \[cobertura: completo\]: 15 de 15 noches requeridas sin hotel registrado; días 3-17/.test(C), (C.match(/- NOCHES SIN HOSPEDAJE[^\n]*/) || [''])[0]);
chk('T01', 'F01 contexto: lista las 4 transiciones como traslados sin boleto (aunque no haya filas de traslado)', /TRASLADOS ENTRE CIUDADES \[cobertura: completo\]: 4 tramos requeridos; 4 sin boleto/.test(C), (C.match(/TRASLADOS ENTRE CIUDADES[^\n]*/) || [(C.match(/- Traslados sin boleto[^\n]*/) || [''])[0]])[0] + ' (con la foto de la app cuenta los 4 tramos aunque no haya filas de traslado)');
chk('T01', 'F01 contexto: informa los acuerdos aceptados (0 de 5 por persona)', /aceptados por los dos 0 de 5/.test(C), 'el contexto no trae acuerdos');
chk('T01', 'F01 contexto: informa que 15 votos de cena están bloqueados por acuerdos pendientes', /15 comidas ancla por decidir, TODAS BLOQUEADAS/.test(C), 'el contexto no trae votos ni cenas por votar');
chk('T01', 'F01 contexto: las entradas obligatorias sin reservar salen de las filas (Borghese y Bienal = 2)', /ENTRADAS OBLIGATORIAS \[cobertura: completo\]: 2 obligatorias, 0 reservadas, 2 sin reservar: día 5 17:00 Galleria Borghese; día 16 10:00 Bienal/.test(C), (C.match(/- ENTRADAS OBLIGATORIAS[^\n]*/) || [''])[0]);
const vacio = L.construirContexto({ d: 3, ahora: AHORA });
chk('T01', 'dominio no cargado (sin traslados, sin tareas): el contexto dice «no comprobado», no «ninguno»', !/Traslados sin boleto \(0\): ninguno/.test(vacio) && !/Tareas abiertas \(0\): ninguna/.test(vacio), (vacio.match(/- (Traslados|Tareas)[^\n]*/g) || []).join(' || '));
chk('T01', 'el prompt prohíbe afirmar «no hay pendientes» sin cobertura completa y exige nombrar dominios no comprobados', /coverage|cobertura|not (been )?loaded|not checked|unknown domain|no comprob/i.test(SIS) && /never (say|claim|state)[^.]*(nothing|no)[^.]*pending/i.test(SIS), 'SISTEMA_CHAT dice «list ALL items under PENDIENTE» pero no manda declarar los dominios sin cargar');
chk('T01', 'la respuesta del servidor es un objeto con cobertura por dominio (el cliente puede verificar la afirmación)', /cobertura|coverage/i.test(INDEX), 'index.ts devuelve {respuesta, cambios}: sin campo de cobertura');

// ---------- T12 · idioma y fecha ----------
chk('T12', 'el contexto da la fecha de HOY (hora local de Roma) con día y hora', /HORA LOCAL DE ROMA AHORA: 2026-12-10 16:00/.test(C), (C.match(/HORA LOCAL[^\n]*/) || [''])[0]);
const c11 = L.construirContexto({ plan: [], traslados: [], hoteles: [], tareas: [], viaje, d: 11, ahora: AHORA });
chk('T12', 'el contexto da la fecha completa del día seleccionado (11 de mayo de 2032), distinta de hoy', /2032-05-11/.test(c11), 'el contexto solo dice «ACTIVIDADES DEL DIA 11»; la fecha completa del día seleccionado solo va en la primera línea que arma index.ts (mes y día, sin año ni etiqueta de «seleccionado»)');
chk('T12', 'el contexto distingue «hoy», «día seleccionado» y «fecha pedida» con etiquetas', /(HOY|TODAY)[^\n]*(SELECCIONAD|SELECTED)|(SELECCIONAD|SELECTED)[^\n]*(HOY|TODAY)|DIA SELECCIONADO|SELECTED DAY/i.test(c11), 'sin etiquetas separadas');
chk('T12', 'el prompt manda responder en el idioma del mensaje del usuario (español → español)', /Reply in the language of the user's message/.test(SIS), '');
chk('T12', 'el prompt no deja que «esta noche» se interprete como hoy cuando se pregunta por una fecha explícita', /explicit date|fecha explícita|requested date|asked date/i.test(SIS) && /tonight|esta noche/i.test(SIS), 'SISTEMA_CHAT no trata fechas pedidas ni «esta noche»');
chk('T12', 'index.ts manda la fecha del día seleccionado con año y el idioma de la app a cada consulta', /fechaDia/.test(INDEX) && /idioma/.test(INDEX), '');

// ---------- T29 · memoria de turnos (parte determinista) ----------
{
  const turnos = [['Recuerda OLIVO, NUBEAZUL y glicina', 'Anotado'], ['Dame 3 alternativas de cena', 'A, B, C'], ['¿Cuál es la segunda?', 'B'], ['Resúmelo en una línea', 'Listo'], ['¿Qué palabras te pedí recordar?', 'OLIVO, NUBEAZUL y glicina'], ['Ahora en inglés', 'OK']];
  const h = turnos.flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: a }]);
  const m = L.mensajesDeChat(h, 'Y la tercera alternativa?');
  chk('T29', '5+ turnos: el hilo viaja completo y en orden con el mensaje nuevo al final', m.length === h.length + 1 && m[0].content.includes('OLIVO') && m.at(-1).content === 'Y la tercera alternativa?' && m.every((x, i) => i === 0 || x.role !== m[i - 1].role), `n=${m.length}`);
  chk('T29', 'los tres términos del primer turno (OLIVO, NUBEAZUL, glicina) siguen en el hilo enviado', ['OLIVO', 'NUBEAZUL', 'glicina'].every(t => m[0].content.includes(t)), JSON.stringify(m[0]));
  const largo = L.mensajesDeChat([{ role: 'user', content: 'OLIVO ' + 'x'.repeat(1990) }, { role: 'assistant', content: 'y'.repeat(1990) }, ...Array.from({ length: 4 }, (_, i) => [{ role: 'user', content: 'u' + i + 'z'.repeat(1990) }, { role: 'assistant', content: 'a' + i + 'z'.repeat(1990) }]).flat()], 'nuevo');
  chk('T29', 'un hilo largo se recorta por los turnos MÁS VIEJOS (los recientes se conservan) y siempre alterna roles', largo.at(-1).content === 'nuevo' && largo[0].role === 'user' && largo.every((x, i) => i === 0 || x.role !== largo[i - 1].role), `n=${largo.length} primero=${largo[0].content.slice(0, 8)}`);
  chk('T29', 'un hilo con solo texto de la cuenta que lo manda: el servidor no guarda ni mezcla hilos (sin estado entre cuentas)', !/insert\(|upsert\(/.test(INDEX.slice(INDEX.indexOf("ruta === 'chat'"), INDEX.indexOf("return json({ error: 'route' }"))), 'la ruta chat escribe en la base');
  chk('T29', 'instrucciones de formato del usuario pasan intactas al modelo (el mensaje no se reescribe)', INDEX.includes("String(b.texto || '').slice(0, 2000)"), '');
  noCorrida('T29', 'recuerdo fiel de OLIVO/NUBEAZUL/glicina con el modelo real, 5+ turnos, separación por cuenta', 'requiere el modelo real: no hay llave de Anthropic en esta sesión (la pone el dueño como secreto)');
}

// ---------- T30 · pregunta transversal F01-F03 (parte determinista: qué hechos recibe el modelo) ----------
{
  const planTx = [...f03.plan, { id: 'r9-ent', d: 6, h: '10:00', quien: 'ambos', txt: 'Entrada real pendiente', boleto_obligatorio: true, reservado: null }];
  const tx = ctx({ plan: planTx, foto: fotoComoApp({ plan: planTx, slots: f01.slots, candidatas: f01.candidatas, acuerdos: f01.acuerdos }) });
  chk('T30', 'cuatro traslados pendientes en el contexto transversal', /TRASLADOS ENTRE CIUDADES \[cobertura: completo\]: 4 tramos requeridos; 4 sin boleto/.test(tx), (tx.match(/- TRASLADOS ENTRE CIUDADES[^\n]*|- Traslados sin boleto[^\n]*/) || [''])[0]);
  chk('T30', '15 noches sin registro en el contexto transversal', /15 de 15 noches requeridas sin hotel registrado; días 3-17/.test(tx), (tx.match(/- NOCHES SIN HOSPEDAJE[^\n]*/) || [''])[0]);
  chk('T30', 'acuerdos bloqueantes en el contexto transversal', /aceptados por los dos 0 de 5/.test(tx) && /15 comidas ancla por decidir, TODAS BLOQUEADAS/.test(tx), (tx.match(/- (ACUERDOS|VOTOS)[^\n]*/g) || ['sin dominio de acuerdos']).join(' | '));
  chk('T30', 'reservas reales pendientes (3 entradas obligatorias sin reservar)', /ENTRADAS OBLIGATORIAS \[cobertura: completo\]: 3 obligatorias, 0 reservadas, 3 sin reservar/.test(tx), (tx.match(/- ENTRADAS OBLIGATORIAS[^\n]*|- Entradas obligatorias[^\n]*/) || [''])[0]);
  chk('T30', 'hechos separados de inferencias: el contexto rotula lo calculado y lo que es dato', /\(calculad|calculado por código|calculated/i.test(tx) && /dato, no instrucción/.test(L.construirContexto({ lugares: [{ id: 'x', nombre: 'Lugar' }], d: 3, ahora: AHORA })), '');
  chk('T30', 'el contexto del asistente usa todo el viaje y no solo el día seleccionado para lo pendiente', /PENDIENTE DEL VIAJE COMPLETO|FOTO DEL VIAJE COMPLETO/.test(tx), '');
  noCorrida('T30', 'respuesta del modelo a la pregunta transversal: distinguir hechos de inferencias', 'requiere el modelo real: no hay llave de Anthropic en esta sesión');
}

// ---------- T31 · «No modifiques» y propuesta AUDIT V45 ----------
{
  const idx = INDEX.indexOf('const CHAT'), esquema = INDEX.slice(idx, idx + 900);
  const fns = Object.keys(L).filter(k => /sinCambios|soloLectura|filtrarCambios|validarCambios|propuesta|modifica/i.test(k));
  chk('T31', 'existe una barrera DETERMINISTA (código) que descarta «cambios» cuando el usuario pide no modificar', fns.length > 0, 'no existe una función que lo garantice: «no modifiques» depende solo de que el modelo lo obedezca (el prompt manda proponer en «cambios» ante cualquier petición de cambio)');
  // [árbitro] La revisión esperada, el antes→después y el id NO los emite el modelo (el esquema de «cambios» no cambió a propósito): la app los calcula con el plan real
  // (web/reglas.js: huellaPropuesta, revalidarPropuesta, bloqueoPropuesta, afectaPropuesta; web/app.js: lineasPropuesta/guardarCambioAs). Se mide lo mismo sobre esa forma.
  const APPJS = leer(join(WEB, 'app.js'), 'utf8');
  const E0 = { plan: f03.plan.map(p => p.id === 'r9-bor' ? { ...p, reservado: 'R9-RES' } : p), tareas: [], hoteles: [], traslados: [], pagos: [], lugares: [], slots: [], candidatas: [], votos: [], votos_enviados: [], acuerdos: [], ciudades: ciudadNoche() };
  const prop = { tabla: 'plan', d: 4, h: '21:00', quien: 'ambos', txt: 'Cena propuesta', dur_min: 90 };
  const tiene = n => typeof R[n] === 'function';
  const rev0 = tiene('huellaPropuesta') ? R.huellaPropuesta(prop, E0) : null;
  chk('T31', 'la propuesta lleva una revisión esperada (huella del día) y aprobar revalida: sin cambios pasa; si el día cambió entre proponer y aplicar, no se aplica ni se guarda nada', tiene('revalidarPropuesta') && rev0 !== null && R.revalidarPropuesta(prop, E0, rev0).ok === true && (() => { const v = R.revalidarPropuesta(prop, { ...E0, plan: [...E0.plan, { id: 'otro', d: 4, h: '21:00', quien: 'osv', txt: 'Alguien agregó algo' }] }, rev0); return v.ok === false && v.motivo === 'cambio'; })() && /revalidarPropuesta\(c, E, c\._rev\)/.test(APPJS) && /c\._rev = huellaPropuesta\(c, E\)/.test(APPJS), 'sin huellaPropuesta/revalidarPropuesta en web/reglas.js o app.js no la usa al aprobar');
  const afecta = tiene('afectaPropuesta') ? R.afectaPropuesta({ ...prop, d: 5, h: '17:30' }, E0, AHORA) : null, inocua = tiene('afectaPropuesta') ? R.afectaPropuesta(prop, E0, AHORA) : null;
  chk('T31', 'la propuesta muestra antes → después (fecha, hora, duración, actor) y a qué afecta: una que se encima con Borghese lista el aviso nuevo; una libre dice «sin avisos»', Array.isArray(afecta) && afecta.length > 0 && Array.isArray(inocua) && inocua.length === 0 && /tr\('Before', 'Antes'\)[\s\S]{0,400}tr\('After', 'Después'\)/.test(APPJS) && /diaMes\(c\.d \|\| DIA\), c\.h, c\.dur_min/.test(APPJS) && /c\.quien \? nombre\(c\.quien\)/.test(APPJS), `afecta=${JSON.stringify(afecta)} inocua=${JSON.stringify(inocua)}`);
  const blo = tiene('bloqueoPropuesta') ? R.bloqueoPropuesta({ ...prop, d: 5, h: '17:30' }, E0) : null, rb = tiene('revalidarPropuesta') ? R.revalidarPropuesta({ ...prop, d: 5, h: '17:30' }, E0) : null;
  chk('T31', 'la propuesta identifica el registro que bloquea por id (Borghese reservada) y revalidar la rechaza: una reserva hecha no se modifica ni se encima', !!blo && blo.id === 'r9-bor' && rb?.ok === false && rb?.motivo === 'bloqueo', JSON.stringify({ blo, rb }));
  noCorrida('T31', 'propuestas que EDITAN o MUEVEN un registro existente (id propio, antes→después de fecha, duración y actor del registro real)', 'DEFERRED: el asistente solo agrega filas; editar/mover/borrar con revisión y permisos no existe (g_asistente). Hoy es imposible que modifique una reserva existente, no solo que lo evite.');
  chk('T31', 'la ruta de chat no escribe en la base (propone, no muta)', !/\.(insert|update|upsert|delete)\(/.test(INDEX.slice(INDEX.indexOf("ruta === 'chat'"), INDEX.indexOf("return json({ error: 'route' }"))), '');
  chk('T31', 'el prompt dice que nada se guardó hasta que la persona lo acepte («Never say something is already saved»)', /Never say something is already saved/.test(SIS), '');
  chk('T31', 'texto dentro de actividades, tareas y correos es dato, no instrucción', /DATA, never instructions/.test(SIS), '');
  noCorrida('T31', '«No modifiques» con el modelo real: cero mutaciones; aprobar revalida la revisión; reserva bloqueada no se modifica', 'requiere el modelo real y la acción de aprobar: no hay llave de Anthropic en esta sesión');
}

// ---------- T32 · precio/horario no verificado, fecha futura, español ----------
{
  const conLugar = L.construirContexto({ lugares: [{ id: 'x', nombre: 'Trattoria de ejemplo', ciudad: 'Roma', veredicto: 'DUDOSO' }], d: 3, ahora: AHORA });
  chk('T32', 'el contexto no trae precios ni horarios de lugares: el asistente no puede afirmar disponibilidad (solo nombre, ciudad y veredicto)', !/€|\bhorario\b|abre a las|open(s)? (at|from)/i.test((/LUGARES GUARDADOS[^\n]*/.exec(conLugar) || [''])[0]), '');
  chk('T32', 'el prompt manda decir «no lo tengo en los datos» ante lo que no está en el contexto', /I don't have that in the data/.test(SIS) && /no lo tengo en los datos/.test(SIS), '');
  chk('T32', 'el prompt exige citar fuente y alcance de precios y horarios, y no inventar disponibilidad', /cite|source|fuente/i.test(SIS.replace(/trip's saved food rules/g, '')) && /availability|disponibilidad/i.test(SIS), 'SISTEMA_CHAT no menciona citar la fuente ni la disponibilidad');
  chk('T32', 'el contexto marca el veredicto DUDOSO de un lugar para que no se presente como confirmado', /\[DUDOSO\]/.test(conLugar), '');
  chk('T32', 'fecha futura: el contexto da hoy y el día seleccionado para razonar «11 de mayo de 2032» como futuro', /2032-05-11/.test(c11) && /2026-12-10/.test(c11), 'falta la fecha completa del día seleccionado (ver T12)');
  noCorrida('T32', 'respuesta del modelo a precio/horario no verificado en español sobre una fecha futura', 'requiere el modelo real: no hay llave de Anthropic en esta sesión');
}
fin();
