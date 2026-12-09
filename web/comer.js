// Comer con evidencia (R2 de docs/ACEPTACION_100.md). Lógica pura + HTML, sin red: app.js le pasa `lugares` y `evidencias`
// leídos de Supabase tras el login (en ?demo, la muestra ficticia de muestra.js). Forma: la de la migración del portal
// (scripts/migrar_portal.mjs): evidencias por lugar con campo plato_lau, plato_osv, alerta:pecera, horario, aval,
// reserva_ventana y confianza (comidas, dias_abierto_viaje, verificar_antes).
// Orden estable y explicable (nunca se baraja): 1) cumple a los dos, 2) abierto ese día, 3) más cerca (si hay posición),
// 4) confianza, 5) verificado antes que sin verificar, 6) nombre. Lo que cierra ese día no sale.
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
const mismaCiudad = (a, b) => !!a && !!b && String(a).slice(0, 4).toLowerCase() === String(b).slice(0, 4).toLowerCase();

/** Frases de un texto que avisan de un ingrediente («evitar …: lleva anchoas», «OJO: …guanciale»), tal cual. */
export function avisosDe(texto) {
  return String(texto || '').split(/(?<=[.;])\s+|\s*\(|\)\s*/).map(x => x.replace(/[;)]+$/, '').trim()).filter(x => x && ING.test(x));
}

/** Una ficha por lugar con lo que dice su evidencia. */
// Citas (valor.tipo='cita', del Concierge): se muestran aparte como «cita, no verificado», nunca como dato.
// Solo valor.tipo='dato_proveedor' (o sin tipo: evidencia verificada de la migración) se presenta como afirmación.
const esCita = e => e?.valor?.tipo === 'cita';
export function fichaComida(l, evsTodas = []) {
  const propias = evsTodas.filter(e => e.lugar_id === l.id), evs = propias.filter(e => !esCita(e));
  const de = c => evs.filter(e => e.campo === c);
  const uno = c => de(c)[0] || null;
  const plato = (c, respaldo) => { const e = uno(c), t = e?.valor?.nombre || e?.fragmento || respaldo; return t ? { texto: String(t), fuente: url(e?.fuente_url), fecha: dia10(e?.verificado) } : null; };
  const pe = uno('alerta:pecera')?.valor;
  const pecera = pe?.valor === 'si' || l.tanque === true ? 'hay' : pe?.valor === 'no' && pe?.base === 'evidencia' ? 'evidencia' : pe?.valor === 'no' && pe?.base === 'inferido' ? 'inferido' : 'desconocido';
  const ho = uno('horario'), co = uno('confianza')?.valor || {};
  const diasAbiertos = Array.isArray(co.dias_abierto_viaje) ? co.dias_abierto_viaje : Array.isArray(ho?.valor?.dias_abierto_viaje) ? ho.valor.dias_abierto_viaje : null;
  const ella = plato('plato_lau', l.ella), el = plato('plato_osv', l.el);
  const avisos = [...new Set([...avisosDe(ella?.texto), ...avisosDe(l.nota)])];
  return {
    id: l.id, nombre: l.nombre, ciudad: l.ciudad, lat: l.lat, lng: l.lng, para: l.para || null,
    ella, el, pecera, peceraTexto: uno('alerta:pecera')?.fragmento || null, peceraFuente: url(uno('alerta:pecera')?.fuente_url),
    horario: ho ? { texto: ho.valor?.texto || ho.fragmento, fuente: url(ho.fuente_url), fecha: dia10(ho.verificado) } : null,
    diasAbiertos, diasCerrado: Array.isArray(ho?.valor?.dias_cerrado) ? ho.valor.dias_cerrado : null,
    comidas: Array.isArray(co.comidas) ? co.comidas : null, confianza: co.confianza || null, verificarAntes: co.verificar_antes || null,
    aval: de('aval').map(e => ({ guia: e.valor?.guia, distincion: e.valor?.distincion, anio: e.valor?.anio, url: url(e.fuente_url) })).filter(a => a.guia),
    reserva: uno('reserva_ventana')?.valor?.texto || null, avisos,
    sinVerificar: !evs.length || l.fuente === 'portal:sin_verificar',
    citas: Object.entries(propias.filter(esCita).reduce((g, e) => ((g[e.campo] ||= []).push({ texto: e.fragmento || e.valor?.texto || '', url: url(e.fuente_url), fecha: dia10(e.verificado) }), g), {})),
  };
}

/** ¿Abre el día d? true / false / null (no se sabe). */
export function abreEseDia(f, d) {
  if (f.diasAbiertos) return f.diasAbiertos.includes(d);
  if (f.diasCerrado) return !f.diasCerrado.includes(fecha(d).getUTCDay());
  return null;
}
export const cumpleDos = f => !!(f.ella && f.el && f.pecera === 'evidencia');

/** Opciones del día d en la ciudad: { almuerzo, cena, ahora, todos }. `pos` {lat,lng} solo para ordenar por cercanía. */
export function opcionesComida({ lugares = [], evidencias = [], d, ciudad, pos = null } = {}) {
  const fichas = lugares.filter(l => l && !l.borrado && (l.tipo === 'comida' || l.tipo == null) && l.veredicto !== 'TRAMPA' && mismaCiudad(l.ciudad, ciudad))
    .map(l => fichaComida(l, evidencias))
    .map(f => ({ ...f, cumple: cumpleDos(f), abierto: abreEseDia(f, d), m: pos && coordOk(pos) && coordOk(f) ? Math.round(distM(pos, f)) : null }))
    .filter(f => f.abierto !== false && f.pecera !== 'hay');
  const orden = (a, b) => (b.cumple - a.cumple) || ((a.abierto === true ? 0 : 1) - (b.abierto === true ? 0 : 1)) || ((a.m ?? Infinity) - (b.m ?? Infinity))
    || ((CONF[a.confianza] ?? 3) - (CONF[b.confianza] ?? 3)) || (a.sinVerificar - b.sinVerificar) || String(a.nombre).localeCompare(String(b.nombre)) || String(a.id).localeCompare(String(b.id));
  const para = m => fichas.filter(f => !f.comidas || f.comidas.includes(m)).sort(orden);
  return { almuerzo: para('almuerzo'), cena: para('cena'), ahora: pos ? [...fichas].sort(orden) : [], todos: [...fichas].sort(orden) };
}

const fechaLarga = f => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); if (!m) return ''; const i = +m[2] - 1; return tr(`${MESES_EN[i]} ${+m[3]}, ${m[1]}`, `${+m[3]} de ${MESES_ES[i]} de ${m[1]}`); };
const fuenteH = (u, f) => u ? ` <a class="fuente" href="${esc(u)}" target="_blank" rel="noopener">${tr('Source', 'Fuente')}: ${esc(host(u))}</a>${f ? ` <small>${esc(fechaLarga(f))}</small>` : ''}` : f ? ` <small>${esc(fechaLarga(f))}</small>` : '';
const TEMA = () => ({ horario: tr('Hours', 'Horario'), plato_lau: tr('Vegetarian dish', 'Plato vegetariano'), plato_osv: tr('Meat or seafood dish', 'Plato de carne o mariscos'), 'alerta:pecera': tr('Seafood tank', 'Pecera'), reserva_ventana: tr('Booking', 'Reserva'), aval: tr('Vouched by', 'Aval') });
const PECERA = () => ({ evidencia: tr('No seafood tank: with evidence', 'Sin pecera: con evidencia'), inferido: tr('No seafood tank: inferred', 'Sin pecera: inferido'), desconocido: tr('Seafood tank: unknown', 'Pecera: desconocido'), hay: tr('Has a seafood tank', 'Tiene pecera de mariscos') });

export function opcionHTML(f, { nombres = {} } = {}) {
  const n = r => nombres[r] || nombre(r);
  const ir = coordOk(f) ? `https://www.google.com/maps/dir/?api=1&destination=${+f.lat},${+f.lng}&travelmode=walking` : '';
  const verificar = tr(`Check again in April ${VIAJE.anio || ''}`.trim(), `Verificar en abril ${VIAJE.anio || ''}`.trim());
  return `<article class="op-comida ${f.cumple ? 'cumple' : ''}"><h4>${esc(f.nombre)}</h4>
    <div class="op-chips">${f.cumple ? `<span class="chip ok">${tr('Works for both of you', 'Cumple a los dos')}</span>` : ''}${f.sinVerificar ? `<span class="chip">${tr('Not verified', 'Sin verificar')}</span>` : ''}${f.m != null ? `<span class="chip">${f.m < 1500 ? tr(`${Math.round(f.m / 80)} min on foot`, `${Math.round(f.m / 80)} min a pie`) : `${(f.m / 1000).toFixed(1)} km`}</span>` : ''}</div>
    <dl>
      <dt>${tr('For ', 'Para ')}${esc(n('lau'))}</dt><dd>${f.ella ? esc(f.ella.texto) + fuenteH(f.ella.fuente, f.ella.fecha) : `<span class="falta">${tr('No vegetarian dish named yet', 'Sin plato vegetariano nombrado')}</span>`}</dd>
      <dt>${tr('For ', 'Para ')}${esc(n('osv'))}</dt><dd>${f.el ? esc(f.el.texto) + fuenteH(f.el.fuente, f.el.fecha) : `<span class="falta">${tr('No meat or seafood dish named yet', 'Sin plato de carne o mariscos nombrado')}</span>`}</dd>
      <dt>${tr('Seafood tank', 'Pecera')}</dt><dd>${esc(PECERA()[f.pecera])}${fuenteH(f.peceraFuente, null)}</dd>
      <dt>${tr('Hours', 'Horario')}</dt><dd>${f.horario ? esc(f.horario.texto) + fuenteH(f.horario.fuente, f.horario.fecha) : `<span class="falta">${tr('Hours not confirmed', 'Horario sin confirmar')}</span>`}</dd>
      ${f.aval.length ? `<dt>${tr('Vouched by', 'Aval')}</dt><dd>${f.aval.map(a => `${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.guia)}</a>` : esc(a.guia)}${a.anio ? ' ' + esc(a.anio) : ''}${a.distincion ? ': ' + esc(a.distincion) : ''}`).join('<br>')}</dd>` : ''}
      ${f.reserva ? `<dt>${tr('Booking', 'Reserva')}</dt><dd>${esc(f.reserva)}</dd>` : ''}
    </dl>
    ${f.citas.length ? `<details class="op-citas"><summary>${tr('Quotes, not verified', 'Citas, no verificadas')} (${f.citas.reduce((n, [, xs]) => n + xs.length, 0)})</summary>${f.citas.map(([tema, xs]) => `<p><b>${esc(TEMA()[tema] || tema)}</b></p><ul>${xs.map(c => `<li><small>${tr('quote, not verified', 'cita, no verificado')}</small> «${esc(c.texto)}»${c.url ? ` <a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.url)}</a>` : ''}${c.fecha ? ` <small>${esc(fechaLarga(c.fecha))}</small>` : ''}</li>`).join('')}</ul>`).join('')}</details>` : ''}
    ${f.avisos.length ? `<ul class="op-avisos" aria-label="${tr('Menu warnings', 'Avisos de la carta')}">${f.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    <p class="op-pie"><small>${esc(verificar)}</small>${ir ? ` <a class="boton" href="${esc(ir)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a>` : ''}</p></article>`;
}

/** HTML de la sección. `hoy`: si es el día de hoy (muestra «Ahora»). Muestra 3 por comida; el resto en un plegable. */
export function comerHTML(r, { nombres = {}, hoy = false, n = 3 } = {}) {
  const bloque = (titulo, xs, id) => `<section class="comer-bloque" aria-labelledby="cb-${id}"><h3 id="cb-${id}">${titulo}</h3>${xs.length
    ? xs.slice(0, n).map(f => opcionHTML(f, { nombres })).join('') + (xs.length > n ? `<details class="mas-filas"><summary>${tr(`See ${xs.length - n} more`, `Ver ${xs.length - n} más`)}</summary>${xs.slice(n).map(f => opcionHTML(f, { nombres })).join('')}</details>` : '')
    : `<p class="vacio">${tr('Nothing verified is open for this meal. Pending: ask the assistant or add a place.', 'No hay nada verificado abierto para esta comida. Pendiente: pregúntale al asistente o agrega un lugar.')}</p>`}</section>`;
  return `<div class="comer-evidencia"><p class="tenue orden-comida">${tr('Order: first what works for both of you (a named dish for each and no seafood tank, with evidence), then open that day, then closer, then the best vouched.', 'Orden: primero lo que cumple a los dos (un plato nombrado para cada quien y sin pecera, con evidencia), luego lo abierto ese día, luego lo más cerca y luego lo mejor avalado.')}</p>
    ${hoy && r.ahora.length ? bloque(tr('Now, nearby', 'Ahora, cerca'), r.ahora, 'ahora') : ''}${bloque(tr('Lunch', 'Almuerzo'), r.almuerzo, 'almuerzo')}${bloque(tr('Dinner', 'Cena'), r.cena, 'cena')}</div>`;
}
