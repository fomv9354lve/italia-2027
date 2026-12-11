// Road to 9.0 · vuelta 2c (Trip hub, Stays, Trip activity, Cuenta): lógica pura. Correr: node scripts/prueba_p9_vuelta2c.mjs
import { textoDistancia, coordsFueraDeCiudad, resumenDocs } from '../web/trip_hub.js';
import { mensajeEntrada, avisoSinSenalEntrada, textoSesion } from '../web/r9_cuenta.js';
import { fechaLegible, detalleCambio, tituloCompleto, histLista } from '../web/mas_ola1.js';
import { consolidado } from '../web/gastos_logica.js';
let n = 0, mal = 0;
const ok = (nombre, c, extra) => { n++; if (!c) { mal++; console.log('  FALLA', nombre, extra ?? ''); } };
// S2
ok('S2 232 km no lleva decimal inútil y 1,2 km sí', textoDistancia(232000) === '232 km' && textoDistancia(1234) === '1,2 km' && textoDistancia(1234, true) === '1.2 km' && textoDistancia(80) === '80 m');
ok('S2 más de 50 km de la ciudad son coordenadas que no corresponden; 430 m y null no', coordsFueraDeCiudad(232000) && coordsFueraDeCiudad(null, 60000) && !coordsFueraDeCiudad(430, null) && !coordsFueraDeCiudad(null, undefined));
// H1
const F = (o) => ({ archivo: 'no_guardado', ...o });
const r = resumenDocs([F({ tipo: 'estancia', codigo: 'X' }), F({ tipo: 'actividad', codigo: '' }), F({ tipo: 'actividad', codigo: '', reservada: true }), F({ tipo: 'traslado', codigo: '' })]);
ok('H1 una entrada sin reservar ni código no cuenta como reserva sin archivo', r.sinArchivo === 2, r);
// S1: una sola verdad del pago
const H = [{ id: 'h1', nombre: 'Hotel Duomo', ciudad: 'Florencia', desde: 7, hasta: 9, costo_eur: 300, pagado_por: 'osv' }];
const L = ps => consolidado({ pagos: ps, hoteles: H, traslados: [], plan: [], tc: null }).estimado.hoteles.lineas[0];
ok('S1 con «pagado_por» y sin pago real, consolidado dice que nada está pagado (Stays no puede decir pagado)', L([]).pagado === 0 && L([]).porPagar === 300, L([]));
ok('S1 con pago ligado por id, consolidado cuenta lo pagado', L([{ id: 'p', monto: 100, moneda: 'EUR', monto_eur: 100, pagado_por: 'osv', reparto: 'mitad', fuente: 'manual', comercio: 'Booking', bruto: { hotel_id: 'h1' } }]).pagado === 100);
// C1, C2
const es = (e, f = 'enviar', l = true) => mensajeEntrada(e, f, false, l), en = (e, f = 'enviar', l = true) => mensajeEntrada(e, f, true, l);
const CRUDO = /Failed to fetch|rate limit|boom|exceeded|Token|undefined|\[object/i;
ok('C1 sin red: «Failed to fetch» se traduce, en los dos idiomas', es({ message: 'Failed to fetch' }).clave === 'red' && !CRUDO.test(es({ message: 'Failed to fetch' }).texto) && !CRUDO.test(en({ message: 'Failed to fetch' }).texto) && /señal/.test(es({ message: 'Failed to fetch' }).texto) && /signal/.test(en({ message: 'Failed to fetch' }).texto));
ok('C1 límite de códigos (429 y texto) con acción', es({ status: 429, message: 'x' }).clave === 'limite' && es({ message: 'email rate limit exceeded' }).clave === 'limite' && /minutos/.test(es({ status: 429 }).texto) && /minutes/.test(en({ status: 429 }).texto));
ok('C1 cuenta no admitida', es({ message: 'Database error saving new user' }).clave === 'no_admitida' && es({ message: 'Signups not allowed for otp' }).clave === 'no_admitida');
ok('C1 código vencido o incorrecto al verificar', es({ message: 'Token has expired or is invalid', status: 403 }, 'verificar').clave === 'codigo' && /Reenviar/.test(es({ message: 'x' }, 'verificar').texto) && /Resend/.test(en({ message: 'x' }, 'verificar').texto));
ok('C1 un error desconocido («boom») nunca se pega crudo', !CRUDO.test(es({ message: 'boom' }).texto) && !CRUDO.test(en({ message: 'boom' }, 'google').texto) && es({ message: 'boom' }).clave === 'general');
ok('C2 sin conexión se avisa antes de intentar, en los dos idiomas', /señal|conexión/.test(avisoSinSenalEntrada(false)) && /connection|signal/.test(avisoSinSenalEntrada(true)) && es(null, 'enviar', false).clave === 'red');
// C3
ok('C3 «Sesión: correo» en los dos idiomas, y nada sin correo', textoSesion('a@prueba.invalid') === 'Sesión: a@prueba.invalid' && textoSesion('a@prueba.invalid', true) === 'Signed in as a@prueba.invalid' && textoSesion(null) === '');
// A2, A4
ok('A2 la fecha se escribe «4 may» / «May 4», no en ISO', fechaLegible('2038-05-04', false, new Date('2038-06-01')) === '4 may' && /May 4/.test(fechaLegible('2038-05-04', true, new Date('2038-06-01'))) && !/\d{4}-\d{2}/.test(tituloCompleto('pagos', { comercio: 'Bar', monto: 5, moneda: 'EUR', fecha: '2038-05-04' }, {}, false)));
const hs = detalleCambio({ tabla: 'hoteles', accion: 'INSERT', despues: { nombre: 'H', lat: 1, lng: 2, telefono: '1', extra_raro: 'q', vacio: '' } }, false);
ok('A4 una alta enseña sus datos con etiqueta, sin nombres técnicos', hs.map(d => d.campo).join() === 'nombre,latitud,longitud,teléfono', hs);
const up = detalleCambio({ tabla: 'hoteles', accion: 'UPDATE', antes: { lat: 1, zzz: 1 }, despues: { lat: 2, zzz: 2 } }, false).map(d => d.campo);
ok('A4 un campo sin etiqueta dice «otro dato», no su nombre técnico (y lat/lng/telefono tienen etiqueta)', up.join() === 'latitud,otro dato', up);
const bj = detalleCambio({ tabla: 'plan', accion: 'DELETE', antes: { txt: 'Cena', h: '20:00' } }, true);
ok('A4 una baja enseña lo que había', bj.length === 2 && bj[0].despues === '(empty)', bj);
// A3: histLista admite pedir más
const filas = Array.from({ length: 60 }, (_, i) => ({ tabla: 'tareas', fila: 't' + i, accion: 'INSERT', quien: 'osv', t: new Date(Date.UTC(2037, 11, 1, 0, 60 - i)).toISOString(), antes: null, despues: { txt: 'Tarea ' + i } }));
ok('A3 pedir 100000 devuelve todo y 25 solo 25', histLista(filas, { osv: 'Teo', lau: 'Mia' }, false, 100000).length === 60 && histLista(filas, { osv: 'Teo', lau: 'Mia' }, false, 25).length === 25);
console.log(mal ? `HAY FALLAS (${mal} de ${n})` : `ok ${n} pruebas de vuelta 2c`);
process.exit(mal ? 1 : 0);
