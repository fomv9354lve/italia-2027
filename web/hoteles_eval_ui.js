// Vista «Elegir hotel»: tarjetas comparables por ciudad. Recibe datos y devuelve HTML (hotelesEvalHTML) o lo monta (montarHotelesEval).
// Todo dato se escapa; ligas solo https; Arial; objetivos de 44 px. Nada se envía afuera: las ligas abren sitios externos al tocarlas.
import { tr, nombre, ciu } from './reglas.js';
import { compararHoteles, NIVELES } from './motor/hoteles_eval.js';
import { diaISO, enlacesHotel, enlaceBookingHotel, webOficial } from './hoteles.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = f => f ? tr(f.en, f.es) : '';
// v53 (SEG-03): el filtro no se envía nunca (antes lo impedía un onsubmit en línea, que la CSP aplicada ya no deja correr).
if (typeof document !== 'undefined') document.addEventListener('submit', e => { if (e.target?.classList?.contains('he-filtro')) e.preventDefault(); }, true);
const liga = (href, texto, etiqueta, cls = '') => href ? `<a class="he-liga${cls ? ' ' + cls : ''}" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(etiqueta || texto)}">${esc(texto)}</a>` : '';
const httpsOk = u => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' && !x.username && !x.password ? x.href : null; } catch { return null; } };
const eur = n => n == null ? '' : `${Math.round(n).toLocaleString(tr('en-US', 'es-MX'))} €`;
const presOk = p => { const n = typeof p === 'number' ? p : parseFloat(String(p ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
const diasOk = ns => (Array.isArray(ns) ? ns : []).filter(Number.isInteger).sort((a, b) => a - b);

function minutos(r, etiqueta) {
  return r ? `<div class="he-fila"><small>${etiqueta}</small><b>${esc(r.mediana)} min</b> <span>${tr('typical', 'típico')} · ${tr('worst', 'peor')} ${esc(r.peor)} min · ${tr('approx.', 'aprox.')}</span></div>` : '';
}

function tarjeta(r, hotel, v, nombreCiudad, conElegir = false) {
  const ev = r.eval, c = r.costo;
  const filas = [];
  filas.push(`<div class="he-fila"><small>${tr('Estimated total', 'Costo total estimado')}</small>${c.total != null
    ? `<b>≈ ${esc(eur(c.total))}</b> <span>${esc(c.noches)} ${tr('nights', 'noches')} · ~${esc(eur(c.por_noche))}/${tr('night', 'noche')}${c.precio_estimado ? ' · ' + tr('price is an estimate', 'precio estimado') : ''}${c.tassa.incluida ? ' · ' + tr('tourist tax included', 'tassa incluida') : c.tassa.pendiente ? ' · ' + tr('tourist tax extra, amount unknown', 'tassa aparte, monto sin confirmar') : ''}</span>`
    : `<b>${tr('Price unknown', 'Precio sin confirmar')}</b>`}</div>`);
  const pie = ev.a_pie;
  if (pie && pie.todos) {
    filas.push(minutos(pie.todos, tr('Walk to the day\'s plans', 'A pie a lo del día')));
    if (pie.todos.taxi_n) filas.push(`<div class="he-fila"><small>${tr('Long trips', 'Tramos largos')}</small><b>${esc(tr(`Taxi recommended (≈${pie.todos.taxi_min} min)`, `Taxi recomendado (≈${pie.todos.taxi_min} min)`))}</b> <span>${esc(pie.todos.taxi_n)} ${tr('of', 'de')} ${esc(pie.todos.n)} ${tr('trips', 'tramos')} · ${tr('approx.', 'aprox.')}</span></div>`);
    const carriles = [['ambos', tr('Together', 'Juntos')], ['osv', nombre('osv')], ['lau', nombre('lau')]].filter(([k]) => pie[k] && pie.todos && pie[k].n);
    if (carriles.length > 1) filas.push(`<div class="he-fila"><small>${tr('By lane', 'Por carril')}</small>${carriles.map(([k, n]) => `<span class="he-lane">${esc(n)}: ${esc(pie[k].mediana)} min</span>`).join('<span class="he-sep">; </span>')}</div>`);
  } else filas.push(`<div class="he-fila"><small>${tr('Walk to the day\'s plans', 'A pie a lo del día')}</small><b>${tr('Unknown', 'Sin dato')}</b></div>`);
  if (ev.primera_salida) filas.push(`<div class="he-fila"><small>${tr('First outing of the day', 'Primera salida del día')}</small><b>${esc(ev.primera_salida.mediana)} min</b> <span>${tr('approx.', 'aprox.')}</span></div>`);
  for (const x of ev.excursiones || []) if (x.min != null) filas.push(`<div class="he-fila"><small>${tr('Excursion day', 'Día de excursión')}</small><b>${esc(tr(`${x.min} min to the station`, `${x.min} min a la estación`))}</b> <span>${x.taxi ? esc(tr(`taxi recommended (≈${x.taxi_min} min)`, `taxi recomendado (≈${x.taxi_min} min)`)) + ' · ' : ''}${esc(x.salida || '')} · ${tr('not counted as walking', 'no cuenta como caminata')} · ${tr('approx.', 'aprox.')}</span></div>`);
  const L = ev.a_llegada;
  filas.push(`<div class="he-fila"><small>${tr('Arrival with luggage', 'Llegada con maleta')}</small>${L
    ? `<b>${L.taxi ? esc(tr(`Taxi recommended (≈${L.taxi_min} min)`, `Taxi recomendado (≈${L.taxi_min} min)`)) : esc(L.min) + ' min'}</b> <span>${esc(L.nombre || '')}${L.linea ? ' (' + esc(L.linea) + ')' : ''}${L.puentes != null ? ` · ${esc(L.puentes)} ${tr(L.puentes === 1 ? 'bridge' : 'bridges', L.puentes === 1 ? 'puente' : 'puentes')}${L.puentes_a_pie_desde_estacion != null ? `; ${tr('on foot from the station', 'a pie desde la estación')}, ${esc(L.puentes_a_pie_desde_estacion)}` : ''}` : ''} · ${tr('approx.', 'aprox.')}</span>`
    : `<b>${tr('Unknown', 'Sin dato')}</b>`}</div>`);
  const sil = (hotel.pareja || {}).silencio;
  const silTxt = sil && typeof sil.evidencia === 'string' && sil.evidencia.trim() ? sil.evidencia.trim() : null;
  const silUrl = sil ? httpsOk(sil.url) : null;
  filas.push(`<div class="he-fila"><small>${tr('Quietness', 'Silencio')}</small>${silTxt
    ? `<b>${esc(silTxt)}</b> ${silUrl ? liga(silUrl, tr('Source', 'Fuente'), tr(`Quietness source for ${hotel.nombre}`, `Fuente del silencio de ${hotel.nombre}`)) : ''}`
    : `<b>${tr('Unknown', 'Sin dato')}</b>`}</div>`);
  const cal = (Array.isArray(hotel.calificaciones) ? hotel.calificaciones : []).filter(x => x && Number.isFinite(x.valor) && Number.isFinite(x.escala) && x.escala > 0);
  const mejor = cal.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))[0];
  filas.push(`<div class="he-fila"><small>${tr('Rating', 'Calificación')}</small>${mejor
    ? `<b>${esc(mejor.valor)}/${esc(mejor.escala)}</b> <span>${esc(mejor.fuente || tr('no source', 'sin fuente'))} · ${esc(mejor.fecha || tr('undated', 'sin fecha'))}</span> ${liga(httpsOk(mejor.url), tr('Source', 'Fuente'), tr(`Rating source for ${hotel.nombre}`, `Fuente de la calificación de ${hotel.nombre}`))}`
    : `<b>${tr('Unknown', 'Sin dato')}</b>`}</div>`);
  if (typeof hotel.cancelacion === 'string' && hotel.cancelacion.trim()) filas.push(`<div class="he-fila"><small>${tr('Cancellation', 'Cancelación')}</small><span>${esc(hotel.cancelacion.trim())}</span></div>`);
  const lista = (xs, cls, signo) => xs.length ? `<ul class="${cls}">${xs.map(x => `<li><span aria-hidden="true">${signo}</span> ${esc(T(x))}</li>`).join('')}</ul>` : '';
  const favor = lista(r.razones_favor, 'he-favor', '+'), contra = lista(r.razones_contra, 'he-contra', '−');
  const web = webOficial(hotel.web_oficial);
  const bk = v ? enlaceBookingHotel(hotel.nombre, v) : null;
  const acciones = [liga(web, tr('Official website', 'Web oficial'), tr(`Official website of ${hotel.nombre}`, `Web oficial de ${hotel.nombre}`), 'he-btn'),
    liga(bk, tr('Search with dates', 'Buscar con fechas'), tr(`Search ${hotel.nombre} on Booking with the trip dates`, `Buscar ${hotel.nombre} en Booking con las fechas del viaje`), 'he-btn')].filter(Boolean).join('');
  const nivel = NIVELES.includes(hotel.nivel) ? hotel.nivel : '';
  // Salida a la acción: el análisis termina en «este es mi hotel»; la app abre el formulario de hotel ya lleno (solo con lo que el asesor sabe).
  const mio = conElegir ? `<div class="he-acciones he-mio-caja"><button type="button" class="he-btn he-mio prim" data-he-mio="${esc(hotel.id ?? '')}" data-he-nombre="${esc(hotel.nombre || '')}" aria-label="${esc(tr(`This is my hotel: I booked ${hotel.nombre}`, `Este es mi hotel: ya reservé ${hotel.nombre}`))}">${tr('This is my hotel', 'Este es mi hotel')}</button></div>` : '';
  return `<article class="he-card" aria-label="${esc(hotel.nombre)}">
<header><span class="he-pos">${esc(r.pos)}</span><div><h3>${esc(hotel.nombre)}</h3><span class="he-meta">${esc(nivel)}${nivel && hotel.zona ? ' · ' : ''}${esc(hotel.zona || '')}</span></div><span class="he-punt" title="${esc(tr('Score out of 100, approximate', 'Puntaje de 100, aproximado'))}">${esc(r.puntaje)}<small>/100 ${tr('approx.', 'aprox.')}</small></span></header>
${r.empate ? `<p class="he-empate">${esc(tr(r.empate.en, r.empate.es))}</p>` : ''}
${filas.join('\n')}
${favor}${contra}
${acciones ? `<div class="he-acciones">${acciones}</div>` : ''}
${mio}
</article>`;
}

/** Solo la lista de tarjetas (la que se vuelve a pintar al cambiar el presupuesto). */
// Un lugar tipo hotel de Supabase trae la ficha del asesor en la columna jsonb `hotel`: se aplana y las columnas de la fila mandan.
export const aplanarHotel = l => ({ ...(l && l.hotel || {}), ...l });

export function hotelesEvalListaHTML({ hoteles = [], plan = [], ciudad, noches, presupuesto, soloDentro = false, pesos, hoy, conElegir = false } = {}) {
  const ns = diasOk(noches);
  const pres = presOk(presupuesto);
  const delaCiudad = (Array.isArray(hoteles) ? hoteles : []).filter(h => h && typeof h === 'object' && (!ciudad || h.ciudad === ciudad));
  if (!delaCiudad.length) return `<p class="he-vacio">${tr('No candidate hotels yet for this city.', 'Todavía no hay hoteles candidatos para esta ciudad.')}</p>`;
  const cmp = compararHoteles(delaCiudad, { plan, noches: ns.length ? ns : undefined, presupuesto_noche: pres ?? undefined, pesos, hoy });
  const por = new Map(delaCiudad.map(h => [h.id, h]));
  const v = ns.length ? { ciudad: ciudad || '', entrada: diaISO(ns[0]), salida: diaISO(ns[ns.length - 1] + 1), adultos: 2 } : null;
  let rank = cmp.ranking;
  if (soloDentro && pres != null) rank = rank.filter(r => r.costo.por_noche != null && r.costo.por_noche <= pres);
  if (!rank.length) return `<p class="he-vacio">${tr('No hotel fits that budget.', 'Ningún hotel cabe en ese presupuesto.')}</p>`;
  const tarjetas = rank.map(r => ({ r, h: por.get(r.id) ?? delaCiudad.find(x => x.nombre === r.nombre) }));
  let cuerpo;
  if (cmp.agrupado) {
    cuerpo = cmp.grupos.map(g => {
      const mios = tarjetas.filter(t => t.r.grupo === g.nivel);
      return mios.length ? `<section class="he-grupo"><h3 class="he-nivel">${esc(g.nivel === 'sin_nivel' ? tr('Level unknown', 'Nivel sin confirmar') : g.nivel)}</h3><div class="he-carril" role="list">${mios.map(t => `<div role="listitem">${tarjeta(t.r, t.h || {}, v, null, conElegir)}</div>`).join('')}</div></section>` : '';
    }).join('');
  } else cuerpo = `<div class="he-carril" role="list">${tarjetas.map(t => `<div role="listitem">${tarjeta(t.r, t.h || {}, v, null, conElegir)}</div>`).join('')}</div>`;
  return `${cmp.agrupado ? `<p class="he-nota">${tr('No budget set: grouped by level, not ranked by price.', 'Sin presupuesto: agrupados por nivel, el precio no resta.')}</p>` : ''}${cuerpo}`;
}

/** HTML completo: encabezado, filtro de presupuesto por noche, enlaces de búsqueda y tarjetas. */
export function hotelesEvalHTML({ hoteles = [], plan = [], ciudad, noches, presupuesto, soloDentro = false, pesos, hoy, conElegir = false } = {}) {
  const ns = diasOk(noches);
  const pres = presOk(presupuesto);
  const busca = ns.length && ciudad ? enlacesHotel({ ciudad, entrada: diaISO(ns[0]), salida: diaISO(ns[ns.length - 1] + 1), adultos: 2 }) : null;
  const ligas = busca && busca.ok ? busca.enlaces.filter(e => e.id !== 'oficial').map(e => liga(e.url, e.id === 'booking' ? tr('Booking with dates', 'Booking con fechas') : tr('Hotels on the map', 'Hoteles en el mapa'), e.id === 'booking' ? tr(`Booking in ${ciu(ciudad)} with the trip dates`, `Booking en ${ciu(ciudad)} con las fechas del viaje`) : tr(`Hotels in ${ciu(ciudad)} on the map`, `Hoteles en ${ciu(ciudad)} en el mapa`), 'he-btn')).join('') : '';
  return `<section class="he" aria-labelledby="he-titulo">
<h2 id="he-titulo">${tr('Choose a hotel', 'Elegir hotel')}${ciudad ? ' · ' + esc(ciu(ciudad)) : ''}</h2>
<p class="he-nota">${tr('Walking times are approximate (straight line × 1.3 at 4.5 km/h, rounded to 5 min). Prices are reference estimates: confirm before booking.', 'Los minutos a pie son aproximados (línea recta × 1.3 a 4.5 km/h, redondeados a 5 min). Los precios son de referencia: confirma antes de reservar.')}</p>
<form class="he-filtro"><label for="he-pres">${tr('Budget per night (€)', 'Presupuesto por noche (€)')}</label><input id="he-pres" name="presupuesto" type="number" inputmode="numeric" min="1" step="5" value="${pres != null ? esc(pres) : ''}" placeholder="${esc(tr('no limit', 'sin límite'))}">
<label class="he-check"><input type="checkbox" name="solo_dentro"${soloDentro ? ' checked' : ''}> ${tr('Only within budget', 'Solo los que caben')}</label></form>
${ligas ? `<div class="he-acciones">${ligas}</div>` : ''}
<div class="he-lista" aria-live="polite">${hotelesEvalListaHTML({ hoteles, plan, ciudad, noches, presupuesto, soloDentro, pesos, hoy, conElegir })}</div>
</section>`;
}

/** Pinta la vista en `contenedor` y reacciona al filtro de presupuesto sin perder el foco. Devuelve una función para desmontar. */
export function montarHotelesEval(contenedor, { hoteles = [], plan = [], ciudad, noches, presupuesto, pesos, hoy, alElegir = null } = {}) {
  if (!contenedor) return () => {};
  const est = { presupuesto, soloDentro: false, conElegir: typeof alElegir === 'function' };
  const lista = () => {
    const l = contenedor.querySelector('.he-lista');
    if (l) l.innerHTML = hotelesEvalListaHTML({ hoteles, plan, ciudad, noches, pesos, hoy, ...est });
  };
  contenedor.innerHTML = hotelesEvalHTML({ hoteles, plan, ciudad, noches, pesos, hoy, ...est });
  const alCambiar = e => {
    const t = e.target;
    if (!t || !t.name) return;
    if (t.name === 'presupuesto') est.presupuesto = t.value;
    else if (t.name === 'solo_dentro') est.soloDentro = !!t.checked;
    else return;
    lista();
  };
  const alTocar = e => {
    const b = e.target && e.target.closest ? e.target.closest('[data-he-mio]') : null;
    if (!b || typeof alElegir !== 'function') return;
    const id = b.getAttribute('data-he-mio'), nom = b.getAttribute('data-he-nombre');
    const h = (Array.isArray(hoteles) ? hoteles : []).find(x => x && ((id && String(x.id) === id) || (!id && x.nombre === nom)));
    if (h) alElegir(h, { ciudad, noches });
  };
  contenedor.addEventListener('input', alCambiar);
  contenedor.addEventListener('change', alCambiar);
  contenedor.addEventListener('click', alTocar);
  return () => { contenedor.removeEventListener('input', alCambiar); contenedor.removeEventListener('change', alCambiar); contenedor.removeEventListener('click', alTocar); };
}
