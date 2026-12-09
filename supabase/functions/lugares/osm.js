// Modo sin llaves (decisión del organizador, 9-dic-2026: no se pone GOOGLE_PLACES_KEY). Búsqueda con Nominatim de OpenStreetMap.
// Política de uso de Nominatim: User-Agent que identifique la app (genérico, sin correo ni datos personales), máximo 1 consulta por segundo,
// resultados en caché. Lo que OSM no da queda en null: nunca se inventa. Lógica pura más una cola; se prueba con scripts/prueba_sin_llaves.mjs.
import { centroDe, CAJA_ITALIA } from './logica.js';

export const NOMINATIM = 'https://nominatim.openstreetmap.org';
export const UA_OSM = 'Insieme-viaje/1.0';
export const PLAZO_OSM_MS = 5000;
export const ESPACIO_OSM_MS = 1000;
const TIPOS = { node: 'N', way: 'W', relation: 'R' };

// Identificador estable de un objeto de OSM: «osm-node-123». La ficha lo reconoce (no es un place_id de Google).
export const RE_ID_OSM = /^osm-(node|way|relation)-(\d{1,15})$/;
export const idOsm = r => (TIPOS[r?.osm_type] && /^\d{1,15}$/.test(String(r?.osm_id ?? '')) ? `osm-${r.osm_type}-${r.osm_id}` : null);

const comunes = () => ({ format: 'jsonv2', countrycodes: 'it', 'accept-language': 'es' });
export function urlBusqueda({ texto, ciudad, limite = 5 }) {
  const q = [String(texto || '').trim().slice(0, 200), String(ciudad || '').trim().slice(0, 60)].filter(Boolean).join(', ');
  const p = new URLSearchParams({ q, ...comunes(), limit: String(Math.min(10, Math.max(1, limite))) });
  const c = centroDe(ciudad);
  if (c) p.set('viewbox', [c.lng - 0.25, c.lat + 0.25, c.lng + 0.25, c.lat - 0.25].join(',')); // sesgo (bounded=0): no excluye otras zonas
  return `${NOMINATIM}/search?${p}`;
}
export function urlFicha(id) {
  const m = RE_ID_OSM.exec(String(id || '')); if (!m) return null;
  return `${NOMINATIM}/lookup?${new URLSearchParams({ osm_ids: TIPOS[m[1]] + m[2], ...comunes(), extratags: '1' })}`;
}
const enItalia = (lat, lng) => lat >= CAJA_ITALIA.low.latitude && lat <= CAJA_ITALIA.high.latitude && lng >= CAJA_ITALIA.low.longitude && lng <= CAJA_ITALIA.high.longitude;
const num = x => { const n = Number.parseFloat(x); return Number.isFinite(n) ? n : null; };
const nombreDe = r => (typeof r?.name === 'string' && r.name.trim() ? r.name.trim() : String(r?.display_name || '').split(',')[0].trim() || null);
const restoDe = r => { const partes = String(r?.display_name || '').split(',').map(s => s.trim()).filter(Boolean); return partes.slice(1).join(', '); };
const urlOsm = r => (TIPOS[r?.osm_type] ? `https://www.openstreetmap.org/${r.osm_type}/${r.osm_id}` : null);

// Búsqueda → la forma de /lugares/buscar ([{place_id, nombre, secundario}]) con fuente:'osm'.
export function sugerenciasOsm(arr) {
  return (Array.isArray(arr) ? arr : []).map(r => ({ r, id: idOsm(r), nombre: nombreDe(r) })).filter(x => x.id && x.nombre)
    .map(({ r, id, nombre }) => ({ place_id: id, nombre, secundario: restoDe(r), fuente: 'osm' }));
}
// Primer resultado en Italia → la forma de /lugares/resolver ({place_id, nombre, direccion, lat, lng}) con fuente:'osm'.
export function primerLugarOsm(arr) {
  for (const r of Array.isArray(arr) ? arr : []) {
    const id = idOsm(r), lat = num(r?.lat), lng = num(r?.lon);
    if (!id || lat === null || lng === null || !enItalia(lat, lng)) continue;
    return { place_id: id, nombre: nombreDe(r) ?? '', direccion: r.display_name ?? '', lat, lng, fuente: 'osm' };
  }
  return null;
}
// Lookup → la forma de /lugares/ficha (la de la tabla lugares). Solo lo que OSM trae; lo demás, null.
export function fichaOsm(r, { hoy = null } = {}) {
  const id = idOsm(r); if (!id) return null;
  const t = r.extratags && typeof r.extratags === 'object' ? r.extratags : {};
  const texto = x => (typeof x === 'string' && x.trim() ? x.trim() : null);
  return {
    id, nombre: nombreDe(r), direccion: r.display_name ?? null, lat: num(r.lat), lng: num(r.lon),
    horario: null, abre_ese_dia: null, google: null, google_n: null, precio_nivel: null,
    web: texto(t.website) ?? texto(t['contact:website']), tel: texto(t.phone) ?? texto(t['contact:phone']),
    maps_url: urlOsm(r), reservable: null, vegetariano: null, resumen: null,
    foto_url: null, foto_credito: null, foto_credito_url: null,
    fuente: 'osm', verificado: { fuente: urlOsm(r), fecha: hoy },
  };
}

// Cola: una consulta a la vez y ESPACIO_OSM_MS entre el FIN de una y el inicio de la siguiente (más estricto que «1 por segundo»).
// Caché por URL (Nominatim pide cachear). `pedir(url, init)` es fetch; el plazo es corto.
export function clienteOsm({ pedir = (u, i) => fetch(u, i), espera = ms => new Promise(r => setTimeout(r, ms)), cacheMs = 24 * 3600e3, ahora = () => Date.now() } = {}) {
  let cola = Promise.resolve(); const cache = new Map();
  async function una(url) {
    const r = await pedir(url, { headers: { 'user-agent': UA_OSM, accept: 'application/json' }, signal: AbortSignal.timeout(PLAZO_OSM_MS) });
    if (!r.ok) throw new Error('Nominatim ' + r.status);
    return r.json();
  }
  return function consultar(url) {
    const c = cache.get(url); if (c && ahora() - c.t < cacheMs) return Promise.resolve(c.v);
    const turno = cola.then(() => una(url));
    cola = turno.then(() => espera(ESPACIO_OSM_MS), () => espera(ESPACIO_OSM_MS));
    return turno.then(v => { cache.set(url, { t: ahora(), v }); return v; });
  };
}
