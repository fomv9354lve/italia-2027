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
  // Reservas: el código listo del paso 1 ya trae todo; aquí solo la liga y el secreto, sin jerga.
  if (alcance === 'reservas') return campo('URL', liga) + campo(tr('Secret', 'Secreto'), secreto);
  const cab = `<p class="tenue">${tr('Header to send', 'Cabecera que hay que mandar')}: <code>Authorization: Bearer ${tr('&lt;secret&gt;', '&lt;secreto&gt;')}</code> ${tr('(or', '(o')} <code>x-insieme-credencial</code>). ${tr('Never put the secret in the URL.', 'Nunca pongas el secreto en la liga.')}</p>`;
  const extra = alcance === 'posicion'
    ? `<p class="tenue">${tr('OwnTracks: Mode HTTP, paste the URL; in Authentication, any user name and the secret as the password.', 'OwnTracks: modo HTTP, pega la URL; en Autenticación, cualquier usuario y el secreto como contraseña.')}</p>`
    : `<p class="tenue">${tr('Apps Script: in UrlFetchApp, headers: { Authorization: "Bearer " + SECRET }.', 'Apps Script: en UrlFetchApp, headers: { Authorization: "Bearer " + SECRETO }.')}</p>`;
  return campo('URL', liga) + campo(tr('Secret', 'Secreto'), secreto) + cab + extra;
}

/** Código listo para pegar en Apps Script: una función `configurar` con la liga y el secreto, más el cuerpo del script (web/gmail_reservas.gs.txt). */
export function codigoListo(liga, secreto, cuerpo) {
  const cab = `// Insieme: pega todo esto en un proyecto nuevo de Apps Script y ejecuta «configurar» una sola vez.
// Después de ejecutarla puedes borrar el secreto de aquí abajo: ya quedó guardado en el proyecto.
function configurar() {
  PropertiesService.getScriptProperties().setProperties({ RESERVAS: ${JSON.stringify(String(liga))}, SECRETO_RESERVAS: ${JSON.stringify(String(secreto))} });
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'reservasNuevas') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('reservasNuevas').timeBased().everyMinutes(10).create();
}

`;
  return cab + String(cuerpo ?? '');
}

/** Resultado de «Probar conexión»: solo con lo que ya hay (la fecha del último uso de la credencial de reservas). Texto plano. */
export function pasoPrueba(lista = []) {
  const c = (lista || []).find(x => x.alcance === 'reservas' && !x.revocada);
  if (!c) return tr('There is no connection yet. Do step 1 first.', 'Todavía no hay conexión. Haz primero el paso 1.');
  if (c.usada) return tr(`It works: the last email arrived on ${fechaTxt(c.usada)}.`, `Funciona: el último correo llegó el ${fechaTxt(c.usada)}.`);
  return tr('Nothing has arrived yet. The script checks your mail every 10 minutes. Wait a bit and try again; if more than half an hour has passed, check step 2.', 'Todavía no llega nada. El script revisa tu correo cada 10 minutos. Espera un poco y vuelve a probar; si ya pasó más de media hora, revisa el paso 2.');
}

// Aviso que se muestra antes de crear un secreto (LED-272): qué va a pasar, y si ya había uno, que deja de servir.
const avisoEmitir = (nombre, hay, alcance) => tr(
  `A secret will be created for “${nombre}”. It works like a password: ${alcance === 'calendario' ? 'whoever has it can read the plan of your trip, but not change it' : 'whoever has it can send things to your trip through this connection'}. It is shown only once, so copy it and keep it.${hay ? ' The current one stops working.' : ''}`,
  `Se va a crear un secreto para «${nombre}». Funciona como una contraseña: ${alcance === 'calendario' ? 'quien lo tenga puede leer el plan de tu viaje, pero no cambiarlo' : 'quien lo tenga puede mandar cosas a tu viaje por esta conexión'}. Se muestra una sola vez, así que cópialo y guárdalo.${hay ? ' El actual deja de servir.' : ''}`);

function guiaReservas({ activa, nuevo, prueba, abierta }) {
  const conNuevo = nuevo?.alcance === 'reservas' && nuevo.secreto;
  const p1 = conNuevo
    ? `<p>${tr('This code already has your link and your secret inside.', 'Este código ya trae adentro tu liga y tu secreto.')}</p><button type="button" class="prim" data-copiar-codigo>${tr('Copy the code', 'Copiar el código')}</button><small class="tenue" role="status" id="codigo-msg"></small>`
    : activa ? `<p class="tenue">${tr('Your secret was created and cannot be shown again. If you already pasted the code, you are done. If not, tap “New secret” above to get the code again.', 'Tu secreto ya se creó y no se vuelve a mostrar. Si ya pegaste el código, ya está. Si no, toca «Secreto nuevo» arriba para volver a tener el código.')}</p>`
      : `<p class="tenue">${tr('First tap “Connect” above. The code, ready to copy, will appear here.', 'Primero toca «Conectar», arriba. Aquí aparecerá el código listo para copiar.')}</p>`;
  const pasos = [tr('Open script.google.com with your Gmail account and tap “New project”.', 'Abre script.google.com con tu cuenta de Gmail y toca «Proyecto nuevo».'),
    tr('Delete what the editor shows and paste the code you copied.', 'Borra lo que muestra el editor y pega el código que copiaste.'),
    tr('Tap the save icon. At the top, pick “configurar” in the function list and tap “Run”.', 'Toca el icono de guardar. Arriba, elige «configurar» en la lista de funciones y toca «Ejecutar».'),
    tr('Google asks for permission to read your mail and use the internet. Accept: it is your own script. If it warns that the app is not verified, tap “Advanced” and then “Go to project”.', 'Google pide permiso para leer tu correo y usar internet. Acepta: es tu propio script. Si avisa que la app no está verificada, toca «Configuración avanzada» y luego «Ir al proyecto».'),
    tr('Done. From now on the script checks your mail every 10 minutes.', 'Listo. Desde ahora el script revisa tu correo cada 10 minutos.')];
  return `<details class="guia" data-guia="reservas" ${abierta ? 'open' : ''}><summary>${tr('Connect your mail in 3 steps', 'Conectar tu correo en 3 pasos')}</summary>
    <ol class="pasos">
      <li data-paso="1"><b>${tr('What to copy', 'Qué copiar')}</b>${p1}</li>
      <li data-paso="2"><b>${tr('Where to paste it', 'Dónde pegarlo')}</b><ol>${pasos.map(x => `<li>${x}</li>`).join('')}</ol></li>
      <li data-paso="3"><b>${tr('Check it', 'Probar')}</b><div><button type="button" data-cred="probar" data-alcance="reservas">${tr('Test connection', 'Probar conexión')}</button></div><p class="tenue" role="status" id="prueba-msg">${esc(prueba || '')}</p></li>
    </ol>
    <p class="tenue">${tr('What leaves your mail: the script only looks at booking confirmations (hotels, trains, tickets). It sends their text to your own Insieme function. The app keeps the booking, not the email; if the text is unclear, only a short, masked excerpt is kept for you to check.', 'Qué sale de tu correo: el script solo mira confirmaciones de reserva (hoteles, trenes, entradas) y manda su texto a tu propia función de Insieme. La app guarda la reserva, no el correo; si el texto no es claro, solo queda un recorte corto y enmascarado para que lo revises.')}</p>
    <p class="tenue">${tr('No mail script? In Trip, use “Paste a booking confirmation”.', '¿Sin script de correo? En Viaje, usa «Pegar una confirmación de reserva».')}</p></details>`;
}

/**
 * lista: filas de mis_credenciales() ({alcance, nombre, pista, creada, usada, revocada}); nuevo: {alcance, secreto} recién
 * emitido (solo en memoria, se borra al repintar fuera de Más); base: SUPABASE_URL. estado: 'cargando' | 'sin_red' | 'error' | null.
 */
export function conexionesHTML({ lista = [], nuevo = null, base = '', estado = null, prueba = '' } = {}) {
  const activa = a => (lista || []).find(c => c.alcance === a && !c.revocada) || null;
  const filas = ALCANCES.map(a => {
    const c = activa(a), [t, d] = NOMBRE()[a];
    const est = c ? `${tr('Active', 'Activa')} ····${esc(c.pista || '')}${c.creada ? ` · ${tr('created', 'creada')} ${esc(fechaTxt(c.creada))}` : ''}${c.usada ? ` · ${tr('last used', 'último uso')} ${esc(fechaTxt(c.usada))}` : ` · ${tr('not used yet', 'sin usar todavía')}`}` : tr('Not set up', 'Sin conectar');
    const sec = nuevo?.alcance === a && nuevo.secreto ? `<div class="secreto" role="status"><b>${tr('Copy it now: it is shown only once.', 'Cópialo ahora: solo se muestra una vez.')}</b>${ayuda(a, nuevo.secreto, base)}<p class="tenue">${tr('If you lose it, create a new one; the old one stops working.', 'Si lo pierdes, crea otro; el anterior deja de servir.')}</p><button type="button" data-cred="cerrar" data-alcance="${esc(a)}">${tr('Done, I copied it', 'Listo, ya lo copié')}</button></div>` : '';
    return `<div class="conexion" data-alcance="${esc(a)}"><div class="x"><b>${t}</b><small>${d}</small><small class="estado-cred">${est}</small></div>
      <div class="acc"><button type="button" data-cred="emitir" data-alcance="${esc(a)}" data-avisa="${esc(avisoEmitir(t, !!c, a))}" aria-label="${esc((c ? tr('New secret', 'Secreto nuevo') : tr('Connect', 'Conectar')) + ': ' + t)}">${c ? tr('New secret', 'Secreto nuevo') : tr('Connect', 'Conectar')}</button>${c ? `<button type="button" class="liga peligro" data-cred="revocar" data-alcance="${esc(a)}" aria-label="${esc(tr('Revoke', 'Revocar') + ': ' + t)}">${tr('Revoke', 'Revocar')}</button>` : ''}</div>${sec}${a === 'reservas' ? guiaReservas({ activa: c, nuevo, prueba, abierta: nuevo?.alcance === 'reservas' || !!prueba }) : ''}</div>`;
  }).join('');
  const reintento = `<button type="button" class="liga" data-cred="reintentar">${tr('Try again', 'Reintentar')}</button>`;
  const nota = estado === 'error' ? `<p class="tenue" role="alert">${tr('The list of connections could not be loaded.', 'No se pudo cargar la lista de conexiones.')} ${reintento}</p>` : estado === 'sin_red' ? `<p class="tenue" role="status">${tr('Needs a connection to list or create secrets.', 'Hace falta señal para ver o crear secretos.')} ${reintento}</p>` : estado === 'cargando' ? `<p class="tenue" role="status">${tr('Loading…', 'Cargando…')}</p>` : '';
  return `<p class="tenue">${tr('Each connection has its own secret, only yours. Revoking one does not touch the others.', 'Cada conexión tiene su propio secreto, solo tuyo. Revocar una no toca las demás.')}</p>${nota}${filas}`;
}
