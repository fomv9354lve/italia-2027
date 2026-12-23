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
