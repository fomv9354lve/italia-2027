// Pruebas de supabase/functions/lugares/logica.js con respuestas escritas a mano (forma oficial de Places API (New)).
// Uso: node scripts/prueba_lugares.mjs   → termina en «ok N pruebas»
import { VIAJE } from './fixtures/viaje_sintetico.mjs'; // viaje sintético (sep-2029): el 3 es lunes
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { convertirHorario, abreEseDia as abreEseDiaBase, normalizar, sugerencias, cuerpoAutocomplete, centroDe, precioNivel, dowDelViaje, fotoNombre, FIELD_MASK, planResolver, leerEnlaceMaps, urlDeMaps, cuerpoSearchText, primerLugar, SEARCH_MASK, CAJA_ITALIA, MASCARA_DETALLE_MINIMO, lugarDeDetalle } from '../supabase/functions/lugares/logica.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/places_fixtures.json', import.meta.url), 'utf8'));
let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };

prueba('día de la semana según el mes de la fila de viaje; sin fila no se sabe', () => { assert.equal(dowDelViaje(3, VIAJE), 'lun'); assert.equal(dowDelViaje(9, VIAJE), 'dom'); assert.equal(dowDelViaje(3, null), null); });
const abreEseDia = (h, d) => abreEseDiaBase(h, d, VIAJE);

prueba('autocomplete → sugerencias, ignora queryPrediction', () => {
  assert.deepEqual(sugerencias(fx.autocomplete), [{ place_id: 'ChIJaaa', nombre: 'Da Enzo al 29', secundario: 'Via dei Vascellari, Roma, Italia' }]);
  assert.deepEqual(sugerencias({}), []);
});
prueba('cuerpo de autocomplete: región it, sesgo a la ciudad, token', () => {
  const c = cuerpoAutocomplete({ texto: 'enzo', ciudad: 'Roma', idioma: 'es', sessionToken: 't1' });
  assert.deepEqual(c.includedRegionCodes, ['it']);
  assert.equal(c.locationBias.circle.center.latitude, 41.9028);
  assert.equal(c.sessionToken, 't1'); assert.equal(c.languageCode, 'es');
  assert.equal(cuerpoAutocomplete({ texto: 'x', ciudad: 'Marte' }).locationBias, undefined);
  assert.equal(cuerpoAutocomplete({ texto: 'x', ciudad: 'Roma', lat: 1, lng: 2 }).locationBias.circle.center.longitude, 2);
});
prueba('centros: todas las ciudades y alias', () => {
  for (const c of ['Roma', 'Nápoles', 'Pompeya', 'Florencia', 'Siena', 'San Gimignano', 'Venecia']) assert.ok(centroDe(c), c);
  assert.equal(centroDe('napoles').lat, centroDe('Napoli').lat);
});
prueba('FieldMask sin espacios y con los campos pedidos', () => {
  assert.ok(!FIELD_MASK.includes(' '));
  for (const f of ['displayName', 'regularOpeningHours', 'reservable', 'servesVegetarianFood', 'photos', 'editorialSummary']) assert.ok(FIELD_MASK.split(',').includes(f), f);
});

// Cierre en lunes
prueba('cierra en lunes: lun = null, abre_ese_dia false el 3 (lunes)', () => {
  const h = convertirHorario(fx.restaurante_cierra_lunes.regularOpeningHours);
  assert.equal(h.lun, null);
  assert.deepEqual(h.mar, [['12:30', '15:00'], ['19:30', '23:00']]);
  assert.deepEqual(h.dom, [['12:30', '15:00']]);
  assert.equal(abreEseDia(h, 3), false);
  assert.equal(abreEseDia(h, 4), true);   // martes
  assert.equal(abreEseDia(h, 10), false); // otro lunes
});
// Cruza medianoche
prueba('cruza la medianoche: cierre menor que apertura, y la víspera cuenta', () => {
  const h = convertirHorario(fx.bar_cruza_medianoche.regularOpeningHours);
  assert.deepEqual(h.vie, [['20:00', '02:00']]);
  assert.deepEqual(h.sab, [['20:00', '02:00']]);
  assert.equal(h.dom, null);
  assert.equal(abreEseDia(h, 7), true);  // viernes 7
  assert.equal(abreEseDia(h, 9), true);  // domingo 9: abre por el tramo del sábado
  assert.equal(abreEseDia(h, 10), false); // lunes: el domingo no abre
});
// Sin horario
prueba('sin horario: horario y abre_ese_dia en null', () => {
  const f = normalizar(fx.sin_horario, { d: 5, hoy: '2026-12-09' });
  assert.equal(f.horario, null); assert.equal(f.abre_ese_dia, null);
  assert.equal(f.google, null); assert.equal(f.precio_nivel, null); assert.equal(f.foto_url, null);
  assert.equal(convertirHorario({ periods: [] }), null);
});
// 24 h
prueba('abierto 24 h: todos los días 00:00–24:00', () => {
  const h = convertirHorario(fx.abierto_24h.regularOpeningHours);
  for (const d of Object.keys(h)) assert.deepEqual(h[d], [['00:00', '24:00']]);
  assert.equal(abreEseDia(h, 3), true); assert.equal(abreEseDia(h, 9), true);
});
prueba('24 h con un periodo por día (cierra 00:00 del día siguiente)', () => {
  const periods = [0, 1, 2, 3, 4, 5, 6].map(d => ({ open: { day: d, hour: 0, minute: 0 }, close: { day: (d + 1) % 7, hour: 0, minute: 0 } }));
  const h = convertirHorario({ periods });
  assert.deepEqual(h.mar, [['00:00', '24:00']]);
  assert.equal(abreEseDia(h, 4), true);
});

prueba('normalizar: forma completa de la tabla lugares', () => {
  const p = fx.restaurante_cierra_lunes;
  const f = normalizar(p, { d: 4, viaje: VIAJE, hoy: '2026-12-09', fotoUrl: 'https://lh3.googleusercontent.com/x' });
  assert.equal(f.id, 'g:ChIJaaa');
  assert.equal(f.nombre, 'Da Enzo al 29');
  assert.equal(f.direccion, 'Via dei Vascellari, 29, 00153 Roma RM, Italia');
  assert.equal(f.lat, 41.8886); assert.equal(f.lng, 12.4770);
  assert.equal(f.google, 4.5); assert.equal(f.google_n, 9120);
  assert.equal(f.precio_nivel, 2);
  assert.equal(f.web, 'https://www.daenzoal29.com/'); assert.equal(f.tel, '06 581 2260');
  assert.equal(f.maps_url, 'https://maps.google.com/?cid=111');
  assert.equal(f.reservable, true); assert.equal(f.vegetariano, true);
  assert.equal(f.foto_url, 'https://lh3.googleusercontent.com/x'); assert.equal(f.foto_credito, 'Ana Pérez');
  assert.equal(f.fuente, 'Google Places');
  assert.deepEqual(f.verificado, { fuente: 'https://maps.google.com/?cid=111', fecha: '2026-12-09' });
  assert.equal(f.abre_ese_dia, true);
  assert.equal(fotoNombre(p), 'places/ChIJaaa/photos/AUc7tX'); // solo la primera
  assert.equal(fotoNombre(fx.sin_horario), null);
});
prueba('precio: enumeraciones', () => {
  assert.equal(precioNivel('PRICE_LEVEL_FREE'), 0); assert.equal(precioNivel('PRICE_LEVEL_VERY_EXPENSIVE'), 4);
  assert.equal(precioNivel('PRICE_LEVEL_UNSPECIFIED'), null); assert.equal(precioNivel(undefined), null);
});

// ---- Resolver ----
prueba('resolver: place_id directo y por parámetros', () => {
  assert.deepEqual(planResolver('ChIJaaaaaaaaaaaa'), { tipo: 'place_id', place_id: 'ChIJaaaaaaaaaaaa' });
  assert.equal(planResolver('https://www.google.com/maps/search/?api=1&query=x&query_place_id=ChIJN1t_tDeuEmsRUsoyG83frY4').place_id, 'ChIJN1t_tDeuEmsRUsoyG83frY4');
  assert.equal(planResolver('https://www.google.com/maps?q=place_id:ChIJN1t_tDeuEmsRUsoyG83frY4').place_id, 'ChIJN1t_tDeuEmsRUsoyG83frY4');
  assert.equal(planResolver('https://www.google.com/maps/place/X/data=!4m2!3m1!1sChIJN1t_tDeuEmsRUsoyG83frY4').place_id, 'ChIJN1t_tDeuEmsRUsoyG83frY4');
});
prueba('resolver: /place/NOMBRE/@lat,lng/data=!1s0x…:0x… → nombre, coordenadas y cid; búsqueda por texto', () => {
  const url = 'https://www.google.com/maps/place/Da+Enzo+al+29/@41.8886,12.4698,17z/data=!3m1!4b1!4m6!3m5!1s0x132f6048cd5a1f95:0x1d9b1e8d0e5a1c2f!8m2!3d41.8886123!4d12.4698456';
  const d = leerEnlaceMaps(url);
  assert.equal(d.nombre, 'Da Enzo al 29'); assert.equal(d.lat, 41.8886123); assert.equal(d.lng, 12.4698456);
  assert.equal(d.cid, BigInt('0x1d9b1e8d0e5a1c2f').toString()); assert.equal(d.place_id, undefined);
  assert.deepEqual(planResolver(url), { tipo: 'buscar', texto: 'Da Enzo al 29', lat: 41.8886123, lng: 12.4698456 });
});
prueba('resolver: ?q= con texto, ?q= con coordenadas, ?cid=', () => {
  assert.equal(planResolver('https://www.google.com/maps?q=Armando+al+Pantheon+Roma').texto, 'Armando al Pantheon Roma');
  assert.equal(planResolver('https://maps.google.com/?q=41.89,12.47').tipo, 'error');
  const c = planResolver('https://maps.google.com/?cid=1234567890123');
  assert.equal(c.tipo, 'cid'); assert.equal(c.cid, '1234567890123'); assert.ok(c.url.startsWith('https://www.google.com/maps?cid='));
});
prueba('resolver: enlace corto pide seguir la redirección; dominios ajenos se rechazan', () => {
  assert.equal(planResolver('mira esto https://maps.app.goo.gl/AbC123xyz ¡rico!').tipo, 'corto');
  assert.equal(planResolver('https://goo.gl/maps/AbC123').tipo, 'corto');
  assert.equal(planResolver('https://evil.example.com/maps/place/X').tipo, 'error');
  assert.equal(planResolver('https://google.com.evil.io/maps/place/X').tipo, 'error');
  assert.equal(planResolver('https://goo.gl/otra').tipo, 'error');
  assert.equal(urlDeMaps('http://169.254.169.254/'), null);
});
prueba('resolver: texto libre y vacío', () => {
  assert.deepEqual(planResolver('Trattoria Mario'), { tipo: 'buscar', texto: 'Trattoria Mario' });
  assert.equal(planResolver('  ').tipo, 'error');
});
prueba('searchText: cuerpo acotado a Italia y a la ciudad; máscara con prefijo places.', () => {
  const c = cuerpoSearchText({ texto: 'Armando al Pantheon', ciudad: 'Roma', idioma: 'es' });
  assert.equal(c.regionCode, 'IT'); assert.equal(c.languageCode, 'es'); assert.equal(c.textQuery, 'Armando al Pantheon Roma');
  const r = c.locationRestriction.rectangle;
  assert.ok(r.low.latitude < 41.9028 && r.high.latitude > 41.9028 && r.low.longitude < 12.4964 && r.high.longitude > 12.4964);
  assert.ok(r.high.latitude - r.low.latitude < 1);
  assert.deepEqual(cuerpoSearchText({ texto: 'x', ciudad: 'Marte' }).locationRestriction.rectangle, CAJA_ITALIA);
  assert.equal(cuerpoSearchText({ texto: 'Roma Termini', ciudad: 'Roma' }).textQuery, 'Roma Termini');
  assert.ok(SEARCH_MASK.split(',').every(f => f.startsWith('places.')) && !SEARCH_MASK.includes(' '));
});
prueba('primerLugar: toma el primero y descarta lo que cae fuera de Italia', () => {
  const ok = primerLugar({ places: [{ id: 'ChIJx', displayName: { text: 'Armando' }, formattedAddress: 'Salita de’ Crescenzi 31, Roma', location: { latitude: 41.899, longitude: 12.476 } }] });
  assert.equal(ok.place_id, 'ChIJx'); assert.equal(ok.nombre, 'Armando');
  assert.equal(primerLugar({ places: [{ id: 'ChIJy', location: { latitude: 48.85, longitude: 2.35 } }] }), null);
  assert.equal(primerLugar({}), null);
});

// ---- Ronda 2 parte A (Codex): A7 (lugares) ----
prueba('A7: la máscara de la ficha pide id; una respuesta sin id usa el de la solicitud y nunca da «g:» vacío', () => {
  assert.ok(FIELD_MASK.split(',').includes('id'), 'FIELD_MASK debe incluir id');
  const sinId = { displayName: { text: 'Da Enzo' }, formattedAddress: 'Roma' };
  assert.equal(normalizar(sinId, { idRespaldo: 'ChIJabcdefghijk' }).id, 'g:ChIJabcdefghijk');
  assert.equal(normalizar(sinId, {}), null, 'sin identidad no hay ficha');
  assert.equal(normalizar({ ...sinId, id: '' }, { idRespaldo: '' }), null);
  assert.equal(normalizar({ ...sinId, id: 'ChIJxxxxxxxxxx' }, {}).id, 'g:ChIJxxxxxxxxxx');
});
prueba('A7: el resolver de un place_id trae su nombre (detalle mínimo), no deja nombre:null', () => {
  assert.equal(MASCARA_DETALLE_MINIMO, 'id,displayName,formattedAddress,location');
  const p = lugarDeDetalle({ id: 'ChIJabcdefghijk', displayName: { text: 'Da Enzo' }, formattedAddress: 'Via X', location: { latitude: 41.9, longitude: 12.4 } });
  assert.equal(p.nombre, 'Da Enzo'); assert.equal(p.place_id, 'ChIJabcdefghijk'); assert.equal(lugarDeDetalle({}), null); assert.equal(lugarDeDetalle({ id: 'ChIJabcdefghijk', location: { latitude: 10, longitude: 12 } }), null, 'fuera de Italia');
});

console.log(`ok ${n} pruebas`);
