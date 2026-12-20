// Búsqueda de lugares desde el teléfono, sin llaves: Photon (photon.komoot.io), el buscador de OpenStreetMap hecho para buscar mientras se escribe.
// Por qué existe (9-dic-2026): la función del servidor pregunta a Nominatim y Nominatim rechaza con 403 lo que sale de ese servidor
// (desde un equipo normal responde 200 con la misma consulta), así que en producción TODA búsqueda fallaba. Photon admite este uso y CORS.
// Qué sale del teléfono: el texto buscado y un recuadro alrededor del día (o Italia). Nada del viaje ni de la persona.
// Lo que OpenStreetMap no da queda en null: nunca se inventa horario, precio ni calificación. Lógica pura más un fetch; prueba: scripts/prueba_lugares_cliente.mjs.
export const PHOTON = 'https://photon.komoot.io/api/';
const ITALIA = [6.6, 35.4, 18.6, 47.1];                       // oeste, sur, este, norte
const TIPO = { N: 'node', W: 'way', R: 'relation' };
const plano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘`´']/g, ' ').replace(/\s+/g, ' ').trim(); // v53 (COMER-15): el apóstrofo (recto o curvo) cuenta como espacio: «Sant’Eustachio» = «Sant Eustachio»
// Orden de los resultados: primero los que llevan el texto buscado tal cual en el nombre («Centrale Montemartini» antes que el quiosco «Monte Martini»);
// dentro de eso, lo que se visita (museos, monumentos) antes que servicios, tiendas y, al final, calles, cerros o edificios sin uso. A igualdad, el orden de Photon.
const NIVEL = { tourism: 0, historic: 0, amenity: 1, leisure: 1, railway: 1, aeroway: 1, shop: 2 };

const enItalia = c => !!c && typeof c.lat === 'number' && typeof c.lng === 'number' && c.lat >= ITALIA[1] && c.lat <= ITALIA[3] && c.lng >= ITALIA[0] && c.lng <= ITALIA[2];
// Centros de las ciudades del viaje: la misma tabla que usa el servidor (supabase/functions/lugares/logica.js), para acotar igual.
const CENTROS = { roma: [41.9028, 12.4964], napoles: [40.8518, 14.2681], pompeya: [40.7462, 14.4989], florencia: [43.7696, 11.2558], siena: [43.3188, 11.3308], 'san gimignano': [43.4677, 11.0432], venecia: [45.4408, 12.3155] };
const ALIAS = { rome: 'roma', naples: 'napoles', napoli: 'napoles', pompei: 'pompeya', pompeii: 'pompeya', florence: 'florencia', firenze: 'florencia', venice: 'venecia', venezia: 'venecia' };
// Centro de la ciudad de un día. Acepta «Roma», «Naples», «Siena y San Gimignano» o «Roma → Nápoles» (gana la que se nombra primero). Desconocida: null.
export function centroCiudad(ciudad) {
  const k = plano(ciudad); if (!k) return null;
  let mejor = null;
  for (const [nombre, canon] of [...Object.keys(CENTROS).map(n => [n, n]), ...Object.entries(ALIAS)]) { const i = k.search(new RegExp('(^|[^a-z])' + nombre + '([^a-z]|$)')); if (i >= 0 && (!mejor || i < mejor.i)) mejor = { i, canon }; }
  return mejor ? { lat: CENTROS[mejor.canon][0], lng: CENTROS[mejor.canon][1] } : null;
}
// Mediana de puntos [lat, lng] conocidos (pines del día, hotel). Ignora lo vacío y lo que no cae en Italia: un dato sin coordenadas no es «0, 0».
export function centroDePuntos(puntos) {
  const xs = (Array.isArray(puntos) ? puntos : []).filter(c => Array.isArray(c) && c[0] != null && c[1] != null && c[0] !== '' && c[1] !== '').map(c => ({ lat: Number(c[0]), lng: Number(c[1]) })).filter(enItalia);
  if (!xs.length) return null;
  const med = k => { const v = xs.map(c => c[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  return { lat: med('lat'), lng: med('lng') };
}

export function urlPhoton({ texto, centro = null, idioma = 'en', limite = 10, medio = 0.3 }) {
  const p = new URLSearchParams({ q: String(texto || '').trim().slice(0, 200), limit: String(Math.min(15, Math.max(1, limite))), lang: idioma === 'en' ? 'en' : 'default' });
  const ok = enItalia(centro);   // un centro vacío o fuera de Italia no acota: se busca en toda Italia
  const caja = ok ? [centro.lng - medio, centro.lat - medio, centro.lng + medio, centro.lat + medio] : ITALIA;
  p.set('bbox', caja.map(n => n.toFixed(2)).join(',')); // solo el recuadro (unos 30 km de lado, a 1 km): nunca un punto exacto
  return `${PHOTON}?${p}`;
}

const txt = x => (typeof x === 'string' && x.trim() ? x.trim() : null);
// Respuesta de Photon (GeoJSON) → la forma de /lugares/buscar ([{place_id, nombre, secundario, fuente:'osm'}]) más lat, lng y dirección,
// para que la ficha se arme sin otra consulta. Fuera: sin nombre, sin coordenadas, fuera de Italia. Sin repetidos.
export function dePhoton(geo, texto = '') {
  const vistos = new Set(), out = [];
  for (const f of Array.isArray(geo?.features) ? geo.features : []) {
    const p = f?.properties || {}, c = f?.geometry?.coordinates;
    const nombre = txt(p.name), tipo = TIPO[p.osm_type], id = String(p.osm_id ?? '');
    const lng = Number(c?.[0]), lat = Number(c?.[1]);
    if (!nombre || !tipo || !/^\d{1,15}$/.test(id) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (p.countrycode && String(p.countrycode).toUpperCase() !== 'IT') continue;
    if (lng < ITALIA[0] || lng > ITALIA[2] || lat < ITALIA[1] || lat > ITALIA[3]) continue;
    const calle = [txt(p.street), txt(p.housenumber)].filter(Boolean).join(' ');
    const secundario = [calle, txt(p.district) || txt(p.locality), txt(p.city) || txt(p.county)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
    const place_id = `osm-${tipo}-${id}`;
    // v53 (COMER-06): solo el mismo id es repetido aquí; el mismo nombre en la misma ciudad lo agrupa agruparYOrdenar únicamente si está a menos de MISMO_SITIO_M (otra sucursal es otro lugar).
    if (vistos.has(place_id)) continue; vistos.add(place_id);
    out.push({ place_id, nombre, secundario, fuente: 'osm', lat, lng, direccion: [calle, txt(p.postcode), txt(p.city)].filter(Boolean).join(', ') || null, clase: txt(p.osm_key) });
  }
  const q = plano(texto), lleva = x => (q.length >= 2 && plano(x.nombre).includes(q) ? 0 : 1), nivel = x => NIVEL[x.clase] ?? 3;
  return agruparYOrdenar(out.map((x, i) => ({ x, i })).sort((a, b) => (lleva(a.x) - lleva(b.x)) || (nivel(a.x) - nivel(b.x)) || (a.i - b.i)).map(({ x }) => x));
}

// Resultados casi iguales para el mismo sitio (ola 4): se agrupan SOLO con evidencia (mismo place_id / id del proveedor, o el mismo nombre normalizado
// con coordenadas a menos de MISMO_SITIO_M metros); sin evidencia se quedan los dos. Entre los que comparten nombre, primero el de dirección completa.
export const MISMO_SITIO_M = 60;
const metros = (a, b) => { const R = 6371000, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dg = r(b.lng - a.lng), h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const coord = x => x && x.lat != null && x.lng != null && x.lat !== '' && x.lng !== '' && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)) ? { lat: Number(x.lat), lng: Number(x.lng) } : null;
// Cuánto dice la dirección: partes separadas por coma, más 2 si lleva número (calle y número). «Ostiense, Rome» pesa 2; «Via Ostiense 106, Rome» pesa 4.
export const completitudDireccion = x => { const d = String(x?.direccion || x?.secundario || '').trim(); return d ? d.split(',').filter(t => t.trim()).length + (/\d/.test(d) ? 2 : 0) : 0; };
// Ola 5 (LED-131, LED-186): una dirección que es el nombre del lugar (o solo lo repite) no sirve como dirección. Compara palabras sin acentos ni signos.
const palabrasDir = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
export const direccionRepiteNombre = (nombre, direccion) => { const d = palabrasDir(direccion); if (!d.length) return false; const n = new Set(palabrasDir(nombre)); return d.every(w => n.has(w)); };
const idsDe = x => [x?.place_id, x?.proveedor_id].filter(v => v != null && v !== '').map(String);
export function mismoSitio(a, b) {
  if (!a || !b) return false;
  if (idsDe(a).some(i => idsDe(b).includes(i))) return true;
  const na = plano(a.nombre), nb = plano(b.nombre), ca = coord(a), cb = coord(b);
  return !!na && na === nb && !!ca && !!cb && metros(ca, cb) < MISMO_SITIO_M;
}
// Función pura: lista de resultados → lista sin repetidos evidentes y con la dirección completa primero entre los que comparten nombre.
export function agruparYOrdenar(lista) {
  const xs = Array.isArray(lista) ? lista.filter(Boolean) : [], out = [];
  for (const x of xs) {
    const i = out.findIndex(y => mismoSitio(y, x));
    if (i < 0) { out.push(x); continue; }
    const [mejor, otro] = completitudDireccion(x) > completitudDireccion(out[i]) ? [x, out[i]] : [out[i], x];
    const fusion = { ...mejor }; for (const k of Object.keys(otro)) if (fusion[k] == null || fusion[k] === '') fusion[k] = otro[k];
    out[i] = fusion;
  }
  // Familias por nombre normalizado: la familia ocupa el lugar de su primer miembro; dentro de ella, dirección más completa primero (estable).
  const fam = new Map(); out.forEach((x, i) => { const k = plano(x.nombre) || '#' + i; if (!fam.has(k)) fam.set(k, []); fam.get(k).push(x); });
  const res = [], hechas = new Set();
  for (const x of out) { const k = plano(x.nombre) || '#' + out.indexOf(x); if (hechas.has(k)) continue; hechas.add(k); res.push(...fam.get(k).map((y, i) => ({ y, i })).sort((a, b) => (completitudDireccion(b.y) - completitudDireccion(a.y)) || (a.i - b.i)).map(({ y }) => y)); }
  return res;
}

// Resultado de dePhoton → la forma de /lugares/ficha (la de la tabla lugares). Solo lo que OSM trae.
export function fichaPhoton(x, { hoy = null } = {}) {
  const m = /^osm-(node|way|relation)-(\d{1,15})$/.exec(String(x?.place_id || '')); if (!m) return null;
  const url = `https://www.openstreetmap.org/${m[1]}/${m[2]}`;
  return { id: x.place_id, nombre: x.nombre ?? null, direccion: x.direccion || x.secundario || null, lat: x.lat ?? null, lng: x.lng ?? null,
    horario: null, abre_ese_dia: null, google: null, google_n: null, precio_nivel: null, web: null, tel: null, maps_url: null, reservable: null, vegetariano: null,
    resumen: null, foto_url: null, foto_credito: null, foto_credito_url: null, fuente: 'osm', verificado: { fuente: url, fecha: hoy } };   // maps_url va vacío a propósito: la app abre Maps en las coordenadas, que es lo que sirve para llegar; la página de OSM queda como fuente
}

// Busca primero alrededor del día; si ahí no hay nada, en toda Italia añadiendo la ciudad al texto. Lanza si Photon no responde.
export async function buscarPhoton({ texto, centro = null, ciudad = '', idioma = 'en', pedir = (u, i) => fetch(u, i), plazoMs = 6000, signal = null }) {
  // v53 (COMER-09): `signal` cancela la petición anterior cuando llega otra búsqueda; el plazo sigue corriendo aparte.
  const una = async url => { const r = await pedir(url, { headers: { accept: 'application/json' }, signal: signal && AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(plazoMs)]) : (signal || AbortSignal.timeout(plazoMs)) }); if (!r.ok) throw new Error('Photon ' + r.status); return dePhoton(await r.json(), texto); };
  const cerca = await una(urlPhoton({ texto, centro, idioma }));
  if (cerca.length || !enItalia(centro)) return cerca;
  return una(urlPhoton({ texto: [texto, ciudad].filter(Boolean).join(' '), centro: null, idioma }));
}
