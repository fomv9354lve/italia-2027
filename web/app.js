import { diaDelViaje as hoyEsDia, horaRoma, configurarViaje, viajeConfigurado, mesDelViaje, ciudadActual, tocaBenvenuti, marcarVista, benvenuti } from './motor/sigue.js';
import { benvenutiHTML } from './sigue_ui.js';
import { proximoCompromiso } from './motor/compromiso.js';
import { compromisoHTML } from './compromiso_ui.js';
import { montarReencuentro } from './reencuentro_ui.js'; import { montarMargen, capturarFocoMargen, restaurarFocoMargen, origenTramo } from './margen_ui.js'; import { contextoDesdePlan } from './motor/margen.js'; import { minutosCapa0 as minCapa0, distM as distTiempos, CacheTiempos, tiemposDePares, CERCA_MAX_M } from './motor/tiempos.js';
import { montarBoletos, ponerConfirmador } from './boletos_ui.js';
import { emparejarSedes, enlacesDeActividad, posiblesRepetidos, estadoReserva, reservaVigente, requisitos, requisitosPrueba, cuentaReservas, ordenarReservas, sentidosFecha, indiceDocs, archivosHuerfanos, httpsUrl, codigoActividad, motivosObsoleto, fijarSedes, detectadasPorSede, origenRequisito, estadoVenta } from './reservas_logica.js';
import { haceTexto, resumenDocs, textoDistancia, estacionDeHotel, distanciaHotelEstacion, hotelTieneCoords, estadoPagoHotel, textoPagoHotel, coordsFueraDeCiudad, distanciaLejana } from './trip_hub.js'; import { cerrarBoletos, estaGuardado, abrirBoletos, listarBoletos, guardarBoleto } from './offline/boletos.js';
import { listarBoletos as r9ListarBoletos, borrarBoleto as r9BorrarBoleto } from './offline/boletos.js';
import { clasificarFallas, tablaAusente, nucleoDe, sinCopiaDe, textoAvisoCarga, textoNoCargo, textoTarjetaNoCargo, NUCLEO_TARJETA, filtrarHallazgos, faltanDeBloque, textoAvisosSinCarga, partes } from './r9_carga.js';
import { errorDeRetorno, textoErrorEntrada, consolaErrorEntrada, textoNoAdmitida, tieneReserva, avisosNuevos, textoCierre, segundosParaReenviar, textoBytes, mensajeEntrada, avisoSinSenalEntrada, textoSesion } from './r9_cuenta.js';
import { montarHotelesEval, aplanarHotel } from './hoteles_eval_ui.js';
import { opcionesComida, comerHTML, esLugarDeComer, verificacionLugarHTML as verificacionLugarConEv, verificacionNoCargoHTML, sugerirHoraComida, horarioDeLugar } from './comer.js';
import { conexionesHTML, codigoListo, pasoPrueba, ligaDe } from './conexiones.js';
import { fechaLegible, histLista, paqueteDatos, nombreArchivoDatos } from './mas_ola1.js';
import { bandejaHTML, datosDe, pendientes as pendientesBandeja, leerConfirmacion, pegarHTML } from './bandeja.js';
import { buscarPhoton, agruparYOrdenar, fichaPhoton, centroCiudad, centroDePuntos, direccionRepiteNombre } from './lugares_cliente.js';
import MUESTRA from './muestra.js';
import { posiblesDuplicados, clavePar, porTipo, consolidado, ultimaImportacion, esImportado, duplicadoDe, fechaFueraDeViaje, huellaBytes, huellaLibre, porCategoria, reembolsable, origenTC, esAjena, MONTO_MAX, topeDe, sinCentavos, COSTO_MAX, PRESUPUESTO_MAX, errorImporte, errorEdicionPago, urlCotizacion, validarCotizacion } from './gastos_logica.js';
import { avisoSinComprobar, respuestaUtil } from './reglas.js'; // [v53 r2] ASI-05 / ASI-10
import { aEur, esLiquidacion, esReembolso, reembolsaDe, aCentavosEur, esAterrizaje, MARGEN_ATERRIZAJE, partirHuecoAterrizaje, reservaDeOtroDia, reservadoDAlMover, disponibilidadDia, huecoConViaje, esSalidaPlan, franjasDe, textoNoCabe, ajustarPorCiudad, duracionPlan, llegadasTrasAterrizaje, textoLlegadaTrasAterrizaje, comidaFuera, textoComidaFuera, tramoEstimado, enlaceDeDistancia, fijarTramo, heredaReembolsos } from './reglas.js';
import { cargarRecos, recosHTML, reco, recoPorNombre, nombreReco, bi, todasRecos, compraOficial, estadoDatos, recosDeCiudad, primerHueco, rangoHorario, horarioInfo, franjasHorarioReco, hhmm, cerradoEseDia as cerradoRecoEseDia } from './recos.js';
import { createClient } from './vendor/supabase-js.mjs';
import { diaISO, configurarAnio, rangoNoches, estanciaCiudad, enlacesHotel, enlaceBookingHotel, enlacesTren, webOficial } from './hoteles.js';
import { crearOutbox, almacenIDB, esErrorDeRed, uuid, baseDe, igualValor, motivoDe } from './offline/outbox.js';
import { SUPABASE_URL, SUPABASE_ANON } from './config.js';
import { iniciarErrores, registrarError, montarEstado, superficieDe } from './errores.js';
import { mdAsistente, actividadEsComida, fijaLaComida, aeropuertoDelTramo, medioDelTramo, REGLA_TRAMO, VENTANA_COMIDA, servicioDeComida, cadenaCambio, DIAS, marcaDia, diasQueEncajan, diaEscritoEnTarea, dow, fecha, configurarFechas, conversionPendiente, deRondaVigente, rondaDe, diaMes, mesTxt, VIAJE, revisar, tramosViaje, resumen, conteos, contarFalta, ordenarFalta, grupoFalta, diasHasta, elegirPrimero, resultado, turnoEmpate, nombre, Nombre, NOMBRES, MOMENTO_H, abre, saldo, ciu, momentoEn, tr, setIdioma, IDIOMA, diaLargo, fechaTxt, estadoVerificacion, aTi as aTiRegla, votosVisibles, estadoEnvio, resultadoSellado, quienVoto, letreroResultado, puedeCambiarVoto, puedeEnviarVoto, reglasVotoAceptadas, puedeVotar, primerTurnoAcordado, primerTurnoEstado, haySalidaDeVoto, aceptoVersion, acuerdoVigente, REGLAS_DE_VOTO, esAncla, faltanReglasDeVoto, motivoResultado, aceptablesTrasVoto, decisionComida, decididoDistinto, letreroSalida, textoRechazoConocido, estadoDato, actividadDeTarea, fechaIsoDia, costoRealDePlan, CIU_EN, entradasVisibles, choquesVisibles, campoDueno, coberturaViaje, vincularTareas, esPrueba, realesDe, sinBoletoNecesario, tieneBoleto, NO_REQUIERE_BOLETO, tareasYaCubiertas, esDocViaje, fechaLimiteTarea, fotoViaje, acuerdosAvance, pideNoModificar, pideAltaEnTexto, corregirAfirmaciones, cambiosPermitidos, huellaPropuesta, afectaPropuesta, revalidarPropuesta, bloqueoPropuesta, noCabePropuesta, MAX_TARJETAS, codigoRechazo, PROPONER_MOVER, CAPACIDAD_MOVER, esMoverQuitar, revisarMover, huellaMover, afectaMover } from './reglas.js';
import { PAQUETE, COORD, AEROPUERTOS, CIUDAD_TAXI, TARIFA_TAXI, HORARIO_TODOS, DEMO_LUGARES, DEMO_HOTELES, CIUDAD_LOCAL, EN_T, REEMP, EN_OP, GUIA_CIUDADES, GUIA_ORDEN, MEDIO_RE, OPERADOR_TREN } from './paquete.js'; // configuración del lugar
const BASE = PAQUETE.dinero.base, SIMB = PAQUETE.dinero.simbolo;

const $ = s => document.querySelector(s);
const DEMO = new URLSearchParams(location.search).has('demo');
// Ola 2 (B27): la demo guarda sus preferencias con prefijo «it27d-» para no pisar las de la cuenta real; al leer, si la demo aún no tiene la suya, se mira la llave sin prefijo (compatibilidad).
const LS = { get: k => { try { return localStorage.getItem(DEMO ? 'it27d' + k.slice(4) : k) ?? (DEMO ? localStorage.getItem(k) : null); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(DEMO ? 'it27d' + k.slice(4) : k, v); } catch { } } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Un enlace que escribió alguien (fuente, web, entradas) solo se acepta si es http(s): nada de javascript: ni data:.
const urlHttp = u => /^https?:\/\//i.test(String(u ?? '').trim()) ? String(u).trim() : '';
const min = h => { const [a, b] = (h || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
const hh = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dowl = d => tr({ dom: 'Sun', lun: 'Mon', mar: 'Tue', mie: 'Wed', jue: 'Thu', vie: 'Fri', sab: 'Sat' }, { dom: 'Dom', lun: 'Lun', mar: 'Mar', mie: 'Mié', jue: 'Jue', vie: 'Vie', sab: 'Sáb' })[dow(d)];
const cap = s => s[0].toUpperCase() + s.slice(1);
const cc = d => CIUDAD[d] ? ciu(CIUDAD[d]) : ''; // ciudad para mostrar, en el idioma de cada quien
// Texto de un registro en el idioma de cada quien: campo_en en inglés, campo en español; cae al otro solo si falta.
const txt = (o, c) => IDIOMA === 'en' ? (o?.[c + '_en'] || o?.[c] || '') : (o?.[c] || o?.[c + '_en'] || '');

// Itinerario (fechas y ciudad de cada día): NO vive en el código, que es público. Sale de la tabla `viaje` tras el login
// (o, mientras no exista, de los hoteles: la ciudad donde se duerme cada noche); en ?demo, del viaje ficticio de muestra.js.
const CIUDAD = {}, CIUDAD_NOCHE = {};
const PRIMERO = () => DIAS[0] ?? 1, ULTIMO = () => DIAS[DIAS.length - 1] ?? 1;
// Fila del viaje → { inicio, fin, ciudad_dia, ciudad_noche }. Acepta ciudad_dia/ciudad_noche (jsonb día→ciudad) o `tramos`
// ([[ciudad, noches, ciudad_noche_del_último?], …], como la muestra) para no escribir mapas a mano.
function cfgDeViaje(v) {
  if (!v?.inicio || !v?.fin) return null;
  if (v.ciudad_dia) return { inicio: String(v.inicio).slice(0, 10), fin: String(v.fin).slice(0, 10), ciudad_dia: v.ciudad_dia, ciudad_noche: v.ciudad_noche || null };
  if (!Array.isArray(v.tramos)) return cfgDeHoteles(E.hoteles, String(v.inicio).slice(0, 10), String(v.fin).slice(0, 10));
  const d0 = +String(v.inicio).slice(8, 10), dia = {}, noche = {}; let d = d0;
  for (const [c, n, cn] of v.tramos) for (let i = 0; i < n; i++, d++) { dia[d] = c; noche[d] = i === n - 1 && cn ? cn : c; }
  const df = +String(v.fin).slice(8, 10); for (; d <= df; d++) { dia[d] = dia[d - 1]; noche[d] = noche[d - 1]; }
  return { inicio: String(v.inicio).slice(0, 10), fin: String(v.fin).slice(0, 10), ciudad_dia: dia, ciudad_noche: noche };
}
// Fila del viaje sin ciudades: los hoteles (desde ≤ d < hasta, ciudad) dan la noche; el día es la ciudad de esa noche.
function cfgDeHoteles(hs, inicio, fin) {
  const noche = {}; for (const h of vivosA(hs)) if (h.ciudad && Number.isInteger(+h.desde) && Number.isInteger(+h.hasta)) for (let d = +h.desde; d < +h.hasta; d++) noche[d] = h.ciudad;
  const d0 = +inicio.slice(8, 10), df = +fin.slice(8, 10), dia = {};
  for (let d = d0; d <= df; d++) dia[d] = noche[d] || noche[d - 1] || dia[d - 1];
  if (!Object.values(dia).some(Boolean)) return null;
  for (let d = df; d >= d0; d--) dia[d] ||= dia[d + 1]; // los primeros días sin hotel toman la ciudad siguiente
  return { inicio, fin, ciudad_dia: dia, ciudad_noche: { ...dia, ...noche } };
}
const vivosA = xs => (xs || []).filter(x => !x.borrado);
function configurarItinerario() {
  const cfg = cfgDeViaje((E.viaje || [])[0]);
  for (const o of [CIUDAD, CIUDAD_NOCHE]) for (const k of Object.keys(o)) delete o[k];
  if (!cfg || !configurarFechas(cfg) || !configurarViaje(cfg)) { configurarViaje(null); return false; }
  for (const d of DIAS) { CIUDAD[d] = cfg.ciudad_dia[d] || CIUDAD[d - 1] || null; CIUDAD_NOCHE[d] = (cfg.ciudad_noche || cfg.ciudad_dia)[d] || CIUDAD[d]; }
  configurarAnio(VIAJE.anio, VIAJE.mes);
  if (!DIAS.includes(DIA)) DIA = PRIMERO();
  return true;
}

const TABLAS = ['viaje', 'evidencias', 'por_confirmar', 'miembros', 'hoteles', 'traslados', 'lugares', 'plan', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'pagos', 'presupuesto', 'posiciones', 'tareas', 'sugerencias', 'perfil', 'entorno', ...PAQUETE.tablas_propias];
const TABLAS_LEE = TABLAS.filter(t => !PAQUETE.tablas_apagadas.includes(t)); // lo apagado existe vacío y no se pide al servidor
const E = Object.fromEntries(TABLAS.map(t => [t, []]));
const SIN_COL = new Set(); // v49: solo para pruebas en la demo (window.__it27.sinColumnas): simula una base sin esa columna opcional
// miembros se lee por columnas (nunca columnas de credenciales); las credenciales solo por RPC (mis_credenciales), en memoria.
const COLS_MIEMBRO = 'email,rol,nombre,user_id,creado';
let sb, YO = null, DIA = 3, TAB = 'dia', mapa, marcas = [], H = [];
iniciarErrores({ demo: DEMO, contexto: () => ({ sb, rol: YO, superficie: superficieDe(TAB, typeof VSUB === 'string' ? VSUB : null) }) }); // v53 OBS: registro propio de errores (errores.js)
// LED-270: el día elegido sobrevive a recargar (por sesión de la pestaña); sin nada guardado, durante el viaje se abre el de hoy.
let DIA_LISTO = false;
const DIA_K = () => 'it27-dia-' + (DEMO ? 'd-' : '') + (YO || '');
const diaGuardado = () => { try { const d = +sessionStorage.getItem(DIA_K()); return DIAS.includes(d) ? d : null; } catch { return null; } };
function guardaDia() { if (!DIA_LISTO || !YO) return; try { sessionStorage.setItem(DIA_K(), String(DIA)); } catch { } }
let SESION_RECHAZADA = false; // v53 (OFF-09): el servidor contesta pero rechaza la sesión (401/JWT): se pide entrar de nuevo, no «sin señal»
let PAUSADO = false; // Supabase en pausa (no «sin señal»): se declara antes de cualquier arranque (cargarTodo la usa)
let OUTBOX = null, SBDEMO = null, PEND = 0, RED_CAIDA = false, CACHE_ID = null, ARRANCADO_RED = false, CRED = { lista: null, nuevo: null, estado: null }, UID = null, ESCRITURAS = 0, HORA_DATOS = null;
// LED-271: cuándo contestó el servidor por última vez, y cuándo avisó el navegador que se quedó sin red (para que un «sin red» viejo no gane a una respuesta nueva).
let EXITO_T = 0, SIN_NAV_T = (typeof navigator !== 'undefined' && navigator.onLine === false) ? Date.now() : 0;
const FALLAS = new Set(); // tablas cuya última lectura falló (sea cual sea la razón); se recalcula en cada lectura
const AUSENTES = new Set(); // v53 (OFF-05): tablas que esa base no tiene (404): no faltan en la copia, no existen
const HORAS = {}; // tabla -> ISO de la última lectura buena (o de la copia que se abrió)
const CARGADAS = new Set(); // tablas leídas con éxito (del servidor o de la copia de esta identidad): solo esas se guardan en la caché
// Voto sellado: rige cuando la tabla votos_enviados existe en el servidor (o en la demo). Si no, queda la regla vieja (el voto del otro se ve cuando ya votaste).
const SELLADO = () => CARGADAS.has('votos_enviados');
// Votos por ronda: al reabrir un slot empieza otra ronda; solo cuenta (y se ve) lo de la ronda vigente de cada slot.
const VOT = () => deRondaVigente(E.votos, E.slots);
const ENV = () => SELLADO() ? deRondaVigente(E.votos_enviados, E.slots) : undefined;
const rondaSlot = id => rondaDe(E.slots.find(s => s.id === id));

// ---------- idioma ----------
// Cada quien elige el suyo: vive en perfil.respuestas.idioma y se copia a localStorage (para la pantalla de entrada).
const LOC = () => IDIOMA === 'es' ? 'es-MX' : 'en-CA';
const idiomaGuardado = () => { try { const g = LS.get('it27-idioma'); if (g === 'en' || g === 'es') return g; } catch { } return (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en'; };
const idiomaDePerfil = () => { const i = (E.perfil || []).find(p => p.rol === YO)?.respuestas?.idioma; return i === 'es' || i === 'en' ? i : null; };
function aplicarIdioma() {
  const p = YO ? idiomaDePerfil() : null;
  if (p) { try { LS.set('it27-idioma', p); } catch { } }
  setIdioma(p || idiomaGuardado());
  document.documentElement.lang = IDIOMA;
  document.documentElement.style.setProperty('--mapa-sin', JSON.stringify(tr('Map unavailable offline', 'Mapa sin conexión')));
  if (DEMO) { const d = $('#demo-aviso'); if (d) { d.hidden = false; d.textContent = tr('Demo: sample trip', 'Demo: viaje de ejemplo'); } }
  document.querySelectorAll('[data-en]').forEach(el => { el.textContent = tr(el.dataset.en, el.dataset.es); });
  document.querySelectorAll('[data-aria-en]').forEach(el => el.setAttribute('aria-label', tr(el.dataset.ariaEn, el.dataset.ariaEs)));
  document.querySelectorAll('[data-ph-en]').forEach(el => el.setAttribute('placeholder', tr(el.dataset.phEn, el.dataset.phEs)));
  const of = $('#offline'); if (of && !of.hidden) pintaOffline(of); pintarMapaParcial(!!of && !of.hidden);
  pintarPendientes(PEND); if (typeof mapa !== 'undefined' && mapa) etiquetasMapa();
}
async function elegirIdioma(x) {
  try { LS.set('it27-idioma', x); } catch { }
  setIdioma(x);
  const mio = E.perfil.find(p => p.rol === YO), respuestas = { ...(mio?.respuestas || {}), idioma: x };
  if (mio) mio.respuestas = respuestas; else if (YO) E.perfil.push({ rol: YO, respuestas });
  guardarCache(); pintar();
  if ((sb || DEMO) && YO) await escribe('perfil', { rol: YO, respuestas, editado: new Date().toISOString() }, 'rol');
}
// Ola 3 (LED-281): qué quiere decir cada marca de la tira de días (rojo: algo urgente ese día; ámbar: algo pendiente).
// v52: la leyenda dice qué significa el punto ámbar sobre los días (antes «pendiente» a secas); el título de cada punto, lo mismo para ese día.
const MARCA_TXT = () => tr({ rojo: 'urgent', ambar: 'days with open items' }, { rojo: 'urgente', ambar: 'días con pendientes' });
const MARCA_TITULO = () => tr({ rojo: 'urgent', ambar: 'this day has open items' }, { rojo: 'urgente', ambar: 'este día tiene pendientes' });
// En pantallas angostas la frase completa no cabe junto a «Faltan N días» sin añadir un renglón (y empujaría el Día): se ve la forma corta; la completa queda para lectores.
const MARCA_CORTA = () => tr('open items', 'pendientes');
const botonesIdioma = () => `<div class="opciones"><span>Language / Idioma</span><button type="button" class="${IDIOMA === 'en' ? 'on' : ''}" data-idioma="en">English</button><button type="button" class="${IDIOMA === 'es' ? 'on' : ''}" data-idioma="es">Español</button></div>`;

// ---------- arranque ----------
if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller; // primera instalación: no hay nada viejo que cambiar
  navigator.serviceWorker.register('sw.js');
  // Versión nueva al mando: como ahora se abre desde la caché, esta página aún corre el código anterior. Se recarga sola, una vez, si nadie está escribiendo.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // v53 (OFF-10): la marca guarda CUÁNDO se recargó: una segunda versión más tarde en la misma pestaña también recarga (sin bucles: 30 s de margen).
    if (!habia || Date.now() - (+sessionStorage.getItem('it27-recargo') || 0) < 30000) return;
    const a = document.activeElement, escribiendo = document.querySelector('dialog[open]') || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || BORRADOR_PERFIL;
    if (!escribiendo) { sessionStorage.setItem('it27-recargo', String(Date.now())); location.reload(); }
  });
}
// Aviso de «sin señal»: lo prende navigator.onLine, pero también un fallo de red de verdad (wifi sin internet, servidor que no contesta).
// LED-271: «sin conexión» solo si el servidor no contesta (RED_CAIDA) o el navegador dice que no hay red y NADIE ha contestado desde entonces:
// una lectura o escritura que acaba de salir bien manda sobre navigator.onLine.
const sinSenal = () => RED_CAIDA || (navigator.onLine === false && EXITO_T <= SIN_NAV_T);
// Ola 5 (LED-217): sin conexión el mapa solo tiene los mosaicos ya vistos; una línea bajo el mapa lo dice (no es un diálogo ni se repite).
function pintarMapaParcial(sin) { const m = $('#mapa-parcial'); if (!m) return; m.hidden = !sin; if (sin) m.textContent = tr('No connection: the map only shows areas you already viewed.', 'Sin conexión: el mapa solo muestra las zonas que ya viste.'); }
// T4-e: la barra de «servidor no disponible» (con o sin copia) trae su propio «Reintentar».
function pintaOffline(o) {
  if (!sb || DEMO) { o.textContent = textoSinSenal(); return; }
  const t = document.createElement('span'); t.textContent = textoSinSenal();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'liga r9-reintentar-barra'; b.textContent = tr('Retry', 'Reintentar'); b.setAttribute('aria-label', tr('Retry the connection', 'Reintentar la conexión')); b.onclick = () => { reintentarCarga(); };
  if (SESION_RECHAZADA && !PAUSADO) { b.textContent = tr('Sign in again', 'Entrar de nuevo'); b.removeAttribute('aria-label'); b.onclick = () => { entrarDeNuevo(); }; } // v53 (OFF-09)
  o.replaceChildren(t, b);
}
function pintarRed() {
  const o = $('#offline'); if (!o) return; const sin = sinSenal(); o.hidden = !sin; if (PAQUETE.sencilla) { const p = $('#pendientes'); if (p) p.hidden = sin || !(PEND || SIN_GUARDAR); } // una sola franja: sin señal, la de arriba ya cuenta los cambios que esperan
  if (sin) pintaOffline(o); pintarMapaParcial(sin);
  if (sb && !!T_RED !== sin) vigilarRed();
}
function marcarRed(caida) { if (!caida) { EXITO_T = Date.now(); PAUSADO = false; SESION_RECHAZADA = false; } if (RED_CAIDA !== caida) { RED_CAIDA = caida; vigilarRed(); } pintarRed(); }
// El navegador solo avisa «online» cuando cambia la red del aparato. Si lo que falló fue el servidor, o una señal sin internet, nadie avisa cuando vuelve:
// mientras el aviso esté prendido se pregunta cada 20 s (y al volver a la app) con una lectura mínima; si contesta, se termina el arranque o se relee todo.
let T_RED = null, PROBANDO_RED = false;
// v53 (OFF-03): una consulta que nunca contesta no puede dejar colgado el sondeo: tope de 8 s (supabase-js corta con la señal).
const conTope = (q, ms = 8000) => { try { return typeof AbortSignal?.timeout === 'function' && typeof q?.abortSignal === 'function' ? q.abortSignal(AbortSignal.timeout(ms)) : q; } catch { return q; } };
async function probarRed() {
  if (PROBANDO_RED || !sb || !sinSenal()) return; PROBANDO_RED = true;
  try {
    const r = await conTope(sb.from('miembros').select('rol', { head: true }).limit(1)).then(x => x, e => ({ error: e }));
    if (!r.error) await reconectar(); // solo una lectura que salió bien cuenta como «volvió»: con 500 o 502 se sigue preguntando
  } catch { } finally { PROBANDO_RED = false; }
}
function vigilarRed() { clearInterval(T_RED); T_RED = sinSenal() && sb ? setInterval(() => { if (!document.hidden) probarRed(); }, 20000) : null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) probarRed(); });
addEventListener('online', () => { RED_CAIDA = false; pintarRed(); reconectar(); });
addEventListener('offline', () => { SIN_NAV_T = Date.now(); pintarRed(); });
pintarRed();
// LED-022/023 · Enlaces seguros en UN solo punto (los pintan muchas pantallas y módulos): todo <a href> que aparece se revisa.
// Solo pasan http(s), mailto, tel, geo y rutas de la propia app; javascript:, data:, vbscript:, blob:… pierden el enlace.
// Todo enlace que abre otra pestaña lleva rel="noopener noreferrer" (sin acceso a esta ventana ni a la dirección de origen).
const ESQUEMA_OK = /^(https?:|mailto:|tel:|geo:|#|\/|\.{0,2}\/|\?)/i;
const ENLACES_PROPIOS = new WeakSet(); // enlaces que crea el código de la app para bajar un archivo generado aquí (blob:); nunca salen de un texto que escribió alguien
function enlaceSeguro(a) {
  if (!a || a.tagName !== 'A' || ENLACES_PROPIOS.has(a)) return;
  const h = a.getAttribute('href');
  if (h != null) { const limpio = h.replace(/[\u0000- \u007f-\u009f]/g, ''); if (limpio && !ESQUEMA_OK.test(limpio) && /^[a-z][a-z0-9+.-]*:/i.test(limpio)) { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.dataset.enlaceBloqueado = '1'; } }
  if (a.getAttribute('target') === '_blank') { const r = new Set((a.getAttribute('rel') || '').split(/\s+/).filter(Boolean)); const antes = a.getAttribute('rel') || ''; r.add('noopener'); r.add('noreferrer'); const v = [...r].join(' '); if (v !== antes) a.setAttribute('rel', v); } // solo si cambia: el observador no se llama a sí mismo sin fin
}
function revisarEnlaces(raiz) { if (raiz?.nodeType !== 1) return; if (raiz.tagName === 'A') enlaceSeguro(raiz); raiz.querySelectorAll?.('a').forEach(enlaceSeguro); }
try { new MutationObserver(ms => { for (const m of ms) { if (m.type === 'attributes') enlaceSeguro(m.target); else m.addedNodes.forEach(revisarEnlaces); } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'target', 'rel'] }); } catch { }
revisarEnlaces(document.documentElement);
// Y por si un enlace se toca antes de que el observador lo revise: el toque se detiene.
document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (!a) return; enlaceSeguro(a); if (a.dataset.enlaceBloqueado) e.preventDefault(); }, true);
// Las copias viejas (it27, it27yo) guardaban a los dos miembros con su token: se borran.
try { localStorage.removeItem('it27'); localStorage.removeItem('it27yo'); } catch { }

aplicarIdioma();
(async function inicio() {
  if (DEMO) {
    Object.assign(E, structuredClone(MUESTRA)); E.votos_enviados ||= []; YO = new URLSearchParams(location.search).get('yo') === 'lau' ? 'lau' : 'osv'; UID = 'demo-' + YO;
    TABLAS.forEach(t => { E[t] = leida(t, E[t] || []); CARGADAS.add(t); });
    configurarNombres(); configurarItinerario();
    SBDEMO = sbDemo(); iniciarOutbox('it27-outbox-demo', UID); await aplicarPendientes(); // lo que quedó en la cola se ve encima de los datos de la demo
    window.__it27 = { dialogoConflicto, E, rpcCola, textoRechazoAs, fallaFila: (llave, motivo) => { FALLO_FILA.set(llave, motivo); return revisarEstadoAs(); }, boletoDemo: async (reserva_id, titulo = 'Boleto de prueba', d = null, codigo) => { await abrirBoletos(UID); const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0)); return guardarBoleto({ reserva_id: String(reserva_id), d, titulo, archivo: new Blob([png], { type: 'image/png' }), tipo: 'image/png', codigo }); }, cambio, alRealtime, pintar, marcarRed, formPago, outbox: () => OUTBOX, avisoCacheLlena, borrador: () => BORRADOR_PERFIL, sinColumnas: SIN_COL, moverEncuentro, coberturaActual, reservasViaje, get hub() { return HUB; }, histPrueba: (filas, lim = 120) => { HIST_C = { t: Date.now(), datos: filas, lim, n: 25, pidiendo: false }; pintarHistorial(); } }; // para las pruebas de la demo
    mostrarApp(); OUTBOX?.iniciar(SBDEMO); // la cola de la demo se vacía contra la memoria de la pestaña (simulado)
    return;
  }
  if (!SUPABASE_URL) { $('#entrar').hidden = false; $('#m-entrar').textContent = tr('Sign-in isn\'t set up yet.', 'El acceso todavía no está listo.'); return; }
  sb = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
  pedirPersistencia();
  // (B04.1) Google devuelve el rechazo en la dirección: se lee antes de pedir la sesión y se limpia la dirección.
  const ERR_RET = errorDeRetorno(location.search, location.hash);
  if (ERR_RET) {
    $('#entrar').hidden = false; $('#m-entrar').textContent = textoErrorEntrada(ERR_RET, IDIOMA === 'en'); console.warn('[entrada]', consolaErrorEntrada(ERR_RET));
    try { const q = new URLSearchParams(location.search); ['error', 'error_code', 'error_description'].forEach(k => q.delete(k)); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); } catch { }
  }
  // (B04.8, B04.14) idioma elegible antes de entrar, y reenviar el código.
  const marcarIdiomaEntrada = () => document.querySelectorAll('#ent-idioma button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.entIdioma === IDIOMA)));
  document.querySelectorAll('#ent-idioma button').forEach(x => x.onclick = () => { LS.set('it27-idioma', x.dataset.entIdioma); aplicarIdioma(); marcarIdiomaEntrada(); cuentaAtras(); });
  marcarIdiomaEntrada();
  const ENT = { envio: 0, t: null };
  function cuentaAtras() { const b = $('#reenviar'); clearTimeout(ENT.t); if (!b) return; const n = segundosParaReenviar(ENT.envio); b.disabled = n > 0; b.textContent = n > 0 ? tr(`Resend code (${n} s)`, `Reenviar código (${n} s)`) : tr('Resend code', 'Reenviar código'); if (n > 0) ENT.t = setTimeout(cuentaAtras, 1000); }
  // C1: el texto crudo del servidor (en inglés) se guarda en la consola; la persona ve un mensaje claro con qué hacer.
  const textoErrorCodigo = (error, fase) => { try { console.warn('[entrada]', fase, error?.status, error?.message); } catch { } return mensajeEntrada(error, fase, IDIOMA === 'en', navigator.onLine).texto; };
  async function pedirCodigo(email) { const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } }); if (!error) { ENT.envio = Date.now(); $('#entrar-acc').hidden = false; cuentaAtras(); } return error; }
  $('#reenviar').onclick = async () => { if (!navigator.onLine) return void ($('#m-entrar').textContent = avisoSinSenalEntrada(IDIOMA === 'en')); const error = await pedirCodigo($('#correo').value.trim()); $('#m-entrar').textContent = error ? textoErrorCodigo(error, 'enviar') : tr('We sent you a new code. Use the latest one.', 'Te mandamos un código nuevo. Usa el último.'); };
  $('#otro-correo').onclick = () => { $('#codigo').hidden = true; $('#entrar-acc').hidden = true; clearTimeout(ENT.t); $('#f-entrar button').textContent = tr('Send me the code', 'Mándame el código'); $('#m-entrar').textContent = ''; const c = $('#correo'); c.value = ''; c.focus(); };
  // La cola NO se abre aquí: cada entrada lleva su dueño, y el dueño solo se conoce tras resolver la identidad (arrancar / sin señal).
  $('#b-google').onclick = async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) $('#m-entrar').textContent = textoErrorCodigo(error, 'google');
  };
  $('#f-entrar').onsubmit = async e => {
    e.preventDefault();
    const email = $('#correo').value.trim(), cod = $('#codigo');
    // C2: sin señal se avisa antes de intentar (nada se manda a ciegas).
    if (!navigator.onLine) return void ($('#m-entrar').textContent = avisoSinSenalEntrada(IDIOMA === 'en'));
    if (cod.hidden) {
      const error = await pedirCodigo(email);
      if (error) return $('#m-entrar').textContent = textoErrorCodigo(error, 'enviar');
      cod.hidden = false; cod.querySelector('input').focus(); $('#f-entrar button').textContent = tr('Sign in', 'Entrar');
      $('#m-entrar').textContent = tr('We emailed you a 6-digit code. Type it here, no need to leave the app.', 'Te mandamos un código de 6 dígitos por correo. Escríbelo aquí, no hace falta salir de la app.');
    } else {
      const { error } = await sb.auth.verifyOtp({ email, token: cod.querySelector('input').value.trim(), type: 'email' });
      if (error) $('#m-entrar').textContent = textoErrorCodigo(error, 'verificar');
    }
  };
  // Con copia de la identidad que ya entró en este teléfono, se pinta YA y el servidor refresca después: con mala señal no hay pantalla en blanco.
  await null; // primero termina de evaluarse el módulo (pintar usa variables declaradas más abajo)
  const emailGuardado = ERR_RET ? null : emailDeSesionGuardada();
  if (emailGuardado) { try { pintarCopia(emailGuardado); } catch (x) { console.error('[copia]', x); registrarError(x, 'arranque'); } }
  vigilarCargaLenta();
  let session = null, errSes = null;
  // Con la sesión vencida y sin red, supabase-js reintenta renovarla hasta ~30 s: la pantalla no puede quedar en blanco todo ese rato.
  // Si no contesta pronto se abre la copia de esta identidad; si la sesión llega después, onAuthStateChange completa el arranque.
  try {
    const r = await Promise.race([sb.auth.getSession().then(x => x, e => ({ data: {}, error: e })), new Promise(ok => setTimeout(ok, navigator.onLine ? 4000 : 300, { data: {}, error: { name: 'AuthRetryableFetchError', message: 'sin respuesta a tiempo' } }))]);
    session = r.data?.session || null; errSes = r.error || null;
  } catch (x) { errSes = x; }
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT') return salirLocal(); if (s && !ARRANCADO_RED) arrancar(s); else if (s && UID && s.user?.id !== UID) location.reload(); });
  if (session) return arrancar(session);
  // Sin sesión confirmada (p. ej. sin señal con la sesión vencida): solo se abre la copia de la identidad que ya inició sesión en este teléfono.
  // Solo un fallo de RED al renovar la sesión abre la copia; una sesión revocada o inexistente pide entrar otra vez (lo escrito sin enviar se conserva en la cola).
  const emailLocal = esFalloDeRedAuth(errSes) ? emailDeSesionGuardada() : null;
  if (emailLocal && PINTADO) return quedarseConCopia();
  if (!(emailLocal && arrancarSinConexion(emailLocal))) {
    clearTimeout(T_LENTA);
    if (PINTADO) { detenerCola(); cerrarBoletos(); olvidarMemoria(); $('#app').hidden = true; } // la sesión ya no vale: lo pintado de la copia se retira
    $('#entrar').hidden = false;
    // v53 (OFF-11): sesión que ya no vale (revocada o vencida) con una copia del viaje en el teléfono: la copia se va y se dice por qué se pide entrar.
    let habiaCopia = false; try { habiaCopia = !!localStorage.getItem('it27cache'); localStorage.removeItem('it27cache'); localStorage.removeItem('it27hora'); } catch { } olvidarConversacion();
    if (habiaCopia && !ERR_RET) $('#m-entrar').textContent = tr('Your session ended. Sign in again; what you wrote is kept and goes out after you sign in.', 'Tu sesión terminó. Entra otra vez; lo que escribiste se conserva y sale al entrar.');
  }
})().catch(e => sinBlanco(e));

// Un error inesperado al arrancar nunca deja la pantalla vacía: se abre la copia de esta identidad y, si no hay, la entrada con una explicación.
function sinBlanco(e, email) {
  try { console.error('[arranque]', e); registrarError(e, 'arranque'); } catch { }
  if (PINTADO && !ARRANCADO_RED && !$('#app').hidden) { try { quedarseConCopia(); } catch (x) { console.error('[copia]', x); } return; }
  if (!$('#app').hidden || !$('#entrar').hidden) return;
  try { if (email && arrancarSinConexion(email)) return; } catch (x) { console.error('[copia]', x); if (!$('#app').hidden) return; }
  $('#entrar').hidden = false; $('#m-entrar').textContent = tr('The app could not open. Reload it; what you saved stays on this phone.', 'La app no pudo abrir. Recárgala; lo que guardaste sigue en este teléfono.');
}
const esFalloDeRedAuth = e => !!e && /retryable|fetch|network|failed|timeout/i.test(`${e.name || ''} ${e.message || ''}`);
// El correo de la sesión que dejó supabase-js en este teléfono (no prueba nada por sí solo: solo decide qué copia se puede abrir sin señal).
// La llave es la de ESTA app (la que arma supabase-js con su dirección): en el mismo sitio puede haber sesiones de otras páginas, y no son de aquí.
function llaveSesion() { try { return `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`; } catch { return ''; } }
function emailDeSesionGuardada() {
  try { return JSON.parse(localStorage.getItem(llaveSesion()) || 'null')?.user?.email || null; } catch { return null; }
}
// Abre la última copia válida de ESA identidad; nunca la de otra persona ni una guardada sin sesión.
function arrancarSinConexion(email) {
  if (!cargarCache(email)) return false;
  abrirCopia();
  marcarSinCargar(); marcarRed(true); mostrarApp(); return true;
}
// v53 (OFF-05): lo que la copia no tiene no está «guardado vacío»: es desconocido. Se marca como no cargado para que cada pantalla lo diga.
function marcarSinCargar() { for (const t of TABLAS_LEE) if (!CARGADAS.has(t) && !NO_CACHE.has(t) && !AUSENTES.has(t)) FALLAS.add(t); }
function abrirCopia() {
  PINTADO = true;
  if (UID && !OUTBOX) iniciarOutbox(null, UID); // la copia guarda el user_id de esa identidad: su cola (y solo la suya) se puede abrir sin señal
  configurarNombres(); configurarItinerario(); aplicarIdioma();
}
// Arranque con red mala: la copia se enseña de inmediato, sin aviso; el aviso sale solo si el servidor falla o tarda de más.
function pintarCopia(email) { if (!cargarCache(email)) return false; abrirCopia(); marcarSinCargar(); mostrarApp(); return true; }
function quedarseConCopia() { marcarSinCargar(); marcarRed(true); pintar(); }
// Límite de la carga inicial: a los 8 s, con copia se dice que se ve lo guardado (la lectura sigue y, si llega, lo reemplaza); sin copia, que sigue intentando.
// El corte definitivo de cada petición es más largo, para que una señal lenta pero viva termine de cargar.
const LIMITE_CARGA_MS = 8000, CORTE_CARGA_MS = 30000;
let PINTADO = false, T_LENTA = null;
function vigilarCargaLenta() {
  clearTimeout(T_LENTA); const t0 = Date.now();
  T_LENTA = setTimeout(() => {
    if (ARRANCADO_RED || EXITO_T >= t0) return; // v57: si alguna lectura ya contestó (p. ej. «Reintentar»), no se vuelve a decir que el servidor no está
    if (PINTADO) { if (!$('#app').hidden) quedarseConCopia(); }
    else if ($('#app').hidden && $('#entrar').hidden) { $('#entrar').hidden = false; $('#m-entrar').textContent = tr('The server is taking a long time to answer. Still trying…', 'El servidor está tardando en contestar. Sigo intentando…'); }
  }, LIMITE_CARGA_MS);
}
// Se olvida lo que está en memoria (no la copia ni la cola del teléfono): para no mezclar identidades.
// v57: el servidor confirmó que esta cuenta ya no es miembro: la copia del viaje no se vuelve a pintar al abrir.
function olvidarCopiaAjena() { try { localStorage.removeItem('it27cache'); localStorage.removeItem('it27hora'); } catch { } olvidarConversacion(); olvidarMemoria(); }
function olvidarMemoria() { for (const t of TABLAS) E[t] = []; CARGADAS.clear(); FALLAS.clear(); AUSENTES.clear(); for (const t of Object.keys(HORAS)) delete HORAS[t]; YO = null; UID = null; CACHE_ID = null; HORA_DATOS = null; PINTADO = false; }
// Pedir que el navegador no borre la caché ni la cola por falta de espacio (sobre todo en iPhone).
function pedirPersistencia() { try { navigator.storage?.persist?.().catch(() => { }); } catch { } }
// Nombres desde `miembros` (nunca en el código).
function configurarNombres() { for (const m of E.miembros || []) if (m?.rol && m.nombre) NOMBRES[m.rol] = m.nombre; apodar(); }
// Cómo le dice cada quien a su acompañante: lo escribe en su perfil y manda sobre el nombre de la tabla miembros (y lo suple si falta).
function apodar() { // corre desde inicio(), antes de que el módulo termine de evaluarse: sin let/const de módulo aquí (la marca va en la propia función)
  if (!YO) return; const o = YO === 'osv' ? 'lau' : 'osv', ap = String(((E.perfil || []).find(p => p.rol === YO)?.respuestas || {}).apodo_otro || '').trim().slice(0, 24);
  if (ap) { NOMBRES[o] = ap; apodar.puesto = true; }
  else if (apodar.puesto) { const m = (E.miembros || []).find(x => x.rol === o); if (m?.nombre) NOMBRES[o] = m.nombre; else delete NOMBRES[o]; apodar.puesto = false; }
}
// Al salir (o si otra pestaña cierra la sesión): la cola deja de reintentar, los boletos dejan de servirse y se pide entrar.
// Lo que quedó sin enviar NO se borra: es de esa identidad y sale cuando vuelva a entrar.
// La conversación con el asistente habla del viaje: se va con la copia. Los boletos y lo que falta por enviar se quedan.
function olvidarConversacion() { try { for (const k of Object.keys(localStorage)) if (/^it27d?-as-hist/.test(k)) localStorage.removeItem(k); } catch { } }
function salirLocal() {
  detenerCola(); cerrarBoletos(); olvidarConversacion(); olvidarSecreto(); CRED = { lista: null, nuevo: null, estado: null };
  try { localStorage.removeItem('it27cache'); localStorage.removeItem('it27hora'); localStorage.removeItem('it27-rutas'); localStorage.removeItem('it27-clima'); localStorage.removeItem('it27-errores'); for (const k of Object.keys(localStorage)) if (k.startsWith('it27-vistos-') || k.startsWith('it27d-vistos-')) localStorage.removeItem(k); } catch { } // los avisos vistos llevan texto del viaje: también se van al salir
  if (!DEMO) location.reload();
}
// v53 (N2): sin señal, signOut devuelve un error y DEJA la sesión guardada: la persona creía haber salido. Si el servidor no contesta en 6 s, la sesión de este teléfono se olvida aquí.
async function cerrarSesionAuth(scope) {
  const r = await Promise.race([Promise.resolve(sb?.auth.signOut({ scope })).catch(error => ({ error })), new Promise(ok => setTimeout(ok, 6000, { error: { name: 'tiempo' } }))]);
  if (r?.error) { try { sb?.auth.stopAutoRefresh?.(); } catch { } try { const l = llaveSesion(); if (l) for (const k of Object.keys(localStorage)) if (k === l || k.startsWith(l + '-')) localStorage.removeItem(k); } catch { } }
  return !r?.error;
}
// ¿Contesta el servidor de sesiones? Solo para «todos tus dispositivos»: sin él no se puede cerrar en los demás, y es mejor no cerrar ninguno que decir que sí.
async function hayServidorSesion() {
  if (!sb) return true;
  const r = await Promise.race([sb.auth.getUser().catch(error => ({ error })), new Promise(ok => setTimeout(ok, 6000, { error: { name: 'AuthRetryableFetchError' } }))]);
  return !esFalloDeRedAuth(r?.error);
}
function detenerCola() { try { OUTBOX?.detener(); } catch { } OUTBOX = null; OUTBOX_INICIADO = false; }

// El servidor confirma que el correo no está autorizado: rechazo explícito de vincular_miembro (42501, «no es miembro» / ya ligado a otra cuenta).
const correoNoAutorizado = e => String(e?.code) === '42501' && /no es miembro|otra cuenta/i.test(String(e?.message || ''));
// En la entrada: si el servidor está caído se dice eso, no que el acceso falló.
function textoAcceso(r) {
  if (navigator.onLine === false) return tr('No signal. Open the app once with signal and it will keep working on the road.', 'Sin señal. Abre la app una vez con señal y después funciona en el camino.');
  const st = +(r?.error?.status ?? r?.status) || 0;
  if (st >= 500) return tr('The server is not answering. Try again in a few minutes.', 'El servidor no contesta. Inténtalo en unos minutos.');
  // Sin ninguna respuesta no se sabe si falta señal o si el servidor está caído: se dicen las dos cosas y qué hacer.
  if (st !== 401 && esErrorDeRed({ ...r?.error, message: r?.error?.message, name: r?.error?.name, status: st || undefined })) return tr('No signal, or the server is not answering. Open the app once with signal and it will keep working on the road.', 'Sin señal, o el servidor no contesta. Abre la app una vez con señal y después funciona en el camino.');
  return tr('We couldn\'t check your access. Try again.', 'No se pudo comprobar tu acceso. Inténtalo otra vez.');
}
let ARRANCANDO = false, CANAL = false;
async function arrancar(session) {
  if (ARRANCANDO || ARRANCADO_RED) return; ARRANCANDO = true; // getSession y onAuthStateChange llegan juntos al volver de Google
  const email = session.user.email;
  if (PINTADO && CACHE_ID !== email) { detenerCola(); olvidarMemoria(); $('#app').hidden = true; } // entró otra cuenta: nada de la anterior
  const escriturasAntes = ESCRITURAS;
  try {
    // Primero se liga la cuenta con su fila de miembros (correo confirmado, en el servidor): sin eso RLS no deja leer nada.
    // Un fallo de red sigue al camino de abajo (copia de esta identidad); un rechazo es «correo no autorizado».
    const v = await conTope(sb.rpc('vincular_miembro'), CORTE_CARGA_MS).then(x => x, e => ({ error: e }));
    if (v.error && !esErrorDeRed(v.error)) {
      // s_vuelta5a: un fallo del servidor (no un rechazo del correo) con copia de esta identidad abre la copia y lo dice en la barra.
      if (!correoNoAutorizado(v.error) && PINTADO) return quedarseConCopia();
      if (!correoNoAutorizado(v.error) && !YO && arrancarSinConexion(email)) return;
      $('#entrar').hidden = false; $('#app').hidden = true;
      // «No estás en la lista» solo si el servidor confirma que el correo no es miembro; cualquier otro fallo es «no se pudo comprobar».
      if (correoNoAutorizado(v.error)) { olvidarCopiaAjena(); $('#m-entrar').textContent = textoNoAdmitida(email, IDIOMA === 'en'); }
      else $('#m-entrar').textContent = textoAcceso(v);
      return;
    }
    const { data: m, error, status: estado } = await conTope(sb.from('miembros').select(COLS_MIEMBRO).eq('email', email), CORTE_CARGA_MS).maybeSingle().then(x => x, e => ({ error: e }));
    if (error) {
      if (PINTADO) return quedarseConCopia();
      // Un fallo de red o del servidor NO es «no estás en la lista»: se abre la copia de esta identidad, y al volver la señal se reintenta.
      if (esErrorDeRed(error)) { if (!YO && !arrancarSinConexion(email)) { $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = textoAcceso({ error, status: estado }); } return; }
      if (!YO && arrancarSinConexion(email)) return; // s_vuelta5a: con copia de esta identidad, un fallo del servidor tampoco impide abrir
      $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = textoAcceso({ error, status: estado }); return;
    }
    if (!m && v.error && PINTADO) return quedarseConCopia();
    if (!m && v.error) { $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = textoAcceso(v); return; } // vincular falló (servidor): una lectura vacía no prueba que no esté en la lista
    if (!m) { olvidarCopiaAjena(); $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = textoNoAdmitida(email, IDIOMA === 'en'); return; }
    UID = session.user.id; CACHE_ID = email; if (!PINTADO) cargarCache(email); YO = m.rol; // base: lo último que se vio de esta identidad; lo nuevo lo reemplaza tabla por tabla
    if (OUTBOX && OUTBOX.dueno !== UID) detenerCola(); // la cola abierta sin señal era de otra identidad
    if (!OUTBOX) iniciarOutbox(null, UID);
    if (!OUTBOX_INICIADO) { OUTBOX_INICIADO = true; OUTBOX?.iniciar(sb); }
    await vaciarYa().catch(e => registrarError(e, 'cola')); // un cambio que falla al salir no impide abrir la app. Primero sube lo pendiente, para que la lectura ya lo incluya
    await cargarTodo();
    // Si se escribió algo mientras cargaba (la copia ya estaba a la vista), esa lectura puede ser vieja: se sube y se lee otra vez.
    for (let i = 0, vistas = escriturasAntes; i < 3 && ESCRITURAS !== vistas; i++) { vistas = ESCRITURAS; await vaciarYa().catch(e => registrarError(e, 'cola')); await cargarTodo(); } // v57: se repite mientras sigan llegando cambios (máx. 3)
    configurarNombres(); configurarItinerario(); aplicarIdioma(); // el asistente se ve por omisión; solo se oculta si una respuesta real dice disponible:false
    if (!CANAL) { CANAL = true; sb.channel('todo').on('postgres_changes', { event: '*', schema: 'public' }, alRealtime).subscribe(); }
    ARRANCADO_RED = true; clearTimeout(T_LENTA);
    const yaPintada = mostrarApp._lista; mostrarApp(); if (yaPintada) refrescarRecos(); // lo que mostrarApp calcula una sola vez se rehace con lo fresco
  } catch (e) { sinBlanco(e, email); } finally { ARRANCANDO = false; }
}
let OUTBOX_INICIADO = false;
// Al volver la señal: o se termina el arranque que quedó a medias, o se sube lo pendiente y se relee todo.
let RECONECTANDO = false;
async function reconectar() {
  if (RECONECTANDO || !sb) return; RECONECTANDO = true;
  try {
    if (!ARRANCADO_RED) {
      const { data, error } = await sb.auth.getSession();
      if (data?.session) await arrancar(data.session);
      else if (!esFalloDeRedAuth(error)) { $('#app').hidden = true; $('#entrar').hidden = false; $('#m-entrar').textContent = tr('Your session ended. Sign in again; what you wrote is kept and goes out after you sign in.', 'Tu sesión terminó. Entra otra vez; lo que escribiste se conserva y sale al entrar.'); }
      return;
    }
    const r = await vaciarYa(); if (!r.detenido) { await cargarTodo(); pintar(); }
  } catch { } finally { RECONECTANDO = false; }
}

// v53 (OFF-09): el servidor rechaza la sesión (401) aunque el teléfono la crea viva. Primero se intenta renovarla; si no se puede,
// se pide entrar otra vez SIN cerrar sesión: la cola y la copia se quedan, y al entrar con la misma cuenta salen.
async function entrarDeNuevo() {
  if (!sb) return;
  const { data, error } = await sb.auth.refreshSession().then(x => x, e => ({ data: {}, error: e }));
  if (data?.session && !error) { SESION_RECHAZADA = false; return reintentarCarga(); }
  if (esFalloDeRedAuth(error)) return toast(tr('No connection to renew your session. Try again with signal.', 'Sin conexión para renovar tu sesión. Inténtalo con señal.'));
  ARRANCADO_RED = false; $('#app').hidden = true; $('#entrar').hidden = false;
  $('#m-entrar').textContent = tr('Your session ended. Sign in again; what you wrote is kept and goes out after you sign in.', 'Tu sesión terminó. Entra otra vez; lo que escribiste se conserva y sale al entrar.');
}
function refrescarRecos() { cargarRecos(() => DEMO ? (E.recomendaciones || []) : (E.lugares || []).filter(l => l.reco).map(l => ({ ...l.reco, id: l.id, nombre: l.nombre, ciudad: l.ciudad, lat: l.lat, lng: l.lng }))).then(() => TAB === 'dia' && pintar()); }
function mostrarApp() {
  $('#entrar').hidden = true; $('#app').hidden = false;
  if (VIAJE.anio) { const t = document.querySelector('.marca h1'); if (t) t.textContent = `${PAQUETE.titulo} ${VIAJE.anio}`; } // el año sale del viaje, no del código
  if (mostrarApp._lista) return pintar(); mostrarApp._lista = true; // se puede llamar otra vez (arranque sin señal y luego con señal)
  $('#pendientes').onclick = async () => { if (SIN_GUARDAR) return revisarSinGuardar(); const r = await vaciarYa(); const mt = r.detenido && r.pendientes ? motivoColaTxt(r.motivo, r.pendientes) : ''; if (mt) return toast(mt); toast(r.detenido && !RED_CAIDA ? tr(`The server answers, but ${r.pendientes} ${r.pendientes === 1 ? 'change has' : 'changes have'} not gone through yet. Retrying on its own.`, `El servidor contesta, pero ${r.pendientes} ${r.pendientes === 1 ? 'cambio todavía no pasó' : 'cambios todavía no pasan'}. Se reintenta solo.`) : r.detenido ? tr('Still no connection. It goes out on its own when you have signal.', 'Todavía sin conexión. Se envía solo cuando haya señal.') : r.pendientes ? tr('Not sent yet: something is waiting for your decision.', 'Aún no se envía: algo espera tu decisión.') : tr('Sent.', 'Enviado.')); };
  // El secreto recién emitido se ve una sola vez: al salir de la pestaña se olvida (nunca se guarda).
  $('#tabs').onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t) { if (t !== TAB) olvidarSecreto(); TAB = t; VSUB = null; pintar(); scrollTo(0, 0); } };
  $('#h-as').onclick = () => asistente(); // el asistente tiene un solo acceso: el de la cabecera
  $('#hoy').onclick = () => { DIA = hoyEsDia(); pintar(); scrollTo(0, 0); };
  // «Lo que sigue» se recalcula cada minuto y al volver a la app (cambia con la hora aunque nadie toque nada).
  setInterval(() => { if (TAB === 'dia' && !document.hidden && !$('#dlg').open) pintarCompromiso(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && TAB === 'dia') pintarCompromiso(); });
  
  let x0 = null, y0 = 0; const zona = $('#t-dia');
  // Dentro de algo que ya se desliza de lado (recomendaciones, mapa) el dedo mueve ese carril, no el día.
  const enCarril = el => { for (let n = el; n && n !== zona; n = n.parentElement) { if (n.id === 'mapa' || n.classList.contains('recos-tira')) return true; const o = getComputedStyle(n).overflowX; if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true; } return false; };
  zona.addEventListener('touchstart', e => { x0 = enCarril(e.target) ? null : e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  zona.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) { DIA = Math.min(ULTIMO(), Math.max(PRIMERO(), DIA + (dx < 0 ? 1 : -1))); pintar(); } x0 = null; });
  DIA = diaGuardado() ?? hoyEsDia() ?? (DIAS.length && Date.now() >= +fecha(ULTIMO()) && Date.now() < +fecha(ULTIMO()) + 14 * 864e5 ? ULTIMO() : PRIMERO());
  DIA_LISTO = true;
  const h = location.hash.slice(1); if (['dia', 'falta', 'comer', 'gastos', 'mas', 'cuenta'].includes(h)) TAB = h;
  pintar(); pedirTC(); cargarAjustes(); refrescarRecos(); cargarEntradas().then(() => (TAB === 'falta' || TAB === 'mas') && pintar()); cargarEstaciones().then(() => TAB === 'mas' && VSUB === 'stays' && pintar()); cargarTransporte().then(() => (TAB === 'mas' || TAB === 'dia') && pintar());
}

// Botón flotante único: ✦ se despliega en Asistente y Foto; se oculta al bajar y cuando taparía una acción.
// vuelta7b: el botón «Hoy» es fijo (abajo a la izquierda) y puede quedar encima de un control del día («Cómo llegar» en viaje). Se mide su lugar de diseño contra todos los controles
// visibles y, si tapa alguno, sube lo justo para dejarlo libre (y lo que haya más arriba también). Se reevalúa al pintar, al desplazar (cuando para) y al cambiar el tamaño.
const CONTROLES_BAJO_HOY = 'main button, main a[href], main input:not([type=hidden]), main select, main textarea, main summary, main label.boton, #toast button';
function acomodarHoy() {
  const h = $('#hoy'); if (!h) return;
  h.style.transform = 'none';
  let dx = 0, dy = 0;
  if (!h.hidden && getComputedStyle(h).display !== 'none') {
    const r = h.getBoundingClientRect(), pad = 6;
    const vis = e => { const q = e.getBoundingClientRect(); return q.width && q.height && (!e.checkVisibility || e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })); };
    // vuelta10a (D-N7): además de los botones y campos, cuentan los controles que se tocan sin ser botón (el mapa es un lienzo enfocable y «Hoy» no debe quedar encima de él).
    const ctl = [...document.querySelectorAll(`${CONTROLES_BAJO_HOY}, main [role=button], main [tabindex="0"]`)].filter(vis).map(e => e.getBoundingClientRect());
    const estorbos = ctl;
    const choca = (L, T) => estorbos.filter(q => q.left < L + r.width + pad && q.right > L - pad && q.top < T + r.height + pad && q.bottom > T - pad);
    if (choca(r.left, r.top).length) {
      // vuelta10a (D-N7): nunca tapa un control. Orden: 1) subir lo justo en su lado, mientras quede en la zona sana (debajo del 30 % de la pantalla, como antes); 2) lo mismo en el otro lado;
      // 3) en su lado, en cualquier sitio libre hasta el pie de la barra superior de días; 4) lo mismo en el otro lado. Los sitios posibles son el borde de cada estorbo (justo arriba o abajo) y ese pie.
      const dias = $('.dias'), piso = Math.ceil(dias ? Math.max(0, dias.getBoundingClientRect().bottom) + pad : pad), sano = Math.max(piso, Math.ceil(innerHeight * .3));
      const otro = r.left < innerWidth / 2 ? innerWidth - 14 - r.width : 14;
      const tops = [...new Set([r.top, piso, ...ctl.flatMap(q => [Math.floor(q.top - pad - r.height), Math.ceil(q.bottom + pad)])])].filter(t => t >= piso && t <= r.top + 0.5).sort((a, b) => b - a);
      let mejor = null;
      for (const [L, minimo] of [[r.left, sano], [otro, sano], [r.left, piso], [otro, piso]]) {
        const T = tops.find(t => t >= minimo && !choca(L, t).length); if (T !== undefined) { mejor = { L, T }; break; }
      }
      // sin ningún sitio libre (pantalla llena de controles): el que menos tape, y a igual, el más cercano a su sitio
      if (!mejor) for (const L of [r.left, otro]) for (const T of tops) { const n = choca(L, T).length; if (!mejor || n < mejor.n) mejor = { L, T, n }; }
      if (mejor) { dx = mejor.L - r.left; dy = mejor.T - r.top; }
    }
  }
  h.style.transform = dx || dy ? `translate(${Math.round(dx)}px, ${Math.round(dy)}px)` : '';
}
let HOY_T = 0;
const acomodarHoyLuego = () => { clearTimeout(HOY_T); HOY_T = setTimeout(() => requestAnimationFrame(acomodarHoy), 120); };
addEventListener('scroll', acomodarHoyLuego, { passive: true }); addEventListener('scrollend', acomodarHoyLuego); addEventListener('resize', acomodarHoyLuego);
// Bienvenida: una tarjeta de una línea dentro del Día; al cerrarla (cualquiera de sus botones) no vuelve.
let BIENV_CERRADA = false, BIENV_SESION = null;
let NUEVOS_VISITA = null; // urgentes nuevos al entrar a Pendientes (la insignia de la pestaña cuenta solo esos)
const bienvVista = () => {
  if (!YO || BIENV_CERRADA) return false;
  if (BIENV_SESION === null) { BIENV_SESION = !LS.get('it27-bienvenida-' + YO) || /[?&]bienvenida/.test(location.search); if (BIENV_SESION) LS.set('it27-bienvenida-' + YO, '1'); }
  return BIENV_SESION;
};
const bienvHTML = () => bienvVista() ? `<div class="bienv-card" role="region" aria-label="${esc(tr('Welcome', 'Bienvenida'))}"><p>${NOMBRES[OTRO()] ? tr(`Hi, ${esc(nombre(YO))}. This is your trip app, planned with ${esc(nombre(OTRO()))}.`, `Hola, ${esc(nombre(YO))}. Esta es la app de su viaje, planeado con ${esc(nombre(OTRO()))}.`) : tr(`Hi, ${esc(nombre(YO))}. This is your trip app.`, `Hola, ${esc(nombre(YO))}. Esta es la app de su viaje.`)}</p><div class="acc"><button type="button" class="prim" data-bienv="ver">${tr('See the trip', 'Ver el viaje')}</button><button type="button" data-bienv="perfil">${tr('My profile', 'Mi perfil')}</button></div></div>` : '';
function cerrarBienv(destino) {
  BIENV_CERRADA = true; document.querySelectorAll('.bienv-card').forEach(e => e.remove()); LS.set('it27-bienvenida-' + YO, '1');
  if (destino === 'perfil' || destino === 'apodo') { TAB = 'cuenta'; pintar(); scrollTo(0, 0); const d = $('#f-perfil')?.closest('details'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } if (destino === 'apodo') $('#f-perfil [name=apodo_otro]')?.focus({ preventScroll: true }); } else pintar(); // el panel del perfil, no el primero de Más (antes abría «Choose a hotel»); «Ver el viaje» repinta sin la tarjeta
}

// T4: si CUALQUIER tabla no se pudo leer, se dice cuáles partes faltan (aviso arriba, con «Reintentar»); las pantallas que dependen de una tabla
// sin copia previa dicen «no se pudo cargar» en lugar de su estado vacío («Todavía no hay…», «0 de 15 noches», «nada que saldar»).
let REINTENTANDO = false;
async function reintentarCarga() {
  if (REINTENTANDO || !sb) return; REINTENTANDO = true; marcarCarga();
  try { const r = await vaciarYa(); if (!r.detenido) { await cargarTodo(); configurarNombres(); pintar(); } } catch { } finally { REINTENTANDO = false; marcarCarga(); }
}
function marcarCarga() {
  document.querySelectorAll('.r9-nocargo').forEach(n => n.remove());
  document.querySelectorAll('[data-r9-oculto]').forEach(x => { x.hidden = false; delete x.dataset.r9Oculto; });
  let av = $('#r9-carga');
  const en = IDIOMA === 'en';
  const { sin, con } = clasificarFallas(FALLAS, CARGADAS);
  const mostrar = !DEMO && sb && (sin.length || (con.length && !sinSenal())) && !(PAQUETE.sencilla && sinSenal()); // en la versión sencilla, sin conexión solo habla la franja de arriba
  if (!mostrar) { av?.remove(); }
  else {
    if (!av) { av = document.createElement('div'); av.id = 'r9-carga'; av.className = 'r9-carga'; av.setAttribute('role', 'status'); const m = $('#contenido'); m.parentNode.insertBefore(av, m); }
    av.hidden = false; av.replaceChildren();
    const t = document.createElement('span'); t.textContent = textoAvisoCarga({ sin, con, horas: HORAS, en, loc: LOC() });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'r9-reintentar'; b.disabled = REINTENTANDO; b.textContent = REINTENTANDO ? tr('Trying…', 'Intentando…') : tr('Retry', 'Reintentar'); b.onclick = reintentarCarga;
    av.append(t, b);
  }
  if (DEMO || !sb) return;
  // Pantalla entera: si lo que necesita no cargó y no hay copia, se dice eso y no se pinta un estado vacío.
  const faltan = sinCopiaDe(nucleoDe(TAB, VSUB), FALLAS, CARGADAS);
  const sec = $('#t-' + TAB);
  if (sec && faltan.length && !(TAB === 'mas' && !VSUB)) {
    for (const h of [...sec.children]) if (!h.hidden) { h.hidden = true; h.dataset.r9Oculto = '1'; }
    const card = document.createElement('div'); card.className = 'r9-nocargo'; card.setAttribute('role', 'status');
    const p = document.createElement('p'); p.textContent = textoNoCargo(faltan, en); card.append(p);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'prim'; b.textContent = tr('Retry', 'Reintentar'); b.onclick = reintentarCarga; card.append(b);
    sec.prepend(card);
  }
  // Portada de Trip: cada tarjeta que depende de algo sin cargar dice «No se pudo cargar» en lugar de su cifra.
  if (sec && TAB === 'mas' && !VSUB) for (const [k, ts] of Object.entries(NUCLEO_TARJETA)) {
    if (!sinCopiaDe(ts, FALLAS, CARGADAS).length) continue;
    const c = sec.querySelector(`[data-sub="${k}"]`); if (!c) continue;
    c.querySelector('.vj-v')?.replaceChildren('?'); c.querySelectorAll('.vj-barra, .vj-bloq').forEach(x => { x.hidden = true; });
    const d = c.querySelector('small:not(.vj-bloq)'); if (d) d.textContent = textoTarjetaNoCargo(en); c.classList.add('r9-sin-datos');
  }
  // Con las fechas del viaje sin cargar, la cuenta de días tampoco se afirma.
  if (sinCopiaDe(['viaje'], FALLAS, CARGADAS).length) $('#sub').textContent = tr('trip dates not loaded', 'fechas del viaje sin cargar');
}
// Lee todas las tablas. Cada tabla reemplaza a la local SOLO si su lectura salió bien: un fallo parcial o la falta de red nunca deja tablas vacías (ni en pantalla ni en la copia).
async function cargarTodo() {
  const rs = await Promise.all(TABLAS_LEE.map(t => conTope(sb.from(t).select(t === 'miembros' ? COLS_MIEMBRO : '*'), CORTE_CARGA_MS).then(r => r, e => ({ error: e }))));
  let red = 0;
  let pausa = 0;
  let fallo5 = 0, sesion = 0;
  const viajeAntes = FALLAS.has('viaje'), ahora = new Date().toISOString();
  FALLAS.clear();
  rs.forEach((r, i) => {
    if (!r.error && Array.isArray(r.data)) { E[TABLAS_LEE[i]] = leida(TABLAS_LEE[i], r.data); CARGADAS.add(TABLAS_LEE[i]); HORAS[TABLAS_LEE[i]] = ahora; AUSENTES.delete(TABLAS_LEE[i]); return; }
    if (tablaAusente(r)) { AUSENTES.add(TABLAS_LEE[i]); return; } // la tabla no existe en esa base: no es una lectura fallida
    FALLAS.add(TABLAS_LEE[i]); if (!(r.error && esErrorDeRed(r.error))) registrarError(r.error || 'carga', 'cargar'); // cualquier tabla que no se pudo leer se dice, sea red, pausa o error del servidor
    if (servidorEnPausa(r)) pausa++;
    else if (r.error && esErrorDeRed(r.error)) { red++; if (motivoDe({ ...r.error, status: r.error.status ?? r.status }) === 'sesion') sesion++; }
    else if (+r.status >= 500) fallo5++;
  });
  PAUSADO = pausa > 0 && navigator.onLine; marcarRed(red >= TABLAS_LEE.length || PAUSADO || red + fallo5 >= TABLAS_LEE.length / 2); // si alguna lectura contestó, el servidor está; las que fallaron conservan su copia y se releen en el próximo ciclo
  if (sesion >= TABLAS_LEE.length / 2) { SESION_RECHAZADA = true; pintarRed(); } // v53 (OFF-09): el servidor contesta, pero no acepta la sesión
  if (FALLAS.size < TABLAS_LEE.length) HORA_DATOS = ahora; // sin ninguna lectura buena no hay hora de datos: no se inventa
  if (viajeAntes && !FALLAS.has('viaje')) configurarItinerario(); // el viaje llegó tarde: las fechas se rehacen
  await aplicarPendientes(); // lo que sigue en la cola se ve encima de lo que dice el servidor
  guardarCache();
  return { red, total: TABLAS_LEE.length, fallas: [...FALLAS] };
}
async function recargarTabla(t) {
  if (!sb) return false;
  const r = await sb.from(t).select(t === 'miembros' ? COLS_MIEMBRO : '*').then(x => x, e => ({ error: e }));
  if (r.error || !Array.isArray(r.data)) { FALLAS.add(t); if (r.error && esErrorDeRed(r.error)) marcarRed(true); else registrarError(r.error || 'carga', 'cargar'); return false; }
  marcarRed(false); FALLAS.delete(t); HORAS[t] = new Date().toISOString(); E[t] = leida(t, r.data); CARGADAS.add(t); await aplicarPendientes(); guardarCache(); pintar(); return true;
}
// Los votos del otro no llegan por tiempo real mientras estaban sellados: tras votar o enviar se vuelve a leer ese slot (RLS decide qué se ve).
async function recargarVotos(slot) {
  if (!sb || !slot || !OUTBOX) return;
  const n0 = ESCRITURAS; if ((await OUTBOX.pendientes()) > 0) return; // sigue algo en cola: se vuelve a leer cuando termine
  const qs = [sb.from('votos').select('*').eq('slot_id', slot)]; if (SELLADO()) qs.push(sb.from('votos_enviados').select('*').eq('slot_id', slot));
  const [v, e] = await Promise.all(qs.map(q => q.then(x => x, x => ({ error: x }))));
  if (v.error || e?.error || n0 !== ESCRITURAS || (await OUTBOX.pendientes()) > 0) return; // lectura vieja: no pisa lo que se tocó mientras tanto
  E.votos = E.votos.filter(x => x.slot_id !== slot).concat(v.data);
  if (e) E.votos_enviados = E.votos_enviados.filter(x => x.slot_id !== slot).concat(e.data);
  guardarCache(); pintar();
}
// Llave de cada fila: las tablas con llave compuesta nunca se identifican solo por «rol».
const LLAVES = { votos: ['slot_id', 'lugar_id', 'rol', 'ronda'], votos_enviados: ['slot_id', 'rol', 'ronda'], aprobaciones: ['acuerdo_id', 'rol'], perfil: ['rol'], posiciones: ['rol'], miembros: ['email'], candidatas: ['slot_id', 'lugar_id'] };
const llaveDe = (t, r) => (LLAVES[t] || ['id']).map(k => r?.[k]).join('|');
const COLS_M = COLS_MIEMBRO.split(',');
const soloCols = r => r ? Object.fromEntries(Object.entries(r).filter(([k]) => COLS_M.includes(k))) : r; // el tiempo real podría traer columnas de más
// La configuración puede decir cómo se lee una fila (PAQUETE.fila); sin eso, la fila es la que llegó.
// En las tablas de PAQUETE.solo_mias cada quien tiene su fila: una fila de otra persona no se guarda ni se enseña, aunque llegue.
function ajena(t, f, yo = YO) { return PAQUETE.solo_mias.includes(t) && f?.rol !== yo; }
function leida(t, xs, yo = YO) { if (!Array.isArray(xs)) return xs; const ys = PAQUETE.solo_mias.length ? xs.filter(f => !ajena(t, f, yo)) : xs; return PAQUETE.fila ? ys.map(f => PAQUETE.fila(t, f)) : ys; }
function poner(t, fila) { if (ajena(t, fila)) return; if (PAQUETE.fila) fila = PAQUETE.fila(t, fila); if (t === 'miembros') fila = soloCols(fila); const i = E[t].findIndex(r => llaveDe(t, r) === llaveDe(t, fila)); if (i >= 0) E[t][i] = fila; else E[t].push(fila); }
function quitarLocal(t, match) { E[t] = E[t].filter(r => !Object.keys(match).every(k => r[k] === match[k])); }
function cambio(p) {
  const t = p.table; if (!E[t]) return;
  if (p.eventType === 'DELETE') E[t] = E[t].filter(r => llaveDe(t, r) !== llaveDe(t, p.old));
  else poner(t, p.new);
  guardarCache(); pintar();
}
function alRealtime(p) {
  marcarRed(false); // llegó algo del servidor: contesta
  const avisoPlan = p.table === 'plan' ? cambioDelOtro(p) : p.table === 'pagos' ? pagoQuitadoPorElOtro(p) : ''; // se lee ANTES de aplicar: hace falta la fila como estaba
  cambio(p);
  if (avisoPlan) toast(avisoPlan);
  if (p.table === 'votos_enviados' && p.eventType !== 'DELETE' && p.new?.rol !== YO) recargarVotos(p.new?.slot_id); // el otro envió: si yo ya envié, ahora sí se ve su voto
}
// LED-044: cuando el otro cambia el plan, la pantalla no solo se repinta: un aviso dice quién cambió qué, y la fila lleva la marca
// «Lo cambió Mia a las 10:42» un rato (RECIEN). Lo mío nunca avisa: editado_por es el sello del servidor; sin él, solo cuenta si difiere.
const RECIEN = new Map();
const EN_COLA = new Set(); // 'tabla:id' con un cambio mío aún sin enviar
const CAMPOS_PLAN = () => ({ lugar: tr('place', 'lugar'), dur_min: tr('duration', 'duración'), quien: tr('who goes', 'quién va'), txt: tr('name', 'nombre'), nota: tr('notes', 'notas'), reservado: tr('booking', 'reserva'), boleto_obligatorio: tr('ticket', 'entrada'), compra_antes: tr('buy-by date', 'fecha de compra'), costo_eur: tr('cost', 'costo'), enlace: tr('link', 'enlace'), lat: tr('map point', 'punto en el mapa') });
// D3: igual que con las actividades, si el otro quita un pago que yo tengo a la vista (por ejemplo abierto en «Editar pago»), un aviso lo dice sin esperar a que yo guarde.
function pagoQuitadoPorElOtro(p) {
  const n = p.new, id = p.eventType === 'DELETE' ? p.old?.id : n?.id; if (!id || (p.eventType !== 'DELETE' && (!n?.borrado || (n.editado_por && n.editado_por !== OTRO())))) return '';
  const a = (E.pagos || []).find(x => String(x.id) === String(id)); if (!a || a.borrado) return '';
  return tr(`${Nombre(OTRO())} removed «${corto(a.comercio || '', 40)}» from the payments.`, `${Nombre(OTRO())} quitó «${corto(a.comercio || '', 40)}» de los pagos.`);
}
function cambioDelOtro(p) {
  const n = p.new; if (p.eventType === 'DELETE' || !n?.id || (n.editado_por && n.editado_por !== OTRO())) return '';
  if (EN_COLA.has('plan:' + n.id)) return ''; // tengo un cambio sin enviar aquí: lo distinto es mío; del resultado avisa la fusión
  { const mia = E.plan.find(x => x.id === n.id); if (mia?.editado && n.editado && Date.parse(n.editado) < Date.parse(mia.editado)) return ''; } // evento atrasado: ya tengo algo más nuevo
  const a = E.plan.find(x => x.id === n.id), N = Nombre(OTRO()), que = `«${corto(txt(n, 'txt') || n.txt || '', 40)}»`;
  const cuando = (d, h) => `${d !== DIA ? diaMes(d) + ', ' : ''}${h}`;
  let m = '';
  if (!a) m = n.borrado ? '' : n.propuesta_por ? tr(`${N} suggests ${que} (${cuando(n.d, n.h)}).`, `${N} propone ${que} (${cuando(n.d, n.h)}).`) : tr(`${N} added ${que} (${cuando(n.d, n.h)}).`, `${N} agregó ${que} (${cuando(n.d, n.h)}).`);
  else if (n.borrado && !a.borrado) m = tr(`${N} removed ${que} from the plan.`, `${N} quitó ${que} del plan.`);
  else if (!n.borrado && a.borrado) m = tr(`${N} put ${que} back in the plan.`, `${N} volvió a poner ${que} en el plan.`);
  else if (n.borrado) m = '';
  else if (n.llega_h && n.llega_h !== a.llega_h && n.llega_quien === OTRO()) m = tr(`${N} is running late: arrives ~${n.llega_h} at ${que}. The meet-up stays at ${n.h}.`, `${N} va tarde: llega ~${n.llega_h} a ${que}. El reencuentro sigue a las ${n.h}.`);
  else if (n.d !== a.d || n.h !== a.h) m = tr(`${N} moved ${que}: ${cuando(a.d, a.h)} → ${n.d !== a.d ? diaMes(n.d) + ', ' : ''}${n.h}.`, `${N} movió ${que}: ${cuando(a.d, a.h)} → ${n.d !== a.d ? diaMes(n.d) + ', ' : ''}${n.h}.`);
  else if (n.quien === 'ambos' && a.quien !== 'ambos' && a.propuesta_por && !n.propuesta_por) m = tr(`${N} accepted ${que}: it's for both of you now.`, `${N} aceptó ${que}: ya es de los dos.`);
  else { const c = Object.entries(CAMPOS_PLAN()).filter(([k]) => k in n && (n[k] ?? null) !== (a[k] ?? null)).map(([, v]) => v); if (c.length) m = tr(`${N} changed ${que}: ${c.join(', ')}.`, `${N} cambió ${que}: ${c.join(', ')}.`); }
  if (m) RECIEN.set(n.id, { t: Date.now(), h: new Date().toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }) }); // hora de este teléfono: es cuándo llegó el aviso
  return m;
}
const recienHTML = p => { const r = RECIEN.get(p.id); return r && Date.now() - r.t < 15 * 60e3 ? `<div class="recien" role="note">${tr(`Changed by ${esc(Nombre(OTRO()))} at ${esc(r.h)}`, `Lo cambió ${esc(Nombre(OTRO()))} a las ${esc(r.h)}`)}</div>` : ''; };
// Caché por identidad: lo último que se leyó con éxito, de quién y a qué hora. Sin posiciones del otro y sin tokens.
const NO_CACHE = new Set(['posiciones']);
function guardarCache() {
  if (DEMO || !CACHE_ID || !CARGADAS.size) return;
  try {
    const Ec = {}; for (const t of CARGADAS) if (!NO_CACHE.has(t)) Ec[t] = t === 'miembros' ? E.miembros.map(soloCols) : E[t];
    localStorage.it27cache = JSON.stringify({ v: 2, email: CACHE_ID, uid: UID, yo: YO, hora: HORA_DATOS, horas: HORAS, cargadas: Object.keys(Ec), ausentes: [...AUSENTES], E: Ec });
    if (HORA_DATOS) localStorage.it27hora = HORA_DATOS;
  } catch { avisoCacheLlena(); }
}
// B30: si la copia local no cabe (o el navegador la niega), se avisa UNA vez por sesión y nada se rompe: la app sigue con los datos en memoria.
let CACHE_AVISADA = false;
function avisoCacheLlena() { if (CACHE_AVISADA) return; CACHE_AVISADA = true; try { toast(tr('This phone could not keep a local copy of the trip. The app still works; without signal it may show older data.', 'Este teléfono no pudo guardar una copia local del viaje. La app sigue funcionando; sin señal podría mostrar datos más viejos.')); } catch { } }
// Supabase (plan gratis) pausa el proyecto tras días sin uso: responde 540 (o 503/52x del proxy) con la red funcionando.
// Eso NO es «sin señal»: se dice que el servidor está en pausa, y lo guardado sigue visible y la cola esperando.
const servidorEnPausa = r => !!r && [540, 503, 521, 522, 523].includes(+r.status) && navigator.onLine;
// LED-271: si hay cambios en cola, el aviso dice cuántos y que se reintentan solos.
function colaTxt() { return PEND > 0 ? tr(` · ${PEND} ${PEND === 1 ? 'change' : 'changes'} waiting, retrying on their own`, ` · ${PEND} ${PEND === 1 ? 'cambio' : 'cambios'} en cola, reintentando solos`) : ''; }
function textoFranja() {
  const { con } = clasificarFallas(FALLAS, CARGADAS), hs = con.map(t => HORAS[t]).filter(Boolean).sort(), t = hs[0] || HORA_DATOS, h = t ? new Date(t) : null, hoy = h && h.toDateString() === new Date().toDateString();
  const cuando = h && !isNaN(h) ? h.toLocaleString(LOC(), { ...(hoy ? {} : { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '', n = PEND, m = SIN_GUARDAR;
  return (SESION_RECHAZADA && navigator.onLine !== false ? tr('Your session ended.', 'Tu sesión terminó.') : navigator.onLine === false ? tr('No signal.', 'Sin señal.') : tr('The server is not answering.', 'El servidor no contesta.')) + (cuando ? tr(` Data from ${cuando}.`, ` Datos de ${hoy ? 'las ' : ''}${cuando}.`) : '')
    + (n ? tr(` ${n} ${n === 1 ? 'change' : 'changes'} to send.`, ` ${n} ${n === 1 ? 'cambio' : 'cambios'} por enviar.`) : '') + (m ? tr(` ${m} not saved.`, ` ${m} sin guardar.`) : '');
}
function textoSinSenal() {
  if (PAQUETE.sencilla) return textoFranja();
  // v51 (N7): cuando la barra no dice ya a qué hora es lo que se ve (servidor en pausa o cambios en la cola), dice la hora de la última sincronización correcta.
  // Con una lectura parcial (FALLAS) no: unas partes acaban de sincronizar y otras no, y la barra ya habla de la hora de cada copia.
  const horaSync = () => { const t = EXITO_T ? new Date(EXITO_T) : HORA_DATOS ? new Date(HORA_DATOS) : localStorage.it27hora ? new Date(localStorage.it27hora) : null; return t && !isNaN(t) ? tr(` Last successful sync: ${t.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}.`, ` Última sincronización correcta: ${t.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}.`) : ''; };
  if (SESION_RECHAZADA && navigator.onLine !== false) return tr('The server did not accept your session: sign in again. What you saved stays on this phone.', 'El servidor no aceptó tu sesión: entra de nuevo. Lo que guardaste sigue en este teléfono.') + colaTxt(); // v53 (OFF-09)
  if (PAUSADO) return tr('Server paused (not your signal): showing what was saved. Changes wait in the queue.', 'Servidor en pausa (no es tu señal): mostrando lo guardado. Los cambios esperan en la cola.') + horaSync() + colaTxt(); let h = HORA_DATOS ? new Date(HORA_DATOS) : localStorage.it27hora ? new Date(localStorage.it27hora) : null;
  // T9: tras una lectura que falló, la hora que se dice es la de la copia de las partes que sí tienen copia; si ninguna la tiene, no hay hora ni «lo guardado».
  const { con: conCopia } = clasificarFallas(FALLAS, CARGADAS), nadaGuardado = FALLAS.size > 0 && !conCopia.length;
  if (FALLAS.size) { const hs = conCopia.map(t => HORAS[t]).filter(Boolean).sort(); h = hs.length ? new Date(hs[0]) : null; }
  const sinNet = typeof navigator !== 'undefined' && navigator.onLine === false; return (sinNet ? tr('Offline', 'Sin señal') : tr('Server not available (your signal looks fine)', 'Servidor no disponible (tu señal parece bien)')) + (nadaGuardado ? tr(': nothing saved on this phone yet for those parts', ': todavía no hay nada guardado en este teléfono de esas partes') : '') + (h && !(PEND > 0) ? tr(`: showing what was saved at ${h.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`, `: mostrando lo guardado a las ${h.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`) : '') + (h && !(PEND > 0) || FALLAS.size ? '' : (horaSync() ? '.' : '') + horaSync()) + colaTxt(); }
// Solo se abre la copia de la identidad pedida (y su rol); una copia de otra persona o de otra versión se ignora.
function cargarCache(email) {
  try {
    const c = JSON.parse(localStorage.it27cache || 'null');
    if (!c || c.v !== 2 || !c.email || c.email !== email || !c.E) return false;
    for (const t of c.cargadas || []) if (Array.isArray(c.E[t]) && E[t] !== undefined) { E[t] = leida(t, c.E[t].filter(x => x && typeof x === 'object' && !Array.isArray(x)), c.yo || YO); CARGADAS.add(t); HORAS[t] = c.horas?.[t] || c.hora || null; } // v53 (OFF-06): un elemento que no es fila no deja el día en blanco
    for (const t of c.ausentes || []) AUSENTES.add(t);
    CACHE_ID = c.email; YO = c.yo || YO; UID = UID || c.uid || null; HORA_DATOS = c.hora || null; return true;
  } catch { return false; }
}

// ---------- cola sin señal ----------
// La cola es por identidad: cada entrada lleva el user_id de quien la escribió y solo se envía con esa sesión.
function iniciarOutbox(nombreBD, dueno) {
  if (!dueno) return; // sin identidad resuelta no hay cola
  const opc = { alEnviar: (e, datos, fusion) => { marcarRed(false); alGuardarServidor(e, datos, fusion); }, dueno }; // algo llegó al servidor: hay conexión (también cuando lo envía el reintento automático)
  try { OUTBOX = crearOutbox(nombreBD ? { ...opc, almacen: almacenIDB(globalThis.indexedDB, nombreBD) } : opc); } catch { OUTBOX = null; return; }
  OUTBOX.suscribir(n => { pintarPendientes(n); manejarFallidos(); manejarConflictos(); revisarEstadoAs(); });
  OUTBOX.huerfanos().then(xs => { HUERFANOS = xs.length; if (HUERFANOS && TAB === 'cuenta') pintar(); }).catch(() => { });
}
let HUERFANOS = 0; // entradas de una versión vieja sin dueño: no se envían solas; en Más se recuperan o se descartan a mano
// v53 (OFF-03/04/09): por qué no ha salido lo pendiente, en palabras de persona. Solo cuando de verdad se intentó y falló.
// Sin red no se repite aquí: ya lo dice la barra de arriba.
const MOTIVO_CORTO = () => ({ tiempo: tr('server not answering', 'el servidor no contesta'), sesion: tr('sign in again', 'entra de nuevo'), servidor: tr('server error', 'error del servidor') });
function motivoColaTxt(m, n) {
  const c = n === 1 ? tr('1 change waits on this phone', '1 cambio espera en este teléfono') : tr(`${n} changes wait on this phone`, `${n} cambios esperan en este teléfono`);
  if (m === 'tiempo') return tr(`The server did not answer in time. ${c}; retrying on its own.`, `El servidor no contestó a tiempo. ${c}; se reintenta solo.`);
  if (m === 'sesion') return tr(`The server did not accept your session. ${c}; sign in again to send it.`, `El servidor no aceptó tu sesión. ${c}; entra de nuevo para enviarlo.`);
  if (m === 'servidor') return tr(`The server answered with an error. ${c}; retrying on its own.`, `El servidor respondió con un error. ${c}; se reintenta solo.`);
  return '';
}
function pintarPendientes(n = PEND) {
  PEND = n; const b = $('#pendientes'); if (!b) return;
  if (SIN_GUARDAR) { // lo rechazado va primero: es lo único que no se arregla solo
    b.hidden = false; b.title = ''; b.textContent = tr(`${SIN_GUARDAR} ${SIN_GUARDAR === 1 ? 'change' : 'changes'} not saved. Review`, `${SIN_GUARDAR} ${SIN_GUARDAR === 1 ? 'cambio' : 'cambios'} sin guardar. Revisar`) + (n ? tr(` · ${n} to send`, ` · ${n} por enviar`) : ''); b.removeAttribute('aria-label'); pintarRed(); return;
  }
  // v51 (N5): la pastilla dice de qué es («por enviar») y su nombre accesible lo explica entero.
  const mot = n ? (MOTIVO_CORTO()[OUTBOX?.motivo?.()] || '') : '';
  b.hidden = !n; b.textContent = n ? tr(`Pending (${n}) to send`, `Pendiente (${n}) por enviar`) + (mot ? ' · ' + mot : '') : ''; b.title = n ? tr(`Pending to send (${n}), retrying on their own`, `Pendiente de enviar (${n}), reintentando solos`) : '';
  if (n) b.setAttribute('aria-label', tr(`${n} ${n === 1 ? 'change' : 'changes'} pending to send from this phone, retrying on their own. Tap to retry now.`, `${n} ${n === 1 ? 'cambio pendiente' : 'cambios pendientes'} de enviar desde este teléfono, se reintenta solo. Toca para reintentar ya.`)); else b.removeAttribute('aria-label');
  const av = $('#toast'); if (!n && av?.dataset.cola && !av.hidden) av.hidden = true; // el aviso «Pendiente de enviar» no sobrevive a la cola vacía
  pintarRed();
}
const pendienteTxt = () => tr(`Pending to send (${PEND}). It goes out on its own when you have signal.`, `Pendiente de enviar (${PEND}). Se envía solo cuando haya señal.`);
// «Servidor» de la demo: aplica a la memoria de esta pestaña lo que la cola va enviando, para ver el vaciado sin backend.
const DEMO_CRED = [];
// D-N3: la fila del slot tal como estaba antes de la escritura optimista (la demo la guarda en rpcCola; el servidor real nunca ve lo local).
const ANTES_DEMO = new Map();
function sbDemo() {
  const fila = (t, f, llave) => { const k = llave || ['id']; const prev = E[t].find(r => k.every(c => r[c] === f[c])); const nueva = { ...(prev || {}), ...f }; if (prev && 'editado' in prev && JSON.stringify(prev) !== JSON.stringify(nueva)) { nueva.editado = new Date().toISOString(); nueva.editado_por = YO; } if (JSON.stringify(prev) !== JSON.stringify(nueva)) cambio({ table: t, eventType: 'UPSERT', new: nueva }); return { data: [nueva], error: null, status: 201 }; }; // como private.sello: cada cambio sella `editado`
  // Consulta encadenable como la de supabase-js (eq, is, select, maybeSingle), para que la demo compare `editado` igual que el servidor.
  const cadena = hacer => { const fs = []; let uno = false; const b = { eq(c, v) { fs.push([c, v]); return b; }, is(c, v) { fs.push([c, v]); return b; }, select() { return b; }, maybeSingle() { uno = true; return b; }, then(ok, mal) { return Promise.resolve().then(() => hacer(fs, uno)).then(ok, mal); } }; return b; };
  const coincide = (r, fs) => fs.every(([c, v]) => (r[c] ?? null) === v || (c === 'editado' && v != null && Date.parse(r[c]) === Date.parse(v)));
  const RPC = {
    // La demo decide con la MISMA regla que el servidor (elegir_slot de r9_k + r9_u): en una comida que se decide entre los dos hacen falta
    // los acuerdos vigentes y los dos votos enviados; con resultado se elige solo ese lugar (o, en empate, lo elige quien tiene el turno);
    // sin resultado solo se acepta un lugar que puso el otro, sin ✕ de nadie. Mismos mensajes que el servidor.
    elegir_slot: ({ p_slot, p_lugar }) => {
      // D-N3: como el servidor, juzga la fila tal como estaba ANTES de la escritura optimista de rpcCola (el servidor no ve lo local).
      // Un rechazo deja la fila como la dejaría releerla del servidor: se deshace lo optimista.
      const previa = ANTES_DEMO.get(p_slot), s = previa || E.slots.find(x => x.id === p_slot); ANTES_DEMO.delete(p_slot);
      const no = m => { if (previa) fila('slots', { id: p_slot, estado: previa.estado, elegido: previa.elegido ?? null, decidido_por: previa.decidido_por ?? null }); return { error: { message: m, code: 'P0001' } }; };
      if (!s) return no('No existe ese slot');
      // vuelta5b (P3): solo para pruebas en la demo (window.__it27.carreraDemo = { slot: lugar }): la otra persona ya decidió ese lugar un instante antes.
      // El rechazo deja la fila como la dejaría releerla del servidor (decidida por la otra persona), no como estaba antes.
      const car = window.__it27?.carreraDemo?.[p_slot];
      if (car) { ANTES_DEMO.delete(p_slot); fila('slots', { id: p_slot, estado: 'elegido', elegido: car, decidido_por: null }); return { error: { message: 'Este slot ya está decidido: hay que reabrirlo entre los dos', code: 'P0001' } }; }
      const SL = previa ? E.slots.map(x => x.id === p_slot ? previa : x) : E.slots; // el turno de un empate también se cuenta sin lo optimista
      if (s.estado && s.estado !== 'abierto') return no('Este slot ya está decidido: hay que reabrirlo entre los dos');
      // vuelta5b (D-R2): como el servidor (private.lugar_cerrado), un lugar cerrado ese día no se decide ni se acepta; la misma función abre() de la guarda del clic.
      { const lc = L(p_lugar); if (lc?.id && abre(lc, s.d, s.h || MOMENTO_H[s.momento]) === false) return no('Ese lugar está cerrado ese día: no se puede decidir'); }
      let por = null;
      if (esAncla(s, SL)) {
        if (!reglasVotoAceptadas(E.acuerdos)) return no('Faltan las reglas aceptadas por los dos');
        const env = ENV(), vv = VOT(), turno = turnoEmpate(SL, primerTurnoAcordado(E.acuerdos));
        if (env !== undefined && estadoEnvio(env, s.id, YO) === 'sin_enviar') return no('Envía tu voto de esta ronda antes de decidir');
        if (vv.some(v => v.slot_id === s.id && v.lugar_id === p_lugar && v.valor === 'veto')) return no('Ese lugar tiene un veto');
        if (env !== undefined && estadoEnvio(env, s.id, YO) !== 'ambos') return no('Faltan los dos votos enviados');
        // vuelta5b: la misma función de resultado que la pantalla y el manejador (todas las candidatas, como el servidor; un cerrado también cuenta aquí).
        const DD = decisionComida(s, E.candidatas, vv, turno, YO), r = DD.r;
        if (r.tipo === 'elegida') { if (r.lugar_id !== p_lugar) return no('El resultado del voto es otro lugar'); }
        else if (r.tipo === 'empate') { if (r.decide !== YO) return no('Este empate lo decide el otro'); if (!r.opciones.includes(p_lugar)) return no('Ese lugar no está entre los empatados'); por = YO; }
        else if (!DD.aceptar.includes(p_lugar)) return no(r.tipo === 'sin_decision' && r.motivo === 'primer_turno' ? 'Falta acordar quién elige primero en un empate' : 'El voto todavía no da un resultado: solo se acepta un lugar que puso el otro');
      }
      fila('slots', { id: p_slot, estado: 'elegido', elegido: p_lugar, decidido_por: por, decidido_en: new Date().toISOString() }); return { data: { estado: 'elegido' } };
    },
    // vuelta6b (P2-N1): igual que reabrir_slot del servidor. Un slot abierto solo se reabre con los dos votos enviados y si lo que da el voto es un lugar cerrado ese día
    // (coincidencia en un cerrado, o todos los empatados cerrados: decisionComida().callejon, la misma regla que pinta la tarjeta); con p_quiero false se retira la firma propia.
    reabrir_slot: ({ p_slot, p_quiero }) => {
      const previa = ANTES_DEMO.get(p_slot), s = previa || E.slots.find(x => x.id === p_slot); ANTES_DEMO.delete(p_slot);
      const no = m => { if (previa) fila('slots', { id: p_slot, desbloqueo: previa.desbloqueo || {} }); return { error: { message: m, code: 'P0001' } }; };
      // vuelta10a (D-S6): retirar la firma propia (p_quiero false) no pasa por estas comprobaciones: se puede hacer siempre.
      if (s && s.estado === 'abierto' && p_quiero !== false) {
        const env = ENV(), cerr = id => { const l = L(id); return !!l?.id && abre(l, s.d, s.h || MOMENTO_H[s.momento]) === false; };
        if (env !== undefined && estadoEnvio(env, s.id, YO) !== 'ambos') return no('Solo se vuelve a votar con los dos votos enviados');
        const DD = decisionComida(s, E.candidatas, votosVisibles(VOT(), s.id, YO, env), turnoEmpate(E.slots, primerTurnoAcordado(E.acuerdos)), YO, cerr);
        if ((DD.r.tipo === 'elegida' || DD.r.tipo === 'empate') && !DD.callejon) return no('El voto ya da un resultado: hay que decidirlo');
      } else if (s && s.estado !== 'abierto' && !['elegido', 'reservado'].includes(s.estado)) return no('Solo se reabre lo elegido o reservado');
      const d = { ...(s?.desbloqueo || {}), [YO]: p_quiero !== false }; const ambos = d.osv && d.lau;
      fila('slots', ambos ? { id: p_slot, desbloqueo: {}, estado: 'abierto', elegido: null, decidido_por: null, ronda: rondaDe(s) + 1 } : { id: p_slot, desbloqueo: d }); return { data: { estado: ambos ? 'abierto' : 'esperando' } };
    },
    reservar_slot: ({ p_slot, p_hora, p_pax, p_conf, p_nombre }) => { fila('slots', { id: p_slot, estado: 'reservado', reserva_hora: p_hora, reserva_pax: p_pax, reserva_conf: p_conf, reserva_nombre: p_nombre }); return { data: { estado: 'reservado' } }; },
    acordar_primer_turno: ({ p_quien, p_acepto }) => { const e = E.acuerdos.find(x => x.id === 'empate') || {}; const mio = p_acepto === false ? (e['primer_turno_' + YO] === p_quien ? null : e['primer_turno_' + YO] ?? null) : p_quien; const o = e['primer_turno_' + OTRO()] ?? null; fila('acuerdos', { id: 'empate', ['primer_turno_' + YO]: mio, primer_turno: mio && mio === o ? mio : null }); return { data: { ok: true } }; },
    aprobar_acuerdo: ({ p_id, p_version, p_acepto }) => { const a = E.acuerdos.find(x => x.id === p_id); if (a && (a.version ?? 1) !== p_version) return { error: { code: '40001', message: 'El acuerdo cambió' } }; fila('acuerdos', { id: p_id, [YO]: !!p_acepto }); return { data: { ok: true } }; },
    resolver_por_confirmar: ({ p_id, p_decision, p_datos }) => { const x = E.por_confirmar.find(r => r.id === p_id); if (p_decision === 'confirmar' && x?.tipo === 'cambio') { const n = x.propuesta?.despues || {}; fila(x.ref_tabla, x.ref_tabla === 'traslados' ? { id: x.ref_id, d: n.d, sale: n.h, ...(n.llega ? { llega: n.llega } : {}) } : { id: x.ref_id, d: n.d, h: n.h }); } if (p_decision === 'confirmar' && x?.tipo === 'pago') fila('pagos', { id: 'pc-' + p_id, fecha: x.creado, ...(p_datos || x.propuesta), monto_eur: (p_datos || x.propuesta).moneda === BASE ? (p_datos || x.propuesta).monto : null, pagado_por: x.rol, fuente: 'por_confirmar' }); if (p_decision === 'confirmar' && x?.tipo === 'reserva') { const f = p_datos || x.propuesta; fila(f.tabla, { id: 'pc-' + p_id, ...f.fila }); } fila('por_confirmar', { id: p_id, estado: p_decision === 'confirmar' ? 'confirmado' : 'descartado' }); return { data: p_decision }; },
    mis_credenciales: () => ({ data: DEMO_CRED.filter(c => !c.revocada) }),
    emitir_credencial: ({ p_alcance }) => { const s = 'demo-' + Math.random().toString(36).slice(2, 14); DEMO_CRED.forEach(c => { if (c.alcance === p_alcance) c.revocada = new Date().toISOString(); }); DEMO_CRED.push({ alcance: p_alcance, pista: s.slice(-4), creada: new Date().toISOString() }); return { data: s }; },
    borrar_mi_cuenta: ({ p_confirmar }) => /^(borrar|delete)$/i.test(String(p_confirmar || '').trim()) ? { data: { cuenta: true, demo: true } } : { error: { code: 'P0001', message: 'Falta la confirmación' } },
    revocar_credencial: ({ p_alcance }) => { DEMO_CRED.forEach(c => { if (c.alcance === p_alcance) c.revocada = new Date().toISOString(); }); return { data: 1 }; },
  };
  // v53 (OFF-04): la cola ya no se fía de navigator.onLine; para que la demo siga simulando «sin red», sus escrituras fallan como falla la red.
  const sinRed = () => typeof navigator !== 'undefined' && navigator.onLine === false, CAIDO = () => ({ data: null, error: { name: 'TypeError', message: 'Failed to fetch (demo sin red)' } });
  const escritura = hacer => cadena((fs, uno) => sinRed() ? CAIDO() : hacer(fs, uno));
  return { rpc: (n, a) => Promise.resolve(sinRed() ? CAIDO() : RPC[n] ? RPC[n](a || {}) : { error: { message: 'sin función ' + n } }), from: t => ({
    insert: f => { if (sinRed()) return Promise.resolve(CAIDO()); const k = LLAVES[t] || ['id']; if (E[t].some(r => k.every(c => r[c] === f[c]))) return Promise.resolve({ error: { code: '23505', message: 'duplicate key' } }); return Promise.resolve(fila(t, f, k)); },
    upsert: (f, o) => escritura(() => fila(t, f, o?.onConflict?.split(','))),
    update: resto => escritura(fs => { const [c, v] = fs[0]; if (fs.length > 1 && !E[t].some(r => coincide(r, fs))) return { data: [], error: null, status: 200 }; return fila(t, { ...resto, [c]: v }, [c]); }),
    select: () => cadena((fs, uno) => { const xs = E[t].filter(r => coincide(r, fs)); return { data: uno ? (xs[0] ?? null) : xs, error: null }; }),
    delete: () => ({ match: m => { if (sinRed()) return Promise.resolve(CAIDO()); quitarLocal(t, m); guardarCache(); pintar(); return Promise.resolve({ error: null, status: 204 }); } }),
  }) };
}
// Lo que sigue en la cola se vuelve a poner encima de lo que se acaba de leer del servidor.
async function aplicarPendientes() {
  if (!OUTBOX || !E) return;
  let lista = []; try { lista = await OUTBOX.lista(); } catch { return; }
  EN_COLA.clear(); for (const e of lista) if (e.modo !== 'rpc' && e.fila?.id !== undefined) EN_COLA.add(e.tabla + ':' + e.fila.id);
  for (const e of lista) {
    if (!E[e.tabla] || e.modo === 'rpc') continue;
    if (e.modo === 'delete') { quitarLocal(e.tabla, e.fila); continue; }
    const llave = e.onConflict ? e.onConflict.split(',') : ['id'], prev = E[e.tabla].find(r => llave.every(k => r[k] === e.fila[k]));
    poner(e.tabla, { ...(prev || {}), ...e.fila });
  }
}
const CID_FALLIDOS = new Set();
const CID_DESCARTADOS = new Set(); // v53 (OFF-01): cambios que no se aplicaron porque la fila ya no existe (se anotan ANTES de quitarlos de la cola)
// Un cambio que el servidor rechaza para siempre (permiso, dato inválido) no se queda en la cola: se avisa una vez y se vuelve a lo que dice el servidor.
let MANEJANDO = false;
async function manejarFallidos() {
  if (!OUTBOX || MANEJANDO) return; MANEJANDO = true;
  try { await manejarFallidos2(); } finally { MANEJANDO = false; revisarEstadoAs(); }
}
// [9a · A6c] El aviso general de la cola dice el motivo con texto de persona: lo conocido por su texto; lo demás, una frase general sin nombres de tablas ni de políticas. El crudo solo va a la consola.
// Explicar un rechazo nunca puede impedir sacarlo de la cola: si el texto no se puede clasificar, vale la frase general.
function motivoRechazo(m) { try { return textoRechazoAs(m || ''); } catch (e) { registrarError(e, 'rechazo'); return tr('the server did not accept it', 'el servidor no lo aceptó'); } }
function motivoCola(m) { try { if (!codigoRechazo(m)) console.info('rechazo del servidor (texto crudo):', m); } catch { } return motivoRechazo(m); }
// Un cambio rechazado no se pierde: lo que escribió la persona (una actividad, un gasto…) se queda en el teléfono, se dice cuál fue y por qué, y ella lo corrige,
// lo intenta otra vez o lo descarta. Lo que no tiene formulario (votos, acuerdos, decisiones) se avisa una vez y se vuelve a lo que dice el servidor.
const CON_FORMULARIO = new Set(['plan', 'tareas', 'pagos', 'traslados', 'hoteles', 'lugares', 'perfil']);
const seConserva = e => CON_FORMULARIO.has(e.tabla) && (e.modo === 'upsert' || e.modo === 'update' || e.modo === 'insert');
var SIN_GUARDAR = 0; const FALLO_VISTO = new Set(); // cuántos hay rechazados, y cuáles ya se avisaron en esta sesión
async function cuentaSinGuardar() { try { SIN_GUARDAR = (await OUTBOX.fallidos()).filter(seConserva).length; } catch { } pintarPendientes(PEND); }
async function manejarFallidos2() {
  const fs = (await OUTBOX.fallidos()).filter(e => !FALLO_VISTO.has(e.cid)); if (!fs.length) return cuentaSinGuardar();
  fs.forEach(e => { FALLO_VISTO.add(e.cid); CID_FALLIDOS.add(e.cid); if (e.fila?.id !== undefined) FALLO_FILA.set(e.tabla + ':' + e.fila.id, motivoRechazo(e.fallo)); });
  for (const e of fs) if (!seConserva(e)) await OUTBOX.descartarFallido(e.cid);
  await cuentaSinGuardar();
  for (const t of new Set(fs.map(e => TABLA_RPC[e.tabla] || e.tabla))) await recargarTabla(t);
  const msg = (fs.length === 1 ? tr('One change couldn\'t be saved', 'Un cambio no se pudo guardar') : tr(`${fs.length} changes couldn't be saved`, `${fs.length} cambios no se pudieron guardar`)) + ': ' + motivoCola(fs[0].fallo || '');
  if (fs.some(e => /ronda cerrada/i.test(e.fallo || ''))) { await recargarTabla('votos'); await recargarTabla('votos_enviados'); }
  const queda = fs.find(seConserva);
  if ($('#dlg').open) toast(msg); else if (queda) dialogoFallido(queda); else alerta(msg); // no pisa un formulario que se está llenando
}
// ---------- un cambio que el servidor no aceptó ----------
let CORRIGE = null; // el cambio rechazado que se está corrigiendo en el formulario abierto: lo que el formulario no vuelva a mandar se toma de aquí
$('#dlg')?.addEventListener('close', () => { CORRIGE = null; });
const QUE_ES = { plan: ['Activity', 'Actividad'], tareas: ['Task', 'Tarea'], pagos: ['Payment', 'Pago'], traslados: ['Transfer', 'Traslado'], hoteles: ['Lodging', 'Hospedaje'], lugares: ['Place', 'Lugar'], perfil: ['Your profile', 'Tu perfil'] };
const formDe = t => ({ plan: formPlan, tareas: formTarea, pagos: formPago, traslados: formTraslado, hoteles: formHotel })[t];
// El formulario sigue abierto y la base no aceptó lo último: lo siguiente que se mande corrige ese cambio, no crea otro. Si se cierra, el cambio se queda en la franja.
async function corrigeEnForm(tabla, id) { const e = (await OUTBOX?.fallidos() || []).filter(x => x.tabla === tabla && x.fila?.id === id).pop(); if (e) CORRIGE = { cid: e.cid, tabla, fila: e.fila }; }
async function revisarSinGuardar() { const e = OUTBOX && (await OUTBOX.fallidos()).find(seConserva); if (e) dialogoFallido(e); }
function dialogoFallido(e) {
  const id = e.fila.id, actual = id === undefined ? null : (E[e.tabla] || []).find(r => r.id === id), x = { ...(actual || {}), ...e.fila }, quitar = !!e.fila.borrado;
  const nom = x.txt || x.nombre || x.comercio || (x.de && x.a ? `${x.de} → ${x.a}` : '') || (+x.monto ? dinero(+x.monto, x.moneda) : '');
  const cambios = quitar || e.tabla === 'perfil' ? [] : entradasVisibles(e.fila).filter(([k, v]) => CAMPO_TXT[k] && (actual ? !igualValor(v, actual[k]) : v !== null && v !== '' && v !== false));
  const corrige = !quitar && formDe(e.tabla) && Object.keys(e.fila).some(k => !['id', 'hecho', 'estado', 'reservado'].includes(k));
  const f = $('#dlg-f'); f.innerHTML = `<h3>${tr('This change was not saved', 'Este cambio no se guardó')}</h3><p><b>${esc(tr(...QUE_ES[e.tabla]))}${nom ? ': ' + esc(corto(nom, 80)) : ''}</b>${quitar ? '. ' + tr('You wanted to remove it.', 'Querías quitarlo.') : ''}</p>
    ${cambios.length ? `<p>${tr('What you wrote:', 'Lo que escribiste:')}</p><ul class="ola1-mios">${cambios.map(([k, v]) => `<li>${esc(campoTxt(k))}: <b>${esc(valorTxt(k, v))}</b></li>`).join('')}</ul>` : ''}
    <p role="alert">${tr('Reason', 'Motivo')}: ${esc(motivoCola(e.fallo).replace(/\.$/, ''))}.</p><p class="tenue">${tr('It is still on this phone until you decide.', 'Sigue en este teléfono hasta que decidas.')}</p>
    <div class="dos"><button type="button" data-fallo="descartar">${tr('Discard', 'Descartar')}</button><button type="button" class="prim" data-fallo="${corrige ? 'corregir">' + tr('Fix it', 'Corregir') : 'otra">' + tr('Try again', 'Intentar otra vez')}</button></div><button class="liga" value="no">${tr('Decide later', 'Decidir después')}</button>`;
  const d = abrirDlg(); d.setAttribute('aria-labelledby', 'dlg-t'); d.removeAttribute('aria-label'); f.querySelector('h3').id = 'dlg-t'; f.querySelector('.prim').focus({ preventScroll: true });
  f.querySelectorAll('[data-fallo]').forEach(b => { b.onclick = async () => {
    const que = b.dataset.fallo;
    if (que === 'corregir') { formDe(e.tabla)(x); f.querySelector('.dlg-cab .peligro')?.remove(); fotoForm(e.tabla, actual || {}); CORRIGE = { cid: e.cid, tabla: e.tabla, fila: e.fila }; return; }
    d.close(); if (que === 'otra') { await OUTBOX.reintentarFallido(e.cid); FALLO_VISTO.delete(e.cid); CID_FALLIDOS.delete(e.cid); await vaciarYa(); } else { await OUTBOX.descartarFallido(e.cid); toast(tr('Discarded.', 'Descartado.')); }
    await cuentaSinGuardar(); if (sb) await recargarTabla(e.tabla);
  }; });
}
// Una lectura mínima: ¿contesta el servidor ahora mismo? (No cambia el estado: lo decide quien llama.)
async function servidorContesta() { if (!sb) return false; try { const r = await conTope(sb.from('miembros').select('rol', { head: true }).limit(1)).then(x => x, e => ({ error: e })); return !r.error; } catch { return false; } }
// Envía la cola (varias vueltas por si algo entró mientras tanto) y deja marcado si la red cayó. Una falla de fetch también cuenta como sin señal.
async function vaciarYa() {
  if (!OUTBOX) return { enviados: 0, fallidos: 0, pendientes: 0, detenido: false };
  const destino = sb || SBDEMO;
  let r = await OUTBOX.vaciar(destino);
  for (let i = 0; i < 2 && !r.detenido && (await OUTBOX.pendientes()) > 0; i++) r = await OUTBOX.vaciar(destino);
  // La cola se detiene también por un rechazo reintentable (5xx, sesión por renovar), con el servidor contestando: ahí NO es falta de conexión.
  if (r.detenido && r.pendientes) { marcarRed(!(await servidorContesta())); if (r.motivo === 'sesion') { SESION_RECHAZADA = true; pintarRed(); } } else if (r.enviados) marcarRed(false);
  await manejarFallidos(); manejarConflictos();
  return r;
}
// Termina el envío de UNA entrada y dice si llegó: true, false (sigue pendiente) o 'fallo' (el servidor la rechazó y ya se avisó).
async function terminar(cid, tabla, fila) {
  await vaciarYa();
  let pend = (await OUTBOX.lista()).some(e => e.cid === cid);
  if (pend && !RED_CAIDA) { await vaciarYa(); pend = (await OUTBOX.lista()).some(e => e.cid === cid); } // v53 (OFF-04): no se le cree a navigator.onLine
  if (CID_FALLIDOS.has(cid) || CID_DESCARTADOS.has(cid) || (await OUTBOX.fallidos()).some(e => e.cid === cid)) { await manejarFallidos(); return 'fallo'; }
  if ((await OUTBOX.conflictos()).some(e => e.cid === cid)) { manejarConflictos(); return 'conflicto'; } // LED-004: no se guardó; la persona decide en el aviso
  if (CID_DESCARTADOS.has(cid)) return 'fallo'; // v53 (OFF-01): se descartó mientras tanto (la fila ya no existe): NO se guardó
  if (pend) return false;
  if (!DEMO && (tabla === 'votos' || tabla === 'votos_enviados')) recargarVotos(fila.slot_id);
  return true;
}
// ---------- edición simultánea (LED-004) ----------
// La fila que devolvió el servidor al guardar trae su `editado` nuevo: se pone ya, sin esperar al tiempo real, y lo que sigue en cola va encima.
function alGuardarServidor(e, datos, fusion) {
  if (!datos?.length || !E[e.tabla] || e.modo === 'rpc' || e.modo === 'delete') return;
  for (const f of datos) if (f && f.id !== undefined) poner(e.tabla, { ...(E[e.tabla].find(r => r.id === f.id) || {}), ...f });
  aplicarPendientes().then(() => { guardarCache(); pintar(); }, () => { });
  const quien = fusion?.servidor?.editado_por;
  if (quien && quien !== YO && (quien === 'osv' || quien === 'lau')) AVISO_FUSION = Date.now();
  if (quien && quien !== YO && (quien === 'osv' || quien === 'lau')) toast(tr(`Saved. ${nombre(quien)} had changed other details of this at the same time; both changes are kept.`, `Guardado. ${nombre(quien)} había cambiado otros datos de esto al mismo tiempo; se conservan los cambios de los dos.`));
}
const CAMPO_TXT = { h: ['Time', 'Hora'], d: ['Day', 'Día'], txt: ['What', 'Qué'], lugar: ['Where', 'Dónde'], dur_min: ['Minutes', 'Minutos'], quien: ['Who', 'Quién'], boleto_obligatorio: ['Needs a ticket', 'Necesita entrada'], compra_antes: ['Buy before', 'Comprar antes de'], reservado: ['Booked', 'Reservado'], cancelada: ['Booking cancelled', 'Reserva cancelada'], nota: ['Note', 'Nota'], alerta: ['Alert', 'Aviso'], borrado: ['Removed', 'Quitado'], nombre: ['Name', 'Nombre'], direccion: ['Address', 'Dirección'], ciudad: ['City', 'Ciudad'], desde: ['From', 'Desde'], hasta: ['Until', 'Hasta'], checkin: ['Check-in', 'Entrada'], checkout: ['Check-out', 'Salida'], confirmacion: ['Confirmation', 'Confirmación'], costo_eur: [`Cost (${BASE})`, `Costo (${BASE})`], pagado_por: ['Paid by', 'Pagó'], monto: ['Amount', 'Monto'], moneda: ['Currency', 'Moneda'], comercio: ['Merchant', 'Comercio'], reparto: ['Split', 'Reparto'], fecha: ['Date', 'Fecha'], hecho: ['Done', 'Hecho'], dueno: ['Owner', 'Responsable'], sale: ['Departs', 'Sale'], llega: ['Arrives', 'Llega'], de: ['From', 'De'], a: ['To', 'A'], medio: ['Transport', 'Medio'], boleto: ['Ticket', 'Boleto'], previo: ['Paid before the trip', 'Pagado antes del viaje'], propuesta_por: ['Proposed by', 'Propuesto por'], lat: ['Location', 'Ubicación'], lng: ['Location', 'Ubicación'], ...PAQUETE.campos };
const campoTxt = k => CAMPO_TXT[k] ? tr(...CAMPO_TXT[k]) : tr('Another detail', 'Otro dato');
function valorTxt(k, v) {
  if (v === null || v === undefined || v === '') return tr('(empty)', '(vacío)');
  if (k === 'borrado') return v ? tr('Removed', 'Quitado') : tr('Not removed', 'Sin quitar');
  if (typeof v === 'boolean') return v ? tr('Yes', 'Sí') : tr('No', 'No');
  if (v === 'osv' || v === 'lau') return nombre(v);
  if (PAQUETE.valores?.[v]) return tr(...PAQUETE.valores[v]);
  if (v === 'ambos') return tr('Both', 'Los dos');
  if (k === 'd' && Number.isFinite(+v)) return diaMes(+v);
  return corto(typeof v === 'object' ? JSON.stringify(v) : String(v));
}
let DECIDIENDO = false; const POSPUESTOS = new Set(); // choques que la persona dejó para después: vuelven al tocar «Pendiente»
document.addEventListener('click', e => { if (e.target.closest?.('#pendientes')) POSPUESTOS.clear(); }, true);
async function manejarConflictos() {
  if (!OUTBOX || DECIDIENDO || $('#dlg')?.open) return;
  DECIDIENDO = true; let cs = [];
  try { cs = (await OUTBOX.conflictos()).filter(c => !POSPUESTOS.has(c.cid)); } catch { }
  if (!cs.length || $('#dlg').open) { DECIDIENDO = false; return; }
  dialogoConflicto(cs[0]);
}
function dialogoConflicto(e) {
  const c = e.conflicto, sv = c.servidor || {}, quien = (sv.editado_por === 'osv' || sv.editado_por === 'lau') && sv.editado_por !== YO ? sv.editado_por : OTRO(), N = esc(nombre(quien));
  const loMio = { ...c.enviar, ...Object.fromEntries(c.choques.map(x => [x.campo, x.mio])) };
  const que = esc(corto(sv.txt || sv.nombre || sv.comercio || (sv.de && sv.a ? `${sv.de} → ${sv.a}` : '') || e.fila.txt || e.fila.nombre || e.fila.comercio || ''));
  const lista = o => `<ul class="ola1-mios">${entradasVisibles(o).map(([k, v]) => `<li>${esc(campoTxt(k))}: <b>${esc(valorTxt(k, v))}</b></li>`).join('')}</ul>`;
  // H4: un renglón por campo visible; los internos (monto en EUR, tipo de cambio) y la longitud del mapa siguen a su campo dueño.
  const visibles = choquesVisibles(c.choques), par = (x, l) => x.campo === 'lat' && c.choques.some(y => y.campo === 'lng') ? `${x[l]}, ${c.choques.find(y => y.campo === 'lng')[l]}` : x[l];
  let resuelto = false;
  const fin = async fila => { resuelto = true; await OUTBOX.resolverConflicto(e.cid, fila); await vaciarYa(); if (sb) await recargarTabla(e.tabla); else pintar(); return true; };
  if (c.tipo === 'no_existe') {
    CID_DESCARTADOS.add(e.cid); // v53 (OFF-01): antes de quitarlo de la cola, para que quien espera el resultado nunca diga «Guardado»
    OUTBOX.resolverConflicto(e.cid, null).then(() => pintar());
    const det = entradasVisibles(loMio).map(([k, v]) => `${campoTxt(k)}: ${valorTxt(k, v)}`).join(', ') || e.fila.txt || ''; // la lista sale de lo que se mandó (antes iba vacía: «: .»)
    alerta(tr(`Something you edited no longer exists, so this change couldn't be applied${det ? ': ' + det : ''}.`, `Algo que editaste ya no existe, así que este cambio no se pudo aplicar${det ? ': ' + det : ''}.`));
    DECIDIENDO = false; return;
  }
  if (c.tipo === 'borrado') {
    dialogo(`<h3>${tr(`${N} removed this`, `${N} quitó esto`)}</h3><div class="ola1-choque" role="alert"><p>${que ? `«${que}». ` : ''}${tr(`You changed it while ${N} was removing it. Nothing was saved yet.`, `Lo cambiaste mientras ${N} lo quitaba. Todavía no se guardó nada.`)}</p>
      <p>${tr('Your changes:', 'Tus cambios:')}</p>${lista(loMio)}
      <fieldset class="ola1-elige"><legend>${tr('What should happen?', '¿Qué hacemos?')}</legend>
      <label class="ola1-op"><input type="radio" name="decision" value="restaurar" required> ${tr('Restore it with my changes', 'Restaurarlo con mis cambios')}</label>
      <label class="ola1-op"><input type="radio" name="decision" value="dejar"> ${tr('Leave it removed', 'Dejarlo quitado')}</label></fieldset></div>`,
      f => fin(f.decision === 'restaurar' ? { id: e.fila.id, ...loMio, borrado: null } : null));
  } else {
    dialogo(`<h3>${tr(`${N} also changed this`, `${N} también cambió esto`)}</h3><div class="ola1-choque" role="alert"><p>${que ? `«${que}». ` : ''}${tr('You both changed the same detail. Choose which one stays; nothing is saved until you choose.', 'Los dos cambiaron el mismo dato. Elige cuál se queda; no se guarda nada hasta que elijas.')}</p>
      ${visibles.map((x, i) => `<fieldset class="ola1-elige"><legend>${esc(campoTxt(x.campo))}</legend>
      <label class="ola1-op"><input type="radio" name="c${i}" value="mio" required> ${tr('Mine', 'El mío')}: <b>${esc(valorTxt(x.campo, par(x, 'mio')))}</b></label>
      <label class="ola1-op"><input type="radio" name="c${i}" value="suyo"> ${tr(`${N}'s`, `El de ${N}`)}: <b>${esc(valorTxt(x.campo, par(x, 'suyo')))}</b></label></fieldset>`).join('')}
      ${Object.keys(c.enviar).length ? `<p>${tr(`Your other changes don't clash and are kept:`, 'Tus otros cambios no chocan y se conservan:')}</p>${lista(c.enviar)}` : ''}</div>`,
      f => fin({ id: e.fila.id, ...c.enviar, ...Object.fromEntries(c.choques.filter(x => { const i = visibles.findIndex(v => v.campo === campoDueno(x.campo)); return (i < 0 ? 'mio' : f['c' + i]) === 'mio'; }).map(x => [x.campo, x.mio])) }));
  }
  $('#dlg').addEventListener('close', () => { DECIDIENDO = false; if (!resuelto) { POSPUESTOS.add(e.cid); toast(tr('A change is waiting for your decision. Tap «Pending» to decide.', 'Un cambio espera tu decisión. Toca «Pendiente» para decidir.')); } else setTimeout(manejarConflictos, 50); }, { once: true });
}
// Al cerrar cualquier formulario se mira si quedó un choque esperando (no se abre encima de lo que se está llenando).
$('#dlg')?.addEventListener('close', () => setTimeout(() => { if (!DECIDIENDO) manejarConflictos(); }, 80));
var AVISO_FUSION = 0; // (var: guardado puede correr antes de llegar a esta línea)
// Toast de resultado: «Guardado» solo si llegó de verdad; si no, «Pendiente de enviar (N)».
async function guardado(r, okTxt, deshacer) {
  if (!r) return false;
  const env = r.enviado ? await Promise.race([r.enviado, new Promise(res => setTimeout(res, 3500, false))]) : true; // el camino directo ya esperó la escritura
  if (env === 'fallo' || env === 'conflicto') return false;
  // v53 (OFF-08): si el aviso de fusión («Guardado. … se conservan los cambios de los dos») acaba de salir, no se tapa con otro «Guardado».
  if (env) { if (Date.now() - AVISO_FUSION > 2500) toast(okTxt, deshacer); } else { try { PEND = await OUTBOX.pendientes(); } catch { } toast(pendienteTxt()); $('#toast').dataset.cola = '1'; }
  return !!env;
}

// Cómo terminó una escritura, sin dejar de esperar más de 3,5 s: true (confirmada), false (pendiente en la cola), 'fallo' o 'conflicto'.
const resultadoEnvio = r => r?.enviado ? Promise.race([r.enviado, new Promise(res => setTimeout(res, 3500, false))]) : Promise.resolve(true);
// Ola 2 (flujo 7): confirma un guardado de formulario con el mismo mecanismo que pago y hotel: «Guardado» solo si el servidor confirmó, «Pendiente» si no.
const confirmaGuardado = (w, en, es) => { if (w) guardado(w, tr(en, es)); return w; };
const NO_COLA = new Set(['posiciones']);
// Lo que el formulario de edición leyó al abrirse. Si mientras estaba abierto llegó un cambio del otro, la comparación se hace contra esta foto: así se
// fusiona o se pregunta, en vez de pisar con los valores viejos del formulario. Vale para una sola escritura y se olvida al cerrar el diálogo.
let FOTO = null;
const fotoForm = (tabla, fila) => { FOTO = fila?.id !== undefined ? { tabla, fila } : null; };
const fotoDe = (tabla, fila) => { const f = FOTO; if (!f || f.tabla !== tabla || f.fila.id !== fila.id) return null; FOTO = null; return f.fila; };
$('#dlg')?.addEventListener('close', () => { const f = FOTO; setTimeout(() => { if (FOTO === f) FOTO = null; }, 3000); });
const DEVOLVER = new Set(['plan', 'traslados', 'hoteles', 'pagos', 'tareas', 'lugares']); // al crearlas se pide la fila guardada: trae el `editado` que sella el servidor // la ubicación no se guarda para después: es privada y caduca a las 2 h
// Escribir SIEMPRE encola (IndexedDB) y se ve en pantalla de inmediato; el envío es en segundo plano. Devuelve [fila] con `.enviado` (promesa), o null si ni la cola pudo guardarlo.
async function escribe(tabla, fila, onConflict, opc = {}) {
  // Integrador: si el perfil no se pudo leer y no hay copia, el formulario está vacío por error; guardarlo escribiría encima de lo real.
  if (tabla === 'perfil' && sinCopiaDe(['perfil'], FALLAS, CARGADAS).length) { toast(tr("Your profile couldn't be loaded, so nothing was saved: saving now would overwrite what you had. Try again when it loads.", 'No se pudo cargar tu perfil, así que no se guardó nada: guardar ahora escribiría encima de lo que tenías. Intenta de nuevo cuando cargue.')); return false; }
  const t0 = performance.now(); // F01: el aviso de quien escribe llega después de este instante (aunque no espere a escribe)
  if (!OUTBOX || NO_COLA.has(tabla)) return escribeDirecto(tabla, fila, onConflict, opc);
  const corr = CORRIGE && CORRIGE.tabla === tabla && !onConflict && !('borrado' in fila) && (fila.id === undefined || fila.id === CORRIGE.fila.id) ? CORRIGE : null; if (corr) fila = { ...corr.fila, ...fila };
  const llave = onConflict ? onConflict.split(',') : ['id'];
  const previa = (fila.id !== undefined || onConflict) ? (E[tabla] || []).find(r => llave.every(k => r[k] === fila[k])) : null;
  const existe = !onConflict && fila.id !== undefined && (E[tabla] || []).some(r => r.id === fila.id);
  if (!onConflict && fila.id === undefined) fila = { ...fila, id: uuid() }; // el mismo id en cada reintento: nunca duplica
  const nueva = { ...(previa || {}), ...fila };
  const base = existe ? baseDe(fotoDe(tabla, fila) || previa, fila) : null; // LED-004: el `editado` y los valores leídos, ANTES de pintar el cambio; viajan en la cola
  ESCRITURAS++; cambio({ table: tabla, eventType: 'UPSERT', new: nueva });
  let enc; if (fila.id !== undefined) EN_COLA.add(tabla + ':' + fila.id);
  try { enc = await OUTBOX.encolar(tabla, fila, onConflict || null, { existe, ...(base ? { base } : {}), ...(DEVOLVER.has(tabla) ? { devolver: true } : {}), ...(opc.insertar ? { insertar: true } : {}), ...(opc.ignorar ? { ignorar: true } : {}) }); }
  catch (e) { registrarError(e, 'guardar'); if (previa) poner(tabla, previa); else quitarLocal(tabla, Object.fromEntries(llave.map(k => [k, nueva[k]]))); pintar(); return OUTBOX ? escribeDirecto(tabla, fila, onConflict, opc) : null; }
  if (corr) { await OUTBOX.descartarFallido(corr.cid); await cuentaSinGuardar(); } // la corrección ya está en la cola: la versión rechazada sobra
  const r = [nueva]; Object.defineProperty(r, 'enviado', { value: terminar(enc.cid, tabla, fila) });
  // F01: el resultado sigue siendo verdadero (en la cola) para quien solo mira eso; `estado` dice lo que pasó de verdad y el aviso se completa solo.
  r.estado = 'enviando';
  r.enviado.then(x => { r.estado = ESTADO_ESCR[x] || 'rechazado'; avisoDeEscritura(t0, x); }, () => { r.estado = 'rechazado'; });
  return r;
}
// ---------- F01 / LED-070: el aviso de una escritura dice si quedó guardada, pendiente o rechazada ----------
const ESTADO_ESCR = { true: 'confirmado', false: 'pendiente', conflicto: 'por_decidir', fallo: 'rechazado' };
let TOAST_T = -1, ESPERA_AVISO = null;
// Cuándo se mostró el último aviso (toast() reemplaza su contenido): así se sabe si el aviso es de ESTA escritura.
try { new MutationObserver(() => { TOAST_T = performance.now(); if (ESPERA_AVISO && performance.now() < ESPERA_AVISO.hasta && ESPERA_AVISO.aplica()) ESPERA_AVISO = null; }).observe($('#toast'), { childList: true }); } catch { }
function avisoDeEscritura(t0, x) {
  if (x === true) return; // confirmado por el servidor: el aviso de quien escribió ya es cierto
  const extra = x === false ? tr('Pending: it will be sent when you have signal.', 'Pendiente: se enviará al volver la señal.')
    : x === 'conflicto' ? tr('Not saved yet: it needs your decision.', 'Todavía no se guarda: falta tu decisión.')
    : tr('It couldn\'t be saved.', 'No se pudo guardar.');
  const aplica = () => {
    const t = $('#toast'); if (!t || t.hidden || !(TOAST_T >= t0)) return false;
    const sp = t.querySelector('span'); if (!sp) return true;
    if (/pending|pendiente|couldn|no se pudo|decision|decisión|no connection|sin conexión|sin señal|offline/i.test(sp.textContent)) return true; // ya lo dice
    sp.textContent = sp.textContent.replace(/\s*$/, '') + ' ' + extra; t.setAttribute('role', 'status');
    if (x !== false) t.querySelector('button')?.remove(); // deshacer algo que no se guardó no tiene sentido; en cola sí
    return true;
  };
  if (!aplica()) ESPERA_AVISO = { aplica, hasta: performance.now() + 1500 }; // el aviso de quien escribió puede llegar un instante después
}
// Decisiones por RPC, también por la cola (sin señal se guardan y salen después). `local` pinta el cambio esperado;
// si el servidor lo rechaza, manejarFallidos relee la tabla afectada y avisa. «Ya está decidido» al reintentar = hecho.
const TABLA_RPC = { elegir_slot: 'slots', reabrir_slot: 'slots', reservar_slot: 'slots', aprobar_acuerdo: 'acuerdos', acordar_primer_turno: 'acuerdos', resolver_por_confirmar: 'por_confirmar' };
const RELEER_RPC = { resolver_por_confirmar: ['pagos', 'hoteles', 'traslados', 'plan'] }; // confirmar escribe en otra tabla
const HECHO_RPC = { elegir_slot: 'ya está decidido', reabrir_slot: 'Solo se reabre lo elegido' };
// Rechazos del servidor que tienen explicación propia (no un error genérico).
// vuelta10a (D-S6): los dos rechazos de reabrir_slot tienen su frase en inglés (sin ella saldría el genérico).
const RECHAZO_REABRIR = [[/ya da un resultado/i, 'That vote already gives a result you can decide.', 'Ese voto ya da un resultado que se puede decidir.'], [/dos votos enviados/i, 'Both of you need to send your vote before voting again.', 'Los dos deben enviar su voto antes de volver a votar.']];
function textoRechazo(m, code) { const x = RECHAZO_REABRIR.find(([re]) => re.test(String(m || ''))); return x ? tr(x[1], x[2]) : textoRechazoConocido(m, code); }
// [8a · A6c] El motivo que se dice en la línea «De la app» es de persona, nunca el texto crudo del servidor: lo conocido por su texto; permiso, red o duplicado por su forma; lo demás, una frase general.
function textoRechazoAs(m, code) {
  { const x = RECHAZO_REABRIR.find(([re]) => re.test(String(m || ''))); if (x) return tr(x[1], x[2]); } // Integrador (tanda final y CALIFICACION_22, D-S6b): los dos rechazos de reabrir_slot dicen su frase también cuando llegan por la cola, no el genérico.
  if (codigoRechazo(m, code)) return textoRechazoConocido(m, code);
  const t = String(m || '');
  if (/row-level security|permission denied|not authori[sz]ed|42501|sin permiso|no autorizad|jwt|unauthori[sz]ed/i.test(t)) return tr('you do not have permission to save this', 'no tienes permiso para guardar esto');
  if (/duplicate key|already exists|23505|ya existe/i.test(t)) return tr('it already exists', 'ya existía');
  if (/network|failed to fetch|timeout|timed out|offline|red |conexi/i.test(t)) return tr('the connection failed', 'falló la conexión');
  return tr('the server did not accept it', 'el servidor no lo aceptó');
} // V45-03: por código y en el idioma de la interfaz (reglas.js)
async function rpcCola(fn, args, local) {
  if (!sb && TABLA_RPC[fn] === 'slots' && args?.p_slot) { const f = E.slots.find(x => x.id === args.p_slot); if (f) ANTES_DEMO.set(args.p_slot, { ...f }); }
  ESCRITURAS++; if (local) { local(); guardarCache(); pintar(); }
  const tabla = TABLA_RPC[fn];
  if (!OUTBOX) {
    const c = sb || SBDEMO; if (!c) return null;
    const { data, error } = await c.rpc(fn, args).then(x => x, e => ({ error: e }));
    if (error) { if (sb) await recargarTabla(tabla); else pintar(); alerta(esErrorDeRed(error) ? tr('No connection: that wasn\'t saved. Try again when you have signal.', 'Sin conexión: eso no se guardó. Inténtalo otra vez cuando tengas señal.') : textoRechazo(error.message || error, error.code)); return null; }
    if (sb) await recargarTabla(tabla); return [data];
  }
  let enc; try { enc = await OUTBOX.encolar(fn, args, null, { rpc: true, ...(HECHO_RPC[fn] ? { hechoSi: HECHO_RPC[fn] } : {}) }); }
  catch (e) { registrarError(e, 'guardar'); if (sb) await recargarTabla(tabla); alerta(tr('That wasn\'t saved. Try again.', 'Eso no se guardó. Inténtalo otra vez.')); return null; }
  const r = [args]; Object.defineProperty(r, 'enviado', { value: terminar(enc.cid, fn, args).then(async x => { if (x === true && sb) for (const t of [tabla, ...(RELEER_RPC[fn] || [])]) await recargarTabla(t); return x; }) });
  return r;
}
async function borra(tabla, match) {
  if (!OUTBOX) { if (sb) { const { error } = await sb.from(tabla).delete().match(match); if (error) { alerta(error.message); return null; } } quitarLocal(tabla, match); pintar(); return [match]; }
  ESCRITURAS++; quitarLocal(tabla, match); guardarCache(); pintar();
  let enc; try { enc = await OUTBOX.encolar(tabla, match, null, { borrar: true }); } catch (e) { registrarError(e, 'guardar'); await recargarTabla(tabla); alerta(tr('That wasn\'t saved. Try again.', 'Eso no se guardó. Inténtalo otra vez.')); return null; }
  const r = [match]; Object.defineProperty(r, 'enviado', { value: terminar(enc.cid, tabla, match) });
  return r;
}
// Camino sin cola: lo que no se guarda para después (posiciones) y respaldo si IndexedDB no está disponible.
async function escribeDirecto(tabla, fila, onConflict, opc = {}) {
  if (sinSenal() || (!sb && !DEMO)) { alerta(tr('Offline: that wasn\'t saved. Try again when you have signal.', 'Sin señal: eso no se guardó. Inténtalo otra vez cuando tengas señal.')); return null; }
  if (!sb) { // modo demo (?demo): los cambios viven solo en la memoria de esta pestaña, para poder probar todo sin backend
    const llave = onConflict ? onConflict.split(',') : ['id'], previa = (fila.id !== undefined || onConflict) ? E[tabla].find(r => llave.every(k => r[k] === fila[k])) : null;
    const nueva = previa ? { ...previa, ...fila } : { ...(fila.id === undefined && !onConflict ? { id: 'demo-' + Math.random().toString(36).slice(2, 9) } : {}), ...fila };
    cambio({ table: tabla, eventType: 'UPSERT', new: nueva }); return [nueva];
  }
  // Fila que ya existe: UPDATE con solo lo que cambia. Un upsert parcial choca con los NOT NULL de la inserción (C3: borrarSuave, marcar hecho).
  const existe = fila.id && (E[tabla] || []).some(r => r.id === fila.id);
  const baseD = existe && !onConflict ? baseDe((E[tabla] || []).find(r => r.id === fila.id), fila) : null; // LED-004 también sin cola
  const conBase = u => { if (baseD?.editado != null) u = u.eq('editado', baseD.editado); if (baseD?.vivo) u = u.is('borrado', null); return u; };
  const q = opc.insertar ? sb.from(tabla).insert(fila) : onConflict ? sb.from(tabla).upsert(fila, { onConflict, ...(opc.ignorar ? { ignoreDuplicates: true } : {}) }) : existe ? (({ id, ...resto }) => conBase(sb.from(tabla).update(baseD?.rev && baseD.editado != null ? { ...resto, base_editado: baseD.editado } : resto).eq('id', id)))(fila) : fila.id ? sb.from(tabla).upsert(fila) : sb.from(tabla).insert(fila);
  let res; try { res = await q.select(); } catch (x) { res = { error: x }; }
  let { data, error } = res;
  if (error && baseD && (String(error.code) === 'PT409' || /mientras lo editabas/.test(String(error.message || '')))) { data = []; error = null; } // el servidor rechazó la revisión vieja: mismo aviso que si nadie coincidiera
  if (!error && baseD && Array.isArray(data) && !data.length) { await recargarTabla(tabla); alerta(tr(`${nombre(OTRO())} changed or removed this while you were editing. Nothing was overwritten: check it and edit again.`, `${nombre(OTRO())} cambió o quitó esto mientras lo editabas. No se pisó nada: revísalo y vuelve a editarlo.`)); return null; }
  if (error && opc.insertar && String(error.code) === '23505') return [fila]; // ya estaba: el envío es idempotente
  if (error && tabla === 'posiciones' && String(error.code) === '55P03' && !opc.reintento) return escribeDirecto(tabla, fila, onConflict, { ...opc, reintento: true }); // el otro apagó su ubicación justo ahora: un reintento
  if (error && tabla === 'posiciones' && String(error.code) === '55P03') return null; // si vuelve a ceder, no es un error que mostrar
  if (error) { if (esErrorDeRed(error)) marcarRed(true); alerta(esErrorDeRed(error) ? tr('No connection: that wasn\'t saved. Try again when you have signal.', 'Sin conexión: eso no se guardó. Inténtalo otra vez cuando tengas señal.') : textoRechazo(error.message, error.code)); return null; }
  marcarRed(false); // el servidor acaba de aceptar una escritura: hay conexión
  for (const r of data || []) cambio({ table: tabla, eventType: 'UPSERT', new: r });
  return data;
}
const borrarSuave = (tabla, id) => escribe(tabla, { id, borrado: new Date().toISOString() });
const pideReserva = r => !!r && (r.reserva === true || (typeof r.reserva === 'string' && !!r.reserva.trim() && !/^\s*(no\b|false|opcional|optional|recomendad|recommended)/i.test(r.reserva)));
const corto = (t, n = 44) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
// Lo quitado en los últimos 30 días se puede regresar desde Más: el «Deshacer» del aviso dura 6 s y un toque equivocado no debe costar un dato.
function quitados() {
  const lim = Date.now() - 30 * 864e5, diaP = x => new Date(x).toLocaleDateString('sv');
  // A1: «gemelo» = copia de la misma compra que se quitó casi al instante de crearse la otra (15 s). Un pago igual quitado después, a mano, es otra compra: se ve y se restaura.
  const gemelo = p => vivos(E.pagos).some(q => q.creado && p.borrado && Math.abs(+new Date(p.borrado) - +new Date(q.creado)) < 15000 && +q.monto === +p.monto && q.moneda === p.moneda && diaP(q.fecha) === diaP(p.fecha) && (q.comercio || '').trim().toLowerCase() === (p.comercio || '').trim().toLowerCase());
  const vale = (tabla, x) => !(tabla === 'plan' && x.propuesta_por) && !(tabla === 'pagos' && gemelo(x)) && !(x.creado && +new Date(x.borrado) - +new Date(x.creado) < 15000);
  const de = (tabla, tipo, tit) => (E[tabla] || []).filter(x => x.borrado && +new Date(x.borrado) > lim && vale(tabla, x)).map(x => ({ tabla, tipo, id: x.id, cuando: x.borrado, tit: tit(x), reserva: tieneReserva(tabla, x) }));
  // (P03.1) dos pagos iguales se distinguen por fecha y quién pagó
  const pagoTit = p => `${dinero(p.monto, p.moneda)}${p.comercio ? ' · ' + p.comercio : ''}${p.fecha ? ' · ' + fechaLegible(p.fecha, IDIOMA === 'en') : ''}${p.pagado_por ? ' · ' + nombre(p.pagado_por) : ''}`;
  return [...de('plan', tr('Plan', 'Plan'), p => `${txt(p, 'txt')} · ${diaMes(p.d)}${p.h ? ', ' + p.h : ''}`), ...de('pagos', tr('Payment', 'Pago'), pagoTit),
    ...de('hoteles', tr('Hotel', 'Hotel'), h => h.nombre || ''), ...de('traslados', tr('Transfer', 'Traslado'), t => `${ciu(txt(t, 'de'))} → ${ciu(txt(t, 'a'))} · ${diaMes(t.d)}`),
    ...de('tareas', tr('Task', 'Tarea'), t => t.txt || ''), ...de('lugares', tr('Place', 'Lugar'), l => l.nombre || '')].sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)));
}
// (S05.4, T25) Restaurar: avisa si tenía reserva, y dice qué cambió en el saldo o en los avisos.
// s_vuelta5a: filtro único de hallazgos. Un aviso que depende de una tabla que no cargó y no tiene copia no se da; NOCARGO_H son las tablas por las que falta alguno.
let NOCARGO_H = [];
const soloCargados = hs => { const r = filtrarHallazgos(hs, FALLAS, CARGADAS); NOCARGO_H = DEMO || !sb ? [] : faltanDeBloque('conteo:pendientes', FALLAS, CARGADAS); return DEMO || !sb ? hs : r.visibles; };
// Un bloque de pantalla que depende de tablas sin leer y sin copia: devuelve cuáles (vacío si se puede afirmar).
const sinCargaDe = id => DEMO || !sb ? [] : faltanDeBloque(id, FALLAS, CARGADAS);
const lineaSinCarga = ts => `<p class="tenue r9-sin-carga" role="status">${esc(textoAvisosSinCarga(ts, IDIOMA === 'en'))}</p>`;
const avisosAhora = () => soloCargados(revisar({ ...E, votos: VOT(), votos_enviados: ENV(), ciudades: CIUDAD_NOCHE, yo: YO }, new Date()));
const miSaldo = () => { const { saldo: sal } = saldo(vivos(E.pagos), TC); return YO === 'osv' ? sal : -sal; };
async function restaurarFila(tabla, id, b) {
  const f = (E[tabla] || []).find(r => String(r.id) === String(id));
  if (tieneReserva(tabla, f) && !(await confirmarApp(tr('This had a booking or ticket. If it was cancelled outside the app (airline, hotel, restaurant), restoring it here does not bring the booking back. Check your email first.', 'Esto tenía una reserva o un boleto. Si se canceló fuera de la app (aerolínea, hotel, restaurante), restaurarlo aquí no revive la reserva. Revisa primero tu correo.'), tr('Restore anyway', 'Restaurar de todos modos')))) return;
  let antes = []; try { antes = avisosAhora(); } catch { }
  b.disabled = true; const r = await escribe(tabla, { id, borrado: null });
  if (!r) { b.disabled = false; return; }
  let efecto = '';
  try {
    if (tabla === 'pagos') { const m = miSaldo(); efecto = ' ' + (Math.abs(m) < 0.005 ? tr('Balance: all even.', 'Saldo: van parejos.') : m > 0 ? tr(`Balance: ${Nombre(OTRO())} owes you ${dinero(m)}.`, `Saldo: ${Nombre(OTRO())} te debe ${dinero(m)}.`) : tr(`Balance: you owe ${nombre(OTRO())} ${dinero(-m)}.`, `Saldo: le debes ${dinero(-m)} a ${nombre(OTRO())}.`)); }
    else if (['plan', 'traslados', 'hoteles'].includes(tabla)) { const n = avisosNuevos(antes, avisosAhora()); efecto = n.length ? ' ' + tr(`${n.length} new ${n.length === 1 ? 'warning' : 'warnings'}: ${n[0].txt}`, `${n.length} ${n.length === 1 ? 'aviso nuevo' : 'avisos nuevos'}: ${n[0].txt}`) : ' ' + tr('No new conflicts.', 'Sin choques nuevos.'); }
  } catch { }
  toast(tr('Restored.', 'Restaurado.') + efecto);
}
// B23: confirmación propia de la app (los diálogos nativos del navegador bloquean las pruebas y no se pueden traducir ni dar estilo). Devuelve true solo si se pulsa el botón de confirmar.
function confirmarApp(msg, etiqueta) {
  return new Promise(res => {
    const f = $('#dlg-f'); f.innerHTML = `<p role="alert">${esc(msg)}</p><div class="dos"><button value="no" formnovalidate>${tr('Cancel', 'Cancelar')}</button><button class="prim peligro" value="si">${esc(etiqueta || tr('Confirm', 'Confirmar'))}</button></div>`;
    const d = $('#dlg'); d.setAttribute('aria-label', msg); d.removeAttribute('aria-labelledby'); abrirDlg(); d.onclose = () => { const v = d.returnValue; d.onclose = null; d.returnValue = ''; res(v === 'si'); };
  });
}
ponerConfirmador(confirmarApp);
function alerta(t) { const f = $('#dlg-f'); f.innerHTML = `<p>${esc(t)}</p><button class="prim" value="ok">${tr('OK', 'Listo')}</button>`; abrirDlg(); }
const vivos = xs => xs.filter(x => !x.borrado);
const L = id => E.lugares.find(l => l.id === id);
const OTRO = () => YO === 'osv' ? 'lau' : 'osv';
// A8: solo reescribe en segunda persona las frases que generan las reglas (reglas.js); nunca el contenido de la gente ni de las fichas.
const aTi = h => aTiRegla(h, YO);
const esMio = h => !!h && h.responsable === YO; // B25: por rol (el aviso trae `responsable`), no por el nombre dentro del texto
// D2: avisos propios del día (conflictos, repetidos, márgenes) pesan más que los recordatorios generales (votar, reservar, tiempo libre).
const AVISO_RECORDATORIO = new Set(['ancla_sin_decidir', 'ancla_sin_reserva', 'candidata_cerrada', 'lau_vacio', 'horario_desconocido', 'ficha_sin_fuente', 'ficha_vieja', 'tarea', 'hotel_sin_confirmar']); // v53: falta el número del hotel = preparación; no le quita el lugar a un horario que no alcanza
const esAvisoPropio = h => !AVISO_RECORDATORIO.has(h.regla) && h.sev !== 'info';
// D-N2: un encime de horarios de ESE día (dos actividades que se enciman, o el mismo lugar cargado dos veces) es un aviso del día: va por gravedad antes que los de preparación (hotel, entrada).
const ENCIME_DIA = new Set(['choque_horario', 'mismo_lugar']);
// v53: después de un encime real va el vuelo cuya llegada no alcanza para lo que sigue; los dos, antes que los de preparación.
const pesoDia = h => ENCIME_DIA.has(h.regla) ? 2 : h.regla === 'colchon_vuelo' ? 1 : 0;
const ordenAvisosDia = (a, b) => pesoDia(b) - pesoDia(a) || ({ rojo: 0, ambar: 1 }[a.sev] ?? 2) - ({ rojo: 0, ambar: 1 }[b.sev] ?? 2) || (esAvisoPropio(b) ? 1 : 0) - (esAvisoPropio(a) ? 1 : 0) || (esMio(b) ? 1 : 0) - (esMio(a) ? 1 : 0);
// El texto de una tarea admite 200 caracteres (formulario y base): lo que viene de una sugerencia o del asistente se recorta con puntos suspensivos.
const aTarea = t => String(t).length > 200 ? String(t).slice(0, 199) + '…' : t;
const fFecha = fechaTxt; // A4: 'AAAA-MM-DD' es fecha de calendario, sin pasar por zona horaria
// Tipo de cambio del día (BCE, vía frankfurter.dev, sin llave); se guarda 12 h para usarlo sin señal
let TC = JSON.parse(localStorage.getItem('it27-tc') || 'null');
async function pedirTC() {
  if (TC && Date.now() - TC.t < 12 * 3600e3) return;
  try { const j = await (await fetch(`https://api.frankfurter.dev/v1/latest?from=${BASE}&symbols=${PAQUETE.dinero.otras.join(',')}`)).json(); const hoy = new Date().toISOString().slice(0, 10), r = { [BASE]: 1 }; for (const m of PAQUETE.dinero.otras) { const v = validarCotizacion(j, m, hoy); if (v.tc) r[m] = v.tc; } // [v53, ARQ-03] la misma regla del servidor: base EUR, ventana de 7 días, banda de ±25 %; lo que no cumple no entra
    TC = { t: Date.now(), fecha: j.date || null, r }; localStorage.setItem('it27-tc', JSON.stringify(TC)); pintar(); } catch { }
}
// [v53, ARQ-03] Tasa para un gasto: la del día del gasto (no la de hoy), validada con la regla del servidor. Sin red, solo vale la guardada si cumple esa misma regla para ese día. Sin tasa válida: null (el pago queda sin convertir, a la vista).
async function cotizaCliente(moneda, dia) {
  const hoy = new Date().toISOString().slice(0, 10);
  try { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000); const r = await fetch(urlCotizacion(moneda, dia, hoy), { signal: ctl.signal }); clearTimeout(t); const v = validarCotizacion(await r.json(), moneda, dia); if (v.tc) return v; } catch { }
  if (TC?.r?.[moneda]) { const v = validarCotizacion({ base: BASE, amount: 1, date: TC.fecha, rates: { [moneda]: TC.r[moneda] } }, moneda, dia); if (v.tc) return v; }
  return null;
}
const miMoneda = () => E.perfil.find(p => p.rol === YO)?.respuestas?.op_moneda || null;
// «€23.50» y, si tu moneda es otra, «≈ 431 MXN» al lado
const enLaTuya = (n, m = BASE) => { const mm = miMoneda(); if (!mm || mm === m || !TC?.r[m] || !TC?.r[mm]) return ''; return ` <span class="otra-moneda">≈ ${dinero(n / TC.r[m] * TC.r[mm], mm)}</span>`; };
// [ola 3, I45-02] Euros como «9 €» en español y «€9» en inglés (es-MX escribía «EUR 9»); las demás monedas siguen con el formato de su idioma.
const dinero = (n, m = BASE) => {
  if (PAQUETE.dinero.formato) return PAQUETE.dinero.formato(+n, m, IDIOMA);
  const o = { minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: 'always' };
  if (m !== BASE) return (+n).toLocaleString(LOC(), { style: 'currency', currency: m, ...o });
  const x = Math.abs(+n).toLocaleString(LOC(), o), neg = +n < 0 ? '-' : '';
  return IDIOMA === 'es' ? `${neg}${x} ${SIMB}` : `${neg}${SIMB}${x}`;
};
const num = n => String(n);
const distM = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742e3 * Math.asin(Math.sqrt(x)); };
const horaPos = p => p?.capturada_en || p?.t; // capturada_en = cuándo la tomó el GPS; t = cuándo llegó al servidor
const reciente = p => p && Date.now() - new Date(horaPos(p)) < 2 * 3600e3;
const posSigue = () => { const m = miPos(); return m ? { lat: m.lat, lng: m.lng, t: horaPos(m) } : null; };
const ubicacionOn = () => !!(E.perfil.find(p => p.rol === YO)?.respuestas?.conecta || {}).ubicacion;
const miPos = () => E.posiciones.find(p => p.rol === YO && reciente(p));
// v53 (DIA-05): el modo del enlace sale de la MISMA regla que el tramo del Día (reglas.js tramoEstimado / enlaceDeDistancia): a pie, taxi o transporte público.
// Sin distancia conocida, a pie (Google calcula desde donde estés).
const irA = (la, lo, m = null) => `https://www.google.com/maps/dir/?api=1&destination=${+la || 0},${+lo || 0}&travelmode=${enlaceDeDistancia(m, taxiBase(CIUDAD[DIA]))}`;
const normDir = t => normT(t).replace(/[\s,.;]+/g, ' ').trim();
const irADir = dir => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dir)}&travelmode=walking`; // sin coordenadas: por dirección escrita
const irDe = (a, b, modo) => `https://www.google.com/maps/dir/?api=1&origin=${a[0]},${a[1]}&destination=${b[0]},${b[1]}&travelmode=${modo}`;

// Transporte oficial (datos/transporte_oficial.json): se carga una vez, como las recomendaciones.
let TRANS = null;
// Entradas oficiales por sede (parte pública de datos/entradas_oficial.json, en web/datos_publicos.js): se carga una vez; si no llega, Reservas no ofrece ningún enlace.
let ENTR = null;
async function cargarEntradas() {
  if (ENTR) return ENTR;
  try { ENTR = (await import('./datos_publicos.js')).ENTRADAS || {}; } catch { ENTR = {}; } // módulo de web/: es lo que sí llega al sitio publicado
  // W · A3: las sedes oficiales con venta de entradas también dicen qué actividades del plan piden boleto aunque nadie las haya marcado (vuelta4b R3: se detectan aunque la base no traiga plan.sin_boleto; esa columna solo permite GUARDAR «no requiere boleto»).
  fijarSedes(Array.isArray(ENTR?.sedes) ? ENTR.sedes : [], () => true, () => vivos(E.lugares), d => CIUDAD[d] || null);
  return ENTR;
}
// R9 · C04.3: estaciones de tren de las bases (datos/estaciones.json, en web/datos_publicos.js). Si no llega, Stays no mide contra estaciones ni inventa nada.
let ESTAC = null;
async function cargarEstaciones() {
  if (ESTAC) return ESTAC;
  try { const j = (await import('./datos_publicos.js')).ESTACIONES; ESTAC = Array.isArray(j) ? j : []; } catch { ESTAC = []; }
  return ESTAC;
}
async function cargarTransporte() {
  if (TRANS) return TRANS;
  try { TRANS = await (await fetch('../datos/transporte_oficial.json')).json(); } catch { TRANS = {}; }
  return TRANS;
}
// Tarifa oficial de taxi por ciudad (paquete.js): salida, corrida mínima y euros por km. Ciudad sin taxi de calle: null.
function taxiBase(ciudad) {
  const tm = TRANS?.ciudades?.[CIUDAD_TAXI[ciudad]]?.taxi?.tarifa_taximetro; if (!tm) return null;
  const b = TARIFA_TAXI(tm)[CIUDAD_TAXI[ciudad]];
  return b && [b.s, b.min, b.km].every(Number.isFinite) ? b : null;
}
// Tiempo estimado entre dos puntos: línea recta × 1.3; a pie 4.5 km/h; más de 2 km, taxi a 25 km/h con la tarifa oficial.
// Ola 4 · Rutas: tiempos a pie de ruta real (capa 1: función `rutas`, Valhalla/OpenStreetMap). Un solo punto de entrada: pedirRutas.
// Memoria y localStorage (24 h). Sin sesión (o en la demo sin __rutasDemo), sin red o con error: capa 0, sin mensajes. Solo viajan coordenadas de lugares del plan.
const idPunto = c => c[0].toFixed(5) + ',' + c[1].toFixed(5);
const RUTAS = { cache: (() => { try { return CacheTiempos.desde(JSON.parse(localStorage.getItem('it27-rutas') || '[]')); } catch { return new CacheTiempos(); } })(), pares: new Map(), pedido: new Map(), sinRespuestaHasta: 0, vuelo: false, timer: null };
const rutaDe = (a, b) => RUTAS.cache.get(idPunto(a), idPunto(b));
const rutasActivas = () => !!sb || (DEMO && !!window.__rutasDemo);
function registrarPar(a, b) { // un par ya preguntado en los últimos 5 min no se vuelve a pedir, haya o no ruta en la respuesta
  const k = idPunto(a) + '>' + idPunto(b); if (rutasActivas() && !rutaDe(a, b) && !(Date.now() - (RUTAS.pedido.get(k) || 0) < 300e3) && distM(a, b) <= CERCA_MAX_M) RUTAS.pares.set(k, [a, b]);
}
async function pedirRutas(cuerpo) {
  let cab = { 'content-type': 'application/json' };
  if (sb) { const { data: { session } } = await sb.auth.getSession(); if (!session) throw new Error('sin sesión'); cab.authorization = 'Bearer ' + session.access_token; }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(`${SUPABASE_URL}/functions/v1/rutas/matriz`, { method: 'POST', headers: cab, body: JSON.stringify(cuerpo), signal: ctl.signal }); if (!r.ok) throw new Error('rutas ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
// Una matriz por día visible: los pares registrados al pintar el hilo (tramos y márgenes) salen juntos, no uno por tramo.
function programarRutas() {
  if (!rutasActivas() || !RUTAS.pares.size || RUTAS.vuelo || Date.now() < RUTAS.sinRespuestaHasta) return;
  clearTimeout(RUTAS.timer); RUTAS.timer = setTimeout(async () => {
    const lista = [...RUTAS.pares.values()]; RUTAS.pares.forEach((_, k) => RUTAS.pedido.set(k, Date.now())); RUTAS.pares.clear(); if (!lista.length || RUTAS.vuelo) return;
    RUTAS.vuelo = true;
    try {
      const nodo = c => ({ id: idPunto(c), lat: c[0], lng: c[1] });
      const r = await tiemposDePares(lista.map(([a, b]) => ({ a: nodo(a), b: nodo(b) })), { pedir: pedirRutas, cache: RUTAS.cache });
      if (r.fallback) RUTAS.sinRespuestaHasta = Date.now() + 5 * 60e3; // no se insiste cada pintada: la capa 0 se queda
      if (r.reales) { const d0 = $('#dia'); if (d0) montarMargenes(d0, true); } // los cajones cerrados se vuelven a calcular con la ruta; uno abierto no se mueve bajo el dedo
      if (r.reales) { try { localStorage.setItem('it27-rutas', JSON.stringify(RUTAS.cache.toJSON())); } catch {} }
    } catch {} finally { RUTAS.vuelo = false; }
    actualizarRutasEnLugar(); programarRutas(); // si mientras tanto se registraron pares de otro día, sale su matriz
  }, 150);
}
const claveRutaPar = (a, b) => a.join(',') + '>' + b.join(',');
const textoTramo = t => t.ruta ? tr(`about ${t.min} min walk`, `unos ${t.min} min a pie`) : tr(`~${t.min} min walk`, `~${t.min} min a pie`);
// Cuando llega la respuesta se reescribe el texto de los tramos que ya están en pantalla (mismo nodo, sin repintar ni mover nada).
function actualizarRutasEnLugar() {
  let hay = false;
  document.querySelectorAll('#dia [data-rt]').forEach(n => {
    const [a, b] = n.dataset.rt.split('>').map(x => x.split(',').map(Number)), t = tramoEntre(a, b, CIUDAD[DIA]);
    if (t?.modo === 'walking') { n.textContent = textoTramo(t); const o = n.closest('.tramo')?.nextElementSibling; if (o?.classList.contains('tramo-origen')) o.textContent = '· ' + origenTramo(!!t.ruta); if (t.ruta) hay = true; }
  });
  const at = $('#rutas-atrib'); if (at) { at.textContent = tr('Routes: © OpenStreetMap contributors', 'Rutas: © colaboradores de OpenStreetMap'); at.hidden = !(hay || RUTAS.huboRuta); }
}
// v53 (DIA-04/05/06): una sola regla (reglas.js tramoEstimado) para el tramo, el aviso, la simulación y «Cómo llegar»; a pie, la ruta calculada si ya llegó.
function tramoEntre(a, b, ciudad, registrar = false, ctx = {}) {
  const t = tramoEstimado(a, b, { tarifa: taxiBase(ciudad) }); if (!t || t.modo === 'otra_ciudad') return t;
  if (t.modo !== 'walking') return segunPlan(t, a, b, ciudad, ctx);
  const rr = rutaDe(a, b); if (!rr && registrar) registrarPar(a, b);
  return rr ? { ...t, min: Math.max(1, Math.round(rr.min)), ruta: true } : t;
}
fijarTramo((a, b, ciudad, ctx) => tramoEntre(a, b, ciudad, false, ctx));
// Más de 2 km: si el plan dice tren, bus o metro, se muestra eso y no un taxi; en taxi desde o hacia el aeropuerto y dentro del centro, la tarifa fija oficial.
function segunPlan(t, a, b, ciudad, { d = DIA, de, hacia } = {}) {
  const c = CIUDAD_TAXI[ciudad], aer = aeropuertoDelTramo(a, b, AEROPUERTOS[c]);
  const delDia = [...vivos(E.plan), ...vivos(E.traslados)].filter(x => x.d === d);
  const en = p => delDia.filter(x => { const q = coordsPlan(x); return q && distM(q, p) < 60; });
  const medio = medioDelTramo({ de: de ? [de] : en(a), hacia: hacia ? [hacia] : en(b), delDia, aeropuerto: !!aer });
  if (medio) {
    // Duración y precio solo si el paquete de la ciudad los trae para ese tren; si no, se dice el medio y nada más.
    const s = aer?.tren && (medio === 'tren' || medio === 'leonardo') ? String(TRANS?.ciudades?.[c]?.aeropuerto?.tren || '') : '';
    const min = +(/(\d+)\s*min/.exec(s)?.[1] || 0), eur = +(/(\d+(?:\.\d+)?)\s*EUR/.exec(s)?.[1] || 0);
    const servicio = /^Leonardo Express/.test(s) && min && eur ? { min, eur } : null;
    const kmh = medio === 'tren' || medio === 'leonardo' ? REGLA_TRAMO.minimoTrenKmh : REGLA_TRAMO.minimoTransporteKmh;
    return { modo: 'transit', enlace: 'transit', min: null, minimo: servicio ? servicio.min : Math.floor(t.km / kmh * 60), km: t.km, medio, servicio };
  }
  if (t.modo === 'driving' && aer?.enCentro) {
    const fija = Object.entries(TRANS?.ciudades?.[c]?.taxi?.tarifas_fijas_eur || {}).find(([k]) => aer.fija.test(k))?.[1];
    if (Number.isFinite(fija)) return { ...t, eur: fija, fija: true };
  }
  return t;
}
const textoMedio = t => t.servicio ? tr(`By train, as your plan says: Leonardo Express to Roma Termini, ${t.servicio.min} min, ${dinero(t.servicio.eur)} per person`, `En tren, como dice el plan: Leonardo Express a Roma Termini, ${t.servicio.min} min, ${dinero(t.servicio.eur)} por persona`)
  : { leonardo: tr('By train (Leonardo Express), as your plan says; time not calculated', 'En tren (Leonardo Express), como dice el plan; tiempo sin calcular'), tren: tr('By train, as your plan says; time not calculated', 'En tren, como dice el plan; tiempo sin calcular'), bus: tr('By bus, as your plan says; time not calculated', 'En bus, como dice el plan; tiempo sin calcular'), metro: tr('By metro, as your plan says; time not calculated', 'En metro, como dice el plan; tiempo sin calcular'), tranvia: tr('By tram, as your plan says; time not calculated', 'En tranvía, como dice el plan; tiempo sin calcular') }[t.medio];
// Texto del tramo en cualquier modo: minutos a pie o en taxi, o que el tiempo no se sabe (transporte público, otra ciudad).
const textoTramoModo = t => t.medio ? textoMedio(t) : t.modo === 'walking' ? textoTramo(t) : t.fija ? tr(`~${t.min} min by taxi, official fixed fare ${dinero(t.eur)}`, `~${t.min} min en taxi, tarifa fija oficial ${dinero(t.eur)}`) : t.modo === 'driving' ? tr(`~${t.min} min by taxi, about ${dinero(Math.round(t.eur))}`, `~${t.min} min en taxi, unos ${dinero(Math.round(t.eur))}`)
  : t.modo === 'transit' ? tr('Over 3 km: public transport, travel time not calculated', 'Más de 3 km: transporte público, tiempo sin calcular') : tr('Another city: travel time not known here; check the transfer', 'Otra ciudad: aquí no se sabe el tiempo; revisa el traslado');
// Tono: al rol lau nada le estresa; lo urgente se le muestra como «para planear», sin rojo.
const sevYo = sv => YO === 'lau' && sv === 'rojo' ? 'ambar' : sv;

// v51 (A1): `accion` = { txt, fn } pone un segundo botón (p. ej. «Ver el 17 de mayo»); con él el aviso dura más, porque explica algo.
function toast(txt, deshacer, accion = null) {
  const t = $('#toast'); delete t.dataset.cola; t.innerHTML = `<span>${esc(txt)}</span>${deshacer ? `<button data-t="deshacer">${tr('Undo', 'Deshacer')}</button>` : ''}${accion ? `<button data-t="accion">${esc(accion.txt)}</button>` : ''}`; t.hidden = false;
  clearTimeout(t._k); t._k = setTimeout(() => t.hidden = true, accion ? 15000 : 6000);
  if (deshacer) t.querySelector('[data-t="deshacer"]').onclick = () => { deshacer(); t.hidden = true; };
  if (accion) t.querySelector('[data-t="accion"]').onclick = () => { t.hidden = true; accion.fn(); };
}

// ---------- pintar ----------
const miPerfil = () => (E.perfil || []).find(p => p.rol === YO)?.respuestas || {};
// Pieles: Memphis por omisión (si el perfil no eligió nada); cada quien elige la suya en su perfil. Memphis es el body sin clase de piel; Italia usa la estructura de Olivetti.
const PIELES = PAQUETE.piel.clases;
function pielPropiaLista() { // ¿la piel propia del viaje ya trae valores distintos de los de la piel de la que hereda?
  const b = document.body, vs = ['--acento', '--acento-2', '--acento-3', '--acento-4', '--carril-osv', '--carril-lau', '--punto', '--portada', '--morado', '--ambar', '--rojo'], k = b.className;
  const lee = cl => { b.className = cl; const c = getComputedStyle(b); return vs.map(v => c.getPropertyValue(v).trim()).join('|'); };
  const r = lee('piel-' + PAQUETE.piel.propia.toLowerCase()) !== lee('piel-olivetti'); b.className = k; return r;
}
function aplicaPiel(v) {
  const b = document.body; let n = PIELES[v] ? v : PAQUETE.piel.omision;
  b.classList.remove('olivetti', 'piel-memphis', ...Object.values(PIELES).flat());
  if (n === PAQUETE.piel.propia && !pielPropiaLista()) n = 'Olivetti';
  b.classList.add(...PIELES[n]); if (n === 'Memphis') b.classList.add('piel-memphis');
}
// El saludo de arriba lleva a «Tu cuenta» (idioma, apariencia, perfil, sesión): ahí es donde se buscan los ajustes.
// Abre la cuenta con Conexiones desplegado (los textos de otras pantallas que dicen «en tu cuenta, en Conexiones»). Pasa por irCuenta: el historial lo anota solo.
function irConexiones() { irCuenta(); const d = $('#d-conexiones'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } }
function irCuenta() { if (!YO) return; olvidarSecreto(); TAB = 'cuenta'; VSUB = null; pintar(); scrollTo(0, 0); const h = $('#t-cuenta h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } // R6-4: el foco va al título, como en Viaje
// Más es una página larga con formularios: al repintarla (llega un cambio del otro, se guarda algo) se conservan los paneles abiertos, el foco y la posición.
function conservarMas() {
  const sec = TAB, c = $('#t-' + sec); if (!['mas', 'cuenta'].includes(sec) || !c || c.offsetParent === null) return null;
  const ds = [...c.querySelectorAll('details')], abiertos = ds.map(d => d.open), conPerfil = ds.map(d => d.open && !!d.querySelector('#f-perfil'));
  const a = document.activeElement, foco = a && c.contains(a) && a.name && a.form?.id ? { f: a.form.id, n: a.name, i: a.selectionStart, j: a.selectionEnd } : null, y = scrollY;
  const enTitulo = !!a && a.tagName === 'H2' && c.contains(a); // el foco puesto en el título al abrir la pantalla: un repintado que llega después lo borraba
  return () => {
    if (TAB !== sec) return;
    const ns = [...c.querySelectorAll('details')];
    if (ns.length === ds.length) ns.forEach((d, i) => { if (abiertos[i]) d.open = true; });
    else if (conPerfil.some(Boolean)) for (let d = $('#f-perfil')?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    if (foco) { const e = document.getElementById(foco.f)?.elements[foco.n]; if (e?.focus) { e.focus({ preventScroll: true }); try { if (foco.i != null) e.setSelectionRange(foco.i, foco.j); } catch { } } }
    if (enTitulo) { const h = c.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    if (Math.abs(scrollY - y) > 2) scrollTo(0, y);
  };
}
// Ajustes de la cuenta: cada quien pide los suyos al entrar, siempre con la misma llamada. Si vienen vacíos o fallan, no se dibuja nada: ni texto, ni hueco, ni aviso.
let AJUSTES = {};
async function cargarAjustes() {
  let a = {}; AJUSTES = {};
  try { a = DEMO ? MUESTRA.ajustes : sb ? (await sb.rpc('mis_ajustes')).data : {}; } catch { }
  AJUSTES = a && typeof a === 'object' ? a : {}; pintarEnlaces(); if (PAQUETE.sencilla && TAB === 'mas') pintar();
}
function pintarEnlaces() {
  const fila = document.querySelector('.marca h1')?.closest('.fila'), previo = $('#enlaces');
  const xs = (Array.isArray(AJUSTES.enlaces) ? AJUSTES.enlaces : []).filter(x => x && String(x.n || '').trim() && /^https:\/\//.test(String(x.u || '')));
  if (!xs.length || !fila) return void previo?.remove();
  const d = previo || document.createElement('nav'); d.id = 'enlaces'; d.className = 'enlaces'; d.setAttribute('aria-label', tr('Links', 'Enlaces'));
  d.innerHTML = xs.map(x => `<a href="${esc(x.u)}" rel="noreferrer">${esc(String(x.n).trim())}</a>`).join('');
  if (!previo) fila.after(d);
}
function pintar() { const vuelve = conservarMas(), fm = capturarFocoMargen(); pintarYa(); vuelve?.(); restaurarFocoMargen(fm); }
// Avisos del itinerario de este momento (regla por regla en reglas.js).
function calculaAvisos() {
  const H = revisar({ ...E, votos: VOT(), ciudades: CIUDAD_NOCHE, yo: YO, votos_enviados: ENV() }, new Date()); // sellado: revisar solo cuenta lo que esta persona puede ver
  for (const p of E.perfil || []) { const n = (p.respuestas?.mascota || '').trim(); if (n && !vivos(E.tareas).some(t => t.txt.toLowerCase().includes(n.toLowerCase()))) H.push({ regla: 'mascota', sev: 'ambar', d: null, mascota: n, dueno: p.rol, txt: tr(`Who takes care of ${n} while you're away, ${diaMes(PRIMERO())} to ${ULTIMO()}?`, `¿Quién cuida a ${n} mientras viajan, del ${PRIMERO()} al ${diaMes(ULTIMO())}?`) }); }
  return H;
}
function pintarYa() {
  apodar(); guardaDia();
  const qs = new URLSearchParams(location.search);
  document.body.classList.toggle('noche', qs.get('vista') ? qs.get('vista') === 'noche' : (BORRADOR_PERFIL?.op_vista || miPerfil().op_vista) === 'Night');
  aplicaPiel(qs.get('piel') ? cap(qs.get('piel').toLowerCase()) : (BORRADOR_PERFIL?.op_piel || miPerfil().op_piel));
  aplicarIdioma(); pintarEnlaces();
  H = calculaAvisos();
  H = soloCargados(H);
  const r = resumen(H); r.rojos = agrupar(H).filter(h => h.sev === 'rojo').length;
  for (const m of E.miembros) if (m.nombre) NOMBRES[m.rol] = m.nombre;
  apodar();
  // Días que faltan: por el calendario de quien mira (antes contaba desde la medianoche UTC y bajaba un día a las 6 de la tarde en México).
  // Con el viaje ya empezado en Italia no hay cuenta: manda el día activo.
  const hoyL = new Date(), ini = +fecha(PRIMERO()), antes = hoyEsDia() == null && Date.now() < ini;
  const faltan = antes ? Math.max(1, Math.round((ini - Date.UTC(hoyL.getFullYear(), hoyL.getMonth(), hoyL.getDate())) / 864e5)) : 0, paso = DIAS.length && Date.now() >= +fecha(ULTIMO()) + 864e5;
  $('#sub').textContent = faltan > 0 ? tr(`${faltan} ${faltan === 1 ? 'day' : 'days'} to go`, `faltan ${faltan} ${faltan === 1 ? 'día' : 'días'}`) : paso ? tr('trip complete', 'viaje terminado') : tr('on the trip', 'ya en el viaje');
  $('#yo').innerHTML = YO ? `<span class="avatar" style="background:var(--${YO})" aria-hidden="true">${esc(String(nombre(YO) || '?').trim().charAt(0).toUpperCase())}</span><span class="yo-txt" aria-hidden="true">${tr('Account', 'Cuenta')}</span>` : '';
  $('#yo').title = tr('Your account and settings', 'Tu cuenta y ajustes'); $('#yo').setAttribute('aria-label', tr(`Account and settings, ${nombre(YO)}`, `Cuenta y ajustes, ${nombre(YO)}`)); $('#yo').classList.toggle('cta-on', TAB === 'cuenta'); $('#yo').style.cursor = 'pointer'; $('#yo').onclick = irCuenta; $('#yo').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); irCuenta(); } };
  const hoy = hoyEsDia(); $('#hoy').hidden = !hoy || hoy === DIA || TAB !== 'dia';
  let prev = ''; const marcados = { rojo: [], ambar: [] };
  $('#dias').innerHTML = DIAS.map(d => {
    const sev = sevYo(marcaDia(H, d, new Date())); if (marcados[sev]) marcados[sev].push(d);
    const corte = prev && prev !== CIUDAD[d] ? '<span class="sep" aria-hidden="true"></span>' : ''; prev = CIUDAD[d];
    // Nombre accesible = el texto visible (Lighthouse label-content-name-mismatch). Ola 1 (LED-099): la ciudad va completa, sin abreviar a la mala («FLOREN.») ni duplicada para lectores; el botón se ensancha en vez de recortar.
    return `${corte}<button data-d="${d}" class="${d === DIA ? 'on' : ''}" ${d === DIA ? 'aria-current="date"' : ''} tabindex="${d === DIA || (!DIAS.includes(DIA) && d === DIAS[0]) ? 0 : -1}"><small>${dowl(d)}</small> <b>${d}</b> <small>${cc(d)}</small>${sev ? `<i class="${sev}" aria-hidden="true" title="${esc(MARCA_TITULO()[sev])}"></i>` : ''}</button>`;
  }).join('');
  $('#dias-ley')?.remove(); if ($('#dias').querySelector('i.rojo, i.ambar')) $('#sub').insertAdjacentHTML('afterend', `<span id="dias-ley" class="dias-ley">${marcados.rojo.length ? `<i class="rojo" aria-hidden="true"></i>${MARCA_TXT().rojo}<span class="sr"> (${tr('days', 'días')} ${marcados.rojo.join(', ')})</span>` : ''}${marcados.ambar.length ? `<i class="ambar" aria-hidden="true"></i><span class="ley-larga" aria-hidden="true">${MARCA_TXT().ambar}</span><span class="ley-corta" aria-hidden="true">${MARCA_CORTA()}</span><span class="sr"> ${MARCA_TXT().ambar} (${tr('days', 'días')} ${marcados.ambar.join(', ')})</span>` : ''}</span>`);
  // v53 (UX-02): la tira es UNA parada del tabulador (el día activo) y se recorre con las flechas; al elegir un día con el teclado el foco pasa al contenido del día (antes caía a BODY al repintar la tira).
  $('#dias').onclick = e => { const b = e.target.closest('button'); if (b) { const teclado = e.detail === 0; DIA = +b.dataset.d; if (TAB === 'falta' || TAB === 'mas' || TAB === 'cuenta') TAB = 'dia'; pintar(); scrollTo(0, 0); if (teclado) $('#contenido')?.focus({ preventScroll: true }); } };
  $('#dias').onkeydown = e => {
    const bs = [...$('#dias').querySelectorAll('button')], i = bs.indexOf(document.activeElement); if (i < 0) return;
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: bs.length - 1 }[e.key]; if (j === undefined) return;
    e.preventDefault(); const t = bs[Math.max(0, Math.min(bs.length - 1, j))]; bs.forEach(x => x.tabIndex = x === t ? 0 : -1); t.focus();
  };
  requestAnimationFrame(() => $('#dias .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.t === TAB; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const rojosTxt = agrupar(H).filter(h => h.sev === 'rojo').map(h => h.txt), clave = 'it27-vistos-' + YO;
  // Ola 2 (#9): al entrar a Pendientes se recuerda cuántos urgentes eran nuevos (la insignia de la pestaña cuenta solo esos; el encabezado cuenta todos).
  if (TAB === 'falta') { if (NUEVOS_VISITA === null) { const v0 = JSON.parse(LS.get(clave) || 'null'); NUEVOS_VISITA = v0 ? rojosTxt.filter(t => !v0.includes(t)).length : rojosTxt.length; } } else NUEVOS_VISITA = null;
  if (TAB === 'falta') LS.set(clave, JSON.stringify(rojosTxt));
  const vistos = JSON.parse(LS.get(clave) || 'null'), nuevos = vistos ? rojosTxt.filter(t => !vistos.includes(t)).length : rojosTxt.length;
  const nb = $('#tabs [data-t=falta]'); nb.innerHTML = tr('To do', 'Pendientes') + (nuevos && !NOCARGO_H.length ? `<span class="n" aria-label="${nuevos} ${YO === 'lau' ? tr('new since your last visit', 'nuevos desde tu última visita') : tr('urgent, new since your last visit', 'urgentes, nuevos desde tu última visita')}">${nuevos}</span>` : '');
  // Ola 2 (B19): la bandeja «Por confirmar» vive en Más; con N por confirmar, la pestaña lleva su insignia (mismo estilo que la de Pendientes).
  const porConf = pendientesBandeja(E.por_confirmar).length, nbm = $('#tabs [data-t=mas]');
  if (nbm) nbm.innerHTML = tr('Trip', 'Viaje') + (porConf ? `<span class="n" aria-label="${porConf} ${tr('to confirm', 'por confirmar')}">${porConf}</span>` : '');
  for (const t of ['dia', 'falta', 'comer', 'gastos', 'mas', 'cuenta']) $('#t-' + t).hidden = t !== TAB;
  $('#dias').hidden = !['dia', 'comer'].includes(TAB);
  { const sl = document.querySelector('.salto'); if (sl) sl.textContent = $('#dias').hidden ? tr('Skip to the content', 'Saltar al contenido') : tr(`Skip to the content, past the ${PAQUETE.dias} days`, `Saltar al contenido, sin pasar por los ${PAQUETE.dias} días`); }
  document.body.dataset.tab = TAB;
  ({ dia: pDia, falta: pFalta, comer: pComer, gastos: pGastos, mas: pMas, cuenta: pCuenta })[TAB]();
  marcarCarga();
  navSync();
}

// El hilo, estilo Memphis: dos líneas gruesas que se funden en un zigzag negro
const XL = 11, XO = 33, XC = 22, COLM = { lau: '#0f8b8d', osv: '#ff5fa2', duo: '#111' };
const COL_OLI = { lau: 'var(--lau)', osv: 'var(--osv)', duo: 'var(--tinta)' };
function rielSVG(prevJ, actJ, quien, ultimo) {
  const oli = document.body.classList.contains('olivetti'), COL = oli ? COL_OLI : COLM;
  const y = 14, seg = [];
  const ln = (x1, y1, x2, y2, c) => seg.push(oli ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:${c}" stroke-width="3.5" stroke-linecap="butt"/>` : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`);
  if (prevJ !== null) {
    if (prevJ && actJ) ln(XC, 0, XC, y, COL.duo);
    else if (!prevJ && !actJ) { ln(XL, 0, XL, y, COL.lau); ln(XO, 0, XO, y, COL.osv); }
    else if (!prevJ && actJ) { ln(XL, 0, XC, y, COL.lau); ln(XO, 0, XC, y, COL.osv); }
    else { ln(XC, 0, XL, y, COL.lau); ln(XC, 0, XO, y, COL.osv); }
  }
  const abajo = [];
  if (!ultimo) {
    if (actJ) abajo.push(`<i class="zig" style="left:${XC - 8}px"></i>`);
    else { ln(XL, y, XL, 28, COL.lau); ln(XO, y, XO, 28, COL.osv); abajo.push(`<i style="left:${XL - 2.5}px;background:${COL.lau}"></i>`, `<i style="left:${XO - 2.5}px;background:${COL.osv}"></i>`); }
  }
  if (oli) {
    if (actJ) seg.push(`<circle cx="${XC - 4.5}" cy="${y}" r="7.5" style="fill:var(--lau);stroke:var(--tinta)" stroke-width="1.5"/><circle cx="${XC + 4.5}" cy="${y}" r="7.5" style="fill:var(--osv);stroke:var(--tinta)" stroke-width="1.5" fill-opacity=".9"/>`);
    else seg.push(`<circle cx="${quien === 'lau' ? XL : XO}" cy="${y}" r="7.5" style="fill:${COL[quien] || 'var(--tinta)'};stroke:var(--tinta)" stroke-width="1.5"/>`);
  } else
  if (actJ) seg.push(`<rect x="${XC - 9}" y="${y - 9}" width="18" height="18" fill="#f2c230" stroke="#111" stroke-width="3" transform="rotate(45 ${XC} ${y})"/>`);
  else seg.push(`<circle cx="${quien === 'lau' ? XL : XO}" cy="${y}" r="8" fill="${COL[quien] || '#111'}" stroke="#111" stroke-width="3"/>`);
  return `<div class="riel" aria-hidden="true"><svg viewBox="0 0 44 28" width="44" height="28">${seg.join('')}</svg>${abajo.join('')}</div>`;
}

// Clima: pronóstico real (Open-Meteo, sin llave) cuando falten 15 días o menos; antes, el típico del mes
const MESE_IT = ['GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO', 'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'];
const CLIMA = JSON.parse(localStorage.getItem('it27-clima') || '{}');
const tipoClima = c => c <= 1 ? 'sol' : c <= 48 ? 'nublado' : c >= 95 ? 'tormenta' : 'lluvia';
function climaDe(d) {
  const forzado = new URLSearchParams(location.search).get('clima');
  if (['sol', 'nublado', 'lluvia', 'tormenta'].includes(forzado)) return { tipo: forzado, t: (COORD[CIUDAD[d]] || [0, 0, 22])[2], real: true };
  return CLIMA[d] && Date.now() - CLIMA[d].cuando < 6 * 3600e3 ? CLIMA[d] : { tipo: 'sol', t: (COORD[CIUDAD[d]] || [0, 0, 22])[2], real: false };
}
async function pedirClima(d) {
  const f = fecha(d).toISOString().slice(0, 10), faltan = (fecha(d) - Date.now()) / 864e5;
  if (faltan > 15 || faltan < -1 || (CLIMA[d] && Date.now() - CLIMA[d].cuando < 6 * 3600e3)) return;
  if (!COORD[CIUDAD[d]] || !VIAJE.anio) return; const [la, lo] = COORD[CIUDAD[d]];
  try {
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&daily=weather_code,temperature_2m_max&timezone=${encodeURIComponent(PAQUETE.zona)}&start_date=${f}&end_date=${f}`)).json();
    CLIMA[d] = { tipo: tipoClima(j.daily.weather_code[0]), t: Math.round(j.daily.temperature_2m_max[0]), real: true, cuando: Date.now() };
    localStorage.setItem('it27-clima', JSON.stringify(CLIMA));
    if (d === DIA && TAB === 'dia') { $('#portada').innerHTML = portada(d); ajustarFecha(); }
  } catch { /* sin señal: se queda el típico */ }
}

// Portada del día: composición Memphis propia de cada día, con el clima encima
const DORADO = '#E3B23C';
function portada(d) {
  if (document.body.classList.contains('olivetti')) return portadaOli(d);
  let x = d * 7919 + 17; const r = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const pal = ['#ff5fa2', '#f2c230', '#ff5fa2', DORADO, '#0f8b8d', '#ff5fa2'];
  const k = d % pal.length, c1 = pal[k], c2 = pal[(k + 2) % pal.length], c3 = pal[(k + 4) % pal.length];
  const esq = ['0 0 90px 0', '90px 0 0 0', '0 90px 0 0', '0 0 0 90px'][Math.floor(r() * 4)];
  const cx = 44 + r() * 26, cs = 90 + r() * 40, rx = 70 + r() * 18, rh = 110 + r() * 50;
  const cl = climaDe(d), nom = tr({ sol: 'Sunny', nublado: 'Cloudy', lluvia: 'Rain', tormenta: 'Storm' }, { sol: 'Soleado', nublado: 'Nublado', lluvia: 'Lluvia', tormenta: 'Tormenta' })[cl.tipo];
  const capa = {
    sol: `<div class="pt-sol"></div>`,
    nublado: `<div class="pt-nube n1"></div><div class="pt-nube n2"></div>`,
    lluvia: `<div class="pt-lluvia"></div>`,
    tormenta: `<div class="pt-lluvia oscura"></div><div class="pt-rayo"></div>`,
  }[cl.tipo];
  pedirClima(d);
  return `<div class="pt-fondo ${cl.tipo}"></div><div class="pt-puntos"></div>
    <div class="pt-bloque" style="background:${c1};border-radius:${esq}"></div>
    <div class="pt-raya" style="left:${rx}%;height:${rh}px;background-color:${c3.startsWith('linear') ? '#c08f2c' : c3}"></div>
    <div class="pt-circ" style="left:${cx}%;width:${cs}px;height:${cs}px;background:${c2}"></div>
    ${capa}<div class="pt-num">${d}</div><div class="pt-zig"></div>${fechaPortada(d)}
    <div class="pt-clima"><span class="pt-l1"><span class="pt-desc">${nom}</span><span class="pt-gr">, ${cl.t}°</span></span><small>${cl.real ? tr('forecast', 'pronóstico') : tr(`typical for ${mesTxt()}`, `típico de ${mesTxt()}`)}</small></div>`;
}

// Ola 3 (LED-281): la fecha del día va dentro de la portada (antes se repetía debajo en un título grande).
function fechaPortada(d) { return `<div class="pt-fecha"><b>${esc(diaLargo(d))}</b></div>`; }
// Portada Olivetti (Pintori): numeral gigante y formas planas que se superponen; la forma grande cambia con el clima
function portadaOli(d) {
  const cl = climaDe(d), nom = tr({ sol: 'Sunny', nublado: 'Cloudy', lluvia: 'Rain', tormenta: 'Storm' }, { sol: 'Soleado', nublado: 'Nublado', lluvia: 'Lluvia', tormenta: 'Tormenta' })[cl.tipo];
  pedirClima(d);
  const barras = Array.from({ length: 5 }, (_, i) => `<i style="height:${[7, 5, 4, 3, 2][i]}px"></i>`).join('');
  return `<div class="ol-fondo ${cl.tipo}"></div><div class="ol-mes">${esc(MESE_IT[(VIAJE.mes || 1) - 1])} ${VIAJE.anio || ''}</div>
    <div class="ol-a ${cl.tipo}"></div><div class="ol-b"></div><div class="ol-c"></div><div class="ol-d"></div><div class="ol-barras">${barras}</div>
    ${cl.tipo === 'lluvia' || cl.tipo === 'tormenta' ? '<div class="ol-lluvia"></div>' : ''}
    <div class="ol-num">${d}</div><div class="ol-regla"></div>${fechaPortada(d)}
    <div class="ol-clima"><b>${nom} ${cl.t}°</b><small>${cl.real ? tr('forecast', 'pronóstico') : tr(`typical for ${mesTxt()}`, `típico de ${mesTxt()}`)}</small></div>`;
}

// Ola 1: lo que ocupa el día d (plan vivo con hora y comidas elegidas). No usa TODO_DIA: ese se queda con el último día que tuvo hilo.
const ocupaDia = d => [...vivos(E.plan).filter(p => p.d === d && p.h), ...E.slots.filter(s => s.d === d && s.elegido).map(s => ({ id: 's-' + s.id, h: s.reserva_hora || s.h || MOMENTO_H[s.momento], quien: 'ambos', txt: L(s.elegido)?.nombre || s.elegido, lugar_id: s.elegido, dur_min: 90 }))];
// Ola 5 (LED-067): una actividad puede guardarse sin hora (h = ''); vive al final del día y no entra en horarios, choques ni margen.
const tieneHora = p => /^\d{1,2}:\d{2}/.test(String(p?.h || '').trim());
let SIN_HORA = [];
function sinHoraHTML() {
  if (!SIN_HORA.length) return '';
  return `<section class="sin-hora" aria-label="${esc(tr('No time set', 'Sin hora'))}"><h3 class="sin-hora-t">${tr('No time set', 'Sin hora')}</h3>${SIN_HORA.map(p => `<div class="paso sin-hora-fila ${esc(p.quien || 'ambos')}"><div class="cuerpo"><div class="paso-cab"><h3><button type="button" class="hj-nombre" data-ficha="${esc(p.id)}" aria-label="${esc(tr(`Open details for ${txt(p, 'txt')}`, `Ver ficha de ${txt(p, 'txt')}`))}">${esc(txt(p, 'txt'))}</button></h3><button class="liga editar" data-plan="${esc(p.id)}" aria-label="${esc(tr(`Edit ${txt(p, 'txt')}`, `Editar ${txt(p, 'txt')}`))}">${tr('Edit', 'Editar')}</button></div>${p.boleto_obligatorio && !p.reservado ? `<div class="acc"><span class="chip mal">${tr('Ticket needed', 'Falta entrada')}</span></div>` : ''}${p.nota ? `<div class="meta">${esc(p.nota)}</div>` : ''}</div></div>`).join('')}</section>`;
}
// R9 (S03.2): la coincidencia de los dos ya vale como cena acordada aunque falte el toque de «Decidir»: aparece en su día (con su estado).
function lugarAcordado(s) {
  if (!s || s.estado !== 'abierto' || !esAncla(s, E.slots) || !puedeVotar(E.acuerdos) || estadoEnvio(ENV() || [], s.id, YO) !== 'ambos') return null;
  const r = resultadoSellado(s, E.candidatas, VOT(), turnoEmpate(E.slots, primerTurnoAcordado(E.acuerdos)), YO, ENV());
  return r.tipo === 'elegida' ? r.lugar_id : null;
}
// D-N1: con la barra de pestañas fija, la hora y el título de la primera actividad terminan al menos 12 px sobre ella. Si no caben los avisos
// propios, se deja uno (el más grave) y lo demás va a «N avisos más»; si aún no cabe, esa fila se compacta a una línea.
// Lo que debe quedar sobre la barra: el título de la primera actividad o, si esa fila es el traslado, la fila completa (hora, ruta y boleto).
// Integrador (cuarta calificación de Day, D-N1): en la fila compacta el contador es corto («4 más») para dejarle el ancho al aviso, que se lee entero en
// hasta tres renglones; el nombre accesible del contador sigue siendo el largo.
const textoMasAvisos = n => [tr(`${n} more`, `${n} más`), tr(`${n} more ${n === 1 ? 'alert' : 'alerts'} for this day`, `${n} ${n === 1 ? 'aviso más' : 'avisos más'} para este día`)];
// En la cabecera del Día el encime dice primero QUÉ pasa y luego con qué: si el renglón se corta, lo que se pierde es el final del segundo nombre, no el sentido.
const txtAvisoDia = h => { const s = aTi(h); if (h.regla !== 'choque_horario') return s;
  const m = s.match(/^(.*) (?:se enciman para|overlap for) (.*)$/); if (!m) return s;
  // vuelta10a (D-N5): a quien mira se le dice «para ti», no su nombre (el mismo texto en Pendientes conserva el nombre).
  const q = m[2] === nombre(YO) ? tr('you', 'ti') : m[2];
  return tr(`They overlap for ${q}: ${m[1]}`, `Se enciman para ${q}: ${m[1]}`); };
// vuelta10a (D-N5): en la fila compacta, si el aviso de encime no cabe en sus tres renglones, cada nombre se acorta a lo que quepa (dos palabras con contenido; si aun así no, una) y las horas se
// conservan. El texto completo va en el aria-label del aviso y sigue entero en Pendientes. Sin estado: cada llamada parte del texto completo (data-largo).
const CONECTORES = /^(a|al|de|del|la|el|los|las|un|una|y|e|o|en|con|por|para|sin|di|da|il|lo|le|the|of|at|in|on|and|an|to|for|with)$/i;
function acortarNombre(t, palabras) {
  const w = String(t).trim().split(/\s+/); if (w.length <= palabras) return w.join(' ');
  let n = 0, k = 0; while (k < w.length && k < 4) { if (!CONECTORES.test(w[k])) n++; k++; if (n >= palabras) break; }
  return w.slice(0, k).join(' ');
}
const RANGO_ENC = '(\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2})';
function partirEncime(s) {
  const m = String(s).match(new RegExp(`^(?:Se enciman para|They overlap for) (.*?): (.*) \\(${RANGO_ENC}\\) (?:y|and) (.*) \\(${RANGO_ENC}\\)$`));
  return m ? { q: m[1], a: m[2], ra: m[3], b: m[4], rb: m[5] } : null;
}
const fraseEncime = (p, palabras) => { const a = acortarNombre(p.a, palabras), b = acortarNombre(p.b, palabras);
  return tr(`They overlap for ${p.q}: ${a} (${p.ra}) and ${b} (${p.rb})`, `Se enciman para ${p.q}: ${a} (${p.ra}) y ${b} (${p.rb})`); };
// v53: el aviso del vuelo que no alcanza, plegado en un teléfono chico, se cortaba antes de los minutos: ahí van primero los minutos; el texto entero queda en el nombre accesible y en Pendientes.
function avisoVueloCorto(s) {
  const m = /^(.*?) (?:y|and) (.*?) (?:empieza a las|starts at) (\d{1,2}:\d{2}): (?:quedan solo|only) (\d+) /.exec(String(s));
  return m ? tr(`Only ${m[4]} min: ${m[1]} and ${m[2]} (${m[3]})`, `Solo ${m[4]} min: ${m[1]} y ${m[2]} (${m[3]})`) : null;
}
function ajustarAvisos() {
  for (const b of document.querySelectorAll('#cab-dia .avisos .aviso[data-largo]')) {
    const sp = b.children[1], largo = b.dataset.largo, p = partirEncime(largo), v = p ? null : avisoVueloCorto(largo); if (!sp || (!p && !v)) continue;
    sp.textContent = largo; b.removeAttribute('aria-label');
    if (!b.closest('.avisos.compacto') || getComputedStyle(b).display === 'none') continue;
    const corta = () => sp.scrollHeight > sp.clientHeight + 1;
    if (!corta()) continue;
    if (v) { sp.textContent = v; b.setAttribute('aria-label', largo); continue; }
    // Un nombre más corto no debe confundirse con el otro («Prueba» y «Prueba»): si quedaran iguales, no se pasa a una palabra.
    for (const palabras of [2, 1]) { if (palabras === 1 && acortarNombre(p.a, 1) === acortarNombre(p.b, 1)) break; sp.textContent = fraseEncime(p, palabras); if (!corta()) break; }
    // Último recurso: las horas sin paréntesis (cuatro caracteres menos).
    if (corta()) sp.textContent = sp.textContent.replace(/\((\d{1,2}:\d{2}-\d{1,2}:\d{2})\)/g, '$1');
    if (corta()) sp.textContent = sp.textContent.replace('for both of you', 'for both');
    b.setAttribute('aria-label', largo);
  }
}
// vuelta7b: «N avisos más» del Día lleva a Pendientes y, en vez de dejar al principio los pendientes de todos los días mezclados, va al primero de ESE día (cada renglón trae data-d), lo
// enfoca y lo resalta un momento. Sin filtro nuevo: si el día no tiene renglón visible en Pendientes, se queda arriba como antes.
function irAFalta(d) {
  TAB = 'falta'; pintar(); scrollTo(0, 0);
  const raiz = $('#t-falta'), el = raiz && [...raiz.querySelectorAll('[data-d]')].find(x => x.dataset.d === String(d)), fila = el && (el.closest('.hall, .hall-lig, .hall-mover') || el);
  if (!fila) return;
  for (let p = fila.parentElement; p && p !== raiz; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
  if (!fila.matches('button, a[href]')) fila.tabIndex = -1;
  fila.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  fila.focus({ preventScroll: true });
  fila.classList.add('resalta-dia'); setTimeout(() => fila.classList.remove('resalta-dia'), 2500);
}
const filaClave = paso => paso.matches('.tras-fila') ? paso : paso.querySelector('h3, .quien-t') || paso;
function encajarAvisos() {
  const av = $('#cab-dia .avisos'), paso = $('#dia .hilo .paso, #dia .hilo .pasox'), barra = $('#tabs');
  if (!av || !paso || !barra || !av.querySelector('.aviso')) return;
  // Integrador: solo con la barra abajo (teléfono); en pantalla ancha la barra va arriba y no tapa nada. El total se fija en la primera
  // llamada de cada pintada (el contenedor es nuevo en cada una), para que una segunda llamada no sume otra vez los que ya escondió.
  if (barra.getBoundingClientRect().top < innerHeight / 2) return;
  if (av.dataset.total == null) av.dataset.total = av.querySelectorAll('.aviso').length + (+av.querySelector('.liga')?.dataset.n || 0);
  const vis = [...av.querySelectorAll('.aviso')], total = +av.dataset.total, t = filaClave(paso);
  // s_vuelta7a (N10): el aviso de «no se pudo cargar» (#r9-carga) ocupa lugar arriba de todo pero no es parte del plan: su altura no cuenta,
  // para que un aviso de tiempo cuyas tablas sí cargaron no se esconda en «N avisos más» solo porque otra tabla falló.
  const altoCarga = () => { const c = $('#r9-carga'); return c && !c.hidden ? c.getBoundingClientRect().height + (parseFloat(getComputedStyle(c).marginBottom) || 0) : 0; };
  // s_vuelta9b (N10): lo mismo con la barra «Servidor no disponible»: fija, la página baja el relleno de arriba; en el flujo, ocupa su propia altura.
  const altoOffline = () => { const o = $('#offline'); if (!o || o.hidden) return 0; return getComputedStyle(o).position === 'fixed' ? (parseFloat(getComputedStyle(document.body).paddingTop) || 0) : o.getBoundingClientRect().height + (parseFloat(getComputedStyle(o).marginBottom) || 0); };
  const cabe = () => t.getBoundingClientRect().bottom + scrollY - altoCarga() - altoOffline() <= barra.getBoundingClientRect().top - 12;
  const poner = k => {
    vis.forEach((b, i) => { b.style.display = i >= k ? 'none' : ''; });
    const n = total - k; let l = av.querySelector('.liga');
    if (n <= 0) { l?.remove(); return; }
    if (!l) { l = document.createElement('button'); l.className = 'liga'; l.dataset.ir = 'falta'; l.onclick = () => irAFalta(DIA); av.appendChild(l); }
    l.dataset.n = n;
    if (NOCARGO_H.length) { l.textContent = tr(`More alerts${av.classList.contains('compacto') ? '' : ' for this day'}`, `Más avisos${av.classList.contains('compacto') ? '' : ' para este día'}`); return; } // sin todas las tablas no se da el conteo
    const [corto, largo] = textoMasAvisos(n);
    if (av.classList.contains('compacto')) { l.textContent = corto; l.setAttribute('aria-label', largo); } else { l.textContent = largo; l.removeAttribute('aria-label'); }
  };
  if (cabe()) return;
  let k = vis.filter(b => b.style.display !== 'none').length;
  while (k > 1 && !cabe()) poner(--k);
  if (!cabe()) { av.classList.add('compacto'); poner(1); }
}
// D-R1: la cabecera del día se compacta por pasos medidos hasta que la primera fila del hilo (o, si es el traslado, la fila completa con hora, ruta y
// boleto) termine 12 px sobre la barra: 1) la cadena del día de cambio a su título (los pasos siguen a un toque), 2) los avisos a «N avisos más»
// (encajarAvisos), 3) la portada a media escala, 4 y 5) la tarjeta del día apretada y sin el renglón de actividades (vuelta7b). Sin estado: cada llamada parte de la cabecera completa. Solo con la barra abajo y fuera del modo
// «en viaje» (esa cabecera ya es la corta). Con conAvisos falso (girar o cambiar el tamaño) no se tocan los avisos.
function encajarCabecera(conAvisos) {
  const barra = $('#tabs'), cab = $('#cab-dia'), por = $('#portada'), cc = $('#dia .hilo .cadena-cambio');
  if (!barra || !cab || !por) return;
  por.classList.remove('corta', 'apretada'); cab.classList.remove('apretada', 'sin-linea');
  if (cc) { cc.classList.remove('corta', 'apretada'); cc.querySelector('.cc-mas')?.remove(); }
  const paso = $('#dia .hilo .paso, #dia .hilo .pasox');
  const activo = barra.getBoundingClientRect().top >= innerHeight / 2 && !cab.classList.contains('en-viaje') && paso?.offsetHeight;
  if (!activo) { if (conAvisos) encajarAvisos(); return; }
  const t = filaClave(paso);
  const cabe = () => t.getBoundingClientRect().bottom + scrollY <= barra.getBoundingClientRect().top - 12;
  if (!cabe() && cc) {
    cc.classList.add('corta');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cc-mas'; b.setAttribute('aria-expanded', 'false');
    b.textContent = tr('Show steps', 'Ver pasos');
    b.onclick = () => { const abre = cc.classList.toggle('corta') === false; b.setAttribute('aria-expanded', String(abre)); b.textContent = abre ? tr('Hide steps', 'Ocultar pasos') : tr('Show steps', 'Ver pasos'); };
    cc.querySelector('h3').after(b);
  }
  if (conAvisos) encajarAvisos();
  if (!cabe()) por.classList.add('corta');
  // vuelta7b (D-N3): 4) teléfonos muy bajos (320×568): la tarjeta «Lo primero del día» (o «Antes del viaje») con menos margen y relleno, como en el modo «en viaje»; 5) si aún no, se
  // oculta el renglón «N actividades juntos» (el hilo ya dice lo mismo). Solo corre si los pasos anteriores no bastaron, así que a 360 px o más no se toca nada.
  if (!cabe()) { cab.classList.add('apretada'); por.classList.add('apretada'); cc?.classList.add('apretada'); }
  if (!cabe()) cab.classList.add('sin-linea');
}
// vuelta10a (D-N6): la fecha de la portada se lee entera. Si el nombre completo no cabe en su placa, se pone la abreviatura propia del día (nivel 1: «Mié 5 de mayo»; nivel 2: «Mié 5 may»,
// en inglés «Wed, May 5» y «Wed 5»); nunca puntos suspensivos a media palabra. Cada llamada parte del texto completo (sin estado entre pintadas). El título accesible del día ya dice el nombre entero.
function ajustarFecha() {
  const f = $('#portada .pt-fecha b'); if (!f) return;
  if (!f.dataset.largo) f.dataset.largo = f.textContent;
  f.textContent = f.dataset.largo; delete f.dataset.abrev;
  const cabe = () => f.scrollWidth <= f.clientWidth + 1;
  if (cabe()) return;
  const m3 = mesTxt().slice(0, 3).toLowerCase(), niveles = [tr(`${dowl(DIA)}, ${diaMes(DIA)}`, `${dowl(DIA)} ${diaMes(DIA)}`), tr(`${dowl(DIA)} ${DIA}`, `${dowl(DIA)} ${DIA} ${m3}`)];
  for (const [i, t] of niveles.entries()) { f.textContent = t; f.dataset.abrev = String(i + 1); if (cabe()) break; }
}
const encajarDia = () => { encajarCabecera(true); ajustarFecha(); ajustarAvisos(); };
let REENCAJE = 0;
addEventListener('resize', () => { clearTimeout(REENCAJE); REENCAJE = setTimeout(() => { if (TAB === 'dia' && $('#cab-dia')?.firstChild) { encajarCabecera(false); ajustarFecha(); ajustarAvisos(); } }, 150); });
// vuelta10a (D-S7): una sola regla para «la reserva de esta votación está cancelada»: las actividades del plan ligadas al slot reservado (estadoReserva, la misma de Reservaciones) están todas canceladas. Con otra vigente del mismo slot, no.
function slotReservaCancelada(s, cands) {
  const ligadas = s.estado === 'reservado' ? vivos(E.plan).filter(p => p.d === s.d && p.h && p.reservado && actividadEsComida(p, s, cands, porId())) : [];
  return ligadas.length > 0 && ligadas.every(p => estadoReserva(p, { tieneCancelada: planTiene('cancelada') }).conf === 'cancelada');
}
const SOLO_EN_PENDIENTES = new Set(['traslado_sin_boleto']);
function pDia() {
  const items = vivos(E.plan).filter(p => p.d === DIA && tieneHora(p)).sort((a, b) => min(a.h) - min(b.h));
  SIN_HORA = vivos(E.plan).filter(p => p.d === DIA && !tieneHora(p));
  const slots = E.slots.filter(s => s.d === DIA && (s.elegido || lugarAcordado(s))).map(s => { const ac = !s.elegido ? lugarAcordado(s) : null, id = s.elegido || ac, nm = L(id)?.nombre || id; return { id: 's-' + s.id, h: s.reserva_hora || s.h || MOMENTO_H[s.momento], quien: 'ambos', txt: ac ? tr(`${cap(momentoEn(s.momento))} agreed: ${nm} (needs confirming)`, `${cap(momentoEn(s.momento))} acordada: ${nm} (falta confirmar)`) : tr(`${cap(momentoEn(s.momento))} at ${nm}`, `${cap(momentoEn(s.momento))} en ${nm}`), lugar_id: id, estado: s.estado, ...(slotReservaCancelada(s, E.candidatas.filter(c => c.slot_id === s.id)) ? { cancelada: true } : {}), dur_min: 90 }; });
  const todo = [...items, ...slots].sort((a, b) => min(a.h) - min(b.h));
  const juntos = todo.filter(p => p.quien === 'ambos').length;
  const prox = todo.find((p, i) => p.quien === 'ambos' && i > 0 && todo[i - 1].quien !== 'ambos');
  // v51 (V3, decisión del dueño): el aviso «traslado sin boleto» se dice solo en Pendientes; Día no lo repite (ni en los avisos, ni arriba, ni en la fila del traslado).
  const hall = H.filter(h => h.d === DIA && !SOLO_EN_PENDIENTES.has(h.regla)).sort(ordenAvisosDia);
  const hotel = vivos(E.hoteles).find(h => h.desde <= DIA && DIA < h.hasta);
  const tras = vivos(E.traslados).filter(t => t.d === DIA);
  const coords = coordsPlan;
  const esHoy = hoyEsDia() === DIA, mH = min(horaRoma());
  // «Sigue» es lo que de verdad sigue para esta persona; si eso no tiene lugar con coordenadas no hay a dónde mandar, y no se salta a lo siguiente que sí las tenga
  const sigue = todo.find(p => (p.quien === 'ambos' || p.quien === YO) && (!esHoy || finMin(p) > mH)), sig = sigue && coords(sigue) ? sigue : null;
  let sigTxt = '';
  if (sig) {
    const [la, lo] = coords(sig), yo = miPos();
    const tSig = yo ? tramoEntre([yo.lat, yo.lng], [la, lo], CIUDAD[DIA]) : null; // v53 (DIA-05): la misma regla y la misma cifra que el tramo del Día
    // vuelta7b (D-N4): si un traslado de ese día sale antes que esta actividad, la tarjeta no puede llamarse «lo primero» (ni «lo siguiente»): dice «primera actividad».
    const antesTras = tras.some(t => t.sale && min(t.sale) < min(sig.h) && (!esHoy || min(t.sale) > mH));
    sigTxt = `<div class="siguiente"><div class="x"><small>${esHoy ? (antesTras ? tr('Next activity', 'Siguiente actividad') : tr('Up next', 'Lo siguiente')) : (antesTras ? tr('First activity', 'Primera actividad') : tr('First of the day', 'Lo primero del día'))}, ${esc(sig.h)}</small><b>${esc(txt(sig, 'txt'))}</b>${tSig ? `<small>${textoTramoModo(tSig)}</small>` : ''}</div>
      <a class="boton prim" href="${tSig ? irDe([yo.lat, yo.lng], [la, lo], tSig.enlace) : irA(la, lo)}" target="_blank" rel="noopener">${tr('Directions', 'Cómo llegar')}</a>${esHoy ? `<button class="aqui" data-id="${esc(sig.id)}">${tr('I\'m here', 'Ya llegué')}</button>` : ''}</div>`;
  }
  const faltanDias = Math.ceil((fecha(PRIMERO()) - Date.now()) / 864e5), planeando = faltanDias > 30;
  // «Antes del viaje» habla del día que se está viendo: el pendiente rojo de ESTE día o el hotel de ESTA noche. Antes salía en los 16 días
  // el primero de toda la lista (el hotel de la primera ciudad, aun viendo la última); la lista completa vive en Pendientes.
  const rojosG = agrupar(H).filter(h => h.sev === 'rojo' && !SOLO_EN_PENDIENTES.has(h.regla)), deEsteDia = h => h.regla === 'noche_sin_hotel' ? (h.noches || [h.d]).includes(DIA) : h.d === DIA;
  const antes = planeando ? rojosG.find(h => deEsteDia(h) && esMio(h)) || rojosG.find(deEsteDia) : rojosG[0];
  // Un aviso, una vez: si el hotel de esta ciudad ya sale arriba («Antes del viaje»), no se repite en los avisos del día ni al pie.
  const hotelArriba = !!(planeando && antes?.regla === 'noche_sin_hotel' && (antes.ciudad || CIUDAD_NOCHE[antes.d]) === CIUDAD_NOCHE[DIA]);
  const avisosDia = hall.filter(h => !(hotelArriba && h.regla === 'noche_sin_hotel'));
  const hotelDicho = hotelArriba || avisosDia[0]?.regla === 'noche_sin_hotel';
  // D04 / LED-115: durante el viaje lo primero es «¿qué toca ahora?»: tarjeta y plan arriba; portada más baja (misma gráfica, a escala)
  // y avisos, bienvenida de la ciudad y buscador después del plan. Antes del viaje el orden no cambia.
  const enViaje = !!hoyEsDia(), benv = benvHTML();
  $('#portada').className = 'v' + (DIA % 3) + (enViaje ? ' en-viaje' : '');
  $('#portada').innerHTML = portada(DIA);
  $('#cab-dia').classList.toggle('en-viaje', enViaje);
  // Antes del viaje, con la línea destacada de «Antes del viaje» arriba, los demás avisos del día (voto de la cena, etc.) se cuentan en «N avisos más»: no son otra tarjeta sobre el plan.
  const plegarAvisos = !enViaje && planeando && !!antes, avisosVis = plegarAvisos ? avisosDia.filter(h => pesoDia(h) > 0).slice(0, 1) /* integrador: un encime real de ese día nunca se pliega */ : avisosDia.filter(esAvisoPropio).slice(0, 2).length ? avisosDia.filter(esAvisoPropio).slice(0, 2) : avisosDia.slice(0, 1);
  const avisosH = avisosDia.length ? `<div class="avisos${plegarAvisos && avisosVis.length ? ' compacto' : '' /* integrador: plegado, el encime va en la misma línea que «N más» y no empuja el plan */}">${avisosVis.map(h => `<button class="aviso ${sevYo(h.sev)} ${esMio(h) ? 'tuyo' : ''}" data-ir="${/ancla|voto/.test(h.regla) ? 'comer' : 'falta'}" data-largo="${esc(txtAvisoDia(h))}"><span class="s ${sevYo(h.sev)}"></span><span>${esc(txtAvisoDia(h))}</span><i aria-hidden="true"></i></button>`).join('')}${avisosDia.length > avisosVis.length && !NOCARGO_H.length ? `<button class="liga" data-ir="falta" data-n="${avisosDia.length - avisosVis.length}"${plegarAvisos && avisosVis.length ? ` aria-label="${esc(textoMasAvisos(avisosDia.length - avisosVis.length)[1])}"` : ''}>${esc(textoMasAvisos(avisosDia.length - avisosVis.length)[plegarAvisos && avisosVis.length ? 0 : 1])}</button>` : ''}</div>` : '';
  $('#cab-dia').innerHTML = `<div id="compromiso"></div>${enViaje ? '' : benv}${bienvHTML()}<h2 class="titulo-dia sr"><b>${diaLargo(DIA)}</b><span>, </span><span>${cc(DIA)}</span></h2>
    <p class="linea-dia"><b>${tr(`${juntos} shared ${juntos === 1 ? 'activity' : 'activities'}`, `${juntos} ${juntos === 1 ? 'actividad juntos' : 'actividades juntos'}`)}</b>${prox && hoyEsDia() !== DIA ? tr(`, meet-up at ${esc(prox.h)}`, `, cita a las ${esc(prox.h)}`) : ''}</p>
    ${planeando ? (antes ? (antes.regla === 'noche_sin_hotel' ? `<details class="antes-hotel"><summary><span class="s rojo" aria-hidden="true"></span><span class="x"><small>${tr('Before you go', 'Antes del viaje')}: </small>${esc(aTi(antes))}</span></summary>${botonesHotel(antes.d, antes.ciudad || CIUDAD_NOCHE[antes.d] || '', antes.hasta ?? '')}</details>` : `<div class="siguiente grande"><div class="x"><small>${tr('Before you go', 'Antes del viaje')}</small><b>${esc(aTi(antes))}</b></div>${fHall(antes).replace('class="hall fila"', 'class="prim solo-verbo"')}</div>`) : '') : sigTxt}
    ${NOCARGO_H.length ? lineaSinCarga(NOCARGO_H) : ''}${enViaje ? '' : avisosH}`;
  $('#cab-dia').querySelectorAll('[data-bienv]').forEach(b => b.onclick = () => cerrarBienv(b.dataset.bienv));
  pintarCompromiso();
  const enfoque = document.activeElement?.id === 'q-hj';
  TODO_DIA = todo; // también en un día vacío: si no, la ficha calcula la hora con el día anterior
  $('#dia').innerHTML = `
    <h2 class="sr">${tr('Plan for the day', 'Plan del día')}</h2>
    <div class="hilo">${todo.length || tras.length ? hiloHTML(todo) : cadenaDiaHTML() + (SIN_HORA.length || sinCargaDe('dia:vacio').length ? '' : `<p class="vacio">${tr('Nothing planned for this day yet. Add the first thing, or ask the assistant.', 'Todavía no hay nada planeado este día. Agrega lo primero o pídele ayuda al asistente.')}</p>`)}</div>${sinHoraHTML()}
    ${enViaje ? `<div class="tras-hilo">${avisosH}${benv}${busquedaHTML()}</div>` : ''}
    ${enViaje ? '' : busquedaHTML()}
    ${reservasDia().length ? `<details class="avanzado" id="d-boletos"><summary>${tr('Tickets on this phone', 'Boletos en este teléfono')}<small class="boletos-para">${paraBoletos()}</small></summary><div id="boletos"></div></details>` : ''}
    <p class="base">${hotel ? `${tr('You\'re staying at', 'Te quedas en')} <b>${esc(hotel.nombre)}</b>${hotel.direccion ? ', ' + esc(hotel.direccion) : ''}` : hotelDicho || sinCargaDe('dia:hotel_de_la_noche').length ? '' : DIA === ULTIMO() ? '' : `<span class="falta">${tr('No hotel for tonight yet', 'Todavía no hay hotel para esta noche')}</span>`}</p>
    <div class="pie-dia"><button id="nuevo-item" class="liga hj-manual">${tr('Add activity', 'Agregar actividad')}</button>${hoyEsDia() === DIA ? `<button id="gps">${tr('Share location · up to 2 hours', 'Compartir ubicación · hasta 2 horas')}</button>` : ''}</div>
    ${hoyEsDia() === DIA ? `<p class="tenue">${tr(`Only ${nombre(OTRO())} sees your location, and it clears itself after 2 hours.`, `Solo ${nombre(OTRO())} ve tu ubicación, y se borra sola a las 2 horas.`)}</p>` : ''}
    ${recosHTML(CIUDAD[DIA], YO, nombre(OTRO()), vivos(E.plan).filter(p => p.d === DIA).flatMap(p => [p.txt, p.txt_en, txt(p, 'txt'), p.lugar, p.lugar_id ? 'id:' + p.lugar_id : null]).filter(Boolean), { osv: nombre('osv'), lau: nombre('lau') }, DIA, undefined, ocupaDia(DIA).map(p => { const c = coordsPlan(p); return c ? { nombre: txt(p, 'txt'), lat: c[0], lng: c[1], h: p.h } : null; }).filter(Boolean), hospedajeDia(), hoyEsDia() === DIA ? min(horaRoma()) : null, encajeReco)}
    ${sinCargaDe('dia:agregar_lugar').length ? '' : `<button id="quiero-lugar" class="ancho">${tr('Add a place', 'Agregar un lugar')}</button>`}`;
  $('#dia').querySelectorAll('[data-reco]').forEach(b => b.onclick = async () => {
    const r = reco(b.dataset.reco); if (!r) return;
    // LED-065: va al primer hueco libre donde cabe (en el carril de quien va: lo de «los dos» ocupa a ambos) y, si se conoce, dentro del horario del lugar; si no cabe, lo dice.
    // v51 (A1): la disponibilidad de cada quien ese día (vuelos, traslados, llegadas, lo del plan con hora y las comidas elegidas: reglas.js disponibilidadDia)
    // y el horario del lugar si se conoce. Si no cabe, NO se guarda: se dice por qué y se ofrece otra fecha donde sí cabe.
    // v51 (A2): lo guardado conserva el punto del mapa de la recomendación (y su lugar, si existe en la base).
    const quien = r.para === 'ambos' ? 'ambos' : r.para, dur = r.dur_min > 0 ? +r.dur_min : 60, hi = horarioInfo(r);
    const huecoEn = d => huecoConViaje({ disp: ajustarPorCiudad(dispDia(d, quien), r.ciudad), dur, franjas: franjasReco(r, d), viaje: viajeDesde(r, d) });
    const hu = huecoEn(DIA);
    if (!hu.cabe) {
      const otra = DIAS.filter(d => d !== DIA && (!r.ciudad || String(CIUDAD[d] || '').slice(0, 4) === String(r.ciudad).slice(0, 4) || recosDeCiudad(CIUDAD[d], [r]).length > 0 /* v53 (COMER-10): también los días de la ciudad de la excursión */) && !cerradoRecoEseDia(r, d)).sort((a, b) => Math.abs(a - DIA) - Math.abs(b - DIA) || a - b).find(d => huecoEn(d).cabe);
      const por = textoNoCabe(hu, { nombre: nombreReco(r), d: DIA, quien, yo: YO }) + tr(' Nothing was saved.', ' No se guardó.');
      const alt = otra ? tr(` It fits on ${diaMes(otra)} at ${hhmm(huecoEn(otra).ini)}.`, ` Cabe el ${diaMes(otra)} a las ${hhmm(huecoEn(otra).ini)}.`) : tr(' No other day of the trip in this city has a free gap for it.', ' Ningún otro día del viaje en esta ciudad tiene un hueco libre para esto.');
      return toast(por + alt, undefined, otra ? { txt: tr(`See ${diaMes(otra)}`, `Ver el ${diaMes(otra)}`), fn: () => { DIA = otra; pintar(); scrollTo(0, 0); } } : null);
    }
    const sinHorario = franjasReco(r, DIA) === null, h = sinHorario ? '' : hhmm(hu.ini) /* v54: sin horario conocido no se inventa una hora: entra al día sin hora */, lat = Number(r.lat), lng = Number(r.lng), punto = Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? { lat, lng } : {}, lid = L(r.id)?.id ? { lugar_id: r.id } : {};
    const w = await escribe('plan', { d: DIA, h, quien, txt: r.nombre, lugar: r.nombre, ...(r.nombre_en && planTiene('txt_en') ? { txt_en: r.nombre_en } : {}), dur_min: r.dur_min, origen: 'recomendacion', ...punto, ...lid, ...(pideReserva(r) ? { boleto_obligatorio: true } : {}) }); const id = w?.[0]?.id; if (!w) return;
    const dem = r.dur_min > 0 ? '' : tr(' The length is an estimate (60 min).', ' La duración es una estimación (60 min).');
    const cuando = sinHorario ? tr(`Added ${nombreReco(r)} to ${diaMes(DIA)} with no time: its opening hours are not checked. Set the time once you confirm them.`, `Se agregó ${r.nombre} al ${diaMes(DIA)} sin hora: su horario no está comprobado. Ponle la hora cuando lo confirmes.`) : tr(`Added ${r.nombre} to ${diaMes(DIA)} at ${h}, the first free gap that fits for ${quien === 'ambos' ? 'both of you' : quien === YO ? 'you' : nombre(quien)}.${hi && !hi.firme ? ' ' + tr('Its hours are still to confirm.', 'Su horario está por confirmar.') : ''}`, `Se agregó ${r.nombre} al ${diaMes(DIA)} a las ${h}, el primer hueco libre donde cabe para ${quien === 'ambos' ? 'los dos' : quien === YO ? 'ti' : nombre(quien)}.${hi && !hi.firme ? ' Su horario está por confirmar.' : ''}`);
    toast(cuando + dem, id ? () => borrarSuave('plan', id) : undefined);
  });
  const bQuieroLugar = $('#quiero-lugar'); if (bQuieroLugar) bQuieroLugar.onclick = () => ASIS_OFF ? (scrollTo(0, 0), $('#q-hj')?.focus()) : asistente(tr('I want to add a place: ', 'Quiero agregar un lugar: '));
  $('#nuevo-item').onclick = () => formPlan();
  $('#t-dia').querySelectorAll('[data-sigue="cerrar"]').forEach(b => b.onclick = () => { const c = b.closest('section')?.dataset.ciudad || BENV_CIUDAD; guardarVistas(marcarVista(c, vistasBenv())); pintar(); });
  $('#dia').querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { formPlan(E.plan.find(x => x.id === b.dataset.plan)); if (b.dataset.foco === 'mapa') $('#fp-q')?.focus(); });
  if ($('#gps')) $('#gps').onclick = gps; pintarAsistente();
  const db = $('#d-boletos'); if (db) db.ontoggle = () => { if (db.open && UID) montarBoletos($('#boletos'), { usuario_id: UID, d: DIA, reservas: reservasDia() }).then(refrescarBoletosOk).catch(x => { if (x?.name !== 'CuentaCambio') $('#boletos').textContent = tr('Tickets are not available on this browser.', 'Los boletos no están disponibles en este navegador.'); }); };
  $('#t-dia').querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { if (b.classList.contains('liga') && b.dataset.ir === 'falta') return irAFalta(DIA); TAB = b.dataset.ir; pintar(); scrollTo(0, 0); });
  encajarDia(); document.fonts?.ready?.then(encajarDia); requestAnimationFrame(acomodarHoy); document.fonts?.ready?.then(acomodarHoyLuego);
  $('#t-dia').querySelectorAll('.aqui').forEach(b => b.onclick = async () => {
    if (!ubicacionPrendida()) return;
    const p = todo.find(x => String(x.id) === b.dataset.id); const [la, lo] = coords(p);
    const ok = await escribe('posiciones', { rol: YO, lat: la, lng: lo, etiqueta: p.lugar || L(p.lugar_id)?.nombre || p.txt, fuente: 'check-in', capturada_en: new Date().toISOString() }, 'rol');
    if (ok) toast(tr(Nombre(OTRO()) + ' can see you\'ve arrived.', Nombre(OTRO()) + ' ya ve que llegaste.'));
  });
  ligarHilo(enfoque);
  $('#dia').querySelectorAll('[data-pin]').forEach(b => b.onclick = () => verPin(b.dataset.pin));
  pMapa(todo);
}
// v51 (N1): encaje de una recomendación con el día (aparte de su afinidad, que no cambia): horario habitual si se conoce, el primer hueco con la misma
// disponibilidad por persona que «Agregar al día» y, si no cabe o es de una sola persona, lo que cada quien ya tiene a esa hora («posible choque»).
// Franjas de una recomendación ese día: [] si ese día cierra (cierra / dias_cerrado), si no las del lugar o las de su texto de horario; null si no se saben.
// v53 (COMER-01): el horario sale del lugar (estructurado) o del campo `horario` de la recomendación, también por día; sin ninguno, null (no se sabe).
function franjasReco(r, d) { if (cerradoRecoEseDia(r, d)) return []; const del = franjasDe({ lugar: L(r.id), texto: '', d }); return del !== null ? del : franjasHorarioReco(r, d); }
// v54: lo menos que puede tardar el camino entre un lugar y lo ya puesto ese día: la ruta calculada si existe; si no, un mínimo prudente (nunca se promete como ruta).
const viajeDesde = (x, d) => {
  const la = Number(x?.lat), ln = Number(x?.lng); if (!Number.isFinite(la) || !Number.isFinite(ln) || !(la || ln)) return null;
  const dia = ocupaDia(d);
  return o => { const p = dia.find(q => o.clave === 'plan:' + q.id || o.clave === 'comida:' + String(q.id).replace(/^s-/, '')), c = p && coordsPlan(p); if (!c) return null;
    const t = tramoEntre([la, ln], [+c[0], +c[1]], CIUDAD[d]); return t ? { min: t.ruta ? t.min : t.minimo ?? Math.floor((t.min || 0) * 0.8), ruta: !!t.ruta } : { min: 0, ruta: true }; };
};
// → { estado: 'cabe' | 'podria' | 'no', lineas }. 'cabe' solo con horario confirmado y ruta calculada a los dos lados; lo demás dice qué falta comprobar.
function encajeReco(r) {
  const quien = r.para === 'ambos' ? 'ambos' : r.para, dur = r.dur_min > 0 ? +r.dur_min : 60, hi = horarioInfo(r);
  const fr = franjasReco(r, DIA), out = [];
  out.push(fr === null ? tr('Usual hours: not known', 'Horario habitual: sin dato') : !fr.length ? tr('Usual hours: closed that day', 'Horario habitual: cerrado ese día')
    : tr(`Usual hours: ${fr.map(([a, b]) => `${hhmm(a)}–${hhmm(b % 1440 || 1440)}`).join(', ')}${hi && !hi.firme ? ' (to confirm)' : ''}`, `Horario habitual: ${fr.map(([a, b]) => `${hhmm(a)}–${hhmm(b % 1440 || 1440)}`).join(', ')}${hi && !hi.firme ? ' (por confirmar)' : ''}`));
  const hu = huecoConViaje({ disp: ajustarPorCiudad(dispDia(DIA, quien), r.ciudad), dur, franjas: fr, viaje: viajeDesde(r, DIA) });
  const falta = [fr === null || !hi?.firme ? tr('its opening hours', 'su horario') : '', hu.ruta ? '' : tr('the travel time', 'el traslado')].filter(Boolean), estado = !hu.cabe ? 'no' : falta.length ? 'podria' : 'cabe';
  if (hu.cabe) out.unshift(estado === 'cabe' ? tr('Fits: hours and route checked', 'Cabe: horario y ruta comprobados') : tr(`Might fit. Not checked: ${falta.join(' and ')}`, `Podría caber. Falta comprobar ${falta.join(' y ')}`));
  const quienTxt = quien === 'ambos' ? tr('both of you', 'los dos') : quien === YO ? tr('you', 'ti') : nombre(quien);
  if (hu.cabe) {
    // v53 (COMER-02): el hueco real (de lo anterior a lo siguiente) y, aparte, la hora que se propone para esto.
    // El hueco libre se recorta a la franja abierta donde cae la hora propuesta: es tiempo libre de la persona Y con el lugar abierto (nunca antes de que abra).
    const fz = fr?.find(([a, b]) => a <= hu.ini && hu.fin <= b); if (fz) { hu.libreDesde = Math.max(hu.libreDesde ?? hu.ini, fz[0]); hu.libreHasta = Math.min(hu.libreHasta ?? hu.fin, fz[1]); }
    const ld = Math.min(hu.ini, Math.ceil((hu.libreDesde ?? hu.ini) / 5) * 5), lh = Math.max(hu.fin, Math.floor((hu.libreHasta ?? hu.fin) / 5) * 5), desc = hu.descontado ? [', minus the least travel time', ', ya sin el camino mínimo'] : ['', ''];
    out.push(tr(`Free gap: ${hhmm(ld)} to ${hhmm(lh)} for ${quienTxt}${desc[0]}${fr === null ? ' (its opening hours are not checked)' : ''}`, `Hueco libre: de ${hhmm(ld)} a ${hhmm(lh)} para ${quienTxt}${desc[1]}${fr === null ? ' (su horario no está comprobado)' : ''}`));
    if (fr !== null) out.push(tr(`Suggested time: ${hhmm(hu.ini)} to ${hhmm(hu.fin)}`, `Hora propuesta: de ${hhmm(hu.ini)} a ${hhmm(hu.fin)}`));
    const otro = quien === 'osv' ? 'lau' : quien === 'lau' ? 'osv' : null;
    const ch = otro ? dispDia(DIA, otro).ocupados.filter(o => o.quien === otro && o.a < hu.fin && o.fin > hu.ini) : [];
    if (ch.length) out.push(tr(`Meanwhile ${otro === YO ? 'you have' : nombre(otro) + ' has'} ${ch.map(o => `«${o.txt}» (${o.h})`).join(', ')}. That is not a clash`, `Mientras tanto ${otro === YO ? 'tienes' : nombre(otro) + ' tiene'} ${ch.map(o => `«${o.txt}» (${o.h})`).join(', ')}. No es un choque`));
  } else if (hu.motivo !== 'cerrado') { const t = textoNoCabe(hu, { nombre: '·', d: DIA, quien, yo: YO }), i = t.indexOf(': '); out.push(tr("Doesn't fit this day: ", 'No cabe este día: ') + (i >= 0 ? t.slice(i + 2) : t)); }
  return { estado, lineas: out };
}
// «Lo que sigue» arriba del Día: se recalcula cada minuto y al volver a la app. Boletos: solo cuenta lo confirmado en este teléfono.
let BOL_OK = new Set();
function pintarCompromiso() {
  const n = $('#compromiso'); if (!n) return;
  let c = null; try { c = proximoCompromiso({ plan: vivos(E.plan), traslados: vivos(E.traslados), hoteles: vivos(E.hoteles), lugares: vivos(E.lugares), yo: YO, ahora: new Date(), datosLocales: false, boletosGuardados: [...BOL_OK] }); } catch { c = null; }
  n.innerHTML = compromisoHTML(c);
}
// LED-146: el plegable dice para qué es (lo de este día que pide entrada o ya está reservado) y que nada está guardado todavía.
const paraBoletos = () => { const r = reservasDia(), n = r.length, ver = r.slice(0, 2).map(x => esc(corto(x.titulo, 28))).join(', ') + (n > 2 ? tr(` and ${n - 2} more`, ` y ${n - 2} más`) : ''); return tr(`For ${ver}: needs a ticket or is booked. Save the ticket here to open it without signal.`, `Para ${ver}: pide entrada o está reservado. Guarda aquí el boleto para abrirlo sin señal.`); };
const reservasDia = () => [...vivos(E.plan).filter(p => p.d === DIA && (p.boleto_obligatorio || p.reservado)).map(p => ({ id: p.id, titulo: txt(p, 'txt'), codigo: codigoActividad(p) })), ...vivos(E.traslados).filter(t => t.d === DIA).map(t => ({ id: t.id, titulo: `${ciu(txt(t, 'de'))} → ${ciu(txt(t, 'a'))}`, codigo: t.boleto ? String(t.boleto) : '' }))];
async function refrescarBoletosOk() {
  if (!UID) return;
  try {
    await abrirBoletos(UID); const s = new Set();
    for (const r of [...vivos(E.plan).filter(p => p.boleto_obligatorio || p.reservado), ...vivos(E.traslados)]) if (await estaGuardado(r.id)) s.add(String(r.id));
    if ([...s].join() !== [...BOL_OK].join()) { BOL_OK = s; pintarCompromiso(); }
  } catch (x) { if (x?.name !== 'CuentaCambio') return; }
}
// «Benvenuti»: una vez por ciudad, al llegar (por GPS si hay permiso, si no por la fecha del itinerario).
let BENV_CIUDAD = null;
const vistasBenv = () => { try { return JSON.parse(LS.get('it27-benvenuti') || '[]'); } catch { return []; } };
const guardarVistas = v => { try { LS.set('it27-benvenuti', JSON.stringify(v)); } catch { } };
function benvHTML() {
  if (hoyEsDia() !== DIA) return '';
  const ahora = new Date(), u = ubicacionOn(), ca = ciudadActual({ ubicacion: u, pos: posSigue(), ahora });
  if (!ca?.ciudad || !tocaBenvenuti(ca.ciudad, vistasBenv())) return '';
  BENV_CIUDAD = ca.ciudad;
  const b = benvenuti(ca.ciudad, { d: DIA, hoteles: vivos(E.hoteles), transporte: TRANS, clima: climaDe(DIA), recos: todasRecos(), pos: posSigue(), h: horaRoma(ahora), ubicacion: u, ahora, en: { pago: EN_T[ca.ciudad]?.pago, operador: opT(TRANS?.ciudades?.[ca.ciudad]?.transporte_publico?.operador, false) } });
  return benvenutiHTML(b, ca.fuente);
}
// ---------- Hilo del día v2: separarse y reencontrarse, firme y flexible, tramos libres, «Ahora», vigía, búsqueda y tarjeta ----------
const LOCK = '<svg class="hj-lock" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="5.5" width="9" height="6" fill="currentColor"/><path d="M3.5 5.5V3.5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
let TODO_DIA = [], HUECO = null, HJ = null;
const coordsPlan = p => { const l = L(p.lugar_id); const lat = p.lat || l?.lat, lng = p.lng || l?.lng; return lat ? [lat, lng] : null; };
const esFirme = p => !p.cancelada && !!(p.reservado || p.estado === 'reservado');
// Ola 2 (flujo 6): «Sí, ya reservé» guarda la palabra «sí» en `reservado` (no hay columna aparte): eso es «reservado sin número», no un número de confirmación.
const SIN_NUM = v => /^\s*(s[ií]|yes)\s*$/i.test(String(v ?? ''));
// Duración de un paso (P17): la anotada, la de la recomendación del mismo nombre, o 60 min ESTIMADOS (aprox.). Lo estimado nunca se muestra como dato.
// v51 (A3): la misma regla que la disponibilidad (reglas.js duracionPlan): la anotada, la de la recomendación, la del traslado registrado que sale a esa hora,
// la escrita en el texto («unas 4 h») o 60 min estimados; `desconocida` = traslado sin hora de llegada (lo que sigue no se declara libre).
const durDe = p => p.dur_min > 0 ? { min: +p.dur_min, aprox: false } : duracionPlan(p, { traslados: vivos(E.traslados), recoDur: (recoPorNombre(p.lugar) || recoPorNombre(p.txt))?.dur_min });
// v51 (A1, B1): disponibilidad por persona un día (vuelos, traslados, llegadas, lo del plan con hora y las comidas elegidas). Una sola fuente para Día, Recomendaciones y Comer.
const comidasElegidas = d => E.slots.filter(s => s.d === d && s.elegido).map(s => ({ id: s.id, h: s.reserva_hora || s.h || MOMENTO_H[s.momento], dur_min: 90, txt: L(s.elegido)?.nombre || s.elegido }));
const dispDia = (d, quien) => disponibilidadDia({ d, quien, plan: vivos(E.plan), traslados: vivos(E.traslados), comidas: comidasElegidas(d), ultimoDia: ULTIMO(), recoDur: p => (recoPorNombre(p.lugar) || recoPorNombre(p.txt))?.dur_min || null });
const finMin = p => min(p.h) + durDe(p).min;
let APROX_IDS = new Set(), NUMS = new Map();
const normT = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const modoTxt = m => m === 'walking' ? tr('on foot', 'a pie') : tr('by taxi', 'en taxi');
const esSlot = p => String(p.id).startsWith('s-');
const numPines = todo => { const m = new Map(); let n = 0; for (const p of todo) if (coordsPlan(p)) m.set(p.id, ++n); return m; };

// Filas del hilo en orden de hora: cada plan, la separación, el reencuentro y los tramos libres de cada carril
function filasHilo(todo) {
  const rows = []; APROX_IDS = new Set();
  todo.forEach((p, i) => {
    const prev = todo[i - 1], j = p.quien === 'ambos';
    // v51 (A3): tras un traslado sin hora de llegada no se inventa la hora de separarse (sería «~1 h» después de salir).
    if (!j && prev && prev.quien === 'ambos') { const dp = durDe(prev), da = dp.aprox; if (da && !dp.desconocida) APROX_IDS.add(prev.id); rows.push({ k: 's', t: min(p.h) - 0.5, j: false, q: 'ambos', h: dp.desconocida ? '' : hh(finMin(prev)), aprox: da, sinLlegada: !!dp.desconocida, sigue: todo.slice(i + 1).some(x => x.quien === 'ambos') }); }
    rows.push({ k: j && prev && prev.quien !== 'ambos' ? 'r' : 'n', t: min(p.h), j, q: p.quien, p, i, firme: esFirme(p) });
    if (!j) {
      const sig = todo.slice(i + 1).find(x => x.quien === 'ambos' || x.quien === p.quien);
      // Tras aterrizar (un instante, no una actividad de 60 min) el hueco empieza al aterrizar: los primeros 75 a 90 min son migración y equipaje, sin ofertas; solo lo que sobre es tiempo libre.
      const aterr = esAterrizaje(p), fin = aterr ? min(p.h) + (+p.dur_min > 0 ? +p.dur_min : 0) : finMin(p);
      if (sig && min(sig.h) - fin >= 60 && aterr) {
        if (durDe(p).aprox) APROX_IDS.add(p.id); // la tarjeta sigue mostrando su «~1 h» estimado como hasta hoy
        const pt = partirHuecoAterrizaje(min(sig.h) - fin);
        rows.push({ k: 'l', t: fin + 0.1, j: false, q: p.quien, desde: hh(fin), hasta: hh(fin + pt.margen), aprox: false, margen: true, justo: pt.justo });
        if (pt.libre >= 30) rows.push({ k: 'l', t: fin + pt.margen + 0.1, j: false, q: p.quien, desde: hh(fin + pt.margen), hasta: sig.h, aprox: false });
      } else if (sig && min(sig.h) - fin >= 60 && !durDe(p).desconocida) { const da = durDe(p).aprox; if (da) APROX_IDS.add(p.id); rows.push({ k: 'l', t: finMin(p) + 0.1, j: false, q: p.quien, desde: hh(finMin(p)), hasta: sig.h, aprox: da }); }
    }
  });
  for (const t of vivos(E.traslados).filter(t => t.d === DIA)) { const m = t.sale ? min(t.sale) : NaN; rows.push({ k: 't', t: Number.isFinite(m) ? m - 0.2 : -1, j: false, q: 'ambos', tr: t }); }
  return rows.sort((a, b) => a.t - b.t);
}
// El riel es rielSVG tal cual; aquí solo se vacía el nodo flexible, se punteada el carril libre y se quita el nodo de la separación
function rielHJ(pj, r, ultimo) {
  let h = rielSVG(pj, r.j, r.q, ultimo);
  if (r.k === 's') return h.replace(/<circle[^>]*\/>/g, '');
  const oli = document.body.classList.contains('olivetti');
  if (r.k === 'l') { const X = r.q === 'lau' ? XL : XO; h = h.replace(`<i style="left:${X - 2.5}px;background:`, `<i class="pun" style="left:${X - 2.5}px;--c:`); }
  if (r.k === 'l' || (r.k === 'n' && !r.firme)) h = oli ? h.replace(/style="fill:[^;"]+;stroke/g, 'style="fill:var(--papel);stroke-width:2.5px;stroke') : h.replace(/<circle /g, '<circle style="fill:var(--papel)" ');
  return h;
}
const romaPartes = ts => { try { const f = new Intl.DateTimeFormat('en-GB', { timeZone: PAQUETE.zona, day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ts)); const g = t => +f.find(x => x.type === t).value; return { d: g('day'), m: g('hour') * 60 + g('minute') }; } catch { return null; } };
// Avisos del vigía para este día: ciudad o día, y lo de «seguridad» (para = osv) solo si soy el rol osv
function entornoDia() {
  return vivos(E.entorno || []).filter(e => (e.d === DIA || (e.d == null && e.ciudad && e.ciudad === CIUDAD[DIA])) && (e.para === 'ambos' || (e.para === 'osv' && YO === 'osv')) && !(e.hasta && new Date(e.hasta) < Date.now()));
}
function vigiaHTML(e) {
  let host = ''; try { host = new URL(e.fuente).hostname.replace(/^www\./, ''); } catch { }
  const rev = e.revisado ? `, ${tr('checked', 'revisado')} ${new Date(e.revisado).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: PAQUETE.zona })}` : '';
  return `<div class="hj-vigia ${esc(e.severidad || 'info')}" role="note"><b>${tr('Lookout alert', 'Aviso del vigía')}: ${esc(bi(e.titulo))}</b>${esc(bi(e.accion))}<div class="fu">${tr('Source', 'Fuente')}: ${/^https:\/\//.test(e.fuente || '') ? `<a href="${esc(urlHttp(e.fuente))}" target="_blank" rel="noopener">${esc(host)}</a>` : esc(e.fuente || '')}${rev}</div></div>`;
}
function etaHTML(p, i, todo) {
  const dest = coordsPlan(p); if (!dest) return '';
  // REENCUENTRO-FUTURO: sin ubicación de hoy (un día que aún no llega, o sin compartir) el tiempo es entre los lugares PLANEADOS, y se
  // dice así: «Mia, desde «Villa Farnesina»: ~12 min a pie». Nunca «a Mia le faltan», que suena a dónde está ahora. Todo es en línea recta.
  let plan = 0;
  const filas = [YO, OTRO()].map(rol => {
    const pos = hoyEsDia() === DIA ? (E.posiciones || []).find(x => x.rol === rol && reciente(x)) : null;
    const prev = todo.slice(0, i).reverse().find(x => x.quien === rol && coordsPlan(x));
    const o = pos ? [pos.lat, pos.lng] : prev ? coordsPlan(prev) : null; if (!o) return '';
    const t = tramoEntre(o, dest, CIUDAD[DIA]), n = nombre(rol);
    let linea;
    if (t && t.min == null) { if (!pos) plan++; linea = `${rol === YO ? tr('You', 'Tú') : n}: ${textoTramoModo(t)}`; } // v53 (DIA-06): sin minutos no se inventan
    else if (pos) {
      linea = !t ? (rol === YO ? tr('You are already there', 'Ya estás ahí') : tr(`${n} is already there`, `${n} ya está ahí`))
        : rol === YO ? tr(`You are ~${t.min} min away, ${modoTxt(t.modo)}`, `Te faltan ~${t.min} min, ${modoTxt(t.modo)}`)
          : tr(`${n} is ~${t.min} min away, ${modoTxt(t.modo)}`, `A ${n} le faltan ~${t.min} min, ${modoTxt(t.modo)}`);
    } else {
      plan++; const de = corto(txt(prev, 'txt'), 32);
      linea = !t ? (rol === YO ? tr(`You'll already be there (after «${de}»)`, `Ya vas a estar ahí (después de «${de}»)`) : tr(`${n} will already be there (after «${de}»)`, `${n} ya va a estar ahí (después de «${de}»)`))
        : rol === YO ? tr(`You, from «${de}»: ~${t.min} min ${modoTxt(t.modo)}`, `Tú, desde «${de}»: ~${t.min} min ${modoTxt(t.modo)}`)
          : tr(`${n}, from «${de}»: ~${t.min} min ${modoTxt(t.modo)}`, `${n}, desde «${de}»: ~${t.min} min ${modoTxt(t.modo)}`);
    }
    return `<div><span class="hj-pt ${rol}"></span><span>${esc(linea)}</span></div>`;
  }).join('');
  const nota = plan ? tr('Estimate between the planned places, in a straight line: not where you are now.', 'Estimado entre los lugares planeados, en línea recta: no es dónde están ahora.')
    : tr('Estimate from the shared location, in a straight line: not a route.', 'Estimado desde la ubicación compartida, en línea recta: no es una ruta.');
  return filas ? `<div class="hj-eta">${filas}<small>${nota}</small></div>` : '';
}
// «Voy tarde»: el bloque de reencuentro (reencuentro_ui.js) comparte el aviso dentro del toque y mueve la hora (y el día
// si cruza la medianoche). «Enviado» solo con la confirmación de ESA escritura; un rechazo vuelve a la hora confirmada.
// Cada bloque vive en un nodo propio que sobrevive al repintado del hilo (si no, el estado del aviso se perdería).
const REENC = new Map();
const sitioReencuentro = p => esSlot(p) || hoyEsDia() !== DIA ? '' : `<div class="re-sitio" data-re-id="${esc(p.id)}"></div>`;
function montarReencuentros(raiz) {
  raiz.querySelectorAll('.re-sitio').forEach(sitio => {
    const p = vivos(E.plan).find(x => String(x.id) === sitio.dataset.reId); if (!p) return;
    const l = L(p.lugar_id), c = coordsPlan(p);
    const enc = { d: p.d, h: p.h, lugar: { nombre: p.lugar || l?.nombre || txt(p, 'txt'), lat: c?.[0] ?? null, lng: c?.[1] ?? null } };
    let r = REENC.get(p.id);
    if (!r) {
      const nodo = document.createElement('div'); nodo.className = 're-caja';
      r = { nodo, h: p.h, d: p.d, ll: llegaMia(p), ocupado: false }; REENC.set(p.id, r);
      r.orig = p.h; r.inst = montarReencuentro(nodo, { encuentro: enc, titulo: txt(p, 'txt'), horaOriginal: () => r.orig, pos: () => ubicacionOn() ? posSigue() : null, alCambiarHora: x => moverEncuentro(p.id, r, x),
        confirmar: true, llegada: planTiene('llega_h') ? () => llegaMia(vivos(E.plan).find(x => x.id === p.id)) : null });
    } else if (!r.ocupado && (r.h !== p.h || r.d !== p.d || r.ll !== llegaMia(p))) { r.h = p.h; r.d = p.d; r.orig = p.h; r.ll = llegaMia(p); r.inst.actualizar({ encuentro: enc }); }
    sitio.replaceWith(r.nodo);
  });
}
// v50: toda escritura que cambia `d` de una actividad existente añade aquí su reservado_d (regla única: reservadoDAlMover en reglas.js).
// Solo si la base ya trae la columna y el día cambia de verdad; `deshacer` devuelve el valor que tenía la fila.
function resDAlCambiarDia(p, dNuevo, deshacer = false) {
  if (!p || dNuevo == null || !planTiene('reservado_d')) return {};
  if (deshacer) return { reservado_d: p.reservado_d ?? null };
  return +dNuevo === +p.d ? {} : { reservado_d: reservadoDAlMover(p, dNuevo) };
}
async function moverEncuentro(id, r, { d, h, anterior }) {
  r.ocupado = true;
  try {
    // LED-034: con la columna llega_h (migración 2026-12-09_ola1_dia.sql) el retraso va en su campo y la hora acordada no se toca;
    // sin ella (base aún sin migrar) se conserva el comportamiento anterior: mover la hora, con deshacer.
    const q0 = vivos(E.plan).find(x => x.id === id), llega = planTiene('llega_h');
    const resD0 = resDAlCambiarDia(q0, anterior?.d ?? d, true);
    const w = await escribe('plan', llega ? { id, llega_h: h, llega_quien: YO } : { id, h, d, ...resDAlCambiarDia(q0, d) }); if (!w) return { ok: false };
    const env = await Promise.race([w.enviado, new Promise(ok => setTimeout(ok, 8000, false))]);
    if (env === 'fallo') return { ok: false };
    if (llega) toast(tr(`You arrive ~${h}. The meet-up stays at ${q0?.h || ''}.`, `Llegas ~${h}. El reencuentro sigue a las ${q0?.h || ''}.`), () => escribe('plan', { id, llega_h: q0?.llega_h ?? null, llega_quien: q0?.llega_quien ?? null }));
    // Un toque mueve la hora que ven los dos: se puede deshacer, y la hora original no se pierde de vista (r.orig)
    else if (anterior?.h) toast(tr(`Meet-up moved to ${h}.`, `Reencuentro movido a las ${h}.`), () => escribe('plan', { id, h: anterior.h, d: anterior.d ?? d, ...resD0 }));
    return env === true ? { enCola: false, confirmadoServidor: true } : { enCola: true, confirmadoServidor: false };
  } finally { r.ocupado = false; const q = vivos(E.plan).find(x => x.id === id); if (q) { r.h = q.h; r.d = q.d; r.ll = llegaMia(q); } }
}
// «llega ~HH:MM» de este teléfono (solo si lo avisé yo) y el texto de la fila para cualquiera de los dos: «11:00 · Mia llega ~11:25».
const llegaMia = p => p && p.llega_quien === YO && /^\d{2}:\d{2}$/.test(p.llega_h || '') ? p.llega_h : null;
const llegaHTML = p => {
  if (!p?.llega_h || !/^\d{2}:\d{2}$/.test(p.llega_h) || !['osv', 'lau'].includes(p.llega_quien)) return '';
  const mas = min(p.llega_h) < min(p.h) ? ` (${tr('after midnight', 'pasada la medianoche')})` : '', yo = p.llega_quien === YO;
  return `<div class="llega" role="note"><b>${esc(p.h)}</b> · ${yo ? tr(`you arrive ~${esc(p.llega_h)}`, `llegas ~${esc(p.llega_h)}`) : tr(`${esc(nombre(p.llega_quien))} arrives ~${esc(p.llega_h)}`, `${esc(nombre(p.llega_quien))} llega ~${esc(p.llega_h)}`)}${mas}</div>`;
};

// Día de cambio de ciudad (R9 · S04.3): la cadena salida del hotel, traslado, llegada, entrada y primera actividad, con lo que no cabe y lo que no se comprobó.
// Solo usa lo cargado: un eslabón sin dato dice «no comprobado»; no se inventa hotel, hora ni lugar.
function cadenaDiaHTML() {
  const c = cadenaCambio({ d: DIA, ciudades: CIUDAD_NOCHE, hoteles: vivos(E.hoteles).filter(x => !esPrueba(x)), traslados: E.traslados, plan: E.plan });
  if (!c || sinCargaDe('dia:cadena_de_cambio').length) return '';
  const NC = `<span class="nc">${tr('not checked', 'no comprobado')}</span>`, H = m => m === null ? '' : hh(m);
  const lineas = c.eslabones.map(e => {
    const hora = e.hora !== null ? `<b>${esc(H(e.hora))}</b> ` : '';
    if (e.k === 'salida_hotel') return `<li>${e.conocido ? `${hora}${tr('Leave the hotel', 'Salida del hotel')}${e.hotel ? ' ' + esc(e.hotel) : ''}${e.hora === null ? ` (${tr('check-out time not loaded', 'hora de salida no cargada')} ${NC})` : ''}` : `${tr('Hotel you leave: none loaded', 'Hotel que dejan: ninguno cargado')} ${NC}`}</li>`;
    if (e.k === 'traslado') return `<li>${e.conocido ? `${hora}${tr('Transfer leaves', 'Sale el traslado')}${e.estacion ? ' · ' + esc(e.estacion) : ''}` : e.traslado ? `${tr('Transfer: no departure time', 'Traslado: sin hora de salida')} ${NC}` : `${tr('Transfer: not logged', 'Traslado: sin registrar')} ${NC}`}</li>`;
    if (e.k === 'llegada') return `<li>${e.conocido ? `${hora}${tr('Arrival', 'Llegada')}${e.estacion ? ' · ' + esc(e.estacion) : ''}${e.hora >= 1440 ? ' ' + tr('(next day)', '(al día siguiente)') : ''}` : `${tr('Arrival time unknown', 'Hora de llegada desconocida')} ${NC}`}</li>`;
    if (e.k === 'entrada_hotel') return `<li>${e.hotel || e.conocido ? `${hora}${tr('Check-in at', 'Entrada al hotel')} ${e.hotel ? esc(e.hotel) : ''}${e.hora === null ? ` (${tr('time not loaded', 'hora no cargada')} ${NC})` : ''}` : `${tr('Hotel you reach: none loaded', 'Hotel al que llegan: ninguno cargado')} ${NC}`}</li>`;
    return `<li>${e.conocido ? `${hora}${tr('First activity', 'Primera actividad')}: ${esc(e.texto || '')}` : `${tr('First activity: none with a time', 'Primera actividad: ninguna con hora')} ${NC}`}</li>`;
  }).join('');
  const prob = c.problemas.map(pr => `<p class="cc-mal" role="alert">${pr.regla === 'llega_tras_primera' ? tr(`It does not fit: the transfer arrives at ${H(pr.llega)}, after the first activity starts (${H(pr.actividad)}).`, `No cabe: el traslado llega a las ${H(pr.llega)}, después de que empieza la primera actividad (${H(pr.actividad)}).`) : tr(`The first activity (${H(pr.actividad)}) starts before check-in (${H(pr.entrada)}): you would carry your bags.`, `La primera actividad (${H(pr.actividad)}) empieza antes de la hora de entrada (${H(pr.entrada)}): irían con las maletas.`)}</p>`).join('');
  const libre = c.libre ? `<p class="cc-libre">${tr(`Free time with your bags: ${H(c.libre.desde)} to ${H(c.libre.hasta)} (${c.libre.min} min) until check-in.`, `Tiempo libre con las maletas: de ${H(c.libre.desde)} a ${H(c.libre.hasta)} (${c.libre.min} min) hasta la entrada.`)}</p>` : '';
  const margen = c.margen && !c.problemas.length ? `<p class="cc-nc">${tr(`${c.margen.min} min between arriving and the first activity. The way from the station was not checked.`, `Hay ${c.margen.min} min entre llegar y la primera actividad. No se comprobó el recorrido desde la estación.`)}</p>` : '';
  return `<section class="cadena-cambio" aria-label="${esc(tr('Moving day', 'Día de cambio'))}"><h3>${tr(`Moving day: ${ciu(c.de)} to ${ciu(c.a)}`, `Día de cambio: ${ciu(c.de)} a ${ciu(c.a)}`)}</h3><ol>${lineas}</ol>${prob}${libre}${margen}</section>`;
}
let MAPA_AVISADO = 0;
function hiloHTML(todo) {
  TODO_DIA = todo; MAPA_AVISADO = 0; // D3: la frase de «sin punto en el mapa» sale una vez por día; las demás filas solo llevan el botón
  NUMS = numPines(todo); const rows = filasHilo(todo), hoy = hoyEsDia() === DIA, ahoraMin = min(horaRoma());
  const LLEG = llegadasTrasAterrizaje({ d: DIA, plan: vivos(E.plan) }); // v51 (A4): el encuentro dice si alguien no alcanza a llegar tras aterrizar (lo mismo que Pendientes)
  let ia = -1; if (hoy) rows.forEach((r, i) => { if (r.t <= ahoraMin) ia = i; });
  const marca = hoy ? `<div class="hj-ahora" role="status"><span>${tr('Now', 'Ahora')} ${hh(ahoraMin)}</span></div>` : '';
  const arriba = [], porFila = {};
  for (const e of entornoDia()) {
    let i = rows.findIndex(r => r.p && Array.isArray(e.afecta) && e.afecta.includes(r.p.id));
    if (i < 0 && e.desde) {
      const a = romaPartes(e.desde), b = e.hasta ? romaPartes(e.hasta) : null;
      const ini = a && a.d === DIA ? a.m : 0, fin = b ? (b.d === DIA ? b.m : b.d > DIA ? 1439 : 0) : 1439;
      i = rows.findIndex(r => r.p && r.t >= ini && r.t <= fin);
    }
    if (i < 0) arriba.push(vigiaHTML(e)); else (porFila[i] ||= []).push(vigiaHTML(e));
  }
  return cadenaDiaHTML() + (hoy && ia < 0 ? marca : '') + arriba.join('') + rows.map((r, i) => {
    const extra = (porFila[i] || []).join('') + (i === ia ? marca : ''), pj = i === 0 ? null : rows[i - 1].j, ult = i === rows.length - 1;
    if (r.k === 's') return `<div class="pasox sep"><span class="h">${r.h ? (r.aprox ? '~' : '') + esc(r.h) : ''}</span>${rielHJ(pj, r, ult)}<div class="cuerpo"><div class="quien-t">${tr('Time on your own', 'Tiempo para ti')}</div>${r.sinLlegada ? `<p class="meta sin-llegada">${tr('From when the transfer arrives: its arrival time is not recorded, so this is not counted as free time.', 'Desde que llegue el traslado: no tiene hora de llegada anotada, así que no se cuenta como tiempo libre.')}</p>` : ''}${r.sigue ? `<p class="meta">${tr('Until the next meet-up.', 'Hasta el próximo reencuentro.')}</p>` : ''}${extra}</div></div>`;
    if (r.k === 't') { const t = r.tr; return `<div class="pasox sep tras-fila"><span class="h">${esc(t.sale || '')}</span>${rielHJ(pj, r, ult)}<div class="cuerpo"><div class="quien-t">${esc(ciu(txt(t, 'de')))} → ${esc(ciu(txt(t, 'a')))}</div><p class="meta">${t.sale ? tr('Leaves ', 'Sale a las ') + esc(t.sale) : ''}${t.boleto ? (t.sale ? ' · ' : '') + tr('ticket ready', 'boleto listo') : '' /* v51 (V3): la falta de boleto se dice solo en Pendientes */}</p></div></div>`; }
    if (r.k === 'l') {
      const mine = r.q === YO, n = nombre(r.q), N = Nombre(r.q); // v52: N para la etiqueta (inicio), n dentro de la frase
      if (r.margen) return `<div class="pasox libre-fila margen-aterrizaje ${r.q}"><span class="h">${r.desde}</span>${rielHJ(pj, r, ult)}<div class="cuerpo"><div class="quien-t">${mine ? tr('You', 'Tú') : esc(N)}</div><div class="hj-libre"><b>${tr(`Passport control and baggage (leave ${MARGEN_ATERRIZAJE.min} to ${MARGEN_ATERRIZAJE.max} min)`, `Migración y equipaje (deja ${MARGEN_ATERRIZAJE.min} a ${MARGEN_ATERRIZAJE.max} min)`)}</b><div class="t">${tr(`Until ${r.hasta}`, `Hasta las ${r.hasta}`)}</div>${r.justo ? `<div class="t">${tr('That is tight: it is less than the safe margin.', 'Es justo: es menos que el margen prudente.')}</div>` : ''}</div>${extra}</div></div>`;
      return `<div class="pasox libre-fila ${r.q}"><span class="h">${r.aprox ? '~' : ''}${r.desde}</span>${rielHJ(pj, r, ult)}<div class="cuerpo"><div class="quien-t">${mine ? tr('You', 'Tú') : esc(N)}</div><div class="hj-libre"><b>${mine ? tr('Free time', 'Tiempo libre') : tr(`Free time for ${n}`, `Tiempo libre de ${n}`)}</b><div class="t">${tr(`Until ${r.aprox ? '~' : ''}${r.hasta}`, `Hasta las ${r.aprox ? '~' : ''}${r.hasta}`)}</div>${mine ? `<button type="button" class="liga hj-mas" data-hueco="${r.desde}">${tr('+ Add a plan', '+ Agregar un plan')}</button>` : ''}</div>${extra}</div></div>`;
    }
    const p = r.p, j = r.j, sg = todo[r.i + 1], c1 = coordsPlan(p), c2 = sg && coordsPlan(sg);
    const quienT = j ? (r.k === 'r' ? tr('Meet up', 'Se juntan') : tr('Together', 'Juntos')) : Nombre(p.quien);
    const dd = durDe(p), meta = [dd.desconocida ? tr('arrival time not recorded', 'sin hora de llegada anotada') : !dd.aprox ? fmtH(dd.min) : APROX_IDS.has(p.id) ? '~' + fmtH(dd.min) : '', !dd.aprox && min(p.h) + dd.min > 1440 ? tr(`ends ${hh(min(p.h) + dd.min)}, after midnight`, `termina ${hh(min(p.h) + dd.min)}, pasada la medianoche`) : '', p.lugar && !txt(p, 'txt').toLowerCase().includes(String(p.lugar).toLowerCase()) ? esc(p.lugar) : '', costoTxt(p)].filter(Boolean).join(' · ');
    const firme = r.firme, pend = p.propuesta_por;
    const enl = /^https:\/\//i.test(urlHttp(p.enlace)) ? urlHttp(p.enlace) : '';
    const rc = firme ? null : (recoPorNombre(p.lugar) || recoPorNombre(p.txt)), co = !enl && rc && (p.boleto_obligatorio || pideReserva(rc)) ? compraOficial(rc) : null;
    const otroR = firme && reservaDeOtroDia(p);
    const chips = (otroR ? `<span class="chip res-otro">${LOCK}${tr(`Booking for ${diaMes(p.reservado_d)}: change it`, `Reserva del ${diaMes(p.reservado_d)}: cámbiala`)}</span>` : firme ? `<span class="chip ok res">${LOCK}${tr('Booked', 'Reservado')}</span>` : esSlot(p) && p.cancelada ? `<span class="chip mal">${tr('Booking cancelled', 'Reserva cancelada')}</span>` : '') + (!firme && p.boleto_obligatorio ? ` <span class="chip mal">${tr('Ticket needed', 'Falta entrada')}</span>` : pideReserva(rc) ? ` <span class="chip flex">${tr('Usually needs booking', 'Suele pedir reserva')}</span>` : '') + (co ? ` <a class="liga" href="${esc(co.url)}" target="_blank" rel="noopener noreferrer">${tr('Official tickets', 'Boletos oficiales')}</a>` : '') + (enl ? ` <a class="liga" href="${esc(enl)}" target="_blank" rel="noopener noreferrer">${tr('Official link', 'Enlace oficial')}</a>` : '');
    const pendH = pend ? (pend === YO ? `<div><span class="chip flex">${tr(`Waiting for ${nombre(OTRO())}'s vote`, `Esperando el voto de ${nombre(OTRO())}`)}</span></div>` : `<div class="hj-voto"><span class="chip flex">${tr(`${Nombre(pend)} suggests it: your vote is missing`, `${Nombre(pend)} lo propone: falta tu voto`)}</span><div class="acc"><button type="button" class="prim" data-prop="si" data-id="${esc(p.id)}">${tr('Accept', 'Aceptar')}</button><button type="button" data-prop="no" data-id="${esc(p.id)}">${tr('No', 'No')}</button></div></div>`) : '';
    const enCarril = !!sg && (p.quien === sg.quien || p.quien === 'ambos' || sg.quien === 'ambos');
    const tramo = c1 && c2 && enCarril ? tramoEntre(c1, c2, CIUDAD[DIA], true) : null;
    // LED-145, LED-188 y ola 4: el aviso de «sin punto en el mapa» sale UNA vez, en la actividad que no lo tiene (antes lo repetía también el paso anterior).
    const sinMapa = !c1 && !esSlot(p) && !sinCargaDe('dia:puntos_del_mapa').length ? `<div class="sin-mapa" role="note">${MAPA_AVISADO++ ? '' : tr('No map point: no travel time to or from here.', 'Sin punto en el mapa: no hay tiempo de traslado hacia o desde aquí.') + ' '}<button type="button" class="liga" data-plan="${esc(p.id)}" data-foco="mapa">${tr('Add a map point', 'Agregar punto en el mapa')}</button></div>` : '';
    // v54: el camino al aeropuerto sin punto ni ruta no decide a qué hora salir: se dice de dónde sale el tiempo que se ve.
    const aeroSin = !c1 && esSalidaPlan(p) && /aeropuerto|airport/i.test(`${p.txt || ''} ${p.txt_en || ''}`) ? `<p class="meta aero-sin" role="note"><b>${tr('Trip to the airport not checked.', 'Camino al aeropuerto sin comprobar.')}</b> ${dd.desconocida || dd.fuente === 'estimada' ? tr('Its length is not recorded.', 'No tiene duración anotada.') : tr(`The ${fmtH(dd.min)} are what you wrote down, not a timetable.`, `Las ${fmtH(dd.min)} son lo que anotaron, no un horario.`)} ${tr('Check the departure with the operator before deciding when to leave.', 'Confirma la salida con el operador antes de decidir a qué hora irse.')}</p>` : '';
    const tramoH = tramo ? `<div class="tramo"><span${tramo.modo === 'walking' ? ` data-rt="${claveRutaPar(c1, c2)}"` : ''}>${textoTramoModo(tramo)}</span><a class="liga" href="${irDe(c1, c2, tramo.enlace)}" target="_blank" rel="noopener">${tr('Directions', 'Cómo llegar')}</a></div>${tramo.min != null ? `<div class="tramo-origen">· ${origenTramo(!!tramo.ruta)}</div>` : ''}` : '';
    const reenc = r.k === 'r' ? `${etaHTML(p, r.i, todo)}${sitioReencuentro(p)}` : '';
    return `<div class="paso ${p.quien}${r.k === 'r' ? ' reenc' : ''}"><span class="h">${esc(p.h)}</span>${rielHJ(pj, r, ult)}<div class="cuerpo">
        <div class="quien-t">${NUMS.has(p.id) ? `<button type="button" class="pin-n ${p.quien}" data-pin="${esc(p.id)}" title="${esc(tr(`Pin ${NUMS.get(p.id)} on the map`, `Pin ${NUMS.get(p.id)} en el mapa`))}" aria-label="${esc(tr(`Show pin ${NUMS.get(p.id)} on the map: ${txt(p, 'txt')}`, `Ver el pin ${NUMS.get(p.id)} en el mapa: ${txt(p, 'txt')}`))}">${NUMS.get(p.id)}</button>` : ''}${p.quien === YO ? tr('You', 'Tú') : quienT}</div><div class="paso-cab"><h3><button type="button" class="hj-nombre" data-ficha="${esc(p.id)}" aria-label="${esc(tr(`Open details for ${txt(p, 'txt')}`, `Ver ficha de ${txt(p, 'txt')}`))}">${esc(txt(p, 'txt'))}</button></h3>${esSlot(p) ? '' : `<button class="liga editar" data-plan="${esc(p.id)}" aria-label="${esc(tr(`Edit ${txt(p, 'txt')}`, `Editar ${txt(p, 'txt')}`))}">${tr('Edit', 'Editar')}</button>`}</div>
        ${meta ? `<div class="meta">${meta}</div>` : ''}${chips ? `<div>${chips}</div>` : ''}${pendH}
        ${recienHTML(p)}${llegaHTML(p)}${LLEG.filter(x => x.id === p.id).map(x => `<div class="al llegada-tras-aterrizaje" role="note">${esc(textoLlegadaTrasAterrizaje(x, YO))}</div>`).join('')}${p.alerta ? `<div class="al">${esc(p.alerta)}</div>` : ''}${p.nota ? `<div class="meta">${esc(p.nota)}</div>` : ''}${margenSitio(p)}${reenc}${aeroSin}${sinMapa}${tramoH}${extra}
      </div></div>`;
  }).join('');
}

// ---- Búsqueda: un buscador arriba del hilo ----
const BUSQ = { q: '', res: null, n: 0, token: Math.random().toString(36).slice(2) + Date.now().toString(36) };
async function llamarLugares(ruta, cuerpo) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/lugares/${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error('lugares ' + r.status);
  return r.json();
}
// Ola 1 (LED-066): si la búsqueda no responde o no encuentra nada, se recuperan coincidencias de lo que ya está cargado:
// lugares del viaje en esa ciudad, puntos del plan (de cualquier día) y recomendaciones de la ciudad. Salen marcadas «de tu viaje».
const plegar = x => normT(x).replace(/h/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); // «Pantheon» y «Panteón» se encuentran
function coincidenciasLocales(q) {
  const k = plegar(q); if (k.length < 2) return [];
  const ciudad = CIUDAD[DIA], out = [], vistos = new Set();
  const casa = (...ts) => ts.some(t => plegar(t).includes(k));
  const add = it => { const c = plegar(it.nombre); if (!c || vistos.has(c)) return; vistos.add(c); out.push({ place_id: null, local: true, ...it }); };
  for (const p of vivos(E.plan).sort((a, b) => (a.d === DIA ? 0 : 1) - (b.d === DIA ? 0 : 1) || a.d - b.d)) if (casa(p.txt, p.txt_en, p.lugar)) {
    const c = coordsPlan(p); add({ nombre: p.lugar && casa(p.lugar) && !casa(p.txt) ? p.lugar : txt(p, 'txt'), secundario: tr(`In your plan, ${diaMes(p.d)}`, `En tu plan, ${diaMes(p.d)}`), ficha: { ...fichaDePlan(p), lat: c?.[0] ?? null, lng: c?.[1] ?? null }, p: p.d === DIA ? p : null });
  }
  for (const l of vivos(E.lugares)) if (l.tipo !== 'comida' && (!l.ciudad || String(ciudad || '').startsWith(l.ciudad.slice(0, 4))) && casa(l.nombre)) add({ nombre: l.nombre, secundario: l.direccion || '', ficha: { id: 'lugar:' + l.id, nombre: l.nombre, direccion: l.direccion || null, lat: l.lat ?? null, lng: l.lng ?? null, horario: l.horario, google: l.google ?? null, google_n: l.google_n ?? null, web: null, tel: null, foto_url: null, resumen: null, cierra: l.cierra } });
  for (const r of recosDeCiudad(ciudad, todasRecos())) if (casa(r.nombre, r.nombre_en)) add({ nombre: nombreReco(r), secundario: r.ciudad !== ciudad ? tr(`Recommendation, in ${ciu(r.ciudad)}`, `Recomendación, en ${ciu(r.ciudad)}`) : tr('Recommendation', 'Recomendación'), ficha: { id: 'reco:' + r.id, nombre: nombreReco(r), nombre_es: r.nombre, nombre_en: r.nombre_en || null, direccion: null, lat: r.lat ?? null, lng: r.lng ?? null, horario: null, google: null, web: null, tel: null, foto_url: null, resumen: bi(r.por_que) || null, cierra: r.cierra || null } });
  for (const l of vivos(E.lugares)) if (l.tipo === 'comida' && (!l.ciudad || String(ciudad || '').startsWith(l.ciudad.slice(0, 4))) && casa(l.nombre)) add({ nombre: l.nombre, secundario: l.direccion || '', ficha: { id: 'lugar:' + l.id, nombre: l.nombre, direccion: l.direccion || null, lat: l.lat ?? null, lng: l.lng ?? null, horario: l.horario, google: l.google ?? null, google_n: l.google_n ?? null, web: null, tel: null, foto_url: null, resumen: null, cierra: l.cierra } });
  return out.slice(0, 8);
}
// D01 (ola 1): cada búsqueda queda atada al día, la ciudad y el idioma en que se hizo; si cambia cualquiera, nada de lo anterior se pinta ni se toca.
const claveBusq = () => `${DIA}|${CIUDAD[DIA] || ''}|${IDIOMA}`;
function invalidaBusqueda() { BUSQ.n++; BUSQ.q = ''; BUSQ.res = null; BUSQ.fallo = false; BUSQ.vacio = false; BUSQ.ctx = null; BUSQ.token = Math.random().toString(36).slice(2) + Date.now().toString(36); }
// Centro para acotar la búsqueda de respaldo: el de la ciudad del día (la misma tabla del servidor); si la ciudad no está en la tabla, la mediana de lo que
// ya se sabe de ese día (pines del plan, hotel de esa noche, lugares de esa ciudad). Sin nada conocido devuelve null y se busca en toda Italia con el nombre de la ciudad.
function centroDelDia() {
  const grueso = c => c ? { lat: Math.round(c.lat * 10) / 10, lng: Math.round(c.lng * 10) / 10 } : c; // nunca la posición de un hotel o de un pin
  return centroCiudad(CIUDAD[DIA])
    || grueso(centroDePuntos([...vivos(E.plan).filter(p => p.d === DIA).map(coordsPlan), ...vivos(E.hoteles).filter(h => h.desde <= DIA && DIA < h.hasta).map(h => [h.lat, h.lng])]))
    || grueso(centroDePuntos(vivos(E.lugares).filter(l => l.ciudad && l.ciudad === CIUDAD[DIA]).map(l => [l.lat, l.lng])));
}
let BUSCA_SERVIDOR_DESDE = 0; // tras un fallo del servidor de búsqueda se le deja descansar 10 minutos: cada intento fallido cuesta más de 2 s de espera
async function buscarLugares(q) {
  BUSQ.ac?.abort(); const ac = BUSQ.ac = new AbortController(); // v53 (COMER-09): la petición anterior se cancela, no solo se descarta su respuesta
  const n = ++BUSQ.n, ctx = claveBusq(); BUSQ.q = q; BUSQ.ctx = ctx; BUSQ.fallo = false; BUSQ.vacio = false; BUSQ.osm = false;
  let falla = false;
  if (DEMO && !sb && new URLSearchParams(location.search).get('busqueda') === 'falla') falla = true; // solo para probar la salida cuando la búsqueda falla (LED-066)
  else if (DEMO && !sb) { const k = normT(q); BUSQ.res = DEMO_LUGARES.filter(x => (!x.ciudad || String(CIUDAD[DIA] || '').startsWith(x.ciudad.slice(0, 4))) && (!k || normT(x.nombre + ' ' + x.s[IDIOMA]).includes(k))).map(x => ({ place_id: x.id, nombre: x.nombre, secundario: x.s[IDIOMA] })); }
  else if (!sb) falla = true;
  else if (q.trim().length < 2) BUSQ.res = null;
  else {
    // Primero el servidor. Si no responde (9-dic: Nominatim rechaza con 403 lo que sale del servidor), la misma búsqueda sale del teléfono a Photon,
    // el buscador de OpenStreetMap hecho para buscar mientras se escribe. Solo si los dos fallan se avisa y quedan las coincidencias del viaje.
    let r = null;
    if (Date.now() >= BUSCA_SERVIDOR_DESDE) { try { const x = await llamarLugares('buscar', { texto: q.trim(), ciudad: CIUDAD[DIA], idioma: IDIOMA, sessionToken: BUSQ.token }); r = Array.isArray(x) ? agruparYOrdenar(x) : []; } catch { BUSCA_SERVIDOR_DESDE = Date.now() + 10 * 60e3; } if (n !== BUSQ.n || ctx !== claveBusq()) return; }
    if (r === null) { try { r = await buscarPhoton({ texto: q.trim(), centro: centroDelDia(), ciudad: CIUDAD[DIA], idioma: IDIOMA, signal: ac.signal }); BUSQ.osm = true; } catch { r = null; } if (n !== BUSQ.n || ctx !== claveBusq()) return; }
    if (r === null) falla = true; else BUSQ.res = r;
  }
  if (falla) BUSQ.res = [];
  if (Array.isArray(BUSQ.res) && q.trim().length >= 2 && (falla || !BUSQ.res.length)) { BUSQ.fallo = falla; BUSQ.vacio = !falla; BUSQ.res = coincidenciasLocales(q); }
  resultadosHTML();
}
function limpiarBusqueda() { BUSQ.q = ''; BUSQ.res = null; const i = $('#q-hj'); if (i) i.value = ''; resultadosHTML(); }
function resultadosHTML() {
  const ul = $('#res-hj'), inp = $('#q-hj'); if (!ul || !inp) return;
  const r = BUSQ.res;
  ul.hidden = r === null; inp.setAttribute('aria-expanded', String(r !== null));
  if (r === null) { ul.innerHTML = ''; return; }
  const fila = (x, i) => `<li role="presentation"><button type="button" role="option" data-res="${i}" aria-label="${esc(x.nombre + '. ' + (x.local ? tr('From your trip. ', 'De tu viaje. ') : '') + (x.secundario || ''))}"><b>${esc(x.nombre)}</b>${x.local ? `<span class="de-tu-viaje">${tr('From your trip', 'De tu viaje')}</span> ` : ''}<span>${esc(x.secundario || '')}</span></button></li>`;
  const q = (BUSQ.q || '').trim();
  const aviso = BUSQ.fallo ? tr('Search isn\'t available right now.', 'La búsqueda no está disponible ahora.') : BUSQ.vacio ? tr('No results in the search.', 'La búsqueda no encontró nada.') : '';
  const locales = (BUSQ.fallo || BUSQ.vacio) && r.length ? `<li class="nota" role="presentation">${tr('Matches from your trip:', 'Coincidencias de tu viaje:')}</li>` : '';
  const sinNada = (BUSQ.fallo || BUSQ.vacio) && !r.length ? `<li class="nota" role="presentation">${tr('Nothing in your trip matches either.', 'Tampoco hay nada de tu viaje que coincida.')}</li>` : '';
  const manual = q.length >= 2 ? `<li role="presentation"><button type="button" role="option" data-manual="1" aria-label="${esc(tr(`Add «${q}» by hand`, `Agregar «${q}» a mano`))}"><b>${tr('Add by hand', 'Agregar a mano')}</b><span>«${esc(q)}»</span></button></li>` : '';
  ul.innerHTML = (aviso ? `<li class="nota" role="status">${aviso}</li>` : '') + locales + r.map(fila).join('') + sinNada
    + (!r.length && !aviso ? `<li class="nota" role="presentation">${tr('No results.', 'Sin resultados.')}</li>` : '') + manual + (BUSQ.osm && r.some(x => x.fuente === 'osm') ? `<li class="nota" role="presentation">${tr('Places: © OpenStreetMap contributors', 'Lugares: © colaboradores de OpenStreetMap')}</li>` : '') + (DEMO && !sb ? `<li class="nota" role="presentation">${tr('Example results', 'Resultados de ejemplo')}</li>` : '');
}
const busquedaHTML = () => (BUSQ.ctx && BUSQ.ctx !== claveBusq() && invalidaBusqueda(), `<div class="hj-busca"><label for="q-hj" class="tenue">${tr(`Find a place in ${cc(DIA)}`, `Busca un lugar en ${cc(DIA)}`)}</label><input type="search" id="q-hj" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="res-hj" value="${esc(BUSQ.q)}"><ul class="hj-res" id="res-hj" role="listbox" hidden aria-label="${tr('Results', 'Resultados')}"></ul></div>`);

// ---- Tarjeta (hoja inferior) ----
function fichaDePlan(p) {
  const l = L(p.lugar_id), c = coordsPlan(p), rc = recoPorNombre(p.lugar) || recoPorNombre(p.txt);
  // LED-133: foto solo si la guía trae una con autor y licencia (Wikimedia Commons); sin fuente propia no se pone ninguna.
  const foto = rc?.foto && /^https:\/\//.test(rc.foto) && rc.foto_autor ? { foto_url: rc.foto, foto_credito: `${rc.foto_autor}${rc.foto_licencia ? ', ' + rc.foto_licencia : ''}` } : { foto_url: null };
  return { id: 'plan:' + p.id, nombre: l?.nombre || txt(p, 'txt'), direccion: p.lugar || l?.direccion || null, lat: c?.[0] ?? null, lng: c?.[1] ?? null, horario: l?.horario, google: l?.google ?? null, google_n: l?.google_n ?? null, web: null, tel: null, ...foto, resumen: null, cierra: l?.cierra, verificado: l?.verificado ?? null, fuente: l?.fuente ?? null };
}
// Horario de ESE día: abierto a la hora propuesta, o la siguiente hora abierta, o cerrado todo el día
function horaPara(f, base) {
  const h = f.horario;
  if (abre({ cierra: f.cierra }, DIA) === false) return { cerrado: true, dia: true };
  if (!h) return { h: base, desconocido: true };
  const rng = h[dow(DIA)];
  if (rng === undefined) return { h: base, desconocido: true };
  if (!rng || !rng.length) return { cerrado: true, dia: true };
  const m = min(base);
  for (const [a, b] of rng) { const x = min(a); let y = min(b); if (y <= x) y += 1440; if (m >= x && m < y) return { h: base, rng }; }
  const sig = rng.find(([a]) => min(a) > m);
  return sig ? { h: sig[0], movida: true, rng } : { cerrado: true, tarde: true, rng };
}
const rngTxt = rng => rng.map(([a, b]) => a + '–' + (b === '24:00' ? '00:00' : b)).join(', ');
var BASE_DE = null; // de dónde sale la hora propuesta en la ficha (LED-243)
const MEDIO_NOMBRE = { leonardo: ['Leonardo Express', 'Leonardo Express'], tren: ['train', 'tren'], bus: ['bus', 'autobús'], metro: ['metro', 'metro'], tranvia: ['tram', 'tranvía'] };
function horaBase(f) {
  BASE_DE = null;
  if (HUECO) return HUECO;
  const lib0 = filasHilo(TODO_DIA).find(r => r.k === 'l' && r.q === YO), antes0 = lib0 ? lib0.desde : null; // lo que se proponía antes
  const mios = TODO_DIA.filter(p => (p.quien === YO || p.quien === 'ambos') && p.h).sort((x, y) => min(x.h) - min(y.h));
  if (!mios.length) return '10:00';
  // Llegar desde lo anterior: trayecto estimado y, si lo anterior fue un aterrizaje, 60 min para migración, maleta y salir del aeropuerto.
  const llegar = ult => {
    const fin = finMin(ult), o = coordsPlan(ult), t = o && f && f.lat != null && f.lng != null ? tramoEntre(o, [f.lat, f.lng], CIUDAD[DIA]) : null;
    const colchon = /aterriz|\blands?\b|landing/i.test(ult.txt || '') ? 60 : 0;
    return { ult, fin, t, colchon, a: Math.ceil((fin + colchon + (t?.min ?? (t?.medio ? t.minimo : 0))) / 5) * 5 };
  };
  // El primer hueco de mi día (entre dos cosas mías o de los dos) de una hora o más donde cabe llegar y quedan 30 min; si no hay, después de lo último.
  let r = null;
  for (let i = 0; i < mios.length - 1 && !r; i++) {
    const ini = min(mios[i + 1].h); if (ini - finMin(mios[i]) < 60) continue;
    const x = llegar(mios[i]); if (x.a + 30 <= ini) r = x;
  }
  if (!r) r = llegar(mios.at(-1));
  if (r.a > 1380) return antes0 || hh(Math.min(r.fin, 1380)); // ya no cabe hoy: se deja como antes, sin explicación
  if (r.t || r.colchon) BASE_DE = { txt: r.ult.txt, fin: hh(r.fin), min: r.t ? (r.t.min ?? (r.t.medio ? r.t.minimo : null)) : null, modo: r.t ? r.t.modo : null, medio: r.t?.medio || null, colchon: r.colchon };
  return hh(r.a);
}
function abrirHoja(f, p, op) {
  HJ = { f, p: p || vivos(E.plan).find(x => x.d === DIA && f.lat && x.lat === f.lat && x.lng === f.lng) || vivos(E.plan).find(x => x.d === DIA && normT(x.txt) === normT(f.nombre)) || null, asked: false, op, base: horaBase(f) }; HJ.baseDe = BASE_DE;
  renderHoja(); document.querySelector('#hoja .hj-cerrar')?.focus(); navCapa('hoja');
}
function cerrarHoja() {
  const op = HJ?.op; HJ = null; HUECO = null; renderHoja(); navCierra('hoja');
  (op && document.body.contains(op) ? op : $('#q-hj'))?.focus();
}
// T45-02/03/04: lo que el plan sabe de esta actividad, de una sola fuente (la fila del plan), con cada dato como «sin dato», «registrado, sin verificar» o «verificado».
const estChip = e => e.tipo === 'verificado'
  ? `<span class="chip ok dato-verificado">${tr('Verified', 'Verificado')}${e.fecha ? ' ' + esc(fFecha(String(e.fecha).slice(0, 10))) : ''}${urlHttp(e.fuente) ? ' · ' + tr('source', 'fuente') + ': ' + esc((() => { try { return new URL(e.fuente).hostname.replace(/^www\./, ''); } catch { return ''; } })()) : ''}</span>`
  : e.tipo === 'sin_verificar' ? `<span class="chip dato-sin-verificar">${tr('Recorded, not verified', 'Registrado, sin verificar')}</span>` : `<span class="chip dato-sin-dato">${tr('No data', 'Sin dato')}</span>`;
const verDeFicha = f => f?.verificado && typeof f.verificado === 'object' ? f.verificado : (f?.verificado ? { fecha: f.verificado, fuente: f.fuente || null } : null);
// El enlace oficial de la actividad: el que se anotó en el plan o, si no, el de la guía (con su verificación, si la trae).
function enlaceDePlan(p) {
  if (urlHttp(p.enlace)) return { url: urlHttp(p.enlace), est: estadoDato(true, null), de: 'plan' };
  const rc = recoPorNombre(p.lugar) || recoPorNombre(p.txt), co = compraOficial(rc);
  return co ? { url: co.url, est: estadoDato(true, estadoDatos(rc).verificado), de: 'guia' } : null;
}
function fichaPlanHTML(p) {
  const fila = (et, v, e) => v || e ? `<dt>${et}</dt><dd>${v}${e ? (v ? ' ' : '') + estChip(e) : ''}</dd>` : ''; // v53 (UX-04): una fila sin dato no se muestra
  const costo = planTiene('costo_eur') && costoTxt(p) ? esc(costoTxt(p)) : '', enl = enlaceDePlan(p);
  const num = esFirme(p) && !SIN_NUM(p.reservado) && p.estado !== 'reservado' ? String(p.reservado) : '';
  const reserva = esFirme(p) && reservaDeOtroDia(p) ? tr(`Booking for ${esc(diaMes(p.reservado_d))}: change it`, `Reserva del ${esc(diaMes(p.reservado_d))}: cámbiala`) + (num ? tr(` (number ${esc(num)})`, ` (número ${esc(num)})`) : '') : esFirme(p) ? (num ? tr(`Booked, number ${esc(num)}`, `Reservado, número ${esc(num)}`) : tr('Booked, no number yet', 'Reservado, todavía sin número')) : p.boleto_obligatorio ? tr('Not booked yet', 'Todavía sin reservar') : tr('Not recorded', 'Sin registrar');
  return `<h3 class="hj-plan-t">${tr('What your plan says', 'Lo que dice tu plan')}</h3><dl class="hj-plan">${fila(tr('Day and time', 'Día y hora'), `${esc(diaMes(p.d))}${p.h ? ' · ' + esc(horaCampo(p.h) || p.h) : ''}`)}
    ${fila(tr('Duration', 'Duración'), p.dur_min > 0 ? esc(fmtH(+p.dur_min)) : '')}
    ${fila(tr('Ticket required', 'Entrada obligatoria'), p.boleto_obligatorio ? tr('Yes', 'Sí') + (p.compra_antes ? tr(`, buy before ${esc(fFecha(p.compra_antes))}`, `, comprar antes del ${esc(fFecha(p.compra_antes))}`) : '') : p.sin_boleto ? tr('No, marked as not needed', 'No, marcada como sin entrada') : '')}
    ${fila(tr('Booking', 'Reserva'), esFirme(p) || p.boleto_obligatorio ? reserva : '')}
    ${costo ? fila(tr('Cost', 'Costo'), costo, estadoDato(costo, null)) : ''}
    ${enl ? fila(tr('Official link', 'Enlace oficial'), `<a href="${esc(enl.url)}" target="_blank" rel="noopener">${esc((() => { try { return new URL(enl.url).hostname.replace(/^www\./, ''); } catch { return enl.url; } })())}</a>${enl.de === 'guia' ? ' <span class="tenue">(' + tr('from the guide', 'de la guía') + ')</span>' : ''}`, enl.est) : ''}
    ${p.nota ? fila(tr('Note', 'Nota'), esc(p.nota)) : ''}</dl>`;
}
// Ola 4 · «Margen»: cajón plegado y de SOLO LECTURA dentro de mi actividad del hilo del Día (margen_ui.js, motor/margen.js).
// El traslado sale de UN adaptador (motor/tiempos.js: hoy solo la capa 0, «estimado»). Con datos reales el modelo no tiene encuentro acordado,
// tolerancia ni colchón: el ancla es la siguiente actividad de los dos y los supuestos se dicen. En la demo, una prueba puede fijar
// window.__it27.margenFixture(p) para ejercitar los estados con un contexto sintético (no existe fuera de la demo).
const margenAplica = p => !!p && p.quien === YO && !esSlot(p) && !p.propuesta_por && !!p.h;
const margenSitio = p => margenAplica(p) ? `<div class="mg-sitio" data-mg-id="${esc(p.id)}"></div>` : '';
// B4: el simulador toma el MISMO tramo (modo, minutos y origen) que la agenda del Día: tramoEntre es su única fuente.
const trasladoMargen = (a, b, ciudad) => {
  const A = { lat: a[0], lng: a[1] }, B = { lat: b[0], lng: b[1] }, t = tramoEntre(a, b, ciudad), rr = t?.ruta ? rutaDe(a, b) : null;
  if (rr) { RUTAS.huboRuta = true; const at = $('#rutas-atrib'); if (at && at.hidden) { at.textContent = tr('Routes: © OpenStreetMap contributors', 'Rutas: © colaboradores de OpenStreetMap'); at.hidden = false; } return { min: t.min, fuente: 'ruta', km: (rr.metros ?? distTiempos(A, B) * 1.3) / 1000, modo: 'walking' }; }
  registrarPar(a, b);
  if (t && t.min == null) return { fuente: 'desconocido', km: distTiempos(A, B) / 1000, modo: t.modo }; // v53 (DIA-06): otra ciudad o transporte público: el tiempo no se sabe
  return { min: t ? (t.medio ? t.minimo : t.min) : Math.max(0, Math.ceil(minCapa0(A, B, ciudad))), fuente: 'estimado', km: distTiempos(A, B) / 1000, modo: t?.modo === 'driving' ? 'driving' : 'walking' };
};
function contextoMargen(p) {
  const fx = window.__it27?.margenFixture; if (typeof fx === 'function') return fx(p);
  const plan = TODO_DIA.length && TODO_DIA.some(x => x.id === p.id) ? TODO_DIA : vivos(E.plan);
  return contextoDesdePlan({ p, plan, traslados: vivos(E.traslados), yo: YO, otro: OTRO(), nombre, coords: coordsPlan, traslado: trasladoMargen, ciudad: CIUDAD[p.d], esSlot, esComida: x => L(x.lugar_id)?.tipo === 'comida', titulo: x => txt(x, 'txt'), ahora: hoyEsDia() === DIA ? min(horaRoma()) : null, rutaUrl: (a, b) => irDe(a, b, tramoEntre(a, b, CIUDAD[p.d])?.enlace || 'walking'), reservaDe: reservaDeActividad, esAterrizaje, margenAterrizaje: MARGEN_ATERRIZAJE });
}
// D-N4: la reserva con hora de una actividad es la de su comida (slot reservado del mismo lugar y día) cuando su hora no es la del encuentro.
const reservaDeActividad = (x, d) => { if (!x?.lugar_id) return null; const s = E.slots.find(z => z.d === d && z.estado === 'reservado' && z.reserva_hora && z.elegido === x.lugar_id && 's-' + z.id !== String(x.id)); return s ? { h: s.reserva_hora, nombre: L(s.elegido)?.nombre || null } : null; };
// Puente de acción: el aviso +5/+10/+15 YA existente del bloque Reencuentro. Aquí solo se abre su botón; no se envía nada.
function puenteAviso(id, m) {
  const r = hoyEsDia() === DIA ? REENC.get(id) : null; if (!r) return false; if (m == null) return true;
  r.nodo.querySelector(`[data-re="tarde"][data-min="${m}"]`)?.click(); r.nodo.scrollIntoView?.({ block: 'center' }); return true;
}
// Ola 4 · Rutas: registra también los pares de los márgenes (solo lectura del contexto) y manda UNA petición por día visible.
function prepararRutas(raiz) {
  if (rutasActivas() && !window.__it27?.margenFixture) raiz.querySelectorAll('.mg-sitio').forEach(c => { try { const q = vivos(E.plan).find(x => String(x.id) === c.dataset.mgId); if (q && margenAplica(q)) contextoMargen(q); } catch {} });
  actualizarRutasEnLugar(); programarRutas();
}
function montarMargenes(raiz, soloCerrados = false) {
  raiz.querySelectorAll('.mg-sitio').forEach(c => { if (soloCerrados && c.querySelector('details.mg')?.open) return; const id = c.dataset.mgId; montarMargen(c, id, () => { const q = vivos(E.plan).find(x => String(x.id) === id); return q && margenAplica(q) ? contextoMargen(q) : null; }, { puente: puenteAviso }); });
}
// Gestionar la entrada desde la ficha: ir al sitio oficial, marcar la reserva (con número opcional) y guardar o abrir el boleto.
function entradaHTML(p) {
  const enl = enlaceDePlan(p), firme = esFirme(p), sinNum = firme && (SIN_NUM(p.reservado) || p.estado === 'reservado');
  return `<div class="hj-entrada" role="group" aria-label="${esc(tr('Ticket', 'Entrada'))}"><h3>${tr('Ticket', 'Entrada')}</h3>
    ${enl ? `<a class="boton hj-sitio" href="${esc(enl.url)}" target="_blank" rel="noopener">${tr('Go to the official booking site', 'Ir al sitio oficial de reserva')}</a>` : `<p class="tenue">${tr('There is no official link on this plan yet. Add it by editing the activity.', 'Este plan todavía no tiene enlace oficial. Agrégalo al editar la actividad.')}</p>`}
    ${!firme || sinNum ? `<label class="hj-num">${tr('Confirmation number (optional)', 'Número de confirmación (opcional)')}<input id="hj-num" type="text" maxlength="120" autocomplete="off"></label><button type="button" class="prim" data-hj="entradaReservada">${firme ? tr('Save the number', 'Guardar el número') : tr('It\'s already booked', 'Ya está reservado')}</button>` : `<p class="tenue" role="status">${tr('Booked. Everyone sees the same state in Day and To do.', 'Reservado. En Día y en Pendientes se ve el mismo estado.')}</p>`}
    <div id="hj-boletos"></div></div>`;
}
function montaBoletoFicha(p) {
  const c = $('#hj-boletos'); if (!c || !UID) return;
  montarBoletos(c, { usuario_id: UID, d: p.d, reservas: [{ id: p.id, titulo: txt(p, 'txt'), codigo: codigoActividad(p) }], solo: p.id }).catch(x => { if (x?.name !== 'CuentaCambio') c.textContent = tr('Tickets are not available on this browser.', 'Los boletos no están disponibles en este navegador.'); });
}
function renderHoja() {
  let h = $('#hoja'); if (!h) { h = document.createElement('div'); h.id = 'hoja'; document.body.appendChild(h); }
  const app = $('#app');
  if (!HJ) { h.hidden = true; h.innerHTML = ''; if (app) app.inert = false; return; }
  if (HJ.p?.id !== undefined) { const fr = E.plan.find(x => x.id === HJ.p.id); if (fr && !fr.borrado) HJ.p = fr; } // la fila del plan es la única fuente: si cambió, la ficha lo ve
  const { f, p } = HJ, ot = nombre(OTRO());
  if (HJ.cargando || HJ.err) { h.hidden = false; if (app) app.inert = true; h.innerHTML = `<button class="hj-fondo" data-hj="cerrar" tabindex="-1" aria-hidden="true"></button><div class="hj-panel" role="dialog" aria-modal="true" aria-label="${esc(f.nombre)}"><button type="button" class="hj-cerrar" data-hj="cerrar">${tr('Close', 'Cerrar')}</button><div class="hj-ficha"><h2>${esc(f.nombre)}</h2><p class="tenue" role="status">${HJ.err ? tr('Couldn\'t load the details. Close and try again.', 'No se pudo cargar la ficha. Cierra y vuelve a intentar.') : tr('Loading…', 'Cargando…')}</p></div></div>`; return; }
  const ht = horaPara(f, HJ.base), firme = p && esFirme(p), enDia = !!p, slot = p && esSlot(p);
  const horaTxt = ht.cerrado ? (ht.dia ? `<span class="cerrado">${tr('Closed that day', 'Cerrado ese día')}</span>` : `<span class="cerrado">${tr(`Closed at ${esc(HJ.base)}, no more openings today`, `Cerrado a las ${esc(HJ.base)}, ya no abre hoy`)}</span>`)
    : ht.desconocido ? `<span class="tenue">${tr('Hours not confirmed', 'Horario sin confirmar')}</span>`
      : ht.movida ? `<span class="cerrado">${tr(`Closed at ${esc(HJ.base)}, opens at ${esc(ht.h)}`, `Cerrado a las ${esc(HJ.base)}, abre a las ${esc(ht.h)}`)}</span> <span class="tenue">(${rngTxt(ht.rng)})</span>`
        : `<span class="abierto">${tr('Open', 'Abierto')} ${rngTxt(ht.rng)}</span>`;
  const bd = HJ.baseDe, deDonde = bd && !p && !ht.cerrado && !ht.movida ? `<p class="tenue hj-base">${tr(`Suggested time ${esc(HJ.base)}: “${esc(bd.txt)}” ends at ${bd.fin}`, `Hora sugerida ${esc(HJ.base)}: «${esc(bd.txt)}» termina a las ${bd.fin}`)}${bd.colchon ? tr(`, plus ${bd.colchon} min to get out of the airport`, `, más ${bd.colchon} min para salir del aeropuerto`) : ''}${bd.min ? (bd.modo === 'walking' ? tr(`, plus about ${bd.min} min on foot`, `, más unos ${bd.min} min a pie`) : bd.medio ? tr(`, plus about ${bd.min} min by ${MEDIO_NOMBRE[bd.medio]?.[0] || bd.medio}`, `, más unos ${bd.min} min en ${MEDIO_NOMBRE[bd.medio]?.[1] || bd.medio}`) : tr(`, plus about ${bd.min} min by taxi`, `, más unos ${bd.min} min en taxi`)) : ''}. ${tr('You can change it after adding.', 'Puedes cambiarla al agregar.')}</p>` : '';
  const url = f.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.lat ? f.lat + ',' + f.lng : f.nombre + ' ' + (f.direccion || cc(DIA)))}`;
  const reservaUrl = urlHttp(f.web), conReserva = !!reservaUrl; HJ.conR = conReserva; // sin enlace de reserva el destino es Maps y el botón lo dice
  let A = '';
  // v53 (UX-04): sin botones deshabilitados: «ya está en el día», «cerrado» y «reservado» ya los dicen el plan y el horario de la misma ficha.
  if (!enDia && !ht.cerrado) A += `<button type="button" class="prim" data-hj="agregar">${ht.movida ? tr(`Add to the day, opens at ${esc(ht.h)}`, `Agregar al día, abre a las ${esc(ht.h)}`) : tr(`Add to the day at ${esc(ht.h)}`, `Agregar al día a las ${esc(ht.h)}`)}</button>`;
  if (p?.propuesta_por === YO) A += `<p class="tenue hj-espera" role="status">${tr(`Waiting for ${ot}'s vote`, `Esperando el voto de ${ot}`)}</p>`;
  else if (!(p && (p.quien === 'ambos' || slot)) && !(!p && ht.cerrado)) A += `<button type="button" data-hj="proponer">${tr(`Suggest to ${ot}`, `Proponer a ${ot}`)}</button>`;
  if (firme) { /* reservado: lo dice la fila «Reserva» del plan */ }
  else if (HJ.asked) A += `<div class="hj-pregunta" role="group" aria-label="${tr('Book', 'Reservar')}">${conReserva ? tr('The booking opened in another tab.', 'La reserva se abrió en otra pestaña.') : tr('Maps opened in another tab. There is no booking link for this place.', 'Maps se abrió en otra pestaña. Este lugar no tiene enlace de reserva.')}<br><b>${tr('Did you book?', '¿Ya reservaste?')}</b><div class="acc"><button type="button" class="prim" data-hj="siR">${tr('Yes, I booked', 'Sí, ya reservé')}</button><button type="button" data-hj="noR">${tr('Not yet', 'Todavía no')}</button></div></div>`;
  else A += `<a class="boton hj-reservar" data-hj="reservar" href="${esc(urlHttp(conReserva ? reservaUrl : url) || '#')}" target="_blank" rel="noopener">${conReserva ? tr('Book', 'Reservar') : tr('Open in Maps', 'Abrir en Maps')}</a>`;
  if (!conReserva && !firme && !HJ.asked && !p?.boleto_obligatorio) A += `<button type="button" data-hj="siR">${tr('I already booked it', 'Ya lo reservé')}</button>`;
  if (conReserva) A += `<a class="boton mapas" href="${esc(urlHttp(url) || '#')}" target="_blank" rel="noopener" aria-label="${esc(tr('Open in Maps', 'Abrir en Maps') + ': ' + f.nombre)}">${tr('Open in Maps', 'Abrir en Maps')}</a>`;
  const web = f.web ? (() => { try { return new URL(f.web).hostname.replace(/^www\./, ''); } catch { return f.web; } })() : '';
  const fm = n => (+n).toLocaleString(LOC());
  const precio = f.precio_nivel ? SIMB.repeat(f.precio_nivel) : '';
  h.hidden = false; if (app) app.inert = true;
  h.innerHTML = `<button class="hj-fondo" data-hj="cerrar" tabindex="-1" aria-hidden="true"></button><div class="hj-panel${f.foto_url ? '' : ' sin-foto'}" role="dialog" aria-modal="true" aria-label="${esc(f.nombre)}"><button type="button" class="hj-cerrar" data-hj="cerrar">${tr('Close', 'Cerrar')}</button>
    ${f.foto_url ? `<div class="hj-foto"><img src="${esc(f.foto_url)}" alt="${esc(f.nombre)}" loading="lazy"><small>${tr('Photo', 'Foto')}: ${esc(f.foto_credito || 'Google')}</small></div>` : ''}
    <div class="hj-ficha"><h2>${esc(f.nombre)}</h2>${f.resumen ? `<div class="tipo">${esc(f.resumen)}</div>` : ''}
    ${f.google && f.fuente !== 'osm' ? `<div class="rat"><b>★ ${(+f.google).toLocaleString(LOC(), { minimumFractionDigits: 1 })}</b>${f.google_n ? ` · ${tr(`${fm(f.google_n)} reviews`, `${fm(f.google_n)} reseñas`)}` : ''}${precio ? ' · ' + precio : ''}</div>` : ''}
    <dl>${f.direccion && !direccionRepiteNombre(f.nombre, f.direccion) ? `<dt>${tr('Address', 'Dirección')}</dt><dd>${esc(f.direccion)}</dd>` : ''}${ht.desconocido ? '' : `<dt>${tr('Hours', 'Horario')} · ${dowl(DIA)} ${DIA}</dt><dd>${horaTxt}${f.horario ? ' ' + estChip(estadoDato(true, verDeFicha(f))) : ''}</dd>`}${f.tel ? `<dt>${tr('Phone', 'Teléfono')}</dt><dd><a href="tel:${esc(String(f.tel).replace(/ /g, ''))}">${esc(f.tel)}</a></dd>` : ''}${web ? `<dt>${tr('Website', 'Sitio web')}</dt><dd><a href="${esc(urlHttp(f.web))}" target="_blank" rel="noopener">${esc(web)}</a></dd>` : ''}</dl>
    ${p ? fichaPlanHTML(p) : ''}${p?.boleto_obligatorio ? entradaHTML(p) : ''}${deDonde}<div class="hj-acciones">${A}</div></div></div>`;
  if (p?.boleto_obligatorio) montaBoletoFicha(p);
}
// v53 (COMER-08): lo que se elige de una búsqueda conserva de dónde viene (fuente), su id en ese proveedor y la fecha de consulta. Solo si la base ya tiene las columnas
// (migración 2026-12-12_v53_recos.sql); sin ellas no se escribe nada de esto y todo sigue como antes.
function procedenciaLugar(f) {
  if (!f || !f.fuente || !planTiene('fuente')) return {};
  const v = verDeFicha(f), id = f.id != null && String(f.id).trim() ? String(f.id).replace(/^g:/, '') : null;
  return { fuente: String(f.fuente), fuente_id: id, consultado: v?.fecha ? String(v.fecha).slice(0, 10) : null };
}
function filaNueva(extra = {}) {
  const f = HJ.f, ht = horaPara(f, HJ.base);
  return { d: DIA, h: ht.h || HJ.base, quien: YO, txt: f.nombre_es || f.nombre, ...(f.nombre_en && planTiene('txt_en') ? { txt_en: f.nombre_en } : {}), lugar: f.direccion || null, lat: f.lat ?? null, lng: f.lng ?? null, dur_min: recoPorNombre(f.nombre_es || f.nombre)?.dur_min || null, ...procedenciaLugar(f), ...extra }; // sin duración inventada (P17): sin dato, queda vacío y el hilo la estima como «aprox.»
}
async function accionHoja(a) {
  if (!HJ) return; const { f, p } = HJ;
  if (a === 'cerrar') return cerrarHoja();
  if (a === 'reservar') { if (!HJ.conR) return; HJ.asked = true; renderHoja(); document.querySelector('#hoja [data-hj="siR"]')?.focus(); return; }
  if (a === 'noR') { HJ.asked = false; renderHoja(); return; }
  if (a === 'siR' && p && esSlot(p)) { const s = E.slots.find(x => 's-' + x.id === p.id); cerrarHoja(); if (s) formReserva(s); return; }
  let r;
  if (a === 'agregar') { r = await escribe('plan', filaNueva()); if (r) { const id = r[0]?.id; cerrarHoja(); limpiarBusqueda(); toast(tr(`Added ${f.nombre} to ${diaMes(DIA)}.`, `Se agregó ${f.nombre} al ${diaMes(DIA)}.`), id ? () => borrarSuave('plan', id) : null); } return; }
  if (a === 'proponer') {
    r = p ? await escribe('plan', { id: p.id, propuesta_por: YO }) : await escribe('plan', filaNueva({ propuesta_por: YO }));
    if (r) { cerrarHoja(); limpiarBusqueda(); await guardado(r, tr(`Suggested to ${nombre(OTRO())}. They\'ll see it in the thread.`, `Se lo propusiste a ${nombre(OTRO())}. Lo verá en el hilo.`)); } return; // «guardado» dice pendiente mientras el servidor no confirme
  }
  if (a === 'entradaReservada' && p) {
    const n = ($('#hj-num')?.value || '').trim().slice(0, 120), nuevo = n || (esFirme(p) ? p.reservado : 'sí');
    if (esFirme(p) && !n) return;
    r = await escribe('plan', { id: p.id, reservado: nuevo, ...(p.cancelada && planTiene('cancelada') ? { cancelada: false } : {}) });
    if (r) { renderHoja(); document.querySelector('#hoja .hj-entrada button, #hoja .hj-cerrar')?.focus(); guardado(r, n ? tr(`Booked, number ${n}. ${nombre(OTRO())} can see it.`, `Reservado, número ${n}. ${nombre(OTRO())} lo ve.`) : tr(`Marked as booked. ${nombre(OTRO())} can see it.`, `Marcado como reservado. ${nombre(OTRO())} lo ve.`)); }
    return;
  }
  if (a === 'siR') {
    r = p ? await escribe('plan', { id: p.id, reservado: 'sí' }) : await escribe('plan', filaNueva({ reservado: 'sí' }));
    if (r) { cerrarHoja(); limpiarBusqueda(); await guardado(r, tr(`Marked as booked. ${nombre(OTRO())} can see it.`, `Marcado como reservado. ${nombre(OTRO())} lo ve.`)); }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hj]'); if (!b || !$('#hoja')?.contains(b)) return;
  if (b.dataset.hj === 'reservar') { setTimeout(() => accionHoja('reservar'), 0); return; }
  e.preventDefault(); accionHoja(b.dataset.hj);
});
// «Buscar hotel» y «Ya reservé» aparecen en la cabecera del día y en Pendientes: un solo manejador para todas las vistas.
// (Antes solo #t-falta los escuchaba y en la vista del día el botón no hacía nada.)
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-a="hotel"], button[data-a="hotel-ya"]'); if (!b) return;
  buscarHotel({ ciudad: b.dataset.c, desde: b.dataset.d, hasta: b.dataset.h }, b.dataset.a === 'hotel-ya' ? 'ya' : 'buscar');
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (HJ) { e.preventDefault(); cerrarHoja(); } else if (BUSQ.res !== null && document.activeElement?.id === 'q-hj') { BUSQ.res = null; resultadosHTML(); }
});
async function abrirResultado(x, op) {
  const ctx = claveBusq(); if (BUSQ.ctx && BUSQ.ctx !== ctx) return; // D01: un resultado de otro día, ciudad o idioma no se abre
  if (x.local) { abrirHoja(x.ficha, x.p || null, op); return; } // coincidencia de lo ya cargado (LED-066): no hay ficha remota que pedir
  if (x.fuente === 'osm' && Number.isFinite(x.lat)) { abrirHoja(fichaPhoton(x, { hoy: hoyLocal() }), null, op); return; } // resultado de Photon: ya trae lo que OpenStreetMap sabe; el servidor no tiene más que dar
  if (DEMO && !sb) { const d = DEMO_LUGARES.find(y => y.id === x.place_id); abrirHoja({ ...d, id: 'g:' + d.id, resumen: d.s[IDIOMA], maps_url: null, foto_url: null }, null, op); return; }
  HJ = { f: { nombre: x.nombre, direccion: x.secundario }, p: null, cargando: true, op }; renderHoja(); document.querySelector('#hoja .hj-cerrar')?.focus(); navCapa('hoja');
  try {
    const f = await llamarLugares('ficha', { place_id: x.place_id, d: DIA, sessionToken: BUSQ.token, idioma: IDIOMA });
    BUSQ.token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    // Sin llave de Google la ficha de un id de Google responde disponible:false: se muestra lo que ya se sabe (nombre,
    // dirección y la liga pública de Maps), sin error. Las fichas OSM traen campos null y sin calificación.
    if (!HJ) return; if (ctx !== claveBusq()) { HJ = null; renderHoja(); navCierra('hoja'); return; } abrirHoja(f?.disponible === false ? { nombre: x.nombre, direccion: x.secundario, fuente: 'osm' } : f, null, op);
  } catch { if (HJ) { HJ.cargando = false; HJ.err = true; renderHoja(); } }
}
function ligarHilo(enfoque) {
  const dia = $('#dia'); if (!dia) return;
  if (BUSQ.ctx && BUSQ.ctx !== claveBusq()) invalidaBusqueda(); // cambió el día, la ciudad o el idioma: se descarta lo buscado y lo que venga en vuelo
  const inp = $('#q-hj'); if (enfoque) inp.focus();
  inp.oninput = () => { clearTimeout(inp._k); BUSQ.ac?.abort(); BUSQ.n++; BUSQ.res = null; resultadosHTML(); const c0 = claveBusq(); inp._k = setTimeout(() => { if (c0 === claveBusq() && document.contains(inp)) buscarLugares(inp.value); }, 250); }; // al teclear, los resultados de la consulta anterior se retiran al instante: nada viejo es tocable
  inp.onfocus = () => { if (BUSQ.res === null && DEMO && !sb) buscarLugares(inp.value); };
  resultadosHTML();
  $('#res-hj').onclick = e => {
    const m = e.target.closest('[data-manual]'); if (m) { const t = inp.value.trim(); if (t) { limpiarBusqueda(); formPlan({ txt: t, h: horaBase() }); } return; } // siempre queda el camino de agregar a mano (LED-066)
    const b = e.target.closest('[data-res]'); if (b && Array.isArray(BUSQ.res) && BUSQ.q === inp.value && BUSQ.ctx === claveBusq()) abrirResultado(BUSQ.res[+b.dataset.res], b);
  };
  dia.querySelectorAll('[data-ficha]').forEach(b => b.onclick = () => { const p = [...TODO_DIA, ...SIN_HORA].find(x => String(x.id) === b.dataset.ficha); if (p) abrirHoja(fichaDePlan(p), p, b); });
  dia.querySelectorAll('[data-hueco]').forEach(b => b.onclick = () => { HUECO = b.dataset.hueco; inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (BUSQ.res === null && DEMO && !sb) buscarLugares(inp.value); });
  montarReencuentros(dia); montarMargenes(dia); prepararRutas(dia);
  dia.querySelectorAll('[data-prop]').forEach(b => b.onclick = async () => {
    if (b.dataset.prop === 'si') { if (await escribe('plan', { id: b.dataset.id, quien: 'ambos', propuesta_por: null })) toast(tr('Added for both of you.', 'Agregado para los dos.')); }
    else { await borrarSuave('plan', b.dataset.id); toast(tr('Dismissed.', 'Descartado.')); }
  });
}
// Costo estimado de la fila (LED-137): solo si se anotó; es un estimado de la pareja, no un gasto.
const costoTxt = p => p.costo_eur == null || p.costo_eur === '' || !Number.isFinite(+p.costo_eur) || +p.costo_eur < 0 ? '' : tr(`est. ${dinero(+p.costo_eur)}`, `aprox. ${dinero(+p.costo_eur)}`);
const fmtH = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}` : `${m} min`;
// P12: con «Mi ubicación» apagado no se lee el GPS ni se comparte nada; se avisa dónde prenderlo.
function ubicacionPrendida() {
  if (E.perfil.find(p => p.rol === YO)?.respuestas?.conecta?.ubicacion) return true;
  alerta(tr('“My location” is off, so nothing was shared. Turn it on in your account, under Privacy, and try again.', '«Mi ubicación» está apagado, así que no se compartió nada. Préndelo en tu cuenta, en Privacidad, y vuelve a intentar.')); return false;
}
function gps() {
  if (!navigator.geolocation) return alerta(tr('Your browser can\'t get your location.', 'Tu navegador no puede obtener tu ubicación.'));
  if (!ubicacionPrendida()) return;
  // capturada_en = la hora de la LECTURA del GPS (no la de envío): el servidor rechaza lecturas viejas o del futuro.
  navigator.geolocation.getCurrentPosition(p => Number.isFinite(p.timestamp) && escribe('posiciones', { rol: YO, lat: p.coords.latitude, lng: p.coords.longitude, precision_m: Math.round(p.coords.accuracy), fuente: 'app', capturada_en: new Date(p.timestamp).toISOString() }, 'rol'),
    e => alerta(tr('Couldn\'t get your location: ', 'No se pudo obtener tu ubicación: ') + e.message), { enableHighAccuracy: true, timeout: 15000 });
}

// Etiquetas del mapa en el idioma de la interfaz (name:es / name:en de OpenStreetMap; si falta, el nombre local).
// Ola 2 (B29): las ayudas del mapa (gestos y botones de zoom) se crean una vez con el idioma de ese momento; al cambiar de idioma se reescriben.
function idiomaMapa() {
  if (!mapa) return;
  try {
    const loc = localeMapa(), el = document.getElementById('mapa'); if (!el) return;
    mapa._locale = { ...(mapa._locale || {}), ...loc };
    const mac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '');
    el.querySelectorAll('.maplibregl-desktop-message').forEach(n => { n.textContent = mac ? loc['CooperativeGesturesHandler.MacHelpText'] : loc['CooperativeGesturesHandler.WindowsHelpText']; });
    el.querySelectorAll('.maplibregl-mobile-message').forEach(n => { n.textContent = loc['CooperativeGesturesHandler.MobileHelpText']; });
    el.querySelectorAll('canvas.maplibregl-canvas').forEach(n => n.setAttribute('aria-label', loc['Map.Title'])); // T8: la región del mapa lleva su nombre en el idioma activo
    for (const [c, k] of [['.maplibregl-ctrl-zoom-in', 'NavigationControl.ZoomIn'], ['.maplibregl-ctrl-zoom-out', 'NavigationControl.ZoomOut']]) el.querySelectorAll(c).forEach(n => { n.setAttribute('aria-label', loc[k]); n.setAttribute('title', loc[k]); });
  } catch { }
}
function etiquetasMapa() {
  idiomaMapa();
  if (!mapa?.isStyleLoaded?.()) return;
  for (const l of mapa.getStyle().layers || []) if (l.type === 'symbol' && l.layout?.['text-field']) { try { mapa.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:' + IDIOMA], ['get', 'name_int'], ['get', 'name']]); } catch { } }
}
// v53 (UX-05): MapLibre (≈0,8 MB de código más su hoja) ya no se baja en el primer pantallazo: se pide cuando el mapa está por verse
// (o se toca «Ver en el mapa»). La hoja va ANTES de las propias, para que las reglas de la app sigan mandando sobre las de MapLibre.
// Sin red sale de la caché del service worker (sigue en BASE).
let MAPA_CARGA = null, MAPA_OBS = null, MAPA_TODO = null, PIN_PEND = null;
function cargarMapa() {
  return MAPA_CARGA ||= new Promise((ok, mal) => {
    const m = $('#mapa'); if (m && !m.childElementCount) m.textContent = tr('Loading the map…', 'Cargando el mapa…');
    if (!document.querySelector('link[href$="maplibre-gl-4.7.1.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/maplibre-gl-4.7.1.css'; document.head.insertBefore(l, document.querySelector('link[rel=stylesheet]')); }
    const sc = document.createElement('script'); sc.src = 'vendor/maplibre-gl-4.7.1.js';
    sc.onload = () => ok(); sc.onerror = () => { MAPA_CARGA = null; sc.remove(); mapaFalla(true); mal(new Error('mapa')); };
    document.head.append(sc);
  }).then(() => { const m = $('#mapa'); if (m && !m.childElementCount) m.textContent = ''; if (TAB === 'dia' && MAPA_TODO) { pMapa(MAPA_TODO); pMapa(MAPA_TODO); } }); // la 1.ª crea el mapa; la 2.ª pone los pines aunque el estilo no cargue (sin red), como antes al abrir
}
// v54: un mapa que no carga lo dice y ofrece la ruta; nunca queda un recuadro vacío.
function mapaFalla(si) {
  const m = $('#mapa'); if (!m) return; m.classList.toggle('sin-mapa-cargado', si); let n = $('#mapa-falla');
  if (!si) return void n?.remove();
  const ps = (MAPA_TODO || []).map(coordsPlan).filter(Boolean); if (!n) { n = document.createElement('div'); n.id = 'mapa-falla'; n.setAttribute('role', 'status'); m.before(n); }
  n.innerHTML = `<p>${tr('The map could not load. Your plan is complete in the list.', 'El mapa no cargó. Tu plan está completo en la lista.')}</p>${ps.length ? `<a class="boton" href="${ps.length > 1 ? irDe(ps[0], ps[ps.length - 1], 'walking') : irA(ps[0][0], ps[0][1])}" target="_blank" rel="noopener">${tr('See the route', 'Ver ruta')}</a>` : ''}`;
}
function vigilarMapa() {
  const m = $('#mapa'); if (!m || MAPA_OBS) return;
  if (typeof IntersectionObserver !== 'function') return void cargarMapa().catch(() => { });
  MAPA_OBS = new IntersectionObserver(xs => { if (xs.some(x => x.isIntersecting)) { MAPA_OBS.disconnect(); cargarMapa().catch(() => { MAPA_OBS = null; }); } }, { rootMargin: '300px 0px' });
  MAPA_OBS.observe(m);
}
function pMapa(todo) {
  MAPA_TODO = todo;
  if (!window.maplibregl) return vigilarMapa();
  if (!mapa) {
    try { mapa = new maplibregl.Map({ container: 'mapa', style: 'https://tiles.openfreemap.org/styles/positron', center: [12.4769, 41.8986], zoom: 12.5, cooperativeGestures: true, attributionControl: { compact: true },
      locale: localeMapa() }); } catch (e) { mapa = null; registrarError(e, 'mapa'); return mapaFalla(true); } // sin WebGL el constructor truena
    const nuevoMapa = mapa, plazo = setTimeout(() => { if (mapa === nuevoMapa && !nuevoMapa.isStyleLoaded?.()) mapaFalla(true); }, 9000);
    mapa.on('load', () => { clearTimeout(plazo); if ($('#mapa-falla')) { mapaFalla(false); mapa.resize(); } });
    // LED-095: acercar y alejar con botones, sin gestos (el mapa también se recorre desde la lista: «Ver en el mapa» y «Ver en el plan»)
    mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapa.on('load', () => { etiquetasMapa(); document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); mapa.on('zoomend', abrirPines); pMapa(todo); });
    return;
  }
  marcas.forEach(m => m.remove()); marcas = [];
  const col = { lau: '#0f8b8d', osv: '#ff5fa2', ambos: '#f2c230' }; const pts = [];
  const nums = numPines(todo); // el mismo número en el pin y en la lista (P8): solo cuentan los pasos con coordenadas
  todo.forEach(p => {
    const l = L(p.lugar_id); const lat = p.lat || l?.lat, lng = p.lng || l?.lng; if (!lat) return;
    pts.push([lng, lat, p.quien]);
    const el = document.createElement('div'); el.className = 'pin'; el.style.background = col[p.quien]; el.textContent = nums.get(p.id);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mk.togglePopup(); } });
    const mk = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).setPopup(new maplibregl.Popup({ offset: 14 }).setDOMContent(popPlan(p))).addTo(mapa); mk.delPlan = true; mk.planId = String(p.id); marcas.push(mk);
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', 'Pin ' + nums.get(p.id) + ': ' + p.h + ' ' + txt(p, 'txt')); // después del Marker: MapLibre pone «Map marker»
  });
  for (const po of E.posiciones) {
    if (!po.lat || !reciente(po)) continue; const el = document.createElement('div'); el.className = 'pin me'; el.style.background = col[po.rol];
    const hace = Math.round((Date.now() - new Date(po.t)) / 60000);
    marcas.push(new maplibregl.Marker({ element: el }).setLngLat([po.lng, po.lat]).setPopup(new maplibregl.Popup({ offset: 10 }).setText(tr(`${Nombre(po.rol)}${po.etiqueta ? ' · ' + po.etiqueta : ''} · ${hace < 60 ? hace + ' min' : Math.round(hace / 60) + ' h'} ago`, `${Nombre(po.rol)}${po.etiqueta ? ' · ' + po.etiqueta : ''} · hace ${hace < 60 ? hace + ' min' : Math.round(hace / 60) + ' h'}`))).addTo(mapa));
  }
  if (pts.length) { const b = new maplibregl.LngLatBounds(); pts.forEach(p => b.extend([p[0], p[1]])); mapa.fitBounds(b, { padding: { top: 44, bottom: 44, left: 48, right: 80 /* v53 (N7): los botones de zoom ocupan 54 px a la derecha y tapaban pines */ }, maxZoom: 15, duration: 0 }); }
  leyendaMapa(pts, col);
  abrirPines();
  if (PIN_PEND) { const id = PIN_PEND; PIN_PEND = null; verPin(id); }
}
// Ola 4: leyenda del mapa. Dice de quién es cada color de punto (antes no se explicaba en ningún lado). Solo salen los colores que hay ese día.
// Los puntos de la leyenda NO llevan la clase .pin (la app y las pruebas cuentan los .pin del mapa como actividades); llevan el mismo color en línea y ola4_remates.css repite la regla de piel.
function leyendaMapa(pts, col) {
  const caja = $('#mapa'); if (!caja) return;
  let ley = caja.querySelector('.mapa-ley');
  if (!ley) { ley = document.createElement('div'); ley.className = 'mapa-ley'; caja.appendChild(ley); }
  const hay = r => pts.some(p => p[2] === r), otro = OTRO();
  const filas = [['ambos', tr('Together', 'Juntos')], [YO, tr('You', 'Tú')], [otro, Nombre(otro)]].filter(f => hay(f[0]));
  ley.hidden = !filas.length; ley.textContent = '';
  ley.setAttribute('role', 'group'); ley.setAttribute('aria-label', tr('Map colors', 'Colores del mapa'));
  for (const [r, t] of filas) {
    const s = document.createElement('span'), i = document.createElement('i');
    i.className = 'ley-pin'; i.style.background = col[r]; i.setAttribute('aria-hidden', 'true');
    s.append(i, document.createTextNode(t)); ley.appendChild(s);
  }
}
// LED-096: en un teléfono no hay ⌘ ni rueda; la pista dice siempre lo que sirve ahí (dos dedos). En escritorio, la de cada sistema.
function localeMapa() {
  const tactil = matchMedia('(pointer: coarse)').matches, movil = tr('Use two fingers to move the map', 'Usa dos dedos para mover el mapa');
  const w = tactil ? movil : tr('Use Ctrl + scroll to zoom the map', 'Usa Ctrl + rueda para hacer zoom en el mapa'), m = tactil ? movil : tr('Use ⌘ + scroll to zoom the map', 'Usa ⌘ + rueda para hacer zoom en el mapa');
  return { 'CooperativeGesturesHandler.WindowsHelpText': w, 'CooperativeGesturesHandler.MacHelpText': m, 'CooperativeGesturesHandler.MobileHelpText': movil, 'NavigationControl.ZoomIn': tr('Zoom in', 'Acercar'), 'NavigationControl.ZoomOut': tr('Zoom out', 'Alejar'), 'Map.Title': tr('Map', 'Mapa'), 'Marker.Title': tr('Map marker', 'Marcador del mapa') };
}
// LED-095: selección en los dos sentidos. Del pin a la fila («Ver en el plan» en su globo) y de la fila al pin (el número de la fila).
function popPlan(p) {
  const d = document.createElement('div'), t = document.createElement('span'), b = document.createElement('button');
  d.className = 'pin-pop'; t.textContent = p.h + ' ' + txt(p, 'txt'); b.type = 'button'; b.className = 'liga'; b.textContent = tr('See in the plan', 'Ver en el plan');
  b.onclick = () => verEnPlan(p.id); d.append(t, b); return d;
}
function verEnPlan(id) {
  const f = [...document.querySelectorAll('#dia [data-ficha]')].find(b => b.dataset.ficha === String(id))?.closest('.paso'); if (!f) return;
  document.querySelectorAll('#dia .paso.sel').forEach(x => x.classList.remove('sel')); f.classList.add('sel');
  f.scrollIntoView({ block: 'center', behavior: 'smooth' }); f.querySelector('.hj-nombre')?.focus({ preventScroll: true });
}
function verPin(id) {
  if (!mapa) { PIN_PEND = String(id); $('#mapa')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); cargarMapa().catch(() => { }); return; } // v53 (UX-05): el mapa aún no se cargó
  const mk = marcas.find(m => m.planId === String(id)); if (!mk || !mapa) return;
  marcas.forEach(m => m.getElement().classList.remove('sel')); mk.getElement().classList.add('sel');
  $('#mapa')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  mapa.easeTo({ center: mk.getLngLat(), zoom: Math.max(mapa.getZoom(), 14.5), duration: 400 });
  if (!mk.getPopup()?.isOpen()) mk.togglePopup();
}
// Pines encimados (un aeropuerto lejos obliga a alejar el mapa y los del centro quedan uno sobre otro): se abren en fila, sin salirse del mapa,
// para que se lean todos los números. Al acercar el mapa vuelven solos a su sitio. La línea punteada sigue yendo al punto real.
function abrirPines() {
  if (!mapa) return;
  const ancho = mapa.getContainer().clientWidth, PASO = 27, ps = marcas.filter(m => m.delPlan).map(m => ({ m, p: mapa.project(m.getLngLat()) })), grupos = [];
  for (const x of ps) { const g = grupos.find(g => g.some(y => Math.hypot(y.p.x - x.p.x, y.p.y - x.p.y) < 24)); if (g) g.push(x); else grupos.push([x]); }
  for (const g of grupos) {
    const medio = (g.length - 1) / 2 * PASO + 15, W = ancho - (Math.min(...g.map(x => x.p.y)) < 125 ? 58 : 0), cx = g.reduce((s, x) => s + x.p.x, 0) / g.length, corr = g.length > 1 ? Math.min(Math.max(cx, medio), Math.max(medio, W - medio)) - cx : 0;
    g.forEach((x, i) => x.m.setOffset(g.length > 1 ? [cx + corr + (i - (g.length - 1) / 2) * PASO - x.p.x, 0] : [0, 0]));
  }
}

// Pendientes: cada fila dice qué hacer y lo hace
const VERBO = () => ({
  noche_sin_hotel: [tr('Find hotel', 'Buscar hotel'), 'hotel'], traslado_falta: [tr('Add transfer', 'Agregar traslado'), 'tras'], traslado_sin_boleto: [tr('Add ticket', 'Agregar boleto'), 'tras'],
  entrada_sin_reserva: [tr('Open entry', 'Abrir entrada'), 'plan'], cancelacion_hotel: [tr('Open hotel', 'Abrir hotel'), 'hotel-ed'], hotel_sin_confirmar: [tr('Open hotel', 'Abrir hotel'), 'hotel-ed'], ancla_sin_decidir: [tr('Vote', 'Votar'), 'comer'], ancla_sin_reserva: [tr('Add booking', 'Agregar reserva'), 'comer'],
  cerrado: [tr('Change', 'Cambiar'), 'dia'], doble_comida: [tr('Fix', 'Arreglar'), 'comer'], lau_vacio: [tr('Plan', 'Planear'), 'dia'], reencuentro: [tr('See the day', 'Ver el día'), 'dia'],
  trampa: [tr('Change', 'Cambiar'), 'comer'], ficha_sin_fuente: [tr('Review', 'Revisar'), 'comer'], ficha_vieja: [tr('Review', 'Revisar'), 'comer'],
  pago_sin_clasificar: [tr('Split it', 'Repartir'), 'gastos'], mascota: [tr('Assign', 'Asignar'), 'mascota'], mismo_lugar: [tr('Edit or remove', 'Editar o quitar'), 'plan'], sin_respiro: [tr('See the day', 'Ver el día'), 'dia'],
  horario_desconocido: [tr('Check hours', 'Revisar horario'), 'comer'], candidata_cerrada: [tr('Vote', 'Votar'), 'comer'],
  choque_horario: [tr('See the day', 'Ver el día'), 'dia'], choque_posible: [tr('See the day', 'Ver el día'), 'dia'], llega_tarde: [tr('See the day', 'Ver el día'), 'dia'], colchon_vuelo: [tr('See the day', 'Ver el día'), 'dia'],
});
// «Falta hotel en X»: dos botones, buscar o decir que ya está reservado (sin teclear nada).
const botonesHotel = (d, c, h = '') => `<span class="acc-hotel"><button type="button" class="prim" data-a="hotel" data-d="${esc(d ?? '')}" data-c="${esc(c)}" data-h="${esc(h)}" aria-label="${esc(tr('Find hotel', 'Buscar hotel') + ' · ' + ciu(c))}">${tr('Find hotel', 'Buscar hotel')}</button><button type="button" data-a="hotel-ya" data-d="${esc(d ?? '')}" data-c="${esc(c)}" data-h="${esc(h)}" aria-label="${esc(tr('I already booked', 'Ya reservé') + ' · ' + ciu(c))}">${tr('I already booked', 'Ya reservé')}</button></span>`;
// R9 (Q06): con los acuerdos de voto sin aceptar por los dos, To do no pide votar cada comida: pide UNA cosa, aceptar los acuerdos.
// `h.n` = cuántas comidas esperan eso y `h.d` = la primera. El conteo de pendientes no cambia (lo calcula quien cuenta; esto solo es lo que se ve).
function filaAceptarAcuerdos(h) {
  const falta = faltanReglasDeVoto(E.acuerdos).map(r => r === YO ? tr('you', 'tú') : nombre(r)).join(tr(' and ', ' y '));
  const cenas = (h.cenas ?? true), n = h.n || 1;
  const sub = tr(`${cenas ? 'Dinners' : 'Meals'} to vote on: ${n}${h.d ? ` · next, ${diaMes(h.d)}` : ''}${falta ? ` · still to accept: ${falta}` : ''}`, `${cenas ? 'Cenas' : 'Comidas'} por votar: ${n}${h.d ? ` · la próxima, ${diaMes(h.d)}` : ''}${falta ? ` · falta que acepte: ${falta}` : ''}`);
  return `<button class="hall fila" data-a="acuerdos" data-d="${esc(h.d ?? '')}"><span class="s ${sevYo(h.sev)}"></span><span class="x">${tr('The voting agreements are not accepted yet', 'Todavía no están aceptados los acuerdos de voto')}<small>${esc(sub)}</small></span><span class="verbo">${tr('Accept the agreements', 'Aceptar los acuerdos')}</span></button>`;
}
function fHall(h) {
  // Un grupo se abre y deja cada pendiente con su propio botón (antes un solo toque abría solo el primero).
  if (h.items && h.items.length > 1) return `<details class="hall grupo-det"><summary><span class="s ${sevYo(h.sev)}"></span><span class="x">${esc(aTi(h))}</span></summary><div class="grupo-items">${h.items.map(fHall).join('')}</div></details>`;
  if (h.accion === 'aceptar_acuerdos') return filaAceptarAcuerdos(h);
  const [v, a] = h.accion === 'hecho' ? [tr('Done', 'Listo'), 'hecho'] : h.accion === 'confirmar' ? [tr('Confirm', 'Confirmar'), 'comer'] : (['ancla_sin_decidir', 'candidata_cerrada'].includes(h.regla) && !puedeVotar(E.acuerdos) ? [tr('Review the agreements', 'Ver los acuerdos'), 'acuerdos'] : VERBO()[h.regla]) || [tr('View', 'Ver'), 'dia'];
  const tuyo = esMio(h);
  if (h.regla === 'noche_sin_hotel') return `<div class="hall fila hotel-fila"><span class="s ${sevYo(h.sev)}"></span><span class="x">${tuyo ? `<span class="chip tuyo">${tr('Your turn', 'Te toca')}</span> ` : ''}${esc(aTi(h))}${botonesHotel(h.d, h.ciudad || CIUDAD_NOCHE[h.d] || '', h.hasta ?? '')}${ligasFalta(h)}</span></div>`;
  const fila = `<button class="hall fila" data-a="${esc(a)}" data-d="${esc(h.d ?? '')}" data-id="${esc(h.evidencia?.id || '')}" data-c="${esc(h.ciudad || CIUDAD_NOCHE[h.d] || '')}"><span class="s ${sevYo(h.sev)}"></span><span class="x">${tuyo ? `<span class="chip tuyo">${tr('Your turn', 'Te toca')}</span> ` : ''}${esc(aTi(h))}${h.d ? `<small>${diaLargo(h.d)} · ${cc(h.d)}</small>` : ''}${h.apertura ? `<small class="venta-falta">${esc(textoAperturaEntrada(h))}</small>` : ''}${h.detectada ? `<small class="detectada-falta">${tr('Matches an official ticket venue by name', 'Coincide por nombre con una sede de entradas')}</small>` : ''}</span><span class="verbo">${v}</span></button>`;
  // Ola 4 · mover: el mismo lugar cargado dos veces ofrece mover la segunda entrada a otro día, además de editarla o quitarla.
  if (h.regla === 'mismo_lugar' && h.evidencia?.id) return `<div class="hall-mover">${fila}<p class="mover-linea"><button type="button" class="liga" data-a="mover" data-id="${esc(h.evidencia.id)}">${tr('Move to another day', 'Mover a otro día')}</button> <button type="button" class="liga" data-a="quitar-rep" data-id="${esc(h.evidencia.id)}">${tr('Remove this one', 'Quitar esta')}</button></p></div>`;
  const lig = ligasFalta(h);
  return lig ? `<div class="hall-lig">${fila}${lig}</div>` : fila;
}
// Ola 2 · paquete C: varias ciudades sin hotel = una sola fila «Hoteles: N ciudades» que abre la lista, cada ciudad con su par de botones.
function fHotelesGrupo(hs) {
  if (hs.length < 2) return hs.map(fHall).join('');
  return `<details class="hall grupo-det hotel-grupo"><summary><span class="s ${sevYo(hs[0].sev)}"></span><span class="x">${esc(tr(`Hotels: ${hs.length} cities`, `Hoteles: ${hs.length} ciudades`))}</span></summary><div class="grupo-items">${hs.map(fHall).join('')}</div></details>`;
}
function agrupar(hs) {
  const out = [], porRegla = {};
  for (const h of hs) (porRegla[h.regla] = porRegla[h.regla] || []).push(h);
  for (const [regla, xs] of Object.entries(porRegla)) {
    if (regla === 'noche_sin_hotel') {
      const porCiudad = {};
      for (const h of xs) (porCiudad[CIUDAD_NOCHE[h.d]] = porCiudad[CIUDAD_NOCHE[h.d]] || []).push(h.d);
      // v53 (PEND-02): una fila por hueco seguido (noches sin hotel una tras otra), como Viaje: si hay hotel a la mitad, no se vuelve a pedir esa noche.
      const cs = Object.entries(porCiudad).flatMap(([c, ds]) => { const rs = []; for (const d of [...ds].sort((a, b) => a - b)) { const u = rs[rs.length - 1]; if (u && u[u.length - 1] === d - 1) u.push(d); else rs.push([d]); } return rs.map(r => [c, r]); });
      cs.forEach(([c, ds]) => out.push({ ...xs[0], d: ds[0], hasta: ds[ds.length - 1] + 1, ciudad: c, noches: ds, responsable: null, txt: tr(`No hotel in ${ciu(c)}, ${diaMes(ds[0])} to ${ds[ds.length - 1] + 1} (${ds.length} ${ds.length === 1 ? 'night' : 'nights'})`, `Sin hotel en ${ciu(c)}, del ${ds[0]} al ${diaMes(ds[ds.length - 1] + 1)} (${ds.length} ${ds.length === 1 ? 'noche' : 'noches'})`) }));
    } else if (regla === 'lau_vacio' && xs.length > 2) {
      out.push({ ...xs[0], items: xs, txt: tr(`Free time for ${nombre('lau')} on ${xs.length} days`, `Tiempo libre de ${nombre('lau')} en ${xs.length} días`) });
    } else if (regla === 'sin_respiro' && xs.length > 2) {
      out.push({ ...xs[0], responsable: null, items: xs, txt: tr(`${xs.length} days with too much planned`, `${xs.length} días demasiado llenos`) });
    } else if (regla === 'horario_desconocido' && xs.length > 1) {
      out.push({ ...xs[0], d: null, items: xs, txt: tr(`${xs.length} places with no opening hours on file`, `${xs.length} lugares sin horario guardado`) });
    } else if (/^ficha_/.test(regla) && xs.length > 1) {
      out.push({ ...xs[0], d: null, items: xs, txt: regla === 'ficha_vieja' ? tr(`${xs.length} places last verified more than 60 days ago`, `${xs.length} lugares verificados hace más de 60 días`) : tr(`${xs.length} places in the plan with no verified source`, `${xs.length} lugares del plan sin fuente verificada`) });
    } else out.push(...xs);
  }
  return out;
}
// ===== Ola 1 · paquete 3: ayudantes de hoteles, traslados y tareas =====
// Una columna nueva (cancela_hasta, telefono…) se pide y se manda solo si la base ya la tiene (sus filas traen la llave); en la demo siempre.
const TIENE_COL = (tabla, col) => !sb || (E[tabla] || []).some(r => col in r);
const eur0 = n => { try { return dinero(+n, BASE); } catch { return SIMB + n; } };
// Pagado por: la columna pagado_por ya existía; vacío = sin pagar todavía.
// S1: «pagado» solo lo dicen los pagos reales (consolidado). Esta columna es quién lo pagará o lo reservó, no un pago.
const pagoTxt = (q, bajo = false) => q === 'ambos' ? (bajo ? tr('the two of you will pay', 'lo pagarán los dos') : tr('The two of you will pay', 'Lo pagarán los dos')) : tr(`${nombre(q)} will pay`, `${bajo ? 'lo' : 'Lo'} pagará ${nombre(q)}`);
// R9 · C04.3: si el hotel trae coordenadas, a qué distancia en línea recta queda del centro de lo que se hace esos días (actividades del plan con ubicación).
// No hay coordenadas de estaciones en los datos, así que no se mide contra ellas ni se inventan.
function distanciaCentroHotel(h) {
  if (!(Number.isFinite(+h.lat) && Number.isFinite(+h.lng)) || h.lat == null || h.lng == null) return null;
  const pts = realesDe(E.plan).filter(p => p.d >= h.desde && p.d <= h.hasta).map(coordsPlan).filter(c => c && Number.isFinite(+c[0]) && Number.isFinite(+c[1]));
  if (!pts.length) return null;
  const c = { lat: pts.reduce((t, q) => t + +q[0], 0) / pts.length, lng: pts.reduce((t, q) => t + +q[1], 0) / pts.length };
  return { m: distTiempos({ lat: +h.lat, lng: +h.lng }, c), n: pts.length };
}
function hotExtra(h, lin = null) {
  const x = [];
  const dc = distanciaCentroHotel(h), est = hotelTieneCoords(h) ? estacionDeHotel(h, ESTAC, vivos(E.traslados)) : null, de = est ? distanciaHotelEstacion(h, est) : null;
  const lejos = coordsFueraDeCiudad(de, dc?.m);
  if (lejos) x.push(tr('the saved coordinates don\'t match this city, so no distance is shown', 'las coordenadas guardadas no corresponden a esta ciudad, así que no se da la distancia'));
  if (de != null && !lejos) x.push(tr(`about ${textoDistancia(de, true)} in a straight line from ${esc(est.nombre)} (not walking time)`, `a unos ${textoDistancia(de)} en línea recta de ${esc(est.nombre)} (no es tiempo de camino)`) + (distanciaLejana(de) ? tr('. That is far from the city center: check the address', '. Eso queda lejos del centro de la ciudad: revisa la dirección') : ''));
  if (dc && !lejos) { const km = textoDistancia(dc.m, IDIOMA === 'en'); x.push(tr(`about ${km} in a straight line from the middle of your ${dc.n} planned ${dc.n === 1 ? 'stop' : 'stops'} here`, `a unos ${km} en línea recta del centro de tus ${dc.n} ${dc.n === 1 ? 'parada' : 'paradas'} del plan aquí`)); }
  if (h.costo_eur != null && h.costo_eur !== '') x.push(tr(`${eur0(h.costo_eur)} total`, `${eur0(h.costo_eur)} en total`));
  const pagoNC = sinCargaDe('trip:pagos').length, pg = pagoNC ? null : estadoPagoHotel(lin), resp = pg ? { id: '', nombre: tr(' (matched by name)', ' (coincidencia por nombre)'), importe: tr(' (matched by amount)', ' (coincidencia por importe)') }[pg.por] || '' : '';
  if (pagoNC) x.push(textoNoCargo(['pagos'], IDIOMA === 'en').split('. ')[0]);
  else if (pg) x.push(`<b class="pago-est chip ${pg.estado === 'pagado' ? 'ok' : 'aviso'}">${textoPagoHotel(pg, eur0, IDIOMA === 'en')}</b>` + resp);
  else if (h.pagado_por) x.push(`<b class="pago-est chip">${tr('payment pending', 'pago pendiente')}</b>` + ' (' + pagoTxt(h.pagado_por, true) + ')'); else if (h.confirmacion || (h.costo_eur != null && h.costo_eur !== '')) x.push(`<b class="pago-est chip">${tr('payment pending', 'pago pendiente')}</b>`);
  if (h.cancela_hasta) x.push(tr('free cancellation until ', 'cancelación gratis hasta el ') + esc(fechaTxt(String(h.cancela_hasta).slice(0, 10))));
  if (h.telefono) x.push(esc(h.telefono));
  return x.length ? '<br>' + x.join(' · ') : '';
}
function trasExtra(t) {
  const x = [];
  if (t.estacion_sale || t.estacion_llega) x.push(esc([t.estacion_sale, t.estacion_llega].filter(Boolean).join(' → ')));
  if (t.numero_servicio) x.push(tr('service ', 'servicio ') + esc(t.numero_servicio));
  if (t.costo_eur != null && t.costo_eur !== '') x.push(tr(`${eur0(t.costo_eur)} total`, `${eur0(t.costo_eur)} en total`));
  if (!('pagado' in t) && tieneBoleto(t) && (t.costo_eur == null || t.costo_eur === '')) x.push(tr('price not noted', 'precio sin anotar'));
  if ('pagado' in t && (tieneBoleto(t) || t.costo_eur != null)) x.push(t.pagado ? tr('paid', 'pagado') : t.costo_eur == null || t.costo_eur === '' ? tr('price not noted', 'precio sin anotar') : tr('payment pending', 'pago pendiente'));
  return x.length ? '<br>' + x.join(' · ') : '';
}
// Costo capturado como total o por noche: lo que se guarda (costo_eur) es SIEMPRE el total de la estancia.
const costoTotal = (f, noches) => { const v = parseFloat(f.costo_eur); if (!(v >= 0)) return null; return Math.round((f.costo_modo === 'noche' ? v * Math.max(1, noches) : v) * 100) / 100; };
// Primer día desde `desde` en que el itinerario cambia de ciudad (el día en que de verdad hace falta un traslado).
const diaCambio = desde => { for (let d = Math.max(desde, PRIMERO() + 1); d <= ULTIMO(); d++) if (CIUDAD[d] && CIUDAD[d - 1] && CIUDAD[d] !== CIUDAD[d - 1]) return d; return null; };
// W · A2: un solo aviso, con las dos salidas, cuando la fecha de la tarea no coincide con la de su actividad.
const POSIBLE_FECHA = () => `<span class="chip posible">${tr('Possible duplicate', 'Posible repetido')}</span> ${tr('The dates do not match. ', 'Las fechas no coinciden. ')}`;
// LED-246: una tarea que nombra una actividad del plan con otra fecha se avisa en la tarea, con un botón para igualarla; nunca se cambia sola.
function avisoFechaTarea(t) {
  const sf = sentidosFecha(t, vivos(E.plan), DIAS); if (!sf) return '';
  const a = sf.actividad, fp = sf.fechaPlan, nom = esc(corto(txt(a, 'txt'), 30));
  // Dos sentidos, siempre a elección y con confirmación: llevar la tarea a la fecha del plan, o llevar el plan al día de la tarea (se confirma al guardar el formulario).
  const mover = ` <button type="button" class="liga" data-a="mover-act" data-id="${esc(a.id)}"${sf.diaTarea ? ` data-dia="${sf.diaTarea}"` : ''}>${tr('Move the activity', 'Mover la actividad')}</button>`;
  // Fecha escrita a mano solo en el texto (sin campo fecha): se ofrece editar la tarea (quien la escribió decide el texto) o mover la actividad.
  if (!t.fecha) return `<span class="aviso-fecha-tarea" role="status">${POSIBLE_FECHA()}${tr(`The task text says day ${sf.diaTarea ?? diaEscritoEnTarea(txt(t, 'txt'))}, but the plan has «${nom}» on ${esc(fechaTxt(fp))}.`, `El texto de la tarea dice el día ${sf.diaTarea ?? diaEscritoEnTarea(txt(t, 'txt'))}, pero el plan tiene «${nom}» el ${esc(fechaTxt(fp))}.`)} <button type="button" class="liga" data-tarea="${esc(t.id)}" data-foco="txt">${tr('Edit the task', 'Editar la tarea')}</button>${mover}</span>`;
  return `<span class="aviso-fecha-tarea" role="status">${POSIBLE_FECHA()}${tr(`This task says ${esc(fechaTxt(t.fecha))}, but the plan has «${nom}» on ${esc(fechaTxt(fp))}.`, `La tarea dice ${esc(fechaTxt(t.fecha))}, pero el plan tiene «${nom}» el ${esc(fechaTxt(fp))}.`)} <button type="button" class="liga" data-a="igualar" data-id="${esc(t.id)}" data-fecha="${esc(fp)}">${tr('Match the plan\'s date', 'Igualar a la fecha del plan')}</button>${mover}</span>`;
}
// Número único de Falta (encabezado y tarjeta de Viaje): pendientes del itinerario + tareas manuales abiertas. Sin tiempo libre ni avisos de revisión.
// W · A11: la entrada con apertura de venta conocida (sede oficial) lleva `apertura`; To do la muestra y ordena por ella. Una sola regla: ventaAbre vía enlacesDeActividad.
function aperturaDeEntrada(id) {
  const p = vivos(E.plan).find(x => x.id === id), sedes = Array.isArray(ENTR?.sedes) ? ENTR.sedes : []; if (!p || !sedes.length) return null;
  return enlacesDeActividad(p, emparejarSedes(E.plan, sedes), sedes).map(e => e.venta_abre).filter(Boolean).sort()[0] || null;
}
// v53 (PEND-04): de qué dato sale esa apertura: si el enlace es parcial, si la fecha es calculada (habitual) y cuándo se consultó esa sede.
const consultadoVenta = e => e?.venta_consultado || (/^\d{4}-\d{2}-\d{2}$/.test(String(ENTR?.verificado || '')) ? ENTR.verificado : null);
function infoAperturaEntrada(id) {
  const p = vivos(E.plan).find(x => x.id === id), sedes = Array.isArray(ENTR?.sedes) ? ENTR.sedes : []; if (!p || !sedes.length) return null;
  const es = enlacesDeActividad(p, emparejarSedes(E.plan, sedes), sedes).filter(e => e.venta_abre).sort((a, b) => a.venta_abre < b.venta_abre ? -1 : 1);
  return es[0] ? { parcial: es[0].estado !== 'oficial', calculada: !!es[0].venta_calculada, consultado: consultadoVenta(es[0]) } : null;
}
// «Lo primero» largo llenaba la pantalla de un teléfono chico en negritas: la primera oración va destacada y el resto, en texto normal. No se quita nada.
function primeroEnDos(t) { const m = /^(.{20,}?[.])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])(.+)$/s.exec(String(t)); return m ? `<b>${esc(m[1])}</b><span class="primero-resto">${esc(m[2])}</span>` : `<b>${esc(t)}</b>`; }
// La misma regla en Reservas y en Pendientes (estadoVenta): una apertura pasada nunca se anuncia en futuro.
const ventaHoy = (abre, consultado, calculada) => estadoVenta(abre, { hoy: new Date().toLocaleDateString('sv'), consultado, calculada });
function fraseVenta(e) {
  const f = fFecha(e.venta_abre), v = ventaHoy(e.venta_abre, consultadoVenta(e), e.venta_calculada);
  return v === 'abierta' ? tr(`sales opened ${f}: tickets are now being sold`, `la venta abrió el ${f}: ya está en venta`)
    : v === 'debia' ? tr(`sales were due to open ${f}: check the official page`, `la venta debía abrir el ${f}: compruébalo en la página oficial`)
    : tr(`sales open ${f}`, `la venta abre el ${f}`);
}
// Lo que el dato sostiene, con su fecha de consulta: «ya está en venta» solo si la fuente lo confirmó, nunca por comparar una fecha con el reloj del teléfono.
function textoAperturaEntrada(h) {
  const i = h.info_apertura || {}, c = i.consultado ? fFecha(i.consultado) : '', f = fFecha(h.apertura), v = ventaHoy(h.apertura, i.consultado, i.calculada);
  const base = v === 'abierta' ? tr(`the dataset says sales opened ${f} and tickets are now being sold`, `el dato dice que la venta abrió el ${f} y que ya está en venta`)
    : v === 'debia' ? tr(`the dataset says sales were due to open ${f}: check the official page`, `el dato dice que la venta debía abrir el ${f}: compruébalo en la página oficial`)
    : tr(`the dataset says sales open ${f}`, `el dato dice que la venta abre el ${f}`);
  const nota = [i.calculada ? tr('usual date, not confirmed', 'fecha habitual, sin confirmar') : '', i.parcial ? tr('partial data: check the official site', 'dato parcial: revísalo en el sitio oficial') : ''].filter(Boolean).join('; ');
  return (c ? tr(`As checked on ${c}, ${base}`, `Según lo consultado el ${c}, ${base}`) : tr(`Per the dataset (no check date), ${base.replace(/^the dataset says /, '')}`, `Según el dato (sin fecha de consulta), ${base.replace(/^el dato dice que /, '')}`)) + (nota ? ` (${nota})` : '');
}
const hallazgosFalta = () => { const xs = agrupar(H).filter(h => h.regla !== 'tarea' && h.regla !== 'lau_vacio'); for (const h of xs) if (h.regla === 'entrada_sin_reserva' && h.evidencia?.id) { h.apertura = aperturaDeEntrada(h.evidencia.id) || undefined; h.info_apertura = h.apertura ? infoAperturaEntrada(h.evidencia.id) : undefined; } return xs; };
// W · A1: tareas abiertas que repiten algo que el itinerario ya tiene cubierto (hotel, boleto, reserva): no son pendientes; se ofrece cerrarlas.
const cubiertasFalta = A => tareasYaCubiertas(A, { ciudades: CIUDAD_NOCHE, hoteles: E.hoteles, traslados: E.traslados, plan: E.plan, pagos: E.pagos }, E.tareas);
const cuentaFalta = () => { const A = hallazgosFalta(); return contarFalta(A, E.tareas, { plan: E.plan, cubiertas: cubiertasFalta(A).map(x => x.t.id) }); };
// T2: de qué se compone el total del itinerario (misma lista que cuenta contarFalta), para reconciliarlo con las filas visibles.
function desgloseFalta() {
  const xs = hallazgosFalta().filter(h => h.sev === 'rojo' || h.sev === 'ambar'), n = f => xs.filter(h => f(h.regla)).length;
  const g = [[n(r => r === 'noche_sin_hotel'), 'stays without a hotel', 'estancias sin hotel', 'stay without a hotel', 'estancia sin hotel'], [n(r => /^traslado/.test(r)), 'transfers', 'traslados', 'transfer', 'traslado'], [n(r => r === 'entrada_sin_reserva'), 'entries to book', 'entradas por reservar', 'entry to book', 'entrada por reservar'], [n(r => /^ancla_|candidata_cerrada|doble_comida/.test(r)), 'meals', 'comidas', 'meal', 'comida']];
  const otros = xs.length - g.reduce((a, x) => a + x[0], 0);
  const partes = g.filter(x => x[0]).map(x => `${x[0]} ${x[0] === 1 ? tr(x[3], x[4]) : tr(x[1], x[2])}`);
  if (otros > 0) partes.push(`${otros} ${otros === 1 ? tr('other', 'otro') : tr('others', 'otros')}`);
  return partes.length > 1 ? partes.join(' · ') : '';
}
const resumenFalta = c => tr(`${c.total} ${c.total === 1 ? 'item' : 'items'} to do: ${c.itinerario} ${c.itinerario === 1 ? 'alert' : 'alerts'} · ${c.tareas} ${c.tareas === 1 ? 'task' : 'tasks'}`, `${c.total} ${c.total === 1 ? 'pendiente' : 'pendientes'}: ${c.itinerario} ${c.itinerario === 1 ? 'aviso' : 'avisos'} · ${c.tareas} ${c.tareas === 1 ? 'tarea' : 'tareas'}`);
// R9 · S01.3: tareas ligadas a avisos del itinerario. VINC se llena en cada pFalta (clave: el objeto del aviso o el id de la tarea).
var VINC = { h: new Map(), t: new Map() };
function vinculosFalta(V) {
  const h = new Map(), t = new Map(), de = x => { if (!h.has(x)) h.set(x, { unidas: [], posibles: [], hechas: [], sinFecha: new Set(), unir: new Map() }); return h.get(x); };
  for (const x of V.unidos) { de(x.h).unidas.push(x.t); if (x.sinFecha) de(x.h).sinFecha.add(x.t.id); }
  for (const x of V.posibles) { de(x.h).posibles.push(x.t); if (x.unir) de(x.h).unir.set(x.t.id, x.unir); t.set(x.t.id, [...(t.get(x.t.id) || []), x.h]); }
  for (const x of V.hechasSinConfirmar) de(x.h).hechas.push(x.t);
  return { h, t };
}
const pruebaChip = f => esPrueba(f) ? `<span class="chip prueba" title="${esc(tr('Test data: it does not count in totals or coverage', 'Dato de prueba: no cuenta en totales ni cobertura'))}">${tr('Test', 'Prueba')}</span> ` : '';
// Las tareas que son lo mismo que un aviso se muestran junto a él; las dudosas, como «posible repetido» en los dos lados. Nada se fusiona en silencio.
function ligasFalta(h) {
  const v = VINC.h.get(h); if (!v) return '';
  const fila = t => `${esc(txt(t, 'txt'))}`;
  const unidas = v.unidas.map(t => `<p class="liga-tarea" data-ligada="${esc(t.id)}"><small>${tr('Same as your task: ', 'Es lo mismo que tu tarea: ')}«${fila(t)}»${v.sinFecha.has(t.id) ? tr(' (it has no date)', ' (no trae fecha)') : ''}. ${tr('Marking the task done does not register the booking.', 'Marcar la tarea no registra la reserva.')}</small> <button type="button" class="liga" data-tarea="${esc(t.id)}">${tr('Edit task', 'Editar tarea')}</button> <button type="button" class="liga" data-a="hecho" data-id="${esc(t.id)}" aria-label="${esc(tr('Mark done: ', 'Marcar lista: ') + txt(t, 'txt'))}">${tr('Task done', 'Tarea lista')}</button></p>`);
  const pos = v.posibles.filter(t => !sentidosFecha(t, vivos(E.plan), DIAS)).map(t => `<p class="liga-tarea posible" data-posible="${esc(t.id)}"><small><span class="chip posible">${tr('Possible duplicate', 'Posible repetido')}</span> ${tr('Your task «', 'Tu tarea «')}${fila(t)}${tr('» may be the same thing. Check it and edit or finish one.', '» puede ser lo mismo. Revísala y edita o termina una.')}</small>${v.unir.has(t.id) ? ` <button type="button" class="liga" data-a="unir" data-id="${esc(t.id)}" data-fecha="${esc(v.unir.get(t.id))}">${tr('Join them', 'Unir')}</button>` : ''}</p>`);
  // W · A1: la tarea hecha no da por cubierta la obligación; el mismo renglón dice qué falta de verdad.
  const falta = h.regla === 'noche_sin_hotel' ? [tr('the hotel is not registered', 'falta registrar el hotel'), 'hotel'] : /^traslado/.test(h.regla) ? [tr('the ticket is missing', 'falta el boleto'), 'boleto'] : [tr('the booking is missing', 'falta la reserva'), 'reserva'];
  const hechas = v.hechas.map(t => `<p class="liga-tarea hecha" data-falta="${falta[1]}"><small>${tr('Task marked done, but ', 'Tarea marcada como hecha, pero ')}${falta[0]}: «${fila(t)}»</small></p>`);
  return unidas.join('') + pos.join('') + hechas.join('');
}
const notaFalta = c => (c.unidas || c.posibles) ? `<p class="tenue nota-falta">${[c.unidas ? tr(`${c.unidas} ${c.unidas === 1 ? 'task is' : 'tasks are'} the same as an itinerary item, counted once.`, `${c.unidas} ${c.unidas === 1 ? 'tarea es' : 'tareas son'} lo mismo que un pendiente del itinerario, contada una vez.`) : '', c.posibles ? tr(`${c.posibles} possible ${c.posibles === 1 ? 'duplicate' : 'duplicates'}: you decide.`, `${c.posibles} ${c.posibles === 1 ? 'posible repetido' : 'posibles repetidos'}: tú decides.`) : ''].filter(Boolean).join(' ')}</p>` : '';
// Los pendientes de voto bloqueados por los acuerdos se ven como UNO solo; el resto de la lista no cambia.
function condensaVotosSinReglas(A) {
  const b = A.filter(h => h.accion === 'aceptar_acuerdos');
  if (b.length < 1) return A;
  const cenas = b.every(h => (E.slots || []).find(x => x.id === h.evidencia?.id)?.momento === 'cena');
  return [...A.filter(h => h.accion !== 'aceptar_acuerdos'), { ...b.slice().sort((x, y) => (x.d ?? 99) - (y.d ?? 99))[0], n: b.length, cenas }];
}
function pFalta() {
  const sug = E.sugerencias.filter(s => s.estado === 'nueva'), sinC = NOCARGO_H.length > 0; // sinC: falta una tabla de la que dependen avisos, así que no se da ningún conteo
  const A0 = hallazgosFalta(), A = condensaVotosSinReglas(A0);
  const primero = elegirPrimero(A, YO);
  const resto = A.filter(h => h !== primero);
  const pendA = resto.filter(h => h.sev === 'rojo' || h.sev === 'ambar'), rev = resto.filter(h => h.sev === 'info');
  const lau = YO === 'lau', hoy = new Date(), cub = cubiertasFalta(A0), cubIds = new Set(cub.map(x => x.t.id)), cf = contarFalta(A0, E.tareas, { plan: E.plan, cubiertas: [...cubIds] }), V = vincularTareas(A, E.tareas, { plan: E.plan });
  VINC = vinculosFalta(V);
  const unidasIds = new Set(V.unidos.map(x => x.t.id)), tareasTodas = vivos(E.tareas).filter(t => !t.hecho && !unidasIds.has(t.id) && !cubIds.has(t.id));
  // W · A5: las tareas de documentos de viaje (visa, ETIAS, ESTA, pasaporte, permiso, seguro obligatorio) se separan: puede impedir el viaje y van arriba de todo.
  const impide = tareasTodas.filter(esDocViaje).sort((x, y) => (fechaLimiteTarea(x) || '9999').localeCompare(fechaLimiteTarea(y) || '9999')), tareasAb = tareasTodas.filter(t => !esDocViaje(t));
  const relDias = f => { const n = diasHasta(f, hoy); return n < 0 ? tr('overdue', 'vencida') : n === 0 ? tr('today', 'hoy') : n <= 60 ? tr(`in ${n} ${n === 1 ? 'day' : 'days'}`, `en ${n} ${n === 1 ? 'día' : 'días'}`) : tr(`in ${Math.round(n / 30)} months`, `en ${Math.round(n / 30)} meses`); };
  const fechaTareaTxt = t => { const f = fechaLimiteTarea(t); if (!f) return esDocViaje(t) ? tr(', no deadline: add one', ', sin fecha límite: ponle una') : tr(', no date', ', sin fecha'); return (t.fecha ? tr(', due ', ', para el ') : tr(', deadline from its text: ', ', fecha límite según su texto: ')) + esc(fechaTxt(f)) + ` (${relDias(f)})`; };
  const tareaFila = (t, sev) => `<div class="hall">${sev ? `<span class="s ${sev}"></span>` : ''}<div class="x">${pruebaChip(t)}${esc(txt(t, 'txt'))}<small>${t.dueno === YO ? tr('Your turn', 'Te toca') : esc(nombre(t.dueno || 'ambos'))}${fechaTareaTxt(t)}</small>${avisoFechaTarea(t)}${(VINC.t.get(t.id) || []).slice(0, 1).filter(() => !sentidosFecha(t, vivos(E.plan), DIAS)).map(hh => `<small class="posible-t"><span class="chip posible">${tr('Possible duplicate', 'Posible repetido')}</span> ${esc(tr('of: ', 'de: ') + aTi(hh))}</small>`).join('')}</div><button type="button" class="liga editar" data-tarea="${esc(t.id)}"${fechaLimiteTarea(t) && t.fecha ? '' : ' data-foco="fecha"'} aria-label="${esc(tr('Edit task: ', 'Editar tarea: ') + txt(t, 'txt'))}">${tr('Edit', 'Editar')}</button><button type="button" data-a="hecho" data-id="${esc(t.id)}" aria-label="${esc(tr('Mark done: ', 'Marcar lista: ') + txt(t, 'txt'))}">${tr('Done', 'Listo')}</button></div>`;
  // Cada renglón del flujo: { html, grupo?, d, limite, tarea... } y ordenarFalta decide el orden por consecuencia.
  const entradas = [], hot = [], tras = [], votos = [];
  for (const h of pendA) {
    if (h.regla === 'noche_sin_hotel') hot.push(h);
    else if (h.sev === 'rojo' && ['traslado_falta', 'traslado_sin_boleto'].includes(h.regla)) tras.push(h);
    else if (h.regla === 'ancla_sin_decidir' && h.accion !== 'confirmar') votos.push(h);
    else entradas.push({ ...h, html: fHall(h) });
  }
  const plegado = (its, rotulo, sub, cls = '') => `<details class="hall grupo-det${cls}"><summary><span class="s ${sevYo(its[0].sev)}"></span><span class="x">${esc(rotulo)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></summary><div class="grupo-items">${its.map(fHall).join('')}</div></details>`;
  const minD = its => Math.min(...its.map(h => h.d ?? 99));
  const conPrimero = g => !!primero && g.includes(primero.regla);
  if (hot.length === 1) entradas.push({ ...hot[0], html: fHall(hot[0]) });
  else if (hot.length) entradas.push({ regla: 'noche_sin_hotel', d: minD(hot), sev: hot[0].sev, html: primero?.regla === 'noche_sin_hotel' ? plegado(hot, tr(`${hot.length} more cities`, `${hot.length} ciudades más`), '', ' hotel-grupo') : fHotelesGrupo(hot) });
  if (tras.length === 1) entradas.push({ ...tras[0], html: fHall(tras[0]) });
  else if (tras.length) { const rutas = [...new Set(tras.map(x => x.ruta).filter(Boolean))], rot = conPrimero(['traslado_falta', 'traslado_sin_boleto']) ? tr(`${tras.length} more transfers`, `${tras.length} traslados más`) : tr(`Transfers: ${tras.length}`, `Traslados: ${tras.length}`); entradas.push({ regla: tras.some(x => x.regla === 'traslado_sin_boleto') ? 'traslado_sin_boleto' : 'traslado_falta', d: minD(tras), limite: tras.map(x => x.limite).filter(Boolean).sort()[0] || null, sev: tras[0].sev, html: plegado(tras, rot, rutas.join(' · ')) }); }
  if (votos.length === 1) entradas.push({ ...votos[0], html: fHall(votos[0]) });
  else if (votos.length) {
    const cenas = votos.every(h => (E.slots || []).find(x => x.id === h.evidencia?.id)?.momento === 'cena'), prox = minD(votos);
    entradas.push({ regla: 'ancla_sin_decidir', d: prox, sev: votos[0].sev, html: plegado(votos, `${cenas ? tr('Dinners to vote on', 'Cenas por votar') : tr('Meals to vote on', 'Comidas por votar')}: ${votos.length}${prox < 99 ? tr(` · next, ${diaMes(prox)}`, ` · la próxima, ${diaMes(prox)}`) : ''}`) });
  }
  // Tareas manuales: las que impiden viajar (vencidas, a 30 días o menos, o marcadas importantes) entran al orden; el resto va en su sección.
  const cuando = t => fechaLimiteTarea(t) ? diasHasta(fechaLimiteTarea(t), hoy) : null;
  const arriba = [], seccion = [];
  for (const t of tareasAb) { const w = { tarea: true, fecha: fechaLimiteTarea(t), importante: t.importante }; if (grupoFalta(w, hoy) === 0) arriba.push({ ...w, html: tareaFila(t, cuando(t) !== null && cuando(t) < 0 ? 'rojo' : 'ambar') }); else seccion.push(t); }
  seccion.sort((x, y) => (fechaLimiteTarea(x) ? Date.parse(fechaLimiteTarea(x)) : Infinity) - (fechaLimiteTarea(y) ? Date.parse(fechaLimiteTarea(y)) : Infinity));
  // Tareas que repiten algo ya cubierto en el itinerario: no son pendientes (no cuentan); se ofrece cerrarlas.
  const cubTxt = h => h.tipo === 'hotel' ? tr(`There is already a hotel in ${ciu(h.ciudad)}. This task no longer counts as pending.`, `Ya hay hotel en ${ciu(h.ciudad)}. Esta tarea ya no cuenta como pendiente.`) : h.tipo === 'traslado' ? tr(`${ciu(h.de)} → ${ciu(h.a)} already has its ticket (or needs none). This task no longer counts as pending.`, `${ciu(h.de)} → ${ciu(h.a)} ya tiene boleto (o no hace falta). Esta tarea ya no cuenta como pendiente.`) : tr('The booking is already registered. This task no longer counts as pending.', 'La reserva ya está registrada. Esta tarea ya no cuenta como pendiente.');
  const cubHTML = cub.length ? `<p class="grupo">${tr(`Already covered in the itinerary (${cub.length})`, `Ya cubiertas en el itinerario (${cub.length})`)}</p>${cub.map(({ t, h }) => `<div class="hall tarea-cubierta" data-cubierta="${esc(t.id)}"><div class="x">${esc(txt(t, 'txt'))}<small>${esc(cubTxt(h))}</small></div><button type="button" data-a="hecho" data-id="${esc(t.id)}" aria-label="${esc(tr('Close task: ', 'Cerrar tarea: ') + txt(t, 'txt'))}">${tr('Close task', 'Cerrar tarea')}</button></div>`).join('')}` : '';
  const impideHTML = impide.length ? `<section class="impide-viaje" aria-label="${esc(tr('Could stop the trip', 'Puede impedir el viaje'))}"><p class="grupo">${tr('Could stop the trip', 'Puede impedir el viaje')} (${impide.length})</p>${impide.map(t => { const f = fechaLimiteTarea(t); return tareaFila(t, f && diasHasta(f, hoy) < 30 ? 'rojo' : 'ambar'); }).join('')}</section>` : '';
  const orden = ordenarFalta([...arriba, ...entradas], hoy);
  const htmlTareas = `<p class="grupo">${tr('Tasks', 'Tareas')}${seccion.length ? ` (${seccion.length})` : ''}</p>${seccion.map(t => tareaFila(t)).join('') || (arriba.length || impide.length ? '' : `<p class="vacio">${tr('No tasks yet.', 'Todavía no hay tareas.')}</p>`)}<button type="button" id="n-tarea-p">${tr('Add task', 'Agregar tarea')}</button>${cubHTML}`;
  let k = orden.findIndex(h => grupoFalta(h, hoy) >= 4); if (k < 0) k = orden.length;
  const flujo = [...orden.slice(0, k).map(h => h.html), htmlTareas, ...orden.slice(k).map(h => h.html)].join('');
  // Por revisar: cada categoría con su número y su unidad; la deuda de fuentes va en una sola línea plegada, sin botones por lugar.
  const nomLugar = h => (E.lugares || []).find(l => l.id === h.evidencia?.id)?.nombre || String(h.txt).split(':')[0];
  const filaRev = h => h.regla === 'ficha_sin_fuente' && h.items?.length > 1
    ? `<details class="hall grupo-det nota-calidad"><summary><span class="s info"></span><span class="x"><small>${tr('Data quality note, not a to-do', 'Nota de calidad de datos, no es un pendiente')}</small>${esc(h.txt)}</span></summary><p class="lugares-sin-fuente tenue">${h.items.map(i => esc(nomLugar(i))).join(' · ')}</p></details>`
    : fHall(h);
  const nRev = rev.reduce((n, h) => n + (h.items?.length || 1), 0);
  const revTxt = `${sinC ? tr('To check', 'Por revisar') : tr(`To check: ${nRev} ${nRev === 1 ? 'note' : 'notes'}`, `Por revisar: ${nRev} ${nRev === 1 ? 'aviso' : 'avisos'}`)}${sug.length ? tr(` · ${sug.length} ${sug.length === 1 ? 'suggestion' : 'suggestions'}`, ` · ${sug.length} ${sug.length === 1 ? 'sugerencia' : 'sugerencias'}`) : ''}${sinCargaDe('falta:sugerencias').length ? tr(' · suggestions not loaded', ' · sugerencias sin cargar') : ''}`;
  $('#t-falta').innerHTML = `<h2>${tr('To do', 'Pendientes')}</h2>${NUEVOS_VISITA && !sinC ? `<p class="tenue" role="status">${tr(`${NUEVOS_VISITA} important ${NUEVOS_VISITA === 1 ? 'item is' : 'items are'} new since your last visit.`, `${NUEVOS_VISITA} ${NUEVOS_VISITA === 1 ? 'importante nuevo' : 'importantes nuevos'} desde tu última visita.`)}</p>` : ''}
    ${sinC ? lineaSinCarga(NOCARGO_H) : `<p class="avance avance-falta" role="status"><b>${esc(resumenFalta(cf).split(': ')[0])}</b><small>${esc(resumenFalta(cf).split(': ').slice(1).join(': '))}</small></p>${desgloseFalta() ? `<p class="tenue desglose-falta">${esc(desgloseFalta())}</p>` : ''}<p class="tenue con-fecha-falta">${cf.conFecha ? tr(`${cf.conFecha} of them ${cf.conFecha === 1 ? 'has' : 'have'} a deadline or a known sale date.`, `${cf.conFecha} ${cf.conFecha === 1 ? 'tiene' : 'tienen'} fecha límite o fecha de venta conocida.`) : tr('None has a deadline yet.', 'Ninguno tiene fecha límite todavía.')}</p>${notaFalta(cf)}`}
    ${impideHTML}${primero ? `<div class="siguiente grande"><div class="x"><small>${tr('First up', 'Lo primero')}</small>${primeroEnDos(aTi(primero))}${primero.apertura ? `<span class="venta-falta venta-primero">${esc(textoAperturaEntrada(primero))}</span>` : ''}</div>${primero.regla === 'noche_sin_hotel' ? botonesHotel(primero.d, primero.ciudad || CIUDAD_NOCHE[primero.d] || '', primero.hasta ?? '') + ligasFalta(primero) : fHall(primero).replace('class="hall fila"', 'class="prim solo-verbo"')}</div>` : sinC ? '' : `<p class="vacio">${tr('No urgent items.', 'No hay pendientes urgentes.')}</p>`}
    ${flujo}
    ${rev.length || sug.length ? `<details class="mas-filas"><summary>${esc(revTxt)}</summary>${rev.map(filaRev).join('')}
      ${sug.map(s => `<div class="hall"><span class="s info"></span><div class="x">${esc(txt(s, 'txt'))}<small>${tr('Assistant suggestion', 'Sugerencia del asistente')}</small></div><button data-sug="${esc(s.id)}" data-a2="tarea">${tr('Add', 'Agregar')}</button><button data-sug="${esc(s.id)}" data-a2="descartada">${tr('Dismiss', 'Descartar')}</button></div>`).join('')}</details>` : ''}`;
  $('#t-falta').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'n-tarea-p') return formTarea();
    if (b.dataset.tarea) { const t = vivos(E.tareas).find(x => x.id === b.dataset.tarea); if (t) formTarea(t, b.dataset.foco); return; }
    const { a, d, id, c } = b.dataset;
    if (a === 'hotel' || a === 'hotel-ya') return; // los atiende el manejador global de abajo (también sirve en la vista del día)
    else if (a === 'plan' && id) formPlan(E.plan.find(p => p.id === id));
    else if ((a === 'mover' || a === 'mover-act') && id) { const pl = vivos(E.plan).find(p => p.id === id); if (pl) formPlan(pl, { foco: 'dia', diaTarea: a === 'mover-act' && b.dataset.dia ? +b.dataset.dia : null }); }
    else if (a === 'quitar-rep' && id) { const pl = vivos(E.plan).find(p => p.id === id); if (pl) { borrarSuave('plan', id); toast(tr(`Removed “${corto(txt(pl, 'txt'), 30)}”.`, `Quitada «${corto(txt(pl, 'txt'), 30)}».`), () => escribe('plan', { id, borrado: null })); } }
    else if (a === 'hotel-ed') { const h = vivos(E.hoteles).find(x => x.id === id); if (h) formHotel(h); }
    else if (a === 'acuerdos') { TAB = 'mas'; VIA_INICIO = false; VSUB = 'juntos'; pintar(); scrollTo(0, 0); }
    else if (a === 'tras') formTraslado(id ? E.traslados.find(t => t.id === id) : (+d ? { d: +d } : {}));
    else if (a === 'mascota') { const h = H.find(x => x.regla === 'mascota'); formTarea({ txt: tr(`Arrange care for ${h.mascota}`, `Encontrar quién cuide a ${h.mascota}`), dueno: h.dueno, fecha: VIAJE.inicio ? new Date(fecha(PRIMERO()) - 13 * 864e5).toISOString().slice(0, 10) : null }); }
    // D-N5: «Unir» pone en la tarea la fecha del pendiente que parece repetir; con la misma fecha se cuenta una sola vez. Pide confirmar y se deshace.
    else if (a === 'unir') { const f = b.dataset.fecha; if (id && /^\d{4}-\d{2}-\d{2}$/.test(f || '') && await confirmarApp(tr(`Join this task with the pending item? The task gets the date ${fechaTxt(f)} and they count as one. Nothing else changes.`, `¿Unir esta tarea con el pendiente? La tarea toma la fecha ${fechaTxt(f)} y se cuentan como uno. Nada más cambia.`), tr('Join them', 'Unir'))) { const antes = vivos(E.tareas).find(x => x.id === id)?.fecha ?? null; const w = await escribe('tareas', { id, fecha: f }); if (w) guardado(w, tr('Joined: they count once.', 'Unidos: cuentan una sola vez.'), () => escribe('tareas', { id, fecha: antes })); } }
    else if (a === 'igualar') { const f = b.dataset.fecha; if (id && /^\d{4}-\d{2}-\d{2}$/.test(f || '') && await confirmarApp(tr(`Change the task date to ${fechaTxt(f)}, the date in the plan? The plan stays as it is.`, `¿Cambiar la fecha de la tarea al ${fechaTxt(f)}, la del plan? El plan no cambia.`), tr('Change the task', 'Cambiar la tarea'))) { const antes = vivos(E.tareas).find(x => x.id === id)?.fecha ?? null; const w = await escribe('tareas', { id, fecha: f }); if (w) guardado(w, tr(`Task date set to ${fechaTxt(f)}.`, `La tarea quedó para el ${fechaTxt(f)}.`), () => escribe('tareas', { id, fecha: antes })); } }
    else if (a === 'hecho') { escribe('tareas', { id, hecho: true }); toast(tr('Done.', 'Listo.'), () => escribe('tareas', { id, hecho: false })); }
    else if (a && ['dia', 'comer', 'gastos'].includes(a)) { if (d) DIA = +d; TAB = a; pintar(); scrollTo(0, 0); }
    if (b.dataset.sug) { const s = E.sugerencias.find(x => x.id === b.dataset.sug); if (b.dataset.a2 === 'tarea') await escribe('tareas', { txt: aTarea(s.txt), dueno: 'ambos', origen: 'asistente' }); escribe('sugerencias', { id: s.id, estado: b.dataset.a2 }); }
  };
}

// Comer: votos de las comidas grandes y «¿dónde comemos ahora?»
let AHORA_ABIERTO = false;
let ARRIBA = new Set(); // ids de lugares que ya tienen tarjeta arriba en Comer (los pone pComer; fSlot los usa para no repetir sus datos)
// LED-039: las caminatas de Comer salen de un origen que se dice: donde estás (solo hoy y con la ubicación reciente) o el hotel de esa noche con ubicación.
// Sin ninguno de los dos no se muestran minutos ni distancias (antes se medía desde un «centro» arbitrario de la ciudad).
// Hospedaje de esa noche con coordenadas (respaldo del ancla de las recomendaciones cuando el día no trae actividades con punto en el mapa).
function hospedajeDia() {
  const h = vivos(E.hoteles || []).find(x => x.desde <= DIA && DIA <= x.hasta && x.lat != null && x.lng != null && Number.isFinite(+x.lat) && Number.isFinite(+x.lng) && (!x.ciudad || String(CIUDAD[DIA] || '').startsWith(x.ciudad.slice(0, 4))));
  return h ? { nombre: h.nombre, lat: +h.lat, lng: +h.lng } : null;
}
function origenComida() {
  if (hoyEsDia() === DIA && miPos()) return { lat: miPos().lat, lng: miPos().lng, txt: tr('where you are', 'donde estás') };
  const h = vivos(E.hoteles || []).find(x => x.desde <= DIA && DIA <= x.hasta && x.lat != null && x.lng != null && Number.isFinite(+x.lat) && Number.isFinite(+x.lng) && (!x.ciudad || String(CIUDAD[DIA] || '').startsWith(x.ciudad.slice(0, 4))));
  return h ? { lat: +h.lat, lng: +h.lng, txt: tr(`your hotel, ${h.nombre}`, `tu hotel, ${h.nombre}`) } : null;
}
const RESERVA_TXT = () => tr({ obligatoria: 'Reservation required', recomendada: 'Reservation recommended', no_acepta: 'Takes no reservations: walk in', no_hace_falta: 'No reservation needed' }, { obligatoria: 'Reserva obligatoria', recomendada: 'Reserva recomendada', no_acepta: 'No acepta reservas: se llega sin reservar', no_hace_falta: 'No hace falta reservar' });
let RC_COMER = null; // Ola 4 · C3: las opciones que se están mostrando, para sugerir solo horas en que abre alguna
const horaSlot = s => s.reserva_hora || s.h || MOMENTO_H[s.momento]; // la misma hora que usa Día para esa comida
let FUERA_COMER = {}; // v51 (B1): por momento, { yo, otro }: comidaFuera de cada persona ese día (lo calcula pComer)
function pComer() {
  const turno = turnoEmpate(E.slots, primerTurnoAcordado(E.acuerdos));
  const aceptadas = puedeVotar(E.acuerdos);
  const ORD = ['desayuno', 'comida', 'aperitivo', 'cena'];
  const dia = E.slots.filter(s => s.d === DIA).sort((a, b) => ORD.indexOf(a.momento) - ORD.indexOf(b.momento));
  const enCiudad = vivos(E.lugares).filter(l => esLugarDeComer(l) && l.veredicto !== 'TRAMPA' && l.ciudad && String(CIUDAD[DIA] || '').startsWith(l.ciudad.slice(0, 4)));
  const org = origenComida(), esHoy = hoyEsDia() === DIA;
  // v51 (B1): la misma disponibilidad por persona que Día y Recomendaciones: una comida después de mi salida (o antes de mi llegada) no se ofrece; si es la otra persona la que no está, se dice.
  const dispC = { [YO]: dispDia(DIA, YO), [OTRO()]: dispDia(DIA, OTRO()) };
  FUERA_COMER = Object.fromEntries(['desayuno', 'comida', 'aperitivo', 'cena'].map(m => [m, { yo: comidaFuera({ disp: dispC[YO], momento: m, dur: DURACION_COMIDA[m] }), otro: comidaFuera({ disp: dispC[OTRO()], momento: m, dur: DURACION_COMIDA[m] }) }]));
  const fueraTxt = m => FUERA_COMER[m]?.yo ? textoComidaFuera(FUERA_COMER[m].yo, { quien: YO, yo: YO, momento: m }) : null;
  // R2: comer con evidencia (plato para cada quien, horario con fuente, aval), en orden estable.
  const rc = opcionesComida({ sinEvidencias: sinEv(), lugares: vivos(E.lugares), evidencias: E.evidencias || [], d: DIA, ciudad: CIUDAD[DIA], pos: org ? { lat: org.lat, lng: org.lng } : null, origen: org?.txt || null, slots: dia, candidatas: E.candidatas });
  // Ola 2 · una comida, una tarjeta: lo que ya salió arriba (recomendaciones o candidatas del día) no se repite en la lista de abajo.
  ARRIBA = new Set(rc.todos.map(f => f.id)); RC_COMER = rc;
  const candDia = new Set(dia.flatMap(s => E.candidatas.filter(c => c.slot_id === s.id).map(c => c.lugar_id)));
  const listaV = enCiudad.filter(l => !ARRIBA.has(l.id) && !candDia.has(l.id));
  const hAhora = horaRoma();
  const cerca = !esHoy ? [] : enCiudad.filter(l => esLugarDeComer(l) && l.lat && abre(l, DIA, hAhora) !== false).map(l => ({ l, ab: abre(l, DIA, hAhora), m: org ? distM([org.lat, org.lng], [l.lat, l.lng]) : null })).sort((a, b) => (b.ab === true) - (a.ab === true) || (a.m ?? Infinity) - (b.m ?? Infinity)).slice(0, 6); // E03: abiertos ahora primero; los de horario sin confirmar van después y se dicen
  $('#t-comer').innerHTML = `<h2>${tr(`Where to eat on ${diaMes(DIA)}`, `Dónde comer el ${diaMes(DIA)}`)}</h2>
    ${esHoy ? `<button class="prim ancho" id="b-ahora">${tr('Where do we eat now?', '¿Dónde comemos ahorita?')}</button>` : ''}
    ${esHoy ? `<div id="ahora" ${AHORA_ABIERTO ? '' : 'hidden'}>${cerca.length ? cerca.map(({ l, m, ab }) => `<div class="cerca"><div class="x"><b>${esc(l.nombre)}</b> <span class="chip ${ab === true ? 'ok' : ''}">${ab === true ? tr('Open now', 'Abierto ahora') : tr('Hours not confirmed', 'Horario sin confirmar')}</span><small>${m == null ? esc(ciu(CIUDAD[DIA])) + (sinPosiciones() ? tr(' · distance not shown: no hotel location, and your position could not be loaded', ' · sin distancia: no hay ubicación de hotel y no se pudo cargar tu posición') : tr(' · distance not shown: no hotel location or position yet', ' · sin distancia: aún no hay ubicación de hotel ni tu posición')) : (m < 1500 ? tr(`~${Math.round(m / 80)} min on foot, estimated in a straight line`, `~${Math.round(m / 80)} min a pie, estimado en línea recta`) : tr(`~${(m / 1000).toFixed(1)} km, estimated in a straight line`, `~${(m / 1000).toFixed(1)} km, estimado en línea recta`)) + tr(' from ', ' desde ') + esc(org.txt)}${l.ella ? tr(' · for ', ' · para ') + nombre('lau') + ': ' + esc(l.ella) : ''}${l.el ? tr(' · for ', ' · para ') + nombre('osv') + ': ' + esc(l.el) : ''}</small></div><a class="boton" href="${irA(l.lat, l.lng, m)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a></div>`).join('') : `<p class="vacio">${tr('Nothing on the list is open right now. Ask the assistant.', 'Nada de la lista está abierto ahorita. Pregúntale al asistente.')}</p>`}</div>` : ''}
    ${comerHTML(rc, { sinUbicacion: sinPosiciones(), nombres: { osv: nombre('osv'), lau: nombre('lau') }, hoy: hoyEsDia() === DIA, extra: f => datosExtraComida(L(f.id)), fuera: { almuerzo: fueraTxt('comida'), cena: fueraTxt('cena') } })}
    ${dia.length ? `<p class="nota-reglas">${aceptadas ? tr(`If you both like a place (♥), it's chosen. A ✕ from either of you rules it out; you both count the same. If it's a tie, ${turno ? 'this time ' + (turno === YO ? 'you decide' : nombre(turno) + ' decides') : 'you first need to agree who chooses first (Trip → Together)'}.`, `Si a los dos les gusta un lugar (♥), queda elegido. Una ✕ de cualquiera de los dos lo descarta; los dos cuentan igual. Si hay empate, ${turno ? 'esta vez ' + (turno === YO ? 'decides tú' : 'decide ' + nombre(turno)) : 'primero hay que acordar quién elige primero (Viaje → Juntos)'}.`) : tr('Proposed voting rules. Both of you must accept them in Trip → Together before voting; until then the vote buttons stay off.', 'Reglas de voto propuestas. Para votar, ambos deben aceptarlas en Viaje → Juntos; mientras tanto los botones de voto quedan apagados.')}${aceptadas ? '' : ` <button type="button" class="liga ola2-acuerdos" data-acc="acuerdos">${tr('Review the agreements', 'Ver los acuerdos')}</button>`}</p>` : ''}
    ${dia.map(s => fSlot(s, turno, aceptadas)).join('') || `<p class="vacio">${tr('No meals for this day yet.', 'Todavía no hay comidas para este día.')}</p><button type="button" class="prim" data-acc="planear-comida">${tr('Plan a meal for this day', 'Planear una comida para este día')}</button>`}
    <details class="mas-filas"><summary>${tr('Other places in', 'Otros lugares en')} ${cc(DIA)} (${listaV.length})</summary>${listaV.sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (b.google || 0) - (a.google || 0)).map(fFicha).join('') || `<p class="vacio">${enCiudad.length ? tr('Every place for this city is already listed above.', 'Todos los lugares de esta ciudad ya salen arriba.') : tr('No places listed for this city yet.', 'Todavía no hay lugares en la lista de esta ciudad.')}</p>`}</details>`;
  $('#t-comer').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const { slot, lugar, v, acc } = b.dataset;
    if (acc === 'acuerdos') { TAB = 'mas'; VIA_INICIO = false; VSUB = 'juntos'; pintar(); scrollTo(0, 0); return; }
    if (acc === 'dia') { TAB = 'dia'; pintar(); scrollTo(0, 0); return; }
    if (acc === 'planear-comida') return formPlan({ d: DIA });
    if (b.id === 'b-ahora') { AHORA_ABIERTO = !AHORA_ABIERTO; pintar(); return; }
    if (v) {
      if (!reglasVotoAceptadas(E.acuerdos)) return toast(tr('Voting opens when you both accept the voting rules (Trip → Together).', 'Se vota cuando los dos acepten las reglas de voto (Viaje → Juntos).'));
      if (!puedeCambiarVoto(ENV(), slot, YO)) return; // ya enviaste: el voto ya no se cambia (el servidor también lo impide)
      const ronda = rondaSlot(slot);
      const ya = VOT().find(x => x.slot_id === slot && x.lugar_id === lugar && x.rol === YO);
      const quitar = () => borra('votos', { slot_id: slot, lugar_id: lugar, rol: YO, ronda });
      // LED-058: una fila vieja sin «ronda» no casa con { ronda: 1 }: se quita por su propia llave, sin ronda.
      if (ya && ya.valor === v) return Number.isInteger(ya.ronda) ? quitar() : borra('votos', { slot_id: slot, lugar_id: lugar, rol: YO });
      const res = await escribe('votos', { slot_id: slot, lugar_id: lugar, rol: YO, valor: v, ronda }, 'slot_id,lugar_id,rol,ronda');
      // V45-02: el aviso de «descartaste» sale solo si se guardó (o queda pendiente); si el servidor lo rechaza, solo sale el error.
      if (v === 'veto' && res) guardado(res, tr(`You ruled out ${L(lugar)?.nombre || 'that place'} for both of you.`, `Descartaste ${L(lugar)?.nombre || 'ese lugar'} para los dos.`), quitar);
    }
    if (acc === 'enviar') {
      if (!reglasVotoAceptadas(E.acuerdos)) return toast(tr('Voting opens when you both accept the voting rules (Trip → Together).', 'Se vota cuando los dos acepten las reglas de voto (Viaje → Juntos).'));
      if (!puedeEnviarVoto(VOT(), ENV(), slot, YO, E.acuerdos)) return toast(tr('Vote on at least one option first.', 'Primero vota al menos una opción.'));
      b.disabled = true; // un solo envío; si falla, la pantalla se vuelve a pintar con el botón
      // envío = INSERT simple (una vez por ronda); si ya estaba (reintento tras perder la respuesta), el 23505 cuenta como hecho
      const res = await escribe('votos_enviados', { slot_id: slot, rol: YO, ronda: rondaSlot(slot) }, 'slot_id,rol,ronda', { insertar: true });
      guardado(res, tr('Vote sent.', 'Voto enviado.')); if (!res) pintar();
    }
    // Decidir, reservar y reabrir: SOLO por RPC (el servidor valida votos, reglas aceptadas y turno). Un resultado propuesto
    // (reglas sin aceptar por los dos) no se puede elegir: el botón ni aparece.
    // D-N3: el clic se juzga aquí con lo mismo que decide qué botón se pinta (cerrado ese día, resultado del voto, o un lugar del otro que se acepta); un botón forzado no decide.
    const ofrecidoElegir = () => {
      const sl = E.slots.find(x => x.id === slot); if (!sl || sl.estado !== 'abierto') return false;
      const cerr = id => { const l = L(id); return !!l?.id && abre(l, sl.d, sl.h || MOMENTO_H[sl.momento]) === false; };
      const cs = E.candidatas.filter(c => c.slot_id === sl.id); if (!cs.some(c => c.lugar_id === lugar)) return false;
      // vuelta5b: el mismo resultado que el servidor (todas las candidatas) y la misma función que pinta la tarjeta; un cerrado nunca sale de aquí.
      const turno = turnoEmpate(E.slots, primerTurnoAcordado(E.acuerdos)), sel = SELLADO(), env = sel ? estadoEnvio(ENV() || [], slot, YO) : null, vv = votosVisibles(VOT(), slot, YO, ENV());
      const D = decisionComida(sl, cs, vv, turno, YO, cerr), completo = !sel || env === 'ambos';
      if (completo && D.decidir.includes(lugar)) return true;
      return sel && env === 'ambos' && haySalidaDeVoto(sl, cs, vv, turno) && D.aceptar.includes(lugar);
    };
    if (acc === 'elegir' && esAncla(E.slots.find(s => s.id === slot), E.slots) && reglasVotoAceptadas(E.acuerdos) && !ofrecidoElegir()) return toast(tr('That place can\'t be chosen right now.', 'Ese lugar no se puede elegir ahora.'));
    if (acc === 'elegir' && esAncla(E.slots.find(s => s.id === slot), E.slots) && reglasVotoAceptadas(E.acuerdos) && ofrecidoElegir()) {
      // Decidir pide la papeleta propia enviada en esta ronda: si falta, se envía antes, en la misma cola.
      // V45-02: si el servidor rechaza ese envío no se sigue (antes se pintaba «elegido» encima del error); si rechaza la decisión, se deshace el cambio optimista.
      const ronda = rondaSlot(slot);
      if (!(E.votos_enviados || []).some(x => x.slot_id === slot && x.rol === YO && rondaDe(x) === ronda)) {
        const e1 = await escribe('votos_enviados', { slot_id: slot, rol: YO, ronda }, 'slot_id,rol,ronda', { insertar: true });
        if (!e1 || ['fallo', 'conflicto'].includes(await resultadoEnvio(e1))) return;
      }
      const antes = { ...E.slots.find(s => s.id === slot) };
      const r = await rpcCola('elegir_slot', { p_slot: slot, p_lugar: lugar }, () => poner('slots', { ...antes, estado: 'elegido', elegido: lugar, decidido_por: b.dataset.por || null }));
      const fin = r ? await resultadoEnvio(r) : null;
      if (!r || ['fallo', 'conflicto'].includes(fin)) { poner('slots', antes); guardarCache(); pintar(); return; }
      // vuelta5b (P3): si los dos aceptaron a la vez, a quien pierde la carrera el servidor le dice «ya está decidido» y la cola lo da por hecho. La fila ya se releyó
      // (terminar() recarga slots): si lo decidido NO es lo que esta persona eligió, se muestra lo que de verdad quedó y se dice, en vez de un «Decidido» falso.
      const distinto = fin === true ? decididoDistinto(E.slots.find(x => x.id === slot), lugar) : null;
      if (distinto) { guardarCache(); pintar(); return toast(tr(`It was already decided: ${L(distinto)?.nombre || 'another place'} was chosen.`, `Ya estaba decidido: se eligió ${L(distinto)?.nombre || 'otro lugar'}.`)); }
      guardado(r, tr('Decided.', 'Decidido.'));
    }
    if (acc === 'reservar') formReserva(E.slots.find(s => s.id === slot));
    // vuelta6b (P2-N1): en un slot abierto, «volver a votar» solo existe si lo que dio el voto es un lugar cerrado ese día (misma regla que pinta el aviso); un botón forzado no reabre.
    // v51 (V2): también en una ronda sin resultado con los dos votos enviados (la misma condición `salida` que pinta el aviso).
    const callejonAhora = () => {
      const sl = E.slots.find(x => x.id === slot); if (!sl || sl.estado !== 'abierto' || !esAncla(sl, E.slots) || !reglasVotoAceptadas(E.acuerdos)) return false;
      if (SELLADO() && estadoEnvio(ENV() || [], slot, YO) !== 'ambos') return false;
      const cerr = id => { const l = L(id); return !!l?.id && abre(l, sl.d, sl.h || MOMENTO_H[sl.momento]) === false; };
      const cs = E.candidatas.filter(c => c.slot_id === slot), vv = votosVisibles(VOT(), slot, YO, ENV()), turno = turnoEmpate(E.slots, primerTurnoAcordado(E.acuerdos));
      return !!decisionComida(sl, cs, vv, turno, YO, cerr).callejon || (SELLADO() && haySalidaDeVoto(sl, cs, vv, turno));
    };
    if (acc === 'desbloquear') {
      const s = E.slots.find(x => x.id === slot);
      if (s?.estado === 'abierto' && !callejonAhora()) return toast(tr('That vote already gives a result you can decide.', 'Ese voto ya da un resultado que se puede decidir.'));
      const r = await rpcCola('reabrir_slot', { p_slot: slot, p_quiero: true }, () => poner('slots', { ...s, desbloqueo: { ...(s.desbloqueo || {}), [YO]: true } })); guardado(r, tr('Asked to reopen.', 'Pediste reabrir.'));
    }
    if (acc === 'retirar_reabrir') { const s = E.slots.find(x => x.id === slot); const r = await rpcCola('reabrir_slot', { p_slot: slot, p_quiero: false }, () => poner('slots', { ...s, desbloqueo: { ...(s.desbloqueo || {}), [YO]: false } })); guardado(r, tr('You withdrew your signature.', 'Retiraste tu firma.')); }
    if (acc === 'proponer') formCandidata(slot);
  };
}
// Ola 1 · Comer. Precio: sin unidad ni fecha no se afirma más de lo que dice el dato (LED-064).
// Ola 2: lo que la ficha del directorio decía y la tarjeta de recomendación no (reserva, reseñas, precio, revisión, fuente), ahora en la tarjeta para que el lugar no se repita abajo.
const datosExtraComida = l => { if (!l) return ''; const x = [l.google && `<span>${tr(`${num(l.google)} on Google`, `${num(l.google)} en Google`)}${l.google_n ? ` (${l.google_n} ${tr('reviews', 'reseñas')})` : ''}</span>`, l.eur && `<span class="precio-ref">${esc(precioTxt(l))}</span>`, l.reserva && `<span>${esc(RESERVA_TXT()[l.reserva] || l.reserva)}${l.antelacion_dias ? tr(`, ${l.antelacion_dias} days ahead`, `, con ${l.antelacion_dias} días de anticipación`) : ''}</span>`, l.verificado && `<span>${tr('Record last reviewed', 'Última revisión del registro')} ${fFecha(l.verificado)}</span>`, urlHttp(l.fuente) && `<a href="${esc(urlHttp(l.fuente))}" target="_blank" rel="noopener">${tr('Source', 'Fuente')}</a>`].filter(Boolean); return x.length ? `<p class="op-extra tenue">${x.join(' · ')}</p>` : ''; };
// s_vuelta7a (N1): con la tabla de evidencias sin leer (y sin copia) ninguna ficha de comida afirma menú, platos ni horario.
const sinEv = () => sinCargaDe('comer:evidencias').length > 0;
const sinPosiciones = () => sinCargaDe('comer:posiciones').length > 0;
const verificacionLugarHTML = (l, evs) => sinEv() ? verificacionNoCargoHTML() : verificacionLugarConEv(l, evs);
// Ola 4 · C5: el precio dice lo que se sabe. Los restaurantes verificados traen `precio_pp_eur` (un número, por persona; llevan evidencia `confianza`); el resto, un rango cuya fuente no dice si es por persona.
const precioTxt = l => { if (!l.eur) return ''; const e = String(l.eur).replace(/(\d)\s*-\s*(?=\d)/g, '$1–'), pp = /^\d+([.,]\d+)?$/.test(String(l.eur).trim()) && (E.evidencias || []).some(x => x.lugar_id === l.id && x.campo === 'confianza'); if (sinEv()) return tr(`about ${e} €`, `aprox. ${e} €`); return pp ? tr(`about ${e} € per person`, `aprox. ${e} € por persona`) : tr(`about ${e} € (the source doesn't say if it's per person)`, `aprox. ${e} € (la fuente no dice si es por persona)`); };
// LED-195: la comida se propone a una hora (la de Día); si cae dentro de algo del plan que ocupa a los dos, se avisa y se sugiere el primer hueco.
// Ola 2: cada momento tiene su ventana (en minutos del día) y su duración propia; un hueco nunca se propone fuera de la ventana.
const DURACION_COMIDA = { desayuno: 45, comida: 90, aperitivo: 45, cena: 90 };
const esComidaTxt = p => /\b(cena|dinner|comida|almuerzo|lunch|desayuno|breakfast)\b/.test(normT(p.txt));
function choqueComida(s, horaEf = null) {
  const hora = horaEf || horaSlot(s);
  const dur = DURACION_COMIDA[s.momento] || 90, ven = VENTANA_COMIDA[s.momento] || [480, 1380];
  const ini = min(hora), fin = ini + dur;
  const suyas = E.candidatas.filter(c => c.slot_id === s.id), lug = porId(), dia = vivos(E.plan).filter(p => p.d === s.d && p.h && !fijaLaComida(p, s, suyas, lug));
  let c = dia.filter(p => min(p.h) < fin && finMin(p) > ini);
  // Dos comidas individuales (una de cada viajero, cada quien en su carril) son comidas aparte, no un choque con esta comida compartida.
  const indiv = c.filter(p => (p.quien === 'osv' || p.quien === 'lau') && esComidaTxt(p));
  if (new Set(indiv.map(p => p.quien)).size > 1) c = c.filter(p => !indiv.includes(p));
  // v51 (B1): también los traslados registrados de ese día (con o sin hora de llegada) chocan con la comida; y no se sugiere hora después de la salida de alguno.
  const dispS = dispDia(s.d, 'ambos'), tras = dispS.ocupados.filter(o => String(o.clave).startsWith('tras:'));
  const trasC = tras.filter(o => o.a < fin && o.fin > ini);
  if (!c.length && !trasC.length) return '';
  const ocupados = [...dia.map(p => [min(p.h), finMin(p)]), ...tras.map(o => [o.a, o.fin])];
  const hu = primerHueco({ ocupados, dur, ventana: ven, desde: ven[0], hasta: dispS.hasta !== null ? Math.min(ven[1], dispS.hasta) : ven[1] });
  // Ola 4 · C3: en comida y cena solo se sugiere una hora en que abre alguna de las opciones mostradas (horario estructurado); si no, se dice.
  const opc = sinEv() ? null : s.momento === 'comida' ? RC_COMER?.almuerzo : s.momento === 'cena' ? RC_COMER?.cena : null;
  const sug = opc ? sugerirHoraComida({ opciones: opc.slice(0, 3), d: s.d, ocupados, dur, ventana: ven }) : null;
  const lista = [...c.map(p => ({ t: corto(txt(p, 'txt'), 30), h: p.h, f: hh(finMin(p)) })), ...trasC.map(o => ({ t: o.txt, h: o.h, f: o.tipo === 'traslado_sin_llegada' ? null : hh(o.fin) }))];
  const itemEn = x => `“${esc(x.t)}” (${esc(x.h)}${x.f ? ` to ${x.f}` : ', no arrival time'})`, itemEs = x => `“${esc(x.t)}” (${x.f ? `de ${esc(x.h)} a ${x.f}` : `sale a las ${esc(x.h)}, sin hora de llegada`})`;
  return `<p class="aviso-choque" role="status">${tr(`This meal is set for ${hora}, but the plan has ${lista.map(itemEn).join(' and ')}.`, `Esta comida está para las ${hora}, pero el plan tiene ${lista.map(itemEs).join(' y ')}.`)} ${sug ? (sug.tipo === 'hora' ? tr(`First free gap for ${dur} minutes when one of these places is open: ${sug.hora}.`, `Primer hueco libre de ${dur} minutos con algo abierto de estas opciones: ${sug.hora}.`) : sug.tipo === 'ninguna' ? tr('No time avoids the clash with what is open: check the activity.', 'No hay hora que evite el choque con lo que abre: revisa la actividad.') : tr('The opening hours of these places are not structured, so no time is suggested: check the activity or the hours.', 'No hay horario estructurado de estas opciones, así que no sugiero hora: revisa la actividad o el horario.')) : hu.cabe ? tr(`First free gap for ${dur} minutes: ${hh(hu.ini)}.`, `Primer hueco libre de ${dur} minutos: ${hh(hu.ini)}.`) : tr(`There is no free gap for ${dur} minutes between ${hh(ven[0])} and ${hh(ven[1])}; you decide.`, `No hay un hueco libre de ${dur} minutos entre ${hh(ven[0])} y ${hh(ven[1])}; ustedes deciden.`)}</p>`;
}
const VERED = () => tr({ QUEDA: 'Verified', SIN_CONFIRMAR: 'Not confirmed', DUDOSO: 'Doubtful', TRAMPA: 'Tourist trap', CERRADO: 'Closed' }, { QUEDA: 'Verificado', SIN_CONFIRMAR: 'Sin confirmar', DUDOSO: 'Dudoso', TRAMPA: 'Trampa turística', CERRADO: 'Cerrado' });
// Ola 2 · Repetición 7: actividad del plan del mismo día que es esta comida (mismo lugar o mismo nombre que una candidata o la elegida).
function planLigado(s, cands) {
  return vivos(E.plan).find(p => p.d === s.d && p.h && fijaLaComida(p, s, cands, porId())) || null;
}
// Lugares por id, para las reglas de comida de reglas.js (una sola regla para Day, Eat y To do).
const porId = () => Object.fromEntries((E.lugares || []).map(l => [l.id, L(l.id)]));
// vuelta6b (P2-N1): la salida del callejón es el flujo de reabrir de siempre (dos firmas; la ronda siguiente empieza sin votos). Estado visible para las dos personas
// (slots.desbloqueo) y la opción de retirar la firma propia. Solo se pinta cuando la tarjeta ya dijo que el resultado está cerrado ese día.
// vuelta7b (D-S1, D-S2): el mismo aviso de firmas sirve en tres sitios. 'callejon' (resultado cerrado ese día: puede firmar y retirar), 'reabrir' (elegido o reservado: el botón
// es «Pedir reabrir») y 'suelta' (slot abierto con una firma pendiente que la pantalla no ofrece: se ve quién firmó y se puede retirar la propia, pero NO hay botón para firmar).
function avisoVolverAVotar(s, modo = 'callejon') {
  const f = s.desbloqueo || {}, mia = !!f[YO], suya = !!f[OTRO()], N2 = nombre(OTRO());
  const txt = mia ? tr(`You signed to vote again. Missing ${N2}'s signature.`, `Firmaste para volver a votar. Falta la firma de ${N2}.`) :
    suya ? tr(`${N2} wants to vote again. Your signature is missing.`, `${N2} quiere volver a votar. Falta tu firma.`) :
    tr('You can vote again: it takes both signatures, and the new round starts with no votes.', 'Pueden volver a votar: hacen falta las dos firmas y la ronda nueva empieza sin votos.');
  return `<p class="tenue falta-voto callejon-reabrir" role="status">${txt} ${mia ? `<button type="button" class="liga" data-slot="${esc(s.id)}" data-acc="retirar_reabrir">${tr('Withdraw my signature', 'Retirar mi firma')}</button>` :
    modo === 'suelta' ? '' : `<button type="button" data-slot="${esc(s.id)}" data-acc="desbloquear">${modo === 'reabrir' ? tr('Ask to reopen', 'Pedir reabrir') : tr('Vote again', 'Volver a votar')}</button>`}</p>`;
}
function fSlot(s, turno, aceptadas) {
  // v51 (B1): una comida que queda después de mi salida (o antes de mi llegada) no se ofrece ni se vota; si es la otra persona la que no está, se dice.
  const fu = s.d === DIA ? FUERA_COMER[s.momento] || {} : {};
  const fuYo = fu.yo ? `<p class="aviso-choque comida-fuera-aviso" role="status">${esc(textoComidaFuera(fu.yo, { quien: YO, yo: YO, momento: s.momento }))}</p>` : '';
  const fuOtro = !fu.yo && fu.otro ? `<p class="tenue comida-solo-tu" role="note">${esc(textoComidaFuera(fu.otro, { quien: OTRO(), yo: YO, momento: s.momento }))}</p>` : '';
  if (fu.yo && s.estado === 'abierto') return `<div class="slot comida-fuera"><div class="cab"><div><h3>${cap(momentoEn(s.momento))}, ${esc(horaSlot(s))}</h3></div><span class="estado pend">${fu.yo.motivo === 'salida' ? tr('After you leave', 'Después de tu salida') : tr('Before you arrive', 'Antes de tu llegada')}</span></div>${fuYo}</div>`;
  const cands = E.candidatas.filter(c => c.slot_id === s.id);
  // Un lugar que la propia app marca «Cerrado ese día» (mismo cálculo que su chip) no se puede votar, elegir ni aceptar. PERO el resultado del voto se calcula con TODAS
  // las candidatas, como el servidor (elegir_slot no conoce horarios y cuenta también los cerrados): reglas.js decisionComida es la única función de resultado, la misma en
  // pantalla, en el manejador del clic y en la demo. Lo cerrado solo cambia lo que se OFRECE y lo que se dice (vuelta5b, P2-4).
  const cerradaC = c => { const l = L(c.lugar_id); return !!l?.id && abre(l, s.d, s.h || MOMENTO_H[s.momento]) === false; };
  // R5-2: cerrado según el horario verificado (evidencias) aunque no haya horario estructurado. El servidor no lo conoce, así que no cambia el resultado del voto: solo se dice y no se ofrece el ♥.
  const servicio = /cena/i.test(s.momento) ? 'cena' : 'almuerzo', horarioC = l => horarioDeLugar(l, sinEv() ? [] : E.evidencias, s.d, s.h || MOMENTO_H[s.momento], servicio);
  const cerradaEv = c => { const l = L(c.lugar_id); return !!l?.id && !cerradaC(c) && horarioC(l).abre === false; };
  const candsOk = E.candidatas.filter(c => c.slot_id !== s.id || !cerradaC(c));
  const todasCerradas = cands.length > 0 && cands.every(cerradaC);
  const abierto = s.estado === 'abierto';
  const anc = esAncla(s, E.slots); // la marcada como principal o, si ninguna lo está ese día, la cena (reglas.js)
  // Voto sellado: antes de que los dos envíen solo se ve lo propio. `vv` es lo que esta persona puede ver; todo lo de abajo sale de ahí.
  const sel = abierto && !!anc && SELLADO();
  const env = sel ? estadoEnvio(ENV() || [], s.id, YO) : null; // 'sin_enviar' | 'falta_otro' | 'ambos'
  const vv = abierto ? votosVisibles(VOT(), s.id, YO, ENV()) : VOT();
  const q = quienVoto(s, candsOk, vv);
  const completo = (!sel || env === 'ambos') && (!anc || aceptadas); // con los dos votos enviados (o sin sellado) el resultado ya vale
  const D = abierto ? decisionComida(s, cands, vv, turno, YO, id => cerradaC({ lugar_id: id })) : null;
  const r = D?.r || null; // resultado del servidor (todas las candidatas); sin votos visibles de más: igual que resultadoSellado
  const bloqueado = sel && env !== 'sin_enviar'; // ya envié: el voto propio ya no se cambia
  // H3: con los dos votos enviados y sin lugar (todo descartado o sin ♥ de los dos), la salida es aceptar lo que el otro puso (reglas.js).
  // u_votos: vale igual en la comida marcada y en la cena sin marcar, y también en un empate sin primer turno acordado (el servidor la acepta igual).
  const salida = sel && env === 'ambos' && aceptadas && !!r && haySalidaDeVoto(s, cands, vv, turno);
  const acepto = salida ? D.aceptar : [], espera = salida ? D.espera : [], cerradoAceptable = salida ? [...new Set([...D.aceptarCerrado, ...D.esperaCerrado])] : [];
  // Resultado que cae en lugares cerrados (coincidencia en un cerrado, o todos los empatados cerrados): no se decide nada aquí; la salida es planearla desde Día o volver a votar con las dos firmas (reabrir_slot, vuelta6b).
  const callejon = abierto && anc && completo && D ? D.callejon : null;
  const estEsp = rr => rr.falta === YO ? (q[YO] ? tr('You still need a ♥ on an option that is still open', 'Te falta un ♥ en una opción que siga abierta') : tr('Your turn to vote', 'Te toca votar')) : cap(letreroResultado(rr, q));
  const enPlan = abierto ? planLigado(s, cands) : null; // Ola 2: la cena/comida ya existe como actividad del plan
  // vuelta7b (D-S5): una sola verdad con Reservaciones. Si la actividad del plan ligada a este slot tiene la reserva cancelada (estadoReserva, la misma regla de Reservaciones), no se presenta como vigente.
  const resCancelada = slotReservaCancelada(s, cands);
  const est = resCancelada ? tr('Booking cancelled', 'Reserva cancelada') : s.estado === 'reservado' ? tr(`Booked for ${esc(s.reserva_hora || '')}${s.reserva_conf ? ', confirmation ' + esc(s.reserva_conf) : ''}`, `Reservado a las ${esc(s.reserva_hora || '')}${s.reserva_conf ? ', confirmación ' + esc(s.reserva_conf) : ''}`) :
    s.estado === 'elegido' ? tr('Chosen, needs a booking', 'Elegido, falta reservar') :
    !abierto ? tr('Done', 'Hecho') :
    abierto && callejon ? (callejon === 'empatados' ? tr('The places that tied are closed that day', 'Los lugares empatados están cerrados ese día') : tr('The place that won is closed that day', 'El lugar que salió está cerrado ese día')) :
    abierto && todasCerradas ? tr('None left, add another place', 'No queda ninguna, agrega otro lugar') :
    !anc && r.tipo === 'sin_votos' ? tr('No vote needed', 'No pide voto') : // Ola 2 (B20): la comida de respaldo no se vota, no dice «sin votos»
    r.tipo === 'ninguna' && !salida ? tr('None left, add another place', 'No queda ninguna, agrega otro lugar') :
    enPlan ? tr('In the plan', 'En el plan') :
    salida ? cap(letreroSalida(s, cands, vv, YO, turno)) :
    !anc ? tr('No vote needed', 'No pide voto') : // un veto propio ya descarta para los dos: no hace falta esperar al otro
    anc && !aceptadas ? tr('First accept the agreements', 'Primero acepten los acuerdos') :
    sel && env === 'sin_enviar' ? (q[YO] ? tr('Send your vote when you\'re ready', 'Envía tu voto cuando quieras') : tr('Your turn to vote', 'Te toca votar')) :
    sel && env === 'falta_otro' ? tr(`Waiting for ${nombre(OTRO())} to send theirs`, `Esperando el voto de ${nombre(OTRO())}`) :
    r.tipo === 'esperando' ? estEsp(r) : r.tipo === 'empate' ? tr(`Tie, ${r.decide === YO ? 'you decide' : nombre(r.decide) + ' decides'}`, `Empate, ${r.decide === YO ? 'decides tú' : 'decide ' + nombre(r.decide)}`) : r.tipo === 'elegida' ? tr('Agreed', 'Acordado') : r.tipo === 'ninguna' ? tr('None left, add another place', 'No queda ninguna, agrega otro lugar') : cap(letreroResultado(r, q));
  const listo = (s.estado === 'reservado' && !resCancelada) || (completo && r?.tipo === 'elegida') || !!enPlan;
  // Ola 4 · C2: un solo estado. Si la comida ya está en el plan, la hora y el lugar son los del plan; la votación queda como «cambiar», plegada.
  const horaEf = enPlan?.h || horaSlot(s), lugarPlan = enPlan ? (L(enPlan.lugar_id)?.nombre || enPlan.lugar || corto(txt(enPlan, 'txt'), 40)) : '';
  const bloqVoto = abierto && anc && !aceptadas; // Ola 4 · C1: sin reglas aceptadas por los dos, los controles de voto no se pueden usar
  const momento = cap(momentoEn(s.momento));
  const aviso = !(sel && anc) || !aceptadas || todasCerradas ? '' :
    env === 'sin_enviar' ? tr(`Pick your ♥ and ✕, then send your vote. You'll see ${nombre(OTRO())}'s once you both send. Until then you can change yours.`, `Elige tus ♥ y ✕ y envía tu voto. Verás el de ${nombre(OTRO())} cuando los dos lo envíen. Mientras tanto puedes cambiar el tuyo.`) :
    env === 'falta_otro' ? tr(`You sent your vote. ${nombre(OTRO())} hasn't sent theirs yet.`, `Enviaste tu voto. ${nombre(OTRO())} todavía no envía el suyo.`) :
    tr('Both votes are in.', 'Ya están los dos votos.');
  const nombresFalta = faltanReglasDeVoto(E.acuerdos).map(r => r === YO ? tr('you', 'tú') : nombre(r)).join(tr(' and ', ' y '));
  const dec = abierto && anc && completo && r ? r : null;
  const motivo = dec ? motivoResultado(dec, s, cands, vv) : null;
  const nomL = id => esc(L(id)?.nombre || id);
  const vetTxt = motivo?.vetados.length ? tr(` Ruled out with a ✕: ${motivo.vetados.map(x => `${nomL(x.lugar_id)} (${esc(nombre(x.rol))})`).join(', ')}.`, ` Descartados con ✕: ${motivo.vetados.map(x => `${nomL(x.lugar_id)} (${esc(nombre(x.rol))})`).join(', ')}.`) : '';
  const dobles = dec?.tipo === 'empate' ? dec.opciones.filter(id => ['osv', 'lau'].every(rl => vv.some(v => v.slot_id === s.id && v.lugar_id === id && v.rol === rl && v.valor === 'si'))) : [];
  const quienDecide = dec?.tipo === 'empate' ? (dec.decide === YO ? tr('you', 'tú') : esc(nombre(dec.decide))) : '';
  const deciden = dec?.tipo === 'empate' && dec.decide === YO ? 'decide' : 'decides';
  const lista = ids => ids.map(nomL).join(', '), N2 = esc(nombre(OTRO()));
  // vuelta7b (D-S1): una firma de reabrir pendiente en un slot abierto se ve siempre, venga de donde venga; el callejón ya la pinta con su botón. D-S2: en elegido o reservado el aviso reemplaza al botón.
  const hayFirma = !!(s.desbloqueo?.osv || s.desbloqueo?.lau);
  // v51 (V2, decisión del dueño): una ronda que quedó sin resultado (sin decisión, ninguna, sin votos o un solo ♥) con los dos votos enviados también ofrece «Volver a votar» (reabrir_slot ya la acepta con dos firmas).
  const sinResultado = !!salida && !callejon;
  const firmaSuelta = hayFirma && abierto && !callejon && !sinResultado ? avisoVolverAVotar(s, 'suelta') : hayFirma && (s.estado === 'elegido' || s.estado === 'reservado') ? avisoVolverAVotar(s, 'reabrir') : '';
  const txtSalida = !salida ? '' : [
    r.tipo === 'ninguna' ? tr('every option was ruled out.', 'todas las opciones quedaron descartadas.') : r.motivo === 'primer_turno' ? tr('it\'s a tie, and you haven\'t agreed who chooses first (Trip → Together), so nobody decides it alone.', 'hay empate y no han acordado quién elige primero (Viaje → Juntos): nadie lo decide solo.') : tr('no place has a ♥ from both, and this round\'s votes can\'t change anymore.', 'ningún lugar tiene el ♥ de los dos y los votos de esta ronda ya no cambian.'),
    cerradoAceptable.length ? tr(`${lista(cerradoAceptable)} ${cerradoAceptable.length > 1 ? 'are' : 'is'} closed that day, so ${cerradoAceptable.length > 1 ? 'they can\'t' : 'it can\'t'} be accepted.`, `${lista(cerradoAceptable)} ${cerradoAceptable.length > 1 ? 'están cerrados' : 'está cerrado'} ese día, así que no se puede${cerradoAceptable.length > 1 ? 'n' : ''} aceptar.`) : '',
    acepto.length ? tr(`You can accept ${lista(acepto)}, which ${N2} suggested or gave a ♥: then it's chosen.`, `Puedes aceptar ${lista(acepto)}, que ${N2} sugirió o marcó con ♥: así queda elegido.`) : '',
    espera.length ? tr(`${N2} can accept ${lista(espera)}.`, `${N2} puede aceptar ${lista(espera)}.`) : '',
    acepto.length || espera.length ? tr(`Or suggest another place: if ${N2} accepts it, it's chosen.`, `O sugiere otro lugar: si ${N2} lo acepta, queda elegido.`) : tr(`Suggest another place: if ${N2} accepts it, it's chosen.`, `Sugiere otro lugar: si ${N2} lo acepta, queda elegido.`)].filter(Boolean).join(' ');
  // V45-01 y V45-05: lo que falta para decidir (con la salida) o, ya con todo, el resultado y por qué salió así. Nunca controles que el servidor va a rechazar.
  const faltaYResultado = !abierto ? '' :
    callejon ? `<p class="tenue falta-voto callejon-cerrado" role="status">${callejon === 'empatados' ? tr('The places that tied are closed that day, so none can be decided here.', 'Los lugares empatados están cerrados ese día, así que no se puede decidir ninguno aquí.') : tr('The place that came out of the vote is closed that day, so it can\'t be decided here.', 'El lugar que salió del voto está cerrado ese día, así que no se puede decidir aquí.')} <button type="button" class="liga" data-acc="dia">${tr('Plan it from Day', 'Planearla desde Día')}</button></p>${avisoVolverAVotar(s)}` :
    todasCerradas ? `<p class="tenue falta-voto" role="status">${tr('Every option is closed that day, so none can be chosen. Suggest another place.', 'Todas las opciones están cerradas ese día, así que no se puede elegir ninguna. Sugiere otro lugar.')}</p>` :
    !anc ? `<p class="tenue falta-voto" role="status">${tr('This meal isn\'t decided by vote.', 'Esta comida no se decide por voto.')} <button type="button" class="liga" data-acc="dia">${tr('Plan it from Day', 'Planearla desde Día')}</button></p>` :
    !aceptadas ? `<p class="tenue falta-voto" role="status" id="nr-${esc(s.id)}">${tr(`Can't decide yet: the voting rules have not been accepted by ${nombresFalta}.`, `Todavía no se puede decidir: las reglas de voto no las ${faltanReglasDeVoto(E.acuerdos).length > 1 ? 'han' : faltanReglasDeVoto(E.acuerdos)[0] === YO ? 'has' : 'ha'} aceptado ${nombresFalta}.`)} <button type="button" class="liga" data-acc="acuerdos">${tr('Review the agreements', 'Ver los acuerdos')}</button></p>` :
    !cands.length ? `<p class="tenue falta-voto" role="status">${tr('No options yet: suggest a place below.', 'Todavía no hay opciones: sugiere un lugar abajo.')}</p>` :
    !dec ? '' :
    salida ? `<p class="tenue resultado-voto" role="status"><b>${tr('Decide together', 'Decidir entre los dos')}</b>: ${txtSalida}${vetTxt}</p>${avisoVolverAVotar(s)}` :
    `<p class="tenue resultado-voto" role="status"><b>${tr('Decide together', 'Decidir entre los dos')}</b>: ${dec.tipo === 'elegida' ? tr(`${nomL(dec.lugar_id)}, because you both gave it a ♥ (match).`, `${nomL(dec.lugar_id)}, porque a los dos les gusta (coincidencia).`)
      : dec.tipo === 'empate' ? (dobles.length > 1 ? tr(`tie between places you both like; ${quienDecide} ${deciden} because you take turns.`, `empate entre lugares que les gustan a los dos; decide ${quienDecide} porque se turnan.`) : tr(`no place has a ♥ from both; ${quienDecide} ${deciden} because you take turns.`, `ningún lugar tiene el ♥ de los dos; decide ${quienDecide} porque se turnan.`)) + (D?.empateConCerrado ? tr(' One of the tied places is closed that day and can\'t be chosen.', ' Uno de los lugares empatados está cerrado ese día y no se puede elegir.') : '')
      : dec.tipo === 'sin_decision' ? (dec.motivo === 'primer_turno' ? tr(`tie between places you both like, but you haven't agreed who chooses first. Nothing is decided; agree on it in Trip → Together.`, `empate entre lugares que les gustan a los dos, pero no han acordado quién elige primero. No se decide nada; acuérdenlo en Viaje → Juntos.`) : tr('no place has a ♥ from both of you, so there is no tie and nothing is decided.', 'ningún lugar tiene el ♥ de los dos: no hay empate y no se decide nada.'))
      : dec.tipo === 'ninguna' ? tr('every option was ruled out. Suggest another place.', 'todas las opciones quedaron descartadas. Sugieran otro lugar.') : tr('waiting for the votes.', 'esperando los votos.')}${vetTxt}</p>`;
  return `<div class="slot"><div class="cab"><div><h3>${enPlan ? esc(tr(`${momento} already in the plan: ${lugarPlan}, ${horaEf}`, `${momento} ya en el plan: ${lugarPlan}, ${horaEf}`)) : `${momento}, ${esc(horaSlot(s))}`}</h3><span class="tipo">${s.ancla ? tr('The big meal of the day', 'La comida fuerte del día') : anc ? tr('The meal you decide together: dinner, suggested', 'La comida que deciden entre los dos: la cena, propuesta') : tr('Backup, no vote', 'De respaldo, sin voto')}</span></div><span class="estado ${listo ? 'listo' : 'pend'}">${est}</span></div>
    ${fuYo}${fuOtro}${s.estado !== 'hecho' && !fu.yo ? choqueComida(s, horaEf) : ''}${enPlan ? `<details class="cambiar-comida"><summary>${tr('Change it (vote on another place)', 'Cambiarla (votar otro lugar)')}</summary>` : ''}${aviso ? `<p class="tenue aviso-voto">${aviso}</p>` : ''}
    ${anc && abierto && cands.length && !bloqueado && aceptadas ? `<p class="tenue nota-elegir"><b>${tr('My preference', 'Mi preferencia')}</b>: ${tr('♥ I like it, ✕ rules it out for both of us. It\'s only yours until you send it. “Decide together” makes it the meal for this slot once you both agree; then you can add the booking.', '♥ me gusta, ✕ lo descarta para los dos. Es solo tuya hasta que la envíes. «Decidir entre los dos» lo deja como la comida de este momento cuando coinciden; después puedes agregar la reserva.')}</p>` : ''}
    ${faltaYResultado}${resCancelada ? `<p class="tenue falta-voto reserva-cancelada" role="status">${tr('The booking for this meal was cancelled in the plan. You can ask to reopen it to choose another place.', 'La reserva de esta comida se canceló en el plan. Pueden pedir reabrir para elegir otro lugar.')}</p>` : ''}${firmaSuelta}
    ${cands.map(c => {
      const l = L(c.lugar_id) || { nombre: c.lugar_id }; const vs = vv.filter(v => v.slot_id === s.id && v.lugar_id === c.lugar_id);
      const veto = vs.some(v => v.valor === 'veto'); const mio = vs.find(v => v.rol === YO)?.valor;
      const gana = s.elegido === c.lugar_id || (completo && r?.lugar_id === c.lugar_id);
      const notaSalida = espera.includes(c.lugar_id) ? tr(`Waiting for ${N2} to accept it`, `Falta que ${N2} lo acepte`) : sel && env === 'ambos' && completo && ['elegida', 'empate'].includes(r?.tipo) && !vs.length ? tr('Nobody voted for it in this round: it isn\'t part of this result.', 'Nadie lo votó en esta ronda: no entra en este resultado.') : '';
      const arr = ARRIBA.has(c.lugar_id); // ya tiene tarjeta arriba: aquí solo nombre, voto y lo que la tarjeta no dice
      const det = arr ? '' : [l.el && `${Nombre('osv')}: ${esc(l.el)}`, l.ella && `${Nombre('lau')}: ${esc(l.ella)}`].filter(Boolean).join('. ');
      const ev = [!arr && l.id && esLugarDeComer(l) && verificacionLugarHTML(l, E.evidencias || []), l.id && horarioC(l).abre === false && `<span class="chip mal">${tr('Closed that day', 'Cerrado ese día')}</span>`, !arr && l.id && horarioC(l).abre === null && !horarioC(l).verificado && `<span class="chip">${tr('Hours unknown', 'Horario sin confirmar')}</span>`, l.google && tr(`${num(l.google)} on Google`, `${num(l.google)} en Google`), l.eur && `<span class="precio-ref">${esc(precioTxt(l))}</span>`].filter(Boolean).join(' ');
      // el voto del otro solo aparece si la regla de arriba lo deja ver; el mío se muestra como marca una vez enviado (ya no hay botones)
      const visibles = vs.filter(v => v.rol !== YO || bloqueado || !abierto); // R5-3: ya decidida, también se ve lo propio
      const votos = visibles.map(v => `<span class="${esc(v.rol)}">${nombre(v.rol)} ${v.valor === 'si' ? '♥' : '✕'}</span>`).join(' ');
      return `<div class="cand ${veto ? 'veto' : ''} ${gana ? 'gana' : ''}"><div class="n">${veto ? `<span class="descartado">${tr('Ruled out', 'Descartado')}</span>` : ''}<b>${esc(l.nombre)}</b>${det ? `<div class="det">${det}</div>` : ''}<div class="det">${ev}${votos ? ' ' + votos : ''}</div>${cerradaC(c) ? `<div class="det tenue nota-cerrado">${tr('Closed that day: it can\'t be chosen. Suggest another place.', 'Cerrado ese día: no se puede elegir. Sugiere otro lugar.')}</div>` : cerradaEv(c) && abierto ? `<div class="det tenue nota-cerrado">${tr('Its checked hours say it is closed then. Suggest another place.', 'Su horario verificado dice que a esa comida no abre. Sugiere otro lugar.')}</div>` : ''}${notaSalida ? `<div class="det tenue nota-salida">${notaSalida}</div>` : ''}</div>
        ${anc && abierto && !bloqueado && !cerradaC(c) ? `<div class="votar"><button class="voto si ${mio === 'si' ? 'on' : ''}" ${cerradaEv(c) && mio !== 'si' ? 'disabled' : bloqVoto ? `disabled tabindex="-1" aria-describedby="nr-${esc(s.id)}"` : ''} data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-v="si" aria-label="${tr('Like', 'Me gusta')} ${esc(l.nombre)}" aria-pressed="${mio === 'si'}">♥</button><button class="voto veto ${mio === 'veto' ? 'on' : ''}" ${bloqVoto ? `disabled tabindex="-1" aria-describedby="nr-${esc(s.id)}"` : ''} data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-v="veto" aria-label="${tr('Rule out', 'Descartar')} ${esc(l.nombre)}" aria-pressed="${mio === 'veto'}">✕</button></div>` : ''}
        ${abierto && completo && D.decidir.includes(c.lugar_id) ? `<button class="prim" data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-acc="elegir" aria-label="${esc(tr(`Decide together: ${l.nombre} for ${momento}`, `Decidir entre los dos: ${l.nombre} para ${momento}`))}" ${r?.tipo === 'empate' ? `data-por="${esc(YO)}"` : ''}>${tr('Decide together', 'Decidir entre los dos')}</button>` : acepto.includes(c.lugar_id) ? `<button class="prim" data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-acc="elegir" aria-label="${esc(tr(`Accept ${l.nombre} for ${momento}`, `Aceptar ${l.nombre} para ${momento}`))}">${tr('Accept this place', 'Acepto este lugar')}</button>` : ''}
      </div>`;
    }).join('')}
    <div class="pie-dia">${sel && env === 'sin_enviar' ? `<button class="prim" data-slot="${esc(s.id)}" data-acc="enviar" ${bloqVoto ? `disabled tabindex="-1" aria-describedby="nr-${esc(s.id)}"` : puedeEnviarVoto(VOT(), ENV(), s.id, YO) ? '' : 'disabled aria-describedby="nv-' + esc(s.id) + '"'}>${tr('Send my vote', 'Enviar mi voto')}</button>${bloqVoto || puedeEnviarVoto(VOT(), ENV(), s.id, YO) ? '' : `<small class="tenue nota-enviar" id="nv-${esc(s.id)}">${tr('Choose at least one option', 'Elige al menos una opción')}</small>`}` : ''}${abierto && !callejon ? `<button data-slot="${esc(s.id)}" data-acc="proponer">${tr('Suggest another place', 'Sugerir otro lugar')}</button>` : ''}${s.estado === 'elegido' ? `<button class="prim" data-slot="${esc(s.id)}" data-acc="reservar">${tr('Add the booking', 'Agregar la reserva')}</button>` : ''}${(s.estado === 'reservado' || s.estado === 'elegido') && !hayFirma ? `<button data-slot="${esc(s.id)}" data-acc="desbloquear">${tr('Ask to reopen', 'Pedir reabrir')}</button>` : ''}</div>${enPlan ? '</details>' : ''}</div>`;
}
function fFicha(l) {
  const cerrado = l.id && esLugarDeComer(l) && horarioDeLugar(l, sinEv() ? [] : E.evidencias, DIA).abre === false;
  return `<div class="ficha">${l.top ? `<div class="top">${tr('One of the city\'s best', 'De lo mejor de la ciudad')}</div>` : ''}<h3>${esc(l.nombre)}</h3>${cerrado ? `<span class="chip mal">${tr('Closed that day', 'Cerrado ese día')}</span>` : ''}
    ${l.el || l.ella ? `<div class="det">${[l.el && nombre('osv') + ': ' + esc(l.el), l.ella && nombre('lau') + ': ' + esc(l.ella)].filter(Boolean).join('<br>')}</div>` : ''}
    <div class="ev">${esLugarDeComer(l) ? verificacionLugarHTML(l, E.evidencias || []) : ''}${l.google ? `<span>${tr(`${num(l.google)} on Google`, `${num(l.google)} en Google`)}${l.google_n ? ` (${l.google_n} ${tr('reviews', 'reseñas')})` : ''}</span>` : ''}${l.eur ? `<span class="precio-ref">${esc(precioTxt(l))}</span>` : ''}${l.reserva ? `<span>${esc(RESERVA_TXT()[l.reserva] || l.reserva)}${l.antelacion_dias ? tr(`, ${l.antelacion_dias} days ahead`, `, con ${l.antelacion_dias} días de anticipación`) : ''}</span>` : ''}${l.verificado ? `<span>${tr('Checked', 'Revisado')} ${fFecha(l.verificado)}</span>` : ''}${urlHttp(l.fuente) ? `<a href="${esc(urlHttp(l.fuente))}" target="_blank" rel="noopener">${tr('Source', 'Fuente')}</a>` : ''}${l.lat ? `<a href="${irA(l.lat, l.lng)}" target="_blank" rel="noopener">${tr('Directions', 'Cómo llegar')}</a>` : ''}</div></div>`;
}

// Gastos: el saldo con nombre, y capturar sin escribir
const CATEGORIAS = () => [['comida', tr('Food', 'Comida')], ['hospedaje', tr('Lodging', 'Hospedaje')], ['transporte', tr('Transport', 'Transporte')], ['entradas', tr('Tickets and activities', 'Entradas y actividades')], ['compras', tr('Shopping', 'Compras')], ['otro', tr('Other', 'Otro')]];
const catEtiqueta = c => (CATEGORIAS().find(x => x[0] === c) || [])[1] || c;
const DISTINTOS_K = 'it27-gastos-distintos';
const distintos = () => { try { return new Set(JSON.parse(LS.get(DISTINTOS_K) || '[]')); } catch { return new Set(); } };
const fuenteTxt = f => f === 'ticket' ? tr('receipt photo', 'foto del ticket') : f === 'manual' ? tr('entry by hand', 'captura a mano') : tr('bank alert', 'aviso del banco');
// LED-252: el presupuesto total del viaje se fija donde se lee, en Gastos. Vacío lo quita.
function formPresupuesto() {
  const fila = E.presupuesto[0], actual = fila?.total_eur ?? '';
  dialogo(`<h3>${tr('Trip budget', 'Presupuesto del viaje')}</h3>${campoL('total_eur', tr(`Total budget in ${SIMB} (both of you). Leave empty for none.`, `Presupuesto total en ${SIMB} (los dos). Déjalo vacío si no hay.`), 'number', actual, 'min="1" max="1000000" step="any" inputmode="decimal"')}`,
    async f => {
      const v = String(f.total_eur ?? '').trim() === '' ? null : Math.round(parseFloat(f.total_eur) * 100) / 100;
      if (v !== null && !(v > 0)) return { aviso: tr('Enter an amount above zero, or leave it empty.', 'Escribe un monto mayor que cero, o déjalo vacío.') };
      if (v > PRESUPUESTO_MAX) return { aviso: tr(`The budget can't be more than ${PRESUPUESTO_MAX.toLocaleString(LOC())} ${SIMB}.`, `El presupuesto no puede ser mayor que ${PRESUPUESTO_MAX.toLocaleString(LOC())} ${SIMB}.`) };
      return confirmaGuardado(await escribe('presupuesto', { id: fila?.id ?? 1, total_eur: v }), 'Budget saved.', 'Presupuesto guardado.');
    });
}
function pGastos() {
  const ps = heredaReembolsos(vivos(E.pagos)).sort((a, b) => b.fecha.localeCompare(a.fecha)); // [v53, FIN-01/02] un reembolso muestra y cuenta con el reparto vigente de su original
  const sc = ps.filter(p => !p.reparto && !esReembolso(p)); // un reembolso no es un pago por repartir: sigue a su original
  const { saldo: sal, gastado, sinTC, incompletos, costo, sueltos } = saldo(ps, TC); // C2: tipo de cambio real, nunca uno fijo
  const mio = YO === 'osv' ? sal : -sal; // positivo: me deben
  const presuNC = sinCargaDe('gastos:presupuesto').length, costosNC = sinCargaDe('gastos:costos'), meta = presuNC ? undefined : E.presupuesto[0]?.total_eur; // sin presupuesto leído no se dice «sin presupuesto» ni se ofrece fijarlo
  const hayRepartidos = ps.some(p => p.reparto), par = Math.abs(mio) < 0.005; // «parejo» solo si el saldo es cero al centavo; menos de 1 € se muestra tal cual
  const parejo = !hayRepartidos ? tr('nothing to settle', 'nada que saldar') : par ? tr('all even', 'van parejos') : mio > 0 ? tr(`${Nombre(OTRO())} owes you ${dinero(mio)}`, `${Nombre(OTRO())} te debe ${dinero(mio)}`) : tr(`you owe ${nombre(OTRO())} ${dinero(-mio)}`, `le debes ${dinero(-mio)} a ${nombre(OTRO())}`);
  const titulo = sc.length ? tr(`${sc.length} ${sc.length === 1 ? 'payment' : 'payments'} to split`, `${sc.length} ${sc.length === 1 ? 'pago' : 'pagos'} por repartir`) : !hayRepartidos ? tr('Nothing to settle yet', 'Nada que saldar todavía') : par ? tr('All even for now', 'Van parejos por ahora') : mio > 0 ? tr(`${Nombre(OTRO())} owes you ${dinero(mio)}${enLaTuya(mio)}`, `${Nombre(OTRO())} te debe ${dinero(mio)}${enLaTuya(mio)}`) : tr(`You owe ${nombre(OTRO())} ${dinero(-mio)}${enLaTuya(-mio)}`, `Le debes ${dinero(-mio)}${enLaTuya(-mio)} a ${nombre(OTRO())}`);
  const tipos = porTipo(ps, TC), nochesViaje = DIAS.filter(d => d !== ULTIMO() && CIUDAD_NOCHE[d]), cons = consolidado({ pagos: ps, hoteles: E.hoteles, traslados: E.traslados, plan: E.plan, presupuesto: presuNC ? undefined : E.presupuesto[0], tc: TC, noches: nochesViaje, tramos: tramosViaje(d => CIUDAD_NOCHE[d], vivos(E.traslados)).length }), porCat = porCategoria(ps, TC);
  const dups = posiblesDuplicados(ps, distintos()), ult = ultimaImportacion(ps), conecta = miPerfil().conecta?.pagos === true;
  const avisoDup = p => { const d = dups.find(x => x.importado.id === p.id); if (!d) return ''; const c = d.captura; return `<div class="gt-dup" role="status"><span>${tr(`Could be the same payment as ${dinero(c.monto, c.moneda)}${c.comercio ? ' at ' + esc(c.comercio) : ''} from your ${fuenteTxt(c.fuente)} (${fFecha(c.fecha)}). They aren't merged on their own.`, `Podría ser el mismo pago de ${dinero(c.monto, c.moneda)}${c.comercio ? ' en ' + esc(c.comercio) : ''} de tu ${fuenteTxt(c.fuente)} (${fFecha(c.fecha)}). No se juntan solos.`)}</span><span class="gt-dup-bs"><button type="button" class="liga" data-dup="igual" data-p="${esc(p.id)}" data-c="${esc(c.id)}">${tr('Same one: remove this alert', 'Es el mismo: quitar este aviso')}</button><button type="button" class="liga" data-dup="distinto" data-p="${esc(p.id)}" data-c="${esc(c.id)}">${tr('No, they are different', 'No, son distintos')}</button></span></div>`; };
  const fila = p => fPago(p) + avisoDup(p);
  const cat = Object.keys(porCat);
  const f$ = n => dinero(n);
  const antesViaje = hoyEsDia() == null && Date.now() < +fecha(PRIMERO()); // antes del viaje los gastos reales son reservas digitales: lo principal es capturar a mano
  const presu = costosNC.length ? `<details class="gt-presu" id="gt-presu"><summary>${tr('Trip costs', 'Costos del viaje')}</summary>${lineaSinCarga(costosNC)}</details>` : `<details class="gt-presu" id="gt-presu"><summary>${tr('Trip costs', 'Costos del viaje')} <small>${tr(`paid ${f$(cons.pagado.total)} · still to pay ${cons.estimado.hayDatos ? f$(cons.estimado.total) : 'no data'}${cons.completo ? '' : ' · incomplete'}`, `pagado ${f$(cons.pagado.total)} · por pagar ${cons.estimado.hayDatos ? f$(cons.estimado.total) : 'sin datos'}${cons.completo ? '' : ' · incompleto'}`)}</small></summary>
    <h3>${tr('Paid so far', 'Pagado hasta ahora')}: ${f$(cons.pagado.total)}</h3>
    ${cons.pagado.pendientes.length ? `<p class="tenue">${tr('Pending conversion (not added): ', 'Pendiente de convertir (sin sumar): ')}${cons.pagado.pendientes.map(p => dinero(p.monto, p.moneda)).join(', ')}</p>` : ''}
    <p class="tenue">${tr(`Shared ${f$(tipos.compartido)} · Only you ${f$(tipos[YO])} · Only ${nombre(OTRO())} ${f$(tipos[OTRO()])}${tipos.n.sinRepartir ? ` · Not assigned yet ${f$(tipos.sinRepartir)}` : ''}`, `Compartido ${f$(tipos.compartido)} · Solo tuyo ${f$(tipos[YO])} · Solo de ${nombre(OTRO())} ${f$(tipos[OTRO()])}${tipos.n.sinRepartir ? ` · Sin repartir ${f$(tipos.sinRepartir)}` : ''}`)}</p>
    ${cat.length ? `<p class="tenue">${CATEGORIAS().filter(c => cat.includes(c[0])).map(c => `${c[1]} ${f$(porCat[c[0]])}`).join(' · ')}</p>` : ''}
    <h3>${tr('Still to pay (estimated)', 'Por pagar (estimado)')}: ${cons.estimado.hayDatos ? f$(cons.estimado.total) : tr('no data yet', 'sin datos todavía')}</h3>
    <p class="tenue">${tr('Costs entered for hotels, transfers and activities. What you paid and linked to them is counted once, in «Paid so far». Nothing is guessed.', 'Costos capturados de hoteles, traslados y actividades. Lo que pagaste y ligaste a ellos se cuenta una sola vez, en «Pagado hasta ahora». No se adivina nada.')}</p>
    ${[[tr('Hotels', 'Hoteles'), cons.estimado.hoteles], [tr('Transfers', 'Traslados'), cons.estimado.traslados], ...(cons.estimado.actividades.disponible ? [[tr('Activities', 'Actividades'), cons.estimado.actividades]] : [])].map(([t, g]) => `<p class="gt-sub"><b>${t}</b> ${f$(g.total)}${g.yaPagado ? ` <span class="tenue">${tr(`(${f$(g.yaPagado)} already paid)`, `(${f$(g.yaPagado)} ya pagados)`)}</span>` : ''}${g.sinCosto ? ` <span class="tenue">${tr(`${g.sinCosto} without a cost yet`, `${g.sinCosto} sin costo todavía`)}</span>` : ''}</p>${g.lineas.length ? `<ul class="gt-lin">${g.lineas.map(l => `<li><span>${esc(l.etiqueta)}</span><b>${l.costo === null ? `<span class="tenue">${l.pagado > 0 ? textoPagoHotel(estadoPagoHotel(l), f$, IDIOMA === 'en') : tr('no cost yet', 'sin costo')}</span>` : `${f$(l.costo)} <span class="tenue gt-est">${l.porPagar === 0 ? (l.pagado > l.costo ? textoPagoHotel(estadoPagoHotel(l), f$, IDIOMA === 'en') : tr('paid', 'pagado')) : l.pagado > 0 ? tr(`${f$(l.pagado)} paid, ${f$(l.porPagar)} to pay`, `${f$(l.pagado)} pagados, faltan ${f$(l.porPagar)}`) : tr('estimated', 'estimado')}</span>`}</b></li>`).join('')}</ul>` : ''}`).join('')}
    ${cons.hayAlgo ? `<h3>${cons.completo ? tr('Trip total', 'Total del viaje') : tr('Known so far', 'Conocido hasta ahora')}: ${f$(cons.totalViaje)}</h3>
    <p class="tenue">${tr(`${f$(cons.pagado.total)} paid + ${f$(cons.estimado.total)} still to pay.`, `${f$(cons.pagado.total)} pagados + ${f$(cons.estimado.total)} por pagar.`)}</p>` : `<h3>${tr('Trip total', 'Total del viaje')}: ${tr('not known yet', 'todavía no se sabe')}</h3><p class="tenue">${tr('Nothing is paid and no cost is entered yet, so there is no total to show.', 'Todavía no hay nada pagado ni costos capturados, así que no hay total que mostrar.')}</p>`}
    <p class="tenue gt-cobertura" role="status"><b>${tr('Not known yet', 'Lo que no se sabe')}:</b> ${(() => { const c = cons.cobertura, xs = []; if (c.nochesSinPrecio) xs.push(tr(`${c.nochesSinPrecio} ${c.nochesSinPrecio === 1 ? 'night has' : 'nights have'} no price${c.nochesSinHotel ? ` (${c.nochesSinHotel} with no hotel)` : ''}`, `faltan ${c.nochesSinPrecio} ${c.nochesSinPrecio === 1 ? 'noche' : 'noches'} sin precio${c.nochesSinHotel ? ` (${c.nochesSinHotel} sin hotel)` : ''}`)); if (c.tramosSinPrecio) xs.push(tr(`${c.tramosSinPrecio} ${c.tramosSinPrecio === 1 ? 'transfer has' : 'transfers have'} no price`, `faltan ${c.tramosSinPrecio} ${c.tramosSinPrecio === 1 ? 'traslado' : 'traslados'} sin precio`)); xs.push(tr('meals are left out (no confirmed price unit)', 'las comidas quedan fuera (sin unidad de precio confirmada)')); return xs.join('; ') + '.'; })()}</p>
    ${cons.noLigado.n ? `<p class="tenue gt-noligado" role="status">${tr(`${f$(cons.noLigado.total)} paid for lodging or transport (${cons.noLigado.n} ${cons.noLigado.n === 1 ? 'payment' : 'payments'}) isn't linked to a booking. If it already covers a cost above, open the payment with Edit and link it so it isn't counted twice.`, `${f$(cons.noLigado.total)} pagados en hospedaje o transporte (${cons.noLigado.n} ${cons.noLigado.n === 1 ? 'pago' : 'pagos'}) no están ligados a una reserva. Si ya cubren un costo de arriba, ábrelos con Editar y lígalos para que no se cuenten dos veces.`)}</p>` : ''}
    <p class="tenue">${cons.estimado.actividades.disponible ? tr('Counts what you paid plus costs entered for hotels, transfers and activities. Not included: meals and activities without a cost.', 'Cuenta lo pagado más los costos capturados de hoteles, traslados y actividades. No incluye: comidas ni actividades sin costo.') : tr('Counts what you paid plus costs entered for hotels and transfers. Not included: meals and activities (their cost isn\'t tracked yet).', 'Cuenta lo pagado más los costos capturados de hoteles y traslados. No incluye: comidas ni actividades (todavía no se registra su costo).')}</p>
    ${cons.presupuesto !== null ? `<h3>${tr('Budget', 'Presupuesto')}: ${f$(cons.presupuesto)}</h3><p class="tenue">${tr(`Left after what you've paid: ${f$(cons.restantePagado)}. Left after paid and still to pay: ${f$(cons.restanteEstimado)}.`, `Queda después de lo pagado: ${f$(cons.restantePagado)}. Queda después de pagado y por pagar: ${f$(cons.restanteEstimado)}.`)}</p>` : ''}
    </details>`;
  $('#t-gastos').innerHTML = `<div class="saldo"><small>${tr(`Your balance with ${nombre(OTRO())}`, `Tu saldo con ${nombre(OTRO())}`)}</small><b>${titulo}</b>
      ${sc.length ? `<span class="inc">${tr('For now, ', 'Por ahora, ')}${parejo}.</span>` : ''}
      ${incompletos.length ? `<span class="inc" role="status">${tr(`${incompletos.length} ${incompletos.length === 1 ? 'payment isn\'t' : 'payments aren\'t'} counted: who paid, who it's for or the amount is missing. Open it with Edit.`, `${incompletos.length} ${incompletos.length === 1 ? 'pago no entra' : 'pagos no entran'}: falta quién pagó, de quién es o el importe. Ábrelo con Editar.`)}</span>` : ''}
      ${sinTC.filter(p => !conversionPendiente(p)).length ? `<span class="inc">${tr('Some payments aren\'t counted yet: their exchange rate was never saved. Open each with Edit and save it once you have signal.', 'Algunos pagos no entran todavía: nunca se guardó su tipo de cambio. Ábrelos con Editar y guárdalos cuando tengas señal.')}</span>` : ''}${sinTC.some(conversionPendiente) ? `<span class="inc">${tr('Payments marked «conversion pending» aren\'t counted until the server converts them.', 'Los pagos con «conversión pendiente» no se cuentan hasta que el servidor los convierta.')}</span>` : ''}
      ${meta ? `<div class="barra" title="${tr('Spent vs. budget', 'Gastado vs. presupuesto')}"><i style="width:${Math.min(100, gastado / meta * 100)}%"></i></div><small>${tr(`Spent ${dinero(gastado)} of ${dinero(meta)} (everything paid, split or not)`, `Llevan ${dinero(gastado)} de ${dinero(meta)} (todo lo pagado, repartido o no)`)}</small>` : `<small>${tr(`Spent ${dinero(gastado)} (everything paid, split or not)`, `Llevan ${dinero(gastado)} (todo lo pagado, repartido o no)`)}</small>`}${presuNC ? `<small class="r9-sin-carga" role="status">${esc(textoNoCargo(['presupuesto'], IDIOMA === 'en'))}</small>` : ''}
      ${hayRepartidos && !par && !sc.length ? `<button type="button" class="liga gt-liquidar" data-gt-liq data-monto="${Math.abs(mio)}" data-mio="${mio > 0 ? 1 : 0}">${tr('Settle up', 'Liquidar')}</button>` : ''}
      ${sueltos.length ? `<span class="inc" role="status">${tr(`${sueltos.length} refund(s) aren't counted: the payment they return was removed.`, `${sueltos.length} reembolso(s) no entran: se quitó el pago que devuelven.`)}</span>` : ''}
      ${presuNC ? '' : `<button type="button" class="liga gt-meta" data-gt-meta>${meta ? tr('Change budget', 'Cambiar presupuesto') : tr('Set budget', 'Fijar presupuesto')}</button>`}
      ${sinTC.length ? `<small class="gt-pend" role="status">${tr(`Not added yet, pending conversion: ${sinTC.map(p => dinero(p.monto, p.moneda)).join(', ')}.`, `Sin sumar, pendiente de convertir: ${sinTC.map(p => dinero(p.monto, p.moneda)).join(', ')}.`)}</small>` : ''}
      <small class="gt-def">${tr('The balance adds up every split payment: half of each shared one, all of a personal one if the other person paid. Payments marked «before the trip» count too.', 'El saldo suma cada pago repartido: la mitad de los compartidos y todo lo personal si pagó la otra persona. Los pagos «antes del viaje» también cuentan.')}</small></div>
    <p class="gt-persona" aria-label="${tr('Cost per person', 'Costo por persona')}"><span>${tr('Cost for you', 'Te ha costado a ti')} <b>${f$(costo[YO])}</b></span><span>${tr('Cost for ' + nombre(OTRO()), 'Le ha costado a ' + nombre(OTRO()))} <b>${f$(costo[OTRO()])}</b></span></p>
    <p class="gt-tipos" aria-label="${tr('Spending by type', 'Gasto por tipo')}"><span>${tr('Shared', 'Compartido')} <b>${f$(tipos.compartido)}</b></span><span>${tr('Only you', 'Solo tuyo')} <b>${f$(tipos[YO])}</b></span><span>${tr('Only ' + nombre(OTRO()), 'Solo de ' + nombre(OTRO()))} <b>${f$(tipos[OTRO()])}</b></span></p>
    ${presu}
    ${sc.length ? `<h2>${tr('To split', 'Por repartir')}</h2><p class="tenue">${tr('These aren\'t in the balance until you choose who each one is for. Bank alerts never split on their own.', 'Estos no entran al saldo hasta que elijas de quién es cada uno. Los avisos del banco nunca se reparten solos.')}</p>${sc.map(fila).join('')}` : ''}
    <div class="dos-botones${antesViaje ? ' gt-antes' : ''}">${antesViaje ? `<button id="n-pago"${antesViaje ? ' class="prim"' : ''}>${tr('Enter by hand', 'Escribirlo a mano')}</button><label class="boton${antesViaje ? '' : ' prim'}" id="ticket-l">${tr('Photo of a receipt', 'Foto de un ticket')}<input type="file" accept="image/*" capture="environment" id="ticket" hidden></label>` : `<label class="boton${antesViaje ? '' : ' prim'}" id="ticket-l">${tr('Photo of a receipt', 'Foto de un ticket')}<input type="file" accept="image/*" capture="environment" id="ticket" hidden></label><button id="n-pago"${antesViaje ? ' class="prim"' : ''}>${tr('Enter by hand', 'Escribirlo a mano')}</button>`}</div>
    <p class="tenue">${tr('Card payments come in on their own only if you set up bank-alert import (a Gmail script or MacroDroid) in <button type="button" class="liga" data-gt-conx>your account, under Connections</button>. Only the amount, currency and merchant are read.', 'Los pagos con tarjeta entran solos solo si configuras la importación de alertas de tu banco (un script de Gmail o MacroDroid) en <button type="button" class="liga" data-gt-conx>tu cuenta, en Conexiones</button>. Solo se lee el monto, la moneda y el comercio.')}</p>
    <p class="tenue gt-banco" role="status">${tr(`Your bank alerts: ${conecta ? 'on' : 'off'}. `, `Tus avisos del banco: ${conecta ? 'activados' : 'apagados'}. `)}${ult ? tr(`Last one: ${fFecha(ult.fecha)}${ult.comercio ? ', ' + esc(ult.comercio) : ''} (${ult.n} so far).`, `El último: ${fFecha(ult.fecha)}${ult.comercio ? ', ' + esc(ult.comercio) : ''} (${ult.n} hasta ahora).`) : tr('None has arrived yet.', 'Todavía no ha llegado ninguno.')}</p>
    <h2>${tr('Split payments', 'Pagos repartidos')}</h2>${ps.filter(p => p.reparto || esReembolso(p)).map(fila).join('') || `<p class="vacio">${tr('No split payments yet.', 'Todavía no hay pagos repartidos.')}</p>`}`;
  $('#n-pago').onclick = () => formPago();
  $('#ticket').onchange = e => { const a = e.target.files[0]; e.target.value = ''; if (a) leerTicket(a); }; // se vacía para poder elegir otra vez la misma foto
  $('#t-gastos').onclick = e => {
    if (e.target.closest('[data-gt-conx]')) { irConexiones(); return; }
    if (e.target.closest('[data-gt-meta]')) { formPresupuesto(); return; }
    const lq = e.target.closest('[data-gt-liq]'); if (lq) { formLiquidar(+lq.dataset.monto, lq.dataset.mio === '1'); return; }
    const rf = e.target.closest('button[data-refp]'); if (rf) { const o = vivos(E.pagos).find(x => x.id === rf.dataset.refp); if (o) formReembolso(o); return; }
    const aj = e.target.closest('button[data-ajena]'); if (aj) { const o = vivos(E.pagos).find(x => x.id === aj.dataset.ajena); if (o) { escribe('pagos', { id: o.id, borrado: new Date().toISOString(), bruto: { ...(o.bruto || {}), ajena: true } }); toast(tr('Left out. It won\'t come back when the alert arrives again.', 'Excluido. No vuelve cuando el aviso llegue otra vez.'), () => escribe('pagos', { id: o.id, borrado: null, bruto: o.bruto || null })); } return; }
    const qt = e.target.closest('button[data-quitar]'); if (qt) { const id = qt.dataset.quitar; borrarSuave('pagos', id); toast(tr('Removed.', 'Quitado.'), () => escribe('pagos', { id, borrado: null })); return; }
    const dp = e.target.closest('button[data-dup]');
    if (dp) { // posible duplicado: nunca se junta solo; «distinto» se recuerda en este teléfono y «igual» quita el aviso con deshacer
      if (dp.dataset.dup === 'distinto') { const s = distintos(); s.add(clavePar({ id: dp.dataset.p }, { id: dp.dataset.c })); try { LS.set(DISTINTOS_K, JSON.stringify([...s])); } catch { } pintar(); return; }
      const id = dp.dataset.p; borrarSuave('pagos', id); toast(tr('Alert removed.', 'Aviso quitado.'), () => escribe('pagos', { id, borrado: null })); return;
    }
    const ed = e.target.closest('button[data-edp]'); if (ed) { const p = vivos(E.pagos).find(x => x.id === ed.dataset.edp); if (p) formPago(p); return; } const b = e.target.closest('button[data-p]'); if (!b || b.dataset.r === undefined) return; const antes = E.pagos.find(p => p.id === b.dataset.p)?.reparto ?? null; const txtR = b.textContent; escribe('pagos', { id: b.dataset.p, reparto: b.dataset.r }).then(res => guardado(res, tr('Saved as: ', 'Quedó como: ') + txtR + '.', () => escribe('pagos', { id: b.dataset.p, reparto: antes }))); };
}
// [ola 3, G45-03] Un pago en otra moneda enseña el tipo de cambio con el que se pasó a euros y de dónde salió; si no se guardó, lo dice.
function textoTC(p) {
  if (!p || (p.moneda || BASE) === BASE || conversionPendiente(p)) return '';
  const o = origenTC(p);
  if (!o.tasa) return `<small class="gt-tc" role="note">${tr(`No exchange rate was saved with this payment${o.eur != null ? ` (${dinero(o.eur)} was entered by hand)` : `, so it isn't counted in ${tr(...PAQUETE.dinero.en_palabras)}`}.`, `Este pago no guardó su tipo de cambio${o.eur != null ? ` (${dinero(o.eur)} se capturó a mano)` : `, así que no se cuenta en ${tr(...PAQUETE.dinero.en_palabras)}`}.`)}</small>`;
  const dia = o.fecha ? fFecha(o.fecha) : fFecha(p.fecha), fuente = o.fuente === 'bce' || p.fuente === 'banco' ? tr(`ECB rate for ${dia}`, `tipo del BCE del ${dia}`) : tr(`ECB rate of the day it was entered (${dia})`, `tipo del BCE del día en que se capturó (${dia})`);
  return `<small class="gt-tc" role="note">${dinero(o.original, o.moneda)} → ${o.eur != null ? `${dinero(o.eur)} · ` : ''}1 ${BASE} = ${o.tasa.toLocaleString(LOC(), { maximumFractionDigits: 4 })} ${esc(p.moneda)}, ${fuente}${o.fuente === 'bce' || o.fecha ? '' : tr(' (date approximate)', ' (fecha aproximada)')}</small>`;
}
function fPago(p) {
  if (esLiquidacion(p) || esReembolso(p)) { // no son compras: se muestran aparte, sin reparto y sin editar; solo se pueden quitar (y restaurar)
    const liq = esLiquidacion(p), orig = reembolsaDe(p) != null ? E.pagos.find(x => x.id === reembolsaDe(p)) : null;
    const txt = liq ? tr(`${Nombre(p.pagado_por)} paid ${Nombre(p.reparto)} to settle up`, `${Nombre(p.pagado_por)} le pagó a ${nombre(p.reparto)} para saldar`) : tr(`Refund${orig?.comercio ? ' of ' + esc(orig.comercio) : ''}`, `Reembolso${orig?.comercio ? ' de ' + esc(orig.comercio) : ''}`);
    return `<div class="pago gt-liqfila"><div class="x"><b>${liq ? '' : '−'}${dinero(p.monto, p.moneda)}</b> <span class="chip">${liq ? tr('Settlement', 'Liquidación') : tr('Refund', 'Reembolso')}</span> ${txt}${textoTC(p)}<small>${fFecha(p.fecha)}${liq ? tr(', not counted as spending', ', no cuenta como gasto') : tr(', lowers spending', ', baja el gasto')}</small></div><button type="button" class="liga editar" data-quitar="${esc(p.id)}">${tr('Remove', 'Quitar')}</button></div>`;
  }
  const et = r => r === 'mitad' ? tr('Split evenly', 'A partes iguales') : r === YO ? tr('Mine', 'Mío') : tr(Nombre(r) + '\'s', 'De ' + nombre(r));
  return `<div class="pago ${p.reparto ? '' : 'sc'}"><div class="x"><b>${dinero(p.monto, p.moneda)}</b>${conversionPendiente(p) ? ` <span class="chip">${tr('conversion pending', 'conversión pendiente')}</span>` : ''}${enLaTuya(p.monto, p.moneda)} ${esc(p.comercio || '')}${p.categoria ? ` <span class="chip">${esc(catEtiqueta(p.categoria))}</span>` : ''}${textoTC(p)}<small>${fFecha(p.fecha)}${p.pagado_por === YO ? tr(', paid by you', ', pagaste tú') : tr(', paid by ', ', pagó ') + nombre(p.pagado_por)}${p.previo ? tr(', before the trip', ', antes del viaje') : ''}${p.fuente === 'banco' ? tr(', bank alert', ', aviso del banco') : p.fuente === 'ticket' ? tr(', receipt photo', ', foto del ticket') : ''}</small></div>
    <button type="button" class="liga editar pago-ed" data-edp="${esc(p.id)}" aria-label="${esc(tr('Edit payment of ', 'Editar el pago de ') + dinero(p.monto, p.moneda))}">${tr('Edit', 'Editar')}</button>
    ${reembolsable(p, E.pagos) > 0 ? `<button type="button" class="liga editar" data-refp="${esc(p.id)}" aria-label="${esc(tr('Record a refund of ', 'Registrar un reembolso de ') + dinero(p.monto, p.moneda))}">${tr('Refund', 'Reembolso')}</button>` : ''}${esImportado(p) ? `<button type="button" class="liga editar" data-ajena="${esc(p.id)}">${tr('Not mine: leave out', 'No es mío: excluir')}</button>` : ''}
    <div class="seg" role="group" aria-label="${tr('Whose it is', 'De quién es')}">${['mitad', YO, OTRO()].map(r => `<button data-p="${esc(p.id)}" data-r="${esc(r)}" class="${p.reparto === r ? 'on' : ''}" aria-pressed="${p.reparto === r}">${et(r)}</button>`).join('')}</div></div>`;
}
// Texto de error del importe, o '' si es válido. Una devolución no es un importe negativo: se registra con «Reembolso» en el pago original.
function errorMonto(v, moneda) {
  const c = errorImporte(v, moneda); // [v53, FIN-05] la regla vive en gastos_logica.js (también rechaza menos de un centavo)
  if (c === 'invalido') return tr('Enter a valid amount.', 'Escribe un importe válido.');
  if (c === 'negativo') return tr('Enter the amount as a positive number. To return money, use Refund on the payment.', 'Escribe el importe como número positivo. Para devolver dinero, usa Reembolso en el pago.');
  if (c === 'cero') return tr('The amount must be greater than 0.', 'El importe debe ser mayor que 0.');
  if (c === 'menos_de_un_centavo') return tr('The amount must be at least 0.01.', 'El importe debe ser de al menos 0,01.');
  if (c === 'sin_centavos') return tr(`${moneda} has no cents. Enter a whole number.`, `${moneda} no usa centavos. Escribe un número entero.`);
  if (c === 'tope') return tr(`The amount can\'t be more than ${topeDe(moneda).toLocaleString(LOC())}.`, `El importe no puede ser mayor que ${topeDe(moneda).toLocaleString(LOC())}.`);
  return '';
}
// [ola 1] Ayudantes del formulario de pago (líneas nuevas): fecha efectiva, categoría (solo si la base ya la tiene) y dudas de un recibo leído
// Durante el viaje, «hoy» es el día de Italia aunque el teléfono siga en otra zona; fuera del viaje, el día local.
const hoyLocal = () => { const it = hoyEsDia(); return it && VIAJE.anio && VIAJE.mes ? `${VIAJE.anio}-${String(VIAJE.mes).padStart(2, '0')}-${String(it).padStart(2, '0')}` : new Date().toLocaleDateString('sv'); };
// Un instante guardado (timestamptz) se muestra y se edita como el día de calendario de quien lo mira; 'AAAA-MM-DD' queda tal cual.
const diaCivil = f => /^\d{4}-\d{2}-\d{2}$/.test(String(f)) ? String(f) : (isNaN(new Date(f)) ? String(f ?? '').slice(0, 10) : new Date(f).toLocaleDateString('sv'));
const fechaISO = d => { const ahora = new Date().toISOString(); return d === hoyLocal() && ahora.slice(0, 10) === d && new Date().toLocaleDateString('sv') === d ? ahora : `${d}T12:00:00Z`; }; // el día elegido; hoy conserva la hora real salvo que el UTC ya sea otro día (de noche en América se corría la fecha)
const hayCategoria = pre => 'categoria' in (pre || {}) || vivos(E.pagos).some(p => 'categoria' in p); // la columna llega con la migración de la ola 1: antes no se manda ni se muestra
function ciudadDeFecha(d) { // ciudad del día elegido si cae dentro del viaje; fuera del viaje, ninguna (no se adivina)
  const v = E.viaje?.[0]; if (!v?.inicio || d < String(v.inicio).slice(0, 10) || d > String(v.fin).slice(0, 10)) return null;
  return CIUDAD[+d.slice(8, 10)] || null;
}
// Dudas de un recibo leído por el modelo: lo que vino vacío o con confianza baja se marca para revisarlo (el borrador nunca se guarda solo)
function dudaTicket(pre, k) {
  if (!pre?.leido) return '';
  const vacio = k === 'monto' ? !(+pre.monto > 0) : k === 'fecha' ? !pre.fecha : !pre[k];
  if (vacio) return k === 'fecha' ? tr('Couldn\'t read the date: today is filled in. Change it if it was another day.', 'No pude leer la fecha: se puso hoy. Cámbiala si fue otro día.') : tr('Couldn\'t read this one. Fill it in.', 'No pude leer este dato. Complétalo.');
  return pre.confianza?.[k] === 'baja' ? tr('Not sure about this one. Check it against the receipt.', 'No estoy segura de este dato. Compáralo con el ticket.') : '';
}
const duda = (pre, k) => { const t = dudaTicket(pre, k); return t ? `<small class="gt-duda" role="status">${t}</small>` : ''; };
// [ola 3, G45-02] Aviso de una fecha lejos del viaje, con la fecha a la vista; '' si está bien
const fechaConAnio = d => new Date(String(d).slice(0, 10) + 'T12:00:00Z').toLocaleDateString(LOC(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const avisoFecha = (d, fe) => !fe ? '' : tr(`The date is ${fechaConAnio(d)}, ${fe.motivo === 'despues' ? 'after the trip ended' : fe.motivo === 'antes' ? 'long before the trip' : 'far from today'}. Check the date; tap Save again if it is right.`, `La fecha es ${fechaConAnio(d)}, ${fe.motivo === 'despues' ? 'después del regreso' : fe.motivo === 'antes' ? 'mucho antes del viaje' : 'muy lejos de hoy'}. Revisa la fecha; toca Guardar otra vez si es correcta.`);
// [ola 3, LED-276] Diálogo de posible duplicado dentro del formulario de pago: el pago que ya existe y el nuevo lado a lado.
// Devuelve true = «Registrar de todos modos», false = «Conservar el existente» y 'cancelado' si se cerró el cuadro sin elegir. Lo capturado en el formulario queda donde estaba.
function decidirDuplicado(dup, nuevo) {
  return new Promise(res => {
    const f = $('#dlg-f'), e = dup.existente, razon = { imagen: tr('It is the same photo as one you already saved.', 'Es la misma foto que ya guardaste.'), contenido: tr('Same place, amount and day as one you already saved.', 'Mismo lugar, importe y día que uno que ya guardaste.'), origen: tr('Same amount and day (give or take one) as a payment that came another way.', 'Mismo importe y día (o a un día) que un pago que llegó por otro camino.') }[dup.nivel];
    const col = (t, p) => `<div class="gt-dupcol"><h4>${t}</h4><p><b>${dinero(p.monto, p.moneda)}</b></p><p>${esc(p.comercio || tr('(no place)', '(sin lugar)'))}</p><p>${fFecha(p.fecha)}</p><p>${p.pagado_por === YO ? tr('Paid by you', 'Pagaste tú') : tr('Paid by ', 'Pagó ') + esc(nombre(p.pagado_por))}</p><p class="tenue">${p.fuente === 'ticket' ? tr('Receipt photo', 'Foto de ticket') : p.fuente === 'manual' || !p.fuente ? tr('Entered by hand', 'Capturado a mano') : tr('Bank alert', 'Aviso del banco')}</p></div>`;
    const v = document.createElement('div'); v.className = 'gt-dupvista'; v.setAttribute('role', 'alertdialog'); v.setAttribute('aria-labelledby', 'gt-dup-t');
    v.innerHTML = `<h3 id="gt-dup-t">${tr('This may already be saved', 'Puede que ya esté guardado')}</h3><p>${razon}</p><div class="gt-dupdos">${col(tr('Already saved', 'Ya guardado'), e)}${col(tr('New', 'Nuevo'), nuevo)}</div>
      <div class="dos"><button type="button" class="prim" data-dup-d="conservar">${tr('Keep the existing one', 'Conservar el existente')}</button><button type="button" data-dup-d="registrar">${tr('Save anyway', 'Registrar de todos modos')}</button></div>`;
    const d = $('#dlg'); let fin = false;
    const sal = r => { if (fin) return; fin = true; d.removeEventListener('close', alCerrar); d.removeEventListener('cancel', alEsc); v.remove(); f.classList.remove('gt-dupmodo'); res(r); };
    const alCerrar = () => sal('cancelado');
    const alEsc = ev => { ev.preventDefault(); sal('cancelado'); }; // Escape con el aviso abierto vuelve al formulario con lo escrito, no lo cierra
    d.addEventListener('close', alCerrar, { once: true }); d.addEventListener('cancel', alEsc);
    v.onclick = ev => { const b = ev.target.closest('button[data-dup-d]'); if (b) sal(b.dataset.dupD === 'registrar'); };
    f.classList.add('gt-dupmodo'); f.append(v); v.querySelector('button')?.focus();
  });
}
function formPago(pre = {}) {
  fotoForm('pagos', pre);
  const ed = !!pre.id, sel = c => c ? 'selected' : ''; let avisadoF = '';
  const fIni = pre.fecha ? diaCivil(pre.fecha) : hoyLocal(), cat = hayCategoria(pre);
  // [v53, FIN-03] Liga explícita del pago con una reserva (hotel o traslado): es lo único que usa «Total del viaje». Solo se ofrece si hay algo que ligar.
  const ligas = [...vivos(E.hoteles).map(h => ['h:' + h.id, tr('Hotel: ', 'Hotel: ') + corto(h.nombre, 40)]), ...vivos(E.traslados).map(t => ['t:' + t.id, tr('Transfer: ', 'Traslado: ') + corto([t.de, t.a].filter(Boolean).join(' → '), 40)])];
  const ligaIni = (pre.hotel_id ?? pre.bruto?.hotel_id) != null ? 'h:' + (pre.hotel_id ?? pre.bruto.hotel_id) : pre.bruto?.traslado_id != null ? 't:' + pre.bruto.traslado_id : '';
  const folioIni = pre.folio || pre.bruto?.folio || '';
  const ligaH = ligas.length && !esReembolso(pre) && !esLiquidacion(pre) ? `<label>${tr('Counts toward a booking', 'Cuenta para una reserva')}<select name="liga"><option value="">${tr('Not linked', 'Sin ligar')}</option>${ligas.map(l => `<option value="${esc(l[0])}" ${sel(l[0] === ligaIni)}>${esc(l[1])}</option>`).join('')}</select><small class="tenue">${tr('Link it to a hotel or a transfer so the trip total counts it once. Nothing is linked on its own.', 'Ligarlo a un hotel o a un traslado hace que el total del viaje lo cuente una vez. Nada se liga solo.')}</small></label>` : '';
  dialogo(`<h3>${ed ? tr('Edit payment', 'Editar pago') : pre.monto ? tr('Check the receipt', 'Revisa el ticket') : tr('Add a payment', 'Agregar un pago')}</h3>
    ${pre.leido ? `<p class="gt-borrador" role="status">${tr('This is a draft read from the photo. Nothing is saved until you tap Save. Check each field.', 'Este es un borrador leído de la foto. No se guarda nada hasta que toques Guardar. Revisa cada dato.')}</p>
    <p class="gt-porque tenue" id="gt-porque">${tr('Why these choices: you uploaded the receipt, so it shows you as the payer; the photo doesn\'t say whose it is, so it starts split evenly. Change either below.', 'Por qué estas opciones: subiste el recibo tú, así que figuras como quien pagó; la foto no dice de quién es, así que parte a partes iguales. Cámbialo abajo si no es así.')}</p>` : ''}
    <div class="dos"><label>${tr('Amount', 'Monto')}<input name="monto" type="number" step="0.01" min="0.01" max="${MONTO_MAX}" inputmode="decimal" required value="${esc(pre.monto || '')}">${duda(pre, 'monto')}</label><label>${tr('Currency', 'Moneda')}<select name="moneda"${pre.leido && !pre.moneda ? ' required' : ''}>${pre.leido && !pre.moneda ? `<option value="" selected disabled>${tr('Choose', 'Elige')}</option>` : ''}${PAQUETE.dinero.captura.map(m => `<option ${pre.moneda === m ? 'selected' : ''}>${m}</option>`).join('')}</select>${duda(pre, 'moneda')}</label></div>
    <label>${tr('Where', 'Dónde')}<input name="comercio" placeholder="${tr(...PAQUETE.txt.ej_comercio)}" value="${esc(pre.comercio || '')}">${duda(pre, 'comercio')}</label>
    ${folioIni || pre.leido ? `<label>${tr('Receipt number (optional)', 'Número del ticket (opcional)')}<input name="folio" maxlength="40" value="${esc(folioIni)}"></label>` : ''}
    ${PAQUETE.sencilla ? '' : ligaH}
    <div class="dos"><label>${tr('Date of the payment', 'Fecha del pago')}<input name="fecha" type="date" value="${esc(fIni)}" required>${duda(pre, 'fecha')}</label>${cat ? `<label>${tr('Category', 'Categoría')}<select name="categoria"><option value="">${tr('No category', 'Sin categoría')}</option>${CATEGORIAS().map(c => `<option value="${c[0]}" ${sel(pre.categoria === c[0])}>${c[1]}</option>`).join('')}</select></label>` : ''}</div>
    <div class="dos"><label>${tr('Who paid', 'Quién pagó')}<select name="pagado_por"><option value="${YO}" ${sel(pre.pagado_por === YO)}>${tr('Me', 'Yo')}</option><option value="${OTRO()}" ${sel(pre.pagado_por === OTRO())}>${nombre(OTRO())}</option></select></label>
    <label>${tr('Whose is it', 'De quién es')}<select name="reparto">${ed && !pre.reparto ? `<option value="" selected>${tr('Not split yet', 'Sin repartir')}</option>` : ''}<option value="mitad" ${sel(pre.reparto === 'mitad')}>${tr('Split evenly', 'A partes iguales')}</option><option value="${YO}" ${sel(pre.reparto === YO)}>${tr('Mine', 'Mío')}</option><option value="${OTRO()}" ${sel(pre.reparto === OTRO())}>${tr(Nombre(OTRO()) + '\'s', 'De ' + nombre(OTRO()))}</option></select></label></div>
    <label class="chk"><input type="checkbox" name="previo" aria-describedby="previo-ayuda" ${pre.previo ? 'checked' : ''}> ${tr('Paid before the trip', 'Pagado antes del viaje')}</label>
    <small class="tenue gt-ayuda" id="previo-ayuda">${tr('It still counts in the balance and in the trip total. Use it for what you paid before leaving, like flights or a hotel deposit.', 'Sigue contando en el saldo y en el total del viaje. Úsalo para lo que pagaste antes de salir, como vuelos o el anticipo de un hotel.')}</small>${PAQUETE.sencilla ? ligaH : ''}`,
    async f => { // el formulario espera a que el pago quede a salvo (cola o servidor); «guardado» solo se dice cuando llegó de verdad
      if (errorMonto(f.monto, f.moneda) || !f.moneda) return null; // validación también al guardar
      const cambioFecha = !!f.fecha && f.fecha !== fIni;
      // [v53, FIN-01] Un pago con reembolsos no puede bajar de lo ya devuelto ni cambiar de moneda: los reembolsos siguen a su original en reparto, pagador y categoría, pero su importe está en la moneda del original.
      if (ed) { const eb = errorEdicionPago(pre, { monto: +f.monto, moneda: f.moneda }, E.pagos); if (eb) return { aviso: eb.codigo === 'moneda_con_reembolsos' ? tr('This payment has refunds, so its currency can\'t change. Remove the refunds first.', 'Este pago tiene reembolsos, así que no se puede cambiar su moneda. Quita primero los reembolsos.') : tr(`${dinero(eb.devuelto, pre.moneda)} of this payment was already refunded, so the amount can\'t be lower than that. Remove a refund first.`, `Ya se reembolsaron ${dinero(eb.devuelto, pre.moneda)} de este pago, así que el importe no puede ser menor. Quita antes un reembolso.`) }; }
      // [v53, ARQ-03] El valor en euros sale de la tasa del día del pago con la regla del servidor (o de la guardada si cumple esa regla); solo se recalcula si cambió el monto o la moneda.
      const cambio = ed && (+f.monto !== +pre.monto || f.moneda !== pre.moneda || (pre.monto_eur == null && !conversionPendiente(pre))); // también fija el tipo de cambio de un pago que nunca lo tuvo
      let r = f.moneda === BASE ? 1 : null, fxBruto = {};
      if (f.moneda !== BASE && (!ed || cambio)) {
        const mismaTasa = ed && f.moneda === pre.moneda && +pre.tc_eur > 0, conRef = ed && vivos(E.pagos).some(x => reembolsaDe(x) === pre.id);
        const conservar = () => { r = +pre.tc_eur; fxBruto = pre.bruto?.tc_fecha ? { tc_fecha: pre.bruto.tc_fecha, ...(pre.bruto.tc_fuente ? { tc_fuente: pre.bruto.tc_fuente } : {}) } : {}; }; // la tasa queda fijada por pago: si solo cambió el importe (o hay reembolsos) se conserva
        if (mismaTasa && (conRef || !cambioFecha)) conservar();
        else { const c = await cotizaCliente(f.moneda, f.fecha || fIni); if (c) { r = c.tc; fxBruto = { tc_fecha: c.fecha, tc_fuente: c.fuente || 'bce' }; } else if (mismaTasa) conservar(); }
      }
      const eurDe = m => r ? aCentavosEur(m, r) / 100 : null;
      if (f.moneda !== BASE && r && eurDe(+f.monto) === 0) return { aviso: tr(`That amount is worth less than ${PAQUETE.dinero.centavo[0]}. Check it.`, `Ese importe vale menos de ${PAQUETE.dinero.centavo[1]}. Revísalo.`) };
      const folioN = String(f.folio ?? '').trim() || null, hayLiga = f.liga !== undefined, hotelId = hayLiga ? (String(f.liga).startsWith('h:') ? String(f.liga).slice(2) : null) : (pre.hotel_id ?? null), trasId = hayLiga && String(f.liga).startsWith('t:') ? String(f.liga).slice(2) : null;
      if (ed && cambioFecha) { const av = avisoFecha(f.fecha, fechaFueraDeViaje(f.fecha, E.viaje?.[0], E.pagos, hoyLocal())); if (av && avisadoF !== av) { avisadoF = av; return { aviso: av }; } }
      if (ed) { // corregir un pago: solo se recalcula su valor en euros si cambió el monto o la moneda; origen y ciudad no se tocan; la fecha solo si la cambiaste
        const bb = { ...(pre.bruto || {}), ...(cambio ? fxBruto : {}) }; if (folioN) bb.folio = folioN; else delete bb.folio; if (hayLiga) { if (hotelId) bb.hotel_id = hotelId; else delete bb.hotel_id; if (trasId) bb.traslado_id = trasId; else delete bb.traslado_id; }
        const cambioBruto = JSON.stringify(bb) !== JSON.stringify(pre.bruto || {}), res = await escribe('pagos', { id: pre.id, monto: +f.monto, moneda: f.moneda, comercio: f.comercio.trim() || null, pagado_por: f.pagado_por, reparto: f.reparto || null, previo: !!f.previo, ...(cambio ? { monto_eur: eurDe(+f.monto), tc_eur: r || null } : {}), ...(cambioBruto ? { bruto: Object.keys(bb).length ? bb : null } : {}), ...(cambioFecha ? { fecha: fechaISO(f.fecha) } : {}), ...(cat ? { categoria: f.categoria || null } : {}) });
        if (res) guardado(res, tr('Payment updated.', 'Pago actualizado.'));
        return res;
      }
      // [ola 3, G45-02] Fecha lejos del viaje (un recibo de 2004, por ejemplo): se muestra la fecha y se pide confirmarla; el segundo toque guarda
      const fueraF = fechaFueraDeViaje(f.fecha || fIni, E.viaje?.[0], E.pagos, hoyLocal());
      const avF = avisoFecha(f.fecha || fIni, fueraF); if (avF && avisadoF !== avF) { avisadoF = avF; return { aviso: avF }; }
      // [ola 3, LED-276] Posible duplicado (misma imagen, mismo contenido u otro origen): se enseñan los dos lado a lado ANTES de guardar; nunca se descarta ni se guarda en silencio
      const fuenteN = pre.monto || pre.leido ? 'ticket' : 'manual', fechaN = f.fecha || fIni;
      const dup = duplicadoDe({ monto: +f.monto, moneda: f.moneda, comercio: f.comercio.trim(), fecha: fechaN, folio: folioN, huella: pre.huella || null, fuente: fuenteN }, E.pagos);
      if (dup) { const decide = await decidirDuplicado(dup, { monto: +f.monto, moneda: f.moneda, comercio: f.comercio.trim(), fecha: fechaN, pagado_por: f.pagado_por, fuente: fuenteN });
        if (decide === 'cancelado') return { aviso: tr('Nothing was saved. Check it again or cancel.', 'No se guardó nada. Revísalo otra vez o cancela.') };
        if (!decide) { toast(tr('Kept the payment you already had. Nothing new was saved.', 'Se conservó el pago que ya tenías. No se guardó nada nuevo.')); return [dup.existente]; } }
      const { fecha: _f, categoria: _c, folio: _fo, liga: _li, ...resto } = f;
      const res = await escribe('pagos', { ...resto, ...(pre.plan_id ? { plan_id: pre.plan_id } : {}), monto: +f.monto, monto_eur: eurDe(+f.monto), tc_eur: r || null, previo: !!f.previo, fuente: fuenteN, ...(pre.huella ? { huella: huellaLibre(pre.huella, E.pagos) } : {}), ...(folioN || hotelId || trasId || Object.keys(fxBruto).length ? { bruto: { ...(folioN ? { folio: folioN } : {}), ...(hotelId ? { hotel_id: String(hotelId) } : {}), ...(trasId ? { traslado_id: trasId } : {}), ...fxBruto } } : {}), ciudad: cambioFecha ? ciudadDeFecha(f.fecha) : CIUDAD[DIA], fecha: f.fecha && (cambioFecha || !pre.fecha || String(pre.fecha).length === 10) ? fechaISO(f.fecha) : (pre.fecha || new Date().toISOString()), ...(cat ? { categoria: f.categoria || null } : {}) });
      if (res) guardado(res, tr('Payment saved.', 'Pago guardado.'));
      return res;
    },
    ed ? () => { borrarSuave('pagos', pre.id); toast(tr('Payment removed.', 'Pago quitado.'), () => escribe('pagos', { id: pre.id, borrado: null })); } : null);
  const im = $('#dlg-f [name=monto]'); // el importe se valida al capturar (mensaje propio del campo)
  const mo = $('#dlg-f [name=moneda]');
  if (im) { const v = () => { const m = mo?.value; if (sinCentavos(m)) im.step = im.min = '1'; else { im.step = im.min = '0.01'; } im.setCustomValidity(errorMonto(im.value, m)); }; im.addEventListener('input', v); mo?.addEventListener('change', v); v(); }
}
// [r9, S02.2] Liquidar: quien debe le paga a la otra persona. Se guarda como una fila de tipo liquidación (bruto.tipo): mueve el saldo, no es gasto.
function formLiquidar(monto, meDeben) {
  const pagador = meDeben ? OTRO() : YO, recibe = meDeben ? YO : OTRO();
  dialogo(`<h3>${tr('Settle up', 'Liquidar')}</h3><p>${meDeben ? tr(`${Nombre(OTRO())} pays you`, `${Nombre(OTRO())} te paga`) : tr(`You pay ${nombre(OTRO())}`, `Le pagas a ${nombre(OTRO())}`)}. ${tr('This is not spending: it only brings the balance down.', 'Esto no es un gasto: solo baja el saldo.')}</p>
    <div class="dos"><label>${tr(`Amount (${BASE})`, `Monto (${BASE})`)}<input name="monto" type="number" step="0.01" min="0.01" inputmode="decimal" required value="${monto}"></label><label>${tr('Date', 'Fecha')}<input name="fecha" type="date" value="${esc(hoyLocal())}" required></label></div>`,
    async f => {
      const m = +f.monto; if (!(m > 0) || m > monto + 0.005) return { aviso: tr(`Enter an amount between 0.01 and ${monto}.`, `Escribe un importe entre 0,01 y ${monto}.`) };
      const res = await escribe('pagos', { monto: m, moneda: BASE, monto_eur: m, tc_eur: 1, pagado_por: pagador, reparto: recibe, fecha: fechaISO(f.fecha), fuente: 'manual', previo: false, bruto: { tipo: 'liquidacion' } });
      if (res) guardado(res, tr('Settled. It isn\'t counted as spending.', 'Liquidado. No cuenta como gasto.'));
      return res;
    }, null);
}
// [r9, S02.5] Reembolso: una devolución ligada al pago original (bruto.reembolsa). Importe positivo en la moneda del original; hereda pagador, reparto, categoría y tipo de cambio.
function formReembolso(o) {
  const tope = reembolsable(o, E.pagos), paso = sinCentavos(o.moneda) ? '1' : '0.01';
  if (!(tope > 0)) { toast(tr('Everything on this payment was already refunded.', 'Este pago ya se reembolsó por completo.')); return; }
  dialogo(`<h3>${tr('Record a refund', 'Registrar un reembolso')}</h3><p>${tr(`Returns money from ${dinero(o.monto, o.moneda)}${o.comercio ? ' at ' + esc(o.comercio) : ''}. It lowers spending and the balance.`, `Devuelve dinero de ${dinero(o.monto, o.moneda)}${o.comercio ? ' en ' + esc(o.comercio) : ''}. Baja el gasto y el saldo.`)}</p>
    <div class="dos"><label>${tr('Amount returned', 'Importe devuelto')} (${esc(o.moneda)})<input name="monto" type="number" step="${paso}" min="${paso}" inputmode="decimal" required value="${tope}"></label><label>${tr('Date', 'Fecha')}<input name="fecha" type="date" value="${esc(hoyLocal())}" required></label></div>`,
    async f => {
      const m = +f.monto; if (sinCentavos(o.moneda) && !Number.isInteger(m)) return { aviso: errorMonto(f.monto, o.moneda) };
      if (!(m > 0) || m > tope + 0.005) return { aviso: tr(`Enter an amount between 0.01 and ${tope}.`, `Escribe un importe entre 0,01 y ${tope}.`) };
      const eur = o.monto_eur != null && !isNaN(+o.monto_eur) ? (m === +o.monto ? +o.monto_eur : aCentavosEur(m * +o.monto_eur, +o.monto) / 100) : null;
      const res = await escribe('pagos', { monto: m, moneda: o.moneda, monto_eur: eur, tc_eur: o.tc_eur ?? null, pagado_por: o.pagado_por, reparto: o.reparto || null, comercio: o.comercio || null, fecha: fechaISO(f.fecha), fuente: 'manual', previo: !!o.previo, ciudad: o.ciudad || null, ...(hayCategoria(o) ? { categoria: o.categoria || null } : {}), bruto: { ...(o.bruto?.tc_fecha ? { tc_fecha: o.bruto.tc_fecha, tc_fuente: o.bruto.tc_fuente } : {}), reembolsa: o.id } });
      if (res) guardado(res, tr('Refund saved.', 'Reembolso guardado.'));
      return res;
    }, null);
}
async function leerTicket(file) {
  const huella = /^image\//i.test(file?.type || '') ? await huellaBytes(await file.arrayBuffer()).catch(() => null) : null; // [ola 3, LED-276] la misma foto da la misma huella: se compara al guardar
  if (ASIS_OFF) { toast(tr('Reading receipts isn\'t available right now. Enter it by hand.', 'Por ahora no se pueden leer tickets. Escríbelo a mano.')); return formPago({ huella }); } // sin lector, la captura sigue: se escribe a mano
  // LED-191: solo fotos, y de un tamaño razonable (la foto se reduce a 1400 px antes de enviarse; el servidor acepta hasta ~6 MB).
  if (!/^image\//i.test(file?.type || '')) { toast(tr('That file isn\'t a photo. Choose a photo of the receipt.', 'Ese archivo no es una foto. Elige una foto del ticket.')); return; }
  if (file.size > 25e6) { toast(tr('That photo is too large (over 25 MB). Take it again or enter the receipt by hand.', 'Esa foto es demasiado grande (más de 25 MB). Tómala otra vez o escribe el ticket a mano.')); return; }
  if (!sb && DEMO) return formPago({ huella, monto: 23.4, moneda: BASE, comercio: null, fecha: null, confianza: { monto: 'baja', moneda: 'alta', comercio: 'baja', fecha: 'baja' }, leido: true }); // la demo no tiene servidor: borrador de ejemplo (datos inventados) para ver cómo se revisa un recibo
  if (!sb) { toast(tr('Reading receipts isn\'t available right now. Enter it by hand.', 'Por ahora no se pueden leer tickets. Escríbelo a mano.')); return formPago({ huella }); }
  toast(tr('Reading the receipt…', 'Leyendo el ticket…'));
  try {
    const img = await reducir(file, 1400);
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/agente/ticket`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ imagen: img }) });
    const j = await r.json(); if (j?.disponible === false) { toast(tr('Reading receipts isn\'t available right now. Enter it by hand.', 'Por ahora no se pueden leer tickets. Escríbelo a mano.')); return formPago({ huella }); } if (!r.ok) throw new Error(j.error || r.status); // el lector apagado no apaga la captura (A04)
    // [ola 3] No es un recibo o no se pudo leer nada: se dice y NO se abre un borrador (no se crea ningún gasto)
    if (j.es_recibo === false) { toast(tr('That photo doesn\'t look like a receipt. Nothing was saved. Take a photo of the receipt or enter it by hand.', 'Esa foto no parece un ticket. No se guardó nada. Toma una foto del ticket o escríbelo a mano.')); return; }
    if (j.legible === false || (j.monto == null && !j.comercio && !j.fecha)) { toast(tr('I couldn\'t read that receipt. Nothing was saved. Take a clearer photo or enter it by hand.', 'No pude leer ese ticket. No se guardó nada. Toma una foto más clara o escríbelo a mano.')); return; }
    formPago({ ...j, huella, leido: true }); // borrador editable: nada se guarda hasta tocar Guardar
  } catch (e) { toast(tr('I couldn\'t read the receipt. Enter it by hand.', 'No pude leer el ticket. Escríbelo a mano.')); formPago({ huella }); }
}
function reducir(file, lado) {
  return new Promise((ok, mal) => { const i = new Image(); i.onload = () => { const k = Math.min(1, lado / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .85).split(',')[1]); }; i.onerror = mal; i.src = URL.createObjectURL(file); });
}

// Transporte por ciudad. Lo de la fuente oficial va tal cual; lo «no oficial» o «no verificado» lleva una marca aparte.
// Los textos largos del archivo están en español: en inglés se usa este resumen escrito a mano (EN_T) para no mezclar idiomas.
const enT = t => REEMP.reduce((x, [a, b]) => x.split(a).join(b), String(t).replace(/Estaci[oó]n ([A-ZÁÉÍÓÚ][A-Za-záéíóú]+)/g, '$1 Station')); // Ola 2 (B21): «Estación Tiburtina» → «Tiburtina Station», no «Station Tiburtina»
// Nombres de operadores y apps que en los datos vienen solo en español: en inglés se dicen en inglés (lo que no está aquí se deja tal cual).
const opT = (x, es) => es ? x : (EN_OP[x] || x);
const noOf = t => /no oficial|no verificado/i.test(t || '');
const marcaNo = t => noOf(t) ? ` <span class="chip noof">${tr('Unofficial', 'No oficial')}</span>` : '';
const enlace = (u, t) => urlHttp(u) ? `<a class="liga" href="${esc(urlHttp(u))}" target="_blank" rel="noopener">${t}</a>` : '';
// Vigencia propia de cada tarifa: 'vigente_desde' (fecha), 'tarifa_vigencia' (año) o 'sin fecha'. La fecha 'verificado' solo dice cuándo se leyó la página.
const vigT = b => { if (b?.vigente_desde) { const f = new Date(b.vigente_desde + 'T12:00:00'), x = f.toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }); return tr('from ' + x, 'desde ' + x); }
  if (b?.tarifa_vigencia === 'sin fecha') return tr('no date on the page', 'sin fecha en la página'); if (b?.tarifa_vigencia) return tr(`${b.tarifa_vigencia} fare`, `tarifa ${b.tarifa_vigencia}`); return ''; };
const vigH = (b, pre = '') => vigT(b) ? ` <span class="vig">${esc(pre + vigT(b))}</span>` : '';
// R9 (Q08, C05.2): cada tarifa dice cuánto cuesta, para quién vale, por qué unidad y desde cuándo rige o cuándo se leyó.
// Sin confirmar: no se pinta como cifra firme; se dice y se da la salida (la fuente oficial va en la fila de al lado).
const fechaTarifa = iso => { const f = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? new Date(iso + 'T12:00:00') : null; return f ? f.toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
// R5-6: un número italiano se marca con +39 y conserva su 0 inicial (así funciona también desde una línea extranjera). Los cortos (112, 118) van tal cual.
const telLocal = t => { const n = String(t).replace(/[^\d+]/g, ''); return n.startsWith('+') || n.length <= PAQUETE.telefono.corto ? n : PAQUETE.telefono.prefijo + n; };
const textoTelLocal = t => telLocal(t).startsWith(PAQUETE.telefono.prefijo) && !String(t).trim().startsWith('+') ? PAQUETE.telefono.prefijo + ' ' + String(t).trim() : String(t).trim();
// Los textos del archivo traen «1.50 EUR»; en pantalla van como el resto de la app («1.50 €» en español, «€1.50» en inglés).
const eurosTexto = h => h.replace(/(\d+(?:\.\d{1,2})?) EUR\b/g, (_, n) => dinero(+n));
const emergenciasHTML = () => { const M = PAQUETE.emergencias; return M.numeros.map(([n, t], i) => `<div class="mv-emergencia" role="note"><a href="tel:${n}" aria-label="${tr(`Call ${n}`, `Llamar al ${n}`)}">${n}</a><p>${i ? '' : `<b>${tr(...M.titulo)}</b> `}<span>${tr(...t)}${i < M.numeros.length - 1 ? '' : ` ${enlace(M.fuente, tr('Source', 'Fuente') + `<span class="sr"> ${tr(...M.fuente_de)}</span>`)}`}</span></p></div>`).join(''); };
function tarifaLinea(b, es, leida) {
  const L = o => o ? (es ? o.es : o.en) || '' : '', sin = b.estado === 'sin_confirmar', p = [];
  if (sin) p.push(`<span class="chip mal">${tr('Unconfirmed', 'Sin confirmar')}</span>`);
  if (sin && b.eur != null) p.push(tr(`last figure read ${dinero(b.eur)}`, `última cifra leída ${dinero(b.eur)}`));
  else if (!sin && b.eur != null) p.push(`<b>${dinero(b.eur)}</b>`);
  if (L(b.unidad)) p.push(esc(L(b.unidad)));
  if (L(b.para)) p.push(`<span class="mv-para${b.solo_titulares ? ' no' : ''}">${esc(L(b.para))}</span>`);
  const v = vigT(b), lee = fechaTarifa(b.intento || leida);
  p.push(`<span class="vig">${tr('In force: ', 'Vigencia: ')}${esc(v || tr('no data', 'sin dato'))}${lee ? tr(sin ? '; tried ' : '; read ', sin ? '; intento ' : '; consultada ') + esc(lee) : ''}</span>`);
  if (sin && L(b.motivo)) p.push(esc(L(b.motivo)));
  return p.join(' · ');
}
// Guía breve de una ciudad: lo que hay que hacer para moverse, una acción por renglón. El detalle va plegado debajo.
function fBreve(c, d, es, aqui, detalle) {
  const L = o => o ? (es ? o.es : o.en) || '' : '';
  const filas = (d.breve || []).map(r => `<p class="mv-fila"><span><b>${esc(L(r.k))}</b> ${esc(L(r))}${r.no_oficial ? ` <span class="chip noof">${tr('Unofficial', 'No oficial')}</span>` : ''}</span>${enlace(r.url, esc(L(r.accion)))}</p>`).join('');
  return `<details class="mv-ciudad${c === aqui ? ' hoy' : ''}" ${c === aqui ? 'open' : ''}><summary><span class="mv-nom">${esc(ciu(c))}${c === aqui ? ` <span class="chip ok">${tr('Today', 'Hoy')}</span>` : ''}</span> <span class="mv-gist">${esc(L(d.resumen))}</span></summary>${filas}${detalle}</details>`;
}
// Ciudades que solo traen guía de cómo llegar y moverse (sin aeropuerto ni taxi).
function fGuia(c, d, es, aqui, revT) {
  const g = d.guia || {}, L = o => es ? o.es : o.en, fu = o => o.fuente ? ' ' + enlace(o.fuente, tr('Source', 'Fuente')) : '';
  const uno = o => o ? esc(L(o)) + fu(o) : '';
  const lista = a => !a?.length ? '' : a.length === 1 ? uno(a[0]) : `<ul>${a.map(o => `<li>${uno(o)}</li>`).join('')}</ul>`;
  const p = g.precio ? esc(L(g.precio)) + ' ' + tarifaLinea(g.precio, es, d.verificado || TRANS.verificado) + fu(g.precio) : '';
  const fl = (k, v) => v ? `<div class="tr-fila"><small>${k}</small><div>${v}</div></div>` : '';
  return `<details class="avanzado transp"><summary>${tr('Details: ', 'Detalle: ')}${esc(ciu(c))}</summary><p class="tenue mv-rev">${revT(d)}</p>
    ${fl(tr('Getting there', 'Cómo llegar'), lista(g.llegar))}${fl(tr('Fare', 'Precio'), p)}${fl(tr('Buy and pay', 'Comprar y pagar'), uno(g.compra))}${fl(tr('Validate', 'Validar'), uno(g.validar))}${fl(tr('Getting around', 'Dentro'), uno(g.dentro))}
  </details>`;
}
function fEntreCiudades(es) {
  const T = TRANS?.tiempos?.tramos?.filter(t => t.recomendacion); if (!T?.length) return '';
  const nom = t => { const m = String(t.tramo).match(/^(.+?) a (.+?)( \(regreso\))?$/); return m ? `${ciu(m[1])} → ${ciu(m[2])}${m[3] ? tr(' (back)', ' (regreso)') : ''}` : t.tramo; };
  return `<details class="avanzado transp"><summary>${tr('Between cities: what to take', 'Entre ciudades: qué tomar')}</summary><ul class="tr-entre">${T.map(t => `<li><b>${esc(nom(t))}</b>: ${esc(es ? t.recomendacion.es : t.recomendacion.en)}</li>`).join('')}</ul></details>`;
}
function fTransporte() {
  const C = TRANS?.ciudades;
  const titulo = '';
  if (!C) return titulo + emergenciasHTML() + `<p class="tenue">${tr('Loading the transport notes. If this stays empty, open the app once with a signal.', 'Cargando las notas de transporte. Si sigue vacío, abre la app una vez con señal.')}</p>`;
  const aqui = sinCargaDe('asistente:fecha').length ? null : C[CIUDAD[DIA]] ? CIUDAD[DIA] : CIUDAD_TAXI[CIUDAD[DIA]] || GUIA_ORDEN[0];
  const es = IDIOMA === 'es';
  // Fecha de revisión por ciudad (la propia de la ciudad si el dato la trae; si no, la general del archivo). Más de 60 días o sin fecha: «por revisar».
  const revT = d => { const v = String(d.verificado || TRANS.verificado || ''), f = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00') : null, ed = f ? (Date.now() - f) / 864e5 : null;
    return ed == null || ed > 60 ? ` <span class="chip mal mas-rev">${tr('To check before the trip', 'Por revisar antes del viaje')}</span>` : ` <span class="mas-n">${tr('Checked ', 'Revisado ')}${esc(f.toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }))}</span>`; };
  const fila = (k, v) => v ? `<div class="tr-fila"><small>${k}</small><div>${v}</div></div>` : '';
  const eur = n => dinero(n);
  const bloques = GUIA_ORDEN.filter(c => C[c]).map(c => {
    if (GUIA_CIUDADES.includes(c)) return fBreve(c, C[c], es, aqui, fGuia(c, C[c], es, aqui, revT));
    const d = C[c], tp = d.transporte_publico || {}, ae = d.aeropuerto || {}, tx = d.taxi || {}, en = EN_T[c] || {}, tm = tx.tarifa_taximetro || {};
    const base = taxiBase(c);
    const boletos = (tp.boletos || []).map((b, i) => `<li>${esc(es ? b.tipo : b.en || en.boletos?.[i] || '')}: ${b.eur != null || b.estado === 'sin_confirmar' ? tarifaLinea(b, es, d.verificado || TRANS.verificado) : `<span class="chip mal">${tr('Unconfirmed', 'Sin confirmar')}</span>`}</li>`).join('');
    const fijas = Object.entries(tx.tarifas_fijas_eur || {}).map(([k, v]) => `<li>${esc(es ? k : enT(k))}: <b>${typeof v === 'number' ? eur(v) : esc(es ? v : enT(String(v)))}</b>${marcaNo(k + ' ' + v)}</li>`).join('');
    const apps = (tx.apps || []).map(a => `${esc(opT(a.nombre, es))}${noOf(a.nota) ? marcaNo(a.nota) : urlHttp(a.fuente) ? ' (' + enlace(a.fuente, tr('official page', 'página oficial')) + ')' : ''}`).join('; ');
    const rt = tx.radiotaxi || {}, tels = rt.telefonos || (rt.telefono ? [rt.telefono] : []);
    const telH = tels.map(t => noOf(t) ? tr('number not found', 'sin número oficial') + marcaNo(t) : `<a href="tel:${esc(telLocal(t))}">${esc(textoTelLocal(t))}</a>`).join(', ');
    const avisos = es ? [...(tp.boletos || []).map(b => b.nota), tm.nota, rt.nota, tx.vigencia && 'Vigencia: ' + tx.vigencia].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i) : en.avisos || [];
    const aviso = noOf(tm.estado) || noOf(tx.vigencia);
    const ficha = `<details class="avanzado transp"><summary>${tr('Details: ', 'Detalle: ')}${esc(ciu(c))}</summary><p class="tenue mv-rev">${revT(d)}</p>
      <h3>${tr('Public transport', 'Transporte público')}</h3>
      ${fila(tr('Operator', 'Operador'), esc(opT(tp.operador || '', es)))}${fila('App', noOf(tp.app) ? tr('No official app found', 'Sin app oficial') + marcaNo(tp.app) : esc(tp.app || ''))}
      ${fila(tr('Paying', 'Pago'), esc(es ? tp.pago : en.pago) + marcaNo(tp.pago))}
      ${boletos ? fila(tr('Tickets', 'Boletos'), `<ul>${boletos}</ul>`) : ''}
      ${fila(tr('Buy (official)', 'Compra oficial'), enlace(tp.compra_oficial, tr('Official site', 'Sitio oficial')))}
      <h3>${tr('From the airport', 'Desde el aeropuerto')}</h3>
      ${fila(esc(ae.nombre || ''), esc(es ? [ae.tren, ae.nota].filter(Boolean).join('. ') : en.aero) + marcaNo(ae.tren) + (ae.compra_oficial ? ' ' + enlace(ae.compra_oficial, tr('Official site', 'Sitio oficial')) : ''))}
      <h3>Taxi</h3>
      ${base ? fila(tr('Official meter', 'Taxímetro oficial'), tr(`Starts at ${eur(base.s)}, minimum ride ${eur(base.min)}, about ${eur(Math.round(base.km * 100) / 100)} per km.`, `Arranca en ${eur(base.s)}, corrida mínima ${eur(base.min)}, unos ${eur(Math.round(base.km * 100) / 100)} por km.`)) : fila(tr('Official meter', 'Taxímetro oficial'), tr('Not verified', 'No verificado') + marcaNo('no verificado'))}
      ${fijas ? fila(tr('Fixed fares', 'Tarifas fijas'), `<span class="mv-para">${tr('Any passenger; the price is per ride, per vehicle.', 'Cualquier pasajero; el precio es por viaje, por vehículo.')}</span>${vigH(tx, tr(' Table ', ' Tabla ')) || ` <span class="vig">${tr('Table: validity not verified.', 'Tabla: vigencia no verificada.')}</span>`}<ul>${fijas}</ul>`) : ''}
      ${fila(tr('Apps', 'Apps'), apps)}${fila(tr('Radio taxi', 'Radiotaxi'), telH)}
      ${fila('Uber', esc(es ? tx.uber?.nota : en.uber) + marcaNo(tx.uber?.funciona))}
      ${fila(tr('Official source', 'Fuente oficial'), [enlace(tx.fuente, tr('Fare table', 'Tabla de tarifas')), enlace(tx.fuente_aeropuerto, tr('Airport taxi', 'Taxi del aeropuerto'))].filter(Boolean).join(' · '))}
      ${avisos.length ? `<h3>${tr('Notices', 'Avisos')}${aviso ? marcaNo('no verificado') : ''}</h3><ul class="tr-avisos">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    </details>`;
    let k = 0; // el aviso «No oficial» se dice una vez por ciudad; los demás quedan como marca corta
    return fBreve(c, d, es, aqui, ficha.replace(/ <span class="chip noof">[^<]*<\/span>/g, m => k++ ? ` <span class="noof-m" role="img" aria-label="${tr('Unofficial', 'No oficial')}">${tr('unofficial', 'no oficial')}</span>` : m));
  }).join('');
  // Fechas de lectura: las de todo el archivo, las de cada ciudad y las de cada intento. El encabezado dice el rango real, para que no contradiga las filas.
  const leidas = [...new Set((JSON.stringify(TRANS).match(/"(?:verificado|intento)":"\d{4}-\d{2}-\d{2}"/g) || []).map(x => x.slice(-11, -1)))].sort();
  const verif = leidas.at(-1) || String(TRANS.verificado || ''), dv = /^\d{4}-\d{2}-\d{2}$/.test(verif) ? new Date(verif + 'T12:00:00') : null, d0 = leidas.length > 1 ? new Date(leidas[0] + 'T12:00:00') : null;
  const fechaDato = dv ? (d0 ? d0.toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }) + tr(' to ', ' al ') : '') + dv.toLocaleDateString(LOC(), { day: 'numeric', month: 'long', year: 'numeric' }) : verif, edad = dv ? Math.max(0, Math.floor((Date.now() - dv) / 864e5)) : null;
  const sinPropias = Object.entries(CIUDAD_TAXI).filter(([k, v]) => k !== v && !C[k]).map(([k, v]) => [ciu(k), ciu(v)]), faltan = [...new Set(Object.values(CIUDAD))].filter(c => c && !(c in CIUDAD_TAXI)).map(c => ciu(c));
  const nota = `<p class="tenue tr-fecha">${tr(`Pages read on ${fechaDato}${edad != null && !(edad === 0 && d0) ? (edad === 0 ? ' (today)' : ` (${edad} ${edad === 1 ? 'day' : 'days'} ago)`) : ''}. Each fare shows who it is for and its validity in the details. Fares are not live prices. Unconfirmed or unofficial: check before you travel.${edad > 60 ? ' It may be out of date.' : ''}`, `Páginas leídas ${d0 ? 'del ' : 'el '}${fechaDato}${edad != null && !(edad === 0 && d0) ? (edad === 0 ? ' (hoy)' : ` (hace ${edad} ${edad === 1 ? 'día' : 'días'})`) : ''}. Cada tarifa dice para quién es y su vigencia en el detalle. Las tarifas no son precios en vivo. Sin confirmar o no oficial: confirma antes de viajar.${edad > 60 ? ' Pueden haber cambiado.' : ''}`)}</p>`;
  const falta = sinPropias.length || faltan.length ? `<p class="tenue tr-faltan">${tr('No notes of their own for', 'Sin notas propias para')} ${[...sinPropias.map(([a, b]) => tr(`${a} (see ${b})`, `${a} (ver ${b})`)), ...faltan].join(', ')}${tr('. Fares there are not listed.', '. No hay tarifas listadas ahí.')}</p>` : '';
  return titulo + emergenciasHTML() + eurosTexto(nota + falta + bloques + fEntreCiudades(es));
}

// Conexiones: credenciales por alcance, solo por RPC. El secreto recién emitido vive en CRED.nuevo (memoria) hasta repintar Más.
async function cargarCredenciales() {
  const c = sb || SBDEMO; if (!c) { CRED.lista = []; CRED.estado = null; return; }
  if (!navigator.onLine && sb) { CRED.estado = 'sin_red'; return; }
  // C45-03: la lectura siempre termina en un estado claro: lista (también vacía), sin señal o error con reintento; nunca «Cargando…» para siempre.
  const { data, error } = await Promise.race([c.rpc('mis_credenciales').then(x => x, e => ({ error: e })), new Promise(ok => setTimeout(ok, 12000, { error: { name: 'AbortError', message: 'sin respuesta a tiempo' } }))]);
  CRED.lista = error ? null : (Array.isArray(data) ? data : []); CRED.estado = error ? (esErrorDeRed(error) ? 'sin_red' : 'error') : null;
}
function pintarConexiones() { const n = $('#conexiones'); if (n) n.innerHTML = conexionesHTML({ lista: CRED.lista || [], nuevo: CRED.nuevo, base: SUPABASE_URL || 'https://ejemplo.supabase.co', estado: CRED.lista ? CRED.estado : (CRED.estado || 'cargando'), prueba: CRED.prueba || '' }); }
async function reintentarCredenciales() { CRED.estado = 'cargando'; pintarConexiones(); await cargarCredenciales(); pintarConexiones(); }
// El secreto de una conexión nueva se muestra una sola vez: se quita de la memoria y del DOM (no solo se oculta) al cerrar el aviso, salir de la cuenta o cerrar sesión.
function olvidarSecreto() { CRED.nuevo = null; document.querySelectorAll('#conexiones .secreto').forEach(n => n.remove()); }
async function accionCredencial(acc, alcance) {
  if (acc === 'cerrar') { olvidarSecreto(); return pintarConexiones(); }
  if (acc === 'reintentar') return reintentarCredenciales();
  const c = sb || SBDEMO; if (!c) return;
  // Probar conexión: sin llamada nueva; se vuelve a leer la lista y se dice si la credencial de reservas ya se usó.
  if (acc === 'probar') { CRED.prueba = tr('Checking…', 'Revisando…'); pintarConexiones(); await cargarCredenciales(); CRED.prueba = CRED.lista ? pasoPrueba(CRED.lista) : (CRED.estado === 'sin_red' ? tr('Needs a connection to check.', 'Hace falta señal para probar.') : tr('Could not check. Try again.', 'No se pudo probar. Intenta de nuevo.')); return pintarConexiones(); }
  // LED-272: «Conectar» explica qué va a pasar y espera confirmación antes de emitir el secreto.
  if (acc === 'emitir') { const aviso = document.querySelector(`[data-cred="emitir"][data-alcance="${CSS.escape(alcance)}"]`)?.dataset.avisa; if (!(await confirmarApp(aviso || tr('A secret will be created. It is shown only once.', 'Se va a crear un secreto. Se muestra una sola vez.'), tr('Create secret', 'Crear secreto')))) return; }
  if (acc === 'revocar' && !(await confirmarApp(tr('Revoke this connection? Whatever uses it stops working.', '¿Revocar esta conexión? Lo que la use deja de funcionar.'), tr('Revoke', 'Revocar')))) return;
  const llamada = acc === 'emitir' ? c.rpc('emitir_credencial', { p_alcance: alcance }) : c.rpc('revocar_credencial', { p_alcance: alcance });
  const { data, error } = await llamada.then(x => x, e => ({ error: e }));
  if (error) return alerta(esErrorDeRed(error) ? tr('Needs a connection.', 'Hace falta señal.') : String(error.message || error));
  CRED.nuevo = acc === 'emitir' && typeof data === 'string' ? { alcance, secreto: data } : null;
  await cargarCredenciales(); pintarConexiones();
}
// Bandeja «Por confirmar» (public.por_confirmar, pendientes, en tiempo real): confirmar manda lo corregido en p_datos.
async function resolverBandeja(id, accion) {
  const x = (E.por_confirmar || []).find(r => String(r.id) === String(id)); if (!x) return;
  let p_datos = null;
  if (accion === 'confirmar') {
    const caja = document.querySelector(`[data-pc="${CSS.escape(String(id))}"]`), campos = {};
    caja?.querySelectorAll('input[name], select[name]').forEach(i => { campos[i.name] = i.value; });
    const r = datosDe(x, campos); if (r.error) return alerta(r.error); p_datos = r.datos;
  }
  const r = await rpcCola('resolver_por_confirmar', { p_id: x.id, p_decision: accion === 'confirmar' ? 'confirmar' : 'descartar', p_datos }, () => poner('por_confirmar', { ...x, estado: accion === 'confirmar' ? 'confirmado' : 'descartado' }));
  const yaEstaba = accion === 'confirmar' && r?.[0] === 'ya_existia'; // v53 r3a: el servidor cerró el pendiente porque la reserva ya estaba guardada
  guardado(r, yaEstaba ? tr('Already saved: nothing new was added.', 'Ya estaba guardada: no se creó otra.') : accion === 'confirmar' ? (x.tipo === 'cambio' ? tr('Done: the new time is in your trip.', 'Listo: la hora nueva ya está en tu viaje.') : tr('Confirmed. It is in your trip.', 'Confirmado. Ya está en tu viaje.')) : tr('Discarded.', 'Descartado.')); // con la cola activa la respuesta del servidor no llega aquí: el texto vale tanto si se creó como si ya estaba
}
// Pegar una confirmación (ola 5): se lee en el aparato con reglas (sin modelo, sin red, sin guardar el texto) y se abre el formulario de siempre
// ya llenado; guardar sigue siendo un toque de la persona. Lo que no se pudo leer queda en blanco y se nombra arriba del formulario.
function pegarConfirmacion() {
  const ta = $('#pegar-texto'), msg = $('#pegar-msg'); if (!ta) return;
  const ciudades = [...new Set([...Object.values(CIUDAD_NOCHE), ...Object.values(CIUDAD)].filter(Boolean))];
  const r = leerConfirmacion(ta.value, { anio: VIAJE.anio, mes: VIAJE.mes, ciudades, moneda: BASE });
  if (r.estado === 'no') { msg.textContent = tr('I could not read a booking in that text. Paste the whole confirmation, or add the booking by hand.', 'No pude leer una reserva en ese texto. Pega la confirmación completa, o agrégala a mano.'); return; }
  ta.value = ''; msg.textContent = ''; const d = $('#d-pegar'); if (d) d.open = false;
  if (r.tipo === 'hotel') formHotel(r.pre); else if (r.tipo === 'traslado') formTraslado(r.pre); else formPlan({ quien: 'ambos', ...r.pre });
  const EN_FALTA = { origen: 'origin', destino: 'destination', 'día': 'day', 'hora de salida': 'departure time', hora: 'time', nombre: 'name', ciudad: 'city', 'primera noche': 'first night', 'día de salida': 'check-out day', 'confirmación': 'confirmation code', boleto: 'ticket code', 'qué es': 'what it is', 'fecha dentro del viaje': 'a date within the trip' };
  const falta = r.faltan.length ? ' ' + tr('Not found, fill in: ', 'No encontré, complétalo: ') + r.faltan.map(x => tr(EN_FALTA[x] || x, x)).join(', ') + '.' : '';
  const tit = $('#dlg-f h3'); if (tit && r.tipo === 'hotel') tit.textContent = tr('Hotel from the pasted text', 'Hotel del texto pegado');
  tit?.insertAdjacentHTML('afterend', `<p class="tenue pegar-aviso" role="status">${esc(tr('This came from the text you pasted. Check it before saving.', 'Esto salió del texto que pegaste. Revísalo antes de guardar.') + falta)}</p>`);
}
// Copia el código de Apps Script ya armado con la liga y el secreto recién emitidos (el secreto solo está en memoria).
async function copiarCodigoCorreo(b) {
  const m = $('#codigo-msg'), n = CRED.nuevo; if (!n || n.alcance !== 'reservas') return;
  try { const cuerpo = (await import('./datos_publicos.js')).GMAIL_GS; if (!cuerpo || /^\s*</.test(cuerpo)) throw new Error('x'); await navigator.clipboard.writeText(codigoListo(ligaDe('reservas', n.secreto, SUPABASE_URL || 'https://ejemplo.supabase.co'), n.secreto, cuerpo)); b.textContent = tr('Copied', 'Copiado'); if (m) m.textContent = tr('Copied. Now go to step 2.', 'Copiado. Ahora ve al paso 2.'); }
  catch { if (m) m.textContent = tr('Could not copy the code. Check your connection and try again.', 'No se pudo copiar el código. Revisa tu conexión y vuelve a intentar.'); }
}
// Asesor de hoteles: candidatos = lugares tipo hotel (de Supabase); los carriles con los nombres de miembros.
function montarElegirHotel() {
  const c = $('#hoteles-eval'); if (!c) return;
  const ciudad = CIUDAD_NOCHE[DIA] || CIUDAD_NOCHE[PRIMERO()]; const r = ciudad ? rangoNoches(CIUDAD_NOCHE, ciudad, DIAS.find(d => CIUDAD_NOCHE[d] === ciudad) ?? DIA, ULTIMO()) : null;
  const hoteles = vivos(E.lugares).filter(l => l.tipo === 'hotel' && (!ciudad || String(l.ciudad || '').slice(0, 4) === ciudad.slice(0, 4))).map(aplanarHotel);
  try { montarHotelesEval(c, { hoteles, plan: vivos(E.plan).map(p => ({ ...p, quien: p.quien })), ciudad, noches: r ? Array.from({ length: r.hasta - r.desde }, (_, i) => r.desde + i) : undefined, nombres: { osv: nombre('osv'), lau: nombre('lau') },
      alElegir: h => elegirHotelDelAsesor(h, r) }); }
  catch { c.innerHTML = `<p class="vacio">${tr('No hotel candidates yet.', 'Todavía no hay hoteles candidatos.')}</p>`; }
}
// Del asesor a «ya reservé»: abre el formulario de hotel con lo que el asesor sabe (nombre, ciudad, dirección, noches, coordenadas); guardar no exige teclear nada.
function elegirHotelDelAsesor(h, r) {
  const pre = { ciudad: CIUDAD_NOCHE[r?.desde] || h.ciudad || CIUDAD_NOCHE[DIA], nombre: h.nombre || '', direccion: h.direccion || '', ...(r ? { desde: r.desde, hasta: r.hasta } : {}), ...(Number.isFinite(h.lat) && Number.isFinite(h.lng) ? { lat: h.lat, lng: h.lng } : {}) };
  formHotel(pre);
}
// Más: reservas, acuerdos, lo que conecta cada quien y su perfil
// Descarga local (JSON) de lo que la app ya tiene cargado. Nada sale a ningún servidor.
function exportarDatos() {
  const pf = miPerfil(), paq = paqueteDatos(E, { viajero: nombre(YO), idioma: IDIOMA, apariencia: { vista: pf.op_vista || null, estilo: pf.op_piel || null, moneda: pf.op_moneda || null }, viaje: { inicio: VIAJE?.inicio || null, fin: VIAJE?.fin || null } }, YO, IDIOMA === 'en');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(paq, null, 2)], { type: 'application/json' })); a.download = nombreArchivoDatos(); ENLACES_PROPIOS.add(a);
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(tr('Your data was saved as a file on this device.', 'Tus datos se guardaron como archivo en este dispositivo.'));
}
const MAS_ABRE = {}; // (ola 3) ya no hay secciones plegables en Viaje; se conserva por si un código viejo la consulta
// Cada sección de Más se pinta con su propia función (sin depender del orden de la pestaña): la ola 2 solo mueve las llamadas.
function masDatosPerfil() {
  const mio = E.perfil.find(p => p.rol === YO), suyo = E.perfil.find(p => p.rol === OTRO());
  const con = mio?.respuestas?.conecta || {}, conO = suyo?.respuestas?.conecta || {};
  const CONECTA = [['ubicacion', tr('My location', 'Mi ubicación'), tr(`${Nombre(OTRO())} sees where you are when you share it. It clears itself after 2 hours.`, `${Nombre(OTRO())} ve dónde estás cuando la compartes. Se borra sola a las 2 horas.`)], ['pagos', tr('My card payments', 'Mis pagos con tarjeta'), tr('If you set up bank-alert import, your payments go into Spending on their own. Only amount, currency and merchant.', 'Si configuras la importación de alertas de tu banco, tus pagos entran solos a Gastos. Solo monto, moneda y comercio.')]];
  return { mio, suyo, con, conO, CONECTA };
}
// Una fila por base del itinerario: sus fechas, las noches cubiertas y las dos acciones ya preconfiguradas con la ciudad y el primer hueco sin hotel.
function basesHotelesHtml() {
  const cob = coberturaActual(); if (!cob.bases.length) return '';
  const estado = { cubierta: [tr('Covered', 'Cubierta'), 'ok'], parcial: [tr('Partly covered', 'Cubierta en parte'), 'aviso'], sin_hotel: [tr('No hotel', 'Sin hotel'), 'mal'] };
  const altBase = ciudad => { const al = alternativasBase(ciudad); if (!al.length) return ''; const nom = al.slice(0, 3).map(l => esc(l.nombre)).join(', ') + (al.length > 3 ? tr(` and ${al.length - 3} more`, ` y ${al.length - 3} más`) : '');
    return `<small class="base-alt">${tr(`Saved as alternatives, not booked (${al.length}): ${nom}`, `Guardados como alternativas, sin reservar (${al.length}): ${nom}`)}</small>`; };
  // v53 (PEND-06): cubierta con hoteles registrados sin número de confirmación no se rotula igual que confirmada.
  const fila = b => { const hu = b.huecos[0], [rot, cls] = b.estado === 'cubierta' && b.sinConfirmar ? [tr('Recorded, not confirmed', 'Registrada, sin confirmar'), 'aviso'] : estado[b.estado]; return `<div class="hall base-fila" data-base="${esc(b.ciudad)}" data-estado="${b.estado}"><div class="x"><b>${esc(ciu(b.ciudad))}</b><small>${tr(`${diaMes(b.desde)} to ${diaMes(b.hasta)}: ${b.cubiertas} of ${b.nNoches} ${b.nNoches === 1 ? 'night' : 'nights'} with a hotel`, `Del ${diaMes(b.desde)} al ${diaMes(b.hasta)}: ${b.cubiertas} de ${b.nNoches} ${b.nNoches === 1 ? 'noche' : 'noches'} con hotel`)}${b.sinConfirmar ? tr(` (${b.sinConfirmar} without a confirmation number)`, ` (${b.sinConfirmar} sin número de confirmación)`) : ''}</small>${altBase(b.ciudad)}</div><span class="chip ${cls}">${esc(rot)}</span>${botonesHotel(hu ? hu.desde : b.desde, b.ciudad, hu ? hu.hasta : b.hasta)}</div>`; };
  return `<p class="vj-avance" role="status" id="stays-resumen">${tr(`${cob.nochesCubiertas} of ${cob.nochesTotal} nights covered: ${cob.nochesConfirmadas} confirmed${cob.nochesTentativas ? `, ${cob.nochesTentativas} only recorded (no confirmation number)` : ''}. ${cob.basesCompletas} of ${cob.bases.length} cities with every night confirmed.`, `${cob.nochesCubiertas} de ${cob.nochesTotal} noches cubiertas: ${cob.nochesConfirmadas} ${cob.nochesConfirmadas === 1 ? 'confirmada' : 'confirmadas'}${cob.nochesTentativas ? `, ${cob.nochesTentativas} ${cob.nochesTentativas === 1 ? 'solo registrada' : 'solo registradas'} (sin número de confirmación)` : ''}. ${cob.basesCompletas} de ${cob.bases.length} ciudades con todas sus noches confirmadas.`)}</p><div class="bases-hotel">${cob.bases.map(fila).join('')}</div>`;
}
// Estado de pago de cada hotel: lo dice consolidado() (la función dueña del dinero), por identificador del hotel o, de respaldo, por nombre o importe.
function lineasPagoHoteles() {
  try { const c = consolidado({ pagos: E.pagos, hoteles: E.hoteles, traslados: [], plan: [], presupuesto: null, tc: TC }); return new Map(c.estimado.hoteles.lineas.map(l => [l.id, l])); } catch { return new Map(); }
}
// Alternativas guardadas de una base: lugares de tipo hotel de esa ciudad. Se muestran como alternativas, nunca como reserva.
function alternativasBase(ciudad) {
  const c4 = s => String(s || '').slice(0, 4).toLowerCase(), reservados = new Set(vivos(E.hoteles).map(h => String(h.nombre || '').toLowerCase()));
  return vivos(E.lugares).filter(l => l.tipo === 'hotel' && c4(l.ciudad) === c4(ciudad) && !reservados.has(String(l.nombre || '').toLowerCase()));
}
function masHoteles() {
  const noches = h => h.hasta - h.desde, lin = lineasPagoHoteles();
  const hotelesH = `${basesHotelesHtml()}${vivos(E.hoteles).sort((a, b) => a.desde - b.desde).map(h => `<div class="hall${esPrueba(h) ? ' es-prueba' : ''}"><div class="x">${pruebaChip(h)}<b>${esc(h.nombre)}</b>, ${esc(ciu(txt(h, 'ciudad')))}<small>${tr(`${diaMes(h.desde)} to ${h.hasta}, ${noches(h)} ${noches(h) === 1 ? 'night' : 'nights'}`, `Del ${h.desde} al ${diaMes(h.hasta)}, ${noches(h)} ${noches(h) === 1 ? 'noche' : 'noches'}`)}${h.checkin ? tr(', check-in ', ', check-in ') + esc(h.checkin) : ''}${h.confirmacion ? tr(', booking ', ', reserva ') + esc(h.confirmacion) : ''}${hotExtra(h, lin.get(h.id))}</small></div>${h.direccion ? `<a class="boton" href="${h.lat ? irA(h.lat, h.lng) : irADir([h.nombre, h.direccion].filter(Boolean).join(', '))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(tr('Directions to ', 'Cómo llegar a ') + h.nombre)}">${tr('Directions', 'Cómo llegar')}</a>` : ''}<button type="button" class="liga editar" data-hot="${esc(h.id)}" aria-label="${esc(tr('Edit ', 'Editar ') + h.nombre)}">${tr('Edit', 'Editar')}</button><button type="button" class="liga" data-hot-pago="${esc(h.id)}" aria-label="${esc(tr('Record a payment for ', 'Registrar un pago de ') + h.nombre)}">${tr('Record payment', 'Registrar pago')}</button></div>`).join('') || `<p class="vacio">${tr('No hotels yet.', 'Todavía no hay hoteles.')}</p>`}<details class="avanzado" id="d-elegir-hotel"><summary>${tr('Choose a hotel', 'Elegir hotel')}</summary><div id="hoteles-eval"></div></details><button id="n-hotel">${tr('Find hotel', 'Buscar hotel')}</button>`
  return hotelesH;
}
function masTraslados() {
  // Filas: los traslados capturados, más un trayecto previsto del itinerario (sin boleto) por cada cambio de ciudad que aún no tiene traslado capturado.
  const tras = vivos(E.traslados), tramos = tramosViaje(d => CIUDAD_NOCHE[d], tras), previstos = tramos.filter(x => !x.t), corrido = new Map(tramos.filter(x => x.t && x.desfase).map(x => [x.t.id, x]));
  const botonDia = (id, d, t) => `<button type="button" data-tras-dia="${esc(id)}|${d}">${t || tr(`Set it to ${diaMes(d)}`, `Poner el ${diaMes(d)}`)}</button>`;
  const notaDia = t => { const x = corrido.get(t.id); return x ? `<small class="tras-desfase" role="note">${tr(`Logged for ${diaMes(t.d)}; the itinerary changes city on ${diaMes(x.d)}. It covers that leg.`, `Registrado para el ${diaMes(t.d)}; el itinerario cambia de ciudad el ${diaMes(x.d)}. Cubre ese tramo.`)}</small>` : ''; };
  const fila = t => `<div class="hall${esPrueba(t) ? ' es-prueba' : ''}"><div class="x">${pruebaChip(t)}<b>${esc(ciu(txt(t, 'de')))} ${tr('to', 'a')} ${esc(ciu(txt(t, 'a')))}</b><small>${diaLargo(t.d)}${t.sale ? tr(', leaves ', ', sale a las ') + esc(t.sale) : ''}${t.medio ? ', ' + esc(medioVista(t)) : ''}${'quien' in t && t.quien ? ', ' + tr('for ', 'para ') + esc(nombre(t.quien)) : ''}${trasExtra(t)}</small>${notaDia(t)}</div>${sinBoletoNecesario(t) ? `<span class="chip ok">${tr('No ticket needed', 'No requiere boleto')}</span><button type="button" data-tras-req="${esc(t.id)}" data-req="1">${tr('It needs one', 'Sí requiere')}</button>` : t.boleto ? `<span class="chip ok">${tr('Ticket confirmed', 'Boleto confirmado')}</span>` : `<span class="chip mal">${tr('Logged, no ticket yet', 'Registrado, falta el boleto')}</span><button type="button" class="prim" data-tras-boleto="${esc(t.id)}">${tr('Add ticket', 'Agregar boleto')}</button><button type="button" data-tras-req="${esc(t.id)}" data-req="0">${tr('No ticket needed', 'No requiere boleto')}</button>`}<button data-tras="${esc(t.id)}">${tr('Edit', 'Editar')}</button>${corrido.has(t.id) ? botonDia(t.id, corrido.get(t.id).d) : ''}</div>`;
  const prevista = x => `<div class="hall" data-prevista="${x.d}"><div class="x"><b>${esc(ciu(x.de))} ${tr('to', 'a')} ${esc(ciu(x.a))}</b><small>${diaLargo(x.d)}${tr(', planned in the itinerary. No ticket yet.', ', previsto en el itinerario. Sin boleto todavía.')}</small>${x.posibles ? `<small class="tras-posible" role="note">${tr('Possible: you logged this route on another day. Is it the one?', 'Posible: registraste esta ruta en otro día. ¿Es este?')} ${x.posibles.map(c => botonDia(c.id, x.d, tr(`Yes, the one on ${diaMes(c.d)}`, `Sí, el del ${diaMes(c.d)}`))).join(' ')}</small>` : ''}</div><span class="chip ${x.posibles ? 'aviso' : 'mal'}">${x.posibles ? tr('Possible match', 'Posible') : tr('Not logged yet', 'Sin registrar')}</span><button data-tras-nuevo="${x.d}" data-de="${esc(x.de)}" data-a="${esc(x.a)}">${tr('Add transfer', 'Agregar traslado')}</button><button type="button" data-tras-sinnec="${x.d}" data-de="${esc(x.de)}" data-a="${esc(x.a)}">${tr('No ticket needed', 'No requiere boleto')}</button></div>`;
  const filas = [...tras.map(t => ({ d: t.d, h: fila(t) })), ...previstos.map(x => ({ d: x.d, h: prevista(x) }))].sort((p, q) => p.d - q.d).map(x => x.h).join('');
  return `${filas || `<p class="vacio">${tr('No transfers yet.', 'Todavía no hay traslados.')}</p>`}<button id="n-tras">${tr('Add another transfer', 'Agregar otro traslado')}</button><p class="tenue">${tr('For a trip the itinerary does not require, like a day trip or an airport ride.', 'Para un viaje que el itinerario no exige, como una excursión o un traslado al aeropuerto.')}</p>`;
}
function masTransporte() {
  return fTransporte();
}
// Qué pasa hoy con un empate sin primer turno (reglas.js resultado: «sin decisión»; las salidas son las de la tarjeta de Comer).
const EMPATE_MIENTRAS = () => tr('Meanwhile a tie stays undecided and nobody wins it alone: in Eat, after both votes are in, you can accept a place the other one suggested or liked, suggest another, or both sign to vote again.', 'Mientras tanto, un empate queda sin decidir y nadie lo gana solo: en Comer, con los dos votos enviados, puedes aceptar un lugar que el otro sugirió o marcó con ♥, sugerir otro o firmar los dos para volver a votar.');
// R9 (S03.1): quién elige primero en el primer empate lo acuerdan los dos; el código no lo decide. Solo si la base ya trae la columna.
function primerTurnoHTML() {
  const e = E.acuerdos.find(x => x.id === 'empate'); if (!e) return '';
  if (!('primer_turno' in e)) return `<div class="hall" id="pt-bloque" data-estado="sin_columna"><div class="x"><b>${tr('Who chooses first in a tie', 'Quién elige primero en un empate')}</b><small id="pt-estado">${tr('This cannot be chosen here yet: this data does not store that choice (the database needs its update). ', 'Todavía no se puede elegir aquí: estos datos no guardan esa elección (falta actualizar la base). ') + EMPATE_MIENTRAS()}</small></div></div>`;
  const st = primerTurnoEstado(E.acuerdos), hay = (E.slots || []).some(x => x.decidido_por), O = OTRO(), mio = st.picks[YO], suyo = st.picks[O];
  const sinAcordar = hay ? tr('Not agreed yet, but you already have tie decisions: the turns continue from the last one.', 'Todavía no está acordado, pero ya hay empates decididos: los turnos siguen del último.') : tr('Not agreed yet: it takes both of you picking the same person. ', 'Todavía no está acordado: hace falta que los dos elijan a la misma persona. ') + EMPATE_MIENTRAS();
  const dice = st.estado === 'acordado' ? tr(`${nombre(st.acordado)} chooses first; then you take turns.`, `Elige primero ${nombre(st.acordado)}; después se turnan.`)
    : st.estado === 'coinciden' ? tr(`You both picked ${nombre(mio)}. Waiting for the server to confirm it.`, `Los dos eligieron a ${nombre(mio)}. Falta que el servidor lo confirme.`)
    : st.estado === 'distintos' ? tr(`You picked ${nombre(mio)} and ${nombre(O)} picked ${nombre(suyo)}. It is agreed only when you both pick the same person.`, `Tú elegiste a ${nombre(mio)} y ${nombre(O)} eligió a ${nombre(suyo)}. Queda acordado solo cuando los dos elijan a la misma persona.`)
    : mio ? tr(`You picked ${nombre(mio)}. Waiting for ${nombre(O)} to confirm.`, `Elegiste a ${nombre(mio)}. Falta que ${nombre(O)} confirme.`)
    : suyo ? tr(`${nombre(O)} picked ${nombre(suyo)}. Waiting for you to confirm.`, `${nombre(O)} eligió a ${nombre(suyo)}. Falta que tú confirmes.`) : sinAcordar;
  const bot = q => `<button data-pt="${q}" aria-pressed="${mio === q ? 'true' : 'false'}"${mio === q ? ' class="prim"' : ''}>${esc(nombre(q))}</button>`;
  return `<div class="hall" id="pt-bloque"><div class="x"><b>${tr('Who chooses first in a tie', 'Quién elige primero en un empate')}</b><small id="pt-estado" data-estado="${st.estado}">${dice}</small></div><div class="acc">${bot('osv')}${bot('lau')}</div></div>`;
}
function masAcuerdos() {
  const a = viajeAvance();
  const acuerdosH = `${a.ac ? `<p class="vj-avance" role="status">${tr(`Accepted: ${esc(nombre('osv'))} ${a.acO} of ${a.ac}, ${esc(nombre('lau'))} ${a.acL} of ${a.ac}. Valid for both: ${a.acAmbos} of ${a.ac}.`, `Aceptados: ${esc(nombre('osv'))} ${a.acO} de ${a.ac}, ${esc(nombre('lau'))} ${a.acL} de ${a.ac}. Valen para los dos: ${a.acAmbos} de ${a.ac}.`)}</p>` : `<p class="vacio">${tr('No agreements yet.', 'Todavía no hay acuerdos.')}</p>`}<p class="tenue">${tr('Each one counts once you both accept it. You can take your yes back at any time, and if the wording changes you both accept it again.', 'Cada uno vale cuando los dos lo aceptan. Puedes quitar tu sí cuando quieras, y si cambia el texto los dos lo vuelven a aceptar.')}</p>${E.acuerdos.map(a => `<div class="hall"><div class="x">${esc(txt(a, 'texto'))}<small>${'version' in a ? tr(`Version ${a.version}`, `Versión ${a.version}`) + ' · ' : ''}${aceptoVersion(a, 'osv') ? nombre('osv') + tr(' yes', ' sí') : nombre('osv') + tr(' pending', ' pendiente')}, ${aceptoVersion(a, 'lau') ? nombre('lau') + tr(' yes', ' sí') : nombre('lau') + tr(' pending', ' pendiente')} · <b>${acuerdoVigente(a) ? tr('in force', 'vigente') : tr('not in force yet', 'aún no vigente')}</b>${REGLAS_DE_VOTO.includes(a.id) ? tr(' · needed to vote', ' · hace falta para votar') : tr(' · does not block voting', ' · no bloquea el voto')}${(a.version ?? 1) > 1 && !acuerdoVigente(a) ? tr(' · the wording changed: you both accept it again', ' · cambió el texto: los dos lo aceptan otra vez') : ''}</small></div><button data-ac="${esc(a.id)}">${a[YO] ? tr('Take back my yes', 'Quitar mi sí') : tr('I agree', 'Estoy de acuerdo')}</button></div>`).join('')}${primerTurnoHTML()}`;
  return acuerdosH;
}
// s_vuelta7a (N2): con el perfil sin leer (y sin copia) la Cuenta no muestra respuestas, conteos ni interruptores con valor, ni invita a guardar.
const sinPerfil = () => sinCargaDe('cuenta:perfil').length > 0;
function masPrende() {
  if (sinPerfil()) return `<p class="tenue r9-sin-carga" role="status">${tr('Your profile could not be loaded, so these switches are not shown: any value would be a guess. Use Retry above.', 'No se pudo cargar tu perfil, así que no se muestran estos interruptores: cualquier valor sería una suposición. Usa Reintentar, arriba.')}</p>`;
  const { con, conO, CONECTA } = masDatosPerfil();
  const prendeH = `<p class="tenue">${tr('Each of you decides your own. Everything starts off.', 'Cada quien decide lo suyo. Todo empieza apagado.')}</p>${CONECTA.map(([k, t, d]) => `<label class="interruptor"><span class="x"><b>${t}</b><small>${d}</small><small class="otro"><span class="pt ${conO[k] ? 'si' : ''}"></span>${Nombre(OTRO())}: ${conO[k] ? tr('has it on', 'lo tiene prendido') : tr('has it off', 'lo tiene apagado')}</small></span><input type="checkbox" role="switch" data-con="${k}" ${con[k] ? 'checked' : ''}><i aria-hidden="true"><em>${con[k] ? tr('On', 'Sí') : tr('Off', 'No')}</em></i></label>`).join('')}`;
  return prendeH;
}
function masPerfil() {
  if (sinPerfil()) return `<p class="tenue r9-sin-carga" role="status">${tr('Your profile could not be loaded, so your answers and how many you have filled in are not shown. Use Retry above.', 'No se pudo cargar tu perfil, así que no se muestran tus respuestas ni cuántas llevas. Usa Reintentar, arriba.')}</p>`;
  const { mio } = masDatosPerfil(), resp = mio?.respuestas || {}, llenas = ESENCIAL.filter(k => resp['op_' + k]).length;
  return `<p class="tenue perfil-reglas" role="note"><b>${tr('Trip rules already in use, even with an empty profile:', 'Reglas del viaje que ya se aplican, aunque el perfil esté vacío:')}</b> ${reglasViajeBase()}. ${tr('They come first; your answers only fine-tune them.', 'Mandan primero; tus respuestas solo las afinan.')}</p><details class="avanzado"><summary>${tr(`My travel profile, ${llenas} of ${ESENCIAL.length} answered`, `Mi perfil de viaje, ${llenas} de ${ESENCIAL.length} respondidas`)}</summary>${fEntrevista(mio)}</details>`;
}
function masConexiones() {
  return `<details class="avanzado" id="d-conexiones"><summary>${tr('Connections', 'Conexiones')}</summary><div id="conexiones"></div></details>`;
}
function masSinEnviar() {
  return `${HUERFANOS ? `<div class="hall"><div class="x"><b>${tr(`${HUERFANOS} unsent changes from an older version`, `${HUERFANOS} cambios sin enviar de una versión anterior`)}</b><small>${tr('We don\'t know whose they are, so they don\'t go out on their own. If they are yours, send them; if not, discard them.', 'No sabemos de quién son, así que no salen solos. Si son tuyos, envíalos; si no, descártalos.')}</small></div><div class="acc"><button data-huerf="adoptar">${tr('They are mine', 'Son míos')}</button><button class="liga" data-huerf="descartar">${tr('Discard', 'Descartar')}</button></div></div>` : ''}`;
}
function masQuitados() {
  const largo = (t, n) => t.length > n ? `<details class="r9-largo"><summary>${esc(corto(t, n))}</summary><p>${esc(t)}</p></details>` : esc(t);
  return `${(q => q.length ? `<div id="d-quitados"><h3 class="mas-h">${tr(`Removed in the last 30 days (${q.length})`, `Quitado en los últimos 30 días (${q.length})`)}</h3><p class="tenue">${tr('Removed by mistake? Bring it back here. After 30 days it can no longer be restored.', '¿Se quitó por error? Aquí se regresa. Pasados 30 días ya no se puede restaurar.')}</p>${q.map(x => { const ig = q.filter(y => y.tabla === x.tabla && y.tit === x.tit), n = ig.length - ig.indexOf(x); return ig.length > 1 ? { ...x, num: tr(` (no. ${n} of ${ig.length})`, ` (n.º ${n} de ${ig.length})`) } : x; }).map(x => `<div class="hall"><div class="x"><b>${largo(x.tit, 70)}</b>${x.num ? `<span class="tenue">${esc(x.num)}</span>` : ''}<small>${esc(x.tipo)} · ${tr('removed', 'quitado')} ${esc(new Date(x.cuando).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}${x.reserva ? ' · ' + tr('had a booking', 'tenía reserva') : ''}</small></div><button type="button" data-rest="${esc(x.tabla)}|${esc(x.id)}" aria-label="${esc(tr('Restore ', 'Restaurar ') + corto(x.tit, 70))}">${tr('Restore', 'Restaurar')}</button></div>`).join('')}</div>` : `<p class="vacio">${tr('Nothing removed in the last 30 days.', 'No se quitó nada en los últimos 30 días.')}</p>`)(quitados())}`;
}
function masHistorial() {
  return `<div id="d-hist"><h3 class="mas-h">${tr('Change history', 'Historial de cambios')}</h3><div id="bit" class="tenue">${tr('Loads when you have signal.', 'Carga cuando tengas señal.')}</div></div>`;
}
var BORRAR_OK = null; // (var) null = sin comprobar; true/false = la base tiene o no borrar_mi_cuenta
function masMisDatos() {
  const borrar = BORRAR_OK ? `<div id="r9-borrar" class="r9-peligro"><h4>${tr('Delete my account', 'Borrar mi cuenta')}</h4><p class="tenue">${tr('What is deleted: your profile and preferences, your location, your connections and secrets, your duel answers, your pending bank notices and your access. What stays: the shared trip (plan, hotels, transfers, payments, agreements and votes). What carried your name will show as “Former traveler”. This cannot be undone.', 'Qué se borra: tu perfil y preferencias, tu ubicación, tus conexiones y secretos, tus respuestas de duelos, tus avisos del banco por confirmar y tu acceso. Qué se queda: el viaje compartido (plan, hoteles, traslados, pagos, acuerdos y votos). Lo que llevaba tu nombre aparecerá como «Ex viajero». No se puede deshacer.')}</p><button type="button" id="r9-borrar-btn" class="peligro">${tr('Delete my account…', 'Borrar mi cuenta…')}</button></div>` : `<p class="tenue">${tr('Deleting your account and data from the server is not available inside the app yet.', 'Borrar tu cuenta y tus datos del servidor todavía no se puede desde la app.')}</p>`;
  return `<details class="avanzado" id="d-mis-datos"><summary>${tr('My data', 'Mis datos')}</summary><p class="tenue">${tr('Download a copy of your own data and what is shared on the trip, as a file. It does not include the other person\'s private profile and it does not go anywhere else.', 'Descarga una copia de tus datos y de lo compartido del viaje, en un archivo. No incluye el perfil privado de la otra persona y no se envía a ningún otro lado.')}</p><button type="button" id="exportar">${tr('Download my data', 'Descargar mis datos')}</button>${borrar}</details>`;
}
// (B04.10) Lo que guarda este teléfono, y cómo vaciarlo.
function masTelefono() {
  return `<details class="avanzado" id="d-telefono"><summary>${tr('On this phone', 'En este teléfono')}</summary><div id="r9-tel" class="tenue" role="status">${tr('Checking…', 'Revisando…')}</div></details>`;
}
// v53 (ARQ-05): la versión publicada que sirve este teléfono es la `V` del service worker al mando (la misma que nombra su caché). Sin respuesta
// (un service worker anterior que aún no sabe contestar), se lee de la caché de la app. No se inventa: sin ninguna de las dos, «no se sabe».
async function versionApp() {
  const c = navigator.serviceWorker?.controller;
  const v = c ? await new Promise(ok => { const ch = new MessageChannel(), t = setTimeout(() => ok(null), 1500); ch.port1.onmessage = e => { clearTimeout(t); ok(typeof e.data === 'string' ? e.data : null); }; try { c.postMessage('version', [ch.port2]); } catch { clearTimeout(t); ok(null); } }) : null;
  if (v) return v;
  try { return (await caches.keys()).filter(k => /^it27-v\d+$/.test(k)).sort().pop() || null; } catch { return null; }
}
async function pintarTelefono() {
  const n = $('#r9-tel'); if (!n) return;
  let cola = 0, bol = null, uso = null, pers = null;
  try { cola = OUTBOX ? await OUTBOX.pendientes() : 0; } catch { }
  try { bol = (await r9ListarBoletos()).length; } catch { }
  try { uso = (await navigator.storage?.estimate?.())?.usage ?? null; pers = await navigator.storage?.persisted?.(); } catch { }
  const ver = await versionApp();
  const hora = (() => { try { return localStorage.getItem('it27hora'); } catch { return null; } })();
  const copia = (() => { try { return (localStorage.getItem('it27cache') || '').length; } catch { return 0; } })();
  // s_vuelta7a (N11): la hora de la copia se dice con fecha y hora locales legibles, nunca como texto ISO crudo.
  const horaCopia = (() => { const d = hora ? new Date(hora) : null; return d && !Number.isNaN(+d) ? d.toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; })();
  n.innerHTML = `<ul class="r9-tel-l"><li>${tr('Saved copy of the trip', 'Copia guardada del viaje')}: ${copia ? textoBytes(copia, IDIOMA === 'en') + (horaCopia ? ' · ' + esc(horaCopia) : '') : tr('none', 'ninguna')}</li><li>${tr('Tickets saved', 'Boletos guardados')}: ${bol == null ? tr('unknown', 'no se sabe') : bol}</li><li>${tr('Changes not sent yet', 'Cambios sin enviar')}: ${cola}</li>${PAQUETE.sencilla ? '' : `<li>${tr('Space used by the app', 'Espacio que usa la app')}: ${textoBytes(uso, IDIOMA === 'en')}</li><li>${tr('Protected from automatic cleanup', 'Protegido contra limpieza automática')}: ${pers == null ? tr('unknown', 'no se sabe') : pers ? tr('yes', 'sí') : tr('no', 'no')}</li>`}<li>${tr('App version', 'Versión de la app')}: <span id="r9-version">${ver ? esc(ver) : tr('unknown', 'no se sabe')}</span></li></ul><div class="dos"><button type="button" id="r9-vaciar-copia">${tr('Clear saved copy', 'Vaciar copia guardada')}</button><button type="button" id="r9-quitar-boletos">${tr('Remove tickets from this phone', 'Quitar boletos de este teléfono')}</button></div>${cola ? `<p><button type="button" class="liga" id="r9-descartar-cola">${tr('Discard unsent changes', 'Descartar cambios sin enviar')}</button></p>` : ''}`;
}
// (B04.5) Solo se ofrece si la base ya tiene la función. La probamos con una confirmación vacía: no borra nada, solo responde «falta la confirmación».
async function probarBorrar() {
  if (BORRAR_OK !== null) return; BORRAR_OK = false;
  const c = sb || SBDEMO; if (!c) return;
  try { const { error } = await c.rpc('borrar_mi_cuenta', { p_confirmar: '' }); BORRAR_OK = !!error && /Falta la confirmaci/i.test(String(error.message || '')); } catch { BORRAR_OK = false; }
  if (BORRAR_OK && TAB === 'cuenta') pintar();
}
function confirmarEscribiendo(msg, palabra, etiqueta) {
  return new Promise(res => {
    const f = $('#dlg-f'); f.innerHTML = `<p role="alert">${esc(msg)}</p><label><span>${esc(tr(`Type ${palabra} to confirm`, `Escribe ${palabra} para confirmar`))}</span><input id="r9-pal" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div class="dos"><button value="no" formnovalidate>${tr('Cancel', 'Cancelar')}</button><button class="prim peligro" value="si" id="r9-ok" disabled>${esc(etiqueta)}</button></div>`;
    const d = $('#dlg'); d.setAttribute('aria-label', msg); d.removeAttribute('aria-labelledby'); abrirDlg();
    $('#r9-pal').oninput = e => { $('#r9-ok').disabled = e.target.value.trim().toUpperCase() !== palabra; };
    d.onclose = () => { const v = d.returnValue; d.onclose = null; d.returnValue = ''; res(v === 'si'); };
  });
}
async function borrarMiCuenta() {
  const palabra = tr('DELETE', 'BORRAR');
  if (!(await confirmarEscribiendo(tr('This deletes your account, your profile, your location and your connections for good. The shared trip stays. It cannot be undone.', 'Esto borra para siempre tu cuenta, tu perfil, tu ubicación y tus conexiones. El viaje compartido se queda. No se puede deshacer.'), palabra, tr('Delete my account', 'Borrar mi cuenta')))) return;
  const c = sb || SBDEMO; const { error } = await c.rpc('borrar_mi_cuenta', { p_confirmar: palabra }).then(x => x, e => ({ error: e }));
  if (error) return alerta(esErrorDeRed(error) ? tr('No connection: nothing was deleted. Try again with signal.', 'Sin conexión: no se borró nada. Inténtalo con señal.') : tr('Your account could not be deleted: ', 'No se pudo borrar tu cuenta: ') + (error.message || ''));
  if (DEMO) return alerta(tr('Demo: nothing was really deleted.', 'Demo: no se borró nada de verdad.'));
  try { await OUTBOX?.descartarTodo(); } catch { }
  await quitarBoletosLocales();
  detenerCola(); cerrarBoletos(); await cerrarSesionAuth('local'); salirLocal();
}
// v53 (SEG-06): los boletos de ESTA cuenta salen del teléfono (se abre su almacén aunque no se hayan abierto en esta sesión: si no, la lista sale vacía).
async function quitarBoletosLocales() { try { if (UID) await abrirBoletos(UID); for (const x of await r9ListarBoletos()) await r9BorrarBoleto(x.reserva_id); } catch { } }
// Ola 3 (LED-261, amplía LED-230): la quinta pestaña es «Viaje»: cuatro tarjetas con su avance (Hoteles, Traslados, Reservas, Juntos) y tres
// filas (Moverse, Documentos, Actividad). Cada una abre su pantalla dentro de la pestaña (VSUB) y Atrás vuelve a las tarjetas: VSUB va en el historial.
// Las tareas viven solo en Pendientes; la cuenta y los ajustes, en su propia pantalla (pCuenta), que se abre desde el avatar de la cabecera.
var VSUB = null; // (var: pintar puede correr antes de llegar a esta línea)
var VIAJE_SUBS = ['stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'];
function reservasViaje() { return requisitos(E.plan); }
// La cobertura de hoteles y traslados sale de coberturaViaje (reglas.js): la misma cuenta que Pendientes y el asistente.
const coberturaActual = () => coberturaViaje({ ciudades: CIUDAD_NOCHE, hoteles: E.hoteles, traslados: E.traslados, pagos: E.pagos });
function viajeAvance() {
  const cob = coberturaActual(), ciudades = [...new Set(cob.bases.map(b => b.ciudad))], sinHotel = ciudades.filter(c => cob.bases.some(b => b.ciudad === c && b.estado !== 'cubierta'));
  const res = cuentaReservas(E.plan), ac = acuerdosAvance(E.acuerdos);
  return { cob, ciudades: ciudades.length, sinHotel, conHotel: ciudades.length - sinHotel.length, noches: cob.nochesTotal, nochesOk: cob.nochesCubiertas, nochesTent: cob.nochesTentativas, bases: cob.bases.length, basesOk: cob.basesCompletas,
    tras: cob.tramosTotal, trasOk: cob.tramosResueltos, res: res.total, resOk: res.ok,
    ac: ac.total, acO: ac.osv, acL: ac.lau, acAmbos: ac.ambos };
}
function VIAJE_TIT() { return { stays: tr('Stays', 'Hoteles'), transport: tr('Transport', 'Traslados'), reservas: tr('Reservations', 'Reservas'), juntos: tr('Together', 'Juntos'), moverse: tr('Getting around', 'Moverse'), docs: tr('Travel documents', 'Documentos de viaje'), actividad: tr('Trip activity', 'Actividad del viaje') }; }
// Una línea con las fechas y la ruta de ciudades en orden, leídas del itinerario cargado (nada se inventa: sin itinerario no hay línea).
function viajeRuta() {
  const ruta = DIAS.map(d => CIUDAD[d]).filter(Boolean).filter((c, i, v) => c !== v[i - 1]);
  if (!DIAS.length || !ruta.length) return '';
  const a = PRIMERO(), z = ULTIMO(), mes = mesTxt();
  const fechas = tr(`${mes} ${a}–${z}`, `${a} al ${z} de ${mes}`);
  return `<p class="vj-ruta">${esc(fechas)} · ${ruta.map(c => esc(ciu(c))).join(' → ')}</p>`;
}
// R9 · P05.1: estado de Documentos y de Actividad en la portada. Documentos se lee de este teléfono (indiceDocs + el almacén local), Actividad del historial del servidor.
// Hasta que se lee se dice «revisando», no un cero. Los datos de prueba no cuentan.
var HUB = { docs: null, ult: null, ultT: 0, pidiendo: false };
function hubTextoDocs() {
  const d = HUB.docs;
  if (sinCargaDe('trip:docs').length) return textoTarjetaNoCargo(IDIOMA === 'en');
  if (d === 'error') return tr('Files cannot be checked in this browser.', 'En este navegador no se puede revisar los archivos.');
  if (!UID) return tr('Sign in to see which files are saved on this phone.', 'Entra a tu cuenta para ver qué archivos hay en este teléfono.');
  if (!d) return tr('Checking this phone for saved files...', 'Revisando los archivos de este teléfono...');
  if (!d.total) return tr('No bookings yet, so no files to keep.', 'Todavía no hay reservas, así que no hay archivos que guardar.');
  return tr(`Files: ${d.guardados} saved on this phone, ${d.sinArchivo} ${d.sinArchivo === 1 ? 'booking' : 'bookings'} without a file`, `Archivos: ${d.guardados} ${d.guardados === 1 ? 'guardado' : 'guardados'} en este teléfono, ${d.sinArchivo} ${d.sinArchivo === 1 ? 'reserva sin archivo' : 'reservas sin archivo'}`);
}
function hubTextoAct() {
  if (sinCargaDe('trip:actividad').length) return textoTarjetaNoCargo(IDIOMA === 'en');
  const q = quitados().length, resto = q ? tr(` · ${q} removed, can be restored`, ` · ${q} quitados, se pueden restaurar`) : '', u = HUB.ult;
  if (!sb && !u) return tr('The history needs the server and is not available here.', 'El historial necesita el servidor y aquí no está disponible.') + resto;
  // s_vuelta7a (N8): si el servidor contestó con un error, no es falta de señal.
  if (u === 'error_servidor') return tr('The last change could not be loaded.', 'No se pudo cargar el último cambio.') + resto;
  if (u === 'error' || (!u && !navigator.onLine)) return tr('The last change cannot be read without signal.', 'Sin señal no se puede leer el último cambio.') + resto;
  if (!u) return tr('Reading the last change...', 'Leyendo el último cambio...') + resto;
  if (u === 'ninguno') return tr('No changes yet.', 'Todavía no hay cambios.') + resto;
  return tr(`Last change: ${haceTexto(u.t, Date.now(), true)}`, `Último cambio: ${haceTexto(u.t, Date.now(), false)}`) + resto;
}
async function cargarHub() {
  const pone = (id, h) => { const n = $('#' + id); if (n && n.textContent !== h) n.textContent = h; };
  if (UID) {
    try {
      await abrirBoletos(UID); const g = await listarBoletos({});
      HUB.docs = resumenDocs(indiceDocs({ hoteles: realesDe(E.hoteles), traslados: realesDe(E.traslados), plan: realesDe(E.plan), guardados: new Map(g.map(x => [x.reserva_id, x])) }));
    } catch (x) { if (x?.name !== 'CuentaCambio') HUB.docs = 'error'; }
    pone('hub-docs', hubTextoDocs());
  }
  if (sb && navigator.onLine && !HUB.pidiendo && Date.now() - HUB.ultT > 120000) {
    HUB.pidiendo = true;
    try {
      const { data, error } = await sb.from('bitacora').select('tabla,accion,quien,t,antes,despues').neq('tabla', 'votos').order('t', { ascending: false }).limit(60);
      if (error) HUB.ult = esErrorDeRed(error) ? 'error' : 'error_servidor'; else { const h = histLista(data, { osv: nombre('osv'), lau: nombre('lau') }, IDIOMA === 'en', 1); HUB.ult = h[0] || 'ninguno'; HUB.ultT = Date.now(); }
    } catch { HUB.ult = 'error'; }
    HUB.pidiendo = false;
  }
  pone('hub-act', hubTextoAct());
}
function viajeInicio() {
  const a = viajeAvance(), faltanVoto = faltanReglasDeVoto(E.acuerdos).length > 0, T = VIAJE_TIT(), cf = cuentaFalta();
  const barra = (n, N) => `<span class="vj-barra" aria-hidden="true"><i style="width:${N ? Math.round(100 * n / N) : 0}%"></i></span>`;
  const tarjeta = (sub, valor, det, n, N, aviso = '') => `<button type="button" class="vj-tarjeta${N && n >= N ? ' completo' : ''}${aviso ? ' bloquea' : ''}" data-sub="${sub}"><span class="vj-t">${T[sub]}</span><b class="vj-v">${valor}</b><small>${det}</small>${aviso ? `<small class="vj-bloq">${aviso}</small>` : ''}${barra(n, N)}<i aria-hidden="true"></i></button>`;
  const fila = (sub, det, id = '') => `<button type="button" class="vj-fila" data-sub="${sub}"><span class="x"><b>${T[sub]}</b><small${id ? ` id="${id}"` : ''}>${det}</small></span><i aria-hidden="true"></i></button>`;
  return `${viajeRuta()}<div class="vj-tarjetas">
    ${tarjeta('stays', a.noches ? tr(`${a.nochesOk} of ${a.noches}`, `${a.nochesOk} de ${a.noches}`) : '0', a.noches ? tr(`nights with a hotel${a.nochesTent ? ` (${a.nochesTent} only recorded, not confirmed)` : ''}; ${a.basesOk} of ${a.bases} cities with every night confirmed`, `noches con hotel${a.nochesTent ? ` (${a.nochesTent} solo ${a.nochesTent === 1 ? 'registrada' : 'registradas'}, sin confirmar)` : ''}; ${a.basesOk} de ${a.bases} ciudades con todas sus noches confirmadas`) : tr('no itinerary yet, so no nights to cover', 'todavía sin itinerario, así que no hay noches que cubrir'), a.nochesOk, a.noches)}
    ${tarjeta('transport', a.tras ? tr(`${a.trasOk} of ${a.tras}`, `${a.trasOk} de ${a.tras}`) : '0', a.tras ? tr('transfers sorted (ticket or none needed)', 'traslados resueltos (boleto o sin necesidad)') : tr('no city changes in the itinerary', 'sin cambios de ciudad en el itinerario'), a.trasOk, a.tras)}
    ${tarjeta('reservas', a.res ? tr(`${a.resOk} of ${a.res}`, `${a.resOk} de ${a.res}`) : '0', a.res ? tr('tickets that are needed, booked', 'entradas necesarias reservadas') : tr('no activity needs a ticket yet', 'ninguna actividad pide entrada todavía'), a.resOk, a.res)}
    ${tarjeta('juntos', a.ac ? tr(`${a.acAmbos} of ${a.ac}`, `${a.acAmbos} de ${a.ac}`) : '0', a.ac ? tr('agreements accepted by both of you', 'acuerdos aceptados por los dos') : tr('no agreements yet', 'todavía sin acuerdos'), a.acAmbos, a.ac, faltanVoto ? tr('Without this you can\'t decide dinner', 'Sin esto no se puede decidir la cena') : '')}
  </div><div class="vj-filas">
    ${fila('moverse', tr('Guides for trains, taxis and airports. It is a reference: nothing to complete here.', 'Guías de trenes, taxis y aeropuertos. Es de consulta: aquí no hay nada que completar.'))}
    ${fila('docs', hubTextoDocs(), 'hub-docs')}
    ${fila('actividad', hubTextoAct(), 'hub-act')}
  </div>${NOCARGO_H.length ? lineaSinCarga(NOCARGO_H) : cf.total ? `<p class="vj-tareas"><button type="button" class="liga" data-ir-tab="falta">${esc(resumenFalta(cf))}, ${tr('in To do', 'en Pendientes')}</button></p>` : ''}`;
}
// Reservas: lo que el plan exige (entrada obligatoria o ya reservado), por plazo conocido. Confirmación, pago y cancelación se leen por separado.
// El enlace oficial sale de datos/entradas_oficial.json solo cuando la sede se empareja sin duda con la actividad; si no, se dice que no hay enlace confirmado.
const TXT_PAGO = x => sinCargaDe('trip:pagos').length ? textoNoCargo(['pagos'], IDIOMA === 'en').split('. ')[0] : ({
  gratis: tr('free', 'gratis'), sin_pagar: tr(`not paid yet (${eur0(x.total)})`, `sin pagar (${eur0(x.total)})`), parcial: tr(`partly paid, ${eur0(x.pagado)} of ${eur0(x.total)}`, `pagado en parte, ${eur0(x.pagado)} de ${eur0(x.total)}`),
  pagado: tr('paid', 'pagado'), registrado: tr('payment recorded, not converted yet', 'pago registrado, sin convertir todavía'), pagado_sin_costo: tr(`${eur0(x.pagado)} recorded, no cost noted`, `${eur0(x.pagado)} registrados, sin costo anotado`), sin_dato: tr('no data', 'sin dato'),
}[x.tipo]);
const TXT_CONF = (x, p) => ({
  sin_reservar: tr('pending', 'pendiente'), reservada: x.codigo ? tr(`confirmed, code ${esc(x.codigo)}`, `confirmada, código ${esc(x.codigo)}`) : tr('confirmed, no code yet', 'confirmada, todavía sin código'),
  otro_dia: tr(`made for ${esc(diaMes(p.reservado_d))}: change it`, `hecha para el ${esc(diaMes(p.reservado_d))}: cámbiala`), cancelada: tr('cancelled', 'cancelada'),
}[x.conf]);
const TXT_ENL = e => e.estado === 'oficial' ? tr('official site', 'sitio oficial') : e.estado === 'parcial' ? tr('partial link: check the date', 'enlace parcial: revisa la fecha') : tr('no confirmed official link', 'sin enlace oficial confirmado');
function viajeReservas() {
  const filas = ordenarReservas(E.plan), sedes = Array.isArray(ENTR?.sedes) ? ENTR.sedes : [], emp = emparejarSedes(E.plan, sedes), rep = posiblesRepetidos(E.plan, sedes, Object.fromEntries(vivos(E.lugares).map(l => [l.id, l])));
  const conCan = planTiene('cancelada'), cuenta = cuentaReservas(E.plan), ok = cuenta.ok, prueba = requisitosPrueba(E.plan), detect = detectadasPorSede(E.plan);
  const fila = ({ p, pendiente, plazo }) => {
    const x = estadoReserva(p, { pagos: vivos(E.pagos), tc: TC, tieneCancelada: conCan }), enls = enlacesDeActividad(p, emp, sedes), propio = urlHttp(p.enlace) && httpsUrl(p.enlace), otros = rep.get(p.id) || [];
    const guia = !propio && !enls.some(e => e.url) ? enlaceDePlan(p) : null, linkGuia = guia && httpsUrl(guia.url);
    const chip = x.conf === 'cancelada' ? `<span class="chip mal">${tr('Cancelled', 'Cancelada')}</span>` : x.conf === 'otro_dia' ? `<span class="chip res-otro">${tr(`Booking for ${diaMes(p.reservado_d)}: change it`, `Reserva del ${diaMes(p.reservado_d)}: cámbiala`)}</span>` : x.conf === 'reservada' ? `<span class="chip ok">${tr('Booked', 'Reservado')}</span>` : `<span class="chip mal">${tr('To book', 'Por reservar')}</span>`;
    const plazoTxt = !pendiente ? '' : plazo ? tr(`Buy before ${fFecha(plazo)}`, `Comprar antes del ${fFecha(plazo)}`) : tr('Deadline unknown', 'Plazo desconocido');
    const bot = (u, t) => `<a class="boton res-oficial" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`;
    const enlaces = !pendiente ? '' : [
      ...(propio ? [`<span class="res-enl">${bot(propio, tr('Buy on the link saved in the plan', 'Comprar en el enlace guardado en el plan'))}</span>`] : []),
      ...enls.map(e => `<span class="res-enl">${e.url ? bot(e.url, enls.length > 1 ? tr(`Buy: ${esc(e.nombre)}`, `Comprar: ${esc(e.nombre)}`) : tr('Buy on the official site', 'Comprar en el sitio oficial')) : ''}<small class="res-enl-e ${e.estado}">${enls.length > 1 ? esc(e.nombre) + ': ' : ''}${TXT_ENL(e)}${e.venta_abre ? ' · ' + fraseVenta(e) : e.venta_no_publica ? ' · ' + tr('this venue does not publish when sales open: check its site', 'esta sede no publica cuándo abre la venta: revisa su sitio') : ''}</small></span>`),
      ...(linkGuia ? [`<span class="res-enl">${bot(linkGuia, tr('Buy on the official site', 'Comprar en el sitio oficial'))}<small class="res-enl-e oficial">${tr('official site, from the guide', 'sitio oficial, de la guía')}</small></span>`] : []),
      ...(!propio && !enls.length && !linkGuia ? [`<small class="res-enl-e no_confirmado">${tr('No confirmed official link', 'Sin enlace oficial confirmado')}</small>`] : [])].join('');
    const porSede = origenRequisito(p, detect) === 'sede';
    const rt = otros.length ? `<span class="chip res-repetido" title="${esc(tr('Two entries look like the same place on the same day. You decide which one stays.', 'Dos entradas parecen el mismo lugar el mismo día. Tú decides cuál se queda.'))}">${tr('Possible duplicate', 'Posible repetido')}</span> <small class="res-rep-de">${tr('of: ', 'de: ')}${otros.map(id => vivos(E.plan).find(q => q.id === id)).filter(Boolean).map(q => esc(txt(q, 'txt')) + ' (' + esc(diaLargo(q.d)) + (q.h ? ', ' + esc(q.h) : '') + ')').join('; ')}</small>` : '';
    return `<div class="hall res-fila" data-res="${esc(p.id)}"><div class="x"><b>${esc(txt(p, 'txt'))}</b> ${rt}<small>${esc(diaLargo(p.d))}${p.h ? ', ' + esc(p.h) : ''}${plazoTxt ? ' · <span class="res-plazo' + (plazo ? '' : ' desconocido') + '">' + esc(plazoTxt) + '</span>' : ''}${porSede ? ' · <span class="res-detectada">' + tr('detected from the official site', 'detectado por la sede') + '</span>' : ''}</small>
      <ul class="res-estados" aria-label="${esc(tr('Booking, payment and cancellation', 'Reserva, pago y cancelación'))}"><li><span>${tr('Booking', 'Reserva')}</span> ${TXT_CONF(x, p)}</li><li><span>${tr('Payment', 'Pago')}</span> ${esc(TXT_PAGO(x.pago))}</li>${conCan ? `<li><span>${tr('Cancelled', 'Cancelada')}</span> ${x.cancelada ? tr('yes', 'sí') : tr('no', 'no')}</li>` : ''}</ul>${enlaces}</div>${chip}
      <span class="res-acciones">${pendiente ? `<button type="button" class="prim res-ya" data-plan-ya="${esc(p.id)}" aria-label="${esc(tr('Already booked: ', 'Ya reservé: ') + txt(p, 'txt'))}">${tr('Already booked', 'Ya reservé')}</button>` : ''}${porSede && planTiene('sin_boleto') ? `<button type="button" class="liga res-nob" data-plan-nob="${esc(p.id)}" aria-label="${esc(tr('No ticket needed: ', 'No requiere boleto: ') + txt(p, 'txt'))}">${tr('No ticket needed', 'No requiere boleto')}</button>` : ''}<button type="button" class="liga editar" data-plan-ed="${esc(p.id)}" aria-label="${esc(tr('Edit ', 'Editar ') + txt(p, 'txt'))}">${tr('Edit', 'Editar')}</button></span></div>`;
  };
  const agrupada = filas.some(({ p }) => (emp.porActividad.get(p.id) || []).length > 1);
  const filaPrueba = p => `<div class="hall res-fila es-prueba" data-res="${esc(p.id)}"><div class="x">${pruebaChip(p)}<b>${esc(txt(p, 'txt'))}</b><small>${esc(diaLargo(p.d))}${p.h ? ', ' + esc(p.h) : ''}</small></div><span class="res-acciones"><button type="button" class="liga editar" data-plan-ed="${esc(p.id)}" aria-label="${esc(tr('Edit ', 'Editar ') + txt(p, 'txt'))}">${tr('Edit', 'Editar')}</button></span></div>`;
  // [R9 vuelta 7c · R2] Una sede sin ficha oficial no se detecta sola: la casilla «Necesita entrada» del editor de la actividad la cuenta. Nota fija, con el camino que ya existe (Día, Editar).
  // [8a · R2b] el botón dice adónde lleva: a la pestaña Día, donde se elige la actividad
  const notaManual = `<p class="tenue res-nota-manual">${tr('Missing one? A place with no official ticket page is not detected on its own. Open the activity on Day, tap Edit and tick “Needs a ticket”.', '¿Falta alguna? Un lugar sin página oficial de entradas no se detecta solo. Abre la actividad en Día, toca Editar y marca «Necesita entrada».')} <button type="button" class="liga" data-ir-tab="dia">${tr('Go to Day and pick the activity', 'Ir a Día y elegir la actividad')}</button></p>`;
  const aparte = prueba.length ? `<p class="tenue res-prueba-nota">${tr('Test entries: shown here, not counted.', 'Entradas de prueba: se ven aquí, no se cuentan.')}</p>${prueba.map(filaPrueba).join('')}` : '';
  return (filas.length ? `<p class="tenue res-cuenta" role="status">${tr(`${ok} of ${cuenta.total} booked. The count is what your plan marks as needing a ticket or already booked${detect.size ? ', and what the official site sells tickets for' : ''}.`, `${ok} de ${cuenta.total} reservadas. La cuenta es lo que tu plan marca con entrada o ya reservado${detect.size ? ', y lo que el sitio oficial vende con entrada' : ''}.`)}${agrupada ? ' ' + tr('An entry that covers two sites counts once.', 'Una entrada que cubre dos sitios cuenta una vez.') : ''}</p>${detect.size && !planTiene('sin_boleto') ? `<p class="tenue res-sin-col">${tr('“No ticket needed” can be saved once the database is updated. Until then, these entries still count.', 'Marcar «No requiere boleto» llega con la actualización de la base. Mientras tanto, estas entradas se cuentan igual.')}</p>` : ''}${filas.map(fila).join('')}`
    : `<p class="vacio">${tr('Nothing in the plan needs a ticket or a booking yet.', 'Nada del plan pide entrada o reserva todavía.')}</p>`) + notaManual + aparte;
}
// Documentos de viaje: un índice por estancia, traslado, vuelo y actividad. El código de reserva es un dato del viaje; el archivo vive solo en ESTE teléfono y en esta cuenta.
const TIPO_DOC = { estancia: ['Stay', 'Estancia'], traslado: ['Transfer', 'Traslado'], vuelo: ['Flight', 'Vuelo'], actividad: ['Activity', 'Actividad'] };
function filasDocs(guardados) { return indiceDocs({ hoteles: E.hoteles, traslados: E.traslados, plan: E.plan, guardados }); }
function viajeDocs() {
  const filas = filasDocs(null);
  const cta = `<p class="tenue">${tr('Nothing to keep here yet. Add a stay, a transfer or an activity with a booking, then save its ticket on this phone.', 'Todavía no hay nada que guardar aquí. Agrega una estancia, un traslado o una actividad con reserva, y guarda su boleto en este teléfono.')}</p><p class="docs-cta"><button type="button" class="prim" data-sub="stays">${tr('Add a stay', 'Agregar una estancia')}</button> <button type="button" class="prim" data-sub="transport">${tr('Add a transfer', 'Agregar un traslado')}</button> <button type="button" class="prim" data-sub="reservas">${tr('See reservations', 'Ver reservas')}</button></p>`;
  return `<div id="docs-indice">${filas.length ? '' : cta}</div><p class="tenue docs-nota">${tr('The booking code is part of your trip. The file is saved only on this phone and in this account: it is not uploaded anywhere, and another phone or account will not have it. Signing out keeps the files on this phone.', 'El código de reserva es parte de tu viaje. El archivo se guarda solo en este teléfono y en esta cuenta: no se sube a ningún lado, y otro teléfono u otra cuenta no lo tendrá. Al cerrar sesión los archivos siguen en este teléfono.')}</p>`;
}
const AVISO_OBSOLETO = { dia: (f, g) => g?.d != null && f?.d != null ? tr(`the day changed: you saved the file for ${diaLargo(+g.d, true)}; the activity is now on ${diaLargo(+f.d, true)}: it may be out of date`, `el día cambió: guardaste el archivo para el ${diaLargo(+g.d, true)}; la actividad ahora está el ${diaLargo(+f.d, true)}: puede estar obsoleto`) : tr('the day changed since you saved the file: it may be out of date', 'el día cambió desde que guardaste el archivo: puede estar obsoleto'),
  codigo: () => tr('the booking code changed since you saved the file: it may be out of date', 'el código de reserva cambió desde que guardaste el archivo: puede estar obsoleto'),
  sin_registro: () => tr('this file was saved before the app noted the code: it cannot tell if it is still current', 'este archivo se guardó antes de que la app anotara el código: no se puede saber si sigue vigente') };
async function montarDocs() {
  const c = $('#docs-indice'); if (!c || !UID) { if (c && !UID) c.innerHTML = `<p class="tenue">${tr('Sign in to see which files are saved on this phone.', 'Entra a tu cuenta para ver qué archivos hay en este teléfono.')}</p>`; return; }
  try {
    await abrirBoletos(UID); const g = await listarBoletos({}), mapa = new Map(g.map(x => [x.reserva_id, x])), filas = filasDocs(mapa);
    const huerf = new Set(archivosHuerfanos({ guardados: g, hoteles: E.hoteles, traslados: E.traslados, plan: E.plan }).map(x => String(x.reserva_id)));
    if (!filas.length && !huerf.size) return;
    const detalle = f => [tr(...TIPO_DOC[f.tipo]) + (f.otroDia && f.reservado_d != null ? ' · ' + tr(`valid for ${diaLargo(+f.reservado_d, true)}; the activity is now on ${diaLargo(+f.d, true)}`, `vale para el ${diaLargo(+f.reservado_d, true)}; la actividad ahora está el ${diaLargo(+f.d, true)}`) : f.d ? ' · ' + diaLargo(f.d) : ''), f.codigo ? tr('Booking code: ', 'Código de reserva: ') + f.codigo : tr('No booking code', 'Sin código de reserva'),
      ...(f.tipo === 'estancia' && f.cancela_hasta ? [tr('free cancellation until ', 'cancelación gratis hasta el ') + fechaTxt(f.cancela_hasta)] : []), ...(f.cancelada ? [tr('booking cancelled: the file may be out of date', 'reserva cancelada: el archivo puede estar obsoleto')] : []), ...(f.otroDia ? [tr('booking changed: the file may be out of date', 'la reserva cambió: el archivo puede estar obsoleto')] : []), ...(f.archivo === 'guardado' ? motivosObsoleto(f, mapa.get(f.clave)).filter(m => !(m === 'dia' && f.otroDia)).map(m => AVISO_OBSOLETO[m](f, mapa.get(f.clave))) : [])].join(' · ');
    await montarBoletos(c, { usuario_id: UID, indice: true, huerfanos: huerf, reservas: filas.map(f => ({ id: f.clave, titulo: f.titulo, detalle: detalle(f), d: f.d, sinArchivo: f.archivo === 'sin_archivo', sinReserva: f.archivo === 'no_guardado' && !!f.tipo && !f.codigo && !f.reservada, codigo: f.codigo })) });
  } catch (x) { if (x?.name !== 'CuentaCambio') c.textContent = tr('Tickets are not available on this browser.', 'Los boletos no están disponibles en este navegador.'); }
}
function viajeSub(sub) {
  const a = viajeAvance();
  const cuerpo = {
    stays: () => masHoteles(),
    transport: masTraslados, reservas: viajeReservas, juntos: masAcuerdos, moverse: masTransporte, docs: viajeDocs,
    actividad: () => `${masHistorial()}${masQuitados()}`,
  }[sub];
  return `<p class="vj-volver"><button type="button" class="liga" data-volver>${tr('Trip', 'Viaje')}</button></p><h2>${VIAJE_TIT()[sub]}</h2>${cuerpo()}`;
}
var VIA_INICIO = false; // (var: pintar puede correr antes) la pantalla de Viaje se abrió desde el inicio de Viaje: la entrada anterior del historial es ese inicio
// R5-7: al abrir una pantalla de Viaje el foco va a su título, y al volver, al botón que la abrió. Así quien usa teclado o lector de pantalla no empieza otra vez desde arriba.
function enfocarViaje(origen = null) {
  const n = origen ? $(`#t-mas [data-sub="${origen}"]`) : $('#t-mas h2'); if (!n) return;
  if (!origen) n.tabIndex = -1; n.focus({ preventScroll: true });
}
function viajeVolver() { if (VIA_INICIO && history.state?.it27 === NAV.s && history.state.sub === VSUB && VSUB) { try { history.back(); return; } catch { } } const de = VSUB; VSUB = null; NAV.sub = null; navEmpuja(navReemplaza); pintar(); scrollTo(0, 0); enfocarViaje(de); }
async function pMas() {
  if (VSUB && !VIAJE_SUBS.includes(VSUB)) VSUB = null;
  $('#t-mas').innerHTML = VSUB ? viajeSub(VSUB) : `<h2>${tr('Trip', 'Viaje')}</h2>${viajeInicio()}${bandejaHTML(E.por_confirmar, { buscar: (t, id) => (E[t] || []).find(r => String(r.id) === String(id)) || null })}${pegarHTML()}`;
  const dE = $('#d-elegir-hotel'); if (dE) dE.ontoggle = e => { if (e.target.open) montarElegirHotel(); };
  if (!VSUB) cargarHub();
  if (VSUB === 'actividad') cargarHistorial();
  if (VSUB === 'docs') montarDocs();
  masLigar($('#t-mas'));
}
// La cuenta (avatar de la cabecera): idioma y apariencia se aplican al tocar, en un bloque aparte del perfil; luego perfil, privacidad, conexiones, datos y sesión.
// C3: con qué cuenta se entró. La demo usa correos sintéticos; nunca se muestra el de otra persona.
const correoSesion = () => CACHE_ID || null; // integrador: en la demo no hay correo (ni sintético: la guarda de publicación no admite direcciones en web/); se dice «sesión de demostración»
async function pCuenta() {
  const { mio } = masDatosPerfil(), ot = NOMBRES[OTRO()];
  const salirH = `<p class="cta-salir"><small class="tenue res-salir-nota">${tr('Signing out removes the trip copy from this phone; it downloads again when you sign in. It also deletes your conversation with the assistant. Your saved tickets and anything not sent yet stay here.', 'Al cerrar sesión se quita de este teléfono la copia del viaje, que se baja otra vez al entrar. También se borra tu conversación con el asistente. Tus boletos guardados y lo que no se haya enviado se quedan aquí.')}</small><button id="salir">${tr('Sign out', 'Cerrar sesión')}</button> <button id="salir-todo" class="liga">${tr('Sign out on all my devices', 'Cerrar sesión en todos mis dispositivos')}</button></p>`;
  $('#t-cuenta').innerHTML = `<div class="cta-cab"><span class="avatar grande" style="background:var(--${YO})" aria-hidden="true">${esc(String(nombre(YO) || '?').trim().charAt(0).toUpperCase())}</span><div class="x"><h2>${esc(nombre(YO))}</h2>${(correoSesion() || DEMO) ? `<p class="tenue cta-sesion" id="cta-sesion">${esc(correoSesion() ? textoSesion(correoSesion(), IDIOMA === 'en') : tr('Demo session (no real account)', 'Sesión de demostración (sin cuenta real)'))}</p>` : ''}<p class="tenue">${ot ? tr(`Traveling with ${esc(ot)}.`, `Viajas con ${esc(ot)}.`) + ' ' : ''}${sinPerfil() ? '' : `<button type="button" class="liga" data-cta="apodo">${ot ? tr('Change how you call them', 'Cambiar cómo le dices') : tr('Add your travel partner\'s name', 'Pon el nombre de tu acompañante')}</button>`}</p></div></div>${PAQUETE.sencilla ? salirH : ''}
    <section class="cta-bloque" aria-labelledby="cta-ap"><h3 class="mas-h" id="cta-ap">${tr('Language and appearance', 'Idioma y apariencia')}</h3><p class="tenue">${tr('Changes here apply as soon as you tap them.', 'Lo que cambies aquí se aplica al tocarlo.')}</p>${botonesIdioma()}${fEntrevista(mio, 'apariencia')}</section>
    <section class="cta-bloque" aria-label="${esc(tr('My travel profile', 'Mi perfil de viaje'))}">${masPerfil()}</section>
    ${`<section class="cta-bloque" aria-labelledby="cta-pr"><h3 class="mas-h" id="cta-pr">${tr('Privacy: what you turn on', 'Privacidad: lo que prendes')}</h3>${masPrende()}</section>`}
    <section class="cta-bloque" aria-labelledby="cta-dt"><h3 class="mas-h" id="cta-dt">${tr('Connections and data', 'Conexiones y datos')}</h3>${masConexiones()}${masSinEnviar()}${masTelefono()}${masMisDatos()}</section>
    ${YO === 'osv' ? '<section class="cta-bloque" id="cta-estado" aria-labelledby="cta-estado-h"></section>' : ''}
    ${PAQUETE.sencilla ? '' : salirH}`;
  if (YO === 'osv') montarEstado($('#cta-estado'), { sb, demo: DEMO, en: IDIOMA === 'en', rol: YO }); // v53 OBS: solo el rol osv
  pintarConexiones(); $('#d-conexiones').ontoggle = e => { if (e.target.open && !CRED.lista) { CRED.estado = 'cargando'; pintarConexiones(); cargarCredenciales().then(pintarConexiones); } };
  masLigar($('#t-cuenta'));
  pintarTelefono(); probarBorrar();
}
// Lo que se toca en Viaje o en la cuenta (las dos pantallas comparten botones: acuerdos, interruptores, perfil, sesión).
function masLigar(sec) {
  const { mio, con } = masDatosPerfil();
  sec.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sub !== undefined) { VIA_INICIO = !VSUB; VSUB = b.dataset.sub; pintar(); scrollTo(0, 0); enfocarViaje(); return; }
    if (b.dataset.volver !== undefined) return viajeVolver();
    if (b.dataset.irTab) { TAB = b.dataset.irTab; VSUB = null; pintar(); scrollTo(0, 0); return; }
    if (b.dataset.planEd) { const p = vivos(E.plan).find(x => String(x.id) === b.dataset.planEd); if (p) formPlan(p); return; }
    if (b.dataset.planNob) { const id = b.dataset.planNob; escribe('plan', { id, sin_boleto: true }); toast(tr('Saved: no ticket needed.', 'Guardado: no requiere boleto.'), () => escribe('plan', { id, sin_boleto: false })); return; }
    if (b.dataset.planYa) { const p = vivos(E.plan).find(x => String(x.id) === b.dataset.planYa); if (p) formPlan(p, { foco: 'reservado' }); return; }
    if (b.dataset.cta === 'apodo') { const d = $('#f-perfil')?.closest('details'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } $('#f-perfil [name=apodo_otro]')?.focus({ preventScroll: true }); return; }
    if (b.dataset.rest) { const [tabla, id] = b.dataset.rest.split('|'); await restaurarFila(tabla, id, b); return; }
    if (b.dataset.pt) { const e = E.acuerdos.find(x => x.id === 'empate'); const r = await rpcCola('acordar_primer_turno', { p_quien: b.dataset.pt, p_acepto: true }, () => poner('acuerdos', { ...e, ['primer_turno_' + YO]: b.dataset.pt })); guardado(r, tr('Saved.', 'Guardado.')); return; }
    if (b.dataset.ac) { const a = E.acuerdos.find(x => x.id === b.dataset.ac); const r = await rpcCola('aprobar_acuerdo', { p_id: a.id, p_version: a.version ?? 1, p_acepto: !a[YO] }, () => poner('acuerdos', { ...a, [YO]: !a[YO] })); guardado(r, tr('Saved.', 'Guardado.')); }
    if (b.dataset.cred) return accionCredencial(b.dataset.cred, b.dataset.alcance);
    if (b.dataset.pegar !== undefined) return pegarConfirmacion();
    if (b.dataset.copiarCodigo !== undefined) return copiarCodigoCorreo(b);
    if (b.dataset.bandeja) return resolverBandeja(b.dataset.bandeja, b.dataset.accion);
    if (b.dataset.huerf && OUTBOX) { if (b.dataset.huerf === 'adoptar') { await OUTBOX.adoptarHuerfanos(); vaciarYa(); } else if (await confirmarApp(tr('Discard those changes?', '¿Descartar esos cambios?'), tr('Discard', 'Descartar'))) await OUTBOX.descartarHuerfanos(); HUERFANOS = (await OUTBOX.huerfanos()).length; pintar(); }
    if (b.dataset.tras || b.dataset.trasBoleto) formTraslado(E.traslados.find(t => t.id === (b.dataset.tras || b.dataset.trasBoleto)));
    // R9 · S01.1: «no requiere boleto» es una decisión explícita de la persona (van en coche, a pie…); se guarda en el traslado y se puede deshacer.
    if (b.dataset.trasSinnec) { const o = { d: +b.dataset.trasSinnec, de: b.dataset.de, a: b.dataset.a }; escribe('traslados', { d: o.d, de: o.de, a: o.a, quien: 'ambos', medio: null, boleto: NO_REQUIERE_BOLETO }); toast(tr('Saved: no ticket needed.', 'Guardado: no requiere boleto.')); return; }
    if (b.dataset.trasDia) { const [id, d] = b.dataset.trasDia.split('|'), t = vivos(E.traslados).find(x => x.id === id), antes = t?.d; if (t) { escribe('traslados', { id, d: +d }); toast(tr(`Saved: the transfer is now on ${diaMes(+d)}.`, `Guardado: el traslado queda el ${diaMes(+d)}.`), () => escribe('traslados', { id, d: antes })); } return; }
    if (b.dataset.trasReq) { const id = b.dataset.trasReq, nuevo = b.dataset.req === '1' ? null : NO_REQUIERE_BOLETO; escribe('traslados', { id, boleto: nuevo }); toast(nuevo ? tr('Saved: no ticket needed.', 'Guardado: no requiere boleto.') : tr('Back to needing a ticket.', 'Vuelve a requerir boleto.'), () => escribe('traslados', { id, boleto: nuevo ? null : NO_REQUIERE_BOLETO })); return; }
    if (b.dataset.hot) { const h = vivos(E.hoteles).find(x => x.id === b.dataset.hot); if (h) formHotel(h); }     if (b.dataset.hotPago) { const h = vivos(E.hoteles).find(x => x.id === b.dataset.hotPago); if (h) formPago({ hotel_id: h.id, comercio: corto(h.nombre, 40), categoria: 'hospedaje' }); }
    if (b.id === 'n-hotel') buscarHotel(); if (b.id === 'n-tras') formTraslado(); if (b.dataset.trasNuevo) formTraslado({ d: +b.dataset.trasNuevo, de: b.dataset.de, a: b.dataset.a, req: true });
    if (b.dataset.copiar !== undefined) { const i = b.previousElementSibling || b.parentElement.querySelector('input'); navigator.clipboard?.writeText(i.value); b.textContent = tr('Copied', 'Copiado'); }
    if (b.dataset.idioma) elegirIdioma(b.dataset.idioma);
    if (b.dataset.op) { const f = $('#f-perfil'); f.elements[`op_${b.dataset.op}`].value = b.dataset.v; document.querySelectorAll(`[data-op=${b.dataset.op}]`).forEach(x => { x.classList.toggle('on', x === b); if (x.getAttribute('role') === 'radio') { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; } else if (x === b) x.setAttribute('aria-pressed', 'true'); else x.removeAttribute('aria-pressed'); }); if (!APARIENCIA.includes(b.dataset.op)) BORRADOR_PERFIL = Object.fromEntries(new FormData(f)); if (b.dataset.op === 'vista') document.body.classList.toggle('noche', b.dataset.v === 'Night'); if (b.dataset.op === 'piel') aplicaPiel(b.dataset.v);
      if (APARIENCIA.includes(b.dataset.op)) { const k = b.dataset.op; guardarPref(k, b.dataset.v).then(res => res && guardado(res, tr('Saved.', 'Guardado.'))); if (BORRADOR_PERFIL) { delete BORRADOR_PERFIL['op_' + k]; if (!Object.keys(BORRADOR_PERFIL).length) BORRADOR_PERFIL = null; } } }
    if (b.id === 'exportar') return exportarDatos();
    if (b.id === 'salir' || b.id === 'salir-todo') {
      const todo = b.id === 'salir-todo', n = OUTBOX ? await OUTBOX.pendientes().catch(() => 0) : 0;
      const msg = (todo ? tr('Sign out on all your devices? ', '¿Cerrar sesión en todos tus dispositivos? ') : tr('Sign out on this phone only? ', '¿Cerrar sesión solo en este teléfono? ')) + textoCierre(n, IDIOMA === 'en') + tr(' Your conversation with the assistant is deleted from this phone.', ' Tu conversación con el asistente se borra de este teléfono.') + (!todo && sinSenal() ? tr(' There is no signal now: you will not be able to sign back in until there is.', ' Ahora no hay señal: no podrás volver a entrar hasta que haya.') : '');
      if (!(await confirmarApp(msg, tr('Sign out', 'Cerrar sesión')))) return;
      if (todo && !(await hayServidorSesion())) return alerta(tr('No connection: your other devices cannot be signed out now, so nothing was closed. Try again with signal, or sign out on this phone only.', 'Sin conexión: ahora no se puede cerrar en tus otros dispositivos, así que no se cerró ninguna sesión. Inténtalo con señal o cierra solo en este teléfono.'));
      // Decisión del dueño (16-dic-2026): cerrar sesión no borra lo no enviado ni los boletos; quedan en su almacén, ligados a esta cuenta.
      toast(tr('Signing out…', 'Cerrando sesión…'));
      detenerCola(); cerrarBoletos(); await cerrarSesionAuth(todo ? 'global' : 'local'); salirLocal();
    }
    if (b.id === 'r9-vaciar-copia') { if (await confirmarApp(tr('Clear the saved copy of the trip on this phone? It loads again when you have signal. Unsent changes are not touched.', '¿Vaciar la copia guardada del viaje en este teléfono? Vuelve a cargarse cuando tengas señal. Los cambios sin enviar no se tocan.'), tr('Clear copy', 'Vaciar copia'))) { try { localStorage.removeItem('it27cache'); localStorage.removeItem('it27hora'); } catch { } toast(tr('Copy cleared.', 'Copia vaciada.')); pintarTelefono(); } }
    if (b.id === 'r9-quitar-boletos') { if (await confirmarApp(tr('Remove the tickets saved on this phone? The booking stays; you can save the file again later.', '¿Quitar los boletos guardados en este teléfono? La reserva se queda; puedes guardar el archivo otra vez después.'), tr('Remove tickets', 'Quitar boletos'))) { try { for (const x of await r9ListarBoletos()) await r9BorrarBoleto(x.reserva_id); } catch { } toast(tr('Tickets removed from this phone.', 'Boletos quitados de este teléfono.')); pintarTelefono(); } }
    if (b.id === 'r9-descartar-cola') { const n = OUTBOX ? await OUTBOX.pendientes() : 0; if (n && await confirmarApp(tr(`Discard ${n} unsent ${n === 1 ? 'change' : 'changes'}? They will be lost for good.`, `¿Descartar ${n} ${n === 1 ? 'cambio sin enviar' : 'cambios sin enviar'}? Se pierden para siempre.`), tr('Discard', 'Descartar'))) { await OUTBOX.descartarTodo(); pintar(); } }
    if (b.id === 'r9-borrar-btn') return borrarMiCuenta();
  };
  sec.querySelectorAll('[data-con]').forEach(i => i.onchange = async () => {
    const r = { ...(mio?.respuestas || {}), conecta: { ...con, [i.dataset.con]: i.checked } };
    const ok = await escribe('perfil', { rol: YO, respuestas: r, editado: new Date().toISOString() }, 'rol');
    if (!ok) { i.checked = !i.checked; return; } // P13: si no se guardó, el interruptor regresa a como estaba
    i.nextElementSibling.querySelector('em').textContent = i.checked ? tr('On', 'Sí') : tr('Off', 'No'); guardado(ok, i.checked ? tr('Turned on. You can turn it off whenever you want.', 'Prendido. Lo puedes apagar cuando quieras.') : tr('Turned off. Nothing new is shared from now on.', 'Apagado. Desde ahora ya no se comparte nada nuevo.'));
  });
  const f = sec.querySelector('#f-perfil'); if (f) f.oninput = f.onchange = () => { BORRADOR_PERFIL = Object.fromEntries(new FormData(f)); };
  if (f) f.onsubmit = async e => { e.preventDefault(); const datosF = Object.fromEntries(new FormData(f)); BORRADOR_PERFIL = null; for (const k of APARIENCIA) delete datosF['op_' + k]; /* LED-269: la apariencia ya se guardó al tocarla; este formulario no la pisa con un valor viejo */ const res = await escribe('perfil', { rol: YO, respuestas: { ...(mio?.respuestas || {}), ...datosF }, listo: true, editado: new Date().toISOString() }, 'rol'); guardado(res, tr('Profile saved.', 'Perfil guardado.')); };
}
// Historial en lenguaje de viajero: quién cambió qué (sin las operaciones internas de la base). Se pide al abrir su panel; un repintado reutiliza lo leído (2 min).
let HIST_C = { t: 0, datos: null, lim: 120, n: 25, pidiendo: false };
// A3: se muestran 25 a la vez; «Ver más» enseña otros 25 de lo ya cargado y, si se acabó lo cargado, pide más al servidor sin perder lo que ya se ve.
function htmlHistorial() {
  const roles = { osv: nombre('osv'), lau: nombre('lau') }, en = IDIOMA === 'en', todo = histLista(HIST_C.datos, roles, en, 100000), h = todo.slice(0, HIST_C.n);
  if (!h.length) return tr('No changes yet.', 'Todavía no hay cambios.');
  const hayMas = todo.length > HIST_C.n || (HIST_C.datos || []).length >= HIST_C.lim;
  return h.map(x => `<div class="r9-h"><p>${esc(new Date(x.t).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}: ${esc(x.texto)}</p>${x.completo || x.detalle?.length ? `<details class="r9-det"><summary>${tr('Details', 'Detalle')}</summary>${x.completo ? `<p class="r9-largo">${esc(x.completo)}</p>` : ''}${x.detalle.map(d => `<p><b>${esc(d.campo)}</b>: ${d.solo ? esc(String(d[d.solo]).slice(0, 600)) : `${esc(String(d.antes).slice(0, 600))} → ${esc(String(d.despues).slice(0, 600))}`}</p>`).join('')}</details>` : ''}</div>`).join('')
    + (hayMas ? `<p><button type="button" class="liga" id="hist-mas">${tr('Show more', 'Ver más')}</button></p>` : `<p class="tenue">${tr('That is everything loaded.', 'Eso es todo lo cargado.')}</p>`);
}
function pintarHistorial() {
  const n = $('#bit'); if (!n) return; n.innerHTML = htmlHistorial();
  // A5: el aviso de «no se pudo pedir más» se queda a la vista hasta el siguiente intento.
  if (HIST_C.msg) { const m = document.createElement('p'); m.className = 'r9-h-msg'; m.setAttribute('role', 'status'); m.textContent = HIST_C.msg; n.append(m); }
  const b = n.querySelector('#hist-mas'); if (b) b.onclick = async () => {
    HIST_C.msg = '';
    const todo = histLista(HIST_C.datos, { osv: nombre('osv'), lau: nombre('lau') }, IDIOMA === 'en', 100000), antes = HIST_C.n;
    HIST_C.n += 25;
    // Lo ya cargado se ve siempre primero; solo cuando no queda nada cargado por mostrar se le pide más al servidor.
    if (todo.length > antes || HIST_C.datos.length < HIST_C.lim) return pintarHistorial();
    if (!sb || !navigator.onLine) { HIST_C.n = antes; HIST_C.msg = tr('No connection. Try again when you have signal.', 'Sin conexión. Inténtalo cuando tengas señal.'); return pintarHistorial(); }
    HIST_C.lim += 120; b.disabled = true;
    if (!(await cargarHistorial(true))) { HIST_C.lim -= 120; HIST_C.n = antes; HIST_C.msg = tr('Couldn\'t get more right now. Try again.', 'No se pudo traer más por ahora. Inténtalo otra vez.'); pintarHistorial(); }
  };
}
// Devuelve true si la lectura salió bien (o si la copia reciente basta), false si no se pudo pedir.
async function cargarHistorial(forzar = false) {
  if (!sb || !navigator.onLine) return false;
  if (!forzar && HIST_C.datos && Date.now() - HIST_C.t < 120000) { pintarHistorial(); return true; }
  if (HIST_C.pidiendo) return false; HIST_C.pidiendo = true;
  let bien = false;
  try {
    const { data, error } = await sb.from('bitacora').select('tabla,fila,accion,quien,t,antes,despues').neq('tabla', 'votos').order('t', { ascending: false }).limit(HIST_C.lim);
    if (error) { if (!HIST_C.datos) { const n = $('#bit'); if (n) n.textContent = tr('The history could not be loaded right now.', 'No se pudo cargar el historial en este momento.'); } }
    else { HIST_C.datos = data || []; HIST_C.t = Date.now(); bien = true; pintarHistorial(); }
  } catch { if (!HIST_C.datos || bien) { bien = false; const n = $('#bit'); if (n) n.textContent = tr('The history could not be loaded right now.', 'No se pudo cargar el historial en este momento.'); } }
  HIST_C.pidiendo = false;
  return bien;
}

const OPC = { comida: ['I eat anything', 'Vegetarian, with cheese and eggs', 'Vegan', 'No seafood'], novedad: ['1', '2', '3', '4', '5'], ritmo: ['One big thing, the rest free', 'Two or three things, with breaks', 'As much as fits'], plan: ['1', '2', '3', '4', '5'], moneda: PAQUETE.dinero.perfil, evito: ['Nothing in particular', 'No seafood at all'], vista: ['Day', 'Night'], piel: PAQUETE.piel.opciones };
// Los valores guardados en el perfil son estas claves en inglés; la etiqueta se muestra en el idioma de cada quien.
// v52: la respuesta de «evito» que se retiró (la de v51 y antes) se muestra como «Nothing in particular»; no se reescribe en el servidor.
const OPC_ES = { 'No seafood at all': 'Nada de mariscos', 'One big thing, the rest free': 'Una cosa grande y lo demás libre', 'Two or three things, with breaks': 'Dos o tres cosas, con pausas', 'As much as fits': 'Todo lo que quepa', 'Day': 'Día', 'Night': 'Noche', 'I eat anything': 'Como de todo', 'Vegetarian, with cheese and eggs': 'Sin carne, con queso y huevo', 'Vegan': 'Solo plantas', 'No seafood': 'Sin mariscos', 'Relaxed': 'Tranquilo', 'Medium': 'Medio', 'Full speed': 'A todo gas', 'Nothing in particular': 'Nada en particular', 'Seafood in general': 'Mariscos en general' };
const etqOpc = o => tr(o, OPC_ES[o] || o);
const EVITO_RETIRADO = /tank/i, evitoVigente = v => EVITO_RETIRADO.test(v || '') ? 'Nothing in particular' : v;
const ESENCIAL = ['comida', 'evito', 'novedad', 'ritmo', 'plan'], APARIENCIA = ['vista', 'piel', 'moneda'];
// LED-269: UNA fuente de verdad para la apariencia y la moneda: perfil.respuestas.op_vista / op_piel / op_moneda de MI fila. Se guarda al tocar, partiendo de la fila más reciente
// (no de una copia vieja del formulario); el formulario, el repintado y la exportación leen de ahí.
async function guardarPref(k, v) {
  if (!YO) return null;
  const act = miPerfil();
  return escribe('perfil', { rol: YO, respuestas: { ...act, ['op_' + k]: v }, editado: new Date().toISOString() }, 'rol');
}
// Reglas de comida del VIAJE (mandan; el perfil personal solo las afina). Se leen de aquí, no de las respuestas del perfil.
const reglasViajeBase = () => YO === 'lau'
  ? tr(`you eat vegetarian (cheese and eggs are fine); ${nombre('osv')} wants meat or seafood in about 2 of every 3 meals`, `tú comes vegetariano (con queso y huevo); ${nombre('osv')} quiere carne o mariscos en unas 2 de cada 3 comidas`)
  : tr(`you want meat or seafood in about 2 of every 3 meals; ${nombre('lau')} is vegetarian (eats cheese and eggs)`, `tú quieres carne o mariscos en unas 2 de cada 3 comidas; ${nombre('lau')} es vegetariana (come queso y huevo)`);
const EXTREMOS = { novedad: [['Somewhere new, even if it flops', 'Somewhere I know I\'ll like'], ['Lo desconocido, aunque salga mal', 'Lo conocido, que sé que me gusta']], plan: [['Everything booked', 'Make it up as we go'], ['Todo reservado', 'Sobre la marcha']] };
const ETQ = () => tr({ novedad: 'New or familiar?', plan: 'Plan or wing it?', vista: 'Appearance', piel: 'Style', moneda: 'Your currency (to see what you spend in it)', comida: 'How you eat', ritmo: 'Your pace', evito: 'What you\'d rather avoid' }, { novedad: '¿Algo nuevo o algo seguro?', plan: '¿Planear o improvisar?', vista: 'Apariencia', piel: 'Estilo', moneda: 'Tu moneda (para ver lo que gastas en ella)', comida: 'Cómo comes', ritmo: 'Tu ritmo', evito: 'Lo que prefieres evitar' });
const PREG = () => tr([['ver', 'What you most want to see or do', PAQUETE.txt.ej_ver[0]], ['no', 'What you don\'t want to do', 'E.g. lines longer than an hour'], ['gustos', 'What you\'re craving to eat', PAQUETE.txt.ej_gustos[0]], ['solo', 'What you want to do on your own', 'E.g. a morning of shopping'], ['mascota', 'Your pet\'s name, if you have one', 'E.g. Toby']],
  [['ver', 'Lo que más quieres ver o hacer', PAQUETE.txt.ej_ver[1]], ['no', 'Lo que no quieres hacer', 'Ej. filas de más de una hora'], ['gustos', 'Lo que se te antoja comer', PAQUETE.txt.ej_gustos[1]], ['solo', 'Lo que quieres hacer por tu cuenta', 'Ej. una mañana de compras'], ['mascota', 'Cómo se llama tu mascota, si tienes', 'Ej. Toby']]);
var BORRADOR_PERFIL = null; // (var: el repintado puede correr antes de llegar a esta línea) lo tocado en «Mi perfil» que aún no se guarda: sobrevive a cualquier repintado
function fEntrevista(p, solo = '') {
  const r = { ...(p?.respuestas || {}), ...(BORRADOR_PERFIL || {}) };
  r.op_evito = evitoVigente(r.op_evito);
  const pu = (q => q ? cap(q.toLowerCase()) : '')(new URLSearchParams(location.search).get('piel')), puOk = !!(pu && PIELES[pu]); // ?piel=… en la dirección manda sobre lo guardado: se ve cuál se está usando
  const efectivo = k => k === 'piel' && puOk ? pu : k === 'vista' && !r.op_vista ? (document.body.classList.contains('noche') ? 'Night' : 'Day') : k === 'piel' && !r.op_piel ? 'Memphis' : r['op_' + k]; // (ola 3) sin elección guardada se marca la que se está viendo
  const grupo = ks => ks.map(k => { const os = OPC[k], ex = EXTREMOS[k]; return `<div class="opciones ${ex ? 'escala' : ''}" role="${ex ? 'radiogroup' : 'group'}" aria-label="${esc(ETQ()[k])}"><span>${ETQ()[k]}</span><input type="hidden" name="op_${k}" value="${esc(r['op_' + k] || '')}"${solo ? ' form="f-perfil"' : ''}>${ex ? `<small class="extremo">${tr(...ex.map(x => x[0]))}</small>` : ''}${os.filter(o => !(k === 'piel' && o === PAQUETE.piel.propia && !pielPropiaLista())).map((o, oi, lista) => { const prox = k === 'piel' && o === PAQUETE.piel.propia && !pielPropiaLista(), sel = efectivo(k) === o; const foco = sel || (oi === 0 && !lista.some(x => efectivo(k) === x)); return `<button type="button" class="${sel ? 'on' : ''}" ${ex ? `role="radio" aria-checked="${sel}" tabindex="${foco ? 0 : -1}"` : sel ? 'aria-pressed="true"' : ''} data-op="${k}" data-v="${esc(o)}" ${prox ? 'disabled aria-disabled="true"' : ''} ${ex ? `aria-label="${esc(ETQ()[k] + ': ' + tr(`${o} of 5`, `${o} de 5`) + (oi === 0 ? ', ' + tr(...ex.map(x => x[0])) : oi === lista.length - 1 ? ', ' + tr(...ex.map(x => x[1])) : ''))}"` : ''}>${ex ? '' : prox ? tr(...PAQUETE.piel.proxima) : etqOpc(o)}</button>`; }).join('')}${ex ? `<small class="extremo">${tr(...ex.map(x => x[1]))}</small>` : ''}${k === 'piel' && puOk ? `<small class="nota-piel" role="note">${tr(`This page was opened with ?piel=${esc(pu)}, so that style is shown. Your saved choice is used when you open the app without it.`, `Esta página se abrió con ?piel=${esc(pu)}, así que se ve ese estilo. Tu elección guardada se usa cuando abres la app sin eso.`)}</small>` : ''}</div>`; }).join('');
  if (solo === 'apariencia') return grupo(['vista', 'piel']);
  return `<form id="f-perfil"><p class="tenue">${tr('Recommendations and the day plan use these answers. Until you fill them in, what you see is general, not personal.', 'Las recomendaciones y el plan del día usan estas respuestas. Mientras no las llenes, lo que ves es general, no personal.')}</p><label>${tr('Your travel partner\'s name', 'El nombre de tu acompañante')}<input type="text" name="apodo_otro" maxlength="24" autocomplete="off" value="${esc(r.apodo_otro || '')}"></label>${grupo(ESENCIAL)}
    ${grupo(['moneda'])}
    <details class="mas-filas"><summary>${tr('Tell us more, if you feel like it', 'Cuéntanos más, si quieres')}</summary>${PREG().map(([k, q, ph]) => `<label>${q}<textarea name="${k}" rows="2" placeholder="${ph}">${esc(r[k] || '')}</textarea>${k === 'mascota' ? `<small class="ayuda-campo">${tr('Only used to add a to-do: arrange who looks after it while you travel.', 'Solo sirve para agregar un pendiente: encontrar quién la cuide mientras viajan.')}</small>` : ''}</label>`).join('')}</details>
    <button class="prim">${tr('Save my profile', 'Guardar mi perfil')}</button></form>`;
}

// Sin llaves (decisión del 9-dic): el servidor responde {disponible:false, motivo:'sin_llave'}. Entonces la entrada del
// asistente (y la lectura de tickets, que usa el mismo modelo) se OCULTA: nunca un error ni un botón muerto. En la demo no hay servidor.
// El asistente nunca se esconde por una falla: antes, un solo «no disponible» quitaba su botón 12 horas. Solo la demo sin ?asistente lo trae apagado.
let ASIS_OFF = DEMO && !new URLSearchParams(location.search).has('asistente');
try { localStorage.removeItem('it27-asistente'); } catch { }
// Si nadie contesta, la app enseña lo que ella sabe del día que se está viendo: datos del plan, dichos como tales, sin hacerlos pasar por respuesta.
function planSinAsistente() {
  if (sinCargaDe('dia:vacio').length || sinCargaDe('asistente:fecha').length) return '';
  const acts = vivos(E.plan).filter(p => +p.d === DIA && !p.cancelada).map(p => [p.h || '', txt(p, 'txt') + (p.quien && p.quien !== 'ambos' ? ` (${nombre(p.quien)})` : '')]); // R6-1: lo que es de uno solo lleva su nombre, como en Día
  const tras = vivos(E.traslados).filter(t => +t.d === DIA).map(t => [t.sale || '', [ciu(t.de), ciu(t.a)].filter(Boolean).join(' → ')]);
  const xs = [...acts, ...tras].sort((a, b) => String(a[0] || '99').localeCompare(String(b[0] || '99')));
  return `<div class="as-local"><p><b>${tr(`The assistant didn't answer. This is what your plan has for ${diaLargo(DIA)}:`, `El asistente no contestó. Esto es lo que tiene tu plan para el ${diaLargo(DIA).toLowerCase()}:`)}</b></p>${xs.length ? `<ul>${xs.map(([h, t]) => `<li>${h ? `<b>${esc(h)}</b> ` : ''}${esc(t)}</li>`).join('')}</ul>` : `<p>${tr('Nothing written down.', 'No hay nada anotado.')}</p>`}</div>`;
}
function pintarAsistente() {
  for (const s of ['#h-as', '#asistente']) /* [ola 1 A04] la foto del recibo (#ticket-l) no depende del asistente */ document.querySelectorAll(s).forEach(el => { el.hidden = ASIS_OFF; el.classList.toggle('sin-asistente', ASIS_OFF); });
  document.body.classList.toggle('sin-asistente', ASIS_OFF);
}
// Asistente: entiende una frase y propone cambios; nada se guarda sin tu sí
// [ola 1] Historial de la conversación (solo en este teléfono), de dónde salen las reglas de comida, y la tarjeta de autorización con duración y lugar.
// [R9 S06.3] El hilo es de esta cuenta y de este viaje en este teléfono: la llave lleva el usuario (no solo el rol) y las fechas del viaje.
const HIST_K = () => `it27-as-hist-${UID || YO}-${VIAJE.inicio || 'sin-viaje'}`;
const histCarga = () => { try { const h = JSON.parse(LS.get(HIST_K()) || '[]'); return Array.isArray(h) ? h.slice(-20) : []; } catch { return []; } };
// [ola 4] Lo que se manda al servidor es lo mismo que el panel muestra: los últimos HIST_ENVIA turnos del historial visible (pregunta y respuesta), con tope de caracteres, recortando por el principio.
const HIST_ENVIA = 6, HIST_CAR = 1500, HIST_TOTAL = 7000;
const histParaEnviar = h => { const m = []; for (const x of h.slice(-HIST_ENVIA)) { const q = String(x.q || '').slice(0, HIST_CAR), a = String(x.r || '').slice(0, HIST_CAR); if (q && a) m.push({ role: 'user', content: q }, { role: 'assistant', content: a }); } let t = m.reduce((n, x) => n + x.content.length, 0); while (m.length && t > HIST_TOTAL) { t -= m.shift().content.length; t -= m.shift().content.length; } return m; };
const histGuarda = h => { try { LS.set(HIST_K(), JSON.stringify(h.slice(-20))); } catch { } };
// [R9 vuelta 6a · A1] La línea de estado la escribe la APP, no el modelo: dice qué pasó de verdad en ese turno. Sale siempre, sin depender de ningún reconocedor.
// e = { k: 'sin' | 'prop' | 'ok', a: [{ tabla, d, txt, h, p }] }. 'prop' (propuesta pendiente) solo vale mientras la tarjeta está a la vista; en el historial ya caducó.
function estadoAsTxt(e, vivo) {
  // [7c · A5, A6] e.n = lo que NO se agregó y por qué ({ txt, m }): la propuesta cambió, quedó bloqueada o el servidor rechazó el envío pendiente
  const noAgregado = (e?.n || []).map(x => `${x.txt}${x.m ? ' (' + x.m + ')' : ''}`).join('; ');
  // [8a · A1c, A14] lo que la línea añade: el aviso fijo cuando el texto de arriba podría sonar a cambio hecho, y el recorte de propuestas
  const extra = [e?.rec ? tr(`Only the first ${MAX_TARJETAS} suggestions are shown; the rest were dropped.`, `Solo se muestran las primeras ${MAX_TARJETAS} propuestas; el resto se descartó.`) : '',
    e?.m && PROPONER_MOVER ? (e.k === 'ok' && e.a?.length ? tr('If it says above that something already changed, it didn\'t: the assistant does not move, remove, book or pay on its own; only what you confirmed with its button was applied.', 'Si arriba dice que ya cambió algo, no cambió: el asistente no mueve, quita, reserva ni paga por su cuenta; solo se aplicó lo que confirmaste con su botón.') : tr('If it says above that something already changed, it didn\'t: the assistant does not move, remove, book or pay on its own; nothing was applied.', 'Si arriba dice que ya cambió algo, no cambió: el asistente no mueve, quita, reserva ni paga por su cuenta; nada se aplicó.'))
    : e?.m ? (e.k === 'ok' && e.a?.length ? tr('If it says above that something already changed, it didn\'t: the assistant cannot move, delete, book or pay; only what you confirmed was saved.', 'Si arriba dice que ya cambió algo, no cambió: el asistente no puede mover, borrar, reservar ni pagar; solo se guardó lo que confirmaste.') : tr('If it says above that something already changed, it didn\'t: the assistant cannot move, delete, book or pay; nothing was applied.', 'Si arriba dice que ya cambió algo, no cambió: el asistente no puede mover, borrar, reservar ni pagar; nada se aplicó.')) : ''].filter(Boolean).join(' ');
  const base = estadoAsBase(e, vivo, noAgregado);
  return extra ? base.replace(/\.$/, '') + '. ' + extra : base;
}
function estadoAsBase(e, vivo, noAgregado) {
  if (e?.mv) return estadoAsMover(e, vivo, noAgregado); // [r4b] un turno con propuestas de mover o quitar (solo con PROPONER_MOVER)
  if (e?.k === 'ok' && e.a?.length) return e.a.map(x => (x.tabla === 'plan' ? tr(`Added to day ${x.d}: ${x.txt}${x.h ? ' · ' + x.h : ''}`, `Agregado al día ${x.d}: ${x.txt}${x.h ? ' · ' + x.h : ''}`) : tr(`Added to your tasks: ${x.txt}`, `Agregado a tus tareas: ${x.txt}`)) + (x.p ? tr(' (waiting to send)', ' (pendiente de enviar)') : '')).join('. ') + (noAgregado ? tr(`. Not added: ${noAgregado}`, `. No se agregó: ${noAgregado}`) : '');
  if (e?.k === 'sin') return tr('No changes to your trip', 'Sin cambios en tu viaje');
  if (e?.k === 'prop' && vivo) return tr('Nothing added yet: review the proposal below', 'Nada se ha agregado todavía: revisa la propuesta de abajo');
  return tr('Nothing was added', 'No se agregó nada') + (noAgregado ? ': ' + noAgregado : '');
}
// [r4b] La línea «De la app» de un turno con mover o quitar: lo que de verdad se aplicó (agregado, movido o quitado), lo que no y por qué.
function estadoAsMover(e, vivo, noAgregado) {
  const uno = x => (x.op === 'mover' ? tr(`Moved to day ${x.d}: ${x.txt}${x.h ? ' · ' + x.h : ''}`, `Movido al día ${x.d}: ${x.txt}${x.h ? ' · ' + x.h : ''}`) : x.op === 'quitar' ? tr(`Removed from the plan: ${x.txt}`, `Quitado del plan: ${x.txt}`)
    : x.tabla === 'plan' ? tr(`Added to day ${x.d}: ${x.txt}${x.h ? ' · ' + x.h : ''}`, `Agregado al día ${x.d}: ${x.txt}${x.h ? ' · ' + x.h : ''}`) : tr(`Added to your tasks: ${x.txt}`, `Agregado a tus tareas: ${x.txt}`)) + (x.p ? tr(' (waiting to send)', ' (pendiente de enviar)') : '');
  const no = noAgregado ? tr(`Not applied: ${noAgregado}`, `No se aplicó: ${noAgregado}`) : '';
  if (e.a?.length) return [e.a.map(uno).join('. '), no, e.k === 'prop' && vivo ? tr('The other suggestions below are still waiting for your tap', 'Las otras propuestas de abajo siguen esperando tu toque') : ''].filter(Boolean).join('. ');
  if (e.k === 'prop' && vivo) return tr('Nothing changed yet: review the proposal below', 'Nada ha cambiado todavía: revisa la propuesta de abajo') + (no ? '. ' + no : '');
  return tr('Nothing was changed', 'No se cambió nada') + (no ? ': ' + noAgregado : '');
}
// [8a · A15] Solo la línea del turno vigente (vivo) es una región con nombre; las del historial son texto dentro del registro: un nombre único, sin repetirse por turno.
const estadoAsHTML = (e, vivo) => `<div class="as-estado"${vivo ? ` role="region" aria-label="${tr('Trip status after this answer', 'Estado del viaje tras esta respuesta')}"` : ''} data-estado="${e?.k === 'ok' && e.a?.length ? 'ok' : e?.k === 'sin' ? 'sin' : e?.k === 'prop' && vivo ? 'prop' : 'no'}"><span class="as-estado-rot"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7v4.2M8 4.6v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>${tr('From the app', 'De la app')}</span><span class="as-estado-txt">${esc(estadoAsTxt(e, vivo))}</span></div>`;
// [R9 vuelta 7c · A4] La respuesta nueva y su línea «De la app» se traen a la vista: el diálogo se desplaza (sin mover el foco, sin animación) lo mínimo para que el bloque
// (respuesta + línea) quede entero dentro de la parte visible; si el bloque es más alto que el espacio, queda a la vista el FINAL (la línea) y el inicio se alcanza desplazando hacia arriba.
function verTurnoAs() {
  const d = document.getElementById('dlg'), r = document.getElementById('as-r'); if (!d?.open || !r) return;
  const lin = [...r.querySelectorAll('.as-estado')].pop(), ini = r.firstElementChild; if (!ini) return;
  const base = d.getBoundingClientRect().top + d.clientTop, pos = el => el.getBoundingClientRect().top - base + d.scrollTop;
  const alto = d.clientHeight, aire = 10, arriba = pos(ini) - aire, abajo = pos(lin || r.lastElementChild || ini) + (lin || r.lastElementChild || ini).getBoundingClientRect().height + aire;
  let t = d.scrollTop;
  if (abajo - arriba <= alto) { if (arriba < t) t = arriba; else if (abajo > t + alto) t = abajo - alto; } else t = abajo - alto;
  if (Math.abs(t - d.scrollTop) > 0.5) d.scrollTop = Math.max(0, t);
}
const traerTurnoAs = () => { verTurnoAs(); requestAnimationFrame(verTurnoAs); };
// [7c · A6] Un alta que quedó «pendiente de enviar» se sigue hasta el final: cuando la cola la envía, la línea de ese turno dice «Agregado»; si el servidor la rechaza, dice que no se pudo guardar y por qué.
// [8a · A12] Tiempo máximo de espera de una respuesta (50 s); en la demo se puede acortar con ?as_tope=ms para probarlo
const AS_TOPE_MS = () => (DEMO && Number(new URLSearchParams(location.search).get('as_tope'))) || 50000; // el servidor hace hasta dos intentos (28 + 16 s)
const AS_ESPERA = [], FALLO_FILA = new Map(); let AS_TURNO = null, AS_PINTAH = null;
async function revisarEstadoAs() {
  if (!AS_ESPERA.length || !OUTBOX) return;
  let cola; try { cola = new Set((await OUTBOX.lista()).filter(e => e.modo !== 'rpc' && e.fila?.id !== undefined).map(e => e.tabla + ':' + e.fila.id)); } catch { return; }
  for (let i = AS_ESPERA.length - 1; i >= 0; i--) {
    const w = AS_ESPERA[i]; if (cola.has(w.llave)) continue;
    const motivo = FALLO_FILA.get(w.llave), item = w.item, turno = w.turno; AS_ESPERA.splice(i, 1);
    if (motivo !== undefined || !(E[w.tabla] || []).some(x => x.id === w.id)) { turno.e.a = turno.e.a.filter(x => x !== item); (turno.e.n ||= []).push({ txt: item.txt, m: tr('could not be saved: ', 'no se pudo guardar: ') + (motivo || tr('the server did not accept it', 'el servidor no lo aceptó')) }); if (!turno.e.a.length) turno.e.k = 'no'; } else item.p = false;
    try { const h = histCarga(), x = h.find(y => y.t === turno.t); if (x) { x.e = turno.e; histGuarda(h); } } catch { }
    const el = document.querySelector('#as-r .as-estado'); if (el && w.vivo?.() ) { el.outerHTML = estadoAsHTML(turno.e, true); traerTurnoAs(); }
    // [8a · A6b] con el diálogo abierto, la línea del historial también pasa de «pendiente de enviar» a su estado final, sin cerrar y reabrir
    try { if (AS_PINTAH && document.getElementById('dlg')?.open && document.getElementById('as-h')) AS_PINTAH(histCarga()); } catch { }
  }
}
const histHTML = h => h.length ? `<div class="as-hist-cab"><b>${tr('Earlier in this chat', 'Antes en esta conversación')}</b><button type="button" class="liga" id="as-hist-borra">${tr('Clear history', 'Borrar historial')}</button></div><p class="tenue as-solo">${tr('Saved only on this phone, for this account and trip. Clearing it also stops sending it to the assistant.', 'Se guarda solo en este teléfono, para esta cuenta y este viaje. Al borrarlo también deja de mandarse al asistente.')}</p><div class="as-hist" role="log" aria-live="off" tabindex="0" aria-label="${tr('Earlier questions and answers', 'Preguntas y respuestas anteriores')}">${h.map(x => `<p class="as-q">${tr('You', 'Tú')}: ${esc(x.q)}</p><p class="as-a">${mdAsistente(x.r)}</p>${x.e ? estadoAsHTML(x.e, false) : ''}`).join('')}</div>` : '';
// [v53 r2, ASI-05] Para probar el aviso de cifras sin comprobar en la demo: pregunta algo que lleve «12:30» (la respuesta de ejemplo cita 12:30 y 45, que no están en los datos).
const respuestaDemo = (d, texto = '') => ({ ...(/12:30/.test(texto) ? { correcciones: ['hora_fuera_del_contexto:12:30', 'monto_fuera_del_contexto:45'] } : {}), respuesta: tr('(Demo) This is an example answer with made-up data. In the real app I read your plan, transfers, hotels and tasks.', '(Demo) Esta es una respuesta de ejemplo con datos inventados. En la app real leo tu plan, traslados, hoteles y tareas.') + (/12:30/.test(texto) ? tr(` Example: dinner at 12:30 for 45 ${BASE}.`, ` Ejemplo: cena a las 12:30 por 45 ${BASE}.`) : ''), cambios: [{ tabla: 'plan', d, h: '20:30', quien: 'ambos', txt: PAQUETE.txt.demo_cena[0], lugar: PAQUETE.txt.demo_cena[1], dur_min: 90 }, { tabla: 'plan', d, h: null, quien: null, txt: 'Paseo de ejemplo', lugar: null, dur_min: null }] });
// Tarjeta de autorización: lo que se va a añadir, con su duración y su lugar (o diciendo que faltan)
// [R9 S06.5] Lo que una propuesta cambia, quién la pide y a qué afecta. El «a qué afecta» sale de revisar() (los mismos avisos de To do) aplicando la propuesta a una copia.
const estadoRevisar = () => ({ ...E, votos: VOT(), votos_enviados: ENV(), ciudades: CIUDAD_NOCHE, yo: YO });
function afectaTxt(c) {
  // s_vuelta7a: «sin avisos nuevos» solo se dice si todas las tablas de las que dependen los avisos se leyeron.
  const faltan = c.tabla === 'plan' ? sinCargaDe('conteo:pendientes') : [];
  if (faltan.length) return tr(`Effects can't be checked: couldn't load ${partes(faltan, IDIOMA === 'en').join(', ')}`, `No se pueden calcular los efectos: no se pudo cargar ${partes(faltan).join(', ')}`);
  const b = bloqueoPropuesta(c, E); if (b) return `<span class="as-falta">${tr('Blocked: ', 'Bloqueada: ')}${esc(b.motivo)}</span>`;
  const nc = noCabePropuesta(c, E, encajeAs(c)); if (nc) return `<span class="as-falta">${esc(nc)}</span>`; // v53 (ASI-01): la misma regla y el mismo texto que «Agregar al día»
  const a = afectaPropuesta(c, estadoRevisar(), new Date());
  return a === null ? tr('Effects show once time and participant are set', 'Los efectos se ven al elegir hora y participante') : a.length ? `${tr('Affects', 'Afecta')}: ${a.map(esc).join(' · ')}` : `${tr('Affects', 'Afecta')}: ${tr('no new warnings', 'sin avisos nuevos')}`;
}
// v53 (ASI-01): la disponibilidad de quien va ese día (la misma de «Agregar al día»: dispDia) y el horario del lugar si es una recomendación conocida.
const encajeAs = c => { const d = c.d || DIA, r = c.quien ? recoPorNombre(c.lugar) || recoPorNombre(c.txt) : null; return c.tabla === 'plan' && c.quien ? { disp: dispDia(d, c.quien), ...(r ? { franjas: franjasReco(r, d) } : {}), viaje: viajeDesde(Number(c.lat) ? c : r, d), yo: YO } : {}; };
function lineasPropuesta(c) {
  const antes = c.tabla === 'plan' ? tr('not in the plan yet', 'todavía no está en el plan') : tr('no such task yet', 'todavía no existe esa tarea');
  const despues = c.tabla === 'plan' ? [sinCargaDe('asistente:fecha').length ? tr(`Day ${c.d || DIA}`, `Día ${c.d || DIA}`) : diaMes(c.d || DIA), c.h, c.dur_min ? c.dur_min + ' min' : null, c.quien ? nombre(c.quien) : null].filter(Boolean).join(' · ') : [tr('Task', 'Tarea'), c.fecha, c.quien ? nombre(c.quien) : null].filter(Boolean).join(' · ');
  return `<small class="as-dif">${tr('Before', 'Antes')}: ${esc(antes)} → ${tr('After', 'Después')}: ${esc(despues)}</small><small>${tr('Asked by', 'Lo pide')}: ${esc(nombre(YO))}, ${tr('through the assistant', 'por el asistente')}</small><small class="as-afecta" data-afecta>${afectaTxt(c)}</small>`;
}
const tarjetaCambio = (c, i) => `<div class="hall" data-cambio="${i}"><div class="x"><b>${esc(c.txt)}</b>${c.tabla === 'plan' ? `<small>${sinCargaDe('asistente:fecha').length ? tr(`Day ${c.d || DIA} · date not loaded`, `Día ${c.d || DIA} · fecha sin cargar`) : diaMes(c.d || DIA)}</small>
  <small>${c.h ? `${tr('Time', 'Hora')}: ${esc(c.h)}` : `<label class="as-falta">${tr('No time given: choose one', 'Sin hora: elige una')} <input type="time" required data-cf="h" aria-label="${tr('Time for', 'Hora para')} ${esc(c.txt)}"></label>`}</small>
  <small>${c.quien ? `${tr('Who', 'Quién')}: ${esc(nombre(c.quien))}` : `<label class="as-falta">${tr('No participant given: choose', 'Sin participante: elige')} <select required data-cf="quien" aria-label="${tr('Who is it for', 'Para quién es')} ${esc(c.txt)}"><option value="">—</option><option value="ambos">${tr('Both of us', 'Los dos')}</option><option value="${YO}">${tr('Me', 'Yo')}</option><option value="${OTRO()}">${esc(nombre(OTRO()))}</option></select></label>`}</small>
  <small>${c.dur_min ? `${tr('Duration', 'Duración')}: ${esc(c.dur_min)} min` : `<span class="as-falta">${tr('Duration not given', 'Sin duración')}</span>`} · ${c.lugar ? `${tr('Place', 'Lugar')}: ${esc(c.lugar)}` : `<span class="as-falta">${tr('No place given: travel to it can\'t be checked', 'Sin lugar: no se puede revisar el traslado')}</span>`}</small>` : `<small>${tr('Task', 'Tarea')}${c.fecha ? ', ' + esc(c.fecha) : ''}</small><small>${c.quien ? `${tr('Who', 'Quién')}: ${esc(nombre(c.quien))}` : `<label class="as-falta">${tr('No participant given: choose', 'Sin participante: elige')} <select required data-cf="quien" aria-label="${tr('Who is it for', 'Para quién es')} ${esc(c.txt)}"><option value="">—</option><option value="ambos">${tr('Both of us', 'Los dos')}</option><option value="${YO}">${tr('Me', 'Yo')}</option><option value="${OTRO()}">${esc(nombre(OTRO()))}</option></select></label>`}</small>`}${lineasPropuesta(c)}</div></div>`;
// Aprobar: nada se inventa (ni 12:00 ni «los dos»): lo que falta se pide antes. Cada cambio se guarda por su lado y lo que falla se puede reintentar solo.
async function guardarCambioAs(c, lote = null) {
  // s_vuelta7a (N7): si la tabla donde se escribe no se pudo leer (y no hay copia), la revalidación correría contra una lista vacía: no se escribe y se dice por qué.
  const sinLeer = sinCargaDe(c.tabla === 'plan' ? 'asistente:alta_plan' : 'asistente:alta_tareas');
  if (sinLeer.length) { const ps = partes(sinLeer, IDIOMA === 'en').join(', '); c._motivo = tr(`Couldn't load ${ps}, so nothing was added. Try again when it loads.`, `No se pudo cargar ${ps}, así que no se agregó nada. Inténtalo cuando cargue.`); return 'bloqueado'; }
  // [8a · A10] Las escrituras de un mismo turno van en SERIE (la segunda espera a que la primera termine de escribir) y la revalidación no cuenta como cambio ajeno lo que acaba de escribir la primera (lote); el envío sigue en paralelo.
  const previa = lote?.cola ?? null; let libera = null; if (lote) lote.cola = new Promise(res => { libera = res; }); if (previa) await previa;
  let r, fila = null;
  try {
    // [R9 S06.5] Revalida contra lo que hay AHORA: si el día cambió desde que se propuso, o la propuesta pisa una reserva hecha (o se encima con otra de este turno), no se escribe.
    c._lote = lote; c._encaje = encajeAs({ ...c, d: c.d || DIA }); const v = revalidarPropuesta(c, E, c._rev); if (!v.ok) { c._motivo = v.texto; return v.motivo === 'cambio' ? 'cambio' : 'bloqueado'; }
    r = await (c.tabla === 'plan' ? escribe('plan', { d: c.d || DIA, h: c.h, quien: c.quien, txt: c.txt, lugar: c.lugar, dur_min: c.dur_min, origen: 'asistente' }) : escribe('tareas', { txt: aTarea(c.txt), dueno: c.quien, fecha: c.fecha, origen: 'asistente' }));
    if (!r) return 'rechazado';
    if (r[0]?.id !== undefined) c._cola = (c.tabla === 'plan' ? 'plan:' : 'tareas:') + r[0].id; // [7c · A6] con qué llave seguir el envío si queda pendiente
    if (lote) { if (r[0]?.id !== undefined) lote.ids.add(r[0].id); else lote.llaves.add(`${c.txt ?? ''}\u0001${c.h ?? ''}`); lote.filas.push(fila = { tabla: c.tabla, d: c.d || DIA, h: c.h, quien: c.quien, dur_min: c.dur_min, txt: c.txt }); }
  } finally { libera?.(); }
  const env = r.enviado ? await Promise.race([r.enviado, new Promise(res => setTimeout(res, 3500, false))]) : true;
  // Integrador: un envío que falló no cuenta como «acabas de agregar»; si se quedara en el lote, su propio reintento chocaría consigo mismo (misma hora) y nunca se podría reintentar.
  if (env === 'fallo' && fila) lote.filas = lote.filas.filter(x => x !== fila);
  return env === 'fallo' ? 'rechazado' : env ? 'guardado' : 'pendiente';
}
function montarCambios(cambios, alResolver = null, lote = { cola: null, ids: new Set(), llaves: new Set(), filas: [] }) {
  // [R9 S06.5] La huella del día se toma al proponer; al aplicar se compara con la de ese momento.
  cambios.forEach(c => { if (c.tabla === 'plan' && !c.d) c.d = DIA; if (c._rev === undefined) c._rev = huellaPropuesta(c, E); });
  $('#as-r').insertAdjacentHTML('beforeend', `<div class="as-cambios">${cambios.map(tarjetaCambio).join('')}</div><p id="as-err" class="as-falta" hidden></p><button type="button" class="prim ancho" id="as-ok">${tr(`Add ${cambios.length === 1 ? 'this' : 'these ' + cambios.length}`, `Agregar ${cambios.length === 1 ? 'esto' : 'estos ' + cambios.length}`)}</button>`);
  document.querySelectorAll('#as-r [data-cf]').forEach(el => el.addEventListener('change', () => cambios.forEach((c, i) => { const card = document.querySelector(`[data-cambio="${i}"]`); if (!card) return; const o = { ...c }; card.querySelectorAll('[data-cf]').forEach(x => { if (x.value) o[x.dataset.cf] = x.value; }); const a = card.querySelector('[data-afecta]'); if (a) a.innerHTML = afectaTxt(o); })));
  let enCurso = false; // A45-09: una sola ejecución por tarjeta; aunque el botón se vuelva a habilitar o se toque dos veces, no se guarda dos veces
  $('#as-ok').addEventListener('click', async () => {
    if (enCurso) return;
    const err = $('#as-err'); err.hidden = true;
    cambios.forEach((c, i) => { document.querySelectorAll(`[data-cambio="${i}"] [data-cf]`).forEach(el => { if (el.value) c[el.dataset.cf] = el.value; }); });
    if (cambios.some(c => (c.tabla === 'plan' && !c.h) || !c.quien)) { err.textContent = tr('Fill in the missing time or participant before adding.', 'Completa la hora o el participante que faltan antes de agregar.'); err.hidden = false; return; }
    enCurso = true; $('#as-ok').disabled = true;
    const estados = await Promise.all(cambios.map(c => guardarCambioAs(c, lote))); // cada cambio espera su resultado: guardado, pendiente (en la cola) o rechazado
    const n = e => estados.filter(x => x === e).length, g = n('guardado'), pe = n('pendiente'), re = n('rechazado'), nc = n('cambio'), nb = n('bloqueado');
    try { PEND = await OUTBOX.pendientes(); } catch { }
    // [6a] la línea de estado de ese turno se actualiza con lo que de verdad se guardó
    const estadoHTML = alResolver ? alResolver(cambios, estados) : '';
    const resumen = [g ? tr(`Saved to the plan: ${g}.`, `Guardados en el plan: ${g}.`) : '', pe ? tr(`Pending to send: ${pe}.`, `Pendientes de enviar: ${pe}.`) : '', re ? tr(`Rejected: ${re}.`, `Rechazados: ${re}.`) : '', nc + nb ? tr(`Not applied: ${nc + nb}.`, `No aplicados: ${nc + nb}.`) : ''].filter(Boolean).join(' ');
    if (!re && !nc && !nb) { const ya = document.createElement('p'); ya.className = 'as-resp'; ya.setAttribute('role', 'status'); ya.textContent = resumen; $('#as-ok')?.replaceWith(ya); /* sin botón: ya se agregó */ if (movPendientes()) { toast(resumen); return; } /* [r4b] con tarjetas de mover o quitar sin tocar, el panel sigue abierto */ $('#dlg').close(); toast(resumen); return; }
    // algunos fallaron: el panel sigue abierto, dice cuáles y deja reintentar solo esos
    const fallidos = cambios.filter((_, i) => estados[i] === 'rechazado'), noAplicados = cambios.filter((_, i) => estados[i] === 'cambio' || estados[i] === 'bloqueado');
    const movsVivas = document.querySelector('#as-r .as-movs'); // [r4b] las tarjetas de mover o quitar no se pierden al reescribir el panel
    $('#as-r').innerHTML = `<p class="as-resp">${esc(resumen)} ${re ? tr('These weren\'t saved:', 'Estos no se guardaron:') : ''}</p>${estadoHTML}${noAplicados.map(c => `<p class="as-falta"><b>${esc(c.txt)}</b>: ${esc(c._motivo || '')}</p>`).join('')}`;
    if (movsVivas) $('#as-r').append(movsVivas);
    if (fallidos.length) { montarCambios(fallidos, alResolver, lote); $('#as-ok').textContent = tr(`Retry the ${fallidos.length} that failed`, `Reintentar los ${fallidos.length} que fallaron`); }
    traerTurnoAs(); // [7c · A4] la línea actualizada queda a la vista
  });
}
// ---- [r4b] Tarjetas de MOVER y QUITAR (solo con PROPONER_MOVER): una por actividad, cada una con su propio botón; nunca se aplican de golpe ----
// Al pintar y al aceptar se revalida contra el estado de la app (revisarMover): fila viva y sin cambios desde que se propuso, que no haya empezado, que quepa
// en el nuevo sitio (misma regla que «Agregar al día», sin contar la propia actividad) y qué avisos nuevos aparecerían. La escritura va por escribe() (cola sin
// conexión y protección de versión base_editado/rev, igual que la edición a mano) y el aviso trae «Deshacer», que devuelve la fila exacta (día, hora y reservado_d, o borrado).
const movPendientes = () => !!document.querySelector('#as-r [data-mov]:not([data-hecho])');
const filaMov = c => vivos(E.plan).find(p => String(p.id) === String(c.id)) || null;
const diaAs = d => (sinCargaDe('asistente:fecha').length ? tr(`Day ${d}`, `Día ${d}`) : diaMes(d));
const encajeMov = c => { const f = filaMov(c); if (c.accion !== 'mover' || !f) return {}; const d = +c.d, r = recoPorNombre(f.lugar) || recoPorNombre(f.txt); return { disp: disponibilidadDia({ d, quien: f.quien, plan: vivos(E.plan).filter(p => p.id !== f.id), traslados: vivos(E.traslados), comidas: comidasElegidas(d), ultimoDia: ULTIMO(), recoDur: p => (recoPorNombre(p.lugar) || recoPorNombre(p.txt))?.dur_min || null }), ...(r ? { franjas: franjasReco(r, d) } : {}), viaje: viajeDesde(((x) => x && { lat: x[0], lng: x[1] })(coordsPlan(f)), d), yo: YO }; };
const revisarMovAs = c => revisarMover(c, E, { encaje: encajeMov(c), huella0: c._rev });
function compromisoMovTxt(c, v) {
  const k = v?.compromisos; if (!k || !(k.reserva || k.boleto || k.pagos)) return '';
  const que = [k.reserva ? tr('a booking', 'una reserva') : '', k.boleto ? tr('a required ticket', 'una entrada obligatoria') : '', k.pagos ? tr(`${k.pagos} linked ${k.pagos === 1 ? 'payment' : 'payments'}`, `${k.pagos} ${k.pagos === 1 ? 'pago ligado' : 'pagos ligados'}`) : ''].filter(Boolean).join(tr(' and ', ' y '));
  return c.accion === 'quitar' ? tr(`It has ${que}: removing it from the plan does not cancel anything with the place. Contact the place yourself.`, `Tiene ${que}: quitarla del plan no cancela nada con el lugar. Avísale tú al lugar.`)
    : tr(`It has ${que}: the booking does not change by itself. Contact the place to change it.`, `Tiene ${que}: la reserva no cambia sola. Avísale al lugar para cambiarla.`);
}
function afectaMovTxt(c, v) {
  if (!v.ok) return `<span class="as-falta">${esc(v.texto)}</span>`;
  const faltan = sinCargaDe('conteo:pendientes');
  if (faltan.length) return tr(`Effects can't be checked: couldn't load ${partes(faltan, IDIOMA === 'en').join(', ')}`, `No se pueden calcular los efectos: no se pudo cargar ${partes(faltan).join(', ')}`);
  const a = afectaMover(c, estadoRevisar(), new Date());
  return a === null ? tr('Effects could not be calculated', 'No se pudieron calcular los efectos') : a.length ? `${tr('New warnings', 'Avisos nuevos')}: ${a.map(esc).join(' · ')}` : `${tr('Affects', 'Afecta')}: ${tr('no new warnings', 'sin avisos nuevos')}`;
}
function tarjetaMov(c, i) {
  const f = filaMov(c), v = revisarMovAs(c), quitar = c.accion === 'quitar', nom = f ? txt(f, 'txt') : c.txt; c._nom = nom;
  const antes = `${diaAs(c.antes.d)}${c.antes.h ? ' · ' + c.antes.h : ''}`, despues = quitar ? tr('out of the plan (you can bring it back from Removed)', 'fuera del plan (se puede regresar desde «Quitados»)') : `${diaAs(+c.d)} · ${c.h}`;
  const comp = compromisoMovTxt(c, v);
  return `<div class="hall as-mov" data-mov="${i}"><div class="x"><b>${quitar ? tr('Remove from plan', 'Quitar del plan') : tr('Move', 'Mover')}: ${esc(nom)}</b>
    <small class="as-dif">${tr('Before', 'Antes')}: ${esc(antes)} → ${tr('After', 'Después')}: ${esc(despues)}</small>
    <small>${tr('Who', 'Quién')}: ${esc(c.quien === 'ambos' ? tr('Both of you', 'Los dos') : nombre(c.quien))}</small>
    <small>${tr('Asked by', 'Lo pide')}: ${esc(nombre(YO))}, ${tr('through the assistant', 'por el asistente')}</small>
    ${comp ? `<small class="as-falta as-mov-reserva" role="note">${esc(comp)}</small>` : ''}
    <small class="as-afecta" data-afecta>${afectaMovTxt(c, v)}</small>
    <p class="as-falta" data-mov-err role="alert" hidden></p>
    <button type="button" class="prim ancho${quitar ? ' peligro' : ''}" data-mov-ok${v.ok ? '' : ' disabled'}>${quitar ? tr('Remove from plan', 'Quitar del plan') : tr('Move', 'Mover')}</button></div></div>`;
}
async function aplicarMoverAs(c) {
  const sinLeer = sinCargaDe('asistente:alta_plan');
  if (sinLeer.length) { c._motivo = tr(`Couldn't load ${partes(sinLeer, IDIOMA === 'en').join(', ')}, so nothing was changed. Try again when it loads.`, `No se pudo cargar ${partes(sinLeer).join(', ')}, así que no se cambió nada. Inténtalo cuando cargue.`); return 'bloqueado'; }
  const v = revisarMovAs(c); if (!v.ok) { c._motivo = v.texto; return v.motivo === 'cambio' || v.motivo === 'huella' ? 'cambio' : 'bloqueado'; }
  const p = v.fila, quitar = c.accion === 'quitar', nom = txt(p, 'txt');
  const resD = quitar ? {} : resDAlCambiarDia(p, +c.d), antes = { d: p.d, h: p.h, ...('reservado_d' in resD ? { reservado_d: p.reservado_d ?? null } : {}) }; // lo que «Deshacer» devuelve
  const w = quitar ? await borrarSuave('plan', p.id) : await escribe('plan', { id: p.id, d: +c.d, h: c.h, ...resD });
  if (!w) return 'rechazado';
  c._cola = 'plan:' + p.id;
  const env = await resultadoEnvio(w);
  if (env === 'fallo' || env === 'conflicto') return 'rechazado'; // el rechazo o la decisión de choque los avisa la cola (manejarFallidos / dialogoConflicto)
  const k = v.compromisos, conRes = k && (k.reserva || k.boleto || k.pagos) ? tr(' The booking did not change: contact the place.', ' La reserva no cambió: avísale al lugar.') : '';
  const msg = (quitar ? tr(`Removed from the plan: ${corto(nom)}.`, `Quitado del plan: ${corto(nom)}.`) : tr(`Moved to ${diaMes(+c.d)} at ${c.h}: ${corto(nom)}.`, `Pasó al ${diaMes(+c.d)} a las ${c.h}: ${corto(nom)}.`)) + conRes + (env ? '' : ' ' + tr('Pending: it will be sent when you have signal.', 'Pendiente: se enviará al volver la señal.'));
  let deshecho = false; // «Deshacer» una sola vez, desde el aviso o desde la tarjeta (el aviso queda debajo del panel abierto)
  c._deshacer = () => { if (deshecho) return null; deshecho = true; return escribe('plan', quitar ? { id: p.id, borrado: null } : { id: p.id, ...antes }); };
  toast(msg, c._deshacer);
  return env ? 'guardado' : 'pendiente';
}
function montarMovs(movs, alResolver = null) {
  movs.forEach(c => { if (c._rev === undefined) c._rev = huellaMover(c, E); }); // la huella de la fila se toma al proponer; al aceptar se compara
  $('#as-r').insertAdjacentHTML('beforeend', `<div class="as-movs">${movs.map(tarjetaMov).join('')}</div>`);
  movs.forEach((c, i) => {
    const card = document.querySelector(`#as-r [data-mov="${i}"]`), btn = card?.querySelector('[data-mov-ok]'), err = card?.querySelector('[data-mov-err]'); if (!btn) return;
    btn.addEventListener('click', async () => {
      if (c._enCurso || c._hecho) return; c._enCurso = true; btn.disabled = true; err.hidden = true; // una sola ejecución por tarjeta
      let est; try { est = await aplicarMoverAs(c); } catch { est = 'rechazado'; } finally { c._enCurso = false; }
      if (est === 'guardado' || est === 'pendiente') {
        c._hecho = true; card.dataset.hecho = '1'; const ya = document.createElement('p'); ya.className = 'as-resp'; ya.setAttribute('role', 'status');
        ya.textContent = (c.accion === 'quitar' ? tr('Removed from the plan.', 'Quitado del plan.') : tr(`Moved to ${diaMes(+c.d)} at ${c.h}.`, `Movido al ${diaMes(+c.d)} a las ${c.h}.`)) + (est === 'pendiente' ? ' ' + tr('Pending to send.', 'Pendiente de enviar.') : '');
        btn.replaceWith(ya);
        // [r4b] «Deshacer» también en la tarjeta: con el panel abierto el aviso de abajo no se puede tocar
        const dz = document.createElement('button'); dz.type = 'button'; dz.className = 'sec'; dz.dataset.movDeshacer = ''; dz.textContent = tr('Undo', 'Deshacer');
        dz.addEventListener('click', async () => { dz.disabled = true; const w = c._deshacer?.(); if (!w) { dz.remove(); return; } const r = await w; ya.textContent = r ? tr('Undone: it is back as it was.', 'Deshecho: quedó como estaba.') : tr('It could not be undone. Check it in the plan.', 'No se pudo deshacer. Revísalo en el plan.'); dz.remove(); traerTurnoAs(); });
        ya.after(dz);
      } else {
        if (est !== 'rechazado') { c._hecho = true; card.dataset.hecho = '1'; } else btn.disabled = false; // rechazado por el servidor: se puede reintentar; cambió o no cabe: no
        err.textContent = est === 'rechazado' ? tr('It could not be saved. Nothing was changed; you can try again.', 'No se pudo guardar. No se cambió nada; puedes intentarlo de nuevo.') : c._motivo || ''; err.hidden = false;
        const a = card.querySelector('[data-afecta]'); if (a && est !== 'rechazado') a.innerHTML = '';
      }
      alResolver?.(c, est); traerTurnoAs();
    });
  });
}
// [R9 S01.5, S06.1] La foto del viaje que lee el asistente: la arma la app con sus propias reglas (H viene de revisar, la cuenta es la de To do) y se manda con la pregunta.
function fotoAsistente() {
  try { return fotoViaje(E, H, { cargadas: CARGADAS, yo: YO, dia: DIA, idioma: IDIOMA, ciudadNoche: CIUDAD_NOCHE, tc: TC, hora_datos: HORA_DATOS, cuenta: cuentaFalta() }); } catch { return null; }
}
const DOM_ASIS = { noches: ['hotels', 'hoteles'], traslados: ['transfers', 'traslados'], entradas: ['tickets', 'entradas'], acuerdos: ['agreements', 'acuerdos'], comidas: ['meal votes', 'votos de comida'], tareas: ['tasks', 'tareas'], dinero: ['money', 'dinero'] };
// Contexto a la vista: qué día mira, de qué viaje y qué datos tiene el asistente completos y cuáles no.
function contextoAsistenteHTML() {
  const f = fotoAsistente(), D = f?.dominios || {}, nom = k => tr(...DOM_ASIS[k]);
  const de = c => Object.keys(DOM_ASIS).filter(k => (D[k]?.cobertura || 'sin cargar') === c).map(nom).join(', ');
  const ok = de('completo'), par = de('parcial'), sin = de('sin cargar');
  const viaje = DIAS.length ? tr(`${mesTxt()} ${PRIMERO()}–${ULTIMO()}`, `${PRIMERO()} al ${ULTIMO()} de ${mesTxt()}`) : tr('not loaded', 'sin cargar');
  return `<div class="as-ctx" id="as-ctx"><p><b>${tr('Looking at', 'Viendo')}:</b> ${esc(sinCargaDe('asistente:fecha').length ? tr('not loaded', 'sin cargar') : diaLargo(DIA))} · <b>${tr('Trip', 'Viaje')}:</b> ${esc(viaje)}</p>
    <p class="tenue">${tr('Sees a summary of every day, plus the full detail of the day you look at or name. ', 'Ve un resumen de todos los días y el detalle completo del día que miras o nombras. ')}${ok ? tr('Complete: ', 'Completo: ') + esc(ok) + '. ' : ''}${par ? tr('Partial: ', 'Parcial: ') + esc(par) + '. ' : ''}${sin ? tr('Not loaded: ', 'Sin cargar: ') + esc(sin) + '. ' : ''}${tr('Where it is not complete, it will say so instead of saying “nothing left”.', 'Donde no esté completo, lo dirá en vez de decir «no queda nada».')}</p></div>`;
}
const msgAsistenteSinRed = () => tr('There is no connection, so your question was not sent. Try again when the signal is back.', 'No hay conexión, así que tu pregunta no se envió. Inténtalo cuando vuelva la señal.');
// Lo que el asistente ve, puede y no puede hacer, y las reglas de comida que aplica (se lee en el cuadro del asistente).
const alcanceAsistente = () => `<details class="as-prefs"><summary>${tr('What the assistant takes into account', 'Qué toma en cuenta el asistente')}</summary><p class="tenue as-alcance">${PROPONER_MOVER ? tr('It can suggest adding things to the plan, or moving or removing a plan activity, and you approve each one with its button. Removing only takes it out of the plan: it does not cancel a booking. It can\'t edit other details, book or pay: do that by hand in the app.', 'Puede proponerte agregar cosas al plan, o mover o quitar una actividad del plan, y tú apruebas cada una con su botón. Quitar solo la saca del plan: no cancela una reserva. No puede editar otros datos, reservar ni pagar: hazlo a mano en la app.') : tr('It can only suggest adding things to the plan, and you approve each one. It can\'t edit, move, delete, book or pay: do that by hand in the app.', 'Solo puede proponerte agregar cosas al plan, y tú apruebas cada una. No puede editar, mover, borrar, reservar ni pagar: hazlo a mano en la app.')}</p><p class="tenue">${tr('It sees a summary of every day (activities with time and who, transfers with time, where you sleep) and the full detail of the day you look at or name. It also sees transfers between cities, hotels with address and check-in, tickets, agreements, meal votes, recent payments, the balance and the total budget, tasks, and your saved places (opening hours, booking rules and what each of you eats, for the ones you name, use that day or are in that city). Cancelled activities do not count. It does not see names, emails or photos. Times, conflicts, counts, the balance and pending items are calculated by the app, not guessed.', 'Ve un resumen de todos los días (actividades con hora y de quién, traslados con hora, dónde duermen) y el detalle completo del día que miras o nombras. También ve los traslados entre ciudades, los hoteles con dirección y check-in, entradas, acuerdos, votos de comida, los pagos recientes, el saldo y el presupuesto total, tareas, y tus lugares guardados (horario, reglas de reserva y qué come cada quien, de los que nombras, usas ese día o están en esa ciudad). Las actividades canceladas no cuentan. No ve nombres, correos ni fotos. Las horas, choques, conteos, el saldo y los pendientes los calcula la app, no los adivina.')}</p><p class="tenue">${tr('Food rules saved for this trip: ', 'Reglas de comida guardadas para este viaje: ')}${reglasViajeBase()}. ${tr('They are set for the trip, not taken from your profile answers.', 'Son reglas del viaje, no salen de las respuestas de tu perfil.')}</p></details>`;
// [v57] La fecha y la zona de este teléfono: con ellas el asistente dice «hoy» y «mañana» igual que la cuenta de días de arriba.
function relojLocal(x = new Date()) {
  const dos = n => String(n).padStart(2, '0');
  return { fecha_local: `${x.getFullYear()}-${dos(x.getMonth() + 1)}-${dos(x.getDate())}`, zona: Intl.DateTimeFormat().resolvedOptions().timeZone || null };
}
function asistente(inicio = '') {
  if (ASIS_OFF) return;
  const f = $('#dlg-f'); let HIST = histCarga();
  f.innerHTML = `<h3>${tr('What should we do?', '¿Qué hacemos?')}</h3>${contextoAsistenteHTML()}<p class="tenue">${tr(`Type, or dictate with your keyboard mic. ${PAQUETE.ejemplos ? 'Or start with one of these:' : 'E.g. ' + PAQUETE.txt.ej_asistente[0] + '.'}`, `Escribe o dicta con el micrófono del teclado. ${PAQUETE.ejemplos ? 'O empieza con uno de estos:' : 'Ej. ' + PAQUETE.txt.ej_asistente[1] + '.'}`)}</p>${PAQUETE.ejemplos ? `<div class="ejemplos">${PAQUETE.ejemplos.map(x => `<button type="button" class="bot" data-ej>${esc(tr(...x))}</button>`).join('')}</div>` : ''}
    <textarea id="as-t" rows="3" aria-label="${tr('Your question for the assistant', 'Tu pregunta para el asistente')}"></textarea><div id="as-r" role="status" aria-live="polite"></div><div class="dos"><button value="no" formnovalidate>${tr('Close', 'Cerrar')}</button><button type="button" class="prim" id="as-ir">${tr('Ask', 'Preguntar')}</button></div>
    <div id="as-h">${histHTML(HIST)}</div>
    ${alcanceAsistente()}`;
  const pintaH = h => { $('#as-h').innerHTML = histHTML(h); const b = $('#as-hist-borra'); if (b) b.onclick = () => { HIST = []; histGuarda(HIST); pintaH(HIST); $('#as-t').focus(); }; const l = $('#as-h .as-hist'); if (l) l.scrollTop = l.scrollHeight; };
  AS_PINTAH = h => { HIST = h; pintaH(h); };
  pintaH(HIST);
  f.querySelectorAll('[data-ej]').forEach(b => { b.onclick = () => { const c = $('#as-t'); c.value = b.textContent; c.focus(); c.setSelectionRange(c.value.length, c.value.length); }; }); // un ejemplo se escribe, no se manda
  $('#as-t').value = inicio; abrirDlg(); $('#as-t').focus({ preventScroll: true });
  // [8a · A11] con el diálogo ya abierto el registro se puede desplazar: abre en el último turno, con su línea «De la app» a la vista
  // [9a · A11] se repite un cuadro después, cuando el diálogo ya tiene su altura final (a 320×568 el primer desplazamiento a veces se hacía con la altura de antes)
  // v51 (C1): después, «Preguntar» y «Cerrar» quedan completos a la vista (con historial largo el diálogo es más alto que la pantalla y antes quedaban recortados abajo).
  { const ancla = () => { const l = document.querySelector('#as-h .as-hist'); if (l && document.getElementById('dlg')?.open) { l.scrollTop = l.scrollHeight; document.querySelector('#dlg-f .dos')?.scrollIntoView?.({ block: 'nearest' }); l.lastElementChild?.scrollIntoView?.({ block: 'nearest' }); } }; ancla()  /* v53: el historial va debajo de los botones; primero se acomodan ellos y al final el último turno */; requestAnimationFrame(ancla); }
  $('#as-ir').onclick = async () => {
    const texto = $('#as-t').value.trim(); if (!texto) return;
    if (!sb && !DEMO) { $('#as-r').innerHTML = `<p class="vacio">${tr('The assistant isn\'t available right now.', 'El asistente no está disponible por ahora.')}</p>`; return; }
    if ((sb || new URLSearchParams(location.search).get('asistente') === 'red') && navigator.onLine === false) { $('#as-r').innerHTML = `<p class="vacio">${msgAsistenteSinRed()}</p>${planSinAsistente()}`; return; }
    const ir = $('#as-ir'); if (ir.disabled) return; ir.disabled = true; // una pregunta a la vez: dos respuestas seguidas no apilan dos juegos de «Agregar»
    // [8a · A12] La pregunta sale del campo al enviarla: lo que la persona escriba mientras espera es de la pregunta siguiente y la respuesta no lo borra. Si falla, la pregunta vuelve al campo (si sigue vacío).
    $('#as-t').value = '';
    $('#as-r').innerHTML = `<p class="tenue">${tr('Thinking…', 'Pensando…')}</p>`;
    // [8a · A12] Tope de espera: pasado el tiempo se cancela la petición y se ofrece reintentar; cerrar el diálogo también la cancela.
    const ctl = new AbortController(), tope = setTimeout(() => ctl.abort('tiempo'), AS_TOPE_MS()), alCerrar = () => ctl.abort('cerrado'); $('#dlg').addEventListener('close', alCerrar, { once: true });
    try {
      let j;
      const demoRed = !sb && new URLSearchParams(location.search).get('asistente') === 'red'; // solo para pruebas: la demo manda la consulta por red (sin sesión) para poder interceptarla
      if (!sb && !demoRed) j = respuestaDemo(DIA, texto); // la demo no tiene servidor: respuesta de ejemplo con datos inventados
      else {
        const session = sb ? (await sb.auth.getSession()).data.session : null;
        const r = await fetch(`${SUPABASE_URL}/functions/v1/agente/chat`, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', ...(session ? { authorization: 'Bearer ' + session.access_token } : {}) }, body: JSON.stringify({ texto, dia: DIA, ...relojLocal(), idioma: IDIOMA, historial: histParaEnviar(HIST), foto: fotoAsistente(), sin_cambios: pideNoModificar(texto), ...(PROPONER_MOVER ? { capacidades: [CAPACIDAD_MOVER] } : {}) }) });
        j = await r.json().catch(() => null); if (j?.disponible === false) { const er = new Error('no_disponible'); er.estado = 'apagado'; throw er; } if (!r.ok) { const er = new Error(String(j?.error || r.status)); er.estado = r.status; throw er; }
        if (!respuestaUtil(j)) throw new Error('respuesta_vacia'); // [v53 r2, ASI-10] vacía o que no es JSON: es un error (con «Reintentar», la pregunta vuelve al campo y nada entra al historial)
        if (sb) probarRed(); // el asistente contestó: hay servidor; si el aviso de «sin señal» seguía prendido, se revisa ya
      }
      // [R9 vuelta 3] El asistente solo propone altas: aunque el servidor aún no traiga esta corrección, aquí no se muestra «borré» ni una tarjeta de alta para algo que ya existe.
      const ca = corregirAfirmaciones(j?.respuesta, j?.cambios, IDIOMA, { dias: DIAS.length ? DIAS : null, ...(PROPONER_MOVER ? { mover: true } : {}) }), cor = Array.isArray(j?.correcciones) ? j.correcciones : [];
      j = { ...j, respuesta: ca.respuesta, cambios: ca.cambios };
      if (!String(j.respuesta || '').trim()) j.respuesta = tr('The assistant sent no text. Try asking again.', 'El asistente no mandó texto. Vuelve a preguntar.');
      pintaH(HIST); // lo anterior queda arriba; la respuesta nueva se ve abajo y entra al historial
      // [R9 S06.5] Única puerta hacia las tarjetas: con «no modifiques» no se muestra ninguna propuesta, diga lo que diga el servidor.
      const cambios = cambiosPermitidos(texto, j.cambios, DIAS.length ? DIAS : null, PROPONER_MOVER), soloConsulta = pideNoModificar(texto);
      const conMov = cambios.some(esMoverQuitar); // [r4b] solo puede haber mover/quitar con PROPONER_MOVER
      const propTxt = c => c.accion === 'mover' ? tr(`move ${c.txt} to day ${c.d} ${c.h}`, `mover ${c.txt} al día ${c.d} ${c.h}`) : c.accion === 'quitar' ? tr(`remove ${c.txt} from the plan`, `quitar ${c.txt} del plan`) : [c.txt, c.h].filter(Boolean).join(' ');
      const prop = cambios.length ? ` [${tr('Proposed', 'Propuse')}: ${cambios.map(propTxt).join('; ')}]` : ''; // las propuestas entran al hilo para poder referirse a ellas
      const turno = { q: texto, r: String(j.respuesta || '') + prop, t: Date.now(), e: { k: cambios.length ? 'prop' : 'sin', a: [], m: ca.afirma === 'posible' || cor.includes('afirma_posible'), rec: !!(ca.recortados || cor.includes('cambios_recortados')), ...(conMov ? { mv: true } : {}) } };
      HIST = [...HIST, turno]; histGuarda(HIST);
      // [6a] Lo que la app sabe de este turno: nada, una propuesta pendiente o un alta ya aprobada. Se actualiza al aprobar y queda en el historial.
      const resuelve = (cs, estados) => {
        cs.forEach((c, i) => { if (estados[i] === 'guardado' || estados[i] === 'pendiente') { const it = { tabla: c.tabla, d: c.d, txt: c.txt, h: c.h || null, p: estados[i] === 'pendiente' }; turno.e.a.push(it); if (it.p && c._cola) AS_ESPERA.push({ llave: c._cola, tabla: c.tabla, id: c._cola.split(':')[1], item: it, turno, vivo: () => AS_TURNO === turno && document.getElementById('dlg')?.open }); } });
        // [7c · A5] lo que no se agregó (la propuesta cambió o quedó bloqueada) se dice con su motivo; «revisa la propuesta de abajo» solo si de verdad queda una tarjeta (la rechazada, para reintentar)
        turno.e.n = (turno.e.n || []).concat(cs.filter((c, i) => estados[i] === 'cambio' || estados[i] === 'bloqueado').map(c => ({ txt: c.txt, m: String(c._motivo || '').split(/(?<=[.!?])\s/)[0] })));
        turno.e.k = turno.e.a.length ? 'ok' : estados.includes('rechazado') || movPendientes() ? 'prop' : 'no'; histGuarda(HIST);
        const h = estadoAsHTML(turno.e, true), el = document.querySelector('#as-r .as-estado'); if (el) el.outerHTML = h; return h;
      };
      $('#as-r').innerHTML = `<p class="as-resp">${mdAsistente(j.respuesta)}</p>${avisoSinComprobar(cor, IDIOMA) ? `<p class="tenue as-sin-comprobar" role="note">${esc(avisoSinComprobar(cor, IDIOMA))}</p>` : ''}${estadoAsHTML(turno.e, true)}${soloConsulta ? `<p class="tenue">${pideAltaEnTexto(texto) ? tr('Nothing was changed: you also asked me not to modify anything.', 'No se cambió nada: también pediste que no modificara nada.') : tr('Nothing was changed: you asked only to look.', 'No se cambió nada: pediste solo consultar.')}</p>` : ''}`;
      // [r4b] Resultado de una tarjeta de mover o quitar en la línea del turno (lo aplicado, lo pendiente de enviar y lo que no se aplicó con su motivo).
      const resuelveMov = (c, est) => {
        if (est === 'guardado' || est === 'pendiente') { const it = { tabla: 'plan', op: c.accion, d: c.accion === 'mover' ? +c.d : c.antes.d, txt: c._nom || c.txt, h: c.accion === 'mover' ? c.h : null, p: est === 'pendiente' }; turno.e.a.push(it); if (it.p && c._cola) AS_ESPERA.push({ llave: c._cola, tabla: 'plan', id: c._cola.split(':')[1], item: it, turno, vivo: () => AS_TURNO === turno && document.getElementById('dlg')?.open }); }
        else if (est === 'cambio' || est === 'bloqueado') (turno.e.n ||= []).push({ txt: c._nom || c.txt, m: String(c._motivo || '').split(/(?<=[.!?])\s/)[0] });
        turno.e.k = turno.e.a.length ? (movPendientes() || document.getElementById('as-ok') ? 'prop' : 'ok') : movPendientes() || document.getElementById('as-ok') ? 'prop' : 'no'; histGuarda(HIST);
        const el = document.querySelector('#as-r .as-estado'); if (el) el.outerHTML = estadoAsHTML(turno.e, true);
      };
      AS_TURNO = turno; if (cambios.length) { const altas = cambios.filter(c => !esMoverQuitar(c)); if (altas.length) montarCambios(altas, resuelve); if (conMov) montarMovs(cambios.filter(esMoverQuitar), resuelveMov); } traerTurnoAs();
    } catch (e) {
      // [8a · A8, A12] Cada falla dice lo suyo y qué hacer: sin conexión, tiempo agotado (cancela y deja reintentar), cuota agotada (429), sesión terminada (401/403) o error general. El texto escrito vuelve al campo.
      if (!$('#as-t').value) $('#as-t').value = texto;
      if (ctl.signal.reason === 'cerrado') return;
      const sinRed = navigator.onLine === false || (e instanceof TypeError && /fetch|network|load failed/i.test(e.message));
      const tiempo = ctl.signal.aborted && ctl.signal.reason === 'tiempo';
      const msg = sinRed ? msgAsistenteSinRed()
        : tiempo ? tr('The assistant took too long, so the question was cancelled. Nothing was changed. Try again.', 'El asistente tardó demasiado y se canceló la pregunta. No se cambió nada. Vuelve a intentarlo.')
        : e?.estado === 429 ? tr('You have reached the question limit for now. Try again later; your plan is not affected.', 'Llegaste al límite de preguntas por ahora. Inténtalo más tarde; tu plan no se toca.')
        : e?.estado === 401 || e?.estado === 403 ? tr('Your session ended. Sign in again from your account, then ask again.', 'Tu sesión terminó. Vuelve a entrar desde tu cuenta y pregunta de nuevo.')
        : tr('I can\'t answer right now. Try again in a moment.', 'Ahorita no puedo responder. Inténtalo en un momento.');
      $('#as-r').innerHTML = `<p class="vacio">${msg}</p>${sinRed || e?.estado === 429 || e?.estado === 401 || e?.estado === 403 ? '' : `<button type="button" class="prim ancho" id="as-reint">${tr('Try again', 'Reintentar')}</button>`}${e?.estado === 401 || e?.estado === 403 ? '' : planSinAsistente()}`;
      // [9a · A12b] «Reintentar» manda la pregunta que falló sin pisar lo que la persona escribió mientras esperaba: eso vuelve al campo
      $('#as-reint')?.addEventListener('click', () => { const escrito = $('#as-t').value; $('#as-t').value = texto; $('#as-ir').click(); if (escrito.trim() && ($('#as-t').value === '' || $('#as-t').value === texto)) $('#as-t').value = escrito; });
      traerTurnoAs();
    } finally {
      clearTimeout(tope); $('#dlg').removeEventListener('close', alCerrar); ir.disabled = false;
      // [8a · A12] el botón se deshabilitó y soltó el foco: vuelve al campo (sin mover la pantalla) salvo que la persona ya esté en otro control del diálogo
      if (document.getElementById('dlg')?.open && (!document.activeElement || document.activeElement === document.body)) $('#as-t')?.focus({ preventScroll: true });
    }
  };
  // [8a · A13] Al girar el teléfono o cambiar el ancho, la línea del turno vigente vuelve a quedar a la vista
  if (!window.__asGiro) { window.__asGiro = true; let ancho = window.innerWidth; window.addEventListener('resize', () => { if (window.innerWidth === ancho) return; ancho = window.innerWidth; requestAnimationFrame(() => { if (document.getElementById('dlg')?.open && document.querySelector('#as-r .as-estado')) traerTurnoAs(); }); }); }
}

// ---------- formularios ----------
function dialogo(html, alGuardar, alBorrar, etBorrar) {
  const f = $('#dlg-f'); f.innerHTML = html + `<div class="dos"><button value="no" formnovalidate>${tr('Cancel', 'Cancelar')}</button><button class="prim" value="si">${tr('Save', 'Guardar')}</button></div>`;
  // Quitar va arriba, junto al título: se ve sin desplazar el formulario (al fondo quedaba fuera de la pantalla del teléfono).
  // type="button": no es el botón por omisión, así que Enter dentro de un campo nunca borra.
  if (alBorrar) {
    const b = document.createElement('button'); b.type = 'button'; b.value = 'borrar'; b.className = 'liga peligro'; b.textContent = etBorrar || tr('Delete', 'Borrar');
    const h = f.querySelector('h3');
    if (h) { const cab = document.createElement('div'); cab.className = 'dlg-cab'; h.replaceWith(cab); cab.append(h, b); } else f.prepend(b);
    b.onclick = () => $('#dlg').close('borrar');
    f.querySelector('input:not([type=hidden]), select, textarea')?.setAttribute('autofocus', ''); // el foco inicial sigue en el primer campo, no en «quitar»
  }
  const volver = fichaFoco(document.activeElement); nombraDialogo(f);
  const d = abrirDlg();
  d.addEventListener('close', () => setTimeout(() => devuelveFoco(volver), 80), { once: true }); // tras guardar o cancelar, el foco regresa a donde estaba
  // El formulario se cierra solo cuando el cambio ya está a salvo (en la cola de este teléfono o en el servidor): lo tecleado nunca se pierde.
  // Con señal o sin ella el camino es el mismo; el aviso de «guardado» o «pendiente» lo da el toast cuando se sabe.
  const g = f.querySelector('.dos .prim');
  // El aviso va junto al campo que falta o, si no hay uno, junto a «Guardar», y siempre a la vista: la primera «.dos» puede ser una pareja de campos de más arriba.
  const avisa = (texto, campo) => { const a = document.createElement('p'), c = campo && f.elements[campo]?.closest('label'); a.className = 'sin-senal'; a.setAttribute('role', 'alert'); if (c) c.after(a); else g.closest('.dos').before(a); a.textContent = texto; a.scrollIntoView({ block: 'nearest' }); };
  g.onclick = async e => {
    e.preventDefault(); if (!f.reportValidity()) return;
    f.querySelector('.sin-senal')?.remove(); g.disabled = true;
    let r; try { r = await alGuardar(Object.fromEntries(new FormData(f))); } catch { r = null; }
    g.disabled = false;
    if (r && r.aviso) { avisa(r.aviso, r.campo); return; }
    if (r === null || r === false) {
      avisa(tr('That couldn\'t be saved. What you typed stays here; try again in a moment.', 'Eso no se pudo guardar. Lo que escribiste sigue aquí; inténtalo otra vez en un momento.')); return;
    }
    d.onclose = null; d.close('hecho');
  };
  d.onclose = () => { const v = d.returnValue; d.onclose = null; d.returnValue = ''; if (v === 'borrar' && alBorrar) alBorrar(); };
}
// Accesibilidad de los diálogos: el cuadro se nombra con su título, los campos sin etiqueta la reciben y el foco regresa a donde estaba.
const ETQ_CAMPO = { dueno: ['Who', 'Quién'], quien: ['Who', 'Quién'], ciudad: ['City', 'Ciudad'], medio: ['Kind', 'Medio'], moneda: ['Currency', 'Moneda'] };
function nombraDialogo(f) {
  const d = $('#dlg'), h = f.querySelector('h3'); d.removeAttribute('aria-label'); d.removeAttribute('aria-labelledby');
  if (h) { h.id = 'dlg-t'; d.setAttribute('aria-labelledby', 'dlg-t'); } else d.setAttribute('aria-label', tr('Form', 'Formulario'));
  f.querySelectorAll('input:not([type=hidden]), select, textarea').forEach(c => {
    if (c.labels?.length || c.getAttribute('aria-label') || c.getAttribute('aria-labelledby')) return;
    const e = ETQ_CAMPO[c.name]; c.setAttribute('aria-label', c.placeholder || c.title || (e ? tr(...e) : h?.textContent) || c.name);
  });
}
function fichaFoco(el) {
  if (!el || el === document.body) return null;
  const sel = el.id ? '#' + CSS.escape(el.id) : ['data-plan', 'data-edp', 'data-hot', 'data-tras', 'data-tarea', 'data-ac', 'data-reco', 'data-d'].map(k => el.hasAttribute?.(k) ? `[${k}="${CSS.escape(el.getAttribute(k))}"]` : '').find(Boolean);
  const sec = el.closest?.('main > section')?.id; return { el, sel: sel || null, sec };
}
function devuelveFoco(v) {
  if (!v || $('#dlg').open) return; const ya = document.activeElement; if (ya && ya !== document.body && !ya.closest?.('dialog')) return;
  const n = v.el.isConnected ? v.el : (v.sel ? document.querySelector((v.sec ? '#' + v.sec + ' ' : '') + v.sel) : null);
  const destino = n || (v.sec ? document.getElementById(v.sec) : null); if (!destino) return;
  if (!n) destino.setAttribute('tabindex', '-1'); destino.focus({ preventScroll: !!n });
}
// Cada apertura empieza limpia: sin onclose ni returnValue de la vez anterior (C1).
function abrirDlg() { const d = $('#dlg'); d.onclose = null; d.returnValue = ''; if (!d.open) d.showModal(); navCapa('dlg'); return d; }
// ===== Ola 2 (B8) · botón Atrás: una entrada de historial por cambio de pestaña y por capa abierta (diálogo u hoja) =====
// La dirección no cambia (`history.pushState(estado, '', location.href)`): los parámetros ?demo, &asistente, &yo, ?vista y ?piel se conservan.
// Cada entrada lleva { it27: sesión, tab, dlg, hoja }. Atrás cierra primero la capa abierta, luego vuelve a la pestaña anterior y, desde la inicial, sale de la app.
// Cerrar una capa por su botón o con Escape consume su entrada (history.back) para no dejar entradas fantasma; mientras esa vuelta no llega, lo que quiera empujar espera en cola.
const NAV = { s: Math.random().toString(36).slice(2), tab: null, sub: null, dlg: false, hoja: false, cola: [], espera: false, t: 0 };
const navEstado = () => ({ it27: NAV.s, tab: TAB, sub: VSUB, dlg: NAV.dlg, hoja: NAV.hoja });
const navPush = () => { try { history.pushState(navEstado(), '', location.href); } catch { } };
const navReemplaza = () => { try { history.replaceState(navEstado(), '', location.href); } catch { } };
function navEmpuja(f) { if (NAV.espera) NAV.cola.push(f); else f(); }
function navLibera() { clearTimeout(NAV.t); NAV.espera = false; const c = NAV.cola.splice(0); c.forEach(navEmpuja); }
function navAtras() { navEmpuja(() => { NAV.espera = true; clearTimeout(NAV.t); NAV.t = setTimeout(navLibera, 1000); try { history.back(); } catch { navLibera(); } }); }
function navCapa(c) { if (NAV[c]) return; NAV[c] = true; navEmpuja(navPush); }
function navCierra(c) { if (!NAV[c]) return; NAV[c] = false; navAtras(); }
function navSync() { // al final de cada pintado: si la pestaña cambió (por cualquier camino), una entrada nueva
  if (NAV.tab === null) { NAV.tab = TAB; NAV.sub = VSUB; navEmpuja(navReemplaza); return; }
  if (TAB === NAV.tab && VSUB === NAV.sub) return; NAV.tab = TAB; NAV.sub = VSUB;
  navEmpuja(NAV.dlg || NAV.hoja ? navReemplaza : navPush); // con una capa abierta, el cambio de pestaña se anota en su misma entrada
}
$('#dlg')?.addEventListener('close', () => { if (!$('#dlg').open) navCierra('dlg'); });
addEventListener('popstate', e => {
  const s = e.state, mio = !!s && s.it27 === NAV.s, d = $('#dlg');
  if (NAV.espera) { // la vuelta la pidió la app para consumir su entrada: no cierra nada más
    NAV.espera = false; try { if (history.state && (history.state.tab !== TAB || (history.state.sub ?? null) !== VSUB)) history.replaceState({ ...history.state, tab: TAB, sub: VSUB }, '', location.href); } catch { } navLibera(); return;
  }
  if (d?.open && !(mio && s.dlg)) { NAV.dlg = false; d.close(); }
  if (HJ && !(mio && s.hoja)) { NAV.hoja = false; cerrarHoja(); }
  NAV.dlg = !!d?.open; NAV.hoja = !!HJ;
  const t = s && ['dia', 'falta', 'comer', 'gastos', 'mas', 'cuenta'].includes(s.tab) ? s.tab : null, sub = t === 'mas' && VIAJE_SUBS.includes(s.sub) ? s.sub : null;
  if (t && (t !== TAB || sub !== VSUB)) { if (t !== TAB) olvidarSecreto(); VIA_INICIO = false; const de = TAB === 'mas' ? VSUB : null; TAB = t; VSUB = sub; NAV.tab = t; NAV.sub = sub; pintar(); scrollTo(0, 0); if (t === 'mas' && (sub || de)) enfocarViaje(sub ? null : de); } else { NAV.tab = TAB; NAV.sub = VSUB; }
  if (!mio || s.dlg !== NAV.dlg || s.hoja !== NAV.hoja || s.tab !== TAB || (s.sub ?? null) !== VSUB) navReemplaza(); // entrada de otra sesión (recarga) o sin capa que mostrar: se adopta tal cual está
});
const campoL = (n, et, t = 'text', v = '', extra = '') => `<label>${et}<input name="${n}" type="${t}" value="${esc(v)}" ${extra}></label>`;
const campo = (n, ph, t = 'text', v = '') => `<input name="${n}" placeholder="${ph}" aria-label="${esc(ph)}" type="${t}" value="${esc(v)}">`;
// Hora para el campo «time»: «9:30» o «18:33:00» se muestran como 09:30 y 18:33. El campo deja vacío lo que no es HH:MM y la hora
// guardada desaparecía del formulario al editar (LED-134); lo que no se puede leer queda vacío y el campo lo pide: no se inventa.
const horaCampo = h => { const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(h ?? '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };
// Columnas de supabase/migraciones/2026-12-09_ola1_dia.sql (costo_eur, enlace, llega_h, llega_quien): se muestran y se mandan solo si las
// filas cargadas ya traen la llave; mandar una columna que la base aún no tiene haría fallar el guardado. La demo no tiene base: van siempre.
const planTiene = col => (DEMO && !sb && !SIN_COL.has(col)) || (!SIN_COL.has(col) && E.plan.some(p => col in p));
const textoMapa = (c, num) => c ? (num ? tr(`On the map: pin ${num}. Travel times are estimated from this point.`, `En el mapa: pin ${num}. Los traslados se estiman desde este punto.`) : tr('On the map. Travel times are estimated from this point.', 'En el mapa. Los traslados se estiman desde este punto.'))
  : tr('Not on the map: what you type in «Where» is not checked against a map, so there is no pin and no travel time to or from here. To put a place on the map, look it up in the search above the plan.', 'Sin punto en el mapa: lo que escribes en «Dónde» no se comprueba en un mapa, así que no hay pin ni tiempo de traslado hacia o desde aquí. Para ponerlo en el mapa, búscalo en el buscador de arriba del plan.');
function formPlan(p = {}, op = {}) {
  fotoForm('plan', p);
  const ed = !!p.id, si = v => v ? 'checked' : '', dOrig = p.d || DIA, c = ed ? coordsPlan(p) : null;
  const conCosto = planTiene('costo_eur'), conEnlace = planTiene('enlace'), conResD = ed && planTiene('reservado_d'), conCan = ed && planTiene('cancelada'), conSin = ed && planTiene('sin_boleto');
  let avisoLugar = false;
  let elegida = null; // D45-01: lugar buscado desde este formulario ({ lat, lng }); si se elige, el pin se mueve y el aviso del «Dónde» sobra
  const real = ed ? costoRealDePlan(p.id, E.pagos, TC) : null;
  // v53 (UX-01): lo opcional va plegado en «Más detalles»; se abre solo si ya trae algo (al editar) o si se viene a poner la reserva.
  const masAbierto = op.foco === 'reservado' || !!(p.boleto_obligatorio || p.sin_boleto || p.compra_antes || p.reservado || p.enlace || p.costo_eur != null || p.nota || (ed && real?.n));
  // Ola 4 · mover de día: el selector «Día» agrupa los días por lo que dice diasQueEncajan; los mismos valores, solo informa y nunca bloquea.
  const encaje = ed ? diasQueEncajan(p, { plan: vivos(E.plan), traslados: vivos(E.traslados), lugares: vivos(E.lugares), ciudades: CIUDAD_NOCHE, ciudadesDia: CIUDAD }) : [];
  const esDiaTarea = d => op.diaTarea != null && d === op.diaTarea && d !== dOrig;
  const razonDia = x => [x.actual ? tr('current day', 'día actual') : '', esDiaTarea(x.d) ? tr('the day your task says', 'el día que dice tu tarea') : '', ...x.razones].filter(Boolean);
  const opcionesDia = () => {
    const lista = encaje.some(x => x.d === dOrig) ? encaje : [{ d: dOrig, nivel: 'encaja', razones: [], actual: true }, ...encaje];
    const op1 = x => `<option value="${x.d}" ${x.d === dOrig ? 'selected' : ''}>${esc(diaLargo(x.d))}${cc(x.d) ? ' · ' + esc(cc(x.d)) : ''}${x.actual || x.nivel !== 'encaja' || esDiaTarea(x.d) ? ' · ' + esc(x.actual || esDiaTarea(x.d) ? razonDia(x)[0] : x.razones[0]) : ''}</option>`;
    return [['encaja', tr('Days that fit', 'Días que encajan')], ['con_aviso', tr('With a warning', 'Con aviso')], ['no_encaja', tr('Do not fit', 'No encajan')]].map(([n, et]) => { const xs = lista.filter(x => x.nivel === n); return xs.length ? `<optgroup label="${esc(et)}">${xs.map(op1).join('')}</optgroup>` : ''; }).join('');
  };
  dialogo(`<h3>${ed ? tr('Edit', 'Editar') : tr(`Add to ${diaMes(DIA)}`, `Agregar al ${diaMes(DIA)}`)}</h3>
    <div class="fp-busca"><label for="fp-q">${tr(`Find the place on the map (${cc(DIA)})`, `Buscar el lugar en el mapa (${cc(DIA)})`)}</label><input type="search" id="fp-q" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="fp-res"><ul class="hj-res" id="fp-res" role="listbox" hidden aria-label="${tr('Results', 'Resultados')}"></ul><p class="tenue" id="fp-ok" role="status" hidden></p></div>
    <input type="hidden" name="lat" value="${esc(p.lat ?? '')}"><input type="hidden" name="lng" value="${esc(p.lng ?? '')}">
    <div class="dos">${campoL('h', tr('Time (optional)', 'Hora (opcional)'), 'time', horaCampo(p.h))}<label>${tr('Who', 'Quién')}<select name="quien">${['ambos', 'lau', 'osv'].map(r => `<option value="${r}" ${(p.quien || 'ambos') === r ? 'selected' : ''}>${r === 'ambos' ? tr('Both of you', 'Los dos') : esc(nombre(r))}</option>`).join('')}</select></label></div>
    ${campoL('txt', tr('What', 'Qué'), 'text', p.txt || '', 'required')}${campoL('lugar', tr('Where', 'Dónde'), 'text', p.lugar || '', 'aria-describedby="f-mapa"')}<p id="f-mapa" class="f-mapa ${c ? 'si' : 'no'}">${textoMapa(c, ed && p.d === DIA ? NUMS.get(p.id) : null)}</p>
    <div class="dos">${campoL('dur_min', tr('Minutes', 'Minutos'), 'number', p.dur_min || '', 'min="1" max="1440" step="1" inputmode="numeric"')}<label>${tr('Day', 'Día')}<select name="d"${ed ? ' aria-describedby="fp-dia-ayuda"' : ''}>${ed ? opcionesDia() : (DIAS.includes(dOrig) ? DIAS : [dOrig, ...DIAS]).map(d => `<option value="${d}" ${d === dOrig ? 'selected' : ''}>${esc(diaLargo(d))}${cc(d) ? ' · ' + esc(cc(d)) : ''}</option>`).join('')}</select></label></div>
    ${ed ? `<p class="tenue fp-dia-ayuda" id="fp-dia-ayuda" role="status"></p><button type="button" class="liga" id="fp-hora-libre" hidden></button>` : ''}
    <details class="fp-mas"${masAbierto ? ' open' : ''}><summary>${tr('More details (ticket, booking, cost, notes)', 'Más detalles (entrada, reserva, costo, notas)')}</summary>
    <label class="chk"><input type="checkbox" name="boleto_obligatorio" ${si(p.boleto_obligatorio)}> ${tr('Needs a ticket', 'Necesita entrada')}</label>
    ${conSin ? `<label class="chk"><input type="checkbox" name="sin_boleto" ${si(p.sin_boleto)}> ${tr('No ticket needed (even if the official site sells tickets)', 'No requiere boleto (aunque el sitio oficial venda entradas)')}</label>` : ''}
    ${campoL('compra_antes', tr('Buy before', 'Comprar antes de'), 'date', p.compra_antes || '')}
    <label class="chk"><input type="checkbox" name="reservado_si" ${si(p.reservado)}> ${tr('Already booked', 'Ya está reservado')}</label>
    ${campoL('reservado', tr('Confirmation number (optional)', 'Número de confirmación (opcional)'), 'text', SIN_NUM(p.reservado) ? '' : p.reservado || '')}${SIN_NUM(p.reservado) ? `<p class="tenue">${tr('Marked as booked, with no confirmation number yet. Add it here if you have it.', 'Marcado como reservado, todavía sin número de confirmación. Agrégalo aquí si lo tienes.')}</p>` : ''}
    ${conCan && p.reservado ? `<label class="chk"><input type="checkbox" name="reserva_cancelada" ${si(p.cancelada && op.foco !== 'reservado')}> ${tr('The booking was cancelled', 'La reserva se canceló')}</label>` : ''}
    ${conResD && p.reservado ? `${reservaDeOtroDia(p) ? `<p class="tenue" id="fp-res-otro">${tr(`The booking was made for ${diaMes(p.reservado_d)}.`, `La reserva se hizo para el ${diaMes(p.reservado_d)}.`)}</p>` : ''}<label class="chk"><input type="checkbox" name="reservado_hoy"> ${tr('The booking is already for this day', 'La reserva ya es para este día')}</label>` : ''}
    ${conEnlace ? campoL('enlace', tr('Official link to buy or book (optional)', 'Enlace oficial de compra o reserva (opcional)'), 'url', p.enlace || '', `pattern="https://.+" placeholder="https://…" title="${esc(tr('A link that starts with https://', 'Un enlace que empiece con https://'))}"`) : ''}
    ${conCosto ? campoL('costo_eur', tr(`Estimated cost in ${PAQUETE.dinero.en_palabras[0]}, for the plan (optional)`, `Costo estimado en ${PAQUETE.dinero.en_palabras[1]}, para el plan (opcional)`), 'number', p.costo_eur ?? '', 'min="0" max="100000" step="0.01" inputmode="decimal"') : ''}
    ${ed ? `<p class="fp-real" id="fp-real"><b>${tr('Real cost', 'Costo real')}</b>: ${real.n ? tr(`${dinero(real.eur)} from ${real.n} linked ${real.n === 1 ? 'payment' : 'payments'}${real.sinConvertir ? ` (${real.sinConvertir} not converted yet)` : ''}`, `${dinero(real.eur)} de ${real.n} ${real.n === 1 ? 'pago ligado' : 'pagos ligados'}${real.sinConvertir ? ` (${real.sinConvertir} sin convertir todavía)` : ''}`) : tr('no payments linked yet', 'todavía sin pagos ligados')} <button type="button" class="liga" id="fp-pago">${tr('Record a payment', 'Registrar un pago')}</button></p>` : ''}
    <label>${tr('Notes or plan B (optional)', 'Notas o plan B (opcional)')}<textarea name="nota" rows="2" maxlength="500">${esc(p.nota || '')}</textarea></label></details>`,
    async f => {
      if (!String(f.txt ?? '').trim()) return { aviso: tr('Write what it is.', 'Escribe qué es.') }; // v53 (DIA-01): solo espacios no es un nombre
      const nuevo = { d: +f.d || dOrig, h: f.h, quien: f.quien, txt: f.txt.trim(), lugar: f.lugar.trim() || null, dur_min: f.dur_min ? +f.dur_min : null, boleto_obligatorio: !!f.boleto_obligatorio, compra_antes: f.compra_antes || null, reservado: (!f.reservado_si && f.reservado.trim() === String(p.reservado || '').trim() ? '' : f.reservado.trim()) || (f.reservado_si ? (SIN_NUM(p.reservado) ? p.reservado : 'sí') : null), nota: (f.nota || '').trim() || null,
        ...(f.lat !== '' && f.lng !== '' && f.lat != null && Number.isFinite(+f.lat) && Number.isFinite(+f.lng) && (!ed || +f.lat !== p.lat || +f.lng !== p.lng) ? { lat: +f.lat, lng: +f.lng } : {}),
        ...(conCosto ? { costo_eur: f.costo_eur === '' || f.costo_eur == null ? null : +f.costo_eur } : {}), ...(conEnlace ? { enlace: (f.enlace || '').trim() || null } : {}) };
      // v49: día para el que se hizo la reserva (solo si la base ya tiene la columna). Sin reserva, o con la casilla «ya es para este día», o con una
      // reserva nueva o un código nuevo: null. Con la reserva de siempre: el día en que se hizo (el guardado antes, o el original) y null si la actividad
      // vuelve a ese día.
      if (conCan) nuevo.cancelada = !!f.reserva_cancelada && !!nuevo.reservado;
      if (conSin) nuevo.sin_boleto = !!f.sin_boleto && !nuevo.boleto_obligatorio;
      if (conResD) { const res = nuevo.reservado; nuevo.reservado_d = !res || f.reservado_hoy || !p.reservado || res !== p.reservado ? null : reservadoDAlMover({ ...p, reservado_d: p.reservado_d ?? dOrig }, nuevo.d); }
      if (!ed) return confirmaGuardado(await escribe('plan', nuevo), 'Saved to the plan.', 'Guardado en el plan.');
      // Editar manda SOLO lo que cambió (LED-134, LED-135): lo que no se tocó no viaja, así una hora o una duración guardadas nunca se
      // reescriben con lo que el formulario alcanzó a leer, ni pisan lo que el otro cambió al mismo tiempo en otro campo.
      const antes = { d: dOrig, h: horaCampo(p.h) || p.h, quien: p.quien || 'ambos', txt: p.txt, lugar: p.lugar || null, dur_min: p.dur_min || null, boleto_obligatorio: !!p.boleto_obligatorio, compra_antes: p.compra_antes || null, reservado: p.reservado || null, nota: p.nota || null, costo_eur: p.costo_eur ?? null, enlace: p.enlace || null, ...(conCan ? { cancelada: !!p.cancelada } : {}), ...(conSin ? { sin_boleto: !!p.sin_boleto } : {}), ...(conResD ? { reservado_d: p.reservado_d ?? null } : {}) };
      const cambios = Object.fromEntries(Object.entries(nuevo).filter(([k, v]) => v !== antes[k]));
      if (!Object.keys(cambios).length) return true;
      if ('lugar' in cambios && c && !avisoLugar && !elegida) { avisoLugar = true; return { aviso: tr('Typing a new «Where» does not move the map pin: it stays at the old place and travel times still use it. Tap Save again to keep it that way.', 'Escribir otro «Dónde» no mueve el pin del mapa: se queda en el lugar anterior y los traslados se siguen calculando desde ahí. Toca Guardar otra vez para dejarlo así.') }; }
      if ('txt' in cambios && p.txt_en !== undefined) cambios.txt_en = null;
      const w = await escribe('plan', { id: p.id, ...cambios });
      if (w && 'd' in cambios) { const dRes = conResD ? ('reservado_d' in cambios ? cambios.reservado_d : p.reservado_d) ?? null : dOrig;
        const conReserva = ('reservado' in cambios ? cambios.reservado : p.reservado) && dRes != null ? tr(` The booking is still for ${diaMes(dRes)}: change it, or undo.`, ` La reserva sigue siendo del ${diaMes(dRes)}: cámbiala o deshaz.`) : '';
        guardado(w, tr(`Moved to ${diaMes(cambios.d)}: ${corto(cambios.txt || txt(p, 'txt'))}.`, `Pasó al ${diaMes(cambios.d)}: ${corto(cambios.txt || txt(p, 'txt'))}.`) + conReserva, () => escribe('plan', { id: p.id, d: dOrig, ...('reservado_d' in cambios ? { reservado_d: p.reservado_d ?? null } : {}) })); }
      else if (w) guardado(w, tr('Saved.', 'Guardado.'));
      return w;
    },
    ed ? () => { borrarSuave('plan', p.id); toast(tr(`Removed from the plan: ${corto(txt(p, 'txt'))}.`, `Quitado del plan: ${corto(txt(p, 'txt'))}.`), () => escribe('plan', { id: p.id, borrado: null })); } : null,
    tr('Remove from plan', 'Quitar del plan'));
  $('#dlg-f').addEventListener('invalid', e => { const m = e.target.closest('details.fp-mas'); if (m) m.open = true; }, true); // un campo no válido dentro de «Más detalles» lo abre para poder avisar
  ligarBuscaForm(r => { elegida = r; }, ed ? { p, dOrig } : null);
  if (ed) {
    const sel = $('#dlg-f [name=d]'), ayuda = $('#fp-dia-ayuda'), btnH = $('#fp-hora-libre');
    const pinta = () => {
      const x = encaje.find(y => y.d === +sel.value), r = x ? razonDia(x) : [];
      ayuda.textContent = r.length ? r.map(t => t.charAt(0).toUpperCase() + t.slice(1)).join('. ') + '.' : tr('Nothing in the way that day.', 'Nada lo estorba ese día.');
      const h = x?.hora_libre; btnH.hidden = !h || $('#dlg-f [name=h]').value === h;
      if (h) { btnH.textContent = tr(`Use ${h}`, `Usar las ${h}`); btnH.dataset.h = h; }
    };
    sel.addEventListener('change', pinta); pinta();
    btnH.onclick = () => { $('#dlg-f [name=h]').value = btnH.dataset.h; btnH.hidden = true; };
    if (op.foco === 'dia') sel.focus();
  }
  if (op.foco === 'reservado') { const si1 = $('#dlg-f [name=reservado_si]'); if (si1) si1.checked = true; $('#dlg-f [name=reservado]')?.focus(); }
}
// D45-01: el mismo buscador de Día (servidor, respaldo de OpenStreetMap, coincidencias del viaje) dentro de un formulario; nada de lo escrito se pierde:
// al elegir se llenan «Qué» (si estaba vacío), «Dónde» y el punto del mapa, y se deja lo demás tal cual.
let BF_N = 0;
let BF_AC = null; // v53 (COMER-09): una búsqueda del formulario cancela la anterior
async function buscarParaForm(q) {
  if (DEMO && !sb) { const k = normT(q); return DEMO_LUGARES.filter(x => (!x.ciudad || String(CIUDAD[DIA] || '').startsWith(x.ciudad.slice(0, 4))) && (!k || normT(x.nombre + ' ' + x.s[IDIOMA]).includes(k))).map(x => ({ place_id: x.id, nombre: x.nombre, secundario: x.s[IDIOMA], lat: x.lat, lng: x.lng, direccion: x.direccion })); }
  BF_AC?.abort(); BF_AC = new AbortController();
  let r = null;
  if (sb && q.trim().length >= 2) {
    if (Date.now() >= BUSCA_SERVIDOR_DESDE) { try { const x = await llamarLugares('buscar', { texto: q.trim(), ciudad: CIUDAD[DIA], idioma: IDIOMA, sessionToken: BUSQ.token }); r = Array.isArray(x) ? agruparYOrdenar(x) : []; } catch { BUSCA_SERVIDOR_DESDE = Date.now() + 10 * 60e3; } }
    if (r === null) { try { r = await buscarPhoton({ texto: q.trim(), centro: centroDelDia(), ciudad: CIUDAD[DIA], idioma: IDIOMA, signal: BF_AC.signal }); } catch { r = null; } }
  }
  return Array.isArray(r) && r.length ? r : coincidenciasLocales(q);
}
function ligarBuscaForm(alElegir, ed) {
  const f = $('#dlg-f'), q = f?.querySelector('#fp-q'), ul = f?.querySelector('#fp-res'), ok = f?.querySelector('#fp-ok'); if (!q) return;
  let res = [], tocado = false;
  q.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); }); // Enter no guarda ni cancela el formulario
  q.oninput = () => {
    const n = ++BF_N; res = []; ul.hidden = true; ul.innerHTML = ''; q.setAttribute('aria-expanded', 'false');
    clearTimeout(q._k); if (q.value.trim().length < 2) return;
    q._k = setTimeout(async () => {
      let r = []; try { r = await buscarParaForm(q.value); } catch { r = []; } if (n !== BF_N || !document.contains(q)) return;
      res = r.slice(0, 6); ul.hidden = false; q.setAttribute('aria-expanded', 'true');
      ul.innerHTML = res.length ? res.map((x, i) => `<li role="presentation"><button type="button" role="option" data-fp="${i}"><b>${esc(x.nombre)}</b><span>${esc(x.secundario || x.direccion || '')}</span></button></li>`).join('') : `<li class="nota" role="presentation">${tr('No results. You can still type the place by hand.', 'Sin resultados. Puedes escribir el lugar a mano.')}</li>`;
    }, 250);
  };
  ul.onclick = async e => {
    const b = e.target.closest('[data-fp]'); if (!b) return; const x = res[+b.dataset.fp]; if (!x) return;
    let lat = x.ficha?.lat ?? x.lat, lng = x.ficha?.lng ?? x.lng, dir = x.ficha?.direccion ?? x.direccion ?? x.secundario ?? null, nom = x.nombre;
    if (!Number.isFinite(+lat) || !Number.isFinite(+lng) || lat == null) {
      if (!sb || !x.place_id) { ok.hidden = false; ok.textContent = tr('That result has no point on the map. Choose another.', 'Ese resultado no tiene punto en el mapa. Elige otro.'); return; }
      ok.hidden = false; ok.textContent = tr('Locating…', 'Ubicando…');
      try { const g = await llamarLugares('ficha', { place_id: x.place_id, d: DIA, sessionToken: BUSQ.token, idioma: IDIOMA }); lat = g?.lat; lng = g?.lng; dir = g?.direccion || dir; nom = g?.nombre || nom; } catch { lat = null; }
      if (!Number.isFinite(+lat) || lat == null || !document.contains(q)) { ok.textContent = tr('Couldn\'t locate that place. Choose another or type it by hand.', 'No se pudo ubicar ese lugar. Elige otro o escríbelo a mano.'); return; }
    }
    const set = (n, v) => { const el = f.querySelector(`[name=${n}]`); if (el) el.value = v ?? ''; };
    set('lat', +lat); set('lng', +lng); set('lugar', dir || nom); if (!(f.querySelector('[name=txt]')?.value || '').trim()) set('txt', nom);
    alElegir({ lat: +lat, lng: +lng }); tocado = true;
    const m = f.querySelector('#f-mapa'); if (m) { m.className = 'f-mapa si'; m.textContent = tr('On the map: located from the search. Travel times will use this point.', 'En el mapa: ubicado desde la búsqueda. Los traslados usarán este punto.'); }
    ok.hidden = false; ok.textContent = tr(`Located: ${nom}`, `Ubicado: ${nom}`); ul.hidden = true; ul.innerHTML = ''; q.value = ''; q.setAttribute('aria-expanded', 'false');
  };
  const pago = f.querySelector('#fp-pago');
  // Todo el formulario contra como se pintó (la hora normalizada a HH:MM): ningún campo queda fuera de la comprobación.
  const instante = () => JSON.stringify([...new FormData(f)].map(([k, v]) => [k, typeof v === 'string' ? (horaCampo(v) || v) : '']));
  const pintado = instante();
  if (pago && ed) pago.onclick = () => {
    const sucio = instante() !== pintado;
    if (sucio || tocado) { let a = f.querySelector('.fp-real-aviso'); if (!a) { a = document.createElement('p'); a.className = 'tenue fp-real-aviso'; a.setAttribute('role', 'status'); f.querySelector('#fp-real').after(a); } a.textContent = tr('Save the changes to the activity first; then you can record the payment from here.', 'Guarda primero los cambios de la actividad; después podrás registrar el pago desde aquí.'); return; }
    $('#dlg').close('hecho'); formPago({ plan_id: ed.p.id, comercio: corto(txt(ed.p, 'txt'), 40) });
  };
}

function formReserva(s) {
  dialogo(`<h3>${tr('Booking', 'Reserva')}: ${esc(L(s.elegido)?.nombre || '')}</h3>${campo('reserva_hora', tr('Time', 'Hora'), 'time', s.h || MOMENTO_H[s.momento])}${campo('reserva_pax', tr('People', 'Personas'), 'number', 2)}${campo('reserva_conf', tr('Confirmation number', 'Número de confirmación'))}${campo('reserva_nombre', tr('Name on the booking', 'A nombre de'))}`,
    f => rpcCola('reservar_slot', { p_slot: s.id, p_hora: f.reserva_hora || null, p_pax: +f.reserva_pax || 2, p_conf: f.reserva_conf || null, p_nombre: f.reserva_nombre || null },
      () => poner('slots', { ...s, estado: 'reservado', ...f, reserva_pax: +f.reserva_pax || 2 })));
}
function formCandidata(slot) {
  const ls = vivos(E.lugares).filter(l => esLugarDeComer(l) && l.veredicto !== 'TRAMPA' && (!l.ciudad || String(CIUDAD[DIA] || '').startsWith(l.ciudad.slice(0, 4))));
  // vuelta7b (D-S3): lo que la tarjeta marca «Cerrado ese día» no se puede proponer para ese slot; «no se sabe» no es cerrado. R5-2: cuenta también el horario verificado de las evidencias.
  const sl = E.slots.find(x => x.id === slot), cerrado = l => !!sl && horarioDeLugar(l, sinEv() ? [] : E.evidencias, sl.d, sl.h || MOMENTO_H[sl.momento], /cena/i.test(sl.momento) ? 'cena' : 'almuerzo').abre === false;
  const ya = l => E.candidatas.some(c => c.slot_id === slot && c.lugar_id === l.id); // R5-4: un lugar que ya es opción se dice; antes el cuadro se cerraba sin explicar nada
  if (!ls.some(l => !cerrado(l) && !ya(l))) return alerta(tr('There are no more places to suggest for this meal: the rest are closed or already on the list. You can plan it from Day.', 'No quedan lugares que sugerir para esta comida: los demás están cerrados o ya están en la lista. Puedes planearla desde Día.'));
  const nota = l => cerrado(l) ? ' · ' + tr('Closed that day', 'Cerrado ese día') : ya(l) ? ' · ' + tr('Already on the list', 'Ya está en la lista') : '';
  dialogo(`<h3>${tr('Suggest a place', 'Sugerir un lugar')}</h3><select name="lugar_id">${ls.map(l => `<option value="${esc(l.id)}" ${nota(l) ? 'disabled' : ''}>${esc(l.nombre)}${l.google ? ' · ' + l.google : ''}${nota(l)}</option>`).join('')}</select>`,
    // Proponer = INSERT que ignora duplicados (la misma candidata dos veces no cambia nada ni pisa a quien la propuso).
    f => { const l = ls.find(x => x.id === f.lugar_id);
      if (!l || cerrado(l)) return { aviso: tr('That place is closed that day. Choose another one.', 'Ese lugar está cerrado ese día. Elige otro.') };
      if (ya(l)) return { aviso: tr('That place is already on the list for this meal.', 'Ese lugar ya está en la lista de esta comida.') };
      return escribe('candidatas', { slot_id: slot, lugar_id: f.lugar_id, propuesta_por: YO }, 'slot_id,lugar_id', { ignorar: true }); });
}
// ---------- Buscar hotel (sustituye al formulario): enlaces con las fechas ya puestas, resultados si hay sesión y «Ya reservé» sin teclear ----------
let BH = null;
const bhDias = (de, a, sel) => Array.from({ length: a - de + 1 }, (_, i) => de + i).map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${esc(diaLargo(d))}</option>`).join('');
const bhCiudades = c0 => [...new Set([c0, ...Object.values(CIUDAD_NOCHE)])].filter(Boolean);
function buscarHotel(pre = {}, modo = 'buscar') {
  const c0 = pre.ciudad || CIUDAD_NOCHE[DIA], d0 = Math.min(ULTIMO() - 1, Math.max(PRIMERO(), +pre.desde || DIA)), r0 = +pre.hasta > d0 ? { desde: d0, hasta: Math.min(ULTIMO(), +pre.hasta) } : rangoNoches(CIUDAD_NOCHE, c0, d0, ULTIMO());
  BH = { ya: modo === 'ya', huespedes: 2, hab: 1, ciudad: c0, a: r0.desde, b: r0.hasta, web: null, nombre: null, n: 0, nq: 0, k: null, res: null, elegido: null, token: Math.random().toString(36).slice(2) + Date.now().toString(36) };
  const f = $('#dlg-f');
  f.innerHTML = `<h3>${modo === 'ya' ? tr('Add the hotel you booked', 'Agregar el hotel que ya reservaste') : tr('Find a hotel', 'Buscar hotel')}</h3>
    <div class="bh-campos"><label>${tr('City', 'Ciudad')}<select id="bh-c">${bhCiudades(c0).map(c => `<option value="${esc(c)}" ${c === c0 ? 'selected' : ''}>${esc(ciu(c))}</option>`).join('')}</select></label>
    <label>${tr('First night', 'Primera noche')}<select id="bh-a">${bhDias(PRIMERO(), ULTIMO() - 1, BH.a)}</select></label>
    <label>${tr('Check-out', 'Salida')}<select id="bh-b">${bhDias(BH.a + 1, ULTIMO(), BH.b)}</select></label>
    <label>${tr('Guests', 'Huéspedes')}<select id="bh-h">${[1, 2, 3, 4].map(n => `<option value="${n}" ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>${tr('Rooms', 'Habitaciones')}<select id="bh-r">${[1, 2, 3].map(n => `<option value="${n}">${n}</option>`).join('')}</select></label></div>
    <p class="tenue" id="bh-info" role="status"></p>
    <div class="bh-busca" ${modo === 'ya' ? 'hidden' : ''}><div id="bh-enlaces" class="hj-acciones"></div><div id="bh-lista"></div></div>
    <h4 id="bh-ya-t">${tr('Already booked?', '¿Ya reservaste?')}</h4>
    <label>${tr('Find your hotel by name', 'Busca tu hotel por nombre')}<input type="search" id="bh-q" autocomplete="off" aria-controls="bh-res"></label>
    <ul class="hj-res" id="bh-res" hidden></ul><div id="bh-card"></div>
    <p><button type="button" class="liga" id="bh-mano">${tr('Enter the details yourself', 'Escribir los datos a mano')}</button></p>
    <div class="dos"><button value="no" formnovalidate>${tr('Close', 'Cerrar')}</button></div>`;
  const d = abrirDlg();
  $('#bh-c').onchange = e => { BH.ciudad = e.target.value; const r = estanciaCiudad(CIUDAD_NOCHE, BH.ciudad, PRIMERO(), ULTIMO()) || rangoNoches(CIUDAD_NOCHE, BH.ciudad, BH.a, ULTIMO()); BH.a = r.desde; BH.b = r.hasta; $('#bh-a').innerHTML = bhDias(PRIMERO(), ULTIMO() - 1, BH.a); $('#bh-b').innerHTML = bhDias(BH.a + 1, ULTIMO(), BH.b); bhPintar(); };
  $('#bh-a').onchange = e => { BH.a = +e.target.value; if (BH.b <= BH.a) BH.b = Math.min(BH.a + 1, ULTIMO()); $('#bh-b').innerHTML = bhDias(BH.a + 1, ULTIMO(), BH.b); bhPintar(); };
  $('#bh-b').onchange = e => { BH.b = +e.target.value; bhPintar(); };
  $('#bh-h').onchange = e => { BH.huespedes = +e.target.value; bhPintar(); }; $('#bh-r').onchange = e => { BH.hab = +e.target.value; bhPintar(); };
  $('#bh-q').oninput = e => { clearTimeout(BH.kq); const q = e.target.value; BH.nq++; BH.res = null; { const ul = $('#bh-res'); ul.hidden = true; ul.innerHTML = ''; } BH.kq = setTimeout(() => bhBuscarLugar(q), 250); }; // los resultados de la consulta anterior se retiran al instante
  $('#bh-res').onclick = e => { const b = e.target.closest('[data-i]'); if (b && Array.isArray(BH.res)) bhElegir(BH.res[+b.dataset.i]); };
  $('#bh-mano').onclick = () => { const v = { ciudad: BH.ciudad, desde: BH.a, hasta: BH.b }; d.addEventListener('close', () => formHotel(v), { once: true }); d.close('mano'); };
  bhPintar();
  if (modo === 'ya') { $('#bh-ya-t').scrollIntoView?.({ block: 'start' }); $('#bh-q').focus(); }
}
function bhPintar() {
  const info = $('#bh-info'), box = $('#bh-enlaces'); if (!info || !BH) return;
  const r = enlacesHotel({ ciudad: CIUDAD_LOCAL[BH.ciudad] || BH.ciudad, entrada: diaISO(BH.a), salida: diaISO(BH.b), adultos: BH.huespedes, web: BH.web });
  if (!r.ok) { info.textContent = r.motivo === 'bad_adults' ? tr('The search works for 1 to 4 guests.', 'La búsqueda sirve para 1 a 4 huéspedes.') : tr('Check-out has to be after the first night.', 'La salida tiene que ser después de la primera noche.'); box.innerHTML = ''; $('#bh-lista').innerHTML = ''; return; }
  const n = r.noches; info.textContent = tr(`${n} ${n === 1 ? 'night' : 'nights'}: ${diaLargo(BH.a)} to ${diaLargo(BH.b)}`, `${n} ${n === 1 ? 'noche' : 'noches'}: del ${diaLargo(BH.a, true)} al ${diaLargo(BH.b, true)}`);
  const T = { maps: tr(`Google Maps: hotels in ${ciu(BH.ciudad)}`, `Google Maps: hoteles en ${ciu(BH.ciudad)}`), booking: tr(`Booking.com, ${diaLargo(BH.a)} to ${diaLargo(BH.b)}`, `Booking.com, del ${diaLargo(BH.a, true)} al ${diaLargo(BH.b, true)}`), oficial: tr('Hotel website', 'Sitio del hotel') + (BH.nombre ? ': ' + BH.nombre : '') };
  box.innerHTML = r.enlaces.map(x => `<a class="boton ${x.id === 'booking' ? 'prim' : ''}" href="${esc(x.id === 'booking' ? x.url + (BH.hab > 1 ? (x.url.includes('?') ? '&' : '?') + 'no_rooms=' + BH.hab : '') : x.url)}" target="_blank" rel="noopener">${esc(T[x.id])}</a>`).join('') + `<p class="tenue">${tr('Booking opens with your dates already set. Maps doesn\'t take dates.', 'Booking se abre con tus fechas ya puestas. Maps no lleva fechas.')}</p>`;
  bhServidor();
}
// Con sesión, la función de hoteles trae precios. Si vienen del entorno de pruebas del proveedor (la función lo declara con sandbox:true; sin ese dato se supone prueba), la persona lo lee ANTES de ver un importe
// y junto a cada precio, y un importe de prueba no se presenta como tarifa real ni como disponibilidad. Sin sesión, sin llave o sin señal, quedan solo los enlaces con fechas, sin precio.
function bhListaHtml(j, v) {
  const prueba = j.sandbox !== false;
  const hs = (j.hoteles || []).slice().sort((x, y) => (y.disponible !== false) - (x.disponible !== false) || (x.total ?? 1e12) - (y.total ?? 1e12)).slice(0, 8);
  const precio = (x, m) => { try { return dinero(x, m || BASE); } catch { return x + ' ' + (m || ''); } };
  const chip = prueba ? `<span class="chip prueba">${tr('Test price', 'Precio de prueba')}</span> ` : '';
  const aviso = prueba ? `<p class="bh-prueba" role="note"><b>${tr('Test prices.', 'Precios de prueba.')}</b> ${tr('These amounts come from the provider\'s test system. They are not real rates and say nothing about availability.', 'Estos importes vienen del sistema de pruebas del proveedor. No son tarifas reales y no dicen nada de la disponibilidad.')}</p>` : '';
  if (!hs.length) return '';
  const fila = h => `<li class="${h.disponible === false ? 'no' : ''}"><div><b>${esc(h.nombre)}</b>${h.estrellas ? ` <span class="tenue">${'★'.repeat(Math.min(5, Math.round(+h.estrellas) || 0))}</span>` : ''}<small>${h.disponible === false ? (prueba ? tr('No offer in the test data', 'Sin oferta en los datos de prueba') : tr('Not available for those dates', 'No disponible en esas fechas')) : `${chip}${Number.isFinite(+h.total) && h.total !== null ? `${precio(h.total, h.moneda)} ${tr('total stay', 'total de la estancia')}${h.por_noche ? ` · ${precio(h.por_noche, h.moneda)} ${tr('per night', 'por noche')}` : ''}` : tr('Available, no price to compare', 'Disponible, sin precio comparable')}${Number.isFinite(+h.impuestos) && h.impuestos !== null ? ` · ${precio(h.impuestos, h.moneda)} ${tr('taxes', 'de impuestos')}` : ''}${h.cancela_hasta ? ` · ${tr('free cancellation until ', 'cancelación gratis hasta el ')}${esc(fechaTxt(String(h.cancela_hasta).slice(0, 10)))}` : ''}`}</small></div>${h.disponible === false ? '' : `<a class="boton" href="${esc(enlaceBookingHotel(h.nombre, v))}" target="_blank" rel="noopener">${prueba ? tr('Look on Booking', 'Buscar en Booking') : tr('Book', 'Reservar')}</a>`}</li>`;
  return `<h4>${prueba ? tr('Test prices for your dates', 'Precios de prueba para tus fechas') : tr('Prices for your dates', 'Precios para tus fechas')}</h4>${aviso}<ul class="bh-lista">${hs.map(fila).join('')}</ul><p class="tenue">${tr('You pay on the provider\'s site, never here.', 'El pago se hace en el sitio del proveedor, nunca aquí.')}</p>`;
}
function bhServidor() {
  const lista = $('#bh-lista'); if (!lista || !BH) return; const n = ++BH.n; clearTimeout(BH.k);
  const fx = DEMO && typeof window.__it27?.hotelesFixture === 'function' ? window.__it27.hotelesFixture : null;
  if ((!sb && !fx) || BH.ya || !(BH.b > BH.a)) { lista.innerHTML = ''; return; }
  BH.k = setTimeout(async () => {
    try {
      const v = { ciudad: CIUDAD_LOCAL[BH.ciudad] || BH.ciudad, entrada: diaISO(BH.a), salida: diaISO(BH.b), adultos: BH.huespedes };
      let j;
      if (fx) j = await fx(v);
      else {
        const { data: { session } } = await sb.auth.getSession(); if (!session || n !== BH.n) return;
        const r = await fetch(`${SUPABASE_URL}/functions/v1/hoteles/buscar`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token }, body: JSON.stringify(v) });
        if (n !== BH.n) return; if (!r.ok) { lista.innerHTML = ''; return; }
        j = await r.json();
      }
      if (n !== BH.n) return; if (!j || j.disponible === false) { lista.innerHTML = ''; return; } // sin llave: no hay precios, sin aviso de error
      lista.innerHTML = bhListaHtml(j, v);
    } catch { if (n === BH.n) lista.innerHTML = ''; }
  }, 700);
}
async function bhBuscarLugar(q) {
  const n = ++BH.nq, ul = $('#bh-res'); if (!ul) return;
  let r = null;
  if (q.trim().length < 2) r = null;
  else if (!sb) { const k = normT(q); r = DEMO_HOTELES.filter(x => normT(x.nombre).includes(k)).map(x => ({ place_id: x.id, nombre: x.nombre, secundario: x.direccion })); }
  else { try { r = await llamarLugares('buscar', { texto: q.trim(), ciudad: BH.ciudad, idioma: IDIOMA, sessionToken: BH.token }); } catch { r = 'error'; } }
  if (n !== BH.nq || !$('#bh-res')) return;
  BH.res = r; ul.hidden = r === null;
  ul.innerHTML = r === null ? '' : r === 'error' ? `<li class="nota">${tr('Search isn\'t available right now. Try again, or add it by hand.', 'La búsqueda no está disponible ahora. Inténtalo otra vez o agrégalo a mano.')}</li>`
    : r.length ? r.map((x, i) => `<li><button type="button" data-i="${i}"><b>${esc(x.nombre)}</b><span>${esc(x.secundario || '')}</span></button></li>`).join('') : `<li class="nota">${tr('No results.', 'Sin resultados.')}</li>`;
}
async function bhElegir(x) {
  if (!x) return; const card = $('#bh-card'); card.innerHTML = `<p class="tenue">${tr('Loading…', 'Cargando…')}</p>`;
  let f; try { f = (!sb) ? DEMO_HOTELES.find(y => y.id === x.place_id) : await llamarLugares('ficha', { place_id: x.place_id, d: BH.a, sessionToken: BH.token, idioma: IDIOMA }); } catch { f = null; }
  if (f?.disponible === false) f = { nombre: x.nombre, direccion: x.secundario, fuente: 'osm' }; // sin llave: lo que ya se sabe, sin error
  if (!f || !$('#bh-card')) { if ($('#bh-card')) card.innerHTML = `<p class="nota">${tr('Couldn\'t load that place. Try again, or add it by hand.', 'No se pudo cargar ese lugar. Inténtalo otra vez o agrégalo a mano.')}</p>`; return; }
  BH.elegido = f; BH.web = webOficial(f.web); BH.nombre = f.nombre; $('#bh-res').hidden = true;
  const maps = f.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.lat ? f.lat + ',' + f.lng : f.nombre + ' ' + (f.direccion || ''))}`;
  card.innerHTML = `<div class="bh-card"><b>${esc(f.nombre)}</b><p>${esc(f.direccion || '')}</p><p class="tenue">${tr(`Saved for ${ciu(BH.ciudad)}: ${diaLargo(BH.a)} to ${diaLargo(BH.b)}.`, `Se guarda en ${ciu(BH.ciudad)}: del ${diaLargo(BH.a, true)} al ${diaLargo(BH.b, true)}.`)}</p>
    <a href="${esc(urlHttp(maps) || '#')}" target="_blank" rel="noopener" class="bh-enlace">${tr('Open in Maps', 'Abrir en Maps')}</a>
    <button type="button" class="prim" id="bh-ok">${tr('Yes, this is my hotel', 'Sí, es mi hotel')}</button></div>`;
  bhPintar();
  $('#bh-ok').onclick = async e => {
    if (!(BH.b > BH.a)) return; e.target.disabled = true;
    const r = await escribe('hoteles', { ciudad: BH.ciudad, nombre: f.nombre, direccion: f.direccion || null, lat: f.lat ?? null, lng: f.lng ?? null, desde: BH.a, hasta: BH.b, ...(TIENE_COL('hoteles', 'habitaciones') ? { habitaciones: BH.hab, huespedes: BH.huespedes } : {}) });
    e.target.disabled = false;
    if (!r) { card.insertAdjacentHTML('beforeend', `<p class="sin-senal" role="alert">${tr('That couldn\'t be saved. Try again in a moment.', 'Eso no se pudo guardar. Inténtalo otra vez en un momento.')}</p>`); return; }
    await guardado(r, tr(`Hotel saved: ${f.nombre}.`, `Hotel guardado: ${f.nombre}.`)); const d = $('#dlg'); d.onclose = null; d.close('hecho'); BH = null;
  };
}
// «Agregar a mano»: lo de siempre, pero con etiquetas (no placeholders que se cortan), la ciudad en el idioma de la vista y los días con su nombre.
function formHotel(pre = {}) {
  fotoForm('hoteles', pre);
  const ed = !!pre.id, P = PRIMERO(), U = ULTIMO(); // las noches salen del viaje configurado: la última noche es la víspera del último día
  const c0 = pre.ciudad || CIUDAD_NOCHE[DIA], a0 = Math.min(U - 1, Math.max(P, +pre.desde || DIA)), b0 = Math.min(U, +pre.hasta || rangoNoches(CIUDAD_NOCHE, c0, a0, U).hasta);
  let avisado = '';
  dialogo(`<h3>${ed ? tr('Edit hotel', 'Editar hotel') : tr('Add hotel by hand', 'Agregar hotel a mano')}</h3><label>${tr('City', 'Ciudad')}<select name="ciudad">${bhCiudades(c0).map(c => `<option value="${esc(c)}" ${c === c0 ? 'selected' : ''}>${esc(ciu(c))}</option>`).join('')}</select></label>${campoL('nombre', tr('Name', 'Nombre'), 'text', pre.nombre || '', 'required')}${campoL('direccion', tr('Address', 'Dirección'), 'text', pre.direccion || '')}<div class="dos"><label>${tr('First night', 'Primera noche')}<select name="desde" id="fh-a">${bhDias(P, U - 1, a0)}</select></label><label>${tr('Check-out day', 'Día de salida')}<select name="hasta" id="fh-b">${bhDias(a0 + 1, U, Math.max(b0, a0 + 1))}</select></label></div><div class="dos">${campoL('checkin', tr('Check-in time', 'Hora de check-in'), 'time', pre.checkin || '')}${campoL('checkout', tr('Check-out time', 'Hora de check-out'), 'time', pre.checkout || '')}</div>${campoL('confirmacion', tr('Confirmation number', 'Número de confirmación'), 'text', pre.confirmacion || '')}<p class="tenue">${tr(`The app tracks the nights of the trip (${diaMes(P)} to ${diaMes(U)}). For a stay before or after, say so in Notes.`, `La app lleva las noches del viaje (del ${diaMes(P)} al ${diaMes(U)}). Si la estancia empieza antes o termina después, anótalo en Notas.`)}</p>
      <div class="dos">${campoL('costo_eur', tr(`Cost in ${SIMB}`, `Costo en ${SIMB}`), 'number', pre.costo_eur ?? '', 'min="0" max="100000" step="any" inputmode="decimal" id="fh-costo"')}<label>${tr('The amount is', 'El importe es')}<select name="costo_modo" id="fh-modo"><option value="total">${tr('the total stay', 'el total de la estancia')}</option><option value="noche">${tr('per night', 'por noche')}</option></select></label></div><p class="tenue" id="fh-suma" role="status"></p>
      <label>${tr('Who will pay', 'Quién lo pagará')}<select name="pago"><option value="">${tr('Not decided yet', 'Sin definir todavía')}</option>${['osv', 'lau', 'ambos'].map(r => `<option value="${r}" ${pre.pagado_por === r ? 'selected' : ''}>${pagoTxt(r)}</option>`).join('')}</select></label>
      ${TIENE_COL('hoteles', 'cancela_hasta') ? campoL('cancela_hasta', tr('Free cancellation until', 'Cancelación gratis hasta'), 'date', String(pre.cancela_hasta || '').slice(0, 10)) : ''}
      ${TIENE_COL('hoteles', 'habitaciones') ? `<div class="dos">${campoL('habitaciones', tr('Rooms', 'Habitaciones'), 'number', pre.habitaciones ?? '', 'min="1" max="9" step="1"')}${campoL('huespedes', tr('Guests', 'Huéspedes'), 'number', pre.huespedes ?? '', 'min="1" max="20" step="1"')}</div>` : ''}
      ${TIENE_COL('hoteles', 'telefono') ? campoL('telefono', tr('Hotel phone', 'Teléfono del hotel'), 'tel', pre.telefono || '', 'maxlength="40" inputmode="tel"') : ''}
      ${TIENE_COL('hoteles', 'enlace') ? campoL('enlace', tr('Link to the booking or receipt', 'Enlace a la reservación o al comprobante'), 'url', pre.enlace || '', 'maxlength="500" inputmode="url"') : ''}
      <label>${tr('Notes', 'Notas')}<textarea name="nota" rows="2" maxlength="500">${esc(pre.nota || '')}</textarea></label>`,
    f => {
      // Un hotel mal capturado apagaba los avisos de otras ciudades: antes de guardar se avisa si se encima con otro o si esas noches son de otra ciudad
      const a = +f.desde, b = +f.hasta, choca = vivos(E.hoteles).find(h => h.id !== pre.id && h.desde < b && a < h.hasta);
      const fuera = Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i).find(d => CIUDAD_NOCHE[d] && CIUDAD_NOCHE[d] !== f.ciudad);
      const aviso = choca ? tr(`Those nights overlap with ${choca.nombre}. Tap Save again to keep both.`, `Esas noches se enciman con ${choca.nombre}. Toca Guardar otra vez para dejar los dos.`)
        : fuera != null ? tr(`By the itinerary, the night of ${diaMes(fuera)} is in ${ciu(CIUDAD_NOCHE[fuera])}, not in ${ciu(f.ciudad)}. Tap Save again if that's right.`, `Según el itinerario, la noche del ${diaMes(fuera)} es en ${ciu(CIUDAD_NOCHE[fuera])}, no en ${ciu(f.ciudad)}. Toca Guardar otra vez si así es.`) : '';
      if (aviso && avisado !== aviso) { avisado = aviso; return { aviso }; }
      if ('enlace' in f && f.enlace.trim() && !urlHttp(f.enlace)) return { aviso: tr('The link has to start with https://', 'El enlace tiene que empezar con https://') };
      const dir = f.direccion.trim() || null;
      if (costoTotal(f, b - a) > COSTO_MAX) return { aviso: tr(`The cost can't be more than ${COSTO_MAX.toLocaleString(LOC())} ${SIMB}.`, `El costo no puede ser mayor que ${COSTO_MAX.toLocaleString(LOC())} ${SIMB}.`) };
      return escribe('hoteles', { ...(ed ? { id: pre.id } : {}), ciudad: f.ciudad, nombre: f.nombre.trim(), direccion: dir, desde: a, hasta: b, checkin: f.checkin || (ed && pre.checkin && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(pre.checkin) ? pre.checkin : null), checkout: f.checkout || (ed && pre.checkout && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(pre.checkout) ? pre.checkout : null), confirmacion: f.confirmacion.trim() || null, costo_eur: costoTotal(f, b - a), pagado_por: f.pago || null, nota: (f.nota || '').trim() || null,
        ...('cancela_hasta' in f ? { cancela_hasta: f.cancela_hasta || null } : {}), ...('habitaciones' in f ? { habitaciones: +f.habitaciones || null, huespedes: +f.huespedes || null } : {}), ...('telefono' in f ? { telefono: f.telefono.trim() || null } : {}), ...('enlace' in f ? { enlace: urlHttp(f.enlace) || null } : {}),
        ...(ed && normDir(dir) !== normDir(pre.direccion) ? { lat: null, lng: null } : {}), ...(!ed && Number.isFinite(pre.lat) && Number.isFinite(pre.lng) && normDir(dir) === normDir(pre.direccion) ? { lat: pre.lat, lng: pre.lng } : {}) }); // otra dirección: el pin viejo ya no vale (mayúsculas, acentos o espacios no cuentan como cambio)
    },
    ed ? () => { const lig = vivos(E.pagos).filter(p => p.bruto?.hotel_id === pre.id).length; borrarSuave('hoteles', pre.id); toast(tr('Hotel removed.', 'Hotel quitado.') + (lig ? ' ' + tr(`${lig === 1 ? 'Its payment stays' : 'Its ' + lig + ' payments stay'} in Spending.`, `${lig === 1 ? 'Su pago sigue' : 'Sus ' + lig + ' pagos siguen'} en Gastos.`) : ''), () => escribe('hoteles', { id: pre.id, borrado: null })); } : null);
  const suma = () => { const f = $('#dlg-f'), v = parseFloat(f.elements.costo_eur.value), n = Math.max(1, +f.elements.hasta.value - +f.elements.desde.value), t = $('#fh-suma'); if (!t) return;
    t.textContent = v >= 0 ? (f.elements.costo_modo.value === 'noche' ? tr(`Saved as ${eur0(Math.round(v * n * 100) / 100)} for ${n} ${n === 1 ? 'night' : 'nights'}.`, `Se guarda como ${eur0(Math.round(v * n * 100) / 100)} por ${n} ${n === 1 ? 'noche' : 'noches'}.`) : tr(`Saved as the total for ${n} ${n === 1 ? 'night' : 'nights'}.`, `Se guarda como el total de ${n} ${n === 1 ? 'noche' : 'noches'}.`)) : ''; };
  ['costo_eur', 'costo_modo', 'desde', 'hasta'].forEach(k => $('#dlg-f').elements[k].addEventListener('input', suma)); suma();
  $('#fh-a').onchange = e => { const a = +e.target.value, b = +$('#fh-b').value; $('#fh-b').innerHTML = bhDias(a + 1, U, Math.max(b, a + 1)); suma(); };
  // S6: al cambiar de ciudad, las fechas pasan a las de esa base en el itinerario (igual que en la búsqueda).
  $('#dlg-f').elements.ciudad.addEventListener('change', e => { const r = estanciaCiudad(CIUDAD_NOCHE, e.target.value, P, U) || rangoNoches(CIUDAD_NOCHE, e.target.value, +$('#fh-a').value, U); $('#fh-a').innerHTML = bhDias(P, U - 1, r.desde); $('#fh-b').innerHTML = bhDias(r.desde + 1, U, r.hasta); suma(); });
}
// LED-249: el formulario muestra la ciudad en el idioma de la app; lo que se guarda y se compara sigue siendo el nombre canónico (en español).
const ciuCanon = v => { const x = String(v ?? '').trim(), k = Object.keys(CIU_EN).find(c => CIU_EN[c].toLowerCase() === x.toLowerCase()); return k || x; };
// Modalidad estructurada (R9 · C07.1): se guarda como prefijo del campo `medio` («Tren · Frecciarossa»), sin columna nueva. El operador es texto libre.
const MODALIDADES = [['tren', 'Train', 'Tren', MEDIO_RE.tren], ['bus', 'Bus', 'Autobús', /\bbus\b|autob|autocar|pullman|flixbus/i], ['coche', 'Car', 'Coche', /\bcoche\b|\bcar\b|taxi|\bauto\b|renta|rental/i],
  ['barco', 'Boat', 'Barco', MEDIO_RE.barco], ['avion', 'Plane', 'Avión', /avi[oó]n|\bplane\b|vuelo|flight/i], ['pie', 'On foot', 'A pie', /a pie|\bon foot\b|\bwalk/i]];
function medioPartes(m) {
  m = String(m || '').trim();
  const pref = MODALIDADES.find(([, en, es]) => [en, es].some(x => m.toLowerCase() === x.toLowerCase() || m.toLowerCase().startsWith(x.toLowerCase() + ' · ')));
  if (pref) { const i = m.indexOf(' · '); return { mod: pref[0], oper: i < 0 ? '' : m.slice(i + 3).trim(), conPrefijo: true }; }
  const inf = MODALIDADES.find(x => x[3].test(m));
  return { mod: inf ? inf[0] : '', oper: m, conPrefijo: false };
}
const medioGuardar = (mod, oper, original) => {
  oper = String(oper || '').trim(); const k = MODALIDADES.find(x => x[0] === mod);
  if (!k) return oper || null;
  const o = medioPartes(original); if (o.mod === mod && o.oper === oper) return o.conPrefijo ? String(original).trim() : oper || null; // no se reescribe lo que ya estaba y no se tocó (ni «Bus» pasa a «Autobús»)
  return oper ? `${k[2]} · ${oper}` : k[2];
};
const medioVista = t => {
  const m = String(txt(t, 'medio') || '').trim(), o = medioPartes(m); if (!o.conPrefijo) return m;
  const k = MODALIDADES.find(x => x[0] === o.mod); return o.oper ? `${tr(k[1], k[2])} · ${o.oper}` : tr(k[1], k[2]);
};
function formTraslado(t = {}) {
  fotoForm('traslados', t);
  const ed = !!t.id;
  if (!ed) { // un traslado nuevo arranca en el día en que el itinerario cambia de ciudad (no en un día cualquiera), con la ruta ya puesta
    const d0 = t.d || diaCambio(DIA) || DIA;
    // v53 (N6): se sale de donde se DURMIÓ, no de la excursión del día anterior (San Gimignano se visita durmiendo en Siena); así coincide con la lista de Traslados.
    const n0 = CIUDAD_NOCHE[d0 - 1] || CIUDAD[d0 - 1], n1 = CIUDAD_NOCHE[d0] || CIUDAD[d0], de = n0 && n1 && n0 !== n1 ? n0 : CIUDAD[d0 - 1], a = n0 && n1 && n0 !== n1 ? n1 : CIUDAD[d0] !== CIUDAD[d0 - 1] ? CIUDAD[d0] : '';
    t = { ...t, d: d0, de: t.de || de || '', a: t.a || a || '' };
  }
  const P = PRIMERO(), U = ULTIMO(), cuatro = ['estacion_sale', 'estacion_llega', 'numero_servicio', 'pagado'].filter(k => TIENE_COL('traslados', k));
  const req = !!t.req && !ed, mp = medioPartes(t.medio), quienes = TIENE_COL('traslados', 'quien'), sinBol = sinBoletoNecesario(t), nocturno = !!(t.sale && t.llega && t.llega < t.sale);
  dialogo(`<h3>${ed ? tr('Edit transfer', 'Editar traslado') : req ? tr('Add the planned transfer', 'Registrar el traslado previsto') : tr('Add another transfer', 'Agregar otro traslado')}</h3>${req ? `<p class="tenue" role="note">${tr('The itinerary needs this transfer, so the day is already set.', 'El itinerario pide este traslado, así que el día ya está puesto.')}</p>` : ''}<div id="tren-links"></div>${campoL('d', tr(`Day of ${mesTxt()} (${P} to ${U})`, `Día de ${mesTxt()} (del ${P} al ${U})`), 'number', t.d || DIA, `required min="${P}" max="${U}" step="1" inputmode="numeric"${req ? ' readonly' : ''}`)}<p class="tenue" id="ft-dia" role="status"></p><div class="dos">${campoL('de', tr('From', 'De'), 'text', ciu(t.de || ''), 'required')}${campoL('a', tr('To', 'A'), 'text', ciu(t.a || ''), 'required')}</div>
    ${cuatro.includes('estacion_sale') ? `<div class="dos">${campoL('estacion_sale', tr('Departure station or airport', 'Estación o aeropuerto de salida'), 'text', t.estacion_sale || '', 'maxlength="80"')}${campoL('estacion_llega', tr('Arrival station or airport', 'Estación o aeropuerto de llegada'), 'text', t.estacion_llega || '', 'maxlength="80"')}</div>` : ''}
    <div class="dos">${campoL('sale', tr('Departs', 'Sale'), 'time', t.sale || '')}${campoL('llega', tr('Arrives', 'Llega'), 'time', t.llega || '')}</div>
    <label class="casilla"><input type="checkbox" name="llega_sig" ${nocturno ? 'checked' : ''}> ${tr('Arrives the next day (overnight)', 'Llega al día siguiente (nocturno)')}</label>
    <div class="dos"><label>${tr('How', 'Cómo')}<select name="modalidad"><option value="">${tr('Not said', 'Sin decir')}</option>${MODALIDADES.map(([k, en, es]) => `<option value="${k}" ${mp.mod === k ? 'selected' : ''}>${tr(en, es)}</option>`).join('')}</select></label>${campoL('operador', tr('Operator, e.g. Frecciarossa', 'Operador, ej. Frecciarossa'), 'text', mp.oper || '', 'maxlength="80"')}</div>
    ${quienes ? `<label>${tr('Who travels', 'Quién viaja')}<select name="quien">${['ambos', 'osv', 'lau'].map(r => `<option value="${r}" ${(t.quien || 'ambos') === r ? 'selected' : ''}>${r === 'ambos' ? tr('Both of you', 'Los dos') : esc(nombre(r))}</option>`).join('')}</select></label>` : ''}
    ${cuatro.includes('numero_servicio') ? campoL('numero_servicio', tr('Train, flight or service number', 'Número de tren, vuelo o servicio'), 'text', t.numero_servicio || '', 'maxlength="40"') : ''}
    ${campoL('boleto', tr('Confirmation or ticket code (leave empty if you don\'t have it)', 'Confirmación o código del boleto (déjalo vacío si no lo tienes)'), 'text', sinBol ? '' : t.boleto || '')}
    <label class="casilla"><input type="checkbox" name="sin_boleto" ${sinBol ? 'checked' : ''}> ${tr('No ticket needed (on foot, own car…)', 'No requiere boleto (a pie, coche propio…)')}</label>${campoL('compra_antes', tr('Buy before', 'Comprar antes de'), 'date', t.compra_antes || '', `max="${fechaIsoDia(Math.min(U, Math.max(P, +(t.d || DIA))))}"`)}<p class="tenue" id="ft-val" role="status"></p>
    ${campoL('costo_eur', tr(`Total price in ${SIMB} (both of you)`, `Precio total en ${SIMB} (los dos)`), 'number', t.costo_eur ?? '', 'min="0" max="100000" step="any" inputmode="decimal"')}
    ${cuatro.includes('pagado') ? `<label>${tr('Payment', 'Pago')}<select name="pagado"><option value="no" ${t.pagado ? '' : 'selected'}>${tr('Not paid yet', 'Sin pagar todavía')}</option><option value="si" ${t.pagado ? 'selected' : ''}>${tr('Paid', 'Pagado')}</option></select></label>` : ''}
    <label>${tr('Notes', 'Notas')}<textarea name="nota" rows="2" maxlength="500">${esc(t.nota || '')}</textarea></label>`,
    async f => {
      const dd = +f.d; if (!Number.isInteger(dd) || dd < P || dd > U) return { aviso: tr(`Pick a day from ${diaMes(P)} to ${diaMes(U)}.`, `Elige un día del ${diaMes(P)} al ${diaMes(U)}.`) };
      f = { ...f, de: ciuCanon(f.de), a: ciuCanon(f.a) };
      if (normT(f.de).trim() && normT(f.de).trim() === normT(f.a).trim() && formTraslado.vistoIgual !== normT(f.de).trim()) { formTraslado.vistoIgual = normT(f.de).trim(); return { aviso: tr(`Origin and destination are both “${f.de.trim()}”. If that is right, save again; otherwise fix one of them.`, `El origen y el destino son los dos «${f.de.trim()}». Si está bien, guarda otra vez; si no, corrige uno.`) }; }
      // Validaciones dichas en palabras (R9 · T14): precio, fecha límite y horas. Nada se descarta en silencio.
      const costo = parseFloat(f.costo_eur);
      if (costo > COSTO_MAX) return { aviso: tr(`The price can't be more than ${COSTO_MAX.toLocaleString(LOC())} ${SIMB}.`, `El precio no puede ser mayor que ${COSTO_MAX.toLocaleString(LOC())} ${SIMB}.`) };
      if (String(f.costo_eur ?? '').trim() !== '' && !(costo >= 0)) return { aviso: tr('The price cannot be negative. Leave it empty if you don\'t know it.', 'El precio no puede ser negativo. Déjalo vacío si no lo sabes.') };
      if (f.compra_antes && f.compra_antes > fechaIsoDia(dd)) return { aviso: tr(`The buy-before date (${fechaTxt(f.compra_antes)}) is after the transfer (${diaMes(dd)}). Pick a date on or before the trip day.`, `La fecha límite de compra (${fechaTxt(f.compra_antes)}) es posterior al traslado (${diaMes(dd)}). Elige una fecha del día del traslado o antes.`) };
      if (f.sale && f.llega && f.llega < f.sale && !f.llega_sig) return { aviso: tr(`Arrival (${f.llega}) is before departure (${f.sale}). If it arrives the next day, tick “Arrives the next day”; otherwise fix the times.`, `La llegada (${f.llega}) es antes de la salida (${f.sale}). Si llega al día siguiente, marca «Llega al día siguiente»; si no, corrige las horas.`) };
      if (f.llega_sig && f.sale && f.llega && f.llega >= f.sale) return { aviso: tr(`You ticked “Arrives the next day”, but ${f.llega} is not before ${f.sale}. Check the times.`, `Marcaste «Llega al día siguiente», pero ${f.llega} no es antes de ${f.sale}. Revisa las horas.`) };
      if (f.llega_sig && !(f.sale && f.llega)) return { aviso: tr('To say it arrives the next day, fill in both times.', 'Para decir que llega al día siguiente, llena las dos horas.') };
      if (f.sin_boleto && f.boleto.trim()) return { aviso: tr('You wrote a ticket code and also ticked “No ticket needed”. Clear one of them.', 'Escribiste un código de boleto y marcaste «No requiere boleto». Quita uno de los dos.') };
      const sinNec = !!f.sin_boleto || (f.modalidad === 'pie' && !f.boleto.trim());
      return confirmaGuardado(await escribe('traslados', { ...(ed ? { id: t.id } : {}), d: dd, de: f.de.trim(), a: f.a.trim(), sale: f.sale || null, llega: f.llega || null, medio: medioGuardar(f.modalidad, f.operador, t.medio), ...(ed && 'medio_en' in t && medioGuardar(f.modalidad, f.operador, t.medio) !== (String(t.medio ?? '').trim() || null) ? { medio_en: null } : {}), boleto: sinNec ? NO_REQUIERE_BOLETO : f.boleto.trim() || null, compra_antes: sinNec ? null : f.compra_antes || null,
        costo_eur: costo >= 0 ? Math.round(costo * 100) / 100 : null, nota: (f.nota || '').trim() || null,
        ...('estacion_sale' in f ? { estacion_sale: f.estacion_sale.trim() || null, estacion_llega: f.estacion_llega.trim() || null } : {}), ...('quien' in f ? { quien: f.quien } : {}), ...('numero_servicio' in f ? { numero_servicio: f.numero_servicio.trim() || null } : {}), ...('pagado' in f ? { pagado: f.pagado === 'si' } : {}) }), 'Transfer saved.', 'Traslado guardado.');
    },
    ed ? () => { borrarSuave('traslados', t.id); toast(tr('Transfer removed.', 'Traslado quitado.'), () => escribe('traslados', { id: t.id, borrado: null })); } : null);
  // Trenes: botones a Trenitalia e Italo con la fecha de ese día; abren el sitio oficial (la fecha y la ruta se ven arriba para copiarlas).
  // Si el itinerario deja ese día en la misma ciudad, se dice y no se ofrece buscar trenes.
  const pintaTren = () => {
    const cont = $('#tren-links'), fm = $('#dlg-f'); if (!cont || !fm) return;
    const d = +fm.elements.d?.value, de = ciuCanon(fm.elements.de?.value), a = ciuCanon(fm.elements.a?.value), r = enlacesTren({ d, de, a }), dia = $('#ft-dia');
    const fuera = !Number.isInteger(d) || d < P || d > U, quedan = !fuera && CIUDAD[d] && CIUDAD[d - 1] && CIUDAD[d] === CIUDAD[d - 1] && (!de || !a || normT(de) === normT(a) || (normT(de) === normT(CIUDAD[d]) && normT(a) === normT(CIUDAD[d])));
    fm.elements.d.setCustomValidity(fuera ? tr(`Pick a day from ${diaMes(P)} to ${diaMes(U)}.`, `Elige un día del ${diaMes(P)} al ${diaMes(U)}.`) : '');
    if (dia) dia.textContent = fuera ? tr(`Pick a day from ${diaMes(P)} to ${diaMes(U)}.`, `Elige un día del ${diaMes(P)} al ${diaMes(U)}.`) : diaLargo(d) + (quedan ? ' · ' + tr(`By the itinerary you stay in ${ciu(CIUDAD[d])} that day, so no train is needed.`, `Según el itinerario te quedas en ${ciu(CIUDAD[d])} ese día, así que no hace falta tren.`) : '');
    const T = OPERADOR_TREN;
    cont.innerHTML = r.ok && !fuera && !quedan ? `<p class="tenue">${tr('Look up trains for', 'Buscar trenes para')} ${esc(diaLargo(d, true))}${de && a ? ': ' + esc(de) + ' → ' + esc(a) : ''}</p><div class="hj-acciones tren-btns">${r.enlaces.map(x => `<a class="boton" href="${esc(x.url)}" target="_blank" rel="noopener">${x.fechas_prellenadas ? `${T[x.id]} · ${esc(diaLargo(d))}` : tr(`Open ${T[x.id]} (home page)`, `Abrir ${T[x.id]} (página de inicio)`)}</a>`).join('')}</div>${r.enlaces.some(x => !x.fechas_prellenadas) ? `<p class="tenue">${tr(`The site opens on its home page, without the date. Enter ${esc(diaLargo(d))} there.`, `El sitio abre en su página de inicio, sin la fecha. Escribe ahí ${esc(diaLargo(d, true))}.`)}</p>` : ''}` : '';
  };
  ['d', 'de', 'a'].forEach(n => { const i = $('#dlg-f').elements[n]; if (i) i.oninput = pintaTren; }); pintaTren();
  // Avisos en palabras mientras se escribe (el navegador los muestra al guardar): precio negativo y fecha límite posterior al traslado.
  const valida = () => {
    const fm = $('#dlg-f'); if (!fm) return;
    const c = fm.elements.costo_eur, b = fm.elements.compra_antes, dv = +fm.elements.d?.value;
    if (c) c.setCustomValidity(c.value !== '' && !(parseFloat(c.value) >= 0) ? tr('The price cannot be negative.', 'El precio no puede ser negativo.') : '');
    if (b) { if (Number.isInteger(dv) && dv >= P && dv <= U) b.max = fechaIsoDia(dv); b.setCustomValidity(b.value && b.max && b.value > b.max ? tr(`The buy-before date is after the transfer (${diaMes(dv)}).`, `La fecha límite de compra es posterior al traslado (${diaMes(dv)}).`) : ''); }
    const vis = $('#ft-val'); if (vis) vis.textContent = (c && c.validationMessage) || (b && b.validationMessage) || '';
  };
  ['costo_eur', 'compra_antes', 'd'].forEach(n => { const i = $('#dlg-f').elements[n]; if (i) i.addEventListener('input', valida); }); valida();
}
function formTarea(pre = {}, foco = null) {
  fotoForm('tareas', pre);
  const ed = !!pre.id;
  dialogo(`<h3>${ed ? tr('Edit task', 'Editar tarea') : tr('Add task', 'Agregar tarea')}</h3>${campoL('txt', tr('What needs doing', 'Qué hay que hacer'), 'text', pre.txt || '', 'required maxlength="200"')}<label>${tr('Who', 'Quién')}<select name="dueno" required><option value="" ${pre.dueno ? '' : 'selected'}>${tr('Choose who', 'Elige quién')}</option>${['ambos', 'osv', 'lau'].map(r => `<option value="${r}" ${pre.dueno === r ? 'selected' : ''}>${r === 'ambos' ? tr('Both of you', 'Los dos') : esc(nombre(r))}</option>`).join('')}</select></label>${campoL('fecha', tr('Due date (optional)', 'Fecha límite (opcional)'), 'date', pre.fecha || '')}`,
    async f => {
      const t = f.txt.trim(); if (!t) return { aviso: tr('Write what needs doing.', 'Escribe qué hay que hacer.') };
      if (!f.dueno) return { aviso: tr('Choose who does it.', 'Elige quién lo hace.') };
      return confirmaGuardado(await escribe('tareas', { ...(ed ? { id: pre.id, ...(pre.txt_en && t !== pre.txt ? { txt_en: null } : {}) } : {}), txt: t, dueno: f.dueno, fecha: f.fecha || null }), 'Task saved.', 'Tarea guardada.');
    },
    ed ? () => { borrarSuave('tareas', pre.id); toast(tr('Task removed.', 'Tarea quitada.'), () => escribe('tareas', { id: pre.id, borrado: null })); } : null);
  if (foco === 'fecha') $('#dlg-f [name=fecha]')?.focus();
}
