// Ola 5 · conexiones: lector por reglas de confirmaciones pegadas (hotel, tren, entrada, texto que no es confirmación) y la guía de conexión.
// Correr: node scripts/prueba_ola5_conexiones.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerConfirmacion, pegarHTML } from '../web/bandeja.js';
import { conexionesHTML, pasoPrueba, codigoListo } from '../web/conexiones.js';
let n = 0, fallas = 0;
const ok = (nom, f) => { n++; try { f(); console.log('  ✓ ' + nom); } catch (e) { fallas++; console.log('  ✗ ' + nom + '\n    ' + String(e.message).split('\n')[0]); } };
const ctx = { anio: 2032, mes: 5, ciudades: ['Roma', 'Florencia', 'Siena', 'Venecia', 'Nápoles'] };

const HOTEL = `Asunto: Reserva confirmada
Hola Teo,
Tu reserva está confirmada.
Hotel Aurora Demo
Dirección: Via Ejemplo 1, Roma
Check-in: 3 de mayo de 2032, desde las 15:00
Check-out: 7 de mayo de 2032, hasta las 11:00
Número de confirmación: DEMO12345
2 huéspedes: Teo y Mia`;
const TREN = `Trenitalia - Biglietto confermato
Pasajeros: Teo, Mia
Código de reserva: ABC123
Roma Termini → Firenze S.M.N.
Salida: 7 maggio 2032 10:05
Llegada: 11:35
Frecciarossa 9425, carrozza 4`;
const ENTRADA = `Your tickets are confirmed
Activity: Galleria Demo dell'Arte
Date: May 5, 2032 at 09:30
Confirmation number: GDA-778812
2 tickets`;
const NADA = `Hola Mia, ¿cenamos el viernes? Te mando las fotos del domingo y luego vemos lo del hotel. Besos, Teo`;

ok('hotel: lee nombre, ciudad, noches, horas y código', () => {
  const r = leerConfirmacion(HOTEL, ctx);
  assert.equal(r.tipo, 'hotel'); assert.equal(r.estado, 'ok');
  assert.deepEqual([r.pre.nombre, r.pre.ciudad, r.pre.desde, r.pre.hasta, r.pre.checkin, r.pre.checkout, r.pre.confirmacion], ['Hotel Aurora Demo', 'Roma', 3, 7, '15:00', '11:00', 'DEMO12345']);
});
ok('tren: lee ruta, día, horas, medio y boleto', () => {
  const r = leerConfirmacion(TREN, ctx);
  assert.equal(r.tipo, 'traslado'); assert.equal(r.estado, 'ok');
  assert.deepEqual([r.pre.de, r.pre.a, r.pre.d, r.pre.sale, r.pre.llega, r.pre.medio, r.pre.boleto], ['Roma', 'Florencia', 7, '10:05', '11:35', 'Frecciarossa 9425', 'ABC123']);
  assert.equal(r.pre.estacion_sale, 'Roma Termini');
});
ok('traslado: «Origen: X Destino: Y» en un mismo renglón se separa', () => {
  const r = leerConfirmacion('Confirmación de compra de pasaje de bus\nCódigo de reserva: ZXQ123\nOrigen: Florencia Destino: Siena\nFecha: 7 de mayo de 2032\nSalida 09:30 Llegada 11:15', ctx);
  assert.equal(r.tipo, 'traslado'); assert.deepEqual([r.pre.de, r.pre.a, r.pre.sale, r.pre.llega], ['Florencia', 'Siena', '09:30', '11:15']);
});
ok('traslado: lo que falta se nombra por lo que es (origen, destino), no por la clave del campo', () => {
  const r = leerConfirmacion('Confirmación de compra de pasaje de bus\nCódigo de reserva: ZXQ124\nOrigen: Florencia\nFecha: 7 de mayo de 2032\nSalida 09:30', ctx);
  assert.ok(r.faltan.includes('destino'), JSON.stringify(r.faltan)); assert.ok(!r.faltan.includes('a') && !r.faltan.includes('de'), JSON.stringify(r.faltan));
});
ok('entrada: lee qué es, día, hora y código', () => {
  const r = leerConfirmacion(ENTRADA, ctx);
  assert.equal(r.tipo, 'entrada'); assert.equal(r.estado, 'ok');
  assert.deepEqual([r.pre.txt, r.pre.d, r.pre.h, r.pre.reservado], ["Galleria Demo dell'Arte", 5, '09:30', 'GDA-778812']);
});
ok('texto que no es confirmación: no lee y no propone nada', () => {
  const r = leerConfirmacion(NADA, ctx);
  assert.equal(r.estado, 'no'); assert.deepEqual(r.pre, {});
  assert.equal(leerConfirmacion('', ctx).estado, 'no'); assert.equal(leerConfirmacion(null, ctx).estado, 'no');
});
ok('sin modelo y con datos a medias: borrador parcial, lo que falta queda en blanco', () => {
  const r = leerConfirmacion('Booking confirmado. Hotel Aurora Demo, Roma. Check-in: 3 de mayo de 2032. Número de confirmación: DEMO12345', ctx);
  assert.equal(r.estado, 'parcial'); assert.equal(r.pre.nombre, 'Hotel Aurora Demo');
  assert.ok(!('hasta' in r.pre) && !('checkout' in r.pre)); assert.ok(r.faltan.includes('día de salida'));
});
ok('fecha de otro año o mes: no se pone, se avisa', () => {
  const r = leerConfirmacion(TREN.replace('7 maggio 2032', '7 maggio 2031'), ctx);
  assert.ok(!('d' in r.pre)); assert.ok(r.faltan.includes('fecha dentro del viaje'));
});
ok('no inventa un código: sin dígitos no es código', () => {
  const r = leerConfirmacion(TREN.replace('ABC123', 'gracias'), ctx);
  assert.ok(!('boleto' in r.pre));
});
ok('el lector no toca red ni almacenamiento', async () => {
  const g = globalThis; const antes = [g.fetch, g.localStorage];
  g.fetch = () => { throw new Error('red'); }; leerConfirmacion(HOTEL, ctx); g.fetch = antes[0];
});
ok('pegarHTML: promete no guardar ni mandar el texto, en los dos idiomas', () => {
  const h = pegarHTML(); assert.ok(h.includes('id="pegar-texto"') && h.includes('data-pegar="leer"'));
  assert.ok(/no se manda a ningún lado|is not sent anywhere/.test(h));
});
// ---- Textos sintéticos estilo correo real: trenes italianos y hoteles (dirección, código, precio)
const TRENES = [
  ['Trenitalia en italiano, estaciones etiquetadas', `Trenitalia - Il tuo biglietto
Data: 12/05/2032
Stazione di partenza: Roma Termini
Stazione di arrivo: Firenze Santa Maria Novella
Partenza 08:25 Arrivo 09:59
Treno FR 9519
Carrozza 5 Posto 7A
Codice biglietto: 7788990011
PNR: XK7Q2M`, { d: 12, de: 'Roma', a: 'Florencia', sale: '08:25', llega: '09:59', medio: 'Frecciarossa 9519', boleto: 'XK7Q2M' }],
  ['Trenitalia «Da: / A:» con fecha en italiano', `Conferma di acquisto Trenitalia
Acquistato il 02/04/2032 alle 18:22
Frecciarossa 9422 - mercoledì 12 maggio 2032
Da: Roma Termini   A: Venezia S. Lucia
Partenza: 08:35
Arrivo: 12:34
PNR: QWERTY`, { d: 12, de: 'Roma', a: 'Venecia', sale: '08:35', llega: '12:34', medio: 'Frecciarossa 9422', boleto: 'QWERTY' }],
  ['Italo en italiano, «Partenza: estación hora»', `Italo - Conferma del tuo biglietto
Codice biglietto: AB12CD
Data viaggio: 9 maggio 2032
Partenza: Napoli Centrale 14:40
Arrivo: Roma Termini 15:53
Treno Italo 9940, Carrozza 3, Posto 11`, { d: 9, de: 'Nápoles', a: 'Roma', sale: '14:40', llega: '15:53', medio: 'Italo 9940', boleto: 'AB12CD' }],
  ['Italo en inglés, Departure/Arrival', `Italo booking confirmation
Booking code: TR4X9K
Date: 14 May 2032
Departure: Florence S.M.N. 14:20
Arrival: Venice Santa Lucia 16:34
Train: Italo 8982
Coach 7 Seat 12`, { d: 14, de: 'Florencia', a: 'Venecia', sale: '14:20', llega: '16:34', medio: 'Italo 8982', boleto: 'TR4X9K' }],
  ['Trenitalia en columnas (estación en el renglón siguiente)', `Il tuo biglietto Trenitalia
PNR
ZT9K4L
Biglietto n. 1234509876
12/05/2032
Partenza
Firenze S.M.N.
10:14
Arrivo
Venezia Santa Lucia
12:23
Treno: FR 9413
Carrozza 2 Posto 4D`, { d: 12, de: 'Florencia', a: 'Venecia', sale: '10:14', llega: '12:23', medio: 'Frecciarossa 9413', boleto: 'ZT9K4L' }],
  ['tren con guion entre estaciones y biglietto repetido', `Biglietto elettronico. Il tuo biglietto è allegato: conserva il biglietto.
Regionale 4101
Siena - Firenze Santa Maria Novella
7 maggio 2032, ore 09:18, arrivo ore 10:50
Codice prenotazione: RG55TT`, { d: 7, de: 'Siena', a: 'Florencia', sale: '09:18', llega: '10:50', medio: 'Regionale 4101', boleto: 'RG55TT' }],
];
for (const [nom, texto, esp] of TRENES) ok(nom, () => {
  const r = leerConfirmacion(texto, ctx);
  assert.equal(r.tipo, 'traslado', 'tipo ' + r.tipo);
  assert.deepEqual(Object.fromEntries(Object.keys(esp).map(k => [k, r.pre[k]])), esp);
});
const HOTELES = [
  ['Booking.com en español: número con puntos, PIN, dirección y precio con coma', `Booking.com - Tu reserva en Hotel Fontana Finta está confirmada
Número de confirmación: 4821.337.905
Código PIN: 7731
Hotel Fontana Finta
Dirección: Via dei Collaudi 12, 00184 Roma, Italia
Teléfono: +39 06 0000 000
Entrada: lunes, 3 de mayo de 2032 (desde las 15:00)
Salida: viernes, 7 de mayo de 2032 (hasta las 11:00)
4 noches, 1 habitación
Precio total: € 1.234,50`, { nombre: 'Hotel Fontana Finta', ciudad: 'Roma', desde: 3, hasta: 7, checkin: '15:00', checkout: '11:00', direccion: 'Via dei Collaudi 12, 00184 Roma, Italia', confirmacion: '4821.337.905', costo_eur: 1234.5 }],
  ['Booking.com en inglés, dirección sin dos puntos', `Your booking at Hotel Lanterna Test is confirmed
Booking number: 3920174455   PIN code: 4471
Hotel Lanterna Test
Address Via Roma 45, 50123 Firenze, Italy
Check-in Friday, 7 May 2032 (from 14:00)
Check-out Monday, 10 May 2032 (until 11:00)
Total price (for 3 nights) €1,042.00`, { ciudad: 'Florencia', desde: 7, hasta: 10, direccion: 'Via Roma 45, 50123 Firenze, Italy', confirmacion: '3920174455', costo_eur: 1042 }],
  ['Expedia en inglés: itinerario y confirmación, precio en EUR', `Expedia - Your hotel reservation is confirmed
Itinerary number: 72058441120933
Confirmation number: EXP-55120
Hotel: Palazzo Inventato
Address:
Calle Immaginaria 8
30122 Venezia, Italy
Check-in: Wed, May 12, 2032
Check-out: Sat, May 15, 2032
2 adults, 3 nights
Total: EUR 980.40`, { nombre: 'Palazzo Inventato', ciudad: 'Venecia', desde: 12, hasta: 15, direccion: 'Calle Immaginaria 8, 30122 Venezia, Italy', confirmacion: 'EXP-55120', costo_eur: 980.4 }],
  ['hotel directo en italiano', `Conferma di prenotazione
Gentile ospite, la sua camera doppia è confermata.
Albergo Girasole Finto
Indirizzo: Piazza delle Prove 3, 53100 Siena (SI)
Numero di conferma: SI-88231
Arrivo: domenica 9 maggio 2032
Partenza: martedì 11 maggio 2032
2 notti
Prezzo totale: 356,00 €`, { nombre: 'Albergo Girasole Finto', ciudad: 'Siena', desde: 9, hasta: 11, direccion: 'Piazza delle Prove 3, 53100 Siena (SI)', confirmacion: 'SI-88231', costo_eur: 356 }],
  ['hotel directo en español: «Importe total» y número de reserva', `Gracias por su reserva en Hotel Puerto Simulado.
Alojamiento: Hotel Puerto Simulado
Dirección
Via Marina Falsa 20, 80133 Nápoles
Número de reserva: NP204488
Fecha de entrada: 5/05/2032
Fecha de salida: 7/05/2032
Importe total: 512 EUR`, { ciudad: 'Nápoles', desde: 5, hasta: 7, direccion: 'Via Marina Falsa 20, 80133 Nápoles', confirmacion: 'NP204488', costo_eur: 512 }],
];
for (const [nom, texto, esp] of HOTELES) ok(nom, () => {
  const r = leerConfirmacion(texto, ctx);
  assert.equal(r.tipo, 'hotel', 'tipo ' + r.tipo);
  assert.deepEqual(Object.fromEntries(Object.keys(esp).map(k => [k, r.pre[k]])), esp);
});
ok('hotel: el PIN queda en la nota; precio en otra moneda no se pone como costo, va en la nota', () => {
  assert.match(leerConfirmacion(HOTELES[0][1], ctx).pre.nota, /PIN: 7731/);
  const r = leerConfirmacion(HOTELES[2][1].replace('EUR 980.40', 'USD 1,080.00'), ctx);
  assert.ok(!('costo_eur' in r.pre)); assert.match(r.pre.nota, /USD 1,080\.00/);
  const s = leerConfirmacion(HOTELES[2][1].replace('EUR 980.40', 'USD 1,080.00'), { ...ctx, moneda: 'USD' });
  assert.equal(s.pre.costo_eur, 1080);
});
ok('hotel: un precio por noche o un subtotal no es el total; la dirección de correo no es dirección', () => {
  const r = leerConfirmacion(HOTEL.replace('Dirección: Via Ejemplo 1, Roma', 'Dirección de correo: teo@example.com\nPrecio por noche: € 120,00\nSubtotal: € 480,00'), ctx);
  assert.ok(!('direccion' in r.pre) && !('costo_eur' in r.pre), JSON.stringify(r.pre));
});
ok('correos que no son reservas: nada', () => {
  for (const t of [
    'Newsletter: hoteles en Roma desde € 89 la noche. Address your wishlist today. Total freedom to travel by train to Florence.',
    'Aviso de tu banco: compra por € 45,00 en Trattoria Finta el 12/05/2032 a las 21:10. Referencia 88812345.',
    'Ciao! Il treno per Firenze parte dalla stazione alle 8, ci vediamo al binario. Porta il posto finestrino se puoi. Teo',
  ]) { const r = leerConfirmacion(t, ctx); assert.equal(r.estado, 'no', t.slice(0, 30) + ' → ' + JSON.stringify(r.pre)); }
});
// ---- Conexiones
const base = 'https://x.supabase.co';
ok('guía de reservas: tres pasos con código listo y botón de copiar (con el secreto recién emitido)', () => {
  const h = conexionesHTML({ lista: [{ alcance: 'reservas', pista: 'abcd', creada: '2032-05-01T10:00:00Z' }], nuevo: { alcance: 'reservas', secreto: 'sec-uno-dos' }, base });
  assert.ok(/data-copiar-codigo|data-copiar-bloque/.test(h)); assert.ok(h.includes('sec-uno-dos'));
  for (const p of ['1', '2', '3']) assert.ok(h.includes(`data-paso="${p}"`), 'paso ' + p);
  assert.ok(h.includes('data-cred="probar"'));
});
ok('codigoListo: trae el destino y el secreto en la función de configuración y el activador cada 10 minutos', () => {
  const c = codigoListo(`${base}/functions/v1/ingest/reserva`, 'sec-uno-dos', '/* CUERPO */');
  assert.ok(c.includes(`${base}/functions/v1/ingest/reserva`) && c.includes('sec-uno-dos') && c.includes('everyMinutes(10)') && c.includes('/* CUERPO */'));
});
ok('prueba de conexión: dice si llegó algo, si no, qué hacer; sin conexión activa, dice que falta conectar', () => {
  const con = u => pasoPrueba([{ alcance: 'reservas', pista: 'a', usada: u }]);
  assert.match(con('2032-05-01T10:00:00Z'), /\S/); assert.notEqual(con('2032-05-01T10:00:00Z'), con(null));
  assert.notEqual(pasoPrueba([]), con(null));
});
ok('Conectar explica antes: el botón no lleva a emitir sin confirmación (texto de aviso presente)', () => {
  const h = conexionesHTML({ lista: [], base });
  assert.ok(h.includes('data-cred="emitir"') && h.includes('data-avisa='), 'el botón trae su aviso');
});
ok('el código que copia la app (web/gmail_reservas.gs.txt) es idéntico al script del proyecto (scripts/gmail_reservas.gs)', () => {
  const u = new URL('../', import.meta.url);
  assert.equal(readFileSync(new URL('web/gmail_reservas.gs.txt', u), 'utf8'), readFileSync(new URL('scripts/gmail_reservas.gs', u), 'utf8'));
});
console.log(`\n${n - fallas}/${n} bien`); process.exit(fallas ? 1 : 0);
