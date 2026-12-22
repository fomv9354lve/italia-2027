// ---------------------------------------------------------------------------------------------------------------
// Ciclo de reservas (activador). Corre en TU cuenta de Gmail (Apps Script); nada sale de ahí salvo lo que se manda a ingest.
// Cada 10 minutos busca correos de confirmación NUEVOS, los lee con reservasDeHtml (JSON-LD y Microdata, sin modelo ni costo)
// y manda {id, reservas[]} a /ingest/reserva. Si el correo no trae marcado, manda {id, texto}: el servidor lo lee con un modelo y lo deja
// «por confirmar» en la app (nunca directo al plan).
// [ronda 5] Estado POR MENSAJE y POR LOTE (propiedad RESERVAS_ESTADO): cada mensaje avanza lote a lote; un lote cuenta solo con guardado:true del servidor.
//   · Un hilo recibe «Insieme-reservas» (listo) solo cuando TODOS sus mensajes quedaron confirmados.
//   · Un mensaje que acumula MAX_INTENTOS_RESERVA fallos, o que el servidor rechaza (descartado:true), pasa a «revisar»: el hilo recibe la etiqueta
//     visible «Insieme-revisar» y ese mensaje deja de mandarse. Los demás mensajes del hilo siguen su curso, sin tocarse.
//   · Reingreso definido: si quitas la etiqueta «Insieme-revisar» del hilo, sus mensajes en «revisar» vuelven a pendiente con cero intentos.
// Propiedades del script:
//   RESERVAS = https://<proyecto>.supabase.co/functions/v1/ingest/reserva   (SIN query; con «?» o «#» no se envía y se registra el error)
//   SECRETO_RESERVAS = credencial con alcance «reservas» (cabecera Authorization)
//   CONSULTA_RESERVAS = (opcional) otra búsqueda de Gmail; si la cambias, deja el «-label:Insieme-reservas» al final
// Activador: reservasNuevas, cada 10 minutos.
var ETIQUETA_RESERVAS = 'Insieme-reservas';
var ETIQUETA_REVISAR = 'Insieme-revisar'; // de primer nivel: visible y NO excluida de la búsqueda (los demás mensajes del hilo siguen)
// [vigía 22-dic-2026] Aerolíneas y avisos de CAMBIO (horario, retraso, cancelación), no solo confirmaciones: un vuelo movido que ya está
// en el viaje llega a la app como «Cambió» (antes / ahora) en la bandeja; nada se cambia solo.
var REMITENTES_RESERVAS = ['booking.com', 'airbnb.com', 'trenitalia.com', 'trenitalia.it', 'italotreno.it', 'italotreno.com', 'hotels.com', 'expedia.com', 'getyourguide.com', 'tiqets.com',
  'airfrance.com', 'airfrance.fr', 'klm.com', 'delta.com', 'aircanada.com', 'aircanada.ca', 'lufthansa.com', 'aeromexico.com', 'latam.com', 'latamairlines.com',
  'skyairline.com', 'jetsmart.com', 'ita-airways.com', 'iberia.com', 'united.com', 'aa.com', 'volaris.com', 'vivaaerobus.com'];
var ASUNTOS_RESERVAS = ['confirmación', 'confirmacion', 'confirmation', 'confirmed', 'conferma', 'prenotazione', 'booking', 'reserva', 'biglietto', 'ticket',
  'cambio', 'cambios', 'modificación', 'modificacion', 'change', 'changed', 'changes', 'schedule', 'horario', 'itinerario', 'itinerary', 'retraso', 'delay', 'delayed',
  'cancelación', 'cancelacion', 'cancelado', 'cancelled', 'canceled', 'modification', 'changement', 'retard', 'annulation', 'variazione', 'ritardo', 'cancellato', 'vuelo', 'flight', 'vol', 'volo'];
var CONSULTA_RESERVAS_BASE = '(label:Insieme OR (from:(' + REMITENTES_RESERVAS.join(' OR ') + ') subject:(' + ASUNTOS_RESERVAS.join(' OR ') + '))) newer_than:60d -label:' + ETIQUETA_RESERVAS;
var MAX_INTENTOS_RESERVA = 5;
var LOTE_RESERVAS = 20;

// La URL de destino se reconstruye desde origen + ruta; con query, fragmento o usuario es un error de configuración: se registra y no se envía (null).
function urlDestinoReservas(url) {
  const m = String(url == null ? '' : url).trim().match(/^(https:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?)(\/[A-Za-z0-9._~\/-]*)?$/);
  if (!m) { console.error('Configuración: la URL de RESERVAS debe ser https://host/ruta, sin query («?»), fragmento ni usuario. No se envía nada.'); return null; }
  return m[1] + (m[2] || '');
}
function cabeceraReservas() { return { Authorization: 'Bearer ' + PropertiesService.getScriptProperties().getProperty('SECRETO_RESERVAS') }; }

// Un envío → 'ok' (guardado:true), 'rechazo' (descartado:true: el servidor no lo tomará nunca así) o 'fallo' (red, 5xx, respuesta rara: se reintenta).
function enviarReserva(destino, cuerpo) {
  let r = null;
  try { r = UrlFetchApp.fetch(destino, { method: 'post', followRedirects: false, contentType: 'application/json', muteHttpExceptions: true, headers: cabeceraReservas(), payload: JSON.stringify(cuerpo) }); } catch (e) { return 'fallo'; }
  let j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) { return 'fallo'; }
  if (j && j.guardado === true) return 'ok';
  if (j && j.descartado === true) return 'rechazo';
  return 'fallo';
}

// Lógica de UN mensaje, separada de Gmail para probarla. est = {lote, n, e}; la modifica y devuelve el estado final: 'listo', 'pendiente' o 'revisar'.
function procesarMensajeReserva(m, destino, est) {
  const id = 'gmail-' + m.getId();
  let reservas = [];
  try { reservas = reservasDeHtml(m.getBody()); } catch (e) { reservas = []; }
  const lotes = [];
  if (reservas.length) for (let i = 0; i < reservas.length; i += LOTE_RESERVAS) lotes.push({ id: id, desde: i, reservas: reservas.slice(i, i + LOTE_RESERVAS) });
  else lotes.push({ id: id, texto: 'Subject: ' + m.getSubject() + '\n' + m.getPlainBody().slice(0, 15000) });
  while ((est.lote || 0) < lotes.length) {
    const res = enviarReserva(destino, lotes[est.lote || 0]);
    if (res === 'ok') { est.lote = (est.lote || 0) + 1; est.n = 0; continue; } // ese lote ya está confirmado: un reintento empieza en el siguiente
    if (res === 'rechazo') { est.e = 'revisar'; return 'revisar'; }
    est.n = (est.n || 0) + 1;
    if (est.n >= MAX_INTENTOS_RESERVA) { est.e = 'revisar'; return 'revisar'; }
    est.e = 'pendiente'; return 'pendiente';
  }
  est.e = 'listo'; return 'listo';
}

function reservasNuevas() {
  const inicio = Date.now(), p = PropertiesService.getScriptProperties();
  if (!p.getProperty('RESERVAS') || !p.getProperty('SECRETO_RESERVAS')) throw new Error('RESERVAS or SECRETO_RESERVAS is missing from the script properties');
  const destino = urlDestinoReservas(p.getProperty('RESERVAS'));
  if (!destino) return; // error de configuración ya registrado: nada sale, nada cambia de estado
  const consulta = p.getProperty('CONSULTA_RESERVAS') || CONSULTA_RESERVAS_BASE;
  const estado = JSON.parse(p.getProperty('RESERVAS_ESTADO') || '{}');
  const etiqueta = function (n) { return GmailApp.getUserLabelByName(n) || GmailApp.createLabel(n); };
  for (const h of GmailApp.search(consulta, 0, 50)) {
    if (Date.now() - inicio > 4.5 * 60 * 1000) break; // Apps Script corta a los 6 min; lo que falte sigue en el siguiente ciclo (el estado ya está guardado)
    const conRevisar = (h.getLabels ? h.getLabels() : []).some(function (l) { return (l.getName ? l.getName() : String(l)) === ETIQUETA_REVISAR; });
    let todosListos = true, hayRevisar = false;
    for (const m of h.getMessages()) {
      if (m.isInTrash()) continue;
      const id = 'gmail-' + m.getId();
      const est = estado[id] || (estado[id] = { lote: 0, n: 0, e: 'pendiente' });
      if (est.e === 'revisar' && !conRevisar && est.etiquetado) { est.e = 'pendiente'; est.n = 0; delete est.etiquetado; } // la persona quitó la etiqueta: reingreso
      let e = est.e;
      if (e !== 'listo' && e !== 'revisar') e = procesarMensajeReserva(m, destino, est);
      if (e === 'revisar') hayRevisar = true;
      if (e !== 'listo') todosListos = false;
      p.setProperty('RESERVAS_ESTADO', JSON.stringify(estado)); // tras cada mensaje: un corte a mitad de ciclo no pierde el progreso por lote
    }
    if (hayRevisar && !conRevisar) { h.addLabel(etiqueta(ETIQUETA_REVISAR)); for (const m of h.getMessages()) { const x = estado['gmail-' + m.getId()]; if (x && x.e === 'revisar') x.etiquetado = true; } }
    if (todosListos) h.addLabel(etiqueta(ETIQUETA_RESERVAS));
  }
  // Se conservan siempre los pendientes y los de «revisar»; de los listos, los 150 más recientes (el hilo listo ya no aparece en la búsqueda).
  const ids = Object.keys(estado), listos = ids.filter(function (k) { return estado[k].e === 'listo'; });
  for (const k of listos.slice(0, Math.max(0, listos.length - 150))) delete estado[k];
  p.setProperty('RESERVAS_ESTADO', JSON.stringify(estado));
}
