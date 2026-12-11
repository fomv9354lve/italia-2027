// Road to 9.0 · vuelta 3b (Stays, Trip activity, Cuenta, transversal): lógica pura. Correr: node scripts/prueba_p9_vuelta3b.mjs
import { textoErrorEntrada, consolaErrorEntrada, mensajeEntrada, segundosDeEspera, textoNoAdmitida } from '../web/r9_cuenta.js';
import { coordsFueraDeCiudad, distanciaLejana, LIMITE_CERCA_M } from '../web/trip_hub.js';
import { tablaAusente, SECUNDARIAS, clasificarFallas, sinCopiaDe, nucleoDe, textoAvisoCarga, textoNoCargo, NUCLEO_TARJETA } from '../web/r9_carga.js';
let n = 0, mal = 0;
const ok = (nombre, c, extra) => { n++; if (!c) { mal++; console.log('  FALLA', nombre, extra ?? ''); } };
const CRUDO = /Unable to exchange|external code|server_error|boom/i;
// C4: error desconocido de Google
const er = { error: 'server_error', code: '', desc: 'Unable to exchange external code' };
ok('C4 error desconocido (es): mensaje general con acción y sin texto crudo', /No se pudo entrar\. Intenta de nuevo o usa el código por correo\./.test(textoErrorEntrada(er, false)) && !CRUDO.test(textoErrorEntrada(er, false)), textoErrorEntrada(er));
ok('C4 error desconocido (en): general y sin texto crudo', /Try again/.test(textoErrorEntrada(er, true)) && !CRUDO.test(textoErrorEntrada(er, true)), textoErrorEntrada(er, true));
ok('C4 el texto crudo solo va a la consola', /Unable to exchange external code/.test(consolaErrorEntrada(er)));
ok('C4 casos conocidos siguen traducidos (cancelado, no invitada)', /Se canceló/.test(textoErrorEntrada({ error: 'access_denied', desc: '' })) && /no está invitada/.test(textoErrorEntrada({ error: 'server_error', desc: 'Database error saving new user' })));
// C5: cuenta no admitida
ok('C5 dice el correo, qué hacer y a quién pedir acceso, sin nombres reales', /prueba@prueba\.invalid no está en la lista de este viaje\. Pide a quien organiza el viaje que agregue ese correo, o entra con otro\./.test(textoNoAdmitida('prueba@prueba.invalid')) && /Ask the person who organizes the trip/.test(textoNoAdmitida('a@b', true)));
// C6: segundos
ok('C6 espera de 52 segundos dice 52 segundos', /Espera 52 segundos/.test(mensajeEntrada({ status: 429, message: 'For security purposes, you can only request this after 52 seconds.' }, 'enviar', false).texto) && /Wait 52 seconds/.test(mensajeEntrada({ status: 429, message: 'you can only request this after 52 seconds' }, 'enviar', true).texto));
ok('C6 sin segundos conocidos sigue diciendo unos minutos; segundosDeEspera lee 52 y no inventa', /unos minutos/.test(mensajeEntrada({ status: 429, message: 'x' }, 'enviar', false).texto) && segundosDeEspera('after 52 seconds') === 52 && segundosDeEspera('nada') === 0);
// S7: cerca de la estación
ok('S7 corte de «cerca»: 15 km; 830 m y 5 km no son lejanos, 47 km sí (y siguen siendo coordenadas de la ciudad)', LIMITE_CERCA_M === 15000 && !distanciaLejana(830) && !distanciaLejana(5000) && distanciaLejana(47000) && !coordsFueraDeCiudad(47000) && !distanciaLejana(232000) && !distanciaLejana(null));
// T4 / T9: lógica de carga
const cargadas = new Set(['plan']);
const { sin, con } = clasificarFallas(new Set(['hoteles', 'pagos', 'plan']), cargadas);
ok('T4 las tablas que fallaron se separan en sin copia y con copia', sin.join() === 'hoteles,pagos' && con.join() === 'plan', { sin, con });
ok('T4 el aviso (es) nombra cuáles partes no se pudieron cargar', /^No se pudo cargar: hoteles y pagos\./.test(textoAvisoCarga({ sin, con: [] })), textoAvisoCarga({ sin }));
ok('T4 el aviso (en) nombra las partes', /^Couldn't load: hotels and payments\./.test(textoAvisoCarga({ sin, con: [], en: true })));
ok('T9 con copia, el aviso dice la hora real de la copia', /Se muestra lo guardado a las \d/.test(textoAvisoCarga({ con: ['plan'], horas: { plan: '2026-12-10T14:05:00Z' } })));
ok('T9 sin hora de copia no se dice ninguna hora', !/ a las /.test(textoAvisoCarga({ con: ['plan'], horas: {} })) && !/\bat \d/.test(textoAvisoCarga({ con: ['plan'], horas: {}, en: true })));
ok('T4 una pantalla solo se vacía si lo que necesita falló y no hay copia', sinCopiaDe(nucleoDe('mas', 'stays'), new Set(['hoteles']), new Set()).join() === 'hoteles' && sinCopiaDe(nucleoDe('mas', 'stays'), new Set(['hoteles']), new Set(['hoteles'])).length === 0 && sinCopiaDe(nucleoDe('gastos'), new Set(['hoteles']), new Set()).length === 0);
ok('T4 «no se pudo cargar» no es un estado vacío: lo dice y no afirma que no haya nada', /No se pudo cargar hoteles\. No es que esté vacío/.test(textoNoCargo(['hoteles'])) && !/Todavía no hay/.test(textoNoCargo(['hoteles'])));
ok('T4 cada tarjeta de la portada depende de su tabla', NUCLEO_TARJETA.stays.includes('hoteles') && NUCLEO_TARJETA.transport.includes('traslados') && NUCLEO_TARJETA.juntos.includes('acuerdos'));
ok('T4 una tabla que la base no tiene (404 o PGRST205) no cuenta como carga fallida, y un 500 sí', tablaAusente({ status: 404 }) && tablaAusente({ error: { code: 'PGRST205' } }) && !tablaAusente({ status: 500, error: { code: '' } }));
ok('T4 las tablas de apoyo (ubicaciones, entorno…) no entran en el aviso', clasificarFallas(new Set(['entorno', 'hoteles']), new Set()).sin.join() === 'hoteles' && SECUNDARIAS.has('entorno'));
// vuelta 7a (N1/N9): evidencias y posiciones ya no son «de apoyo»: Comer afirma cosas con ellas, así que si fallan se avisa
ok('T4 (7a) evidencias y posiciones sí entran en el aviso cuando fallan', clasificarFallas(new Set(['posiciones', 'evidencias']), new Set()).sin.join() === 'evidencias,posiciones' || clasificarFallas(new Set(['posiciones', 'evidencias']), new Set()).sin.sort().join() === 'evidencias,posiciones');
ok('C4 enlace o código vencido: traducido, con acción', /Ese enlace o código venció.*nuevo/.test(textoErrorEntrada({ error: 'access_denied', code: 'otp_expired', desc: 'Email link is invalid or has expired' })) && /expired.*new one/.test(textoErrorEntrada({ error: 'access_denied', code: 'otp_expired', desc: 'x' }, true)));
console.log(mal ? `HAY FALLAS (${mal} de ${n})` : `ok ${n} pruebas de vuelta 3b`);
process.exit(mal ? 1 : 0);
