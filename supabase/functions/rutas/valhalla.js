// Proveedor de tiempos a pie: servidor público de Valhalla de FOSSGIS (OpenStreetMap). Módulo puro: sin Deno, con fetch, reloj y espera inyectados.
// Documentación (matriz, `sources_to_targets`, costing `pedestrian`): https://valhalla.github.io/valhalla/api/matrix/ (la dirección .../api/matrix/api-reference/ redirige ahí).
//   - Petición: POST {sources:[{lat,lon}], targets:[{lat,lon}], costing:'pedestrian', units:'kilometers', verbose:true}.
//   - Respuesta: sources_to_targets[i][j] = {from_index, to_index, time (SEGUNDOS), distance (KILÓMETROS con units 'kilometers'), cost}; par sin ruta: time y distance null.
//   - Error de petición (por ejemplo un punto sin calle cerca): HTTP 400 con {error_code, error, status_code, status}; falla la matriz entera.
// Condiciones de uso de FOSSGIS (https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen): máximo 1 solicitud por segundo, User-Agent propio,
// atribución a OpenStreetMap, sin garantía de disponibilidad. Por eso: candado de 1 s, un reintento, y línea recta como respaldo SIEMPRE.
// Solo viajan coordenadas: ningún nombre, identificador de viajero ni ubicación en vivo entra a este módulo ni sale de él hacia el servidor.
import { matrizEstimada } from './estimado.js';

export const URL_VALHALLA = 'https://valhalla1.openstreetmap.de/sources_to_targets';
export const USER_AGENT = 'Insieme-viaje/1 (app privada de dos viajeros)';
// La documentación no publica el límite del servidor de FOSSGIS: se queda corto a propósito (el menor entre este y el de la función, 625).
export const TOPE_ELEMENTOS = 100;
export const TIEMPO_LIMITE_MS = 6000;
export const SEPARACION_MS = 1100;

const num = x => typeof x === 'number' && Number.isFinite(x);
const coord = w => { const l = w?.waypoint?.location?.latLng; return num(l?.latitude) && num(l?.longitude) ? { lat: l.latitude, lon: l.longitude } : null; };
const espera = ms => new Promise(ok => setTimeout(ok, ms));

/** Candado en memoria: espacia las salidas al menos `separacion` ms. Devuelve esperar():Promise. */
export function crearLimitador({ separacion = SEPARACION_MS, ahora = () => Date.now(), dormir = espera } = {}) {
  let libre = 0;
  return async function esperar() {
    const t = ahora(), mio = Math.max(t, libre);
    libre = mio + separacion;                    // se reserva el turno antes de dormir: dos llamadas simultáneas quedan en fila
    if (mio > t) await dormir(mio - t);
  };
}
export const limitadorGlobal = crearLimitador();

/**
 * {origins, destinations} (forma de cuerpoMatriz) → cuerpo para Valhalla con SOLO coordenadas, más los índices originales de lo que sí viajó.
 * Los puntos sin coordenadas (solo placeId) no viajan. Sin ninguno de un lado: cuerpo null.
 */
export function aSolicitudValhalla(origins, destinations) {
  const oi = [], di = [], sources = [], targets = [];
  origins.forEach((w, i) => { const c = coord(w); if (c) { oi.push(i); sources.push({ lat: c.lat, lon: c.lon }); } });
  destinations.forEach((w, j) => { const c = coord(w); if (c) { di.push(j); targets.push({ lat: c.lat, lon: c.lon }); } });
  if (!sources.length || !targets.length) return { cuerpo: null, oi, di };
  return { cuerpo: { sources, targets, costing: 'pedestrian', units: 'kilometers', verbose: true }, oi, di };
}

/** Respuesta de Valhalla → elementos con el MISMO formato que lee leerMatriz del cliente (duration 'NNs', distanceMeters, condition). Null si la forma no es la esperada. */
export function deValhalla(resp, oi, di) {
  const m = resp?.sources_to_targets;
  if (!Array.isArray(m)) return null;
  const out = [];
  for (const fila of m) {
    if (!Array.isArray(fila)) return null;
    for (const e of fila) {
      const i = oi[e?.from_index], j = di[e?.to_index];
      if (i == null || j == null) continue;
      if (!num(e.time) || e.time < 0) { out.push({ originIndex: i, destinationIndex: j, condition: 'ROUTE_NOT_FOUND' }); continue; }
      out.push({ originIndex: i, destinationIndex: j, duration: `${Math.round(e.time)}s`, distanceMeters: num(e.distance) ? Math.round(e.distance * 1000) : null, condition: 'ROUTE_EXISTS' });
    }
  }
  return out;
}

/** Respaldo: estimado en línea recta, marcado para que el cliente sepa que NO es ruta real. */
export const respaldo = (origins, destinations, motivo) => ({ ...matrizEstimada(origins, destinations), respaldo: true, motivo });

async function unIntento(cuerpo, { fetch: f, tiempoMs }) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), tiempoMs);
  try {
    const r = await f(URL_VALHALLA, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': USER_AGENT }, body: JSON.stringify(cuerpo), signal: ctl.signal });
    if (!r.ok) return { ok: false, reintentable: r.status >= 500 || r.status === 429, motivo: 'http ' + r.status };
    let j; try { j = await r.json(); } catch { return { ok: false, reintentable: false, motivo: 'respuesta ilegible' }; }
    return { ok: true, j };
  } catch (e) { return { ok: false, reintentable: true, motivo: ctl.signal.aborted ? 'tiempo agotado' : 'red' }; }
  finally { clearTimeout(t); }
}

/**
 * Matriz a pie por Valhalla. Nunca lanza y nunca devuelve algo que deje al cliente sin tiempos:
 *   éxito → arreglo de elementos (formato de leerMatriz);  fallo → {estimado:true, fuente:'linea_recta', respaldo:true, motivo, min:[...]}.
 * opciones: { fetch, limitador, tiempoMs, reintentos (1) }
 */
export async function matrizValhalla(origins, destinations, opciones = {}) {
  const { fetch: f = globalThis.fetch, limitador = limitadorGlobal, tiempoMs = TIEMPO_LIMITE_MS, reintentos = 1 } = opciones;
  const { cuerpo, oi, di } = aSolicitudValhalla(origins, destinations);
  if (!cuerpo) return respaldo(origins, destinations, 'sin coordenadas');
  let motivo = 'sin intento';
  for (let k = 0; k <= reintentos; k++) {
    await limitador();
    const r = await unIntento(cuerpo, { fetch: f, tiempoMs });
    if (r.ok) {
      const els = deValhalla(r.j, oi, di);
      return els ? els : respaldo(origins, destinations, 'respuesta inesperada');
    }
    motivo = r.motivo;
    if (!r.reintentable) break;
  }
  return respaldo(origins, destinations, motivo);
}
