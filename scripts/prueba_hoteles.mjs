// Pruebas de supabase/functions/hoteles/logica.js con respuestas escritas a mano (forma de LiteAPI v3.0). Uso: node scripts/prueba_hoteles.mjs → «ok N»
import assert from 'node:assert/strict';
import { validarBusqueda, paramsHoteles, hotelesDeLista, cuerpoTarifas, combinar, enlaces, enlaceBooking, webOficial, MAX_HOTELES } from '../supabase/functions/hoteles/logica.js';
let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };
const b0 = { ciudad: 'Roma', entrada: '2029-09-03', salida: '2029-09-06', adultos: 2 };

prueba('validación: bien, adultos por defecto y noches', () => {
  const r = validarBusqueda({ ...b0, adultos: undefined }); assert.ok(r.ok); assert.equal(r.v.noches, 3); assert.equal(r.v.adultos, 2); assert.equal(r.v.centro.lat, 41.9028);
});
prueba('validación: errores', () => {
  assert.equal(validarBusqueda({ ...b0, ciudad: ' ' }).motivo, 'city_required');
  assert.equal(validarBusqueda({ ...b0, salida: '2029-09-03' }).motivo, 'bad_dates');
  assert.equal(validarBusqueda({ ...b0, entrada: '2027-02-30' }).motivo, 'bad_dates');
  assert.equal(validarBusqueda({ ...b0, salida: '2027-07-01' }).motivo, 'bad_dates');
  assert.equal(validarBusqueda({ ...b0, adultos: 9 }).motivo, 'bad_adults');
  assert.equal(validarBusqueda(null).motivo, 'city_required');
});
prueba('parámetros: coordenadas para ciudades del viaje, nombre para el resto', () => {
  const q = new URLSearchParams(paramsHoteles(validarBusqueda(b0).v)); assert.equal(q.get('latitude'), '41.9028'); assert.equal(q.get('radius'), '4000'); assert.equal(q.get('countryCode'), null);
  const o = new URLSearchParams(paramsHoteles(validarBusqueda({ ...b0, ciudad: 'Orvieto' }).v)); assert.equal(o.get('cityName'), 'Orvieto'); assert.equal(o.get('countryCode'), 'IT');
});
prueba('lista de hoteles: límite y descarta sin id', () => {
  const data = Array.from({ length: 50 }, (_, i) => ({ id: 'lp' + i, name: 'H' + i, latitude: 1, longitude: 2, stars: 4 })); data.unshift({ name: 'sin id' });
  const h = hotelesDeLista({ data }); assert.equal(h.length, MAX_HOTELES); assert.equal(h[0].id, 'lp0'); assert.deepEqual(hotelesDeLista({}), []);
});
prueba('cuerpo de tarifas', () => {
  assert.deepEqual(cuerpoTarifas(validarBusqueda(b0).v, ['a', 'b']), { hotelIds: ['a', 'b'], occupancies: [{ adults: 2 }], currency: 'EUR', guestNationality: 'MX', checkin: '2029-09-03', checkout: '2029-09-06' });
});
prueba('combinar: más barata por hotel, ordena, sin disponibilidad al final', () => {
  const v = validarBusqueda(b0).v;
  const hs = [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }, { id: 'c', nombre: 'C' }];
  const tf = { data: [
    { hotelId: 'a', roomTypes: [{ offerId: 'o1', rates: [{ name: 'Std', boardName: 'Room only', retailRate: { total: [{ amount: 600, currency: 'EUR' }] } }] }, { offerId: 'o2', rates: [{ retailRate: { total: [{ amount: 450, currency: 'EUR' }] } }] }] },
    { hotelId: 'b', roomTypes: [{ offerId: 'o3', rates: [{ retailRate: { total: [{ amount: '300.5', currency: 'EUR' }] } }] }] },
  ] };
  const r = combinar(hs, tf, v);
  assert.deepEqual(r.map(x => x.id), ['b', 'a', 'c']);
  assert.equal(r[0].total, 300.5); assert.equal(r[0].por_noche, 100.17); assert.equal(r[1].offerId, 'o2'); assert.equal(r[2].disponible, false); assert.equal(r[2].offerId, null);
  assert.equal(combinar(hs, null, v).every(x => !x.disponible), true);
});
prueba('enlaces: Booking con fechas y adultos, Maps, web oficial solo https', () => {
  const r = enlaces({ ...b0, web: 'https://hotel.example/it', nombre: 'Hotel X' });
  assert.deepEqual(r.enlaces.map(e => e.id), ['maps', 'booking', 'oficial']);
  const u = new URL(r.enlaces[1].url); assert.equal(u.hostname, 'www.booking.com'); assert.equal(u.searchParams.get('checkin'), '2029-09-03'); assert.equal(u.searchParams.get('checkout'), '2029-09-06'); assert.equal(u.searchParams.get('group_adults'), '2'); assert.match(u.searchParams.get('ss'), /Roma/);
  assert.equal(new URL(r.enlaces[0].url).searchParams.get('api'), '1'); assert.equal(r.enlaces[0].fechas_prellenadas, false);
  assert.equal(enlaces(b0).enlaces.length, 2); assert.equal(enlaces({ ...b0, web: 'http://x.it' }).enlaces.length, 2);
  assert.equal(enlaces({ ...b0, ciudad: '' }).ok, false);
});
prueba('web oficial: rechaza javascript:, http y credenciales', () => {
  assert.equal(webOficial('javascript:alert(1)'), null); assert.equal(webOficial('https://u:p@x.it'), null); assert.equal(webOficial('https://x.it/a'), 'https://x.it/a'); assert.equal(webOficial(null), null);
});
prueba('el pago nunca lo hace el asistente', () => assert.match(enlaces(b0).pago, /no paga/));
// ---- Ronda 2 parte A (Codex): M13 ----
prueba('M13: una fecha con mes 13 no lanza RangeError: da bad_dates (422)', () => {
  assert.doesNotThrow(() => validarBusqueda({ ...b0, entrada: '2029-13-01', salida: '2027-13-03' }));
  assert.equal(validarBusqueda({ ...b0, entrada: '2029-13-01', salida: '2027-13-03' }).motivo, 'bad_dates');
  assert.equal(validarBusqueda({ ...b0, entrada: '2029-09-00' }).motivo, 'bad_dates');
});
prueba('M13: importe null/vacío/negativo no es «disponible a cero»; solo cuenta la moneda pedida', () => {
  const hs = [{ id: '1', nombre: 'A' }, { id: '2', nombre: 'B' }, { id: '3', nombre: 'C' }, { id: '4', nombre: 'D' }];
  const v = validarBusqueda(b0).v;
  const tar = { data: [
    { hotelId: '1', roomTypes: [{ offerId: 'o1', rates: [{ retailRate: { total: [{ amount: null, currency: 'EUR' }] } }, { retailRate: { total: [{ amount: '', currency: 'EUR' }] } }, { retailRate: { total: [{ amount: -5, currency: 'EUR' }] } }] }] },
    { hotelId: '2', roomTypes: [{ offerId: 'o2', rates: [{ retailRate: { total: [{ amount: 900, currency: 'USD' }] } }] }] },
    { hotelId: '3', roomTypes: [{ offerId: 'o3', rates: [{ retailRate: { total: [{ amount: 300, currency: 'EUR' }] } }] }] },
  ] };
  const f = combinar(hs, tar, v, 'EUR'), por = id => f.find(x => x.id === id);
  assert.equal(por('1').disponible, false, 'importe inválido no es una oferta'); assert.equal(por('1').total, null);
  assert.equal(por('2').total, null, 'USD no se compara con EUR'); assert.equal(por('2').sin_precio_comparable, true); assert.equal(por('2').moneda, 'USD'); assert.equal(por('2').disponible, true);
  assert.equal(por('3').total, 300); assert.equal(por('4').sin_precio_comparable, undefined);
  assert.deepEqual(f.map(x => x.id), ['3', '2', '1', '4'], 'con precio comparable, luego sin precio comparable, luego sin disponibilidad');
});

console.log('ok ' + n);
