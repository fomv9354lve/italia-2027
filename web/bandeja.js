// Bandeja «Por confirmar» (E, servidor ronda 5): lo que el servidor NO escribió solo (pagos dudosos, reservas
// incompletas, posibles duplicados, reingresos). Fuente: public.por_confirmar con estado 'pendiente' (tiempo real).
// Fila: { id, tipo: 'pago'|'reserva'|'posible_duplicado'|'reingreso', rol, motivo, recorte, propuesta, ref_tabla, ref_id, creado }.
// Se resuelve con rpc('resolver_por_confirmar', { p_id, p_decision: 'confirmar'|'descartar', p_datos }); datosDe() arma p_datos
// con lo que la persona corrigió (pago: monto y moneda; reserva: fecha, hora y código). Sin nombres: los pone app.js.
import { tr, fechaTxt } from './reglas.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MONEDAS = ['EUR', 'USD', 'MXN', 'CAD'];
const TIPO = () => ({ pago: tr('Payment', 'Pago'), reserva: tr('Booking', 'Reserva'), posible_duplicado: tr('Possible duplicate', 'Posible duplicado'), reingreso: tr('Came back', 'Volvió a llegar') });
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
  const filas = f ? MOSTRAR.filter(k => f[k] != null && f[k] !== '').map(k => `<dt>${esc(ETQ_CAMPO()[k] || k)}</dt><dd>${esc(f[k])}</dd>`).join('') : '';
  return `<div class="pc-reg"><small>${titulo}</small>${filas ? `<dl>${filas}</dl>` : `<p class="tenue">${tr('No details', 'Sin detalles')}</p>`}</div>`;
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
      cuerpo = `${p.fila ? registro(fi, tr('What arrived', 'Lo que llegó')) : ''}<div class="pc-campos pc-reserva">
        <label>${tr('Type', 'Tipo')}<select name="tabla">${TABLAS().map(([k, e]) => `<option value="${k}" ${k === t ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        ${campo('texto', tr('What / hotel', 'Qué / hotel'), 'text', fi.txt ?? fi.nombre, 'maxlength="120"')}
        ${campo('de', tr('From', 'De'), 'text', fi.de, 'maxlength="80"')}${campo('a', tr('To', 'A'), 'text', fi.a, 'maxlength="80"')}${campo('ciudad', tr('Hotel city', 'Ciudad del hotel'), 'text', fi.ciudad, 'maxlength="80"')}
        ${campo('d', tr('Day', 'Día'), 'number', fi[c.d], 'inputmode="numeric" min="1" max="31"')}${campo('hasta', tr('Check-out day', 'Día de salida'), 'number', fi.hasta, 'inputmode="numeric" min="1" max="31"')}
        ${campo('h', tr('Time', 'Hora'), 'time', fi[c.h])}${campo('codigo', tr('Code', 'Código'), 'text', fi[c.codigo], 'maxlength="120"')}</div>`;
      si = tr('Save booking', 'Guardar reserva');
    } else if (x.tipo === 'posible_duplicado') {
      cuerpo = `<div class="pc-lado">${registro(p.fila || p, tr('New', 'Nuevo'))}${registro(buscar(x.ref_tabla, x.ref_id), tr('Already there', 'Ya estaba'))}</div>`;
      si = tr('Duplicate: remove the old one', 'Es duplicado: quitar el anterior'); no = tr('They are different', 'Son distintos');
    } else if (x.tipo === 'reingreso') {
      cuerpo = registro(buscar(x.ref_tabla, x.ref_id) || p.fila || p, tr('Removed record', 'Registro quitado'));
      si = tr('Bring it back', 'Restaurarlo'); no = tr('Leave it removed', 'Dejarlo quitado');
    }
    return `<div class="hall bandeja-item" data-pc="${esc(x.id)}" data-tipo="${esc(x.tipo)}"><div class="x"><small>${esc(TIPO()[x.tipo] || x.tipo)}${x.creado ? ` · ${esc(fechaTxt(String(x.creado).slice(0, 10)))}` : ''}</small>
      <b>${esc(x.motivo || '')}</b>${x.recorte ? `<q class="pc-recorte">${esc(x.recorte)}</q>` : ''}${cuerpo}</div>
      <div class="acc"><button type="button" class="prim" data-bandeja="${esc(x.id)}" data-accion="confirmar">${si}</button><button type="button" class="liga" data-bandeja="${esc(x.id)}" data-accion="descartar">${no}</button></div></div>`;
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
