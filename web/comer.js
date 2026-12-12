// Comer con evidencia (R2 de docs/ACEPTACION_100.md). Lógica pura + HTML, sin red: app.js le pasa `lugares` y `evidencias`
// leídos de Supabase tras el login (en ?demo, la muestra ficticia de muestra.js). Forma: la de la migración del portal
// (scripts/migrar_portal.mjs): evidencias por lugar con campo plato_lau, plato_osv, alerta:pecera, horario, aval,
// reserva_ventana y confianza (comidas, dias_abierto_viaje, verificar_antes).
// Orden estable y explicable (nunca se baraja): 1) cumple a los dos, 2) abierto ese día, 3) más cerca (si hay posición),
// 4) confianza, 5) verificado antes que sin verificar, 6) nombre. Lo que cierra ese día no sale.
// Ola 4: el cierre se evalúa por fecha + servicio (almuerzo/cena) ANTES de ordenar: un cierre de día completo (dias_cerrado) o parcial
// (cierres_servicio: [{dia 0=domingo…6, servicio}]) saca al lugar de ese servicio y lo conserva en el otro. Entre los que sirven a los dos,
// primero los de pecera confirmada con evidencia del local; la carta sola no confirma una característica física del local.
import { tr, IDIOMA, fecha, MESES_EN, MESES_ES, VIAJE, nombre } from './reglas.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = u => (typeof u === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(u.trim())) ? u.trim() : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const dia10 = ts => (typeof ts === 'string' && /^\d{4}-\d{2}-\d{2}/.test(ts)) ? ts.slice(0, 10) : null;
const coordOk = l => Number.isFinite(l?.lat) && Number.isFinite(l?.lng);
const distM = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742e3 * Math.asin(Math.sqrt(x)); };
const CONF = { alta: 0, media: 1, baja: 2 };
// Ingredientes que no son vegetarianos aunque el plato lo parezca: se muestran tal cual dice la fuente.
const ING = /(anchoa|acciug|guanciale|lardo|allardiat|jam[oó]n|prosciutto|manteca|strutto|pancetta|ragù|brodo di carne)/i;
// Solo se come en lugares de comida. Sin tipo, se acepta salvo que el nombre sea de alojamiento (hotel, albergo, hostal...).
const ALOJA = /\b(hotel|albergo|hostel|hostal|b&b|bed and breakfast|resort|apart|residence|pensione)\b/i;
export const esLugarDeComer = l => !!l && (l.tipo === 'comida' || (l.tipo == null && !ALOJA.test(String(l.nombre || ''))));
const mismaCiudad = (a, b) => !!a && !!b && String(a).slice(0, 4).toLowerCase() === String(b).slice(0, 4).toLowerCase();

/** Frases de un texto que avisan de un ingrediente («evitar …: lleva anchoas», «OJO: …guanciale»), tal cual. */
export function avisosDe(texto) {
  return String(texto || '').split(/(?<=[.;])\s+|\s*\(|\)\s*/).map(x => x.replace(/[;)]+$/, '').trim()).filter(x => x && ING.test(x));
}

// Ola 4 · C4: el aval que ve la persona no lleva notas del proceso de verificación («no se pudo releer: 403», «no es guía de la lista pedida»,
// «consultada el…»). Función pura: separa lo visible de la nota interna; lo que no se pudo releer se dice con la etiqueta «sin verificar».
const PROCESO = /(no se pudo|releer|consultad[ao]|no es gu[ií]a|lista pedida|seg[uú]n (el )?buscador|\b40[0-9]\b|error de certificado)/i;
const NO_LEIDO = /(no se pudo|\b40[0-9]\b|error de certificado)/i;
export function limpiaAval(a = {}) {
  const orig = String(a.distincion ?? '').trim(), notas = [];
  const sinParen = orig.replace(/\(([^()]*)\)/g, (_, dentro) => {
    const partes = dentro.split(/\s*[,;]\s*/).filter(Boolean), buenas = partes.filter(x => !PROCESO.test(x));
    partes.filter(x => PROCESO.test(x)).forEach(x => notas.push(x));
    return buenas.length ? `(${buenas.join(', ')})` : '';
  });
  const clausulas = sinParen.split(/,\s+(?![^()]*\))/).map(x => x.trim()).filter(Boolean);
  const visibles = clausulas.filter(x => { if (/no es gu[ií]a|lista pedida/i.test(x)) { notas.push(x); return false; } return true; });
  const distincion = visibles.join(', ').replace(/\s+/g, ' ').replace(/\s+([,;.])/g, '$1').trim();
  return { guia: a.guia, anio: a.anio, url: a.url || '', distincion, sinVerificar: notas.some(n => NO_LEIDO.test(n)), notaInterna: notas.length ? notas.join('; ') : null, original: orig };
}
/** Fecha de revisión («abril 2027») que dice la confianza de un lugar: {mes: 0..11, anio} o null si no trae una. */
export function revisionDe(txt) {
  const m = /^\s*([a-záéíóú]+)\s+(?:de\s+)?(\d{4})\b/i.exec(String(txt || '')); if (!m) return null;
  const i = MESES_ES.indexOf(m[1].toLowerCase()); return i < 0 ? null : { mes: i, anio: +m[2] };
}
const revTxt = r => r ? tr(`${MESES_EN[r.mes]} ${r.anio}`, `${MESES_ES[r.mes]} de ${r.anio}`) : '';
const revClave = r => r ? `${r.anio}-${r.mes}` : '';

// Ola 4 · C7: tipo de local como dato (evidencia `tipo_local`, de OpenStreetMap, o lugares.tipo): bar, pub y café no son opción de almuerzo ni de cena.
const PARA_TOMAR = new Set(['bar', 'pub', 'cafe']);
/** Franjas abiertas {dia_de_semana 0=domingo..6: [[ini,fin] en minutos]} (estructuradas); abierto a esa hora: true/false, o null si no hay franjas. */
export function abiertoA(f, d, minuto) {
  if (!f?.franjas || typeof f.franjas !== 'object') return null;
  const xs = f.franjas[fecha(d).getUTCDay()];
  return Array.isArray(xs) && xs.some(x => minuto >= x[0] && minuto < x[1]);
}
const aHora = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** Ola 4 · C3: hora a sugerir para una comida que choca con el plan. Solo vale una hora libre (sin choque con `ocupados`, dentro de `ventana`)
 *  en la que abre al menos una de las `opciones` mostradas según su horario ESTRUCTURADO (`franjas`). Nunca se interpreta el texto libre.
 *  → { tipo: 'hora', ini } | { tipo: 'ninguna' } (hay horarios y ninguno cae en un hueco libre) | { tipo: 'sin_datos' } (ninguna opción trae horario estructurado). */
export function sugerirHoraComida({ opciones = [], d, ocupados = [], dur = 90, ventana = [660, 1380], paso = 15 } = {}) {
  const conDatos = opciones.filter(f => f?.franjas && typeof f.franjas === 'object');
  if (!conDatos.length) return { tipo: 'sin_datos' };
  for (let t = ventana[0]; t + dur <= ventana[1]; t += paso) {
    if (ocupados.some(o => t < o[1] && t + dur > o[0])) continue;
    if (conDatos.some(f => abiertoA(f, d, t) === true && abiertoA(f, d, t + 30) === true)) return { tipo: 'hora', ini: t, hora: aHora(t) };
  }
  return { tipo: 'ninguna' };
}

/** Una ficha por lugar con lo que dice su evidencia. */
// Citas (valor.tipo='cita', del Concierge): se muestran aparte como «cita, no verificado», nunca como dato.
// Solo valor.tipo='dato_proveedor' (o sin tipo: evidencia verificada de la migración) se presenta como afirmación.
const esCita = e => e?.valor?.tipo === 'cita';
// R9 (S01.4): estado de la evidencia de cada campo, con las mismas cinco palabras en todas las pantallas:
// verificado (con fuente y fecha), parcial (hay dato pero con menos prueba de la que el campo pide), contradictorio (las fuentes no coinciden),
// caducado (verificado, pero su fecha de revisión ya pasó) y desconocido (sin dato, o texto sin fuente).
const caducada = (rev, hoy) => !!rev && (hoy.getUTCFullYear() * 12 + hoy.getUTCMonth()) > (rev.anio * 12 + rev.mes);
const estadoPlato = p => !p ? 'desconocido' : p.fuente && p.fecha ? 'verificado' : p.fuente ? 'parcial' : 'desconocido';
export function fichaComida(l, evsTodas = [], hoy = new Date()) {
  const propias = evsTodas.filter(e => e.lugar_id === l.id), evs = propias.filter(e => !esCita(e));
  const de = c => evs.filter(e => e.campo === c);
  const uno = c => de(c)[0] || null;
  const plato = (c, respaldo) => { const e = uno(c), t = e?.valor?.nombre || e?.fragmento || respaldo; return t ? { texto: String(t), fuente: url(e?.fuente_url), fecha: dia10(e?.verificado) } : null; };
  const pe = uno('alerta:pecera')?.valor;
  // base de la pecera: foto | resena | llamada = evidencia del local ('local'); tipo_local = clasificación de OpenStreetMap (cocina vegetariana; NO prueba, 'clasificacion'); formato = local de paso/mostrador/tienda (improbable, sin confirmar); carta (o el antiguo 'evidencia', que solo era carta) = 'carta': los platos
  // se confirman, la pecera no; inferido = 'inferido'. Sin clasificar no se afirma nada del local.
  // R9 (Q04): `tipo_local` es una CLASIFICACIÓN de OpenStreetMap (cocina vegetariana), no una prueba de que el local no tenga pecera: es 'clasificacion', no 'local'.
  const base = pe?.base, pecera = pe?.valor === 'si' || l.tanque === true ? 'hay' : pe?.valor !== 'no' ? 'desconocido' : ['foto', 'resena', 'llamada'].includes(base) ? 'local' : base === 'tipo_local' ? 'clasificacion' : base === 'formato' ? 'formato' : base === 'carta' || base === 'evidencia' ? 'carta' : base === 'inferido' ? 'inferido' : 'desconocido';
  const ho = uno('horario'), co = uno('confianza')?.valor || {};
  // Horario con fuentes en conflicto o sin día de cierre verificado: no es un hecho (ni «abre» ni «cierra» se afirman).
  const txtHo = String(ho?.valor?.texto || ho?.fragmento || ''), conflicto = ho?.valor?.estado === 'conflicto' || /conflict/i.test(txtHo);
  const horarioEstado = !ho ? 'sin_confirmar' : conflicto ? 'conflicto' : (url(ho.fuente_url) && dia10(ho.verificado)) ? 'confirmado' : 'sin_confirmar';
  const diasAbiertos = Array.isArray(co.dias_abierto_viaje) ? co.dias_abierto_viaje : Array.isArray(ho?.valor?.dias_abierto_viaje) ? ho.valor.dias_abierto_viaje : null;
  const ella = plato('plato_lau', l.ella), el = plato('plato_osv', l.el);
  const tl = uno('tipo_local')?.valor || null, tipoLocal = PARA_TOMAR.has(tl?.amenity) ? tl.amenity : PARA_TOMAR.has(l.tipo) ? l.tipo : null;
  const avisos = [...new Set([...avisosDe(ella?.texto), ...avisosDe(l.nota)])];
  const revision = revisionDe(co.verificar_antes);
  const estados = {
    ella: estadoPlato(ella), el: estadoPlato(el),
    pecera: pecera === 'local' ? 'verificado' : pecera === 'hay' ? 'verificado' : ['carta', 'formato', 'clasificacion', 'inferido'].includes(pecera) ? 'parcial' : 'desconocido',
    horario: !ho ? 'desconocido' : conflicto ? 'contradictorio' : horarioEstado === 'confirmado' ? (caducada(revision, hoy) ? 'caducado' : 'verificado') : 'parcial',
  };
  return {
    id: l.id, nombre: l.nombre, ciudad: l.ciudad, lat: l.lat, lng: l.lng, para: l.para || null,
    ella, el, pecera, peceraBase: base || null, peceraTexto: uno('alerta:pecera')?.fragmento || null, peceraFuente: url(uno('alerta:pecera')?.fuente_url),
    horario: ho ? { texto: ho.valor?.texto || ho.fragmento, fuente: url(ho.fuente_url), fecha: dia10(ho.verificado) } : null,
    horarioEstado, tipo: l.tipo || null, veredicto: l.veredicto || null, fuente: l.fuente || null, verificado: l.verificado || null,
    cierresServicio: conflicto ? null : (Array.isArray(ho?.valor?.cierres_servicio) ? ho.valor.cierres_servicio.filter(c => Number.isInteger(c?.dia) && (c.servicio === 'almuerzo' || c.servicio === 'cena')) : null),
    diasAbiertos: conflicto ? null : diasAbiertos, diasCerrado: !conflicto && Array.isArray(ho?.valor?.dias_cerrado) ? ho.valor.dias_cerrado : null,
    franjas: !conflicto && ho?.valor?.franjas && typeof ho.valor.franjas === 'object' ? ho.valor.franjas : null,
    tipoLocal, amenity: tl?.amenity || null, revision, estados,
    comidas: Array.isArray(co.comidas) ? co.comidas : null, confianza: co.confianza || null, verificarAntes: co.verificar_antes || null,
    aval: de('aval').map(e => limpiaAval({ guia: e.valor?.guia, distincion: e.valor?.distincion, anio: e.valor?.anio, url: url(e.fuente_url) })).filter(a => a.guia),
    reserva: uno('reserva_ventana')?.valor?.texto || null, avisos,
    sinVerificar: !evs.length || l.fuente === 'portal:sin_verificar',
    citas: Object.entries(propias.filter(esCita).reduce((g, e) => ((g[e.campo] ||= []).push({ texto: e.fragmento || e.valor?.texto || '', url: url(e.fuente_url), fecha: dia10(e.verificado) }), g), {})),
  };
}

/** ¿Abre el día d? true / false / null (no se sabe). */
export function abreEseDia(f, d) {
  if (f.diasAbiertos) return f.diasAbiertos.includes(d);
  if (f.diasCerrado?.length) return !f.diasCerrado.includes(fecha(d).getUTCDay());
  return null;
}
/** ¿Abre el día d para ese servicio ('almuerzo' | 'cena')? false si cierra todo el día o solo ese servicio ese día de la semana;
 *  true si abre; null si no se sabe (sin datos de horario: entra, marcado «horario sin confirmar»). */
export function abreEseServicio(f, d, servicio) {
  const dia = abreEseDia(f, d);
  if (dia === false) return false;
  if (f.cierresServicio?.some(c => c.dia === fecha(d).getUTCDay() && c.servicio === servicio)) return false;
  return dia;
}
// Cerrado en todos los servicios que ofrece (los de `comidas`, o los dos si no dice).
const cerradoTodoElDia = (f, d) => { const s = (f.comidas || []).filter(x => x === 'almuerzo' || x === 'cena'); return (s.length ? s : ['almuerzo', 'cena']).every(x => abreEseServicio(f, d, x) === false); };
/** Sirve a los dos: un plato para cada quien y pecera sin hacer (carta o evidencia del local). Con solo carta es «con matiz». */
/** Bar, pub o café por su tipo de local (dato), salvo que el propio registro diga que sirve almuerzo o cena. O `comidas` sin almuerzo ni cena. */
export const paraTomar = f => !!f && (((f.comidas && (f.comidas.includes('almuerzo') || f.comidas.includes('cena'))) ? false : !!f.tipoLocal) || (!!f.comidas && f.comidas.length > 0 && !f.comidas.includes('almuerzo') && !f.comidas.includes('cena') && !f.comidas.includes('ahora')));
// R9 (Q04): un plato para cada quien CON fuente (el texto del portal sin fuente no es un plato verificado) y, de la pecera, al menos la carta.
// Una clasificación de OpenStreetMap («cocina vegetariana») no prueba la pecera ni el plato de quien come carne.
export const platosConFuente = f => !!(f.ella?.fuente && f.el?.fuente);
export const cumpleDos = f => platosConFuente(f) && (f.pecera === 'local' || f.pecera === 'carta' || f.pecera === 'formato');
// «Sirve para los dos» sin matiz: lo anterior Y pecera comprobada en el local (foto, reseña o llamada).
export const sirveParaLosDos = f => platosConFuente(f) && f.pecera === 'local';

/** Opciones del día d en la ciudad: { almuerzo, cena, ahora, todos, origen }. `pos` {lat,lng} solo para ordenar por cercanía;
 *  `origen` es el texto de dónde se mide la caminata (por defecto «tu posición» si hay pos). `n` = cuántas se ven por comida.
 *  Un lugar no encabeza las dos listas salvo que sirva las dos (comidas lo dice con las dos): si no, baja al final de la cena y,
 *  si aun así queda a la vista en las dos, su copia lleva `tambien` para que se note. */
export function opcionesComida({ lugares = [], evidencias = [], d, ciudad, pos = null, origen = null, n = 3, slots = [], candidatas = [], sinEvidencias = false } = {}) {
  // s_vuelta7a (N1): si la tabla de evidencias no se pudo leer, nada de lo que sale de ella se afirma (menú, platos, pecera, horario, orden por verificación):
  // los lugares salen sin esos datos y todos con el mismo peso en esos criterios, así que ninguno queda castigado por una evidencia que no se leyó.
  if (sinEvidencias) evidencias = [];
  // R9 (Q05): la franja de una comida la dice el plan (el slot explícito: momento comida o cena del día d), no el nombre del local ni los
  // servicios que ofrece. Un lugar elegido o candidato de la cena de ese día sale solo en la cena; en el almuerzo, solo si también lo es del almuerzo.
  const FRANJA = { comida: 'almuerzo', cena: 'cena' }, ligadas = { almuerzo: new Map(), cena: new Map() };
  for (const sl of slots || []) {
    const m = FRANJA[sl.momento]; if (!m || (sl.d != null && sl.d !== d)) continue;
    if (sl.elegido) ligadas[m].set(sl.elegido, 'plan');
    for (const c of candidatas || []) if (c.slot_id === sl.id && !ligadas[m].has(c.lugar_id)) ligadas[m].set(c.lugar_id, 'candidata');
  }
  const ligadaA = (f, m) => ligadas[m].get(f.id) || null, ligadaOtra = (f, m) => !ligadaA(f, m) && !!ligadas[m === 'cena' ? 'almuerzo' : 'cena'].get(f.id);
  const fichas = lugares.filter(l => l && !l.borrado && esLugarDeComer(l) && l.veredicto !== 'TRAMPA' && mismaCiudad(l.ciudad, ciudad))
    .map(l => fichaComida(l, evidencias))
    .map(f => sinEvidencias ? { ...f, evNC: true } : f)
    .map(f => ({ ...f, cumple: cumpleDos(f), abierto: abreEseDia(f, d), m: pos && coordOk(pos) && coordOk(f) ? Math.round(distM(pos, f)) : null }))
    .filter(f => f.abierto !== false && f.pecera !== 'hay' && !cerradoTodoElDia(f, d));
  // confirmada (local) < solo carta < improbable por formato < el resto
  const RANGO_PECERA = f => ({ local: 0, carta: 1, formato: 2, clasificacion: 2 })[f.pecera] ?? 3;
  const PESO = x => x.delPlan === 'plan' ? 0 : x.delPlan === 'candidata' ? 1 : 2;
  const orden = (a, b) => (PESO(a) - PESO(b)) || (b.cumple - a.cumple) || ((a.abierto === true ? 0 : 1) - (b.abierto === true ? 0 : 1)) || (RANGO_PECERA(a) - RANGO_PECERA(b)) || ((a.m ?? Infinity) - (b.m ?? Infinity))
    || ((CONF[a.confianza] ?? 3) - (CONF[b.confianza] ?? 3)) || (a.sinVerificar - b.sinVerificar) || String(a.nombre).localeCompare(String(b.nombre)) || String(a.id).localeCompare(String(b.id));
  const para = m => fichas.filter(f => !paraTomar(f) && (ligadaA(f, m) || (!ligadaOtra(f, m) && (!f.comidas || f.comidas.includes(m)))) && abreEseServicio(f, d, m) !== false).map(f => ({ ...f, abierto: abreEseServicio(f, d, m), delPlan: ligadaA(f, m) })).sort(orden);
  const almuerzo = para('almuerzo'), enA = new Set(almuerzo.slice(0, n).map(f => f.id));
  const ambas = f => !!f.comidas && f.comidas.includes('almuerzo') && f.comidas.includes('cena');
  const cena0 = para('cena'), repetidos = cena0.filter(f => enA.has(f.id) && !ambas(f));
  const cena = [...cena0.filter(f => !repetidos.includes(f)), ...repetidos]
    .map((f, i) => i < n && enA.has(f.id) ? { ...f, tambien: ambas(f) ? 'ambas' : 'almuerzo' } : f);
  const ori = origen || (pos && coordOk(pos) ? tr('your location', 'tu posición') : null);
  const tomar = fichas.filter(paraTomar).sort(orden);
  return { almuerzo, cena, tomar, ahora: pos ? fichas.filter(f => !paraTomar(f)).sort(orden) : [], todos: [...fichas].sort(orden), origen: ori, sinEvidencias };
}

/** Respuesta de «¿Dónde comemos ahorita?»: solo lugares de comer, más cerca primero, cada uno con su tipo, el origen de la caminata
 *  (`origen`: «tu posición», el hotel, el centro de la ciudad...) y el estado del horario. `centro` {lat,lng} es desde donde se mide. */
export function cercaDeComer({ lugares = [], evidencias = [], d, ciudad, centro, origen = null, max = 6 } = {}) {
  if (!coordOk(centro)) return [];
  return lugares.filter(l => l && !l.borrado && esLugarDeComer(l) && l.veredicto !== 'TRAMPA' && mismaCiudad(l.ciudad, ciudad) && coordOk(l))
    .map(l => { const f = fichaComida(l, evidencias); return { ...f, abierto: abreEseDia(f, d), m: Math.round(distM(centro, l)), origen: origen || tr('the city center', 'el centro de la ciudad') }; })
    .filter(f => f.abierto !== false && f.pecera !== 'hay' && !cerradoTodoElDia(f, d)).sort((a, b) => a.m - b.m || String(a.id).localeCompare(String(b.id))).slice(0, max);
}

const fechaLarga = f => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); if (!m) return ''; const i = +m[2] - 1; return tr(`${MESES_EN[i]} ${+m[3]}, ${m[1]}`, `${+m[3]} de ${MESES_ES[i]} de ${m[1]}`); };
// s_vuelta7a (N12a): cada enlace de fuente dice de qué es (plato, pecera, horario) y de qué lugar, para que no haya tres con el mismo nombre accesible.
const fuenteH = (u, f, tema = '', lugar = '') => u ? ` <a class="fuente" href="${esc(u)}"${tema ? ` aria-label="${esc(`${tr('Source', 'Fuente')}: ${host(u)}, ${tema}${lugar ? ' · ' + lugar : ''}`)}"` : ''} target="_blank" rel="noopener">${tr('Source', 'Fuente')}: ${esc(host(u))}</a>${f ? ` <small>${esc(fechaLarga(f))}</small>` : ''}` : f ? ` <small>${esc(fechaLarga(f))}</small>` : '';
const TEMA = () => ({ horario: tr('Hours', 'Horario'), plato_lau: tr('Vegetarian dish', 'Plato vegetariano'), plato_osv: tr('Meat or seafood dish', 'Plato de carne o mariscos'), 'alerta:pecera': tr('Seafood tank', 'Pecera'), reserva_ventana: tr('Booking', 'Reserva'), aval: tr('Vouched by', 'Aval') });
const ESTADO_HORARIO = () => ({ confirmado: tr('Hours confirmed', 'Horario confirmado'), conflicto: tr('Hours: sources disagree', 'Horario: fuentes en conflicto'), sin_confirmar: tr('Hours to confirm', 'Horario por confirmar') });
const BASE_LOCAL = () => ({ foto: tr('photo', 'foto'), resena: tr('review', 'reseña'), llamada: tr('phone call', 'llamada') });
const ESTADO_EV = () => ({ verificado: tr('verified', 'verificado'), parcial: tr('partial', 'parcial'), contradictorio: tr('sources disagree', 'fuentes en conflicto'), caducado: tr('expired', 'caducado'), desconocido: tr('not verified', 'sin verificar') });
const estadoEvHTML = e => e ? ` <small class="estado-ev estado-${e}">${esc(ESTADO_EV()[e] || e)}</small>` : '';
const PECERA = () => ({ clasificacion: tr('Seafood tank: not confirmed (OpenStreetMap classifies it as vegetarian, which does not prove it)', 'Pecera: sin confirmar (OpenStreetMap lo clasifica como vegetariano, lo que no lo prueba)'), local: tr('No seafood tank: with evidence of the venue', 'Sin pecera: con evidencia del local'), carta: tr('Seafood tank: not confirmed (the menu lists no live seafood)', 'Pecera: sin confirmar (la carta no lista mariscos vivos)'), formato: tr('Seafood tank: unlikely given the type of venue (not confirmed)', 'Pecera: improbable por tipo de local (sin confirmar)'), inferido: tr('No seafood tank: only inferred (nobody checked it in the menu or at the venue). Not counted as compatible.', 'Sin pecera: solo inferido (nadie lo comprobó en la carta ni en el local). No se cuenta como compatible.'), desconocido: tr('No data. Not counted as compatible.', 'Sin dato. No se cuenta como compatible.'), hay: tr('Has a seafood tank', 'Tiene pecera de mariscos') });

/** E01 (ola 1) + ola 4: qué se verificó de un lugar, dicho igual en las tres pantallas (recomendaciones de comida, candidatos de la votación y directorio).
 *  Cada etiqueta dice su objeto: el menú (platos con fuente), a quién le sirve (con la pecera aparte: la carta no prueba una característica del local),
 *  el horario con su fecha. El estado del lugar solo se dice cuando no es «verificado» (si lo es, el menú y el horario ya lo dicen). */
export function verificacionDe(f) {
  const v = f.veredicto === 'QUEDA' && f.fuente && f.verificado ? 'verificado' : f.veredicto === 'DUDOSO' ? 'dudoso' : f.veredicto === 'CERRADO' ? 'cerrado' : f.veredicto === 'TRAMPA' ? 'trampa' : 'sin_confirmar';
  const falta = [!f.ella && tr('a vegetarian dish', 'un plato vegetariano'), !f.el && tr('a meat or seafood dish', 'un plato de carne o mariscos'), f.pecera !== 'local' && f.pecera !== 'carta' && f.pecera !== 'formato' && tr('proof of no seafood tank', 'prueba de que no hay pecera')].filter(Boolean);
  const menu = !!(f.ella?.fuente && f.el?.fuente), fechas = [f.ella?.fecha, f.el?.fecha].filter(Boolean).sort();
  return { lugar: v, fecha: dia10(f.verificado), menu: menu ? 'verificado' : 'sin_verificar', menuFecha: menu ? fechas[fechas.length - 1] || null : null, platos: f.ella && f.el ? (platosConFuente(f) ? 'dos' : 'sin_fuente') : 'falta', faltaPlato: [!f.ella && 'lau', !f.el && 'osv'].filter(Boolean), compat: !cumpleDos(f) ? 'sin_evidencia' : f.pecera === 'local' ? 'dos' : 'dos_pecera_sin_confirmar', falta, horario: f.horarioEstado, horarioFecha: f.horario?.fecha || null };
}
export const verificacionLugarHTML = (l, evidencias = []) => verificacionHTML(fichaComida(l, evidencias));
// s_vuelta7a (N1): lo que se dice de un lugar cuando la tabla de evidencias no se pudo leer (en vez de «menú sin verificar», «falta el plato», «sin dato de la pecera»).
export const textoVerificacionNoCargo = () => tr('Place checks could not be loaded: what was verified about this place is not known yet.', 'No se pudo cargar la verificación de los lugares: todavía no se sabe qué se comprobó de este lugar.');
export const verificacionNoCargoHTML = () => `<ul class="verif" aria-label="${tr('What was checked', 'Qué se verificó')}"><li>${esc(textoVerificacionNoCargo())}</li></ul>`;
export function verificacionHTML(f, { sinHorario = false } = {}) {
  const e = verificacionDe(f);
  const L = e.lugar === 'verificado' ? '' : { dudoso: tr('Place doubtful', 'Lugar dudoso'), cerrado: tr('Place closed', 'Lugar cerrado'), trampa: tr('Tourist trap', 'Trampa turística'), sin_confirmar: tr('Place not checked', 'Lugar sin verificar') }[e.lugar];
  const M = e.menu === 'verificado' ? tr('Menu checked', 'Menú verificado') + (e.menuFecha ? ` (${fechaLarga(e.menuFecha)})` : '') : tr('Menu not checked', 'Menú sin verificar');
  const quien = e.faltaPlato.map(r => nombre(r));
  const P = e.platos === 'dos' ? tr('A dish for each of you: yes', 'Plato para cada uno: sí') : e.platos === 'sin_fuente' ? tr('A dish for each of you: listed, not verified', 'Plato para cada uno: anotado, sin verificar') : tr(`A dish for each of you: missing ${quien.map(x => x + "'s").join(' and ')}`, `Plato para cada uno: falta el de ${quien.join(' y el de ')}`);
  const NIVEL = { clasificacion: tr('Seafood tank: not confirmed (only an OpenStreetMap classification)', 'Pecera: sin confirmar (solo una clasificación de OpenStreetMap)'), local: tr('Seafood tank: none (venue evidence)', 'Pecera: no hay (prueba del local)'), carta: tr('Seafood tank: not confirmed (menu only)', 'Pecera: sin confirmar (solo la carta)'), formato: tr('Seafood tank: not confirmed (unlikely for this type of venue)', 'Pecera: sin confirmar (improbable por el tipo de local)'), inferido: tr('Seafood tank: not confirmed (only inferred)', 'Pecera: sin confirmar (solo inferida)'), desconocido: tr('No data on the seafood tank', 'Sin dato de la pecera'), hay: tr('Seafood tank: it has one', 'Pecera: tiene') };
  const C = [P, NIVEL[f.pecera] || NIVEL.desconocido];
  const H = e.horario === 'confirmado' ? tr('Hours checked', 'Horario verificado') + (e.horarioFecha ? ` (${fechaLarga(e.horarioFecha)})` : '') : ESTADO_HORARIO()[e.horario] || '';
  return `<ul class="verif" aria-label="${tr('What was checked', 'Qué se verificó')}">${[L, M, ...C, sinHorario ? '' : H].filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
}
/** Referencia corta a una tarjeta que ya está completa en otra comida (una comida, una tarjeta): nombre y a dónde mirar. */
export function opcionCortaHTML(f, donde = null) {
  const t = f.tambien === 'ambas' ? tr('Lunch and dinner: the full card is under Lunch.', 'Almuerzo y cena: la ficha completa está en Almuerzo.') : f.tambien ? tr('Also in lunch: the full card is under Lunch.', 'También en el almuerzo: la ficha completa está en Almuerzo.') : tr(`The full card is under ${(donde || { en: 'Lunch' }).en}.`, `La ficha completa está en ${(donde || { es: 'Almuerzo' }).es}.`);
  return `<article class="op-comida op-ref"><h4>${esc(f.nombre)}</h4><p class="tenue">${esc(t)}</p></article>`;
}
export function opcionHTML(f, { nombres = {}, origen = null, extra = null, revisionGeneral = '' } = {}) {
  const n = r => nombres[r] || nombre(r);
  const ir = coordOk(f) ? `https://www.google.com/maps/dir/?api=1&destination=${+f.lat},${+f.lng}&travelmode=walking` : '';
  const verificar = f.revision && revClave(f.revision) !== revisionGeneral ? tr(`Check again in ${revTxt(f.revision)}`, `Revisar de nuevo en ${revTxt(f.revision)}`) : '';
  // s_vuelta7a (N1): sin la tabla de evidencias la ficha solo dice lo que viene del propio lugar (plan, distancia) y que la verificación no cargó.
  if (f.evNC) return `<article class="op-comida"><h4>${esc(f.nombre)}</h4>
    <div class="op-chips">${f.delPlan ? `<span class="chip">${f.delPlan === 'plan' ? tr('In the plan', 'En el plan') : tr('Up for a vote', 'Candidata a voto')}</span>` : ''}${f.m != null && origen ? `<span class="chip">${f.m < 1500 ? tr(`~${Math.round(f.m / 80)} min on foot, estimated in a straight line`, `~${Math.round(f.m / 80)} min a pie, estimado en línea recta`) : tr(`~${(f.m / 1000).toFixed(1)} km, estimated in a straight line`, `~${(f.m / 1000).toFixed(1)} km, estimado en línea recta`)}${esc(tr(' from ', ' desde ') + origen)}</span>` : ''}</div>
    ${verificacionNoCargoHTML()}
    <p class="op-pie">${ir ? `<a class="boton" href="${esc(ir)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a>` : ''}</p></article>`;
  return `<article class="op-comida ${f.cumple ? 'cumple' : ''}"><h4>${esc(f.nombre)}</h4>
    <div class="op-chips">${f.delPlan ? `<span class="chip">${f.delPlan === 'plan' ? tr('In the plan', 'En el plan') : tr('Up for a vote', 'Candidata a voto')}</span>` : ''}${platosConFuente(f) ? `<span class="chip ok">${sirveParaLosDos(f) ? tr('Works for both of you', 'Sirve para los dos') : tr('A dish for each of you: yes · seafood tank not confirmed', 'Plato para cada uno: sí · pecera sin confirmar')}</span>` : ''}${f.tambien ? `<span class="chip">${f.tambien === 'ambas' ? tr('Lunch and dinner', 'Almuerzo y cena') : tr('Also in lunch', 'También en el almuerzo')}</span>` : f.tambienCena === 'ambas' ? `<span class="chip">${tr('Lunch and dinner', 'Almuerzo y cena')}</span>` : ''}${f.m != null && origen ? `<span class="chip">${f.m < 1500 ? tr(`~${Math.round(f.m / 80)} min on foot, estimated in a straight line`, `~${Math.round(f.m / 80)} min a pie, estimado en línea recta`) : tr(`~${(f.m / 1000).toFixed(1)} km, estimated in a straight line`, `~${(f.m / 1000).toFixed(1)} km, estimado en línea recta`)}${esc(tr(' from ', ' desde ') + origen)}</span>` : ''}</div>
    ${verificacionHTML(f, { sinHorario: true })}
    <dl>
      <dt>${tr('For ', 'Para ')}${esc(n('lau'))}</dt><dd>${f.ella ? esc(f.ella.texto) + fuenteH(f.ella.fuente, f.ella.fecha, tr('vegetarian dish', 'plato vegetariano'), f.nombre) + estadoEvHTML(f.estados?.ella) : `<span class="falta">${tr('No vegetarian dish listed yet: ask when you arrive', 'Aún sin plato vegetariano: pregunta al llegar')}</span>`}</dd>
      <dt>${tr('For ', 'Para ')}${esc(n('osv'))}</dt><dd>${f.el ? esc(f.el.texto) + fuenteH(f.el.fuente, f.el.fecha, tr('meat or seafood dish', 'plato de carne o mariscos'), f.nombre) + estadoEvHTML(f.estados?.el) : `<span class="falta">${tr('No meat or seafood dish listed yet: ask when you arrive', 'Aún sin plato de carne o mariscos: pregunta al llegar')}</span>`}</dd>
      <dt>${tr('Seafood tank', 'Pecera')}</dt><dd>${esc(PECERA()[f.pecera])}${f.pecera === 'local' && BASE_LOCAL()[f.peceraBase] ? esc(' (' + BASE_LOCAL()[f.peceraBase] + ')') : ''}${estadoEvHTML(f.estados?.pecera)}${f.pecera === 'carta' && f.peceraFuente ? ` <a class="fuente" href="${esc(f.peceraFuente)}" aria-label="${esc(`${tr('Menu', 'Carta')}: ${host(f.peceraFuente)}, ${tr('seafood tank', 'pecera')} · ${f.nombre}`)}" target="_blank" rel="noopener">${tr('Menu', 'Carta')}: ${esc(host(f.peceraFuente))}</a>` : fuenteH(f.peceraFuente, null, tr('seafood tank', 'pecera'), f.nombre)}</dd>
      <dt>${tr('Hours', 'Horario')}</dt><dd>${f.horario ? (f.horarioEstado === 'confirmado' ? esc(f.horario.texto) + fuenteH(f.horario.fuente, f.horario.fecha, tr('hours', 'horario'), f.nombre) : `<span class="falta">${f.horarioEstado === 'conflicto' ? tr('Sources disagree', 'Fuentes en conflicto') : tr('To confirm', 'Por confirmar')}</span> ${f.horario.fuente ? tr('according to ', 'según ') + esc(host(f.horario.fuente)) + ', ' : ''}${esc(f.horario.texto)}${f.horario.fuente ? '' : fuenteH('', f.horario.fecha)}`) : `<span class="falta">${tr('Hours not confirmed', 'Horario sin confirmar')}</span>`}</dd>
      ${f.aval.length ? `<dt>${tr('Vouched by', 'Aval')}</dt><dd>${f.aval.map(a => `${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.guia)}</a>` : esc(a.guia)}${a.anio ? ' ' + esc(a.anio) : ''}${a.distincion ? ': ' + esc(a.distincion) : ''}${a.sinVerificar ? ` <span class="chip">${tr('unverified', 'sin verificar')}</span>` : ''}`).join('<br>')}</dd>` : ''}
      ${f.reserva ? `<dt>${tr('Booking', 'Reserva')}</dt><dd>${esc(f.reserva)}</dd>` : ''}
    </dl>
    ${f.citas.length ? `<details class="op-citas"><summary>${tr('Quotes, not verified', 'Citas, no verificadas')} (${f.citas.reduce((n, [, xs]) => n + xs.length, 0)})</summary>${f.citas.map(([tema, xs]) => `<p><b>${esc(TEMA()[tema] || tema)}</b></p><ul>${xs.map(c => `<li><small>${tr('quote, not verified', 'cita, no verificado')}</small> «${esc(c.texto)}»${c.url ? ` <a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.url)}</a>` : ''}${c.fecha ? ` <small>${esc(fechaLarga(c.fecha))}</small>` : ''}</li>`).join('')}</ul>`).join('')}</details>` : ''}
    ${f.avisos.length ? `<ul class="op-avisos" aria-label="${tr('Menu warnings', 'Avisos de la carta')}">${f.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    ${extra ? extra(f) : ''}
    <p class="op-pie">${verificar ? `<small>${esc(verificar)}</small>` : ''}${ir ? ` <a class="boton" href="${esc(ir)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a>` : ''}</p></article>`;
}

/** HTML de la sección. `hoy`: si es el día de hoy (muestra «Ahora»). Muestra 3 por comida; el resto en un plegable.
 *  Ola 4: una ficha que ya salió completa en esta pantalla sale plegada (la misma referencia) cada vez que se repite; los bares y cafés van al
 *  final en «Para tomar algo» (plegado); el aviso de revisión sale una vez, arriba, y en la ficha solo si su fecha es otra. */
// v51 (B1): `fuera` = { almuerzo, cena }: texto si quien mira ya no alcanza esa comida ese día (su salida o su llegada); ese bloque no ofrece lugares.
export function comerHTML(r, { nombres = {}, hoy = false, n = 3, extra = null, sinUbicacion = false, fuera = {} } = {}) {
  const sinEv = !!r.sinEvidencias;
  const enCena = new Map(r.cena.slice(0, n).filter(f => f.tambien).map(f => [f.id, f.tambien]));
  const todas = [...(r.ahora || []), ...r.almuerzo, ...r.cena, ...(r.tomar || [])];
  const cuenta = new Map(); todas.forEach(f => f.revision && cuenta.set(revClave(f.revision), (cuenta.get(revClave(f.revision)) || 0) + 1));
  const general = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '', revG = todas.find(f => f.revision && revClave(f.revision) === general)?.revision || (VIAJE.anio ? { mes: 3, anio: VIAJE.anio } : null);
  const revisionGeneral = revClave(revG);
  const pintadas = new Map(); // id -> dónde salió completa
  const DONDE = { ahora: { en: 'Now, nearby', es: 'Ahora, cerca' }, almuerzo: { en: 'Lunch', es: 'Almuerzo' }, cena: { en: 'Dinner', es: 'Cena' } };
  const ficha = (f, id) => {
    if (pintadas.has(f.id)) return opcionCortaHTML(f, DONDE[pintadas.get(f.id)] || DONDE.almuerzo);
    pintadas.set(f.id, id);
    return opcionHTML(id === 'almuerzo' && enCena.has(f.id) ? { ...f, tambienCena: enCena.get(f.id) } : f, { nombres, origen: r.origen, extra, revisionGeneral });
  };
  const bloque = (titulo, xs, id) => `<section class="comer-bloque" aria-labelledby="cb-${id}"><h3 id="cb-${id}">${titulo}</h3>${fuera?.[id] ? `<p class="vacio comida-fuera" role="note">${esc(fuera[id])}</p>` : xs.length
    ? xs.slice(0, n).map(f => ficha(f, id)).join('') + (xs.length > n ? `<details class="mas-filas"><summary>${tr(`See ${xs.length - n} more`, `Ver ${xs.length - n} más`)}</summary>${xs.slice(n).map(f => ficha(f, id)).join('')}</details>` : '')
    : sinEv ? `<p class="vacio">${esc(textoVerificacionNoCargo())}</p>` : `<p class="vacio">${tr('Nothing verified is open for this meal. Pending: ask the assistant or add a place.', 'No hay nada verificado abierto para esta comida. Pendiente: pregúntale al asistente o agrega un lugar.')}</p>`}</section>`;
  const tomar = (r.tomar || []).length ? `<section class="comer-bloque para-tomar" aria-labelledby="cb-tomar"><h3 id="cb-tomar">${tr('Something to drink', 'Para tomar algo')}</h3><details class="mas-filas"><summary>${tr(`Bars and cafés (${r.tomar.length}): not options for lunch or dinner`, `Bares y cafés (${r.tomar.length}): no son opción de almuerzo ni de cena`)}</summary>${r.tomar.map(f => ficha(f, 'tomar')).join('')}</details></section>` : '';
  const aviso = revG && !sinEv ? `<p class="tenue aviso-revision">${esc(tr(`Check again in ${revTxt(revG)} (applies to every card unless it shows another date).`, `Revisar de nuevo en ${revTxt(revG)} (vale para todas las fichas, salvo la que indique otra fecha).`))}</p>` : '';
  const sinDist = sinUbicacion ? tr(' (distances are not shown: no hotel location, and your position could not be loaded)', ' (sin distancias: no hay ubicación de hotel y no se pudo cargar tu posición)') : tr(' (distances are not shown: no hotel location or position yet)', ' (sin distancias: aún no hay ubicación de hotel ni tu posición)');
  const orden = sinEv
    ? `<p class="tenue orden-comida r9-sin-carga" role="status">${tr('Place checks could not be loaded, so it is not known which places work for both of you, which are open or if they have a seafood tank. They are not ranked by that: first what is in the plan, then nearest', 'No se pudo cargar la verificación de los lugares, así que no se sabe cuáles sirven para los dos, cuáles están abiertos ni si tienen pecera. No se ordenan por eso: primero lo que está en el plan, luego lo más cercano')}${r.origen ? esc(tr(` to ${r.origen}`, ` a ${r.origen}`)) : sinDist}.</p>`
    : `<p class="tenue orden-comida">${tr('Order: first places that work for both of you (a dish for each and no seafood tank), then open for that meal, then seafood tank confirmed at the venue, then nearest', 'Orden: primero lo que sirve para los dos (un plato para cada quien y sin pecera), luego lo abierto en esa comida, luego pecera confirmada en el local, luego lo más cercano')}${r.origen ? esc(tr(` to ${r.origen}`, ` a ${r.origen}`)) : sinDist}${tr(', then the best vouched.', ', y luego lo mejor avalado.')}</p>`;
  return `<div class="comer-evidencia">${orden}
    <p class="tenue nota-preferencia">${esc(tr(`A dish for ${nombres.lau || nombre('lau')} and no seafood tank are restrictions. ${nombres.osv || nombre('osv')} eating meat or seafood about 2 of every 3 meals is only a preference: the app does not count it or require it.`, `Un plato para ${nombres.lau || nombre('lau')} y que no haya pecera son restricciones. Que ${nombres.osv || nombre('osv')} coma carne o mariscos unas 2 de cada 3 comidas es solo una preferencia: la app no la cuenta ni la exige.`))}</p>${aviso}
    ${hoy && r.ahora.length ? bloque(tr('Now, nearby', 'Ahora, cerca'), r.ahora, 'ahora') : ''}${bloque(tr('Lunch', 'Almuerzo'), r.almuerzo, 'almuerzo')}${bloque(tr('Dinner', 'Cena'), r.cena, 'cena')}${tomar}</div>`;
}
