// Recomendaciones «Para ti»: lugares curados con foto libre (Wikimedia Commons) y una línea escrita para quien mira.
// La foto lleva un tratamiento artístico distinto según quien la ve (CSS, funciona sin señal y con cualquier foto nueva).
import { tr, IDIOMA, cierraDia, nombre, ciu, durHM, dow, franjasDe } from './reglas.js';
import { EXCURSIONES } from './paquete.js';

// Las recomendaciones tienen gustos de cada quien: viven detrás del login (Supabase) y nunca en el paquete público.
// app.js las pasa ya leídas (o la muestra ficticia de la demo); aquí no se pide nada a la carpeta de datos.
let RECOS = null;
// v53 (SEG-03): con la CSP aplicada no corre un onerror escrito en la plantilla. Si la foto local falta, este oyente pone la de respaldo (una vez).
if (typeof document !== 'undefined') document.addEventListener('error', e => { const i = e.target; if (i?.tagName === 'IMG' && i.dataset?.respaldo) { const u = i.dataset.respaldo; delete i.dataset.respaldo; i.src = u; } }, true);
export async function cargarRecos(fuente = null) {
  if (Array.isArray(fuente)) { RECOS = fuente; return RECOS; }
  if (typeof fuente === 'function') { try { const x = await fuente(); RECOS = Array.isArray(x) ? x : []; } catch { RECOS = RECOS || []; } return RECOS; }
  return RECOS || [];
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// v51 (N3): lejos en línea recta (más de 3 km, u otra ciudad) no se ofrece la ruta a pie: indicaciones en transporte público.
export const LEJOS_A_PIE_M = 3000;
const ir = (la, lo, lejos = false) => `https://www.google.com/maps/dir/?api=1&destination=${la},${lo}&travelmode=${lejos ? 'transit' : 'walking'}`;

// La línea escrita para quien mira (para_osv para él, para_lau para ella), sin hablar de quien la lee en tercera persona:
// se quita la frase (separada por «;») que lo nombra por su nombre o su forma corta (las 3 primeras letras).
// Los nombres llegan en `nombres` (de la tabla miembros): el código no trae ninguno.
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const formas = n => { const t = String(n || '').trim(); return t.length >= 3 ? [...new Set([t, t.slice(0, 3)])] : []; };
const reNombre = (n, g = '') => { const f = formas(n); return f.length ? new RegExp(`\\b(?:${f.map(reEsc).join('|')})\\b`, g) : null; };
export function lineaPara(r, yo, idioma = IDIOMA, nombres = {}) {
  const t = (yo === 'lau' ? r.para_lau : r.para_osv)?.[idioma] || '';
  const propio = reNombre(nombres[yo]);
  const frases = t.split(';').map(x => x.trim()).filter(Boolean).filter(x => !propio?.test(x));
  let linea = frases.join('; ');
  if (linea && !/[.!?]$/.test(linea)) linea += '.';
  const otro = yo === 'lau' ? 'osv' : 'lau', corto = formas(nombres[otro])[1];
  return corto ? linea.replace(new RegExp(`\\b${reEsc(corto)}\\b`, 'g'), nombres[otro]) : linea;
}

// Ficha técnica plegable («Por qué te lo recomendamos»): puntajes, por qué, compra oficial, verificación.
const CRITERIOS = [['fit_lau', () => tr('Fit for ', 'Para ') + nombre('lau')], ['fit_osv', () => tr('Fit for ', 'Para ') + nombre('osv')], ['singularidad', 'Uniqueness', 'Singularidad'], ['esfuerzo', 'Ease', 'Facilidad'], ['foto', 'Photo', 'Foto'], ['mayo_2027', 'May 2027', 'Mayo 2027']];
// Criterios internos (de curaduría): se guardan, pero no salen al frente como barras.
const INTERNOS = new Set(['foto', 'mayo_2027']);
// La nota total NO es el promedio simple: lo que le queda bien a cada quien pesa más (en puntos de 100). Suma 100.
export const PESOS = { fit_lau: 25, fit_osv: 25, singularidad: 20, esfuerzo: 10, foto: 10, mayo_2027: 10 };
// Nota sobre 3, a un decimal (la mitad sube). Con los seis criterios la calcula con PESOS (así dos lugares con los mismos
// criterios siempre dan la misma nota); si falta alguno, usa el total guardado.
export function notaTotal(c) {
  if (!c || typeof c !== 'object') return null;
  if (Object.keys(PESOS).every(k => Number.isFinite(c[k]))) return Math.round(Object.entries(PESOS).reduce((a, [k, w]) => a + w * Math.max(0, Math.min(3, c[k])), 0) / 10 + 1e-9) / 10; // v53 (COMER-12): cada criterio se acota a 0-3
  return Number.isFinite(c.total) ? Math.round(c.total * 10 + 1e-9) / 10 : null;
}
// v53 (COMER-03): el mismo puntaje en dos partes con los mismos pesos: gusto (qué tanto le queda a cada quien y su singularidad) y logística
// (facilidad, disponibilidad en mayo y foto, que no son gusto personal). Solo con los seis criterios; si falta alguno, null.
export const GRUPO_GUSTO = ['fit_lau', 'fit_osv', 'singularidad'], GRUPO_LOGISTICA = ['esfuerzo', 'mayo_2027', 'foto'];
export function desglosePuntaje(c) {
  if (!c || typeof c !== 'object' || !Object.keys(PESOS).every(k => Number.isFinite(c[k]))) return null;
  const g = ks => { const peso = ks.reduce((a, k) => a + PESOS[k], 0); return { peso, nota: Math.round(ks.reduce((a, k) => a + PESOS[k] * Math.max(0, Math.min(3, c[k])), 0) / peso * 10 + 1e-9) / 10 }; };
  return { gusto: g(GRUPO_GUSTO), logistica: g(GRUPO_LOGISTICA) };
}
// Texto que puede venir como string viejo (un solo idioma, se muestra tal cual) o como {en, es}: se lee el del idioma de la vista.
export const bi = (v, idioma = IDIOMA) => (v && typeof v === 'object') ? (v[idioma] || '') : (v || '');
const urlSegura = u => (typeof u === 'string' && /^https:\/\//i.test(u.trim())) ? u.trim() : '';
// compra_oficial puede ser una URL suelta o {url, como, aviso, tipo}; devuelve {url, como, aviso, tipo} o null si no hay enlace válido.
// El aviso solo sale si la ficha trae el suyo (un dato de ese lugar): ya no hay un aviso de fraude general para todas.
// tipo 'membresia' = inscripción a un círculo (tessera ARCI), no un boleto de entrada.
export function compraOficial(r, idioma = IDIOMA) {
  const c = r?.compra_oficial; if (!c) return null;
  const o = typeof c === 'string' ? { url: c } : c, url = urlSegura(o.url); if (!url) return null;
  return { url, como: bi(o.como, idioma) || bi(r.compra_nota, idioma), aviso: bi(o.aviso, idioma), tipo: o.tipo === 'membresia' ? 'membresia' : 'boleto' };
}
// «2026-12-09» -> «Dec 9, 2026» / «9 dic 2026» (sin zona horaria: se lee tal cual)
export function fechaCorta(f, idioma = IDIOMA) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ''); if (!m) return '';
  const en = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], es = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const mes = +m[2] - 1, dia = +m[3]; if (mes < 0 || mes > 11) return '';
  return idioma === 'es' ? `${dia} ${es[mes]} ${m[1]}` : `${en[mes]} ${dia}, ${m[1]}`;
}
// Texto de cierre en el idioma pedido: el de cierra_txt si viene; si no, y solo cuando `cierra` es una lista simple de días de la semana
// («Lunes», «Mondays and Wednesdays»), se escribe con los nombres de día del idioma; cualquier otra frase se muestra tal cual vino.
const DIAS_CIERRE = { en: { lun: 'Mondays', mar: 'Tuesdays', mie: 'Wednesdays', jue: 'Thursdays', vie: 'Fridays', sab: 'Saturdays', dom: 'Sundays', y: 'and' }, es: { lun: 'lunes', mar: 'martes', mie: 'miércoles', jue: 'jueves', vie: 'viernes', sab: 'sábados', dom: 'domingos', y: 'y' } };
const CLAVE_DIA = { monday: 'lun', mondays: 'lun', lunes: 'lun', tuesday: 'mar', tuesdays: 'mar', martes: 'mar', wednesday: 'mie', wednesdays: 'mie', miercoles: 'mie', thursday: 'jue', thursdays: 'jue', jueves: 'jue', friday: 'vie', fridays: 'vie', viernes: 'vie', saturday: 'sab', saturdays: 'sab', sabado: 'sab', sabados: 'sab', sunday: 'dom', sundays: 'dom', domingo: 'dom', domingos: 'dom' };
export function cierraTexto(r, idioma = IDIOMA) {
  const propio = bi(r?.cierra_txt, idioma); if (propio) return propio;
  const crudo = String(r?.cierra ?? '').trim();
  const partes = crudo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s*(?:,|\band\b|\by\b)\s*/).filter(Boolean);
  const claves = partes.map(x => CLAVE_DIA[x]);
  if (!partes.length || claves.some(k => !k)) return crudo;
  const T = DIAS_CIERRE[idioma] || DIAS_CIERRE.en, nombres = claves.map(k => T[k]);
  return nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} ${T.y} ${nombres[nombres.length - 1]}` : nombres[0];
}
// Cerrado ese día: por el campo cierra o por dias_cerrado (nombres de día en inglés o español).
export function cerradoEseDia(r, d) {
  if (d == null) return false;
  const dc = Array.isArray(r.dias_cerrado) ? r.dias_cerrado.join(' ') : '';
  return cierraDia(r.cierra, d) || (!!dc && cierraDia(dc, d));
}
export function puntajes(r) {
  const c = r.criterios; if (!c || typeof c !== 'object') return [];
  return CRITERIOS.filter(([k]) => Number.isFinite(c[k])).map(([k, en, es]) => ({ k, etiqueta: typeof en === 'function' ? en() : tr(en, es), valor: c[k], peso: PESOS[k] || 0, interno: INTERNOS.has(k), pct: Math.round(Math.max(0, Math.min(3, c[k])) / 3 * 100) }));
}
// Estado de los datos de una ficha, sin maquillar: 'sin_fecha' (horarios o precios de temporada que no se pueden saber todavía
// para las fechas del viaje: abierto_mayo_2027 === 'unknown'), 'por_confirmar' (dice qué dato), 'verificado' o 'sin_verificar'.
// Qué dato falta sale de r.por_confirmar (lista: 'horario', 'precio', ...) o, si no viene, de las frases de la nota que dicen
// «confirma», «en conflicto», «varía»... y de qué hablan. Si los datos no dicen más, queda «sin_verificar».
const CUE = /confirm|conflict|sources vary|price sources|unclear|varies|vary\b|se contradice|contradic|no son claros|var[ií]a/i;
const TEMA_HORA = /hour|horari|clos|cierr|\bopen|\babre/i, TEMA_PRECIO = /price|prices|precio|EUR|\bpase\b|\bpass\b/i;
export function porConfirmar(r, idioma = IDIOMA) {
  const l = Array.isArray(r?.por_confirmar) ? r.por_confirmar.map(String) : [];
  const h = horarioInfo(r, idioma); if (h && !h.firme) l.push('horario');
  if (!l.length) for (const f of bi(r?.nota, idioma).split(/(?<=[.;])\s+/)) {
    if (!CUE.test(f)) continue;
    if (TEMA_HORA.test(f)) l.push('horario'); if (TEMA_PRECIO.test(f)) l.push('precio');
  }
  return [...new Set(l)];
}
const ETQ_DATO = { horario: ['hours', 'horario'], precio: ['price', 'precio'] };
export function estadoDatos(r, idioma = IDIOMA) {
  const v = r?.verificado && urlSegura(r.verificado.fuente) && fechaCorta(r.verificado.fecha, idioma) ? r.verificado : null;
  if (r?.abierto_mayo_2027 === 'unknown') return { tipo: 'sin_fecha', verificado: v };
  const datos = porConfirmar(r, idioma); if (datos.length) return { tipo: 'por_confirmar', datos, verificado: v };
  return v ? { tipo: 'verificado', verificado: v } : { tipo: 'sin_verificar', verificado: null };
}
// Horario de una recomendación (r.horario, texto o {en, es}) con su estado: firme solo si está confirmado
// (r.horario_estado 'confirmado'; sin estado, solo si la ficha trae verificación con fuente). Si no, va «según X, por confirmar».
export function horarioInfo(r, idioma = IDIOMA) {
  const texto = bi(r?.horario, idioma); if (!texto) return null;
  const est = String(r.horario_estado || '').toLowerCase();
  const verif = !!(r.verificado && urlSegura(r.verificado.fuente) && fechaCorta(r.verificado.fecha, idioma));
  const firme = est ? ['confirmado', 'confirmed'].includes(est) : verif;
  const f = urlSegura(r.horario_fuente) || (verif ? r.verificado.fuente : '');
  let fuente = ''; try { fuente = f ? new URL(f).hostname.replace(/^www\./, '') : ''; } catch { fuente = ''; }
  const fecha = fechaCorta(r.horario_fecha, idioma);
  return { texto, firme, conflicto: ['conflicto', 'conflicting'].includes(est), fuente, fecha };
}
function horarioHTML(r, idioma) {
  const h = horarioInfo(r, idioma); if (!h) return '';
  // v53 (COMER-01): con fuente y fecha de consulta dice «según X, consultado el …»: lo que el dato sostiene y desde cuándo.
  const cuando = h.fecha ? tr(`checked ${h.fecha}`, `consultado el ${h.fecha}`) : '';
  if (h.firme) return `<p class="ficha-horario">${tr('Hours', 'Horario')}: ${esc(h.texto)}${h.fuente || cuando ? ` <small>(${esc([h.fuente ? tr(`according to ${h.fuente}`, `según ${h.fuente}`) : '', cuando].filter(Boolean).join(', '))})</small>` : ''}</p>`;
  const quien = h.fuente ? tr(`according to ${h.fuente}`, `según ${h.fuente}`) : tr('unconfirmed', 'sin confirmar');
  return `<p class="ficha-horario por-confirmar"><b>${h.conflicto ? tr('Sources disagree on the hours', 'Las fuentes no coinciden en el horario') : tr('Hours to confirm', 'Horario por confirmar')}</b>: ${esc(quien)}${cuando ? `, ${esc(cuando)}` : ''}, ${esc(h.texto)}</p>`;
}
// v51 (N6): si la ficha dice en su texto que se reabrió o se verificó (p. ej. «Reopened and verified») pero la app no tiene una verificación con fuente,
// el chip no se contradice: dice qué afirma el texto (la reapertura, con su fecha si la trae) y qué no está verificado (horario de mayo y traslado).
const REAB = /\b(reopened|re-opened|reabiert[oa]|reabri[óo]|reapertura)\b(?:\s*(?:in|en|el)?\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|ene|abr|ago|dic)[a-z]*\.?\s*\d{4}))?/i;
export function reaperturaDe(r, idioma = IDIOMA) {
  const t = [bi(r?.nota, idioma), bi(r?.por_que, idioma), bi(r?.nota, idioma === 'en' ? 'es' : 'en'), bi(r?.por_que, idioma === 'en' ? 'es' : 'en')].join(' '), m = REAB.exec(t);
  return m ? { fecha: m[2] || null } : null;
}
function chipDatos(e, idioma, r = null) {
  const re = e.tipo === 'sin_verificar' && r ? reaperturaDe(r, idioma) : null;
  if (re) return `<span class="chip">${tr(`Reopening: per the card's note${re.fecha ? ` (${esc(re.fecha)})` : ''}, not checked by the app · Not verified: May hours and the transfer`, `Reapertura: según la nota de la ficha${re.fecha ? ` (${esc(re.fecha)})` : ''}, la app no la comprobó · Sin verificar: horario de mayo y traslado`)}</span>`;
  if (e.tipo === 'verificado') return `<span class="chip ok">${tr('Verified on', 'Verificado el')} ${esc(fechaCorta(e.verificado.fecha, idioma))}</span>`;
  if (e.tipo === 'sin_fecha') return `<span class="chip">${tr("Can't be known yet for your trip dates", 'Aún no se puede saber para las fechas del viaje')}</span>`;
  if (e.tipo === 'por_confirmar') return `<span class="chip">${tr('To confirm', 'Por confirmar')}: ${esc(e.datos.map(d => tr(...(ETQ_DATO[d] || [d, d]))).join(', '))}</span>`;
  return `<span class="chip">${tr('Details unverified', 'Datos sin verificar')}</span>`;
}
// Crédito de la foto de una recomendación. Nunca emite enlace vacío ni comas sueltas: «Autor, Licencia» con enlace a la página si hay;
// solo la parte que exista; nada si no hay nada. La foto se pinta solo si hay URL https y su crédito alcanza: con autor o licencia, o
// sin atribución obligatoria (dominio público / CC0). Sin URL, o con licencia que exige atribución y sin autor, no se pinta la foto.
const SIN_ATRIBUCION = /^(public domain|dominio p[uú]blico|cc0\b|pd\b)/i;
const limpio = v => typeof v === 'string' ? v.trim() : '';
export function creditoFoto(r) {
  const url = urlSegura(r?.foto), autor = limpio(r?.foto_autor), licencia = limpio(r?.foto_licencia), pagina = urlSegura(r?.foto_pagina);
  const sinAtribucion = !!licencia && SIN_ATRIBUCION.test(licencia);
  const mostrar = !!url && (!!autor || sinAtribucion);
  return { mostrar, autor, licencia, pagina, hayCredito: !!(autor || licencia) };
}
export function creditoHTML(c) {
  if (!c || !c.hayCredito) return '';
  const quien = c.autor ? (c.pagina ? `<a href="${esc(c.pagina)}" target="_blank" rel="noopener">${esc(c.autor)}</a>` : esc(c.autor)) : '';
  const lic = c.licencia ? (c.autor || !c.pagina ? esc(c.licencia) : `<a href="${esc(c.pagina)}" target="_blank" rel="noopener">${esc(c.licencia)}</a>`) : '';
  return `<figcaption>${tr('Photo', 'Foto')}: ${[quien, lic].filter(Boolean).join(', ')}</figcaption>`;
}
// Ola 5: si la foto no es del lugar mismo (su calle, su plaza o el edificio que lo contiene), la recomendación trae foto_nota {en, es} y la tarjeta lo dice.
// Sin foto_nota, o sin foto que se pinte, no sale nada.
export const notaFotoHTML = (r, idioma = IDIOMA) => { const t = limpio(bi(r?.foto_nota, idioma)); return t ? `<span class="reco-foto-nota">${esc(t)}</span>` : ''; };
// Primera línea del por qué (hasta el primer punto) y el resto; el resto va dentro del plegable.
const partePor = por => { const m = /^(.+?[.!?])(\s+.+)?$/s.exec(por.trim()); return m ? [m[1], (m[2] || '').trim()] : [por.trim(), '']; };
const CHEVRON = '<svg class="ficha-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
// Siempre devuelve la cabecera visible (chip de verificación + primera línea del por qué); el plegable solo si hay detalle.
export function fichaHTML(r, d = null, idioma = IDIOMA, compacta = false) { // compacta: la tarjeta ya trae su línea; la justificación va entera al plegable
  const por = bi(r.por_que, idioma), barras = puntajes(r), compra = compraOficial(r, idioma);
  const v = r.verificado && urlSegura(r.verificado.fuente) && fechaCorta(r.verificado.fecha, idioma) ? r.verificado : null;
  const [primera, resto] = partePor(por);
  const est = estadoDatos(r, idioma), chip = chipDatos(est, idioma, r);
  const cab = `<div class="ficha-cab">${chip}${horarioHTML(r, idioma)}${primera && !compacta ? `<p class="ficha-uno">${esc(primera)}</p>` : ''}</div>`;
  if (!(compacta && primera) && !resto && !barras.length && !compra && !v && !cerradoEseDia(r, d)) return cab;
  const nota = notaTotal(r.criterios), grp = desglosePuntaje(r.criterios);
  // v53 (COMER-03): el número se llama lo que es, un puntaje de la ficha, y dice cuánto es gusto de cada quien y cuánto logística.
  const total = nota != null ? `<span class="ficha-total">${tr('Card score', 'Puntaje de la ficha')} ${nota.toFixed(1)}/3${grp ? ` <small class="ficha-grupos">${tr('Taste', 'Gusto')} ${grp.gusto.nota.toFixed(1)}/3 (${grp.gusto.peso} %) · ${tr('Logistics', 'Logística')} ${grp.logistica.nota.toFixed(1)}/3 (${grp.logistica.peso} %)</small>` : ''} <small>${tr('Weighted average of the scores below (percent weight in brackets). Taste is how well it fits each of you and how unique it is; logistics is how easy it is, whether it is open in May 2027 and how good the photo is, which are not personal taste. Rounded to one decimal; a half rounds up. It does not change with the day: how it fits the day is shown apart.', 'Promedio ponderado de los puntajes de abajo (entre paréntesis, su peso en %). Gusto es qué tanto le queda a cada quien y qué tan única es; logística es qué tan fácil es, si abre en mayo de 2027 y qué tan buena es la foto, que no son gusto personal. Se redondea a un decimal; la mitad sube. No cambia con el día: el encaje con el día va aparte.')}</small></span>` : '<span class="ficha-total"></span>';
  return `${cab}<details class="ficha"><summary><span>${tr('Why we recommend it', 'Por qué te lo recomendamos')}</span>${CHEVRON}</summary>
    ${compacta && primera ? `<p class="ficha-por">${esc(primera)}</p>` : ''}${resto ? `<p class="ficha-por">${esc(resto)}</p>` : ''}${total}
    ${barras.length ? `<ul class="ficha-barras">${barras.map(b => `<li><span>${esc(b.etiqueta)}${b.peso ? ` <small class="ficha-peso">(${b.peso} %)</small>` : ''}</span><span class="barra" role="img" aria-label="${esc(b.etiqueta)}: ${b.valor} / 3"><i style="width:${b.pct}%"></i></span><b>${b.valor}</b></li>`).join('')}</ul>` : ''}
    ${cerradoEseDia(r, d) ? `<p class="ficha-cerrado">${tr('Closed that day', 'Cerrado ese día')}</p>` : ''}
    ${compra ? `<p class="ficha-compra"><a class="boton" href="${esc(compra.url)}" target="_blank" rel="noopener noreferrer">${compra.tipo === 'membresia' ? tr('ARCI membership (not a ticket)', 'Inscripción ARCI (no es boleto)') : tr('Official tickets', 'Compra oficial')}</a>${compra.como ? ` <span>${esc(compra.como)}</span>` : ''}${compra.aviso ? `<small class="ficha-aviso">${esc(compra.aviso)}</small>` : ''}</p>` : ''}
    ${v ? `<p class="ficha-ver">${tr('Source', 'Fuente')}: <a href="${esc(urlSegura(v.fuente))}" target="_blank" rel="noopener noreferrer">${esc(new URL(v.fuente).hostname)}</a></p>` : ''}</details>`;
}

// ---- Ola 1 · paquete 2 ----
// Horas en minutos: «HH:MM» <-> número.
const aMin = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; };
export const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Horario de una recomendación como una sola franja «9-18», «10:00-18:00» o «9 a 18»; cualquier otra forma (varias franjas, texto libre) no se interpreta.
export function rangoHorario(r, idioma = IDIOMA) {
  const t = bi(r?.horario, idioma).trim(); if (!t) return null;
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(?:-|–|—|a|to)\s*(\d{1,2})(?::(\d{2}))?$/i.exec(t); if (!m) return null;
  const a = +m[1] * 60 + +(m[2] || 0), b = +m[3] * 60 + +(m[4] || 0);
  return a < b && b <= 1440 && +m[1] < 24 ? [a, b] : null;
}
// v53 (COMER-01): franjas abiertas ([[ini, fin]] en minutos) de una recomendación el día `d` según su campo `horario` (texto {en, es}).
// El texto puede traer un horario único («14:00-19:00», «Diario 9:00-13:30»), varias franjas («10-13 y 14-18») o tramos por día separados con «;»
// («Lun, mié-dom 9:30-18:00; mar 9:30-13:00»). Un tramo sin días vale para todos; solo se leen horas, no frases como «cerrado».
// null si no hay horario, no trae horas legibles o ese día no aparece en el texto (no se sabe: un día que no se lista no es un día cerrado; los cierres van en `cierra`).
const DIAS_ORD = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
const DIA_RAIZ = { mon: 'lun', tue: 'mar', wed: 'mie', thu: 'jue', fri: 'vie', sat: 'sab', sun: 'dom', lun: 'lun', mar: 'mar', mie: 'mie', jue: 'jue', vie: 'vie', sab: 'sab', dom: 'dom' };
const plano = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function diasDelPrefijo(pref) {
  const t = plano(pref).replace(/[.:]/g, ' ').trim(); if (!t) return null;
  if (/^(?:diario|todos los dias|daily|every day)$/.test(t)) return new Set(DIAS_ORD);
  const out = new Set();
  for (const parte of t.split(/\s*,\s*|\s+y\s+|\s+and\s+/)) {
    const m = /^([a-z]{3})[a-z]*(?:\s*(?:-|a|to)\s*([a-z]{3})[a-z]*)?$/.exec(parte.trim()); if (!m || !DIA_RAIZ[m[1]] || (m[2] && !DIA_RAIZ[m[2]])) return null;
    const i = DIAS_ORD.indexOf(DIA_RAIZ[m[1]]), j = m[2] ? DIAS_ORD.indexOf(DIA_RAIZ[m[2]]) : i;
    for (let k = i; ; k = (k + 1) % 7) { out.add(DIAS_ORD[k]); if (k === j) break; }
  }
  return out.size ? out : null;
}
export function franjasHorarioReco(r, d, idioma = IDIOMA) {
  const texto = bi(r?.horario, idioma).trim(); if (!texto) return null;
  const tramos = texto.split(';').map(x => x.trim()).filter(Boolean).map(x => {
    const i = x.search(/\d/), dias = i > 0 ? diasDelPrefijo(x.slice(0, i)) : null;
    return { dias, fr: franjasDe({ texto: dias ? x.slice(i) : x }) };
  });
  if (!tramos.some(t => t.fr?.length)) return null;
  if (!tramos.some(t => t.dias)) return franjasDe({ texto });
  const hoy = dow(d), out = [];
  for (const t of tramos) if (t.fr?.length && (!t.dias || t.dias.has(hoy))) out.push(...t.fr);
  return out.length ? out : null;
}
// Primer hueco donde cabe `dur` minutos: empieza en `desde` o al terminar algo ocupado, dentro de la `ventana` del lugar si se conoce
// y antes de `hasta`. Si no cabe en ninguno, devuelve {cabe:false} con la hora más razonable (tras lo último del día) para decirlo.
export function primerHueco({ ocupados = [], dur = 60, ventana = null, desde = 600, hasta = 1320 } = {}) {
  const bus = ocupados.filter(o => Number.isFinite(o?.[0]) && Number.isFinite(o?.[1])).sort((a, b) => a[0] - b[0]);
  const pos = [desde, ...bus.map(o => o[1])].map(t => ventana ? Math.max(t, ventana[0]) : t);
  if (ventana) pos.push(ventana[0]);
  const tope = ventana ? Math.min(hasta, ventana[1]) : hasta;
  for (const t of [...new Set(pos)].sort((a, b) => a - b)) {
    if (t < desde && !(ventana && t >= ventana[0])) continue;
    if (t + dur <= tope && !bus.some(o => t < o[1] && t + dur > o[0])) return { ini: t, cabe: true };
  }
  const fin = bus.length ? Math.max(...bus.map(o => o[1])) : desde, ini = ventana ? Math.max(fin, ventana[0]) : fin;
  return { ini: Math.min(ini, 1439), cabe: false, motivo: ventana && !bus.length ? 'horario' : 'hueco' };
}
const distM = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742e3 * Math.asin(Math.sqrt(x)); };
/** La actividad del día con coordenadas más cercana a (lat, lng): {nombre, m} (metros en línea recta) o null. */
export function masCercana(lat, lng, puntos = []) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let mejor = null;
  for (const p of puntos) { if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) continue; const m = distM([lat, lng], [p.lat, p.lng]); if (!mejor || m < mejor.m) mejor = { nombre: p.nombre, m }; }
  return mejor;
}
const minHora = h => { const m = /^(\d{1,2}):(\d{2})/.exec(String(h || '')); return m ? +m[1] * 60 + +m[2] : Infinity; };
/** Ancla de la distancia de una recomendación en (lat, lng): la actividad del día con coordenadas más cercana (en empate, la más temprana);
 *  sin ninguna, el hospedaje con coordenadas; sin nada, null (no se pinta distancia). Pura: {nombre, m, h, tipo: 'actividad' | 'hospedaje'} o null. */
export function elegirAncla(lat, lng, puntos = [], hospedaje = null, ref = null) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // Momento relevante: con una hora de referencia (ahora, si es hoy), las actividades que ya pasaron o siguen son lo que cuenta y las de más tarde se descartan si hay anteriores.
  // Sin hora de referencia, lo de la noche (desde las 20:00) no es el ancla por omisión si hay algo de día. Con un solo punto, ese punto: nada se inventa.
  const conPunto = (puntos || []).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));
  const r = ref == null ? null : (typeof ref === 'number' ? ref : minHora(ref));
  let cand = conPunto;
  if (r !== null && Number.isFinite(r)) { const antes = conPunto.filter(p => minHora(p.h) <= r + 60); if (antes.length) cand = antes; else cand = conPunto.filter(p => minHora(p.h) === Math.min(...conPunto.map(q => minHora(q.h)))); }
  else {
    const dia = conPunto.filter(p => !(minHora(p.h) >= 20 * 60 && minHora(p.h) < Infinity));
    // C6: un bloque nocturno no ancla una recomendación de día; si solo hay bloques de noche y se conoce el hospedaje, ancla el hospedaje.
    if (dia.length) cand = dia; else if (hospedaje && Number.isFinite(+hospedaje.lat) && Number.isFinite(+hospedaje.lng) && hospedaje.lat != null && hospedaje.lng != null) cand = [];
  }
  let mejor = null;
  for (const p of cand) {
    const m = distM([lat, lng], [p.lat, p.lng]);
    if (!mejor || m < mejor.m - 1 || (Math.abs(m - mejor.m) <= 1 && minHora(p.h) < minHora(mejor.h))) mejor = { nombre: p.nombre, m, h: p.h || '', tipo: 'actividad' };
  }
  if (mejor) return mejor;
  if (hospedaje && hospedaje.lat != null && hospedaje.lng != null && Number.isFinite(+hospedaje.lat) && Number.isFinite(+hospedaje.lng)) return { nombre: hospedaje.nombre, m: distM([lat, lng], [+hospedaje.lat, +hospedaje.lng]), h: '', tipo: 'hospedaje' };
  return null;
}
export const distTxt = m => m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`;
/** Orden: nota global (la misma que se ve en la ficha), de mayor a menor; con la misma nota, lo pensado para quien mira, luego «los dos», luego el nombre. Sin nota, al final. */
export function ordenarRecos(lista, yo) {
  const pa = r => r.para === yo ? 0 : r.para === 'ambos' ? 1 : 2, nota = r => notaTotal(r.criterios);
  return [...lista].sort((a, b) => ((nota(b) ?? -1) - (nota(a) ?? -1)) || (pa(a) - pa(b)) || String(a.nombre).localeCompare(String(b.nombre)));
}

/** Recomendaciones que se ofrecen en un día de `ciudad` (Pompeya con Nápoles; Siena y San Gimignano con Florencia, como excursión). */
export const recosDeCiudad = (ciudad, lista = RECOS) => (lista || []).filter(r => ciudad && (r.ciudad === ciudad || !!EXCURSIONES[ciudad]?.includes(r.ciudad)));
// ciudad: nombre interno (Roma, Nápoles…); yo: 'osv' | 'lau'; nombreOtro: para «Para X»
// puntos: actividades del día con coordenadas [{nombre, lat, lng, h}]; hospedaje {nombre, lat, lng} o null (respaldo si no hay puntos), para decir a cuánto queda cada recomendación (en línea recta).
// v51 (N1): `encaje(r)` → [líneas de texto] del encaje con el día (horario habitual, hueco o posible choque de cada quien); el traslado se marca «sin verificar» si solo hay línea recta.
export function recosHTML(ciudad, yo, nombreOtro, enPlan = [], nombres = {}, d = null, lista = RECOS, puntos = [], hospedaje = null, ref = null, encaje = null) {
  if (!lista?.length) return '';
  let aqui = recosDeCiudad(ciudad, lista);
  // v53 (COMER-05): ya está en el plan de ESTE día si el plan lo trae por su id o por su nombre en cualquiera de los dos idiomas (app.js pasa ambos textos), así el resultado no depende del idioma.
  const yaEsta = r => enPlan.some(t => typeof t === 'string' && (t === 'id:' + r.id || [r.nombre, r.nombre_en].some(n => n && t.toLowerCase().includes(String(n).toLowerCase().slice(0, 10)))));
  aqui = aqui.filter(r => !yaEsta(r)); // lo que ya está en el plan se ve en el plan: aquí sería un duplicado
  if (!aqui.length) return '';
  const tarjetas = ordenarRecos(aqui, yo).map(r => {
    const linea = lineaPara(r, yo, IDIOMA, nombres), cerrado = cerradoEseDia(r, d);
    const para = r.para === yo ? tr('For you', 'Para ti') : r.para === 'ambos' ? tr('For both of you', 'Para los dos') : tr(`For ${nombreOtro}`, `Para ${nombreOtro}`);
    const meta = [r.dur_min ? '~' + durHM(+r.dur_min) : '' /* v51 (N4): «~1 h 20 min», nunca «1.3 h» */, r.reserva ? tr('book ahead', 'hay que reservar') : '', r.cierra ? tr(`closed ${cierraTexto(r, 'en')}`, `cierra: ${cierraTexto(r, 'es')}`) : bi(r.cierra_txt) ? bi(r.cierra_txt) : ''].filter(Boolean).join(' · ');
    const ya = yaEsta(r);
    // Otra ciudad (Siena para un día de Florencia): se dice sin inventar un tiempo de traslado. Misma ciudad: la actividad más cercana, en línea recta.
    const otra = r.ciudad && r.ciudad !== ciudad, cerca = otra ? null : elegirAncla(+r.lat, +r.lng, puntos, hospedaje, ref), nota = notaTotal(r.criterios);
    const lugarTxt = otra ? `<small class="reco-donde otra-ciudad" role="note"><b>${tr(`In ${ciu(r.ciudad)}, another city`, `En ${ciu(r.ciudad)}, otra ciudad`)}</b>: ${tr('getting there is a trip of its own; check the transfer before adding it.', 'ir es un viaje aparte; revisa el traslado antes de agregarlo.')}</small>`
      : cerca ? `<small class="reco-donde">${cerca.tipo === 'hospedaje' ? tr(`About ${distTxt(cerca.m)} in a straight line from your stay, ${esc(corta(cerca.nombre))}`, `A unos ${distTxt(cerca.m)} en línea recta de tu hospedaje, ${esc(corta(cerca.nombre))}`) : tr(`About ${distTxt(cerca.m)} in a straight line from ${esc(corta(cerca.nombre))}${cerca.h ? ', ' + esc(cerca.h) : ''}`, `A unos ${distTxt(cerca.m)} en línea recta de ${esc(corta(cerca.nombre))}${cerca.h ? ', ' + esc(cerca.h) : ''}`)}</small>` : '';
    const enc = typeof encaje === 'function' ? encaje(r) || [] : [], estado = Array.isArray(enc) ? null : enc.estado; // v54: 'cabe' | 'podria' | 'no'
    const lineasEncaje = [...(Array.isArray(enc) ? enc : enc.lineas || []), ...(otra ? [tr('Transfer: not verified (another city)', 'Traslado: sin verificar (otra ciudad)')] : cerca ? [tr('Transfer: not verified (straight-line distance only, not a route)', 'Traslado: sin verificar (solo distancia en línea recta, no es una ruta)')] : [])];
    const encajeH = lineasEncaje.length ? `<div class="reco-encaje" role="group" aria-label="${esc(tr('How it fits this day', 'Encaje con este día'))}"><b>${tr('How it fits this day', 'Encaje con este día')}</b><ul>${lineasEncaje.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
    const cr = creditoFoto(r);
    return `<article class="reco ${r.para === yo ? 'mia' : ''}" aria-label="${esc(nombreReco(r))}" data-nota="${nota != null ? nota.toFixed(1) : ''}">
      ${cr.mostrar ? `<figure class="reco-foto ${yo}"><img src="fotos/${esc(r.id)}.jpg" data-respaldo="${esc(r.foto)}" alt="${esc(nombreReco(r))}" loading="lazy" referrerpolicy="no-referrer"><i aria-hidden="true"></i>
        ${notaFotoHTML(r)}${creditoHTML(cr)}</figure>` : ''}
      <div class="reco-txt"><span class="reco-para">${para}</span><h3>${esc(nombreReco(r))}</h3>${linea ? `<p>${esc(linea)}</p>` : ''}${meta ? `<small>${esc(meta)}</small>` : ''}${lugarTxt}${encajeH}${bi(r.nota) ? `<small class="reco-nota">${esc(bi(r.nota))}</small>` : ''}${fichaHTML(r, d, IDIOMA, !!linea)}
        <div class="reco-acc">${ya ? `<span class="chip ok">${tr('In the plan', 'Ya en el plan')}</span>` : cerrado ? `<span class="chip mal">${tr('Closed that day', 'Cerrado ese día')}</span>` : botonReco(r, estado)}<a class="boton" href="${ir(r.lat, r.lng, otra || (cerca && cerca.m > LEJOS_A_PIE_M))}" target="_blank" rel="noopener" aria-label="${tr('Directions', 'Cómo llegar')}: ${esc(nombreReco(r))}">${tr('Directions', 'Cómo llegar')}</a></div></div></article>`;
  }).join('');
  return `<section class="recos"><h2>${tr('Picked for you two', 'Elegidos para ustedes')}</h2><p class="recos-orden tenue">${tr('Sorted by card score, highest first. With the same score, what was picked for you comes first.', 'Ordenados por el puntaje de la ficha, de mayor a menor. Con la misma nota, primero lo pensado para ti.')}</p><div class="recos-tira">${tarjetas}</div></section>`;
}
// v54: el botón no promete lo que la app no va a hacer. Si no cabe, busca otro día (al tocarlo no se guarda nada); si falta comprobar, lo dice.
function botonReco(r, estado) {
  const t = estado === 'no' ? tr('See which day it fits', 'Ver qué día cabe') : tr('Add to the day', 'Agregar al día');
  return `<button ${estado === 'no' ? '' : 'class="prim" '}data-reco="${esc(r.id)}" data-encaje="${estado || ''}" aria-label="${t}: ${esc(nombreReco(r))}">${t}</button>`;
}
const corta = t => { t = String(t || '').trim(); return t.length > 40 ? t.slice(0, 39).trimEnd() + '…' : t; };
// v50: nombre que se muestra. `nombre` (español, es la clave con la que el plan encuentra la recomendación) manda siempre; `nombre_en`, si existe, solo se ve en inglés.
export const nombreReco = r => (tr(r?.nombre_en, r?.nombre)) || r?.nombre;
export const reco = id => RECOS?.find(r => r.id === id);
// Recomendación con ese nombre (sin tildes ni signos): de ahí sale una duración real para un plan que no la trae.
const nn = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const recoPorNombre = n => { const k = nn(n); return k ? RECOS?.find(r => nn(r.nombre) === k || (r.nombre_en && nn(r.nombre_en) === k)) : undefined; };
/** Lista cargada (para «Benvenuti» y el orden por cercanía). */
export const todasRecos = () => RECOS || [];
