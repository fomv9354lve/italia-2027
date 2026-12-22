// GENERADO por sincronizar_gmail_reservas.sh desde reservas_jsonld.js y gmail_reservas_ciclo.gs. No editar a mano.
// Lectura de reservas en JSON-LD y Microdata (schema.org) de correos de confirmación. Lógica pura, sin DOM ni red:
// sirve igual en Apps Script (V8), Deno y node. Copiar tal cual al proyecto de Apps Script si hace falta.
// Tipos: LodgingReservation, TrainReservation, FlightReservation, EventReservation, FoodEstablishmentReservation.
// Salida: lista de reservas con la forma que ya usa agente/correo (tipo, nombre, ciudad, direccion,
// fecha_inicio, fecha_fin, hora, hora_llegada, origen, destino, medio, confirmacion, costo, moneda).

const TIPOS = ['LodgingReservation', 'TrainReservation', 'BusReservation', 'FlightReservation', 'EventReservation', 'FoodEstablishmentReservation'];

const desescapar = s => String(s)
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');

// Todos los objetos JSON-LD de un HTML (arreglos y @graph aplanados). Bloques inválidos se ignoran.
function extraerJsonLd(html) {
  const salida = [];
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    let t = m[1].trim().replace(/^<!--/, '').replace(/-->$/, '').replace(/^\/\*<!\[CDATA\[\*\//, '').replace(/\/\*\]\]>\*\/$/, '').trim();
    let v; try { v = JSON.parse(t); } catch { try { v = JSON.parse(desescapar(t)); } catch { continue; } }
    aplanar(v, salida);
  }
  return salida;
}
function aplanar(v, out) {
  if (Array.isArray(v)) { for (const x of v) aplanar(x, out); return; }
  if (!v || typeof v !== 'object') return;
  if (Array.isArray(v['@graph'])) aplanar(v['@graph'], out);
  out.push(v);
}

const tipoDe = o => [].concat(o?.['@type'] || []).map(t => String(t).replace(/^.*[/:]/, '')).find(t => TIPOS.includes(t)) || null;
const txt = v => { if (Array.isArray(v)) return txt(v[0]); if (v == null) return null; if (typeof v === 'string') return v.trim() || null; if (typeof v === 'number') return String(v); return txt(v.name ?? v['@value'] ?? null); };
// Fecha y hora locales de un ISO. Con zona explícita distinta de UTC (+02:00, -04:00) la hora es la escrita (hora local del lugar).
// Con «Z» o +00:00 no hay hora local escrita: se pasa a hora de Roma (CET/CEST), que es la del viaje. Sin zona, tal cual.
const ultDom = (y, m0) => { const u = new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate(); return u - new Date(Date.UTC(y, m0, u)).getUTCDay(); };
const verano = ms => { const y = new Date(ms).getUTCFullYear(); return ms >= Date.UTC(y, 2, ultDom(y, 2), 1) && ms < Date.UTC(y, 9, ultDom(y, 9), 1); };
function parteLocal(s) {
  const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?/i);
  if (!m) return { fecha: null, hora: null };
  const f = `${m[1]}-${m[2]}-${m[3]}`;
  if (m[4] == null) return { fecha: f, hora: null };
  if (m[6] && /^(z|[+-]00:?00)$/i.test(m[6])) {
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]), r = new Date(ms + (verano(ms) ? 2 : 1) * 3600e3), p = n => String(n).padStart(2, '0');
    return { fecha: `${r.getUTCFullYear()}-${p(r.getUTCMonth() + 1)}-${p(r.getUTCDate())}`, hora: p(r.getUTCHours()) + ':' + p(r.getUTCMinutes()) };
  }
  return { fecha: f, hora: m[4] + ':' + m[5] };
}
const fechaDe = s => parteLocal(s).fecha;
const horaDe = s => parteLocal(s).hora;
// Microdata repite propiedades como arreglo; para lo que no son pasajeros se toma la primera.
const plano = o => { if (!o || typeof o !== 'object' || Array.isArray(o)) return Array.isArray(o) ? plano(o[0]) : o; const c = { ...o }; for (const k of Object.keys(c)) if (Array.isArray(c[k]) && k !== 'underName' && k !== 'reservedTicket') c[k] = c[k][0]; return c; };
const hash = t => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
function direccionDe(a) {
  a = plano(a);
  if (!a) return { direccion: null, ciudad: null };
  if (typeof a === 'string') return { direccion: a.trim() || null, ciudad: null };
  const ciudad = txt(a.addressLocality);
  const direccion = [txt(a.streetAddress), txt(a.postalCode), ciudad, txt(a.addressCountry)].filter(Boolean).join(', ') || null;
  return { direccion, ciudad };
}
function precioDe(o) {
  const crudo = o.totalPrice ?? o.price ?? o.priceSpecification?.price ?? null;
  const moneda = txt(o.priceCurrency ?? o.priceSpecification?.priceCurrency)?.toUpperCase() || null;
  if (crudo == null || crudo === '') return { costo: null, moneda };
  let s = String(crudo).replace(/[^\d.,-]/g, '');
  s = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = Number(s);
  return { costo: Number.isFinite(n) ? n : null, moneda };
}

// Una reserva schema.org → reserva normalizada, o null si no es de los tipos aceptados.
function normalizarReserva(o) {
  o = plano(o); const t = tipoDe(o); if (!t) return null;
  const r = plano(o.reservationFor) || {};
  const base = { confirmacion: txt(o.reservationNumber) || txt(o.reservationId) || null, ...precioDe(o), fuente: 'jsonld', estado: txt(o.reservationStatus)?.replace(/^.*\//, '') || null };
  if (/Cancelled/i.test(base.estado || '')) return { tipo: 'cancelada', ...base, nombre: txt(r.name) };
  if (t === 'LodgingReservation') {
    const dir = direccionDe(r.address);
    const ini = o.checkinTime || o.checkinDate || o.startDate, fin = o.checkoutTime || o.checkoutDate || o.endDate;
    return { tipo: 'hotel', ...base, nombre: txt(r.name), ciudad: dir.ciudad, direccion: dir.direccion, fecha_inicio: fechaDe(ini), fecha_fin: fechaDe(fin), hora: horaDe(ini), hora_llegada: horaDe(fin) };
  }
  if (t === 'TrainReservation' || t === 'BusReservation') {
    const sal = r.departureStation || r.departureBusStop, lle = r.arrivalStation || r.arrivalBusStop;
    const medio = [txt(r.provider) || txt(r.trainName), txt(r.trainNumber) || txt(r.busNumber)].filter(Boolean).join(' ') || (t === 'BusReservation' ? 'bus' : 'tren');
    const bil = plano(o.reservedTicket) || {}, ticket = txt(bil.ticketNumber) || txt(o.ticketNumber), asiento = txt(plano(bil.ticketedSeat)?.seatNumber), quien = txt(bil.underName) || txt(o.underName);
    const pas = { boleto: ticket && base.confirmacion ? base.confirmacion + '/' + ticket : null, asiento: asiento || null, pasajero_id: quien ? hash(quien) : null };
    return { tipo: 'traslado', ...base, ...pas, origen: txt(sal), destino: txt(lle), fecha_inicio: fechaDe(r.departureTime), fecha_fin: fechaDe(r.arrivalTime), hora: horaDe(r.departureTime), hora_llegada: horaDe(r.arrivalTime), medio };
  }
  if (t === 'FlightReservation') {
    const ap = a => a ? (txt(a.iataCode) || txt(a)) : null;
    const medio = ['vuelo', txt(r.airline?.iataCode) || txt(r.airline), txt(r.flightNumber)].filter(Boolean).join(' ');
    return { tipo: 'traslado', ...base, origen: ap(r.departureAirport), destino: ap(r.arrivalAirport), fecha_inicio: fechaDe(r.departureTime), fecha_fin: fechaDe(r.arrivalTime), hora: horaDe(r.departureTime), hora_llegada: horaDe(r.arrivalTime), medio };
  }
  if (t === 'EventReservation') {
    const loc = plano(r.location); const dir = direccionDe(loc?.address);
    const ini = r.startDate || o.startTime;
    return { tipo: 'entrada', ...base, nombre: txt(r.name), ciudad: dir.ciudad, direccion: dir.direccion || txt(loc), fecha_inicio: fechaDe(ini), fecha_fin: fechaDe(r.endDate), hora: horaDe(ini), personas: Number(o.numSeats ?? o.partySize) || null };
  }
  // FoodEstablishmentReservation
  const dir = direccionDe(r.address);
  return { tipo: 'restaurante', ...base, nombre: txt(r.name), ciudad: dir.ciudad, direccion: dir.direccion, fecha_inicio: fechaDe(o.startTime), fecha_fin: null, hora: horaDe(o.startTime), personas: Number(o.partySize) || null };
}

// Varios pasajeros en una misma reserva (arreglo de reservedTicket o de underName) → un objeto por pasajero.
function porPasajero(o) {
  for (const k of ['reservedTicket', 'underName']) if (Array.isArray(o[k]) && o[k].length > 1) return o[k].map(x => ({ ...o, reservedTicket: undefined, underName: undefined, [k]: x }));
  return [o];
}

// Microdata (itemscope / itemtype / itemprop) → objetos con la misma forma que JSON-LD. Sin DOM: recorre las etiquetas.
// Valor de una propiedad: content (meta), href, src, datetime o el texto. Las etiquetas mal cerradas se toleran.
const VACIAS = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source', 'area', 'base', 'col', 'wbr']);
function extraerMicrodata(html) {
  const out = [], pila = [], re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g;
  const alcance = () => { for (let i = pila.length - 1; i >= 0; i--) if (pila[i].obj) return pila[i].obj; return null; };
  const poner = (obj, nombres, v) => { for (const n of nombres) obj[n] = n in obj ? [].concat(obj[n], v) : v; };
  const attrs = a => { const r = {}; a.replace(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g, (_, k, x, y, z) => { r[k.toLowerCase()] = desescapar(x ?? y ?? z ?? ''); return ''; }); return r; };
  const cuerpo = String(html || ''); let m;
  while ((m = re.exec(cuerpo))) {
    if (m[4] !== undefined) { for (const e of pila) if (e.texto !== undefined) e.texto += m[4]; continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) { // cierre: sube hasta la etiqueta que se cierra
      const k = pila.map(e => e.tag).lastIndexOf(tag); if (k < 0) continue;
      while (pila.length > k) { const e = pila.pop(); if (e.nombres && e.texto !== undefined) poner(e.padre, e.nombres, e.texto.replace(/\s+/g, ' ').trim()); }
      continue;
    }
    if (tag === 'script' || tag === 'style') { const f = cuerpo.toLowerCase().indexOf('</' + tag, re.lastIndex); re.lastIndex = f < 0 ? cuerpo.length : f; continue; }
    const a = attrs(m[3]), padre = alcance(), nombres = a.itemprop ? a.itemprop.split(/\s+/).filter(Boolean) : null;
    const e = { tag, nombres, padre };
    if ('itemscope' in a) {
      e.obj = {}; const tipo = (a.itemtype || '').split(/\s+/)[0]; if (tipo) e.obj['@type'] = tipo.replace(/^.*[/#]/, '');
      if (nombres && padre) poner(padre, nombres, e.obj); else if (!padre) out.push(e.obj);
      e.nombres = null;
    } else if (nombres && padre) {
      const directo = tag === 'meta' ? a.content : (tag === 'a' || tag === 'link' || tag === 'area') ? a.href : (tag === 'img' || tag === 'source') ? a.src : tag === 'time' ? a.datetime : undefined;
      const v = a.content ?? directo;
      if (v !== undefined && (VACIAS.has(tag) || a.content !== undefined || tag === 'time')) { poner(padre, nombres, v.trim()); e.nombres = null; } else e.texto = '';
    }
    if (!VACIAS.has(tag) && !/\/\s*$/.test(m[3])) pila.push(e);
  }
  return out;
}

// Todo junto: HTML del correo → reservas normalizadas, sin duplicados y sin las sin fecha de inicio.
function reservasDeHtml(html) {
  const vistas = new Set(), out = [];
  for (const o0 of [...extraerJsonLd(html), ...extraerMicrodata(html)]) for (const o of porPasajero(plano(o0))) {
    const r = normalizarReserva(o); if (!r) continue;
    const k = [r.tipo, r.confirmacion, r.boleto, r.asiento, r.pasajero_id, r.nombre, r.origen, r.destino, r.fecha_inicio, r.hora].join('|');
    if (vistas.has(k)) continue; vistas.add(k); out.push(r);
  }
  return out;
}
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
