// Interfaz de boletos del día. Independiente de app.js: se monta con montarBoletos(contenedor, { usuario_id, d }).
import { tr } from './reglas.js';
import { abrirBoletos, guardarBoleto, listarBoletos, abrirBoleto, borrarBoleto, estaGuardado, pedirPersistencia, usuarioActual, TIPOS } from './offline/boletos.js';

export const esc = s => String(s ?? '').replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
const ACEPTA = TIPOS.join(',');
const mb = b => (b / 1048576).toFixed(b < 1048576 ? 2 : 1);

// items: [{reserva_id, titulo, guardado:bool, bytes?, tipo?}]. Pura: devuelve HTML escapado.
export function boletosHTML({ items = [], aviso = false, error = '', capture = false } = {}) {
  const fila = it => `<li class="bol-item" data-reserva="${esc(it.reserva_id)}">
    <div class="bol-tit">${esc(it.titulo || it.reserva_id)}</div>
    ${it.guardado
      ? `<div class="bol-ok">${esc(tr('Saved on this phone', 'Guardado en este teléfono'))}${it.bytes ? ` · ${esc(mb(it.bytes))} MB` : ''}</div>
         <button type="button" class="prim bol-abrir" data-bol-abrir="${esc(it.reserva_id)}">${esc(tr('Open ticket', 'Abrir boleto'))}</button>
         <button type="button" class="liga bol-borrar" data-bol-borrar="${esc(it.reserva_id)}">${esc(tr('Remove from this phone', 'Quitar de este teléfono'))}</button>`
      : `<div class="bol-no">${esc(tr('Not saved on this phone', 'No guardado en este teléfono'))}</div>
         <label class="bol-guardar">${esc(tr('Save ticket on this phone', 'Guardar boleto en este teléfono'))}
           <input type="file" accept="${esc(ACEPTA)}"${capture ? ' capture="environment"' : ''} data-bol-archivo="${esc(it.reserva_id)}" data-bol-titulo="${esc(it.titulo || '')}"></label>`}
  </li>`;
  return `<section class="bol" aria-label="${esc(tr('Tickets', 'Boletos'))}">
    <h3>${esc(tr('Tickets for offline use', 'Boletos sin señal'))}</h3>
    ${aviso ? `<p class="bol-aviso" role="status">${esc(tr('This phone may delete saved tickets if storage runs low. On iPhone, add the app to the Home Screen so Safari keeps them.', 'Este teléfono podría borrar los boletos si falta espacio. En iPhone, agrega la app a la pantalla de inicio para que Safari los conserve.'))}</p>` : ''}
    ${error ? `<p class="bol-error" role="alert">${esc(error)}</p>` : ''}
    ${items.length ? `<ul class="bol-lista">${items.map(fila).join('')}</ul>` : `<p class="bol-vacio">${esc(tr('No bookings with tickets for this day.', 'No hay reservas con boleto este día.'))}</p>`}
  </section>`;
}

function visor(url, tipo, titulo) {
  const v = document.createElement('div'); v.className = 'bol-visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', titulo);
  const cierra = document.createElement('button'); cierra.type = 'button'; cierra.className = 'prim bol-cerrar'; cierra.textContent = tr('Close', 'Cerrar');
  const cuerpo = tipo === 'application/pdf' ? Object.assign(document.createElement('iframe'), { src: url, title: titulo }) : Object.assign(document.createElement('img'), { src: url, alt: titulo });
  cuerpo.className = 'bol-cuerpo';
  const salir = () => { v.remove(); document.removeEventListener('keydown', tecla); document.body.classList.remove('bol-abierto'); };
  const tecla = e => { if (e.key === 'Escape') salir(); };
  cierra.onclick = salir; document.addEventListener('keydown', tecla);
  v.append(cierra, cuerpo); document.body.append(v); document.body.classList.add('bol-abierto'); cierra.focus();
}

// reservas: opcional, [{id, titulo}] del día; si falta, solo se listan los ya guardados.
export async function montarBoletos(cont, { usuario_id, d, reservas = [] } = {}) {
  await abrirBoletos(usuario_id);
  const yo = String(usuario_id), vigente = () => usuarioActual() === yo; // otra cuenta tomó el módulo: este contenedor ya no opera
  let avisado = false, error = '', pers = null;
  const pintar = async () => {
    if (!vigente()) return;
    const guardados = await listarBoletos({ d }), mapa = new Map(guardados.map(g => [g.reserva_id, g]));
    const items = reservas.map(r => ({ reserva_id: String(r.id), titulo: r.titulo, guardado: false }));
    for (const it of items) { const g = mapa.get(it.reserva_id); if (g && await estaGuardado(it.reserva_id)) Object.assign(it, { guardado: true, bytes: g.bytes, tipo: g.tipo }); mapa.delete(it.reserva_id); }
    for (const g of mapa.values()) items.push({ reserva_id: g.reserva_id, titulo: g.titulo, guardado: true, bytes: g.bytes, tipo: g.tipo });
    if (!vigente()) return; // cambió de cuenta mientras se leía: no se pinta nada ajeno
    cont.innerHTML = boletosHTML({ items, aviso: pers && !pers.persistente && !yaAvisado(), error });
    if (pers && !pers.persistente && !yaAvisado()) marcaAvisado();
  };
  cont.onchange = async e => {
    const i = e.target.closest?.('[data-bol-archivo]'); if (!i || !i.files[0] || !vigente()) return;
    error = '';
    try { await guardarBoleto({ reserva_id: i.dataset.bolArchivo, d, titulo: i.dataset.bolTitulo, archivo: i.files[0], tipo: i.files[0].type }); pers = await pedirPersistencia(); }
    catch (x) { error = x.name === 'CuentaCambio' ? '' : x.message; }
    await pintar();
  };
  cont.onclick = async e => {
    if (!vigente()) return;
    const a = e.target.closest?.('[data-bol-abrir]'), b = e.target.closest?.('[data-bol-borrar]');
    if (a) { const id = a.dataset.bolAbrir, url = await abrirBoleto(id), g = (await listarBoletos({})).find(x => x.reserva_id === id); if (url && g && vigente()) visor(url, g.tipo, g.titulo || id); }
    if (b) { await borrarBoleto(b.dataset.bolBorrar); await pintar(); }
  };
  pers = await pedirPersistencia(); await pintar();
}
const CLAVE = 'insieme-boletos-aviso';
const yaAvisado = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };
const marcaAvisado = () => { try { localStorage.setItem(CLAVE, '1'); } catch { } };
