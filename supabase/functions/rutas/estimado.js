// Modo sin llaves (9-dic-2026: no se pone GOOGLE_PLACES_KEY): estimado en línea recta, la MISMA fórmula que web/motor/tiempos.js (capa 0):
// haversine (R = 6 371 008,8 m) × factor de calle 1.3 ÷ 4,5 km/h a pie, en minutos con decimales. Un punto sin coordenadas (solo placeId) da null.
export const FACTOR_CALLE = 1.3;
export const VELOCIDAD_PIE_KMH = 4.5;
export function distM(a, b) {
  const R = 6371008.8, rad = Math.PI / 180;
  const df = (b.lat - a.lat) * rad, dl = (b.lng - a.lng) * rad;
  const h = Math.sin(df / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const minutosLineaRecta = (a, b) => (distM(a, b) * FACTOR_CALLE / 1000) / VELOCIDAD_PIE_KMH * 60;
const coord = w => { const l = w?.waypoint?.location?.latLng; return Number.isFinite(l?.latitude) && Number.isFinite(l?.longitude) ? { lat: l.latitude, lng: l.longitude } : null; };
// {origins, destinations} (forma de computeRouteMatrix) → {estimado:true, fuente:'linea_recta', modo:'WALK', min:[{originIndex, destinationIndex, min}]}
export function matrizEstimada(origins, destinations) {
  const min = [];
  origins.forEach((o, i) => destinations.forEach((d, j) => { const a = coord(o), b = coord(d); min.push({ originIndex: i, destinationIndex: j, min: a && b ? minutosLineaRecta(a, b) : null }); }));
  return { estimado: true, fuente: 'linea_recta', modo: 'WALK', min };
}
