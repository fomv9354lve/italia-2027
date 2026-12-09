// Lógica pura de la función `lugares` (sin Deno ni red): convierte la respuesta de Places API (New)
// a la forma de la tabla `lugares` del proyecto. Se prueba con scripts/prueba_lugares.mjs.

// Centros de las ciudades del viaje, para sesgar la búsqueda (radio máximo que admite Google: 50 km).
export const CENTROS = {
  Roma: { lat: 41.9028, lng: 12.4964 },
  'Nápoles': { lat: 40.8518, lng: 14.2681 },
  Pompeya: { lat: 40.7462, lng: 14.4989 },
  Florencia: { lat: 43.7696, lng: 11.2558 },
  Siena: { lat: 43.3188, lng: 11.3308 },
  'San Gimignano': { lat: 43.4677, lng: 11.0432 },
  Venecia: { lat: 45.4408, lng: 12.3155 },
};
const sinAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// Acepta «Napoli», «Rome», «florencia»… y devuelve el centro o null.
const ALIAS = { rome: 'Roma', naples: 'Nápoles', napoli: 'Nápoles', pompei: 'Pompeya', pompeii: 'Pompeya', florence: 'Florencia', firenze: 'Florencia', venice: 'Venecia', venezia: 'Venecia' };
export function centroDe(ciudad) {
  const k = sinAcento(ciudad);
  for (const [nombre, c] of Object.entries(CENTROS)) if (sinAcento(nombre) === k || sinAcento(ALIAS[k]) === sinAcento(nombre)) return c;
  return null;
}

// Cuerpo de places:autocomplete. Prioridad del sesgo: lat/lng de la persona, si no, el centro de la ciudad.
export function cuerpoAutocomplete({ texto, ciudad, lat, lng, idioma, sessionToken }) {
  const cuerpo = { input: String(texto || '').slice(0, 200), includedRegionCodes: ['it'], languageCode: idioma === 'es' ? 'es' : 'en' };
  if (sessionToken) cuerpo.sessionToken = sessionToken;
  const c = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : centroDe(ciudad);
  if (c) cuerpo.locationBias = { circle: { center: { latitude: c.lat, longitude: c.lng }, radius: 30000 } };
  return cuerpo;
}

// Respuesta de autocomplete → [{place_id, nombre, secundario}]
export function sugerencias(resp) {
  return (resp?.suggestions || []).map(s => s.placePrediction).filter(Boolean).map(p => ({
    place_id: p.placeId,
    nombre: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
    secundario: p.structuredFormat?.secondaryText?.text ?? '',
  }));
}

// FieldMask de Place Details (New): solo lo que usa la ficha. Cada campo, con su SKU de cobro:
//   Essentials: formattedAddress, location, photos (solo IDs)       Pro: displayName, googleMapsUri
//   Enterprise: rating, userRatingCount, priceLevel, regularOpeningHours, currentOpeningHours, websiteUri, nationalPhoneNumber
//   Enterprise + Atmosphere: reservable, servesVegetarianFood, editorialSummary
// Se cobra la llamada al SKU más alto que pida la máscara (Enterprise + Atmosphere).
export const FIELD_MASK = [
  'id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'priceLevel',
  'regularOpeningHours', 'currentOpeningHours', 'websiteUri', 'nationalPhoneNumber', 'googleMapsUri',
  'reservable', 'servesVegetarianFood', 'photos', 'editorialSummary',
].join(',');

// ---- Horarios ----
// Claves del proyecto (web/reglas.js): dom lun mar mie jue vie sab. Google numera 0 = domingo … 6 = sábado.
export const DOW = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const hhmm = p => String(p.hour ?? 0).padStart(2, '0') + ':' + String(p.minute ?? 0).padStart(2, '0');

// regularOpeningHours → {lun:[['09:00','19:00']], mar:null, …}. null = cerrado ese día.
// Un tramo que cruza la medianoche queda en el día en que abre, con cierre menor que la apertura (['20:00','02:00']),
// igual que lo lee abre() en reglas.js. Sin horario (o sin periodos) devuelve null = no se sabe.
export function convertirHorario(roh) {
  const periodos = roh?.periods;
  if (!Array.isArray(periodos) || !periodos.length) return null;
  const h = Object.fromEntries(DOW.map(d => [d, null]));
  // Abierto 24 h todos los días: un solo periodo que abre el domingo a las 00:00 y no trae cierre.
  if (periodos.length === 1 && periodos[0].open && !periodos[0].close) {
    for (const d of DOW) h[d] = [['00:00', '24:00']];
    return h;
  }
  for (const p of periodos) {
    if (!p.open || !p.close) continue;
    const d = DOW[p.open.day];
    if (!d) continue;
    let fin = hhmm(p.close);
    // Cierra a medianoche en punto del día siguiente (o es 24 h ese día): se escribe 24:00.
    if (fin === '00:00' && p.close.day !== p.open.day) fin = '24:00';
    (h[d] ||= []).push([hhmm(p.open), fin]);
  }
  for (const d of DOW) if (h[d]) h[d].sort((a, b) => a[0].localeCompare(b[0]));
  return h;
}

// Día de la semana (clave del proyecto) del día d del mes del viaje. `viaje` = fila de public.viaje ({ inicio: 'AAAA-MM-DD' }); sin ella no se sabe: null.
export const dowDelViaje = (d, viaje) => { const a = /^(\d{4})-(\d{2})/.exec(viaje?.inicio || ''); return a ? DOW[new Date(Date.UTC(+a[1], +a[2] - 1, d)).getUTCDay()] : null; };

// true / false / null (no se sabe) para el día d del mes del viaje.
// También cuenta como abierto si el tramo de la víspera cruza la medianoche hacia ese día.
export function abreEseDia(horario, d, viaje) {
  if (!horario || !Number.isInteger(d)) return null;
  const hoy = dowDelViaje(d, viaje), ayer = dowDelViaje(d - 1, viaje);
  if (!hoy) return null;
  if ((horario[hoy] || []).length) return true;
  if ((horario[ayer] || []).some(([a, b]) => b <= a && b !== '24:00')) return true;
  return false;
}

// 'PRICE_LEVEL_MODERATE' → 2 (0 gratis … 4 muy caro); desconocido → null.
const PRECIOS = { PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };
export const precioNivel = x => (x in PRECIOS ? PRECIOS[x] : null);

// Recurso de la primera foto, para pedir places/{id}/photos/{ref}/media.
export const fotoNombre = place => place?.photos?.[0]?.name || null;

// Place Details (New) → fila para la tabla lugares (+ campos extra de la tarjeta).
// opciones: {d, hoy: 'AAAA-MM-DD', fotoUrl}
// idRespaldo: el place_id ya validado de la solicitud, por si la respuesta (con máscara limitada) no trae id. Sin identidad no hay ficha: null.
export function normalizar(place, { d, hoy, fotoUrl = null, idRespaldo = '', viaje = null } = {}) {
  if (!place) return null;
  const id = String(place.id || (place.name || '').replace(/^places\//, '') || idRespaldo || '').trim();
  if (!id) return null;
  const horario = convertirHorario(place.regularOpeningHours);
  const autor = place.photos?.[0]?.authorAttributions?.[0];
  return {
    id: 'g:' + id,
    nombre: place.displayName?.text ?? null,
    direccion: place.formattedAddress ?? null,
    lat: place.location?.latitude ?? null,
    lng: place.location?.longitude ?? null,
    horario,
    abre_ese_dia: abreEseDia(horario, d, viaje),
    google: place.rating ?? null,
    google_n: place.userRatingCount ?? null,
    precio_nivel: precioNivel(place.priceLevel),
    web: place.websiteUri ?? null,
    tel: place.nationalPhoneNumber ?? null,
    maps_url: place.googleMapsUri ?? null,
    reservable: place.reservable ?? null,
    vegetariano: place.servesVegetarianFood ?? null,
    resumen: place.editorialSummary?.text ?? null,
    foto_url: fotoUrl,
    foto_credito: autor?.displayName ?? null,
    foto_credito_url: autor?.uri ?? null,
    fuente: 'Google Places',
    verificado: { fuente: place.googleMapsUri ?? null, fecha: hoy ?? null },
  };
}

// ---- Resolver: enlace de Google Maps o texto libre → place_id ----
// Referencia (Places API New): POST https://places.googleapis.com/v1/places:searchText
//   cuerpo: textQuery, languageCode, regionCode, locationRestriction.rectangle{low,high}, locationBias.circle, pageSize
//   cabeceras: X-Goog-Api-Key y X-Goog-FieldMask (obligatoria); campos con prefijo «places.», p. ej. places.id,places.displayName
export const SEARCH_MASK = 'places.id,places.displayName,places.formattedAddress,places.location';
// Caja de Italia (con Sicilia y Cerdeña) y radio de una ciudad en grados (~28 km): Text Search solo admite rectángulo en locationRestriction.
export const CAJA_ITALIA = { low: { latitude: 35.4, longitude: 6.6 }, high: { latitude: 47.1, longitude: 18.6 } };
const MEDIO_GRADO = 0.25;
export function restriccion(ciudad) {
  const c = centroDe(ciudad);
  if (!c) return CAJA_ITALIA;
  return { low: { latitude: c.lat - MEDIO_GRADO, longitude: c.lng - MEDIO_GRADO }, high: { latitude: c.lat + MEDIO_GRADO, longitude: c.lng + MEDIO_GRADO } };
}
export function cuerpoSearchText({ texto, ciudad, idioma }) {
  const q = String(texto || '').trim().slice(0, 200);
  const cuerpo = { textQuery: ciudad && !sinAcento(q).includes(sinAcento(ciudad)) ? `${q} ${ciudad}` : q, regionCode: 'IT', languageCode: idioma === 'es' ? 'es' : 'en', pageSize: 1 };
  cuerpo.locationRestriction = { rectangle: restriccion(ciudad) };
  return cuerpo;
}

// Dominios de Google Maps que se aceptan (también protege de SSRF al seguir redirecciones).
const HOSTS = /^(?:www\.|maps\.)?google\.(?:com|it|com\.mx|ca|es)$|^maps\.app\.goo\.gl$|^goo\.gl$/i;
export function urlDeMaps(texto) {
  const m = String(texto || '').match(/https?:\/\/[^\s]+/i);
  if (!m) return null;
  let u; try { u = new URL(m[0].replace(/[)\].,;]+$/, '')); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (!HOSTS.test(u.hostname)) return null;
  if (u.hostname.toLowerCase() === 'goo.gl' && !u.pathname.startsWith('/maps')) return null;
  return u;
}
export const esEnlaceCorto = u => !!u && /^(maps\.app\.)?goo\.gl$/i.test(u.hostname);

const RE_PLACE_ID = /\bChIJ[\w-]{10,}/;
// Lee todo lo que se pueda de una URL de Maps ya expandida. Devuelve {place_id?, cid?, nombre?, lat?, lng?, q?}.
// Los «0x…:0x…» de data=!1s son un feature id, no un place_id: no sirven para Place Details; se usan solo para resolver con nombre y coordenadas.
export function leerEnlaceMaps(entrada) {
  const u = entrada instanceof URL ? entrada : urlDeMaps(entrada);
  if (!u) return null;
  const crudo = decodeURIComponent(u.href.replace(/\+/g, ' '));
  const r = {};
  const pid = u.searchParams.get('query_place_id') || u.searchParams.get('place_id') || (u.searchParams.get('q') || '').replace(/^place_id:/, '') || u.searchParams.get('ftid');
  const id = (pid && RE_PLACE_ID.test(pid) ? pid.match(RE_PLACE_ID)[0] : null) || (crudo.match(/!1s(ChIJ[\w-]{10,})/) || [])[1] || null;
  if (id) r.place_id = id;
  const cid = u.searchParams.get('cid') || ((crudo.match(/!1s0x[0-9a-f]+:0x([0-9a-f]+)/i) || [])[1] ? BigInt('0x' + crudo.match(/!1s0x[0-9a-f]+:0x([0-9a-f]+)/i)[1]).toString() : null);
  if (cid && /^\d+$/.test(cid)) r.cid = cid;
  const nom = u.pathname.match(/\/maps\/place\/([^/@]+)/);
  if (nom) r.nombre = decodeURIComponent(nom[1].replace(/\+/g, ' ')).trim();
  const co = crudo.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || crudo.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (co) { r.lat = +co[1]; r.lng = +co[2]; }
  const q = u.searchParams.get('q') || u.searchParams.get('query');
  if (q && !/^place_id:/.test(q) && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(q.trim())) r.q = q.trim();
  return r;
}

// Respuesta de searchText → {place_id, nombre, direccion, lat, lng} del primer resultado dentro de Italia, o null.
export function primerLugar(resp) {
  const p = resp?.places?.[0];
  if (!p?.id) return null;
  const lat = p.location?.latitude, lng = p.location?.longitude;
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat < CAJA_ITALIA.low.latitude || lat > CAJA_ITALIA.high.latitude || lng < CAJA_ITALIA.low.longitude || lng > CAJA_ITALIA.high.longitude)) return null;
  return { place_id: p.id, nombre: p.displayName?.text ?? '', direccion: p.formattedAddress ?? '', lat: lat ?? null, lng: lng ?? null };
}

// Detalle mínimo de un place_id (el resolver devolvía nombre:null y «Compartir» guardaba texto vacío).
export const MASCARA_DETALLE_MINIMO = 'id,displayName,formattedAddress,location';
export const lugarDeDetalle = p => primerLugar({ places: [p] });

// Decide el siguiente paso sin red. entrada: texto_o_url ya expandido si era enlace corto.
//   {tipo:'place_id', place_id}  → listo
//   {tipo:'buscar', texto}       → hacer Text Search con ese texto
//   {tipo:'corto', url}          → seguir la redirección y volver a llamar
//   {tipo:'cid', url}            → igual: seguir la redirección de ?cid= (una sola vez)
//   {tipo:'error', motivo}
export function planResolver(texto_o_url) {
  const t = String(texto_o_url || '').trim();
  if (!t) return { tipo: 'error', motivo: 'empty' };
  if (RE_PLACE_ID.test(t) && /^ChIJ[\w-]+$/.test(t)) return { tipo: 'place_id', place_id: t };
  if (/^https?:\/\//i.test(t) || /goo\.gl|google\.[a-z.]+\/maps/i.test(t)) {
    const u = urlDeMaps(/https?:\/\//i.test(t) ? t : 'https://' + t);
    if (!u) return { tipo: 'error', motivo: 'not_maps_url' };
    if (esEnlaceCorto(u)) return { tipo: 'corto', url: u.href };
    const d = leerEnlaceMaps(u);
    if (d.place_id) return { tipo: 'place_id', place_id: d.place_id };
    // cid sin nombre: Google no resuelve cid en la API; se pide a la redirección de maps.google.com/?cid= (ver index.ts)
    const texto = d.nombre || d.q;
    if (texto) return { tipo: 'buscar', texto, lat: d.lat, lng: d.lng };
    if (d.cid) return { tipo: 'cid', url: 'https://www.google.com/maps?cid=' + d.cid, cid: d.cid };
    return { tipo: 'error', motivo: 'unreadable_url' };
  }
  return { tipo: 'buscar', texto: t };
}
