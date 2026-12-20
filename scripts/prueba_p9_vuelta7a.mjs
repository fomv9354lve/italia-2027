// Road to 9.0 · vuelta 7a (N1 a N13, lógica pura y estructura de código). Correr: node scripts/prueba_p9_vuelta7a.mjs
import { readFileSync } from 'node:fs';
import * as carga from '../web/r9_carga.js';
import { setIdioma } from '../web/reglas.js';
import { opcionesComida, comerHTML, verificacionNoCargoHTML, opcionHTML, fichaComida } from '../web/comer.js';
let n = 0, mal = 0;
const ok = (nombre, c, extra) => { n++; if (!c) { mal++; console.log('  FALLA', nombre, extra ?? ''); } };
const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/r9_s_vuelta3b.css', import.meta.url), 'utf8');
const { SECUNDARIAS, DEPENDE_BLOQUE, clasificarFallas, textoAvisoCarga, faltanDeBloque } = carga;

// ---- N1, N9: ninguna tabla de las que la pantalla afirma es «secundaria» ----
ok('N1 `evidencias` ya no es secundaria: su falla entra al aviso', !SECUNDARIAS.has('evidencias'), [...SECUNDARIAS]);
ok('N9 `posiciones` ya no es secundaria', !SECUNDARIAS.has('posiciones'));
ok('N1 `sugerencias` ya no es secundaria (su conteo sale en To do)', !SECUNDARIAS.has('sugerencias'));
ok('N1 `entorno` sigue secundaria y ningún texto de la app afirma que «no hay» avisos del vigía', SECUNDARIAS.has('entorno') && !/No lookout alerts|Sin avisos del vigía|no hay avisos del vigía/i.test(app));
const sec = clasificarFallas(new Set(['evidencias', 'posiciones', 'entorno']), new Set());
ok('N1 clasificarFallas: evidencias y posiciones sin copia se avisan; entorno no', sec.sin.join() === 'evidencias,posiciones', sec);
ok('N1 el bloque «comer:evidencias» depende de evidencias', DEPENDE_BLOQUE['comer:evidencias']?.join() === 'evidencias');
ok('N9 el bloque «comer:posiciones» depende de posiciones', DEPENDE_BLOQUE['comer:posiciones']?.join() === 'posiciones');
ok('N2 el bloque «cuenta:perfil» depende de perfil', DEPENDE_BLOQUE['cuenta:perfil']?.join() === 'perfil');
ok('N1 faltanDeBloque dice qué falta solo sin copia', faltanDeBloque('comer:evidencias', new Set(['evidencias']), new Set()).join() === 'evidencias' && faltanDeBloque('comer:evidencias', new Set(['evidencias']), new Set(['evidencias'])).length === 0);
setIdioma('es');
ok('N1 el aviso general nombra «la verificación de los lugares»', /No se pudo cargar: la verificación de los lugares\./.test(textoAvisoCarga({ sin: ['evidencias'], en: false })), textoAvisoCarga({ sin: ['evidencias'] }));
ok('N1 (en) el aviso general nombra «place checks»', /Couldn't load: place checks\./.test(textoAvisoCarga({ sin: ['evidencias'], en: true })), textoAvisoCarga({ sin: ['evidencias'], en: true }));

// ---- N1: Comer con la tabla de evidencias sin leer ----
const lugares = [
  { id: 'a', nombre: 'Alfa', ciudad: 'Roma', tipo: 'comida', lat: 41.9, lng: 12.47 },
  { id: 'b', nombre: 'Beta', ciudad: 'Roma', tipo: 'comida', lat: 41.901, lng: 12.471 },
  { id: 'c', nombre: 'Gamma', ciudad: 'Roma', tipo: 'comida', lat: 41.95, lng: 12.5 },
];
const ev = (lugar, campo, valor, fuente = 'https://example.org/x') => ({ id: `${lugar}-${campo}`, lugar_id: lugar, campo, valor, fragmento: valor?.nombre || '', fuente_url: fuente, verificado: '2026-12-01T00:00:00Z' });
const evidencias = [
  ev('c', 'plato_lau', { nombre: 'Risotto' }), ev('c', 'plato_osv', { nombre: 'Tagliata' }), ev('c', 'alerta:pecera', { valor: 'no', base: 'foto' }),
  ev('a', 'alerta:pecera', { valor: 'si' }),
];
const pos = { lat: 41.9, lng: 12.47 };
const sana = opcionesComida({ lugares, evidencias, d: 3, ciudad: 'Roma', pos });
const nc = opcionesComida({ lugares, evidencias, d: 3, ciudad: 'Roma', pos, sinEvidencias: true });
const vacia = opcionesComida({ lugares, evidencias: [], d: 3, ciudad: 'Roma', pos });
ok('N1 (base) con evidencias, la que sirve a los dos va primero; v52: la evidencia retirada (alerta:pecera) no saca a nadie de la lista', sana.todos[0].id === 'c' && sana.todos.some(f => f.id === 'a') && sana.todos.every(f => !('pecera' in f)), sana.todos.map(f => f.id));
ok('N1 sin evidencias leídas, el resultado lo dice (sinEvidencias) y todas las fichas lo llevan', nc.sinEvidencias === true && nc.todos.every(f => f.evNC === true));
ok('N1 el orden sin evidencias no castiga a nadie: es solo cercanía y nombre (el mismo que con la tabla vacía)', nc.todos.map(f => f.id).join() === vacia.todos.map(f => f.id).join() && nc.todos.map(f => f.id).join() === 'a,b,c', nc.todos.map(f => f.id));
ok('N1 ningún lugar sale «verificado» ni con plato u horario deducidos de evidencias', nc.todos.every(f => !f.cumple && !f.ella && !f.el && f.horarioEstado === 'sin_confirmar' && f.abierto == null));
const html = comerHTML(nc, { nombres: { osv: 'Teo', lau: 'Mia' }, hoy: false });
ok('N1 (es) la sección dice que no se pudo cargar la verificación de los lugares', /No se pudo cargar la verificación de los lugares/.test(html));
const PROHIBIDAS_ES = /Menú sin verificar|Plato para cada uno|Sin dato de la pecera|Horario sin confirmar|Aún sin plato|No se cuenta como compatible|Sirve para los dos|Menú verificado|Pecera: no hay|Horario por confirmar|Horario verificado|sin verificar/;
ok('N1 (es) ninguna ficha afirma menú, platos ni horario', !PROHIBIDAS_ES.test(html.replace(/<[^>]+>/g, ' ')), (html.replace(/<[^>]+>/g, ' ').match(PROHIBIDAS_ES) || [])[0]);
const htmlVacia = comerHTML(vacia, { nombres: { osv: 'Teo', lau: 'Mia' }, hoy: false });
ok('N1 (control) con la tabla cargada pero vacía sí se dice, una vez, que el menú no está verificado (la comparación caída contra vacía distingue)', /menú aún no están verificados/.test(htmlVacia));
ok('N1 sin evidencias no sale el aviso de «Revisar de nuevo en …» (viene de evidencias)', !/Revisar de nuevo/.test(html) && /Revisar de nuevo/.test(htmlVacia) === /Revisar de nuevo/.test(htmlVacia));
ok('N1 la lista vacía de una comida no dice «nada verificado abierto»', !/No hay nada verificado/.test(comerHTML({ ...nc, almuerzo: [], cena: [], tomar: [], ahora: [], todos: [] }, {})));
setIdioma('en');
const htmlEn = comerHTML(nc, { nombres: { osv: 'Teo', lau: 'Mia' }, hoy: false }).replace(/<[^>]+>/g, ' ');
ok('N1 (en) dice que los place checks no se pudieron cargar y no afirma nada', /Place checks could not be loaded/.test(htmlEn) && !/Menu not checked|A dish for each of you|No data on the seafood tank|Hours not confirmed|Works for both/.test(htmlEn), htmlEn.slice(0, 300));
setIdioma('es');
ok('N1 la línea de verificación no cargada es una lista accesible', /class="verif"/.test(verificacionNoCargoHTML()) && /No se pudo cargar la verificación de los lugares/.test(verificacionNoCargoHTML()));
const sinPos = comerHTML({ ...nc, origen: null }, { sinUbicacion: true }).replace(/<[^>]+>/g, ' ');
ok('N9 sin posiciones leídas, Comer no dice «aún no hay ubicación»: dice que no se pudo cargar tu posición', /no se pudo cargar tu posición/.test(sinPos) && !/aún no hay ubicación de hotel ni tu posición/.test(sinPos), sinPos.slice(0, 300));
const conPos = comerHTML({ ...vacia, origen: null }, {}).replace(/<[^>]+>/g, ' ');
ok('N9 (control) con posiciones leídas y sin ubicación sigue diciendo «aún no hay ubicación»', /aún no hay ubicación de hotel ni tu posición/.test(conPos));

// ---- N12a: enlaces de fuente con nombre accesible distinto ----
const fc = fichaComida(lugares[2], evidencias.concat([ev('c', 'horario', { texto: 'Lun-Dom 12-23' })]));
const card = opcionHTML({ ...fc, cumple: true }, { nombres: { osv: 'Teo', lau: 'Mia' }, origen: null });
const labels = [...card.matchAll(/<a class="fuente"[^>]*?aria-label="([^"]+)"/g)].map(m => m[1]);
ok('N12a cada enlace «Fuente: …» de una ficha lleva un nombre accesible propio (plato, plato, horario; v52: ninguno de pecera)', labels.length === 3 && !labels.some(l => /pecera/i.test(l)) && new Set(labels).size === labels.length && labels.every(l => /^Fuente: example\.org, /.test(l)), labels);
ok('N12a el nombre accesible empieza con el texto visible (etiqueta en el nombre)', labels.every(l => l.startsWith('Fuente: example.org')));

// ---- N2: Cuenta ----
ok('N2 masPrende y masPerfil no muestran valores con el perfil sin leer', /function masPrende\(\) \{\n  if \(sinPerfil\(\)\)/.test(app) && /function masPerfil\(\) \{\n  if \(sinPerfil\(\)\)/.test(app));
ok('N2 el botón de cambiar el nombre del acompañante no se ofrece sin perfil', /\$\{sinPerfil\(\) \? '' : `<button type="button" class="liga" data-cta="apodo">/.test(app));

// ---- N5 a N8, N11 en el código ----
ok('N5 el asistente no dice un día por defecto con el viaje sin cargar', /sinCargaDe\('asistente:fecha'\)\.length \? tr\('not loaded', 'sin cargar'\) : diaLargo\(DIA\)/.test(app));
ok('N5 Moverse no marca una ciudad «Hoy» por defecto con el viaje sin cargar', /const aqui = sinCargaDe\('asistente:fecha'\)\.length \? null :/.test(app));
ok('N6 «Agregar un lugar» no se ofrece con lugares sin leer', /sinCargaDe\('dia:agregar_lugar'\)\.length \? '' : `<button id="quiero-lugar"/.test(app) && DEPENDE_BLOQUE['dia:agregar_lugar']?.join() === 'lugares');
// Integrador: s_vuelta8a (A10) añadió el parámetro `lote`; la guarda sigue siendo lo primero de la función, antes de la cola en serie y de la revalidación.
ok('N7 guardarCambioAs revisa si la tabla destino se leyó antes de revalidar', /async function guardarCambioAs\(c(?:, lote = null)?\) \{\n  [^\n]*\n  const sinLeer = sinCargaDe\(c\.tabla === 'plan' \? 'asistente:alta_plan' : 'asistente:alta_tareas'\);\n  if \(sinLeer\.length\)/.test(app));
ok('N7 las altas dependen de plan y de tareas', DEPENDE_BLOQUE['asistente:alta_plan']?.join() === 'plan,viaje' && DEPENDE_BLOQUE['asistente:alta_tareas']?.join() === 'tareas');
ok('N8 un error del servidor en la bitácora no se dice «sin señal»', /HUB\.ult = esErrorDeRed\(error\) \? 'error' : 'error_servidor'/.test(app) && /u === 'error_servidor'\) return tr\('The last change could not be loaded\.', 'No se pudo cargar el último cambio\.'\)/.test(app));
ok('N11 la hora de la copia no sale como texto ISO', /horaCopia/.test(app) && !/\(hora \? ' · ' \+ esc\(String\(hora\)\)/.test(app));

// ---- N3, N4, N13: el CSS nuevo ----
const bloques = css.split('/* s_vuelta7a');
ok('N3/N4/N13 el CSS de esta vuelta existe', bloques.length > 1);
const nuevo = bloques.slice(1).map(b => '/* s_vuelta7a' + b).join('');
const sinMedia = nuevo.replace(/@media\s*\(max-width:\s*(?:260|340)px\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
const reglasFuera = [...sinMedia.matchAll(/([^{}]+)\{[^}]*\}/g)].map(m => m[1].trim()).filter(s => s && !s.startsWith('/*'));
ok('N4/N13 todo lo nuevo que mueve el diseño vive dentro de @media (max-width:260px); fuera solo el color del aviso (N3, N12b)', reglasFuera.every(s => /r9-carga|r9-reintentar|mapa-parcial/.test(s)), reglasFuera);

console.log(mal ? `\nFALLAN ${mal} de ${n}` : `\nok ${n}`);
process.exit(mal ? 1 : 0);
