// Prueba de web/lugares_cliente.js (búsqueda de respaldo con Photon). Sin red: la respuesta de ejemplo es la real de «Montemartini» (9-dic-2026), recortada.
import assert from 'node:assert/strict';
import { urlPhoton, dePhoton, fichaPhoton, buscarPhoton, centroCiudad, centroDePuntos } from '../web/lugares_cliente.js';
let n = 0; const ok = async (t, f) => { await f(); n++; };
const F = (name, key, value, type, id, lon, lat, extra = {}) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { name, osm_key: key, osm_value: value, osm_type: type, osm_id: id, countrycode: 'IT', ...extra } });
const MONTE = { features: [
  F('Montemartini', 'natural', 'peak', 'N', 1537046245, 11.4736705, 43.4142385, { city: 'Gaiole in Chianti' }),
  F('Centrale Montemartini', 'tourism', 'museum', 'W', 130039228, 12.478015, 41.8665472, { street: 'Via Ostiense', housenumber: '106', city: 'Rome', postcode: '00154' }),
  F('Monte Martini', 'shop', 'kiosk', 'W', 1063131454, 12.5002064, 41.9033265, { street: 'Via Gaeta', city: 'Rome' }),
  F('Palazzo Montemartini', 'building', 'yes', 'W', 1063131455, 12.5001615, 41.9038489, { street: 'Largo Giovanni Montemartini', city: 'Rome' }),
  F('Montemartini', 'tourism', 'hotel', 'W', 99, 2.35, 48.85, { countrycode: 'FR', city: 'Paris' }),
  F('', 'tourism', 'museum', 'W', 5, 12.4, 41.9), { type: 'Feature', geometry: null, properties: { name: 'Sin coordenadas', osm_type: 'N', osm_id: 7 } },
  F('Centrale Montemartini', 'tourism', 'museum', 'W', 130039228, 12.478015, 41.8665472, { street: 'Via Ostiense', housenumber: '106', city: 'Rome' }),
] };
await ok('la URL lleva el texto, el recuadro del día y el idioma; sin centro, el recuadro es Italia', () => {
  const u = new URL(urlPhoton({ texto: '  Montemartini ', centro: { lat: 41.9028, lng: 12.4964 }, idioma: 'es' }));
  assert.equal(u.origin + u.pathname, 'https://photon.komoot.io/api/'); assert.equal(u.searchParams.get('q'), 'Montemartini');
  assert.equal(u.searchParams.get('bbox'), '12.20,41.60,12.80,42.20'); assert.equal(u.searchParams.get('lang'), 'default'); assert.equal(u.searchParams.get('lat'), null); assert.equal(u.searchParams.get('lon'), null); // nunca un punto exacto
  const v = new URL(urlPhoton({ texto: 'x', idioma: 'en' })); assert.equal(v.searchParams.get('bbox'), '6.60,35.40,18.60,47.10'); assert.equal(v.searchParams.get('lang'), 'en'); assert.equal(v.searchParams.get('lat'), null);
  assert.equal(new URL(urlPhoton({ texto: 'x', centro: { lat: NaN, lng: 1 } })).searchParams.get('bbox'), '6.60,35.40,18.60,47.10');
});
await ok('primero lo que lleva el texto buscado y, dentro de eso, lo que se visita; fuera lo que no es de Italia, lo que no tiene nombre o coordenadas y lo repetido', () => {
  const r = dePhoton(MONTE, 'Montemartini');
  assert.deepEqual(r.map(x => x.nombre), ['Centrale Montemartini', 'Montemartini', 'Palazzo Montemartini', 'Monte Martini']);
  assert.deepEqual(dePhoton({ features: [MONTE.features[2], MONTE.features[1]] }, 'montemartini').map(x => x.nombre), ['Centrale Montemartini', 'Monte Martini'], 'el quiosco «Monte Martini» no gana al museo aunque Photon lo dé primero (caso real del 9-dic)');
  assert.deepEqual(dePhoton(MONTE).map(x => x.nombre), ['Centrale Montemartini', 'Monte Martini', 'Montemartini', 'Palazzo Montemartini'], 'sin texto: solo por tipo de sitio');
  assert.deepEqual(r[0], { place_id: 'osm-way-130039228', nombre: 'Centrale Montemartini', secundario: 'Via Ostiense 106, Rome', fuente: 'osm', lat: 41.8665472, lng: 12.478015, direccion: 'Via Ostiense 106, 00154, Rome', clase: 'tourism' });
  assert.deepEqual(dePhoton(null), []); assert.deepEqual(dePhoton({ features: 'x' }), []);
});
await ok('la ficha trae solo lo que OpenStreetMap da; horario, precio y calificación quedan en null', () => {
  const f = fichaPhoton(dePhoton(MONTE)[0], { hoy: '2032-05-04' });
  assert.equal(f.id, 'osm-way-130039228'); assert.equal(f.lat, 41.8665472); assert.equal(f.maps_url, null);
  for (const k of ['horario', 'abre_ese_dia', 'google', 'google_n', 'precio_nivel', 'web', 'tel', 'resumen', 'foto_url', 'vegetariano', 'reservable', 'maps_url']) assert.equal(f[k], null, k);
  assert.deepEqual(f.verificado, { fuente: 'https://www.openstreetmap.org/way/130039228', fecha: '2032-05-04' }); assert.equal(fichaPhoton({ place_id: 'ChIJ-google' }), null);
});
await ok('busca cerca del día; si no hay nada, en toda Italia con la ciudad en el texto; si Photon falla, lanza', async () => {
  const urls = []; const resp = cuerpo => ({ ok: true, json: async () => cuerpo });
  let r = await buscarPhoton({ texto: 'Montemartini', centro: { lat: 41.9, lng: 12.5 }, ciudad: 'Roma', pedir: async u => { urls.push(u); return resp(MONTE); } });
  assert.equal(urls.length, 1); assert.equal(r[0].nombre, 'Centrale Montemartini');
  urls.length = 0; r = await buscarPhoton({ texto: 'Duomo', centro: { lat: 41.9, lng: 12.5 }, ciudad: 'Siena', pedir: async u => { urls.push(u); return resp(urls.length === 1 ? { features: [] } : { features: [F('Duomo di Siena', 'amenity', 'place_of_worship', 'W', 1, 11.3289, 43.3177, { city: 'Siena' })] }); } });
  assert.equal(urls.length, 2); assert.equal(new URL(urls[1]).searchParams.get('q'), 'Duomo Siena'); assert.equal(r[0].nombre, 'Duomo di Siena');
  await assert.rejects(() => buscarPhoton({ texto: 'x', pedir: async () => ({ ok: false, status: 503 }) }), /Photon 503/);
});
await ok('el centro sale de la ciudad del día; un dato sin coordenadas no cuenta como 0,0 (defecto hallado con el servicio real, 9-dic)', async () => {
  assert.deepEqual(centroCiudad('Roma'), { lat: 41.9028, lng: 12.4964 }); assert.deepEqual(centroCiudad('Naples'), { lat: 40.8518, lng: 14.2681 }); assert.deepEqual(centroCiudad('Nápoles'), { lat: 40.8518, lng: 14.2681 });
  assert.deepEqual(centroCiudad('Siena y San Gimignano'), { lat: 43.3188, lng: 11.3308 }); assert.deepEqual(centroCiudad('Roma → Venecia'), { lat: 41.9028, lng: 12.4964 });
  assert.equal(centroCiudad('Romagnano'), null); assert.equal(centroCiudad(''), null); assert.equal(centroCiudad(undefined), null); assert.equal(centroCiudad('Toronto'), null);
  assert.equal(centroDePuntos([[null, null], [undefined, 3], ['', ''], [0, 0]]), null); assert.equal(centroDePuntos(null), null);
  assert.deepEqual(centroDePuntos([[null, null], [41.89, 12.49], ['41.90', '12.48'], [41.91, 12.50], [48.85, 2.35]]), { lat: 41.9, lng: 12.49 });
  assert.equal(new URL(urlPhoton({ texto: 'x', centro: { lat: 0, lng: 0 } })).searchParams.get('bbox'), '6.60,35.40,18.60,47.10');
  const urls = []; await buscarPhoton({ texto: 'x', centro: { lat: 0, lng: 0 }, ciudad: 'Roma', pedir: async u => { urls.push(u); return { ok: true, json: async () => ({ features: [] }) }; } });
  assert.equal(urls.length, 1, 'con un centro inválido no se repite la consulta');
});
console.log(`ok ${n} pruebas de lugares_cliente`);
