// Recomendaciones «Para ti»: lugares curados con foto libre (Wikimedia Commons) y una línea escrita para quien mira.
// La foto lleva un tratamiento artístico distinto según quien la ve (CSS, funciona sin señal y con cualquier foto nueva).
import { tr, IDIOMA, cierraDia, nombre } from './reglas.js';

// Las recomendaciones tienen gustos de cada quien: viven detrás del login (Supabase) y nunca en el paquete público.
// app.js las pasa ya leídas (o la muestra ficticia de la demo); aquí no se pide nada a la carpeta de datos.
let RECOS = null;
export async function cargarRecos(fuente = null) {
  if (Array.isArray(fuente)) { RECOS = fuente; return RECOS; }
  if (typeof fuente === 'function') { try { const x = await fuente(); RECOS = Array.isArray(x) ? x : []; } catch { RECOS = RECOS || []; } return RECOS; }
  return RECOS || [];
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ir = (la, lo) => `https://www.google.com/maps/dir/?api=1&destination=${la},${lo}&travelmode=walking`;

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
// Texto que puede venir como string viejo (un solo idioma, se muestra tal cual) o como {en, es}: se lee el del idioma de la vista.
export const bi = (v, idioma = IDIOMA) => (v && typeof v === 'object') ? (v[idioma] || '') : (v || '');
const urlSegura = u => (typeof u === 'string' && /^https:\/\//i.test(u.trim())) ? u.trim() : '';
export const AVISO_COMPRA = { en: 'Buy only here: resellers charge more and the ticket may be fake.', es: 'Compra solo aquí: los revendedores cobran de más y el boleto puede ser falso.' };
// compra_oficial puede ser una URL suelta o {url, como, aviso}; devuelve {url, como, aviso} o null si no hay enlace válido.
export function compraOficial(r, idioma = IDIOMA) {
  const c = r?.compra_oficial; if (!c) return null;
  const o = typeof c === 'string' ? { url: c } : c, url = urlSegura(o.url); if (!url) return null;
  return { url, como: bi(o.como, idioma) || bi(r.compra_nota, idioma), aviso: bi(o.aviso, idioma) || AVISO_COMPRA[idioma] || AVISO_COMPRA.en };
}
// «2026-12-09» -> «Dec 9, 2026» / «9 dic 2026» (sin zona horaria: se lee tal cual)
export function fechaCorta(f, idioma = IDIOMA) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ''); if (!m) return '';
  const en = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], es = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const mes = +m[2] - 1, dia = +m[3]; if (mes < 0 || mes > 11) return '';
  return idioma === 'es' ? `${dia} ${es[mes]} ${m[1]}` : `${en[mes]} ${dia}, ${m[1]}`;
}
// Cerrado ese día: por el campo cierra o por dias_cerrado (nombres de día en inglés o español).
export function cerradoEseDia(r, d) {
  if (d == null) return false;
  const dc = Array.isArray(r.dias_cerrado) ? r.dias_cerrado.join(' ') : '';
  return cierraDia(r.cierra, d) || (!!dc && cierraDia(dc, d));
}
export function puntajes(r) {
  const c = r.criterios; if (!c || typeof c !== 'object') return [];
  return CRITERIOS.filter(([k]) => Number.isFinite(c[k])).map(([k, en, es]) => ({ k, etiqueta: typeof en === 'function' ? en() : tr(en, es), valor: c[k], pct: Math.round(Math.max(0, Math.min(3, c[k])) / 3 * 100) }));
}
// Primera línea del por qué (hasta el primer punto) y el resto; el resto va dentro del plegable.
const partePor = por => { const m = /^(.+?[.!?])(\s+.+)?$/s.exec(por.trim()); return m ? [m[1], (m[2] || '').trim()] : [por.trim(), '']; };
const CHEVRON = '<svg class="ficha-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
// Siempre devuelve la cabecera visible (chip de verificación + primera línea del por qué); el plegable solo si hay detalle.
export function fichaHTML(r, d = null, idioma = IDIOMA) {
  const por = bi(r.por_que, idioma), barras = puntajes(r), compra = compraOficial(r, idioma);
  const v = r.verificado && urlSegura(r.verificado.fuente) && fechaCorta(r.verificado.fecha, idioma) ? r.verificado : null;
  const [primera, resto] = partePor(por);
  const chip = v ? `<span class="chip ok">${tr('Verified on', 'Verificado el')} ${esc(fechaCorta(v.fecha, idioma))}</span>` : `<span class="chip">${tr('Not confirmed', 'Sin confirmar')}</span>`;
  const cab = `<div class="ficha-cab">${chip}${primera ? `<p class="ficha-uno">${esc(primera)}</p>` : ''}</div>`;
  if (!resto && !barras.length && !compra && !v && !cerradoEseDia(r, d)) return cab;
  const total = Number.isFinite(r.criterios?.total) ? `<span class="ficha-total">${r.criterios.total.toFixed(1)}/3</span>` : '<span class="ficha-total"></span>';
  return `${cab}<details class="ficha"><summary><span>${tr('Why we recommend it', 'Por qué te lo recomendamos')}</span>${total}${CHEVRON}</summary>
    ${resto ? `<p class="ficha-por">${esc(resto)}</p>` : ''}
    ${barras.length ? `<ul class="ficha-barras">${barras.map(b => `<li><span>${esc(b.etiqueta)}</span><span class="barra" role="img" aria-label="${esc(b.etiqueta)}: ${b.valor} / 3"><i style="width:${b.pct}%"></i></span><b>${b.valor}</b></li>`).join('')}</ul>` : ''}
    ${cerradoEseDia(r, d) ? `<p class="ficha-cerrado">${tr('Closed that day', 'Cerrado ese día')}</p>` : ''}
    ${compra ? `<p class="ficha-compra"><a class="boton" href="${esc(compra.url)}" target="_blank" rel="noopener noreferrer">${tr('Official tickets', 'Compra oficial')}</a>${compra.como ? ` <span>${esc(compra.como)}</span>` : ''}<small class="ficha-aviso">${esc(compra.aviso)}</small></p>` : ''}
    ${v ? `<p class="ficha-ver">${tr('Source', 'Fuente')}: <a href="${esc(urlSegura(v.fuente))}" target="_blank" rel="noopener noreferrer">${esc(new URL(v.fuente).hostname)}</a></p>` : ''}</details>`;
}

// ciudad: nombre interno (Roma, Nápoles…); yo: 'osv' | 'lau'; nombreOtro: para «Para X»
export function recosHTML(ciudad, yo, nombreOtro, enPlan = [], nombres = {}, d = null, lista = RECOS) {
  if (!lista?.length) return '';
  const aqui = lista.filter(r => ciudad && (r.ciudad === ciudad || (ciudad === 'Nápoles' && r.ciudad === 'Pompeya') || (ciudad === 'Florencia' && ['Siena', 'San Gimignano'].includes(r.ciudad))));
  if (!aqui.length) return '';
  const orden = r => r.para === yo ? 0 : r.para === 'ambos' ? 1 : 2;
  const tarjetas = aqui.sort((a, b) => orden(a) - orden(b)).map(r => {
    const linea = lineaPara(r, yo, IDIOMA, nombres), cerrado = cerradoEseDia(r, d);
    const para = r.para === yo ? tr('For you', 'Para ti') : r.para === 'ambos' ? tr('For both of you', 'Para los dos') : tr(`For ${nombreOtro}`, `Para ${nombreOtro}`);
    const meta = [r.dur_min ? (r.dur_min >= 60 ? `${Math.round(r.dur_min / 60 * 10) / 10} h` : `${r.dur_min} min`) : '', r.reserva ? tr('book ahead', 'hay que reservar') : '', r.cierra ? tr(`closed ${bi(r.cierra_txt) || r.cierra}`, `cierra: ${bi(r.cierra_txt) || r.cierra}`) : '', r.abierto_mayo_2027 === 'unknown' ? tr('not sure it\'s open in May 2027', 'no sabemos si abre en mayo 2027') : ''].filter(Boolean).join(' · ');
    const ya = enPlan.some(t => t && t.toLowerCase().includes(r.nombre.toLowerCase().slice(0, 10)));
    return `<article class="reco ${r.para === yo ? 'mia' : ''}">
      <figure class="reco-foto ${yo}"><img src="fotos/${esc(r.id)}.jpg" onerror="this.onerror=null;this.src='${esc(r.foto)}'" alt="${esc(r.nombre)}" loading="lazy" referrerpolicy="no-referrer"><i aria-hidden="true"></i>
        <figcaption>${tr('Photo', 'Foto')}: <a href="${esc(r.foto_pagina)}" target="_blank" rel="noopener">${esc(r.foto_autor)}</a>, ${esc(r.foto_licencia)}</figcaption></figure>
      <div class="reco-txt"><span class="reco-para">${para}</span><h3>${esc(r.nombre)}</h3>${linea ? `<p>${esc(linea)}</p>` : ''}${meta ? `<small>${esc(meta)}</small>` : ''}${bi(r.nota) ? `<small class="reco-nota">${esc(bi(r.nota))}</small>` : ''}${fichaHTML(r, d)}
        <div class="reco-acc">${ya ? `<span class="chip ok">${tr('In the plan', 'Ya en el plan')}</span>` : cerrado ? `<span class="chip mal">${tr('Closed that day', 'Cerrado ese día')}</span>` : `<button class="prim" data-reco="${esc(r.id)}">${tr('Add to the day', 'Agregar al día')}</button>`}<a class="boton" href="${ir(r.lat, r.lng)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a></div></div></article>`;
  }).join('');
  return `<section class="recos"><h2>${tr('Picked for you two', 'Elegidos para ustedes')}</h2><div class="recos-tira">${tarjetas}</div></section>`;
}
export const reco = id => RECOS?.find(r => r.id === id);
// Recomendación con ese nombre (sin tildes ni signos): de ahí sale una duración real para un plan que no la trae.
const nn = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const recoPorNombre = n => { const k = nn(n); return k ? RECOS?.find(r => nn(r.nombre) === k) : undefined; };
/** Lista cargada (para «Benvenuti» y el orden por cercanía). */
export const todasRecos = () => RECOS || [];
