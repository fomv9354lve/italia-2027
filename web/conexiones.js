// «Conexiones» en Más (A1 del contrato 9-dic): una credencial por integración y por persona, emitida, listada y revocada
// solo con RPC (emitir_credencial, mis_credenciales, revocar_credencial). El secreto se muestra UNA vez para copiarlo;
// no se guarda en localStorage ni en la copia de tablas. Solo el calendario lleva el secreto en la liga (?t=, de solo
// lectura); las demás integraciones lo mandan por cabecera (Authorization: Bearer …; OwnTracks: contraseña de Basic auth).
import { tr, fechaTxt } from './reglas.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ALCANCES = ['calendario', 'posicion', 'pagos', 'reservas', 'compartir', 'agente'];
const RUTA = { calendario: 'ingest/calendario', posicion: 'ingest/ubicacion', pagos: 'ingest/pago', reservas: 'ingest/reserva', compartir: 'ingest/compartir', agente: 'agente/correo' };

/** Liga de la integración. Solo el calendario lleva el secreto (?t=); las demás, el endpoint sin secreto. */
export function ligaDe(alcance, secreto, base) {
  if (!RUTA[alcance]) return '';
  const u = `${String(base || '').replace(/\/+$/, '')}/functions/v1/${RUTA[alcance]}`;
  return alcance === 'calendario' && secreto ? `${u}?t=${encodeURIComponent(secreto)}` : u;
}

const NOMBRE = () => ({
  calendario: [tr('Calendar (read only)', 'Calendario (solo lectura)'), tr('Subscribe from Google or Apple Calendar. This link can only read the plan.', 'Suscríbete desde Google o Apple Calendar. Esta liga solo puede leer el plan.')],
  posicion: [tr('Location in the background (OwnTracks)', 'Ubicación en segundo plano (OwnTracks)'), tr('Only while “My location” is on. It clears itself after 2 hours.', 'Solo mientras «Mi ubicación» esté prendido. Se borra sola a las 2 horas.')],
  pagos: [tr('Bank alerts', 'Avisos del banco'), tr('Gmail script or MacroDroid. Only amount, currency and merchant.', 'Script de Gmail o MacroDroid. Solo monto, moneda y comercio.')],
  reservas: [tr('Booking confirmations', 'Confirmaciones de reservas'), tr('Gmail script: hotel, train and restaurant emails you forward.', 'Script de Gmail: correos de hotel, tren y restaurante que reenvías.')],
  compartir: [tr('Share to the app', 'Compartir a la app'), tr('From the share menu of your phone (Shortcuts).', 'Desde el menú de compartir del teléfono (Atajos).')],
  agente: [tr('Assistant mail', 'Correo al asistente'), tr('Gmail script that hands the assistant an email you pick.', 'Script de Gmail que le pasa al asistente un correo que eliges.')],
});

function ayuda(alcance, secreto, base) {
  const liga = ligaDe(alcance, secreto, base);
  const campo = (et, v) => `<label class="copiar"><span>${et}</span><span class="fila-copiar"><input readonly value="${esc(v)}"><button type="button" data-copiar>${tr('Copy', 'Copiar')}</button></span></label>`;
  if (alcance === 'calendario') return campo(tr('Calendar link', 'Liga del calendario'), liga);
  const cab = `<p class="tenue">${tr('Header to send', 'Cabecera que hay que mandar')}: <code>Authorization: Bearer ${tr('&lt;secret&gt;', '&lt;secreto&gt;')}</code> ${tr('(or', '(o')} <code>x-insieme-credencial</code>). ${tr('Never put the secret in the URL.', 'Nunca pongas el secreto en la liga.')}</p>`;
  const extra = alcance === 'posicion'
    ? `<p class="tenue">${tr('OwnTracks: Mode HTTP, paste the URL; in Authentication, any user name and the secret as the password.', 'OwnTracks: modo HTTP, pega la URL; en Autenticación, cualquier usuario y el secreto como contraseña.')}</p>`
    : `<p class="tenue">${tr('Apps Script: in UrlFetchApp, headers: { Authorization: "Bearer " + SECRET }.', 'Apps Script: en UrlFetchApp, headers: { Authorization: "Bearer " + SECRETO }.')}</p>`;
  return campo('URL', liga) + campo(tr('Secret', 'Secreto'), secreto) + cab + extra;
}

/**
 * lista: filas de mis_credenciales() ({alcance, nombre, pista, creada, usada, revocada}); nuevo: {alcance, secreto} recién
 * emitido (solo en memoria, se borra al repintar fuera de Más); base: SUPABASE_URL. estado: 'cargando' | 'sin_red' | null.
 */
export function conexionesHTML({ lista = [], nuevo = null, base = '', estado = null } = {}) {
  const activa = a => (lista || []).find(c => c.alcance === a && !c.revocada) || null;
  const filas = ALCANCES.map(a => {
    const c = activa(a), [t, d] = NOMBRE()[a];
    const est = c ? `${tr('Active', 'Activa')} ····${esc(c.pista || '')}${c.creada ? ` · ${tr('created', 'creada')} ${esc(fechaTxt(String(c.creada).slice(0, 10)))}` : ''}${c.usada ? ` · ${tr('last used', 'último uso')} ${esc(fechaTxt(String(c.usada).slice(0, 10)))}` : ` · ${tr('not used yet', 'sin usar todavía')}`}` : tr('Not set up', 'Sin conectar');
    const sec = nuevo?.alcance === a && nuevo.secreto ? `<div class="secreto" role="status"><b>${tr('Copy it now: it is shown only once.', 'Cópialo ahora: solo se muestra una vez.')}</b>${ayuda(a, nuevo.secreto, base)}<p class="tenue">${tr('If you lose it, create a new one; the old one stops working.', 'Si lo pierdes, crea otro; el anterior deja de servir.')}</p></div>` : '';
    return `<div class="conexion" data-alcance="${esc(a)}"><div class="x"><b>${t}</b><small>${d}</small><small class="estado-cred">${est}</small></div>
      <div class="acc"><button type="button" data-cred="emitir" data-alcance="${esc(a)}">${c ? tr('New secret', 'Secreto nuevo') : tr('Connect', 'Conectar')}</button>${c ? `<button type="button" class="liga peligro" data-cred="revocar" data-alcance="${esc(a)}">${tr('Revoke', 'Revocar')}</button>` : ''}</div>${sec}</div>`;
  }).join('');
  const nota = estado === 'sin_red' ? `<p class="tenue">${tr('Needs a connection to list or create secrets.', 'Hace falta señal para ver o crear secretos.')}</p>` : estado === 'cargando' ? `<p class="tenue" role="status">${tr('Loading…', 'Cargando…')}</p>` : '';
  return `<p class="tenue">${tr('Each connection has its own secret, only yours. Revoking one does not touch the others.', 'Cada conexión tiene su propio secreto, solo tuyo. Revocar una no toca las demás.')}</p>${nota}${filas}`;
}
