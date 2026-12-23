// Bandeja «Por confirmar» (E, servidor ronda 5): lo que el servidor NO escribió solo (pagos dudosos, reservas
// incompletas, posibles duplicados, reingresos). Fuente: public.por_confirmar con estado 'pendiente' (tiempo real).
// Fila: { id, tipo: 'pago'|'reserva'|'posible_duplicado'|'reingreso', rol, motivo, recorte, propuesta, ref_tabla, ref_id, creado }.
// Se resuelve con rpc('resolver_por_confirmar', { p_id, p_decision: 'confirmar'|'descartar', p_datos }); datosDe() arma p_datos
// con lo que la persona corrigió (pago: monto y moneda; reserva: fecha, hora y código). Sin nombres: los pone app.js.
import { tr, fechaTxt, diaMes } from './reglas.js';
import { ALIAS_CIUDAD } from './paquete.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MONEDAS = ['EUR', 'USD', 'MXN', 'CAD'];
const TIPO = () => ({ pago: tr('Payment', 'Pago'), reserva: tr('Booking', 'Reserva'), posible_duplicado: tr('Possible duplicate', 'Posible duplicado'), reingreso: tr('Came back', 'Volvió a llegar'), cambio: tr('Changed', 'Cambió') });
// Campos de la reserva según la tabla destino: hora y código no se llaman igual en cada una.
const CAMPOS = { traslados: { d: 'd', h: 'sale', codigo: 'boleto' }, hoteles: { d: 'desde', h: 'checkin', codigo: 'confirmacion', texto: 'nombre' }, plan: { d: 'd', h: 'h', codigo: 'confirmacion', texto: 'txt' } };
const TABLAS = () => [['plan', tr('Plan or restaurant', 'Plan o restaurante')], ['traslados', tr('Train or transfer', 'Tren o traslado')], ['hoteles', tr('Hotel', 'Hotel')]];
const ETQ_CAMPO = () => ({ d: tr('Day', 'Día'), desde: tr('First night', 'Primera noche'), hasta: tr('Check-out', 'Salida'), h: tr('Time', 'Hora'), sale: tr('Leaves', 'Sale'), checkin: 'Check-in', boleto: tr('Ticket', 'Boleto'), confirmacion: tr('Confirmation', 'Confirmación'), nombre: tr('Name', 'Nombre'), txt: tr('What', 'Qué'), de: tr('From', 'De'), a: tr('To', 'A'), ciudad: tr('City', 'Ciudad'), monto: tr('Amount', 'Monto'), moneda: tr('Currency', 'Moneda'), comercio: tr('Merchant', 'Comercio'), fecha: tr('Date', 'Fecha') });
const MOSTRAR = ['nombre', 'txt', 'comercio', 'de', 'a', 'ciudad', 'd', 'desde', 'hasta', 'h', 'sale', 'checkin', 'monto', 'moneda', 'confirmacion', 'boleto', 'fecha'];

export const pendientes = xs => (Array.isArray(xs) ? xs : []).filter(x => x && x.id != null && x.tipo && (x.estado ?? 'pendiente') === 'pendiente')
  .sort((a, b) => String(b.creado || '').localeCompare(String(a.creado || '')));

/** Lista «campo: valor» de un registro (propuesta o registro existente). */
function registro(o, titulo) {
  const f = o && typeof o === 'object' ? o : null;
  const filas = f ? MOSTRAR.filter(k => f[k] != null && f[k] !== '').map(k => `<dt>${esc(ETQ_CAMPO()[k] || k)}</dt><dd>${esc(['d', 'desde', 'hasta'].includes(k) && Number.isInteger(+f[k]) ? diaMes(+f[k]) : f[k])}</dd>`).join('') : '';
  return `<div class="pc-reg"><small>${titulo}</small>${filas ? `<dl>${filas}</dl>` : `<p class="tenue">${tr('No details', 'Sin detalles')}</p>`}</div>`;
}

/** Antes / ahora de un aviso de cambio de vuelo. `fila` = el registro que cambiaría (plan o traslado), si sigue en el viaje. */
export function cambioHTML(p, fila) {
  const a = p?.antes || {}, n = p?.despues || {}, cual = fila ? (fila.txt || [fila.de, fila.a].filter(Boolean).join(' → ')) : '';
  const lado = (o, t, llega) => `<div class="pc-reg"><small>${t}</small><dl><dt>${tr('Day', 'Día')}</dt><dd>${Number.isInteger(+o.d) ? esc(diaMes(+o.d)) : '—'}</dd>`
    + `<dt>${p?.llegada ? tr('Lands', 'Aterriza') : tr('Leaves', 'Sale')}</dt><dd>${esc(o.h || '—')}</dd>${llega ? `<dt>${tr('Lands', 'Llega')}</dt><dd>${esc(llega)}</dd>` : ''}</dl></div>`;
  return `<p>${p?.vuelo ? tr(`Flight ${esc(p.vuelo)} changed its schedule.`, `El vuelo ${esc(p.vuelo)} cambió de horario.`) : tr('A booking changed its schedule.', 'Una reserva cambió de horario.')}${cual ? ` <span class="tenue">${esc(cual)}</span>` : ''}</p>`
    + (fila ? '' : `<p class="tenue">${tr('That item is no longer in the trip.', 'Eso ya no está en el viaje.')}</p>`)
    + `<div class="pc-lado">${lado(a, tr('Before', 'Antes'))}${lado(n, tr('Now', 'Ahora'), n.llega)}</div>`
    + `<p class="tenue">${tr('Nothing changes until you choose. Check what else that day depends on this time.', 'Nada cambia hasta que elijas. Revisa qué más de ese día depende de esta hora.')}</p>`;
}

/**
 * HTML de la bandeja. `buscar(tabla, id)` devuelve el registro existente (para poner los duplicados lado a lado).
 * Pago: monto y moneda editables. Reserva: fecha, hora y código para completar la propuesta.
 */
export function bandejaHTML(filas, { buscar = () => null } = {}) {
  const xs = pendientes(filas);
  if (!xs.length) return '';
  const item = x => {
    const p = x.propuesta && typeof x.propuesta === 'object' ? x.propuesta : {};
    let cuerpo = '', si = tr('Confirm', 'Confirmar'), no = tr('Discard', 'Descartar');
    if (x.tipo === 'pago') {
      cuerpo = `<div class="pc-campos"><label>${tr('Amount', 'Monto')}<input name="monto" type="number" inputmode="decimal" step="0.01" min="0.01" value="${esc(p.monto != null && Number.isFinite(+p.monto) ? p.monto : '')}"></label>
        <label>${tr('Currency', 'Moneda')}<select name="moneda">${MONEDAS.map(m => `<option ${m === (p.moneda || 'EUR') ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        ${p.comercio ? `<small>${tr('Merchant', 'Comercio')}: ${esc(p.comercio)}</small>` : ''}</div>`;
      si = tr('Confirm payment', 'Confirmar pago');
    } else if (x.tipo === 'reserva') {
      // Formulario completo: sirve igual para completar una propuesta que para capturar desde el recorte (motivo 'sin_modelo').
      const t = CAMPOS[p.tabla] ? p.tabla : 'plan', c = CAMPOS[t], fi = p.fila || {};
      const campo = (n, et, tipo = 'text', v = '', extra = '') => `<label>${et}<input name="${n}" type="${tipo}" value="${esc(v ?? '')}" ${extra}></label>`;
      // [v53 r3a] Sin código y parecida a una reserva que ya está: el servidor marcó propuesta.parecido_a; se dice y se pone al lado.
      const parecida = p.parecido_a ? `<p class="tenue">${tr('It looks like one already saved. Confirm only if it is a different booking.', 'Se parece a una que ya está guardada. Confirma solo si es otra reserva distinta.')}</p>${registro(buscar(p.tabla, p.parecido_a), tr('Already there', 'Ya estaba'))}` : p.parecido_pendiente ? `<p class="tenue">${tr('It looks like another booking waiting here. Confirm only one, or both if they are different.', 'Se parece a otra reserva que espera aquí. Confirma solo una, o las dos si son distintas.')}</p>${registro((xs.find(o => String(o.id) === String(p.parecido_pendiente))?.propuesta || {}).fila, tr('Waiting too', 'También espera'))}` : '';
      cuerpo = `${parecida}${p.fila ? registro(fi, tr('What arrived', 'Lo que llegó')) : ''}<div class="pc-campos pc-reserva">
        <label>${tr('Type', 'Tipo')}<select name="tabla">${TABLAS().map(([k, e]) => `<option value="${k}" ${k === t ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        ${campo('texto', tr('What / hotel', 'Qué / hotel'), 'text', fi.txt ?? fi.nombre, 'maxlength="120"')}
        ${campo('de', tr('From', 'De'), 'text', fi.de, 'maxlength="80"')}${campo('a', tr('To', 'A'), 'text', fi.a, 'maxlength="80"')}${campo('ciudad', tr('Hotel city', 'Ciudad del hotel'), 'text', fi.ciudad, 'maxlength="80"')}
        ${campo('d', tr('Day', 'Día'), 'number', fi[c.d], 'inputmode="numeric" min="1" max="31"')}${campo('hasta', tr('Check-out day', 'Día de salida'), 'number', fi.hasta, 'inputmode="numeric" min="1" max="31"')}
        ${campo('h', tr('Time', 'Hora'), 'time', fi[c.h])}${campo('codigo', tr('Code', 'Código'), 'text', fi[c.codigo], 'maxlength="120"')}</div>`;
      si = tr('Save booking', 'Guardar reserva');
    } else if (x.tipo === 'posible_duplicado') {
      cuerpo = `<div class="pc-lado">${registro(p.fila || p, tr('New', 'Nuevo'))}${registro(buscar(x.ref_tabla, x.ref_id), tr('Already there', 'Ya estaba'))}</div>`;
      si = tr('Duplicate: remove the old one', 'Es duplicado: quitar el anterior'); no = tr('They are different', 'Son distintos');
    } else if (x.tipo === 'cambio') {
      // [vigía 22-dic-2026] La aerolínea movió un vuelo que ya está en el viaje: antes / ahora; confirmar pone la hora nueva en esa misma fila.
      cuerpo = cambioHTML(p, buscar(x.ref_tabla, x.ref_id));
      si = tr('Use the new time', 'Poner la hora nueva'); no = tr('Keep it as it was', 'Dejar como estaba');
    } else if (x.tipo === 'reingreso') {
      cuerpo = registro(buscar(x.ref_tabla, x.ref_id) || p.fila || p, tr('Removed record', 'Registro quitado'));
      si = tr('Bring it back', 'Restaurarlo'); no = tr('Leave it removed', 'Dejarlo quitado');
    }
    return `<div class="hall bandeja-item" data-pc="${esc(x.id)}" data-tipo="${esc(x.tipo)}"><div class="x"><small>${esc(TIPO()[x.tipo] || x.tipo)}${x.creado ? ` · ${esc(fechaTxt(x.creado))}` : ''}</small>
      <b>${x.tipo === 'cambio' ? '' : esc(x.motivo || '')}</b>${x.recorte ? `<q class="pc-recorte">${esc(x.recorte)}</q>` : ''}${cuerpo}</div>
      <div class="acc"><button type="button" class="prim" data-bandeja="${esc(x.id)}" data-accion="confirmar">${si}</button><button type="button" class="liga" data-bandeja="${esc(x.id)}" data-accion="descartar" ${x.tipo === 'pago' || x.tipo === 'reserva' ? ` aria-label="${esc(`${no} ${TIPO()[x.tipo].toLowerCase()}${x.motivo ? ': ' + x.motivo : ''}`)}"` : ''}>${no}</button></div></div>`;
  };
  return `<section class="bandeja" aria-labelledby="bandeja-t"><h2 id="bandeja-t">${tr('To confirm', 'Por confirmar')} <span class="n">${xs.length}</span></h2>
    <p class="tenue">${tr('The server didn\'t file these on its own because something was unclear. Check and confirm, or discard.', 'El servidor no los anotó solo porque algo no estaba claro. Revisa y confirma, o descarta.')}</p>${xs.map(item).join('')}</section>`;
}

/** p_datos con lo que la persona dejó en el item (`campos` = {nombre: valor}): { datos } o { error }. datos null = usar la propuesta. */
export function datosDe(x, campos = {}) {
  const p = x?.propuesta && typeof x.propuesta === 'object' ? x.propuesta : {};
  if (x?.tipo === 'pago') {
    const monto = Number(campos.monto);
    if (!Number.isFinite(monto) || monto <= 0 || !MONEDAS.includes(campos.moneda)) return { error: tr('Check the amount and currency.', 'Revisa el monto y la moneda.') };
    return { datos: { ...p, monto, moneda: campos.moneda } };
  }
  if (x?.tipo === 'reserva') {
    const t = CAMPOS[campos.tabla] ? campos.tabla : CAMPOS[p.tabla] ? p.tabla : 'plan', c = CAMPOS[t];
    const fila = { ...(t === p.tabla ? p.fila || {} : {}) }, txt = v => String(v ?? '').trim().slice(0, 120);
    const dia = v => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null; };
    if (campos.texto && c.texto) fila[c.texto] = txt(campos.texto);
    if (t === 'traslados') { if (campos.de) fila.de = txt(campos.de); if (campos.a) fila.a = txt(campos.a); }
    if (t === 'hoteles' && campos.ciudad) fila.ciudad = txt(campos.ciudad);
    if (campos.d !== undefined && campos.d !== '') { if (dia(campos.d) == null) return { error: tr('Check the day.', 'Revisa el día.') }; fila[c.d] = dia(campos.d); }
    if (t === 'hoteles' && campos.hasta !== undefined && campos.hasta !== '') { if (dia(campos.hasta) == null) return { error: tr('Check the check-out day.', 'Revisa el día de salida.') }; fila.hasta = dia(campos.hasta); }
    if (campos.h) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(campos.h)) return { error: tr('Check the time.', 'Revisa la hora.') }; fila[c.h] = campos.h; }
    if (campos.codigo) fila[c.codigo] = txt(campos.codigo);
    if (t === 'plan') { fila.quien ||= 'ambos'; if (!fila.txt || !fila.d) return { error: tr('Write what it is and the day.', 'Escribe qué es y el día.') }; }
    if (t === 'traslados' && !(fila.de && fila.a && fila.d)) return { error: tr('Write from, to and the day.', 'Escribe de dónde, a dónde y el día.') };
    if (t === 'hoteles' && !(fila.nombre && fila.ciudad && fila.desde && fila.hasta > fila.desde)) return { error: tr('Write the hotel, city, first night and a later check-out day.', 'Escribe el hotel, la ciudad, la primera noche y un día de salida posterior.') };
    return { datos: { tabla: t, fila } };
  }
  return { datos: null };
}

// ---------- Pegar una confirmación a mano (ola 5) ----------
// Lector por reglas, sin modelo, sin red y sin guardar nada: de un texto pegado saca lo que se ve con claridad y deja el resto en blanco.
// Devuelve { estado: 'no'|'ok'|'parcial', tipo, pre, leido, faltan }. `pre` ya trae los nombres de campo de los formularios de la app
// (hotel: nombre, ciudad, desde, hasta, checkin, checkout, confirmacion; traslado: d, de, a, sale, llega, medio, boleto; plan: txt, d, h, reservado).
// Nunca inventa: un dato dudoso queda en `faltan`. La persona revisa el formulario y lo guarda (o no).
const MES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  gennaio: 1, febbraio: 2, aprile: 4, maggio: 5, giugno: 6, luglio: 7, settembre: 9, ottobre: 10, dicembre: 12,
  ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, oct: 10, nov: 11, dic: 12, jan: 1, apr: 4, aug: 8, dec: 12, gen: 1, mag: 5, giu: 6, lug: 7, set: 9, ott: 10 };
const sinAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const MESES_RE = Object.keys(MES).sort((a, b) => b.length - a.length).join('|');
const RE_FECHAS = [
  [new RegExp(`(\\d{4})-(\\d{2})-(\\d{2})`, 'g'), m => [+m[1], +m[2], +m[3]]],
  [new RegExp(`(\\d{1,2})(?:st|nd|rd|th|o)?\\s*(?:de\\s+|of\\s+)?(${MESES_RE})\\b\\.?,?\\s*(?:de\\s+|del\\s+)?(\\d{4})?`, 'g'), m => [m[3] ? +m[3] : null, MES[m[2]], +m[1]]],
  [new RegExp(`\\b(${MESES_RE})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})?`, 'g'), m => [m[3] ? +m[3] : null, MES[m[1]], +m[2]]],
  [/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g, m => [+m[3], +m[2], +m[1]]],
];
// Fechas en orden de aparición: [{ y, m, d, pos }]
function fechasDe(n) {
  const out = [];
  for (const [re, f] of RE_FECHAS) { re.lastIndex = 0; let m; while ((m = re.exec(n))) { const [y, mes, d] = f(m); if (mes >= 1 && mes <= 12 && d >= 1 && d <= 31) out.push({ y, m: mes, d, pos: m.index }); } }
  return out.sort((a, b) => a.pos - b.pos).filter((x, i, xs) => !xs.some((o, j) => j < i && Math.abs(o.pos - x.pos) < 3));
}
function horasDe(n) {
  const out = []; let m; const re = /(?:^|[^\d:.])([01]?\d|2[0-3])(?::|h)([0-5]\d)\s*(am|pm)?(?![\d])/g;
  while ((m = re.exec(n))) { let h = +m[1]; if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0; out.push({ h: String(h).padStart(2, '0') + ':' + m[2], pos: m.index }); }
  return out;
}
// Lo que sigue a una etiqueta, hasta `tope` letras o hasta la siguiente etiqueta de `otras`.
function tras(n, etiqueta, otras, tope = 90) {
  const m = etiqueta.exec(n); if (!m) return '';
  let seg = n.slice(m.index + m[0].length, m.index + m[0].length + tope);
  const o = otras && otras.exec(seg); if (o) seg = seg.slice(0, o.index);
  return seg;
}
const TIPOS_PEGADO = [
  ['hotel', /check-?in|check-?out|\bnoches?\b|\bnights?\b|habitaci|\broom\b|\bhotel\b|alojamiento|albergo|\bcamera\b|b&b/g],
  ['traslado', /trenitalia|\bitalo\b|frecciarossa|frecciargento|frecciabianca|intercity|\btren\b|\btrain\b|\btreno\b|vagon|carrozza|\bcoach\b|binario|\bplatform\b|\banden\b|\bposto\b|\bseat\b|autobus|\bbus\b|flixbus/g],
  ['entrada', /\bentradas?\b|\btickets?\b|biglietto|admission|\bmuseo\b|museum|galleri|colosse|\btour\b|visita|vatican|uffizi|acceso/g],
  ['restaurante', /\bmesa\b|table for|ristorante|restaurante|trattoria|osteria|\bcena\b|dinner|\bcomida\b|\blunch\b|party of/g],
];
const SENAL = /confirm|reserva|booking|prenot|reservation|biglietto|ticket|entrada|voucher/;
const MAL_NOMBRE = /confirm|reserva|booking|check|direcci|address|total|gracias|thank|estimad|dear|precio|price|\bcodigo\b/i;
const limpia = (s, max = 80) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s:–—-]+|[\s.,;:–—-]+$/g, '').slice(0, max);

export function leerConfirmacion(texto, ctx = {}) {
  const t = String(texto ?? '').slice(0, 20000), n = sinAcento(t).toLowerCase();
  const no = { estado: 'no', tipo: null, pre: {}, leido: [], faltan: [] };
  if (n.trim().length < 25) return no;
  const puntos = TIPOS_PEGADO.map(([k, re]) => [k, (n.match(re) || []).length]).sort((a, b) => b[1] - a[1]);
  const [tipoBase, pts] = puntos[0];
  const fechas = fechasDe(n);
  // Código: con etiqueta y con un dígito (o seis letras mayúsculas, como un PNR); no se adivina de otro modo.
  let codigo = null;
  for (const m of t.matchAll(/(?:confirmaci[oó]n|confirmation|booking|reserva|reservation|prenotazione|pnr|codice|c[oó]digo|ticket|biglietto|boleto|referencia|reference)\s*(?:n[uú]mero|number|no\.?|nº|n\.º|#|code|id|ref\.?)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{4,19})(?![A-Za-z0-9])/gi)) {
    if (/\d/.test(m[1]) || /^[A-Z]{6}$/.test(m[1])) { codigo = m[1].toUpperCase(); break; }
  }
  if (!SENAL.test(n) || (!codigo && !(fechas.length && pts >= 2)) || pts < 1) return no;
  const tipo = tipoBase, pre = {}, faltan = [], leido = [];
  const ciudades = ctx.ciudades || [];
  const dentro = f => (f && (f.y == null || f.y === ctx.anio) && f.m === ctx.mes ? f.d : null);
  const ciudadDe = s => { const x = sinAcento(s).toLowerCase(); let mejor = null; for (const c of ciudades) { const k = sinAcento(c).toLowerCase(), al = ALIAS_CIUDAD[k] || [k]; for (const a of al) { const i = x.indexOf(a); if (i >= 0 && (!mejor || i < mejor.i)) mejor = { i, c }; } } return mejor?.c || null; };
  const poner = (k, v, etiqueta) => { if (v != null && v !== '') { pre[k] = v; leido.push(etiqueta || k); } else faltan.push(etiqueta || k); };
  const fechaEn = seg => { const f = fechasDe(seg)[0]; return f ? dentro(f) : undefined; };
  const nombreEtiquetado = re => { const m = re.exec(t); return m ? limpia(m[1], 120) : ''; };
  if (tipo === 'hotel') {
    const rIn = /check-?in|fecha de entrada|llegada|arrival|arrivo/, rOut = /check-?out|fecha de salida|salida|departure|partenza/;
    let desde = fechaEn(tras(n, rIn, rOut)), hasta = fechaEn(tras(n, rOut, rIn));
    if (desde === undefined && fechas.length) desde = dentro(fechas[0]);
    if (hasta === undefined && fechas.length > 1) hasta = dentro(fechas[1]);
    const nombre = nombreEtiquetado(/^\s*(?:hotel|alojamiento|property|propiedad|accommodation|struttura|nombre del (?:hotel|alojamiento))\s*[:–-]\s*(.{3,100})$/im)
      || limpia((/\b((?:Hotel|Albergo|B&B|Residenza|Palazzo|Locanda)[ \t]+[A-ZÀ-Ý][\w'’À-ÿ.&-]*(?:[ \t]+[A-ZÀ-Ý][\w'’À-ÿ.&-]*){0,4})/.exec(t) || [])[1], 120);
    poner('nombre', nombre && !MAL_NOMBRE.test(nombre) ? nombre : '', 'nombre');
    poner('ciudad', ciudadDe(t), 'ciudad');
    poner('desde', desde, 'primera noche'); poner('hasta', hasta, 'día de salida');
    const hi = horasDe(tras(n, rIn, rOut, 120))[0], ho = horasDe(tras(n, rOut, rIn, 120))[0];
    if (hi) { pre.checkin = hi.h; leido.push('check-in'); } if (ho) { pre.checkout = ho.h; leido.push('check-out'); }
    poner('confirmacion', codigo, 'confirmación');
  } else if (tipo === 'traslado') {
    let de = '', a = '';
    const lin = t.split(/\r?\n/);
    for (const l of lin) { const p = l.split(/\s*(?:→|->|➔|➝|=>)\s*/); if (p.length === 2 && p[0].trim() && p[1].trim()) { de = limpia(p[0].replace(/^.*?:\s*/, '').replace(/\d{1,2}[:h]\d{2}/g, '')); a = limpia(p[1].replace(/\d{1,2}[:h]\d{2}.*$/, '').replace(/\d{1,2}[:h]\d{2}/g, '')); break; } }
    if (!de) de = nombreEtiquetado(/^\s*(?:origen|origin|from|da|partenza|salida desde)\s*:\s*(.{2,60}?)\s*(?=(?:destino|destination|to|arrivo|llegada a)\s*:|$)/im); // «Origen: X Destino: Y» en un renglón: el origen se corta antes de «Destino:»
    if (!a) a = nombreEtiquetado(/(?:^|[ \t])(?:destino|destination|to|arrivo|llegada a)\s*:\s*(.{2,60})$/im);
    if (!de || !a) { const m = /\b(?:de|from|da)\s+([A-ZÀ-Ý][^\n,.]{1,40}?)\s+(?:a|to|per|hasta)\s+([A-ZÀ-Ý][^\n,.]{1,40}?)(?=[,.\n]|\s+(?:el|on|il|the)\b|\s+\d|$)/.exec(t); if (m) { de = de || limpia(m[1]); a = a || limpia(m[2]); } }
    const cde = ciudadDe(de), ca = ciudadDe(a);
    poner('de', cde || de, 'origen'); poner('a', ca || a, 'destino');
    if (cde && de && de !== cde) pre.estacion_sale = de; if (ca && a && a !== ca) pre.estacion_llega = a;
    poner('d', fechas.length ? dentro(fechas[0]) : null, 'día');
    const rS = /salida|sale|departure|depart|partenza|partida/, rL = /llegada|llega|arrival|arrive|arrivo/;
    const hs = horasDe(tras(n, rS, rL, 60))[0] || horasDe(n)[0], hl = horasDe(tras(n, rL, rS, 60))[0] || (horasDe(n)[1]);
    if (hs) { pre.sale = hs.h; leido.push('sale'); } else faltan.push('hora de salida');
    if (hl && (!hs || hl.h !== hs.h)) { pre.llega = hl.h; leido.push('llega'); }
    const med = /\b(Frecciarossa|Frecciargento|Frecciabianca|Italo|Intercity|Regionale Veloce|Regionale|FlixBus)\b\s*(\d{2,5})?/i.exec(t);
    if (med) { pre.medio = limpia(med[1] + (med[2] ? ' ' + med[2] : ''), 60); leido.push('medio'); }
    if (codigo) { pre.boleto = codigo; leido.push('boleto'); } else faltan.push('boleto');
  } else {
    const nombre = nombreEtiquetado(/^\s*(?:evento|actividad|experiencia|atraccion|atracción|museo|tour|restaurante|ristorante|lugar|venue|activity|event|attraction|restaurant)\s*[:–-]\s*(.{3,100})$/im)
      || limpia((/\b((?:Museo|Galleria|Museum|Gallery|Restaurante|Ristorante|Trattoria|Osteria|Basilica|Colosseo|Musei)[ \t]+[A-ZÀ-Ý][\w'’À-ÿ.&-]*(?:[ \t]+(?:(?:de|di|del|dell'|della|and|e)[ \t]+)?[A-ZÀ-Ý][\w'’À-ÿ.&-]*){0,4})/.exec(t) || [])[1], 120);
    poner('txt', nombre && !MAL_NOMBRE.test(nombre) ? nombre : '', 'qué es');
    poner('d', fechas.length ? dentro(fechas[0]) : null, 'día');
    const h = horasDe(n)[0]; if (h) { pre.h = h.h; leido.push('hora'); } else faltan.push('hora');
    if (codigo) { pre.reservado = codigo; leido.push('confirmación'); } else faltan.push('confirmación');
  }
  // Una fecha leída pero fuera del mes del viaje se avisa por su nombre, no se pone.
  const fuera = fechas.length > 0 && fechas.every(f => dentro(f) == null);
  if (fuera) faltan.push('fecha dentro del viaje');
  const clave = tipo === 'hotel' ? ['nombre', 'desde', 'hasta'] : tipo === 'traslado' ? ['d', 'de', 'a'] : ['txt', 'd'];
  return { estado: clave.every(k => pre[k] != null && pre[k] !== '') ? 'ok' : 'parcial', tipo: tipo === 'restaurante' ? 'entrada' : tipo, subtipo: tipo, pre, leido, faltan: [...new Set(faltan)] };
}

/** Entrada «Pegar una confirmación»: siempre disponible, aunque no haya nada por confirmar. El texto se lee en el aparato y no se guarda. */
export function pegarHTML() {
  return `<details class="avanzado pegar" id="d-pegar"><summary>${tr('Paste a booking confirmation', 'Pegar una confirmación de reserva')}</summary>
    <p class="tenue">${tr('Copy the text of a hotel, train or ticket email and paste it here. The app reads it on your phone, fills in the booking and shows it to you to check. Nothing is saved until you press Save, and the text is not sent anywhere.', 'Copia el texto de un correo de hotel, tren o entrada y pégalo aquí. La app lo lee en tu teléfono, llena la reserva y te la muestra para que la revises. No se guarda nada hasta que toques Guardar, y el texto no se manda a ningún lado.')}</p>
    <label>${tr('Confirmation text', 'Texto de la confirmación')}<textarea id="pegar-texto" rows="6" maxlength="20000" autocomplete="off" spellcheck="false"></textarea></label>
    <p id="pegar-msg" class="tenue" role="status"></p>
    <div class="acc"><button type="button" class="prim" data-pegar="leer">${tr('Read it', 'Leer')}</button></div></details>`;
}
