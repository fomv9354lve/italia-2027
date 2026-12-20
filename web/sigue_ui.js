// Tarjeta «Benvenuti a <ciudad>» de «me sigue»: recibe los datos de motor/sigue.js → benvenuti() y devuelve HTML.
// Es una sección del hilo (no un modal): título con id único y botón «Listo» con data-sigue para app.js.
// Sobria: Olivetti de base, la ciudad solo pone el acento (borde y título), tomado de la paleta, nunca del dato.
import { tr, ciu, enlaceDeDistancia } from './reglas.js';
import { bi } from './recos.js';
import { ACENTO } from './motor/sigue.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ACENTOS = new Set(Object.values(ACENTO));
const coordOk = (la, lo) => typeof la === 'number' && typeof lo === 'number' && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;

/** Liga de Google Maps, solo con coordenadas numéricas en rango; si no, null. v53 (DIA-05): el modo sale de la regla única (reglas.js enlaceDeDistancia)
 *  con la distancia en línea recta `m` si se sabe; sin ella, a pie. */
export function irA(la, lo, m = null) {
  if (!coordOk(la, lo)) return null;
  const u = new URL('https://www.google.com/maps/dir/');
  u.searchParams.set('api', '1'); u.searchParams.set('destination', `${la},${lo}`); u.searchParams.set('travelmode', enlaceDeDistancia(m));
  return u.href;
}
/** Solo https: cualquier otro esquema (file:, javascript:, http:) se descarta. */
export function webSegura(s) {
  try { const u = new URL(String(s)); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}
const metros = m => m == null ? '' : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
const CLIMA_TXT = () => tr({ sol: 'Sunny', nublado: 'Cloudy', lluvia: 'Rain', tormenta: 'Storm' }, { sol: 'Soleado', nublado: 'Nublado', lluvia: 'Lluvia', tormenta: 'Tormenta' });
const ESTADO_TXT = () => tr({ abierto: 'open now', cerrado_ahora: 'closed right now', cerrado_hoy: 'closed today' }, { abierto: 'abierto ahora', cerrado_ahora: 'cerrado en este momento', cerrado_hoy: 'cerrado hoy' });
const liga = (href, texto, etiqueta) => href ? ` <a href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(etiqueta)}">${esc(texto)}</a>` : '';

/** HTML de la tarjeta. `b` = benvenuti(...). `fuente` = 'gps' | 'fecha' (de ciudadActual). */
export function benvenutiHTML(b, fuente = 'fecha') {
  if (!b) return '';
  const id = `bv-${String(b.ciudad).normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}`;
  const acento = ACENTOS.has(b.acento) ? b.acento : '--acento';
  const filas = [];
  if (b.hotel) {
    const ir = liga(irA(b.hotel.lat, b.hotel.lng), tr('Go', 'Ir'), tr(`Directions to ${b.hotel.nombre}`, `Cómo llegar a ${b.hotel.nombre}`));
    filas.push(`<div class="bv-fila"><small>${tr('Tonight', 'Esta noche')}</small><b>${esc(b.hotel.nombre)}</b>${b.hotel.checkin ? `<span>check-in ${esc(b.hotel.checkin)}</span>` : ''}${ir}</div>`);
  }
  if (b.moverse) {
    const bol = liga(webSegura(b.moverse.sitio), tr('Tickets', 'Boletos'), tr(`${b.moverse.operador_en || b.moverse.operador} tickets`, `Boletos de ${b.moverse.operador}`));
    filas.push(`<div class="bv-fila"><small>${tr('Getting around', 'Cómo moverse')}</small><b>${esc(tr(b.moverse.operador_en || b.moverse.operador, b.moverse.operador))}</b><span>${esc(tr(b.moverse.pago_en || b.moverse.pago, b.moverse.pago))}</span>${bol}</div>`);
  }
  if (b.clima && CLIMA_TXT()[b.clima.tipo]) {
    const t = Number.isFinite(b.clima.t) ? ` · ${Math.round(b.clima.t)}°` : '';
    filas.push(`<div class="bv-fila"><small>${tr('Weather', 'Clima')}</small><b>${esc(CLIMA_TXT()[b.clima.tipo])}${t}</b>${b.clima.real ? '' : `<span>${tr('typical for May', 'lo normal en mayo')}</span>`}</div>`);
  }
  const cerca = (b.cerca || []).map(({ r, estado, m }) => {
    const meta = [metros(m), estado ? ESTADO_TXT()[estado] : ''].filter(Boolean).join(' · ');
    const nom = esc(bi(r.nombre)), href = irA(r.lat, r.lng, m);
    const cuerpo = href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${nom}</a>` : `<span>${nom}</span>`;
    return `<li${estado === 'cerrado_hoy' || estado === 'cerrado_ahora' ? ' class="bv-cerrado"' : ''}>${cuerpo}${meta ? `<small>${esc(meta)}</small>` : ''}</li>`;
  }).join('');
  const nota = fuente === 'gps' ? tr('Using your location while the app is open.', 'Con tu ubicación mientras la app está abierta.') : tr('Based on the itinerary date.', 'Según la fecha del itinerario.');
  return `<section class="benvenuti" style="--bv:var(${acento})" aria-labelledby="${id}">
<h2 id="${id}">Benvenuti a ${esc(ciu(b.ciudad))}</h2>
${filas.join('\n')}
${cerca ? `<div class="bv-fila"><small>${tr('Nearby', 'Cerca')}</small><ol class="bv-cerca">${cerca}</ol></div>` : ''}
<p class="bv-nota">${nota}</p>
<button type="button" data-sigue="cerrar">${tr('Got it', 'Listo')}</button>
</section>`;
}
