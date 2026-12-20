// R9 · p_trip_stays (Node). Lógica pura de la portada de Trip y de Stays: P05.1 (hace cuánto, resumen de documentos),
// C04.3 (estaciones, distancia en línea recta, pago ligado al hotel por identificador). Correr: node scripts/prueba_p9_trip_stays.mjs
import { readFileSync } from 'node:fs';
import { haceTexto, resumenDocs, textoDistancia, estacionDeHotel, distanciaHotelEstacion, estadoPagoHotel } from '../web/trip_hub.js';
import { consolidado } from '../web/gastos_logica.js';
let n = 0, mal = 0;
const ok = (nombre, c, extra) => { n++; if (!c) { mal++; console.log('  FALLA', nombre, extra ?? ''); } };
const est = JSON.parse(readFileSync(new URL('../datos/estaciones.json', import.meta.url), 'utf8'));
const E = est.estaciones;
// --- datos: estaciones.json
ok('C04.3 cada fila trae ciudad, nombre, coordenadas, fuente y consultado', E.length >= 5 && E.every(e => e.ciudad && e.nombre && e.fuente && /^\d{4}-\d{2}-\d{2}$/.test(e.consultado) && Number.isFinite(e.lat) && Number.isFinite(e.lng)));
ok('C04.3 todas las coordenadas caen en Italia', E.every(e => e.lat > 36 && e.lat < 47.5 && e.lng > 6 && e.lng < 19));
ok('C04.3 cada base del itinerario tiene una estación principal', ['Roma', 'Nápoles', 'Florencia', 'Siena', 'Venecia'].every(c => E.filter(e => e.ciudad === c && e.rol === 'principal').length === 1));
ok('C04.3 los nombres pedidos están', ['Roma Termini', 'Napoli Centrale', 'Firenze Santa Maria Novella', 'Venezia Santa Lucia'].every(x => E.some(e => e.nombre === x)));
ok('C04.3 la fuente es OpenStreetMap', E.every(e => /OpenStreetMap/.test(e.fuente)));
// --- estación de un hotel
const hRoma = { ciudad: 'Roma', desde: 3, hasta: 7, lat: 41.9005, lng: 12.5025 };
const p = estacionDeHotel(hRoma, E, []);
ok('C04.3 sin traslado, la estación es la principal de la ciudad', p?.nombre === 'Roma Termini' && p.via === 'principal');
ok('C04.3 distancia a su propia estación es casi cero', distanciaHotelEstacion(hRoma, p) < 30);
const t = estacionDeHotel(hRoma, E, [{ d: 3, de: 'Florencia', a: 'Roma', estacion_llega: 'Roma Tiburtina' }]);
ok('C04.3 un traslado que llega a una estación conocida la hace la de ese hotel', t?.nombre === 'Roma Tiburtina' && t.via === 'traslado');
ok('C04.3 una estación desconocida en el traslado cae a la principal', estacionDeHotel(hRoma, E, [{ d: 3, a: 'Roma', estacion_llega: 'Estación Imaginaria' }])?.via === 'principal');
ok('C04.3 un traslado borrado no cuenta', estacionDeHotel(hRoma, E, [{ d: 3, a: 'Roma', estacion_llega: 'Roma Tiburtina', borrado: 'x' }])?.via === 'principal');
ok('C04.3 una ciudad sin estaciones conocidas da null (no se inventa)', estacionDeHotel({ ciudad: 'Pompeya', desde: 8, hasta: 9 }, E, []) === null);
ok('C04.3 sin lista de estaciones da null', estacionDeHotel(hRoma, null, []) === null && estacionDeHotel(hRoma, [], []) === null);
ok('C04.3 sin coordenadas del hotel no hay distancia', distanciaHotelEstacion({ ciudad: 'Roma' }, p) === null && distanciaHotelEstacion({ lat: null, lng: null }, p) === null && distanciaHotelEstacion({ lat: '', lng: '' }, p) === null);
const loc = distanciaHotelEstacion({ lat: 41.90971, lng: 12.47469 }, p);
ok('C04.3 Hotel Locarno queda a unos 2,6 km de Termini en línea recta', loc > 2400 && loc < 2900, loc);
ok('C04.3 textos de distancia', textoDistancia(347) === '350 m' && textoDistancia(1234) === '1,2 km' && textoDistancia(1234, true) === '1.2 km' && textoDistancia(NaN) === '');
// --- hace cuánto
const ahora = Date.parse('2026-12-10T12:00:00Z');
ok('P05.1 hace 2 h', haceTexto('2026-12-10T10:00:00Z', ahora) === 'hace 2 h' && haceTexto('2026-12-10T10:00:00Z', ahora, true) === '2 h ago');
ok('P05.1 hace unos minutos, ahora mismo y días', haceTexto(ahora - 5 * 60000, ahora) === 'hace 5 min' && haceTexto(ahora, ahora) === 'ahora mismo' && haceTexto(ahora - 3 * 86400000, ahora, true) === '3 days ago' && haceTexto(ahora - 86400000, ahora) === 'hace 1 día');
ok('P05.1 fecha inválida da vacío', haceTexto('nada', ahora) === '' && haceTexto(null, ahora) === '');
// --- resumen de documentos
const F = (archivo) => ({ archivo });
ok('P05.1 resumen de documentos cuenta guardados y sin archivo', JSON.stringify(resumenDocs([F('guardado'), F('guardado'), F('no_guardado'), F('no_guardado'), F('no_guardado'), F('sin_archivo')])) === JSON.stringify({ total: 6, guardados: 2, sinArchivo: 3, sinLeer: false }));
ok('P05.1 si el teléfono no se leyó no se afirma nada', resumenDocs([F('sin_leer'), F('sin_leer')]).sinLeer === true && resumenDocs([]).total === 0 && resumenDocs(null).sinLeer === false);
// --- pago ligado al hotel (consolidado es la función dueña)
const pago = (id, monto, extra = {}) => ({ id, monto, moneda: 'EUR', monto_eur: monto, pagado_por: 'osv', reparto: 'mitad', fuente: 'manual', ...extra });
const H = [{ id: 'h1', nombre: 'Hotel Locarno', ciudad: 'Roma', desde: 3, hasta: 7, costo_eur: 600 }, { id: 'h2', nombre: 'Hotel Cavour', ciudad: 'Florencia', desde: 7, hasta: 11, costo_eur: 400 }];
const lineas = (pagos, hoteles = H) => consolidado({ pagos, hoteles, traslados: [], plan: [], tc: null }).estimado.hoteles.lineas;
let L = lineas([pago('a', 200, { comercio: 'Booking', bruto: { hotel_id: 'h1' } })]);
ok('C04.3 un pago con bruto.hotel_id se liga a ese hotel aunque el comercio no se parezca', L[0].pagado === 200 && L[0].porPagar === 400 && L[0].ligadoPor === 'id' && L[1].pagado === 0 && L[1].ligadoPor === null, L);
ok('C04.3 estado: parcial con 200 de 600', estadoPagoHotel(L[0]).estado === 'parcial' && estadoPagoHotel(L[0]).por === 'id' && estadoPagoHotel(L[1]) === null);
L = lineas([pago('a', 600, { comercio: 'Booking', bruto: { hotel_id: 'h1' } })]);
ok('C04.3 estado: pagado con 600 de 600', estadoPagoHotel(L[0]).estado === 'pagado');
L = lineas([pago('a', 150, { comercio: 'Hotel Cavour Firenze' })]);
ok('C04.3 [v53, FIN-03] sin id, el nombre YA NO liga: el pago queda sin ligar y el hotel sin pagar', L[1].pagado === 0 && L[1].ligadoPor === null && estadoPagoHotel(L[1]) === null, L);
L = lineas([pago('a', 100, { comercio: 'Hotel Cavour Firenze', bruto: { hotel_id: 'h1' } })]);
ok('C04.3 el id gana al nombre: el pago ligado a un hotel no se lo lleva otro por nombre', L[0].pagado === 100 && L[1].pagado === 0, L);
L = lineas([pago('a', 100, { comercio: 'Booking', bruto: { hotel_id: 'h1' } }), pago('b', 50, { comercio: 'Hotel Locarno' })]);
ok('C04.3 con pagos ligados por id no se suma además otro por nombre (cada pago una vez)', L[0].ligadoPor === 'id' && L[0].pagado === 100 && L[1].pagado === 0, L);
L = lineas([pago('a', 100, { comercio: 'Booking', bruto: { hotel_id: 'h1' } })], [{ ...H[0], costo_eur: null }]);
ok('C04.3 hotel sin costo anotado: pagado, total sin anotar (no es cero ni «pagado completo»)', estadoPagoHotel(L[0]).estado === 'sin_total', L);
L = lineas([pago('a', 100, { comercio: 'Booking', bruto: { hotel_id: 'h1' }, origen: 'prueba' })]);
ok('C04.3 un pago de prueba no cuenta para el hotel', L[0].pagado === 0, L);
L = lineas([pago('a', 100, { comercio: 'Booking', bruto: { hotel_id: 'h1' }, borrado: '2026-12-10T00:00:00Z' })]);
ok('C04.3 un pago quitado deja el hotel sin pagar', L[0].pagado === 0, L);
// --- [v53] sin id no se adivina nada
const c0 = consolidado({ pagos: [pago('a', 100, { comercio: 'Otro', categoria: 'hospedaje' })], hoteles: [{ id: 'h1', nombre: 'Hotel Locarno', desde: 3, hasta: 7, costo_eur: 100 }], traslados: [], plan: [], tc: null });
ok('C04.3 [v53, FIN-03] el importe en hospedaje YA NO liga: el hotel sigue por pagar y el pago se dice sin ligar', c0.estimado.hoteles.lineas[0].ligadoPor === null && c0.estimado.hoteles.lineas[0].porPagar === 100 && c0.noLigado.total === 100);
console.log(mal ? `${mal} fallas de ${n}` : `ok ${n} pruebas de p9 trip y stays`);
process.exit(mal ? 1 : 0);
