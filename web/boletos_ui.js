// Interfaz de boletos del día. Independiente de app.js: se monta con montarBoletos(contenedor, { usuario_id, d }).
import { tr } from './reglas.js';
import { abrirBoletos, guardarBoleto, listarBoletos, abrirBoleto, borrarBoleto, estaGuardado, pedirPersistencia, usuarioActual, TIPOS } from './offline/boletos.js';

export const esc = s => String(s ?? '').replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
const ACEPTA = TIPOS.join(',');
// La app le da su cuadro de confirmación (con el idioma y el estilo de la app); sin él se usa el del navegador.
let confirmador = null;
export const ponerConfirmador = f => { confirmador = typeof f === 'function' ? f : null; };
// El almacén de boletos contesta en español; con la app en inglés el motivo también se dice en inglés.
const ERRORES_EN = [[/dañado/, 'The file is damaged, or it is not a PDF or an image. Download it again and choose it once more.'], [/^Tipo no permitido/, 'File type not allowed. Only PDF, PNG, JPEG or WebP.'], [/15 MB/, 'The file is larger than 15 MB.'], [/vacío/, 'The file is empty.'],
  [/No hay espacio/, 'There is no space left on this phone to save the ticket.'], [/^No se pudo guardar/, 'The ticket could not be saved. Try again.']];
export const textoErrorBoleto = m => tr((ERRORES_EN.find(([r]) => r.test(String(m))) || [0, 'The ticket could not be saved. Try again.'])[1], String(m));
const mb = b => (b / 1048576).toFixed(b < 1048576 ? 2 : 1);

// items: [{reserva_id, titulo, guardado:bool, bytes?, tipo?}]. Pura: devuelve HTML escapado.
// indice: lista única de Documentos de viaje (cada fila lleva su detalle con el código de reserva, aparte del archivo). Sin indice, es la lista del día de siempre.
export function boletosHTML({ items = [], aviso = false, error = '', capture = false, indice = false } = {}) {
  const entrada = it => `<input type="file" accept="${esc(ACEPTA)}"${capture ? ' capture="environment"' : ''} data-bol-archivo="${esc(it.reserva_id)}" data-bol-titulo="${esc(it.titulo || '')}"${it.d != null ? ` data-bol-d="${esc(it.d)}"` : ''}${it.codigo !== undefined ? ` data-bol-codigo="${esc(it.codigo)}"` : ''}>`;
  const fila = it => `<li class="bol-item" data-reserva="${esc(it.reserva_id)}">
    <div class="bol-tit">${esc(it.titulo || it.reserva_id)}</div>${it.detalle ? `<div class="bol-det">${esc(it.detalle)}</div>` : ''}
    ${it.huerfano ? `<div class="bol-huerfano" role="status">${esc(tr('This booking is no longer in your trip. The file is still on this phone: remove it if you do not need it.', 'Esta reserva ya no está en tu viaje. El archivo sigue en este teléfono: quítalo si ya no lo necesitas.'))}</div>` : ''}
    ${it.guardado
      ? `<div class="bol-ok">${esc(tr('Saved on this phone', 'Guardado en este teléfono'))}${it.bytes ? ` · ${esc(mb(it.bytes))} MB` : ''}</div>
         <button type="button" class="prim bol-abrir" data-bol-abrir="${esc(it.reserva_id)}">${esc(tr('Open ticket', 'Abrir boleto'))}</button>${it.huerfano ? '' : `
         <label class="bol-guardar bol-reemplazar">${esc(tr('Replace file', 'Reemplazar archivo'))}${entrada(it)}</label>`}
         <button type="button" class="liga bol-borrar" data-bol-borrar="${esc(it.reserva_id)}">${esc(tr('Remove from this phone', 'Quitar de este teléfono'))}</button>`
      : `<div class="bol-no">${esc(indice ? (it.sinReserva ? tr('Not booked yet', 'Todavía sin reservar') : it.sinArchivo ? tr('No file', 'Sin archivo') : tr('Not saved here', 'No guardado aquí')) : tr('Not saved on this phone', 'No guardado en este teléfono'))}</div>
         <label class="bol-guardar">${esc(tr('Save ticket on this phone', 'Guardar boleto en este teléfono'))}${entrada(it)}</label>`}
  </li>`;
  return `<section class="bol" aria-label="${esc(tr('Tickets', 'Boletos'))}">
    ${indice ? '' : `<h3>${esc(tr('Tickets for offline use', 'Boletos sin señal'))}</h3>`}
    ${aviso ? `<p class="bol-aviso" role="status">${esc(tr('This phone may delete saved tickets if storage runs low. On iPhone, add the app to the Home Screen so Safari keeps them.', 'Este teléfono podría borrar los boletos si falta espacio. En iPhone, agrega la app a la pantalla de inicio para que Safari los conserve.'))}</p>` : ''}
    ${error ? `<p class="bol-error" role="alert">${esc(error)}</p>` : ''}
    ${items.length ? `<ul class="bol-lista">${items.map(fila).join('')}</ul>` : `<p class="bol-vacio">${esc(indice ? tr('No files saved on this phone yet.', 'Todavía no hay archivos guardados en este teléfono.') : tr('No bookings with tickets for this day.', 'No hay reservas con boleto este día.'))}</p>`}
  </section>`;
}

function visor(url, tipo, titulo) {
  const v = document.createElement('div'); v.className = 'bol-visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', titulo);
  const cierra = document.createElement('button'); cierra.type = 'button'; cierra.className = 'prim bol-cerrar'; cierra.textContent = tr('Close', 'Cerrar');
  const cuerpo = tipo === 'application/pdf' ? Object.assign(document.createElement('iframe'), { src: url, title: titulo }) : Object.assign(document.createElement('img'), { src: url, alt: titulo });
  cuerpo.className = 'bol-cuerpo';
  if (tipo !== 'application/pdf') cuerpo.onerror = () => { const p = document.createElement('p'); p.className = 'bol-error'; p.setAttribute('role', 'alert'); p.textContent = tr('This file cannot be opened: it is damaged. Close and use “Replace file”.', 'Este archivo no se puede abrir: está dañado. Cierra y usa «Reemplazar archivo».'); cuerpo.replaceWith(p); }; // archivos guardados antes de que se revisara el contenido
  const salir = () => { v.remove(); document.removeEventListener('keydown', tecla); document.body.classList.remove('bol-abierto'); };
  const tecla = e => { if (e.key === 'Escape') salir(); };
  cierra.onclick = salir; document.addEventListener('keydown', tecla);
  v.append(cierra, cuerpo); document.body.append(v); document.body.classList.add('bol-abierto'); cierra.focus();
}

// reservas: opcional, [{id, titulo}] del día; si falta, solo se listan los ya guardados. solo: id de una reserva; muestra únicamente esa.
// indice: modo Documentos de viaje (reservas es la lista completa del viaje; huerfanos: llaves de archivos cuya reserva ya no existe).
export async function montarBoletos(cont, { usuario_id, d, reservas = [], solo = null, indice = false, huerfanos = new Set() } = {}) {
  await abrirBoletos(usuario_id);
  const yo = String(usuario_id), vigente = () => usuarioActual() === yo; // otra cuenta tomó el módulo: este contenedor ya no opera
  let avisado = false, error = '', pers = null;
  const pintar = async () => {
    if (!vigente()) return;
    const guardados = await listarBoletos({ d }), mapa = new Map(guardados.map(g => [g.reserva_id, g]));
    const items = reservas.map(r => ({ reserva_id: String(r.id), titulo: r.titulo, guardado: false, detalle: r.detalle, d: r.d, sinArchivo: !!r.sinArchivo, sinReserva: !!r.sinReserva, codigo: r.codigo }));
    for (const it of items) { const g = mapa.get(it.reserva_id); if (g && await estaGuardado(it.reserva_id)) Object.assign(it, { guardado: true, bytes: g.bytes, tipo: g.tipo }); mapa.delete(it.reserva_id); }
    for (const g of mapa.values()) items.push({ reserva_id: g.reserva_id, titulo: g.titulo, guardado: true, bytes: g.bytes, tipo: g.tipo, huerfano: indice && huerfanos.has(String(g.reserva_id)) });
    if (solo != null) for (let i = items.length - 1; i >= 0; i--) if (items[i].reserva_id !== String(solo)) items.splice(i, 1); // desde la ficha de una actividad solo se ve su boleto
    if (!vigente()) return; // cambió de cuenta mientras se leía: no se pinta nada ajeno
    cont.innerHTML = boletosHTML({ items, aviso: pers && !pers.persistente && !yaAvisado(), error, indice });
    if (pers && !pers.persistente && !yaAvisado()) marcaAvisado();
  };
  cont.onchange = async e => {
    const i = e.target.closest?.('[data-bol-archivo]'); if (!i || !i.files[0] || !vigente()) return;
    error = '';
    try { await guardarBoleto({ reserva_id: i.dataset.bolArchivo, d: i.dataset.bolD !== undefined ? +i.dataset.bolD : d, titulo: i.dataset.bolTitulo, archivo: i.files[0], tipo: i.files[0].type, codigo: i.dataset.bolCodigo }); pers = await pedirPersistencia(); }
    catch (x) { error = x.name === 'CuentaCambio' ? '' : textoErrorBoleto(x.message); }
    await pintar();
  };
  cont.onclick = async e => {
    if (!vigente()) return;
    const a = e.target.closest?.('[data-bol-abrir]'), b = e.target.closest?.('[data-bol-borrar]');
    if (a) { const id = a.dataset.bolAbrir, url = await abrirBoleto(id), g = (await listarBoletos({})).find(x => x.reserva_id === id); if (url && g && vigente()) visor(url, g.tipo, g.titulo || id); }
    if (b) {
      // Es la única copia (vive solo en este teléfono): se pide confirmación dicha en palabras antes de quitarla.
      const msg = tr('This is the only copy of the ticket: it lives only on this phone. Remove it?', 'Es la única copia del boleto: está solo en este teléfono. ¿Quitarlo?'), si = tr('Remove', 'Quitar');
      const ok = confirmador ? await confirmador(msg, si) : globalThis.confirm?.(msg) !== false;
      if (!ok || !vigente()) return;
      await borrarBoleto(b.dataset.bolBorrar); await pintar();
    }
  };
  pers = await pedirPersistencia(); await pintar();
}
const CLAVE = 'insieme-boletos-aviso';
const yaAvisado = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };
const marcaAvisado = () => { try { localStorage.setItem(CLAVE, '1'); } catch { } };
