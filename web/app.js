import { diaDelViaje as hoyEsDia, horaRoma, configurarViaje, viajeConfigurado, mesDelViaje, ciudadActual, tocaBenvenuti, marcarVista, benvenuti } from './motor/sigue.js';
import { benvenutiHTML } from './sigue_ui.js';
import { proximoCompromiso } from './motor/compromiso.js';
import { compromisoHTML } from './compromiso_ui.js';
import { montarReencuentro } from './reencuentro_ui.js';
import { montarBoletos } from './boletos_ui.js';
import { cerrarBoletos, estaGuardado, abrirBoletos } from './offline/boletos.js';
import { montarHotelesEval } from './hoteles_eval_ui.js';
import { opcionesComida, comerHTML } from './comer.js';
import { conexionesHTML } from './conexiones.js';
import { bandejaHTML, datosDe } from './bandeja.js';
import MUESTRA from './muestra.js';
import { cargarRecos, recosHTML, reco, recoPorNombre, bi, todasRecos } from './recos.js';
import { createClient } from './vendor/supabase-js.mjs';
import { diaISO, configurarAnio, rangoNoches, enlacesHotel, enlaceBookingHotel, enlacesTren, webOficial } from './hoteles.js';
import { crearOutbox, almacenIDB, esErrorDeRed, uuid } from './offline/outbox.js';
import { SUPABASE_URL, SUPABASE_ANON } from './config.js';
import { DIAS, dow, fecha, configurarFechas, conversionPendiente, deRondaVigente, rondaDe, diaMes, mesTxt, VIAJE, revisar, resumen, resultado, turnoEmpate, nombre, NOMBRES, MOMENTO_H, abre, saldo, ciu, momentoEn, tr, setIdioma, IDIOMA, diaLargo, fechaTxt, estadoVerificacion, aTi as aTiRegla, votosVisibles, estadoEnvio, resultadoSellado, quienVoto, letreroResultado, puedeCambiarVoto, puedeEnviarVoto, reglasVotoAceptadas } from './reglas.js';

const $ = s => document.querySelector(s);
const DEMO = new URLSearchParams(location.search).has('demo');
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

const TABLAS = ['viaje', 'evidencias', 'por_confirmar', 'miembros', 'hoteles', 'traslados', 'lugares', 'plan', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'pagos', 'presupuesto', 'posiciones', 'tareas', 'sugerencias', 'perfil', 'entorno'];
const E = Object.fromEntries(TABLAS.map(t => [t, []]));
// miembros se lee por columnas (nunca columnas de credenciales); las credenciales solo por RPC (mis_credenciales), en memoria.
const COLS_MIEMBRO = 'email,rol,nombre,user_id,creado';
let sb, YO = null, DIA = 3, TAB = 'dia', mapa, marcas = [], H = [];
let PAUSADO = false; // Supabase en pausa (no «sin señal»): se declara antes de cualquier arranque (cargarTodo la usa)
let OUTBOX = null, SBDEMO = null, PEND = 0, RED_CAIDA = false, CACHE_ID = null, ARRANCADO_RED = false, CRED = { lista: null, nuevo: null, estado: null }, UID = null, ESCRITURAS = 0, HORA_DATOS = null;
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
const idiomaGuardado = () => { try { const g = localStorage.getItem('it27-idioma'); if (g === 'en' || g === 'es') return g; } catch { } return (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en'; };
const idiomaDePerfil = () => { const i = (E.perfil || []).find(p => p.rol === YO)?.respuestas?.idioma; return i === 'es' || i === 'en' ? i : null; };
function aplicarIdioma() {
  const p = YO ? idiomaDePerfil() : null;
  if (p) { try { localStorage.setItem('it27-idioma', p); } catch { } }
  setIdioma(p || idiomaGuardado());
  document.documentElement.lang = IDIOMA;
  document.querySelectorAll('[data-en]').forEach(el => { el.textContent = tr(el.dataset.en, el.dataset.es); });
  document.querySelectorAll('[data-aria-en]').forEach(el => el.setAttribute('aria-label', tr(el.dataset.ariaEn, el.dataset.ariaEs)));
  document.querySelectorAll('[data-ph-en]').forEach(el => el.setAttribute('placeholder', tr(el.dataset.phEn, el.dataset.phEs)));
  const of = $('#offline'); if (of && !of.hidden) of.textContent = textoSinSenal();
  pintarPendientes(PEND); if (typeof mapa !== 'undefined' && mapa) etiquetasMapa();
}
async function elegirIdioma(x) {
  try { localStorage.setItem('it27-idioma', x); } catch { }
  setIdioma(x);
  const mio = E.perfil.find(p => p.rol === YO), respuestas = { ...(mio?.respuestas || {}), idioma: x };
  if (mio) mio.respuestas = respuestas; else if (YO) E.perfil.push({ rol: YO, respuestas });
  guardarCache(); pintar();
  if ((sb || DEMO) && YO) await escribe('perfil', { rol: YO, respuestas, editado: new Date().toISOString() }, 'rol');
}
const botonesIdioma = () => `<div class="opciones"><span>Language / Idioma</span><button type="button" class="${IDIOMA === 'en' ? 'on' : ''}" data-idioma="en">English</button><button type="button" class="${IDIOMA === 'es' ? 'on' : ''}" data-idioma="es">Español</button></div>`;

// ---------- arranque ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
// Aviso de «sin señal»: lo prende navigator.onLine, pero también un fallo de red de verdad (wifi sin internet, servidor que no contesta).
function pintarRed() { const o = $('#offline'); if (!o) return; const sin = !navigator.onLine || RED_CAIDA; o.hidden = !sin; if (sin) o.textContent = textoSinSenal(); }
function marcarRed(caida) { if (RED_CAIDA !== caida) { RED_CAIDA = caida; pintarRed(); } }
addEventListener('online', () => { RED_CAIDA = false; pintarRed(); reconectar(); });
addEventListener('offline', () => pintarRed());
pintarRed();
// Las copias viejas (it27, it27yo) guardaban a los dos miembros con su token: se borran.
try { localStorage.removeItem('it27'); localStorage.removeItem('it27yo'); } catch { }

aplicarIdioma();
(async function inicio() {
  if (DEMO) {
    Object.assign(E, structuredClone(MUESTRA)); E.votos_enviados ||= []; TABLAS.forEach(t => { E[t] ||= []; CARGADAS.add(t); });
    YO = new URLSearchParams(location.search).get('yo') === 'lau' ? 'lau' : 'osv'; UID = 'demo-' + YO;
    configurarNombres(); configurarItinerario();
    SBDEMO = sbDemo(); iniciarOutbox('it27-outbox-demo', UID); await aplicarPendientes(); // lo que quedó en la cola se ve encima de los datos de la demo
    window.__it27 = { E, cambio, alRealtime, pintar, outbox: () => OUTBOX }; // para las pruebas de la demo
    mostrarApp(); OUTBOX?.iniciar(SBDEMO); // la cola de la demo se vacía contra la memoria de la pestaña (simulado)
    return;
  }
  if (!SUPABASE_URL) { $('#entrar').hidden = false; $('#m-entrar').textContent = tr('Sign-in isn\'t set up yet.', 'El acceso todavía no está listo.'); return; }
  sb = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
  pedirPersistencia();
  // La cola NO se abre aquí: cada entrada lleva su dueño, y el dueño solo se conoce tras resolver la identidad (arrancar / sin señal).
  $('#b-google').onclick = async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) $('#m-entrar').textContent = tr('Couldn\'t start Google sign-in: ', 'No se pudo iniciar con Google: ') + error.message;
  };
  $('#f-entrar').onsubmit = async e => {
    e.preventDefault();
    const email = $('#correo').value.trim(), cod = $('#codigo');
    if (cod.hidden) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } });
      if (error) return $('#m-entrar').textContent = tr('Couldn\'t send the code: ', 'No se pudo mandar el código: ') + error.message;
      cod.hidden = false; cod.querySelector('input').focus(); $('#f-entrar button').textContent = tr('Sign in', 'Entrar');
      $('#m-entrar').textContent = tr('We emailed you a 6-digit code. Type it here, no need to leave the app.', 'Te mandamos un código de 6 dígitos por correo. Escríbelo aquí, no hace falta salir de la app.');
    } else {
      const { error } = await sb.auth.verifyOtp({ email, token: cod.querySelector('input').value.trim(), type: 'email' });
      if (error) $('#m-entrar').textContent = tr('That code didn\'t work. Make sure it\'s the latest one you got.', 'Ese código no sirvió. Revisa que sea el último que te llegó.');
    }
  };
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
  if (!(emailLocal && arrancarSinConexion(emailLocal))) $('#entrar').hidden = false;
})();

const esFalloDeRedAuth = e => !!e && /retryable|fetch|network|failed|timeout/i.test(`${e.name || ''} ${e.message || ''}`);
// El correo de la sesión que dejó supabase-js en este teléfono (no prueba nada por sí solo: solo decide qué copia se puede abrir sin señal).
function emailDeSesionGuardada() {
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { const e = JSON.parse(localStorage.getItem(k))?.user?.email; if (e) return e; } } } catch { }
  return null;
}
// Abre la última copia válida de ESA identidad; nunca la de otra persona ni una guardada sin sesión.
function arrancarSinConexion(email) {
  if (!cargarCache(email)) return false;
  if (UID) iniciarOutbox(null, UID); // la copia guarda el user_id de esa identidad: su cola (y solo la suya) se puede abrir sin señal
  configurarNombres(); configurarItinerario();
  marcarRed(true); mostrarApp(); return true;
}
// Pedir que el navegador no borre la caché ni la cola por falta de espacio (sobre todo en iPhone).
function pedirPersistencia() { try { navigator.storage?.persist?.().catch(() => { }); } catch { } }
// Nombres desde `miembros` (nunca en el código).
function configurarNombres() { for (const m of E.miembros || []) if (m?.rol && m.nombre) NOMBRES[m.rol] = m.nombre; }
// Al salir (o si otra pestaña cierra la sesión): la cola deja de reintentar, los boletos dejan de servirse y se pide entrar.
// Lo que quedó sin enviar NO se borra: es de esa identidad y sale cuando vuelva a entrar.
function salirLocal() {
  detenerCola(); cerrarBoletos(); CRED = { lista: null, nuevo: null, estado: null };
  try { localStorage.removeItem('it27cache'); localStorage.removeItem('it27hora'); } catch { }
  if (!DEMO) location.reload();
}
function detenerCola() { try { OUTBOX?.detener(); } catch { } OUTBOX = null; OUTBOX_INICIADO = false; }

let ARRANCANDO = false, CANAL = false;
async function arrancar(session) {
  if (ARRANCANDO || ARRANCADO_RED) return; ARRANCANDO = true; // getSession y onAuthStateChange llegan juntos al volver de Google
  const email = session.user.email;
  try {
    // Primero se liga la cuenta con su fila de miembros (correo confirmado, en el servidor): sin eso RLS no deja leer nada.
    // Un fallo de red sigue al camino de abajo (copia de esta identidad); un rechazo es «correo no autorizado».
    const v = await sb.rpc('vincular_miembro').then(x => x, e => ({ error: e }));
    if (v.error && !esErrorDeRed(v.error)) { $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = tr(`${email} isn\'t on the list for this trip.`, `${email} no está en la lista de este viaje.`); return; }
    const { data: m, error } = await sb.from('miembros').select(COLS_MIEMBRO).eq('email', email).maybeSingle().then(x => x, e => ({ error: e }));
    if (error) {
      // Un fallo de red o del servidor NO es «no estás en la lista»: se abre la copia de esta identidad, y al volver la señal se reintenta.
      if (esErrorDeRed(error)) { if (!YO && !arrancarSinConexion(email)) { $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = tr('No signal. Open the app once with signal and it will keep working on the road.', 'Sin señal. Abre la app una vez con señal y después funciona en el camino.'); } return; }
      $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = tr('We couldn\'t check your access right now. Try again in a moment.', 'Ahorita no pudimos comprobar tu acceso. Inténtalo en un momento.'); return;
    }
    if (!m) { $('#entrar').hidden = false; $('#app').hidden = true; $('#m-entrar').textContent = tr(`${email} isn\'t on the list for this trip.`, `${email} no está en la lista de este viaje.`); return; }
    UID = session.user.id; CACHE_ID = email; cargarCache(email); YO = m.rol; // base: lo último que se vio de esta identidad; lo nuevo lo reemplaza tabla por tabla
    if (OUTBOX && OUTBOX.dueno !== UID) detenerCola(); // la cola abierta sin señal era de otra identidad
    if (!OUTBOX) iniciarOutbox(null, UID);
    if (!OUTBOX_INICIADO) { OUTBOX_INICIADO = true; OUTBOX?.iniciar(sb); }
    await vaciarYa(); // primero sube lo pendiente, para que la lectura ya lo incluya
    await cargarTodo(); configurarNombres(); configurarItinerario(); aplicarIdioma(); // el asistente se ve por omisión; solo se oculta si una respuesta real dice disponible:false
    if (!CANAL) { CANAL = true; sb.channel('todo').on('postgres_changes', { event: '*', schema: 'public' }, alRealtime).subscribe(); }
    ARRANCADO_RED = true; mostrarApp();
  } finally { ARRANCANDO = false; }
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

function mostrarApp() {
  $('#entrar').hidden = true; $('#app').hidden = false;
  if (VIAJE.anio) { const t = document.querySelector('.marca h1'); if (t) t.textContent = `Italia ${VIAJE.anio}`; } // el año sale del viaje, no del código
  if (mostrarApp._lista) return pintar(); mostrarApp._lista = true; // se puede llamar otra vez (arranque sin señal y luego con señal)
  $('#pendientes').onclick = async () => { const r = await vaciarYa(); toast(r.detenido ? tr('Still no connection. It goes out on its own when you have signal.', 'Todavía sin conexión. Se envía solo cuando haya señal.') : tr('Sent.', 'Enviado.')); };
  // El secreto recién emitido se ve una sola vez: al salir de la pestaña se olvida (nunca se guarda).
  $('#tabs').onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t) { if (t !== TAB) CRED.nuevo = null; TAB = t; pintar(); scrollTo(0, 0); } };
  $('#fab-as').onclick = () => asistente(); $('#h-as').onclick = () => asistente(); // el flotante vive solo en Día; en las demás pestañas el asistente está en la cabecera
  fabIniciar();
  $('#foto').onchange = e => e.target.files[0] && leerTicket(e.target.files[0]);
  $('#hoy').onclick = () => { DIA = hoyEsDia(); pintar(); scrollTo(0, 0); };
  // «Lo que sigue» se recalcula cada minuto y al volver a la app (cambia con la hora aunque nadie toque nada).
  setInterval(() => { if (TAB === 'dia' && !document.hidden && !$('#dlg').open) pintarCompromiso(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && TAB === 'dia') pintarCompromiso(); });
  let x0 = null; const zona = $('#t-dia');
  zona.addEventListener('touchstart', e => { x0 = e.target.closest('#mapa') ? null : e.touches[0].clientX; }, { passive: true });
  zona.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 70) { DIA = Math.min(ULTIMO(), Math.max(PRIMERO(), DIA + (dx < 0 ? 1 : -1))); pintar(); } x0 = null; });
  DIA = hoyEsDia() ?? (DIAS.length && Date.now() >= fecha(ULTIMO()) && Date.now() < fecha(ULTIMO()) + 14 * 864e5 ? ULTIMO() : PRIMERO());
  const h = location.hash.slice(1); if (['dia', 'falta', 'comer', 'gastos', 'mas'].includes(h)) TAB = h;
  pintar(); pedirTC(); cargarRecos(() => DEMO ? (E.recomendaciones || []) : (E.lugares || []).filter(l => l.reco).map(l => ({ ...l.reco, id: l.id, nombre: l.nombre, ciudad: l.ciudad, lat: l.lat, lng: l.lng }))).then(() => TAB === 'dia' && pintar()); cargarTransporte().then(() => (TAB === 'mas' || TAB === 'dia') && pintar());
}

// Botón flotante único: ✦ se despliega en Asistente y Foto; se oculta al bajar y cuando taparía una acción.
function fabIniciar() {
  const f = $('#fab'), btn = $('#fab-btn'), menu = $('#fab-menu'); if (!f || f._listo) return; f._listo = true;
  let y0 = scrollY, bajando = false, t = null;
  const abierto = () => !menu.hidden;
  const cerrar = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); f.classList.remove('abierto'); };
  const tapa = () => {
    // posición de diseño del flotante, sin su transformación: mientras sube o baja por la transición, su rectángulo real engaña (y dejaba de ver lo que tapa)
    const r = { left: f.offsetLeft, top: f.offsetTop, right: f.offsetLeft + f.offsetWidth, bottom: f.offsetTop + f.offsetHeight }, pad = 6;
    return [...document.querySelectorAll('main button, main a[href], main input:not([type=hidden]), main select, main textarea, main summary, main label.boton, #hoy, #toast button')].some(e => {
      if (f.contains(e)) return false; const q = e.getBoundingClientRect(); if (!q.width || !q.height || (e.checkVisibility && !e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }))) return false;
      return q.left < r.right + pad && q.right > r.left - pad && q.top < r.bottom + pad && q.bottom > r.top - pad;
    });
  };
  const revisa = () => { const fin = innerHeight + scrollY >= document.documentElement.scrollHeight - 4; if (fin || scrollY < 40) bajando = false; f.classList.toggle('oculto', !abierto() && (bajando || tapa())); };
  f._revisa = revisa;
  btn.onclick = () => { const abre = menu.hidden; menu.hidden = !abre; btn.setAttribute('aria-expanded', String(abre)); f.classList.toggle('abierto', abre); if (abre) menu.querySelector('button, label')?.focus?.(); };
  menu.addEventListener('click', () => setTimeout(cerrar, 0));
  f.addEventListener('keydown', e => { if (e.key === 'Escape' && abierto()) { cerrar(); btn.focus(); } });
  document.addEventListener('click', e => { if (abierto() && !f.contains(e.target)) cerrar(); });
  addEventListener('scroll', () => { const dy = scrollY - y0; if (Math.abs(dy) > 6) { bajando = dy > 0 && scrollY > 40; y0 = scrollY; if (abierto()) cerrar(); f.classList.toggle('oculto', bajando); } clearTimeout(t); t = setTimeout(revisa, 160); }, { passive: true });
  addEventListener('resize', revisa); addEventListener('scrollend', revisa); // al terminar el desplazamiento (también el suave) se vuelve a ver si tapa algo
  if (window.ResizeObserver) { let t2; new ResizeObserver(() => { clearTimeout(t2); t2 = setTimeout(revisa, 120); }).observe(document.querySelector('main')); } // el contenido cambia de alto después de pintar (avisos, fichas): se vuelve a revisar si el flotante tapa algo
  revisa();
}
// Bienvenida: una tarjeta de una línea dentro del Día; al cerrarla (cualquiera de sus botones) no vuelve.
const bienvVista = () => !!YO && (!localStorage['it27-bienvenida-' + YO] || /[?&]bienvenida/.test(location.search)) && !BIENV_CERRADA;
let BIENV_CERRADA = false;
const bienvHTML = () => bienvVista() ? `<div class="bienv-card" role="region" aria-label="${esc(tr('Welcome', 'Bienvenida'))}"><p>${tr(`Hi, ${esc(nombre(YO))}. This is your trip app, planned with ${esc(nombre(OTRO()))}.`, `Hola, ${esc(nombre(YO))}. Esta es la app de su viaje, planeado con ${esc(nombre(OTRO()))}.`)}</p><div class="acc"><button type="button" class="prim" data-bienv="ver">${tr('See the trip', 'Ver el viaje')}</button><button type="button" data-bienv="perfil">${tr('My profile', 'Mi perfil')}</button></div></div>` : '';
function cerrarBienv(destino) {
  BIENV_CERRADA = true; document.querySelectorAll('.bienv-card').forEach(e => e.remove()); try { localStorage['it27-bienvenida-' + YO] = '1'; } catch { }
  if (destino === 'perfil') { TAB = 'mas'; pintar(); scrollTo(0, 0); const d = $('#t-mas details.avanzado'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } } else pintar();
}

// Lee todas las tablas. Cada tabla reemplaza a la local SOLO si su lectura salió bien: un fallo parcial o la falta de red nunca deja tablas vacías (ni en pantalla ni en la copia).
async function cargarTodo() {
  const rs = await Promise.all(TABLAS.map(t => sb.from(t).select(t === 'miembros' ? COLS_MIEMBRO : '*').then(r => r, e => ({ error: e }))));
  let red = 0;
  let pausa = 0;
  rs.forEach((r, i) => {
    if (!r.error && Array.isArray(r.data)) { E[TABLAS[i]] = r.data; CARGADAS.add(TABLAS[i]); }
    else if (servidorEnPausa(r)) pausa++;
    else if (r.error && esErrorDeRed(r.error)) red++;
  });
  PAUSADO = pausa > 0 && navigator.onLine; marcarRed(red > 0 || PAUSADO);
  if (red < TABLAS.length) HORA_DATOS = new Date().toISOString();
  await aplicarPendientes(); // lo que sigue en la cola se ve encima de lo que dice el servidor
  guardarCache();
  return { red, total: TABLAS.length };
}
async function recargarTabla(t) {
  if (!sb) return false;
  const r = await sb.from(t).select(t === 'miembros' ? COLS_MIEMBRO : '*').then(x => x, e => ({ error: e }));
  if (r.error || !Array.isArray(r.data)) { if (r.error && esErrorDeRed(r.error)) marcarRed(true); return false; }
  E[t] = r.data; CARGADAS.add(t); await aplicarPendientes(); guardarCache(); pintar(); return true;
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
function poner(t, fila) { if (t === 'miembros') fila = soloCols(fila); const i = E[t].findIndex(r => llaveDe(t, r) === llaveDe(t, fila)); if (i >= 0) E[t][i] = fila; else E[t].push(fila); }
function quitarLocal(t, match) { E[t] = E[t].filter(r => !Object.keys(match).every(k => r[k] === match[k])); }
function cambio(p) {
  const t = p.table; if (!E[t]) return;
  if (p.eventType === 'DELETE') E[t] = E[t].filter(r => llaveDe(t, r) !== llaveDe(t, p.old));
  else poner(t, p.new);
  guardarCache(); pintar();
}
function alRealtime(p) {
  cambio(p);
  if (p.table === 'votos_enviados' && p.eventType !== 'DELETE' && p.new?.rol !== YO) recargarVotos(p.new?.slot_id); // el otro envió: si yo ya envié, ahora sí se ve su voto
}
// Caché por identidad: lo último que se leyó con éxito, de quién y a qué hora. Sin posiciones del otro y sin tokens.
const NO_CACHE = new Set(['posiciones']);
function guardarCache() {
  if (DEMO || !CACHE_ID || !CARGADAS.size) return;
  try {
    const Ec = {}; for (const t of CARGADAS) if (!NO_CACHE.has(t)) Ec[t] = t === 'miembros' ? E.miembros.map(soloCols) : E[t];
    localStorage.it27cache = JSON.stringify({ v: 2, email: CACHE_ID, uid: UID, yo: YO, hora: HORA_DATOS, cargadas: Object.keys(Ec), E: Ec });
    if (HORA_DATOS) localStorage.it27hora = HORA_DATOS;
  } catch { }
}
// Supabase (plan gratis) pausa el proyecto tras días sin uso: responde 540 (o 503/52x del proxy) con la red funcionando.
// Eso NO es «sin señal»: se dice que el servidor está en pausa, y lo guardado sigue visible y la cola esperando.
const servidorEnPausa = r => !!r && [540, 503, 521, 522, 523].includes(+r.status) && navigator.onLine;
function textoSinSenal() {
  if (PAUSADO) return tr('Server paused (not your signal): showing what was saved. Changes wait in the queue.', 'Servidor en pausa (no es tu señal): mostrando lo guardado. Los cambios esperan en la cola.'); const h = HORA_DATOS ? new Date(HORA_DATOS) : localStorage.it27hora ? new Date(localStorage.it27hora) : null; return tr('Offline', 'Sin señal') + (h ? tr(`: showing what was saved at ${h.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}`, `: mostrando lo guardado a las ${h.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' })}`) : ''); }
// Solo se abre la copia de la identidad pedida (y su rol); una copia de otra persona o de otra versión se ignora.
function cargarCache(email) {
  try {
    const c = JSON.parse(localStorage.it27cache || 'null');
    if (!c || c.v !== 2 || !c.email || c.email !== email || !c.E) return false;
    for (const t of c.cargadas || []) if (Array.isArray(c.E[t]) && E[t] !== undefined) { E[t] = c.E[t]; CARGADAS.add(t); }
    CACHE_ID = c.email; YO = c.yo || YO; UID = UID || c.uid || null; HORA_DATOS = c.hora || null; return true;
  } catch { return false; }
}

// ---------- cola sin señal ----------
// La cola es por identidad: cada entrada lleva el user_id de quien la escribió y solo se envía con esa sesión.
function iniciarOutbox(nombreBD, dueno) {
  if (!dueno) return; // sin identidad resuelta no hay cola
  const opc = { alEnviar: () => marcarRed(false), dueno }; // algo llegó al servidor: hay conexión (también cuando lo envía el reintento automático)
  try { OUTBOX = crearOutbox(nombreBD ? { ...opc, almacen: almacenIDB(globalThis.indexedDB, nombreBD) } : opc); } catch { OUTBOX = null; return; }
  OUTBOX.suscribir(n => { pintarPendientes(n); manejarFallidos(); });
  OUTBOX.huerfanos().then(xs => { HUERFANOS = xs.length; if (HUERFANOS && TAB === 'mas') pintar(); }).catch(() => { });
}
let HUERFANOS = 0; // entradas de una versión vieja sin dueño: no se envían solas; en Más se recuperan o se descartan a mano
function pintarPendientes(n = PEND) {
  PEND = n; const b = $('#pendientes'); if (!b) return;
  b.hidden = !n; b.textContent = n ? tr(`Pending (${n})`, `Pendiente (${n})`) : ''; b.title = n ? tr(`Pending to send (${n})`, `Pendiente de enviar (${n})`) : '';
}
const pendienteTxt = () => tr(`Pending to send (${PEND}). It goes out on its own when you have signal.`, `Pendiente de enviar (${PEND}). Se envía solo cuando haya señal.`);
// «Servidor» de la demo: aplica a la memoria de esta pestaña lo que la cola va enviando, para ver el vaciado sin backend.
const DEMO_CRED = [];
function sbDemo() {
  const fila = (t, f, llave) => { const k = llave || ['id']; const prev = E[t].find(r => k.every(c => r[c] === f[c])); const nueva = { ...(prev || {}), ...f }; if (JSON.stringify(prev) !== JSON.stringify(nueva)) cambio({ table: t, eventType: 'UPSERT', new: nueva }); return { error: null, status: 201 }; };
  const RPC = {
    elegir_slot: ({ p_slot, p_lugar }) => { const s = E.slots.find(x => x.id === p_slot); if (!s) return { error: { message: 'no existe' } }; if (s.ancla && !reglasVotoAceptadas(E.acuerdos)) return { error: { message: 'reglas sin aceptar' } }; fila('slots', { id: p_slot, estado: 'elegido', elegido: p_lugar, decidido_en: new Date().toISOString() }); return { data: { estado: 'elegido' } }; },
    reabrir_slot: ({ p_slot }) => { const s = E.slots.find(x => x.id === p_slot); const d = { ...(s?.desbloqueo || {}), [YO]: true }; const ambos = d.osv && d.lau; fila('slots', ambos ? { id: p_slot, desbloqueo: {}, estado: 'abierto', elegido: null, ronda: rondaDe(s) + 1 } : { id: p_slot, desbloqueo: d }); return { data: { estado: ambos ? 'abierto' : 'esperando' } }; },
    reservar_slot: ({ p_slot, p_hora, p_pax, p_conf, p_nombre }) => { fila('slots', { id: p_slot, estado: 'reservado', reserva_hora: p_hora, reserva_pax: p_pax, reserva_conf: p_conf, reserva_nombre: p_nombre }); return { data: { estado: 'reservado' } }; },
    aprobar_acuerdo: ({ p_id, p_version, p_acepto }) => { const a = E.acuerdos.find(x => x.id === p_id); if (a && (a.version ?? 1) !== p_version) return { error: { code: '40001', message: 'El acuerdo cambió' } }; fila('acuerdos', { id: p_id, [YO]: !!p_acepto }); return { data: { ok: true } }; },
    resolver_por_confirmar: ({ p_id, p_decision, p_datos }) => { const x = E.por_confirmar.find(r => r.id === p_id); if (p_decision === 'confirmar' && x?.tipo === 'pago') fila('pagos', { id: 'pc-' + p_id, fecha: x.creado, ...(p_datos || x.propuesta), monto_eur: (p_datos || x.propuesta).moneda === 'EUR' ? (p_datos || x.propuesta).monto : null, pagado_por: x.rol, fuente: 'por_confirmar' }); if (p_decision === 'confirmar' && x?.tipo === 'reserva') { const f = p_datos || x.propuesta; fila(f.tabla, { id: 'pc-' + p_id, ...f.fila }); } fila('por_confirmar', { id: p_id, estado: p_decision === 'confirmar' ? 'confirmado' : 'descartado' }); return { data: p_decision }; },
    mis_credenciales: () => ({ data: DEMO_CRED.filter(c => !c.revocada) }),
    emitir_credencial: ({ p_alcance }) => { const s = 'demo-' + Math.random().toString(36).slice(2, 14); DEMO_CRED.forEach(c => { if (c.alcance === p_alcance) c.revocada = new Date().toISOString(); }); DEMO_CRED.push({ alcance: p_alcance, pista: s.slice(-4), creada: new Date().toISOString() }); return { data: s }; },
    revocar_credencial: ({ p_alcance }) => { DEMO_CRED.forEach(c => { if (c.alcance === p_alcance) c.revocada = new Date().toISOString(); }); return { data: 1 }; },
  };
  return { rpc: (n, a) => Promise.resolve(RPC[n] ? RPC[n](a || {}) : { error: { message: 'sin función ' + n } }), from: t => ({
    insert: f => { const k = LLAVES[t] || ['id']; if (E[t].some(r => k.every(c => r[c] === f[c]))) return Promise.resolve({ error: { code: '23505', message: 'duplicate key' } }); return Promise.resolve(fila(t, f, k)); },
    upsert: (f, o) => Promise.resolve(fila(t, f, o?.onConflict?.split(','))),
    update: resto => ({ eq: (c, v) => Promise.resolve(fila(t, { ...resto, [c]: v }, [c])) }),
    delete: () => ({ match: m => { quitarLocal(t, m); guardarCache(); pintar(); return Promise.resolve({ error: null, status: 204 }); } }),
  }) };
}
// Lo que sigue en la cola se vuelve a poner encima de lo que se acaba de leer del servidor.
async function aplicarPendientes() {
  if (!OUTBOX || !E) return;
  let lista = []; try { lista = await OUTBOX.lista(); } catch { return; }
  for (const e of lista) {
    if (!E[e.tabla] || e.modo === 'rpc') continue;
    if (e.modo === 'delete') { quitarLocal(e.tabla, e.fila); continue; }
    const llave = e.onConflict ? e.onConflict.split(',') : ['id'], prev = E[e.tabla].find(r => llave.every(k => r[k] === e.fila[k]));
    poner(e.tabla, { ...(prev || {}), ...e.fila });
  }
}
const CID_FALLIDOS = new Set();
// Un cambio que el servidor rechaza para siempre (permiso, dato inválido) no se queda en la cola: se avisa una vez y se vuelve a lo que dice el servidor.
let MANEJANDO = false;
async function manejarFallidos() {
  if (!OUTBOX || MANEJANDO) return; MANEJANDO = true;
  try { await manejarFallidos2(); } finally { MANEJANDO = false; }
}
async function manejarFallidos2() {
  const fs = await OUTBOX.fallidos(); if (!fs.length) return;
  fs.forEach(e => CID_FALLIDOS.add(e.cid)); await OUTBOX.descartarFallidos();
  for (const t of new Set(fs.map(e => TABLA_RPC[e.tabla] || e.tabla))) await recargarTabla(t);
  const msg = (fs.length === 1 ? tr('One change couldn\'t be saved', 'Un cambio no se pudo guardar') : tr(`${fs.length} changes couldn't be saved`, `${fs.length} cambios no se pudieron guardar`)) + ': ' + textoRechazo(fs[0].fallo || '');
  if (fs.some(e => /ronda cerrada/i.test(e.fallo || ''))) { await recargarTabla('votos'); await recargarTabla('votos_enviados'); }
  if ($('#dlg').open) toast(msg); else alerta(msg); // no pisa un formulario que se está llenando
}
// Envía la cola (varias vueltas por si algo entró mientras tanto) y deja marcado si la red cayó. Una falla de fetch también cuenta como sin señal.
async function vaciarYa() {
  if (!OUTBOX) return { enviados: 0, fallidos: 0, pendientes: 0, detenido: false };
  const destino = sb || SBDEMO;
  let r = await OUTBOX.vaciar(destino);
  for (let i = 0; i < 2 && !r.detenido && (await OUTBOX.pendientes()) > 0; i++) r = await OUTBOX.vaciar(destino);
  if (r.detenido && r.pendientes) marcarRed(true); else if (r.enviados) marcarRed(false);
  await manejarFallidos();
  return r;
}
// Termina el envío de UNA entrada y dice si llegó: true, false (sigue pendiente) o 'fallo' (el servidor la rechazó y ya se avisó).
async function terminar(cid, tabla, fila) {
  await vaciarYa();
  let pend = (await OUTBOX.lista()).some(e => e.cid === cid);
  if (pend && navigator.onLine) { await vaciarYa(); pend = (await OUTBOX.lista()).some(e => e.cid === cid); }
  if (CID_FALLIDOS.has(cid) || (await OUTBOX.fallidos()).some(e => e.cid === cid)) { await manejarFallidos(); return 'fallo'; }
  if (pend) return false;
  if (!DEMO && (tabla === 'votos' || tabla === 'votos_enviados')) recargarVotos(fila.slot_id);
  return true;
}
// Toast de resultado: «Guardado» solo si llegó de verdad; si no, «Pendiente de enviar (N)».
async function guardado(r, okTxt, deshacer) {
  if (!r) return false;
  const env = r.enviado ? await Promise.race([r.enviado, new Promise(res => setTimeout(res, 3500, false))]) : true; // el camino directo ya esperó la escritura
  if (env === 'fallo') return false;
  if (env) toast(okTxt, deshacer); else { try { PEND = await OUTBOX.pendientes(); } catch { } toast(pendienteTxt()); }
  return !!env;
}

const NO_COLA = new Set(['posiciones']); // la ubicación no se guarda para después: es privada y caduca a las 2 h
// Escribir SIEMPRE encola (IndexedDB) y se ve en pantalla de inmediato; el envío es en segundo plano. Devuelve [fila] con `.enviado` (promesa), o null si ni la cola pudo guardarlo.
async function escribe(tabla, fila, onConflict, opc = {}) {
  if (!OUTBOX || NO_COLA.has(tabla)) return escribeDirecto(tabla, fila, onConflict, opc);
  const llave = onConflict ? onConflict.split(',') : ['id'];
  const previa = (fila.id !== undefined || onConflict) ? (E[tabla] || []).find(r => llave.every(k => r[k] === fila[k])) : null;
  const existe = !onConflict && fila.id !== undefined && (E[tabla] || []).some(r => r.id === fila.id);
  if (!onConflict && fila.id === undefined) fila = { ...fila, id: uuid() }; // el mismo id en cada reintento: nunca duplica
  const nueva = { ...(previa || {}), ...fila };
  ESCRITURAS++; cambio({ table: tabla, eventType: 'UPSERT', new: nueva });
  let enc;
  try { enc = await OUTBOX.encolar(tabla, fila, onConflict || null, { existe, ...(opc.insertar ? { insertar: true } : {}), ...(opc.ignorar ? { ignorar: true } : {}) }); }
  catch { if (previa) poner(tabla, previa); else quitarLocal(tabla, Object.fromEntries(llave.map(k => [k, nueva[k]]))); pintar(); return OUTBOX ? escribeDirecto(tabla, fila, onConflict, opc) : null; }
  const r = [nueva]; Object.defineProperty(r, 'enviado', { value: terminar(enc.cid, tabla, fila) });
  return r;
}
// Decisiones por RPC, también por la cola (sin señal se guardan y salen después). `local` pinta el cambio esperado;
// si el servidor lo rechaza, manejarFallidos relee la tabla afectada y avisa. «Ya está decidido» al reintentar = hecho.
const TABLA_RPC = { elegir_slot: 'slots', reabrir_slot: 'slots', reservar_slot: 'slots', aprobar_acuerdo: 'acuerdos', resolver_por_confirmar: 'por_confirmar' };
const RELEER_RPC = { resolver_por_confirmar: ['pagos', 'hoteles', 'traslados', 'plan'] }; // confirmar escribe en otra tabla
const HECHO_RPC = { elegir_slot: 'ya está decidido', reabrir_slot: 'Solo se reabre lo elegido' };
// Rechazos del servidor que tienen explicación propia (no un error genérico).
function textoRechazo(m, code) {
  const t = String(m || '');
  if (/ronda cerrada/i.test(t)) return tr('The vote moved to a new round; vote again.', 'La votación cambió de ronda; vuelve a votar.');
  if (String(code) === '40001' || /acuerdo cambi/i.test(t)) return tr('The agreement changed. Read the new version and sign it again.', 'El acuerdo cambió. Lee la versión nueva y vuelve a firmarla.');
  if (/papeleta|envío propio|enviar tu voto/i.test(t)) return tr('Send your own vote first.', 'Primero envía tu propio voto.');
  return t;
}
async function rpcCola(fn, args, local) {
  ESCRITURAS++; if (local) { local(); guardarCache(); pintar(); }
  const tabla = TABLA_RPC[fn];
  if (!OUTBOX) {
    const c = sb || SBDEMO; if (!c) return null;
    const { data, error } = await c.rpc(fn, args).then(x => x, e => ({ error: e }));
    if (error) { if (sb) await recargarTabla(tabla); else pintar(); alerta(esErrorDeRed(error) ? tr('No connection: that wasn\'t saved. Try again when you have signal.', 'Sin conexión: eso no se guardó. Inténtalo otra vez cuando tengas señal.') : textoRechazo(error.message || error, error.code)); return null; }
    if (sb) await recargarTabla(tabla); return [data];
  }
  let enc; try { enc = await OUTBOX.encolar(fn, args, null, { rpc: true, ...(HECHO_RPC[fn] ? { hechoSi: HECHO_RPC[fn] } : {}) }); }
  catch { if (sb) await recargarTabla(tabla); alerta(tr('That wasn\'t saved. Try again.', 'Eso no se guardó. Inténtalo otra vez.')); return null; }
  const r = [args]; Object.defineProperty(r, 'enviado', { value: terminar(enc.cid, fn, args).then(async x => { if (x === true && sb) for (const t of [tabla, ...(RELEER_RPC[fn] || [])]) await recargarTabla(t); return x; }) });
  return r;
}
async function borra(tabla, match) {
  if (!OUTBOX) { if (sb) { const { error } = await sb.from(tabla).delete().match(match); if (error) { alerta(error.message); return null; } } quitarLocal(tabla, match); pintar(); return [match]; }
  ESCRITURAS++; quitarLocal(tabla, match); guardarCache(); pintar();
  let enc; try { enc = await OUTBOX.encolar(tabla, match, null, { borrar: true }); } catch { await recargarTabla(tabla); alerta(tr('That wasn\'t saved. Try again.', 'Eso no se guardó. Inténtalo otra vez.')); return null; }
  const r = [match]; Object.defineProperty(r, 'enviado', { value: terminar(enc.cid, tabla, match) });
  return r;
}
// Camino sin cola: lo que no se guarda para después (posiciones) y respaldo si IndexedDB no está disponible.
async function escribeDirecto(tabla, fila, onConflict, opc = {}) {
  if (!navigator.onLine || (!sb && !DEMO)) { alerta(tr('Offline: that wasn\'t saved. Try again when you have signal.', 'Sin señal: eso no se guardó. Inténtalo otra vez cuando tengas señal.')); return null; }
  if (!sb) { // modo demo (?demo): los cambios viven solo en la memoria de esta pestaña, para poder probar todo sin backend
    const llave = onConflict ? onConflict.split(',') : ['id'], previa = (fila.id !== undefined || onConflict) ? E[tabla].find(r => llave.every(k => r[k] === fila[k])) : null;
    const nueva = previa ? { ...previa, ...fila } : { ...(fila.id === undefined && !onConflict ? { id: 'demo-' + Math.random().toString(36).slice(2, 9) } : {}), ...fila };
    cambio({ table: tabla, eventType: 'UPSERT', new: nueva }); return [nueva];
  }
  // Fila que ya existe: UPDATE con solo lo que cambia. Un upsert parcial choca con los NOT NULL de la inserción (C3: borrarSuave, marcar hecho).
  const existe = fila.id && (E[tabla] || []).some(r => r.id === fila.id);
  const q = opc.insertar ? sb.from(tabla).insert(fila) : onConflict ? sb.from(tabla).upsert(fila, { onConflict, ...(opc.ignorar ? { ignoreDuplicates: true } : {}) }) : existe ? (({ id, ...resto }) => sb.from(tabla).update(resto).eq('id', id))(fila) : fila.id ? sb.from(tabla).upsert(fila) : sb.from(tabla).insert(fila);
  let res; try { res = await q.select(); } catch (x) { res = { error: x }; }
  const { data, error } = res;
  if (error && opc.insertar && String(error.code) === '23505') return [fila]; // ya estaba: el envío es idempotente
  if (error && tabla === 'posiciones' && String(error.code) === '55P03' && !opc.reintento) return escribeDirecto(tabla, fila, onConflict, { ...opc, reintento: true }); // el otro apagó su ubicación justo ahora: un reintento
  if (error && tabla === 'posiciones' && String(error.code) === '55P03') return null; // si vuelve a ceder, no es un error que mostrar
  if (error) { if (esErrorDeRed(error)) marcarRed(true); alerta(esErrorDeRed(error) ? tr('No connection: that wasn\'t saved. Try again when you have signal.', 'Sin conexión: eso no se guardó. Inténtalo otra vez cuando tengas señal.') : textoRechazo(error.message, error.code)); return null; }
  for (const r of data || []) cambio({ table: tabla, eventType: 'UPSERT', new: r });
  return data;
}
const borrarSuave = (tabla, id) => escribe(tabla, { id, borrado: new Date().toISOString() });
function alerta(t) { const f = $('#dlg-f'); f.innerHTML = `<p>${esc(t)}</p><button class="prim" value="ok">${tr('OK', 'Listo')}</button>`; abrirDlg(); }
const vivos = xs => xs.filter(x => !x.borrado);
const L = id => E.lugares.find(l => l.id === id);
const OTRO = () => YO === 'osv' ? 'lau' : 'osv';
// A8: solo reescribe en segunda persona las frases que generan las reglas (reglas.js); nunca el contenido de la gente ni de las fichas.
const aTi = h => aTiRegla(h, YO);
const esMio = t => String(t).includes(nombre(YO));
const fFecha = fechaTxt; // A4: 'AAAA-MM-DD' es fecha de calendario, sin pasar por zona horaria
// Tipo de cambio del día (BCE, vía frankfurter.dev, sin llave); se guarda 12 h para usarlo sin señal
let TC = JSON.parse(localStorage.getItem('it27-tc') || 'null');
async function pedirTC() {
  if (TC && Date.now() - TC.t < 12 * 3600e3) return;
  try { const j = await (await fetch('https://api.frankfurter.dev/v1/latest?from=EUR&symbols=CAD,MXN,USD')).json(); TC = { t: Date.now(), r: { EUR: 1, ...j.rates } }; localStorage.setItem('it27-tc', JSON.stringify(TC)); pintar(); } catch { }
}
const miMoneda = () => E.perfil.find(p => p.rol === YO)?.respuestas?.op_moneda || null;
// «€23.50» y, si tu moneda es otra, «≈ 431 MXN» al lado
const enLaTuya = (n, m = 'EUR') => { const mm = miMoneda(); if (!mm || mm === m || !TC?.r[m] || !TC?.r[mm]) return ''; return ` <span class="otra-moneda">≈ ${dinero(n / TC.r[m] * TC.r[mm], mm)}</span>`; };
const dinero = (n, m = 'EUR') => (+n).toLocaleString(LOC(), { style: 'currency', currency: m, minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: 'always' });
const num = n => String(n);
const distM = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742e3 * Math.asin(Math.sqrt(x)); };
const horaPos = p => p?.capturada_en || p?.t; // capturada_en = cuándo la tomó el GPS; t = cuándo llegó al servidor
const reciente = p => p && Date.now() - new Date(horaPos(p)) < 2 * 3600e3;
const posSigue = () => { const m = miPos(); return m ? { lat: m.lat, lng: m.lng, t: horaPos(m) } : null; };
const ubicacionOn = () => !!(E.perfil.find(p => p.rol === YO)?.respuestas?.conecta || {}).ubicacion;
const miPos = () => E.posiciones.find(p => p.rol === YO && reciente(p));
const irA = (la, lo) => `https://www.google.com/maps/dir/?api=1&destination=${+la || 0},${+lo || 0}&travelmode=walking`;
const irDe = (a, b, modo) => `https://www.google.com/maps/dir/?api=1&origin=${a[0]},${a[1]}&destination=${b[0]},${b[1]}&travelmode=${modo}`;

// Transporte oficial (datos/transporte_oficial.json): se carga una vez, como las recomendaciones.
let TRANS = null;
async function cargarTransporte() {
  if (TRANS) return TRANS;
  try { TRANS = await (await fetch('../datos/transporte_oficial.json')).json(); } catch { TRANS = {}; }
  return TRANS;
}
const CIUDAD_TAXI = { Roma: 'Roma', 'Nápoles': 'Nápoles', Pompeya: 'Nápoles', Florencia: 'Florencia', Siena: 'Florencia', 'San Gimignano': 'Florencia', Venecia: 'Venecia' };
// Tarifa oficial de taxi por ciudad: salida, corrida mínima y euros por km (Nápoles: 0.05 EUR cada 42 m). Venecia no tiene taxi de calle: null.
function taxiBase(ciudad) {
  const tm = TRANS?.ciudades?.[CIUDAD_TAXI[ciudad]]?.taxi?.tarifa_taximetro; if (!tm) return null;
  const b = { Roma: { s: tm.salida_dia_laboral_6_22h, min: tm.corrida_minima, km: tm.por_km_T1 }, 'Nápoles': { s: tm.salida_dia_laboral_6_22h, min: tm.corrida_minima, km: 0.05 / 0.042 }, Florencia: { s: tm.salida_laboral, min: tm.corrida_minima_laboral, km: tm.por_km_primeras_dos_fajas } }[CIUDAD_TAXI[ciudad]];
  return b && [b.s, b.min, b.km].every(Number.isFinite) ? b : null;
}
// Tiempo estimado entre dos puntos: línea recta × 1.3; a pie 4.5 km/h; más de 2 km, taxi a 25 km/h con la tarifa oficial.
function tramoEntre(a, b, ciudad) {
  const km = distM(a, b) * 1.3 / 1000; if (km < 0.06) return null;
  const tx = km > 2 ? taxiBase(ciudad) : null;
  if (!tx) return { modo: 'walking', min: Math.max(1, Math.round(km / 4.5 * 60)) };
  return { modo: 'driving', min: Math.max(3, Math.round(km / 25 * 60)), eur: Math.max(tx.min, tx.s + tx.km * km) };
}
// Tono: al rol lau nada le estresa; lo urgente se le muestra como «para planear», sin rojo.
const sevYo = sv => YO === 'lau' && sv === 'rojo' ? 'ambar' : sv;

function toast(txt, deshacer) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(txt)}</span>${deshacer ? `<button>${tr('Undo', 'Deshacer')}</button>` : ''}`; t.hidden = false;
  clearTimeout(t._k); t._k = setTimeout(() => t.hidden = true, 6000);
  if (deshacer) t.querySelector('button').onclick = () => { deshacer(); t.hidden = true; };
}

// ---------- pintar ----------
const miPerfil = () => (E.perfil || []).find(p => p.rol === YO)?.respuestas || {};
// Pieles: Olivetti por omisión (si el perfil no eligió nada). Memphis es el body sin clase de piel; Italia usa la estructura de Olivetti.
const PIELES = { Olivetti: ['olivetti', 'piel-olivetti'], Memphis: [], Italia: ['olivetti', 'piel-italia'] };
function italiaListo() { // ¿piel-italia ya trae valores propios, distintos de los de Olivetti?
  const b = document.body, vs = ['--acento', '--acento-2', '--acento-3', '--acento-4', '--carril-osv', '--carril-lau', '--punto', '--portada', '--morado', '--ambar', '--rojo'], k = b.className;
  const lee = cl => { b.className = cl; const c = getComputedStyle(b); return vs.map(v => c.getPropertyValue(v).trim()).join('|'); };
  const r = lee('piel-italia') !== lee('piel-olivetti'); b.className = k; return r;
}
function aplicaPiel(v) {
  const b = document.body; let n = PIELES[v] ? v : 'Olivetti';
  b.classList.remove('olivetti', 'piel-olivetti', 'piel-italia', 'piel-memphis');
  if (n === 'Italia' && !italiaListo()) n = 'Olivetti';
  b.classList.add(...PIELES[n]); if (n === 'Memphis') b.classList.add('piel-memphis');
}
function pintar() {
  const qs = new URLSearchParams(location.search);
  document.body.classList.toggle('noche', qs.get('vista') ? qs.get('vista') === 'noche' : miPerfil().op_vista === 'Night');
  aplicaPiel(qs.get('piel') ? cap(qs.get('piel').toLowerCase()) : miPerfil().op_piel);
  aplicarIdioma();
  H = revisar({ ...E, votos: VOT(), ciudades: CIUDAD_NOCHE, yo: YO, votos_enviados: ENV() }, new Date()); // sellado: revisar solo cuenta lo que esta persona puede ver
  for (const p of E.perfil || []) { const n = (p.respuestas?.mascota || '').trim(); if (n && !vivos(E.tareas).some(t => t.txt.toLowerCase().includes(n.toLowerCase()))) H.push({ regla: 'mascota', sev: 'ambar', d: null, mascota: n, dueno: p.rol, txt: tr(`Who takes care of ${n} while you're away, May 3 to 18?`, `¿Quién cuida a ${n} mientras viajan, del 3 al 18 de mayo?`) }); }
  const r = resumen(H); r.rojos = agrupar(H).filter(h => h.sev === 'rojo').length;
  for (const m of E.miembros) if (m.nombre) NOMBRES[m.rol] = m.nombre;
  const faltan = Math.ceil((fecha(3) - new Date()) / 864e5);
  $('#sub').textContent = faltan > 0 ? tr(`${faltan} ${faltan === 1 ? 'day' : 'days'} to go`, `faltan ${faltan} ${faltan === 1 ? 'día' : 'días'}`) : tr('on the trip', 'ya en el viaje');
  $('#yo').innerHTML = YO ? `<i style="background:var(--${YO})"></i>${tr('Hi', 'Hola')}, ${nombre(YO)}` : '';
  const hoy = hoyEsDia(); $('#hoy').hidden = !hoy || hoy === DIA || TAB !== 'dia';
  let prev = '';
  $('#dias').innerHTML = DIAS.map(d => {
    const sev = H.filter(h => h.d === d).reduce((s, h) => s === 'rojo' ? s : sevYo(h.sev) === 'rojo' ? 'rojo' : h.sev === 'ambar' || sevYo(h.sev) === 'ambar' ? 'ambar' : s, '');
    const corte = prev && prev !== CIUDAD[d] ? '<span class="sep" aria-hidden="true"></span>' : ''; prev = CIUDAD[d];
    // Nombre accesible = el texto visible (Lighthouse label-content-name-mismatch); la ciudad abreviada lleva la completa para lectores.
    const ab = cc(d).length > 7 ? cc(d).slice(0, 6) + '.' : cc(d);
    return `${corte}<button data-d="${d}" class="${d === DIA ? 'on' : ''}" ${d === DIA ? 'aria-current="date"' : ''}><small>${dowl(d)}</small> <b>${d}</b> <small${ab !== cc(d) ? ' aria-hidden="true"' : ''}>${ab}</small>${ab !== cc(d) ? `<span class="sr">${cc(d)}</span>` : ''}${sev ? `<i class="${sev}"></i>` : ''}</button>`;
  }).join('');
  $('#dias').onclick = e => { const b = e.target.closest('button'); if (b) { DIA = +b.dataset.d; if (TAB === 'falta' || TAB === 'mas') TAB = 'dia'; pintar(); } };
  requestAnimationFrame(() => $('#dias .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.t === TAB; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const rojosTxt = agrupar(H).filter(h => h.sev === 'rojo').map(h => h.txt), clave = 'it27-vistos-' + YO;
  if (TAB === 'falta') localStorage.setItem(clave, JSON.stringify(rojosTxt));
  const vistos = JSON.parse(localStorage.getItem(clave) || 'null'), nuevos = vistos ? rojosTxt.filter(t => !vistos.includes(t)).length : rojosTxt.length;
  const nb = $('#tabs [data-t=falta]'); nb.innerHTML = tr('To do', 'Pendientes') + (nuevos ? `<span class="n" aria-label="${nuevos} ${tr('new', 'nuevos')}">${nuevos}</span>` : '');
  for (const t of ['dia', 'falta', 'comer', 'gastos', 'mas']) $('#t-' + t).hidden = t !== TAB;
  $('#dias').hidden = !['dia', 'comer'].includes(TAB);
  document.body.dataset.tab = TAB;
  ({ dia: pDia, falta: pFalta, comer: pComer, gastos: pGastos, mas: pMas })[TAB]();
  requestAnimationFrame(() => $('#fab')?._revisa?.());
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
const COORD = { Roma: [41.9, 12.5, 23], 'Nápoles': [40.85, 14.27, 23], Pompeya: [40.75, 14.49, 23], Florencia: [43.77, 11.25, 24], Siena: [43.32, 11.33, 22], 'San Gimignano': [43.47, 11.04, 22], Venecia: [45.44, 12.33, 21] };
const CLIMA = JSON.parse(localStorage.getItem('it27-clima') || '{}');
const tipoClima = c => c <= 1 ? 'sol' : c <= 48 ? 'nublado' : c >= 95 ? 'tormenta' : 'lluvia';
function climaDe(d) {
  const forzado = new URLSearchParams(location.search).get('clima');
  if (forzado) return { tipo: forzado, t: (COORD[CIUDAD[d]] || [0, 0, 22])[2], real: true };
  return CLIMA[d] && Date.now() - CLIMA[d].cuando < 6 * 3600e3 ? CLIMA[d] : { tipo: 'sol', t: (COORD[CIUDAD[d]] || [0, 0, 22])[2], real: false };
}
async function pedirClima(d) {
  const f = fecha(d).toISOString().slice(0, 10), faltan = (fecha(d) - Date.now()) / 864e5;
  if (faltan > 15 || faltan < -1 || (CLIMA[d] && Date.now() - CLIMA[d].cuando < 6 * 3600e3)) return;
  if (!COORD[CIUDAD[d]] || !VIAJE.anio) return; const [la, lo] = COORD[CIUDAD[d]];
  try {
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&daily=weather_code,temperature_2m_max&timezone=Europe%2FRome&start_date=${f}&end_date=${f}`)).json();
    CLIMA[d] = { tipo: tipoClima(j.daily.weather_code[0]), t: Math.round(j.daily.temperature_2m_max[0]), real: true, cuando: Date.now() };
    localStorage.setItem('it27-clima', JSON.stringify(CLIMA));
    if (d === DIA && TAB === 'dia') $('#portada').innerHTML = portada(d);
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
    ${capa}<div class="pt-num">${d}</div><div class="pt-zig"></div>
    <div class="pt-clima">${nom}, ${cl.t}°<small>${cl.real ? tr('forecast', 'pronóstico') : tr(`typical for ${mesTxt()}`, `típico de ${mesTxt()}`)}</small></div>`;
}

// Portada Olivetti (Pintori): numeral gigante y formas planas que se superponen; la forma grande cambia con el clima
function portadaOli(d) {
  const cl = climaDe(d), nom = tr({ sol: 'Sunny', nublado: 'Cloudy', lluvia: 'Rain', tormenta: 'Storm' }, { sol: 'Soleado', nublado: 'Nublado', lluvia: 'Lluvia', tormenta: 'Tormenta' })[cl.tipo];
  pedirClima(d);
  const barras = Array.from({ length: 5 }, (_, i) => `<i style="height:${[7, 5, 4, 3, 2][i]}px"></i>`).join('');
  return `<div class="ol-fondo ${cl.tipo}"></div><div class="ol-mes">${esc(MESE_IT[(VIAJE.mes || 1) - 1])} ${VIAJE.anio || ''}</div>
    <div class="ol-a ${cl.tipo}"></div><div class="ol-b"></div><div class="ol-c"></div><div class="ol-d"></div><div class="ol-barras">${barras}</div>
    ${cl.tipo === 'lluvia' || cl.tipo === 'tormenta' ? '<div class="ol-lluvia"></div>' : ''}
    <div class="ol-num">${d}</div><div class="ol-regla"></div>
    <div class="ol-clima"><b>${nom} ${cl.t}°</b><small>${cl.real ? tr('forecast', 'pronóstico') : tr(`typical for ${mesTxt()}`, `típico de ${mesTxt()}`)}</small></div>`;
}

function pDia() {
  const items = vivos(E.plan).filter(p => p.d === DIA).sort((a, b) => min(a.h) - min(b.h));
  const slots = E.slots.filter(s => s.d === DIA && s.elegido).map(s => ({ id: 's-' + s.id, h: s.reserva_hora || s.h || MOMENTO_H[s.momento], quien: 'ambos', txt: tr(`${cap(momentoEn(s.momento))} at ${L(s.elegido)?.nombre || s.elegido}`, `${cap(momentoEn(s.momento))} en ${L(s.elegido)?.nombre || s.elegido}`), lugar_id: s.elegido, estado: s.estado, dur_min: 90 }));
  const todo = [...items, ...slots].sort((a, b) => min(a.h) - min(b.h));
  const juntos = todo.filter(p => p.quien === 'ambos').length;
  const prox = todo.find((p, i) => p.quien === 'ambos' && i > 0 && todo[i - 1].quien !== 'ambos');
  const hall = H.filter(h => h.d === DIA).sort((a, b) => (b.txt.includes(nombre(YO)) ? 1 : 0) - (a.txt.includes(nombre(YO)) ? 1 : 0));
  const hotel = vivos(E.hoteles).find(h => h.desde <= DIA && DIA < h.hasta);
  const tras = vivos(E.traslados).filter(t => t.d === DIA);
  const coords = coordsPlan;
  const esHoy = hoyEsDia() === DIA, mH = min(horaRoma());
  const sig = todo.find(p => coords(p) && (p.quien === 'ambos' || p.quien === YO) && (!esHoy || finMin(p) > mH));
  let sigTxt = '';
  if (sig) {
    const [la, lo] = coords(sig), yo = miPos();
    const cam = yo ? Math.max(1, Math.round(distM([yo.lat, yo.lng], [la, lo]) / 80)) : null;
    sigTxt = `<div class="siguiente"><div class="x"><small>${esHoy ? tr('Up next', 'Sigue') : tr('First of the day', 'Lo primero del día')}, ${esc(sig.h)}</small><b>${esc(txt(sig, 'txt'))}</b>${cam ? `<small>${cam < 90 ? tr(cam + ' min on foot', cam + ' min a pie') : tr('far from here', 'lejos de aquí')}</small>` : ''}</div>
      <a class="boton prim" href="${irA(la, lo)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a>${esHoy ? `<button class="aqui" data-id="${esc(sig.id)}">${tr('I\'m here', 'Ya llegué')}</button>` : ''}</div>`;
  }
  const faltanDias = Math.ceil((fecha(PRIMERO()) - Date.now()) / 864e5), planeando = faltanDias > 30;
  const antes = planeando && agrupar(H).find(h => h.sev === 'rojo' && esMio(h.txt)) || agrupar(H).find(h => h.sev === 'rojo');
  $('#portada').className = 'v' + (DIA % 3);
  $('#portada').innerHTML = portada(DIA);
  $('#cab-dia').innerHTML = `<div id="compromiso"></div>${benvHTML()}${bienvHTML()}<div class="titulo-dia"><b>${diaLargo(DIA)}</b><span class="sr">, </span><span>${cc(DIA)}</span></div>
    <p class="linea-dia"><b>${tr(`${juntos} shared ${juntos === 1 ? 'activity' : 'activities'}`, `${juntos} ${juntos === 1 ? 'actividad juntos' : 'actividades juntos'}`)}</b>${prox ? tr(`, you meet up at ${esc(prox.h)}`, `, se ven a las ${esc(prox.h)}`) : ''}</p>
    ${planeando ? (antes ? `<div class="siguiente grande"><div class="x"><small>${tr(`Before you go: ${faltanDias} days left`, `Antes del viaje: faltan ${faltanDias} días`)}</small><b>${esc(aTi(antes))}</b></div>${fHall(antes).replace('class="hall fila"', 'class="prim solo-verbo"')}</div>` : '') : sigTxt}
    ${hall.length ? `<div class="avisos">${hall.slice(0, 1).map(h => `<button class="aviso ${sevYo(h.sev)} ${esMio(h.txt) ? 'tuyo' : ''}" data-ir="${/ancla|voto/.test(h.regla) ? 'comer' : 'falta'}"><span class="s ${sevYo(h.sev)}"></span><span>${esc(aTi(h))}</span><i aria-hidden="true"></i></button>`).join('')}${hall.length > 1 ? `<button class="liga" data-ir="falta">${tr(`${hall.length - 1} more ${hall.length === 2 ? 'alert' : 'alerts'} for this day`, `${hall.length - 1} ${hall.length === 2 ? 'aviso más' : 'avisos más'} para este día`)}</button>` : ''}</div>` : ''}`;
  $('#cab-dia').querySelectorAll('[data-bienv]').forEach(b => b.onclick = () => cerrarBienv(b.dataset.bienv));
  $('#cab-dia').querySelectorAll('[data-sigue="cerrar"]').forEach(b => b.onclick = () => { const c = b.closest('section')?.dataset.ciudad || BENV_CIUDAD; guardarVistas(marcarVista(c, vistasBenv())); pintar(); });
  pintarCompromiso();
  const enfoque = document.activeElement?.id === 'q-hj';
  $('#dia').innerHTML = `
    ${busquedaHTML()}
    <h2 class="sr">${tr('Plan for the day', 'Plan del día')}</h2>
    <div class="hilo">${todo.length ? hiloHTML(todo) : `<p class="vacio">${tr('Nothing planned for this day yet. Add the first thing, or ask the assistant.', 'Todavía no hay nada planeado este día. Agrega lo primero o pídele ayuda al asistente.')}</p>`}</div>
    ${reservasDia().length ? `<details class="avanzado" id="d-boletos"><summary>${tr('Tickets on this phone', 'Boletos en este teléfono')}</summary><div id="boletos"></div></details>` : ''}
    <p class="base">${hotel ? `${tr('You\'re staying at', 'Te quedas en')} <b>${esc(hotel.nombre)}</b>${hotel.direccion ? ', ' + esc(hotel.direccion) : ''}` : `<span class="falta">${tr('No hotel for tonight yet', 'Todavía no hay hotel para esta noche')}</span>`}${tras.map(t => `<br>${esc(ciu(txt(t, 'de')))} ${tr('to', 'a')} ${esc(ciu(txt(t, 'a')))}${t.sale ? tr(', leaves ', ', sale a las ') + esc(t.sale) : ''}: ${t.boleto ? tr('ticket ready', 'boleto listo') : `<span class="falta">${tr('ticket missing', 'falta el boleto')}</span>`}`).join('')}</p>
    <div class="pie-dia"><button id="asistente" class="prim">${tr('Ask the assistant', 'Preguntarle al asistente')}</button><button id="nuevo-item" class="liga hj-manual">${tr('Add by hand', 'Agregar a mano')}</button><button id="gps">${tr('Share my location for 2 h', 'Compartir mi ubicación 2 h')}</button></div>
    <p class="tenue">${tr(`Only ${nombre(OTRO())} sees your location, and it clears itself after 2 hours.`, `Solo ${nombre(OTRO())} ve tu ubicación, y se borra sola a las 2 horas.`)}</p>
    ${recosHTML(CIUDAD[DIA], YO, nombre(OTRO()), todo.map(p => p.txt + ' ' + (p.lugar || '')), { osv: nombre('osv'), lau: nombre('lau') }, DIA)}
    <button id="quiero-lugar" class="ancho">${tr('Add a place that\'s missing', 'Agregar un lugar que falta')}</button>`;
  $('#dia').querySelectorAll('[data-reco]').forEach(b => b.onclick = () => { const r = reco(b.dataset.reco); escribe('plan', { d: DIA, h: '10:00', quien: r.para === 'ambos' ? 'ambos' : r.para, txt: r.nombre, lugar: r.nombre, dur_min: r.dur_min, origen: 'recomendacion' }); toast(tr(`Added ${r.nombre} to ${diaMes(DIA)}. Change the time if you need to.`, `Se agregó ${r.nombre} al ${diaMes(DIA)}. Cámbiale la hora si hace falta.`)); });
  $('#quiero-lugar').onclick = () => ASIS_OFF ? (scrollTo(0, 0), $('#q-hj')?.focus()) : asistente(tr('I want to add a place: ', 'Quiero agregar un lugar: '));
  $('#nuevo-item').onclick = () => formPlan();
  $('#dia').querySelectorAll('[data-plan]').forEach(b => b.onclick = () => formPlan(E.plan.find(x => x.id === b.dataset.plan)));
  $('#asistente').onclick = () => asistente();
  $('#gps').onclick = gps; pintarAsistente();
  const db = $('#d-boletos'); if (db) db.ontoggle = () => { if (db.open && UID) montarBoletos($('#boletos'), { usuario_id: UID, d: DIA, reservas: reservasDia() }).then(refrescarBoletosOk).catch(x => { if (x?.name !== 'CuentaCambio') $('#boletos').textContent = tr('Tickets are not available on this browser.', 'Los boletos no están disponibles en este navegador.'); }); };
  $('#t-dia').querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { TAB = b.dataset.ir; pintar(); scrollTo(0, 0); });
  $('#t-dia').querySelectorAll('.aqui').forEach(b => b.onclick = async () => {
    if (!ubicacionPrendida()) return;
    const p = todo.find(x => String(x.id) === b.dataset.id); const [la, lo] = coords(p);
    const ok = await escribe('posiciones', { rol: YO, lat: la, lng: lo, etiqueta: p.lugar || L(p.lugar_id)?.nombre || p.txt, fuente: 'check-in', capturada_en: new Date().toISOString() }, 'rol');
    if (ok) toast(tr(nombre(OTRO()) + ' can see you\'ve arrived.', nombre(OTRO()) + ' ya ve que llegaste.'));
  });
  ligarHilo(enfoque);
  pMapa(todo);
}
// «Lo que sigue» arriba del Día: se recalcula cada minuto y al volver a la app. Boletos: solo cuenta lo confirmado en este teléfono.
let BOL_OK = new Set();
function pintarCompromiso() {
  const n = $('#compromiso'); if (!n) return;
  let c = null; try { c = proximoCompromiso({ plan: vivos(E.plan), traslados: vivos(E.traslados), hoteles: vivos(E.hoteles), lugares: vivos(E.lugares), yo: YO, ahora: new Date(), datosLocales: false, boletosGuardados: [...BOL_OK] }); } catch { c = null; }
  n.innerHTML = compromisoHTML(c);
}
const reservasDia = () => [...vivos(E.plan).filter(p => p.d === DIA && (p.boleto_obligatorio || p.reservado)).map(p => ({ id: p.id, titulo: txt(p, 'txt') })), ...vivos(E.traslados).filter(t => t.d === DIA).map(t => ({ id: t.id, titulo: `${ciu(txt(t, 'de'))} → ${ciu(txt(t, 'a'))}` }))];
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
const vistasBenv = () => { try { return JSON.parse(localStorage.getItem('it27-benvenuti') || '[]'); } catch { return []; } };
const guardarVistas = v => { try { localStorage.setItem('it27-benvenuti', JSON.stringify(v)); } catch { } };
function benvHTML() {
  if (hoyEsDia() !== DIA) return '';
  const ahora = new Date(), u = ubicacionOn(), ca = ciudadActual({ ubicacion: u, pos: posSigue(), ahora });
  if (!ca?.ciudad || !tocaBenvenuti(ca.ciudad, vistasBenv())) return '';
  BENV_CIUDAD = ca.ciudad;
  const b = benvenuti(ca.ciudad, { d: DIA, hoteles: vivos(E.hoteles), transporte: TRANS, clima: climaDe(DIA), recos: todasRecos(), pos: posSigue(), h: horaRoma(ahora), ubicacion: u, ahora });
  return benvenutiHTML(b, ca.fuente);
}
// ---------- Hilo del día v2: separarse y reencontrarse, firme y flexible, tramos libres, «Ahora», vigía, búsqueda y tarjeta ----------
const LOCK = '<svg class="hj-lock" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="5.5" width="9" height="6" fill="currentColor"/><path d="M3.5 5.5V3.5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
let TODO_DIA = [], HUECO = null, HJ = null;
const coordsPlan = p => { const l = L(p.lugar_id); const lat = p.lat || l?.lat, lng = p.lng || l?.lng; return lat ? [lat, lng] : null; };
const esFirme = p => !!(p.reservado || p.estado === 'reservado');
// Duración de un paso (P17): la anotada, la de la recomendación del mismo nombre, o 60 min ESTIMADOS (aprox.). Lo estimado nunca se muestra como dato.
const durDe = p => p.dur_min > 0 ? { min: +p.dur_min, aprox: false } : (r => r?.dur_min > 0 ? { min: +r.dur_min, aprox: false } : { min: 60, aprox: true })(recoPorNombre(p.lugar) || recoPorNombre(p.txt));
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
    if (!j && prev && prev.quien === 'ambos') { const da = durDe(prev).aprox; if (da) APROX_IDS.add(prev.id); rows.push({ k: 's', t: min(p.h) - 0.5, j: false, q: 'ambos', h: hh(finMin(prev)), aprox: da, sigue: todo.slice(i + 1).some(x => x.quien === 'ambos') }); }
    rows.push({ k: j && prev && prev.quien !== 'ambos' ? 'r' : 'n', t: min(p.h), j, q: p.quien, p, i, firme: esFirme(p) });
    if (!j) {
      const sig = todo.slice(i + 1).find(x => x.quien === 'ambos' || x.quien === p.quien);
      if (sig && min(sig.h) - finMin(p) >= 60) { const da = durDe(p).aprox; if (da) APROX_IDS.add(p.id); rows.push({ k: 'l', t: finMin(p) + 0.1, j: false, q: p.quien, desde: hh(finMin(p)), hasta: sig.h, aprox: da }); }
    }
  });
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
const romaPartes = ts => { try { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ts)); const g = t => +f.find(x => x.type === t).value; return { d: g('day'), m: g('hour') * 60 + g('minute') }; } catch { return null; } };
// Avisos del vigía para este día: ciudad o día, y lo de «seguridad» (para = osv) solo si soy el rol osv
function entornoDia() {
  return vivos(E.entorno || []).filter(e => (e.d === DIA || (e.d == null && e.ciudad && e.ciudad === CIUDAD[DIA])) && (e.para === 'ambos' || (e.para === 'osv' && YO === 'osv')) && !(e.hasta && new Date(e.hasta) < Date.now()));
}
function vigiaHTML(e) {
  let host = ''; try { host = new URL(e.fuente).hostname.replace(/^www\./, ''); } catch { }
  const rev = e.revisado ? `, ${tr('checked', 'revisado')} ${new Date(e.revisado).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}` : '';
  return `<div class="hj-vigia ${esc(e.severidad || 'info')}" role="note"><b>${tr('Lookout alert', 'Aviso del vigía')}: ${esc(bi(e.titulo))}</b>${esc(bi(e.accion))}<div class="fu">${tr('Source', 'Fuente')}: ${/^https:\/\//.test(e.fuente || '') ? `<a href="${esc(urlHttp(e.fuente))}" target="_blank" rel="noopener">${esc(host)}</a>` : esc(e.fuente || '')}${rev}</div></div>`;
}
function etaHTML(p, i, todo) {
  const dest = coordsPlan(p); if (!dest) return '';
  const filas = [YO, OTRO()].map(rol => {
    const pos = hoyEsDia() === DIA ? (E.posiciones || []).find(x => x.rol === rol && reciente(x)) : null;
    const prev = todo.slice(0, i).reverse().find(x => x.quien === rol && coordsPlan(x));
    const o = pos ? [pos.lat, pos.lng] : prev ? coordsPlan(prev) : null; if (!o) return '';
    const t = tramoEntre(o, dest, CIUDAD[DIA]), n = nombre(rol);
    const txt = !t ? (rol === YO ? tr('You are already there', 'Ya estás ahí') : tr(`${n} is already there`, `${n} ya está ahí`))
      : rol === YO ? tr(`You are ~${t.min} min away (approx.), ${modoTxt(t.modo)}`, `Te faltan ~${t.min} min aprox., ${modoTxt(t.modo)}`)
        : tr(`${n} is ~${t.min} min away (approx.), ${modoTxt(t.modo)}`, `A ${n} le faltan ~${t.min} min aprox., ${modoTxt(t.modo)}`);
    return `<div><span class="hj-pt ${rol}"></span><span>${esc(txt)}</span></div>`;
  }).join('');
  return filas ? `<div class="hj-eta">${filas}<small title="${tr('Estimated from the distance, not a live route', 'Estimado por la distancia, no es una ruta en vivo')}">${tr('estimate', 'estimado')}</small></div>` : '';
}
// «Voy tarde»: el bloque de reencuentro (reencuentro_ui.js) comparte el aviso dentro del toque y mueve la hora (y el día
// si cruza la medianoche). «Enviado» solo con la confirmación de ESA escritura; un rechazo vuelve a la hora confirmada.
// Cada bloque vive en un nodo propio que sobrevive al repintado del hilo (si no, el estado del aviso se perdería).
const REENC = new Map();
const sitioReencuentro = p => esSlot(p) || (hoyEsDia() || 0) > DIA ? '' : `<div class="re-sitio" data-re-id="${esc(p.id)}"></div>`;
function montarReencuentros(raiz) {
  raiz.querySelectorAll('.re-sitio').forEach(sitio => {
    const p = vivos(E.plan).find(x => String(x.id) === sitio.dataset.reId); if (!p) return;
    const l = L(p.lugar_id), c = coordsPlan(p);
    const enc = { d: p.d, h: p.h, lugar: { nombre: p.lugar || l?.nombre || txt(p, 'txt'), lat: c?.[0] ?? null, lng: c?.[1] ?? null } };
    let r = REENC.get(p.id);
    if (!r) {
      const nodo = document.createElement('div'); nodo.className = 're-caja';
      r = { nodo, h: p.h, d: p.d, ocupado: false }; REENC.set(p.id, r);
      r.inst = montarReencuentro(nodo, { encuentro: enc, pos: () => ubicacionOn() ? posSigue() : null, alCambiarHora: x => moverEncuentro(p.id, r, x) });
    } else if (!r.ocupado && (r.h !== p.h || r.d !== p.d)) { r.h = p.h; r.d = p.d; r.inst.actualizar({ encuentro: enc }); }
    sitio.replaceWith(r.nodo);
  });
}
async function moverEncuentro(id, r, { d, h }) {
  r.ocupado = true;
  try {
    const w = await escribe('plan', { id, h, d }); if (!w) return { ok: false };
    const env = await Promise.race([w.enviado, new Promise(ok => setTimeout(ok, 8000, false))]);
    if (env === 'fallo') return { ok: false };
    return env === true ? { enCola: false, confirmadoServidor: true } : { enCola: true, confirmadoServidor: false };
  } finally { r.ocupado = false; const q = vivos(E.plan).find(x => x.id === id); if (q) { r.h = q.h; r.d = q.d; } }
}

function hiloHTML(todo) {
  TODO_DIA = todo;
  NUMS = numPines(todo); const rows = filasHilo(todo), hoy = hoyEsDia() === DIA, ahoraMin = min(horaRoma());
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
  return (hoy && ia < 0 ? marca : '') + arriba.join('') + rows.map((r, i) => {
    const extra = (porFila[i] || []).join('') + (i === ia ? marca : ''), pj = i === 0 ? null : rows[i - 1].j, ult = i === rows.length - 1;
    if (r.k === 's') return `<div class="pasox sep"><span class="h">${r.aprox ? '~' : ''}${esc(r.h)}</span>${rielHJ(pj, r, ult)}<div class="cuerpo"><div class="quien-t">${tr('Split up', 'Se separan')}</div><p class="meta">${r.sigue ? tr('Each on your own until the meet-up.', 'Cada quien a lo suyo hasta el reencuentro.') : tr('Each on your own.', 'Cada quien a lo suyo.')}</p>${extra}</div></div>`;
    if (r.k === 'l') {
      const mine = r.q === YO, n = nombre(r.q);
      return `<div class="pasox libre-fila ${r.q}"><span class="h">${r.aprox ? '~' : ''}${r.desde}</span>${rielHJ(pj, r, ult)}<div class="cuerpo"><div class="quien-t">${mine ? tr('You', 'Tú') : esc(n)}</div><div class="hj-libre"><b>${mine ? tr('Free stretch', 'Tramo libre') : tr(`Free stretch for ${n}`, `Tramo libre de ${n}`)}</b><div class="t">${r.aprox ? '~' : ''}${r.desde}–${r.hasta} · ${tr('no vote, no approval', 'sin voto, sin aprobación')}</div>${mine ? `<button type="button" class="liga hj-mas" data-hueco="${r.desde}">${tr('+ add something of your own', '+ agregar algo tuyo')}</button>` : ''}</div>${extra}</div></div>`;
    }
    const p = r.p, j = r.j, sg = todo[r.i + 1], c1 = coordsPlan(p), c2 = sg && coordsPlan(sg);
    const quienT = j ? (r.k === 'r' ? tr('Meet up', 'Se juntan') : tr('Together', 'Juntos')) : nombre(p.quien);
    const dd = durDe(p), meta = [!dd.aprox ? fmtH(dd.min) : APROX_IDS.has(p.id) ? '~' + fmtH(dd.min) + ' ' + tr('approx.', 'aprox.') : '', p.lugar ? esc(p.lugar) : ''].filter(Boolean).join(', ');
    const firme = r.firme, pend = p.propuesta_por;
    const chips = (firme ? `<span class="chip ok res">${LOCK}${tr('Booked', 'Reservado')}</span>` : `<span class="chip flex">${tr('Flexible', 'Flexible')}</span>`) + (!firme && p.boleto_obligatorio ? ` <span class="chip mal">${tr('Ticket needed', 'Falta entrada')}</span>` : '');
    const pendH = pend ? (pend === YO ? `<div><span class="chip flex">${tr(`Waiting for ${nombre(OTRO())}'s vote`, `Esperando el voto de ${nombre(OTRO())}`)}</span></div>` : `<div class="hj-voto"><span class="chip flex">${tr(`${nombre(pend)} suggests it: your vote is missing`, `${nombre(pend)} lo propone: falta tu voto`)}</span><div class="acc"><button type="button" class="prim" data-prop="si" data-id="${esc(p.id)}">${tr('Accept', 'Aceptar')}</button><button type="button" data-prop="no" data-id="${esc(p.id)}">${tr('No', 'No')}</button></div></div>`) : '';
    const tramo = c1 && c2 && (p.quien === sg.quien || p.quien === 'ambos' || sg.quien === 'ambos') ? tramoEntre(c1, c2, CIUDAD[DIA]) : null;
    const tramoH = tramo ? `<div class="tramo"><span>${tramo.modo === 'walking' ? tr(`on foot ~${tramo.min} min approx.`, `a pie ~${tramo.min} min aprox.`) : tr(`taxi ~${tramo.min} min approx., ≈ ${dinero(Math.round(tramo.eur))}`, `taxi ~${tramo.min} min aprox., ≈ ${dinero(Math.round(tramo.eur))}`)}</span><small title="${tr('Estimated from the distance, not a live route', 'Estimado por la distancia, no es una ruta en vivo')}">${tr('estimate', 'estimado')}</small><a class="liga" href="${irDe(c1, c2, tramo.modo)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a></div>` : '';
    const reenc = r.k === 'r' ? `<div class="meta"><b>${esc(p.h)}</b></div>${etaHTML(p, r.i, todo)}${sitioReencuentro(p)}` : '';
    return `<div class="paso ${p.quien}${r.k === 'r' ? ' reenc' : ''}"><span class="h">${esc(p.h)}</span>${rielHJ(pj, r, ult)}<div class="cuerpo">
        <div class="quien-t">${NUMS.has(p.id) ? `<span class="pin-n ${p.quien}" title="${esc(tr(`Pin ${NUMS.get(p.id)} on the map`, `Pin ${NUMS.get(p.id)} en el mapa`))}">${NUMS.get(p.id)}</span>` : ''}${p.quien === YO ? tr('You', 'Tú') : quienT}</div><h3><button type="button" class="hj-nombre" data-ficha="${esc(p.id)}" aria-label="${esc(tr(`Open details for ${txt(p, 'txt')}`, `Ver ficha de ${txt(p, 'txt')}`))}">${esc(txt(p, 'txt'))}</button></h3>${esSlot(p) ? '' : `<button class="liga editar" data-plan="${esc(p.id)}">${tr('Edit', 'Editar')}</button>`}
        ${meta ? `<div class="meta">${meta}</div>` : ''}<div>${chips}</div>${pendH}
        ${p.alerta ? `<div class="al">${esc(p.alerta)}</div>` : ''}${p.nota ? `<div class="meta">${esc(p.nota)}</div>` : ''}${reenc}${tramoH}${extra}
      </div></div>`;
  }).join('');
}

// ---- Búsqueda: un buscador arriba del hilo ----
const BUSQ = { q: '', res: null, n: 0, token: Math.random().toString(36).slice(2) + Date.now().toString(36) };
const HORARIO_TODOS = h => Object.fromEntries(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map(d => [d, h]));
const DEMO_LUGARES = [
  { id: 'demo-roscioli', nombre: 'Roscioli Salumeria con Cucina', s: { en: 'Deli, wine bar and trattoria', es: 'Salumería, vinoteca y trattoria' }, direccion: 'Via dei Giubbonari 21, 00186 Roma', tel: '+39 06 687 5287', web: 'https://salumeriaroscioli.com', google: 4.6, google_n: 12840, precio_nivel: 3, horario: HORARIO_TODOS([['12:30', '15:30'], ['19:30', '23:30']]), lat: 41.8935, lng: 12.4733 },
  { id: 'demo-clemente', nombre: 'Basilica di San Clemente', s: { en: 'Three-level basilica, 8 min on foot', es: 'Basílica de tres niveles, a 8 min a pie' }, direccion: 'Via Labicana 95, 00184 Roma', tel: '+39 06 774 0021', web: 'https://basilicasanclemente.com', google: 4.7, google_n: 21310, precio_nivel: 1, horario: HORARIO_TODOS([['09:00', '12:30'], ['15:00', '18:00']]), lat: 41.8893, lng: 12.4977 },
  { id: 'demo-giolitti', nombre: 'Giolitti', s: { en: 'Historic gelato shop since 1900', es: 'Heladería histórica desde 1900' }, direccion: 'Via degli Uffici del Vicario 40, 00186 Roma', tel: '+39 06 699 1243', web: 'https://giolitti.it', google: 4.3, google_n: 30570, precio_nivel: 1, horario: HORARIO_TODOS([['07:00', '24:00']]), lat: 41.9005, lng: 12.4803 },
];
async function llamarLugares(ruta, cuerpo) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/lugares/${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error('lugares ' + r.status);
  return r.json();
}
async function buscarLugares(q) {
  const n = ++BUSQ.n; BUSQ.q = q;
  if (DEMO && !sb) { const k = normT(q); BUSQ.res = DEMO_LUGARES.filter(x => !k || normT(x.nombre + ' ' + x.s[IDIOMA]).includes(k)).map(x => ({ place_id: x.id, nombre: x.nombre, secundario: x.s[IDIOMA] })); }
  else if (!sb) BUSQ.res = 'error';
  else if (q.trim().length < 2) BUSQ.res = null;
  else { try { const r = await llamarLugares('buscar', { texto: q.trim(), ciudad: CIUDAD[DIA], idioma: IDIOMA, sessionToken: BUSQ.token }); if (n !== BUSQ.n) return; BUSQ.res = r; } catch { if (n !== BUSQ.n) return; BUSQ.res = 'error'; } }
  resultadosHTML();
}
function limpiarBusqueda() { BUSQ.q = ''; BUSQ.res = null; const i = $('#q-hj'); if (i) i.value = ''; resultadosHTML(); }
function resultadosHTML() {
  const ul = $('#res-hj'), inp = $('#q-hj'); if (!ul || !inp) return;
  const r = BUSQ.res;
  ul.hidden = r === null; inp.setAttribute('aria-expanded', String(r !== null));
  if (r === null) { ul.innerHTML = ''; return; }
  ul.innerHTML = r === 'error' ? `<li class="nota" role="presentation">${tr('Search isn\'t available right now. Try again, or add it by hand.', 'La búsqueda no está disponible ahora. Inténtalo otra vez o agrégalo a mano.')}</li>`
    : (r.length ? r.map((x, i) => `<li role="presentation"><button type="button" role="option" data-res="${i}" aria-label="${esc(x.nombre + '. ' + (x.secundario || ''))}"><b>${esc(x.nombre)}</b><span>${esc(x.secundario || '')}</span></button></li>`).join('') : `<li class="nota" role="presentation">${tr('No results.', 'Sin resultados.')}</li>`) + (DEMO && !sb ? `<li class="nota" role="presentation">${tr('Example results', 'Resultados de ejemplo')}</li>` : '');
}
const busquedaHTML = () => `<div class="hj-busca"><label for="q-hj" class="tenue">${tr(`Search a place in ${cc(DIA)}`, `Busca un lugar en ${cc(DIA)}`)}</label><input type="search" id="q-hj" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="res-hj" value="${esc(BUSQ.q)}"><ul class="hj-res" id="res-hj" role="listbox" hidden aria-label="${tr('Results', 'Resultados')}"></ul></div>`;

// ---- Tarjeta (hoja inferior) ----
function fichaDePlan(p) {
  const l = L(p.lugar_id), c = coordsPlan(p);
  return { id: 'plan:' + p.id, nombre: l?.nombre || txt(p, 'txt'), direccion: p.lugar || l?.direccion || null, lat: c?.[0] ?? null, lng: c?.[1] ?? null, horario: l?.horario, google: l?.google ?? null, google_n: l?.google_n ?? null, web: null, tel: null, foto_url: null, resumen: null, cierra: l?.cierra };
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
function horaBase() {
  if (HUECO) return HUECO;
  const lib = filasHilo(TODO_DIA).find(r => r.k === 'l' && r.q === YO); if (lib) return lib.desde;
  const mios = TODO_DIA.filter(p => p.quien === YO || p.quien === 'ambos');
  return mios.length ? hh(Math.min(finMin(mios.at(-1)), 1380)) : '10:00';
}
function abrirHoja(f, p, op) {
  HJ = { f, p: p || vivos(E.plan).find(x => x.d === DIA && f.lat && x.lat === f.lat && x.lng === f.lng) || vivos(E.plan).find(x => x.d === DIA && normT(x.txt) === normT(f.nombre)) || null, asked: false, op, base: horaBase() };
  renderHoja(); document.querySelector('#hoja .hj-cerrar')?.focus();
}
function cerrarHoja() {
  const op = HJ?.op; HJ = null; HUECO = null; renderHoja();
  (op && document.body.contains(op) ? op : $('#q-hj'))?.focus();
}
function renderHoja() {
  let h = $('#hoja'); if (!h) { h = document.createElement('div'); h.id = 'hoja'; document.body.appendChild(h); }
  const app = $('#app');
  if (!HJ) { h.hidden = true; h.innerHTML = ''; if (app) app.inert = false; return; }
  const { f, p } = HJ, ot = nombre(OTRO());
  if (HJ.cargando || HJ.err) { h.hidden = false; if (app) app.inert = true; h.innerHTML = `<button class="hj-fondo" data-hj="cerrar" tabindex="-1" aria-hidden="true"></button><div class="hj-panel" role="dialog" aria-modal="true" aria-label="${esc(f.nombre)}"><button type="button" class="hj-cerrar" data-hj="cerrar">${tr('Close', 'Cerrar')}</button><div class="hj-ficha"><h2>${esc(f.nombre)}</h2><p class="tenue" role="status">${HJ.err ? tr('Couldn\'t load the details. Close and try again.', 'No se pudo cargar la ficha. Cierra y vuelve a intentar.') : tr('Loading…', 'Cargando…')}</p></div></div>`; return; }
  const ht = horaPara(f, HJ.base), firme = p && esFirme(p), enDia = !!p, slot = p && esSlot(p);
  const horaTxt = ht.cerrado ? (ht.dia ? `<span class="cerrado">${tr('Closed that day', 'Cerrado ese día')}</span>` : `<span class="cerrado">${tr(`Closed at ${esc(HJ.base)}, no more openings today`, `Cerrado a las ${esc(HJ.base)}, ya no abre hoy`)}</span>`)
    : ht.desconocido ? `<span class="tenue">${tr('Hours not confirmed', 'Horario sin confirmar')}</span>`
      : ht.movida ? `<span class="cerrado">${tr(`Closed at ${esc(HJ.base)}, opens at ${esc(ht.h)}`, `Cerrado a las ${esc(HJ.base)}, abre a las ${esc(ht.h)}`)}</span> <span class="tenue">(${rngTxt(ht.rng)})</span>`
        : `<span class="abierto">${tr('Open', 'Abierto')} ${rngTxt(ht.rng)}</span>`;
  const url = f.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.lat ? f.lat + ',' + f.lng : f.nombre + ' ' + (f.direccion || cc(DIA)))}`;
  const reservaUrl = f.web || url;
  let A = '';
  if (enDia) A += `<button type="button" disabled>${p.quien === 'ambos' ? tr('Already in the day', 'Ya está en el día') : tr(`In your day, ${esc(p.h)}`, `En tu día, ${esc(p.h)}`)}</button>`;
  else if (ht.cerrado) A += `<button type="button" disabled>${tr('Closed, can\'t add', 'Cerrado, no se puede agregar')}</button>`;
  else A += `<button type="button" class="prim" data-hj="agregar">${ht.movida ? tr(`Add to the day, opens at ${esc(ht.h)}`, `Agregar al día, abre a las ${esc(ht.h)}`) : tr(`Add to the day at ${esc(ht.h)}`, `Agregar al día a las ${esc(ht.h)}`)}</button>`;
  if (p?.propuesta_por === YO) A += `<button type="button" disabled>${tr(`Waiting for ${ot}'s vote`, `Esperando el voto de ${ot}`)}</button>`;
  else if (!(p && (p.quien === 'ambos' || slot)) && !(!p && ht.cerrado)) A += `<button type="button" data-hj="proponer">${tr(`Suggest to ${ot}`, `Proponer a ${ot}`)}</button>`;
  if (firme) A += `<button type="button" disabled>${LOCK} ${tr('Booked', 'Reservado')}</button>`;
  else if (HJ.asked) A += `<div class="hj-pregunta" role="group" aria-label="${tr('Book', 'Reservar')}">${tr('The booking opened in another tab.', 'La reserva se abrió en otra pestaña.')}<br><b>${tr('Did you book?', '¿Ya reservaste?')}</b><div class="acc"><button type="button" class="prim" data-hj="siR">${tr('Yes, I booked', 'Sí, ya reservé')}</button><button type="button" data-hj="noR">${tr('Not yet', 'Todavía no')}</button></div></div>`;
  else A += `<a class="boton hj-reservar" data-hj="reservar" href="${esc(urlHttp(reservaUrl) || '#')}" target="_blank" rel="noopener">${tr('Book', 'Reservar')}</a>`;
  A += `<a class="boton mapas" href="${esc(urlHttp(url) || '#')}" target="_blank" rel="noopener" aria-label="${esc(tr('Open in Maps', 'Abrir en Maps') + ': ' + f.nombre)}">${tr('Open in Maps', 'Abrir en Maps')}</a>`;
  const web = f.web ? (() => { try { return new URL(f.web).hostname.replace(/^www\./, ''); } catch { return f.web; } })() : '';
  const fm = n => (+n).toLocaleString(LOC());
  const precio = f.precio_nivel ? '€'.repeat(f.precio_nivel) : '';
  h.hidden = false; if (app) app.inert = true;
  h.innerHTML = `<button class="hj-fondo" data-hj="cerrar" tabindex="-1" aria-hidden="true"></button><div class="hj-panel" role="dialog" aria-modal="true" aria-label="${esc(f.nombre)}"><button type="button" class="hj-cerrar" data-hj="cerrar">${tr('Close', 'Cerrar')}</button>
    ${f.foto_url ? `<div class="hj-foto"><img src="${esc(f.foto_url)}" alt="${esc(f.nombre)}" loading="lazy"><small>${tr('Photo', 'Foto')}: ${esc(f.foto_credito || 'Google')}</small></div>` : `<div class="hj-foto sin"><small>${tr('No photo', 'Sin foto')}</small></div>`}
    <div class="hj-ficha"><h2>${esc(f.nombre)}</h2>${f.resumen ? `<div class="tipo">${esc(f.resumen)}</div>` : ''}
    ${f.google && f.fuente !== 'osm' ? `<div class="rat"><b>★ ${(+f.google).toLocaleString(LOC(), { minimumFractionDigits: 1 })}</b>${f.google_n ? ` · ${tr(`${fm(f.google_n)} reviews`, `${fm(f.google_n)} reseñas`)}` : ''}${precio ? ' · ' + precio : ''}</div>` : ''}
    <dl>${f.direccion ? `<dt>${tr('Address', 'Dirección')}</dt><dd>${esc(f.direccion)}</dd>` : ''}<dt>${tr('Hours', 'Horario')} · ${dowl(DIA)} ${DIA}</dt><dd>${horaTxt}</dd>${f.tel ? `<dt>${tr('Phone', 'Teléfono')}</dt><dd><a href="tel:${esc(String(f.tel).replace(/ /g, ''))}">${esc(f.tel)}</a></dd>` : ''}${web ? `<dt>${tr('Website', 'Sitio web')}</dt><dd><a href="${esc(urlHttp(f.web))}" target="_blank" rel="noopener">${esc(web)}</a></dd>` : ''}</dl>
    <div class="hj-acciones">${A}</div></div></div>`;
}
function filaNueva(extra = {}) {
  const f = HJ.f, ht = horaPara(f, HJ.base);
  return { d: DIA, h: ht.h || HJ.base, quien: YO, txt: f.nombre, lugar: f.direccion || null, lat: f.lat ?? null, lng: f.lng ?? null, dur_min: recoPorNombre(f.nombre)?.dur_min || null, ...extra }; // sin duración inventada (P17): sin dato, queda vacío y el hilo la estima como «aprox.»
}
async function accionHoja(a) {
  if (!HJ) return; const { f, p } = HJ;
  if (a === 'cerrar') return cerrarHoja();
  if (a === 'reservar') { HJ.asked = true; renderHoja(); document.querySelector('#hoja [data-hj="siR"]')?.focus(); return; }
  if (a === 'noR') { HJ.asked = false; renderHoja(); return; }
  if (a === 'siR' && p && esSlot(p)) { const s = E.slots.find(x => 's-' + x.id === p.id); cerrarHoja(); if (s) formReserva(s); return; }
  let r;
  if (a === 'agregar') { r = await escribe('plan', filaNueva()); if (r) { const id = r[0]?.id; cerrarHoja(); limpiarBusqueda(); toast(tr(`Added ${f.nombre} to ${diaMes(DIA)}.`, `Se agregó ${f.nombre} al ${diaMes(DIA)}.`), id ? () => borrarSuave('plan', id) : null); } return; }
  if (a === 'proponer') {
    r = p ? await escribe('plan', { id: p.id, propuesta_por: YO }) : await escribe('plan', filaNueva({ propuesta_por: YO }));
    if (r) { cerrarHoja(); limpiarBusqueda(); toast(tr(`Suggested to ${nombre(OTRO())}. They\'ll see it in the thread.`, `Se lo propusiste a ${nombre(OTRO())}. Lo verá en el hilo.`)); } return;
  }
  if (a === 'siR') {
    r = p ? await escribe('plan', { id: p.id, reservado: 'sí' }) : await escribe('plan', filaNueva({ reservado: 'sí' }));
    if (r) { cerrarHoja(); limpiarBusqueda(); toast(tr(`Marked as booked. ${nombre(OTRO())} can see it.`, `Marcado como reservado. ${nombre(OTRO())} lo ve.`)); }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hj]'); if (!b || !$('#hoja')?.contains(b)) return;
  if (b.dataset.hj === 'reservar') { setTimeout(() => accionHoja('reservar'), 0); return; }
  e.preventDefault(); accionHoja(b.dataset.hj);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (HJ) { e.preventDefault(); cerrarHoja(); } else if (BUSQ.res !== null && document.activeElement?.id === 'q-hj') { BUSQ.res = null; resultadosHTML(); }
});
async function abrirResultado(x, op) {
  if (DEMO && !sb) { const d = DEMO_LUGARES.find(y => y.id === x.place_id); abrirHoja({ ...d, id: 'g:' + d.id, resumen: d.s[IDIOMA], maps_url: null, foto_url: null }, null, op); return; }
  HJ = { f: { nombre: x.nombre, direccion: x.secundario }, p: null, cargando: true, op }; renderHoja(); document.querySelector('#hoja .hj-cerrar')?.focus();
  try {
    const f = await llamarLugares('ficha', { place_id: x.place_id, d: DIA, sessionToken: BUSQ.token, idioma: IDIOMA });
    BUSQ.token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    // Sin llave de Google la ficha de un id de Google responde disponible:false: se muestra lo que ya se sabe (nombre,
    // dirección y la liga pública de Maps), sin error. Las fichas OSM traen campos null y sin calificación.
    if (!HJ) return; abrirHoja(f?.disponible === false ? { nombre: x.nombre, direccion: x.secundario, fuente: 'osm' } : f, null, op);
  } catch { if (HJ) { HJ.cargando = false; HJ.err = true; renderHoja(); } }
}
function ligarHilo(enfoque) {
  const dia = $('#dia'); if (!dia) return;
  const inp = $('#q-hj'); if (enfoque) inp.focus();
  inp.oninput = () => { clearTimeout(inp._k); inp._k = setTimeout(() => buscarLugares(inp.value), 250); };
  inp.onfocus = () => { if (BUSQ.res === null && DEMO && !sb) buscarLugares(inp.value); };
  resultadosHTML();
  $('#res-hj').onclick = e => { const b = e.target.closest('[data-res]'); if (b && Array.isArray(BUSQ.res)) abrirResultado(BUSQ.res[+b.dataset.res], b); };
  dia.querySelectorAll('[data-ficha]').forEach(b => b.onclick = () => { const p = TODO_DIA.find(x => String(x.id) === b.dataset.ficha); if (p) abrirHoja(fichaDePlan(p), p, b); });
  dia.querySelectorAll('[data-hueco]').forEach(b => b.onclick = () => { HUECO = b.dataset.hueco; inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (BUSQ.res === null && DEMO && !sb) buscarLugares(inp.value); });
  montarReencuentros(dia);
  dia.querySelectorAll('[data-prop]').forEach(b => b.onclick = async () => {
    if (b.dataset.prop === 'si') { if (await escribe('plan', { id: b.dataset.id, quien: 'ambos', propuesta_por: null })) toast(tr('Added for both of you.', 'Agregado para los dos.')); }
    else { await borrarSuave('plan', b.dataset.id); toast(tr('Dismissed.', 'Descartado.')); }
  });
}
const fmtH = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}` : `${m} min`;
// P12: con «Mi ubicación» apagado no se lee el GPS ni se comparte nada; se avisa dónde prenderlo.
function ubicacionPrendida() {
  if (E.perfil.find(p => p.rol === YO)?.respuestas?.conecta?.ubicacion) return true;
  alerta(tr('“My location” is off, so nothing was shared. Turn it on in More and try again.', '«Mi ubicación» está apagado, así que no se compartió nada. Préndelo en Más y vuelve a intentar.')); return false;
}
function gps() {
  if (!navigator.geolocation) return alerta(tr('Your browser can\'t get your location.', 'Tu navegador no puede obtener tu ubicación.'));
  if (!ubicacionPrendida()) return;
  // capturada_en = la hora de la LECTURA del GPS (no la de envío): el servidor rechaza lecturas viejas o del futuro.
  navigator.geolocation.getCurrentPosition(p => Number.isFinite(p.timestamp) && escribe('posiciones', { rol: YO, lat: p.coords.latitude, lng: p.coords.longitude, precision_m: Math.round(p.coords.accuracy), fuente: 'app', capturada_en: new Date(p.timestamp).toISOString() }, 'rol'),
    e => alerta(tr('Couldn\'t get your location: ', 'No se pudo obtener tu ubicación: ') + e.message), { enableHighAccuracy: true, timeout: 15000 });
}

// Etiquetas del mapa en el idioma de la interfaz (name:es / name:en de OpenStreetMap; si falta, el nombre local).
function etiquetasMapa() {
  if (!mapa?.isStyleLoaded?.()) return;
  for (const l of mapa.getStyle().layers || []) if (l.type === 'symbol' && l.layout?.['text-field']) { try { mapa.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:' + IDIOMA], ['get', 'name_int'], ['get', 'name']]); } catch { } }
}
function pMapa(todo) {
  if (!window.maplibregl) return;
  if (!mapa) {
    mapa = new maplibregl.Map({ container: 'mapa', style: 'https://tiles.openfreemap.org/styles/positron', center: [12.4769, 41.8986], zoom: 12.5, cooperativeGestures: true, attributionControl: { compact: true },
      locale: IDIOMA === 'es' ? { 'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para hacer zoom en el mapa', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para hacer zoom en el mapa', 'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa' } : {} });
    mapa.on('load', () => { etiquetasMapa(); document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); mapa.addSource('r', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); mapa.addLayer({ id: 'r', type: 'line', source: 'r', paint: { 'line-color': ['get', 'c'], 'line-width': 3, 'line-dasharray': [2, 1] } }); pMapa(todo); });
    return;
  }
  marcas.forEach(m => m.remove()); marcas = [];
  const col = { lau: '#0f8b8d', osv: '#ff5fa2', ambos: '#f2c230' }; const pts = [];
  const nums = numPines(todo); // el mismo número en el pin y en la lista (P8): solo cuentan los pasos con coordenadas
  todo.forEach(p => {
    const l = L(p.lugar_id); const lat = p.lat || l?.lat, lng = p.lng || l?.lng; if (!lat) return;
    pts.push([lng, lat, p.quien]);
    const el = document.createElement('div'); el.className = 'pin'; el.style.background = col[p.quien]; el.textContent = nums.get(p.id);
    marcas.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).setPopup(new maplibregl.Popup({ offset: 14 }).setText(`${p.h} ${txt(p, 'txt')}`)).addTo(mapa));
  });
  for (const po of E.posiciones) {
    if (!po.lat || !reciente(po)) continue; const el = document.createElement('div'); el.className = 'pin me'; el.style.background = col[po.rol];
    const hace = Math.round((Date.now() - new Date(po.t)) / 60000);
    marcas.push(new maplibregl.Marker({ element: el }).setLngLat([po.lng, po.lat]).setPopup(new maplibregl.Popup({ offset: 10 }).setText(tr(`${nombre(po.rol)}${po.etiqueta ? ' · ' + po.etiqueta : ''} · ${hace < 60 ? hace + ' min' : Math.round(hace / 60) + ' h'} ago`, `${nombre(po.rol)}${po.etiqueta ? ' · ' + po.etiqueta : ''} · hace ${hace < 60 ? hace + ' min' : Math.round(hace / 60) + ' h'}`))).addTo(mapa));
  }
  const lineas = ['lau', 'osv'].map(r => ({ type: 'Feature', properties: { c: { lau: '#0a6e70', osv: '#c2186b' }[r] }, geometry: { type: 'LineString', coordinates: pts.filter(p => p[2] === r || p[2] === 'ambos').map(p => [p[0], p[1]]) } }));
  mapa.getSource('r')?.setData({ type: 'FeatureCollection', features: lineas });
  if (pts.length) { const b = new maplibregl.LngLatBounds(); pts.forEach(p => b.extend([p[0], p[1]])); mapa.fitBounds(b, { padding: 40, maxZoom: 15, duration: 0 }); }
}

// Pendientes: cada fila dice qué hacer y lo hace
const VERBO = () => ({
  noche_sin_hotel: [tr('Find hotel', 'Buscar hotel'), 'hotel'], traslado_falta: [tr('Add transfer', 'Agregar traslado'), 'tras'], traslado_sin_boleto: [tr('Add ticket', 'Agregar boleto'), 'tras'],
  entrada_sin_reserva: [tr('Mark booked', 'Marcar reservado'), 'plan'], ancla_sin_decidir: [tr('Vote', 'Votar'), 'comer'], ancla_sin_reserva: [tr('Add booking', 'Agregar reserva'), 'comer'],
  cerrado: [tr('Change', 'Cambiar'), 'dia'], doble_comida: [tr('Fix', 'Arreglar'), 'comer'], lau_vacio: [tr('Plan', 'Planear'), 'dia'], reencuentro: [tr('See the day', 'Ver el día'), 'dia'],
  trampa: [tr('Change', 'Cambiar'), 'comer'], ficha_sin_fuente: [tr('Review', 'Revisar'), 'comer'], ficha_vieja: [tr('Review', 'Revisar'), 'comer'], tanque: [tr('View', 'Ver'), 'comer'],
  pago_sin_clasificar: [tr('Split it', 'Repartir'), 'gastos'], mascota: [tr('Assign', 'Asignar'), 'mascota'], sin_respiro: [tr('See the day', 'Ver el día'), 'dia'],
  horario_desconocido: [tr('Check hours', 'Revisar horario'), 'comer'], candidata_cerrada: [tr('Vote', 'Votar'), 'comer'],
});
// «Falta hotel en X»: dos botones, buscar o decir que ya está reservado (sin teclear nada).
const botonesHotel = (d, c) => `<span class="acc-hotel"><button type="button" class="prim" data-a="hotel" data-d="${esc(d ?? '')}" data-c="${esc(c)}">${tr('Find hotel', 'Buscar hotel')}</button><button type="button" data-a="hotel-ya" data-d="${esc(d ?? '')}" data-c="${esc(c)}">${tr('I already booked', 'Ya reservé')}</button></span>`;
function fHall(h) {
  const [v, a] = h.accion === 'hecho' ? [tr('Done', 'Listo'), 'hecho'] : VERBO()[h.regla] || [tr('View', 'Ver'), 'dia'];
  const tuyo = h.txt.includes(nombre(YO));
  if (h.regla === 'noche_sin_hotel') return `<div class="hall fila hotel-fila"><span class="s ${sevYo(h.sev)}"></span><span class="x">${tuyo ? `<span class="chip tuyo">${tr('Your turn', 'Te toca')}</span> ` : ''}${esc(aTi(h))}${h.d ? `<small>${diaLargo(h.d)} · ${cc(h.d)}</small>` : ''}${botonesHotel(h.d, h.ciudad || CIUDAD_NOCHE[h.d] || '')}</span></div>`;
  return `<button class="hall fila" data-a="${esc(a)}" data-d="${esc(h.d ?? '')}" data-id="${esc(h.evidencia?.id || '')}" data-c="${esc(h.ciudad || CIUDAD_NOCHE[h.d] || '')}"><span class="s ${sevYo(h.sev)}"></span><span class="x">${tuyo ? `<span class="chip tuyo">${tr('Your turn', 'Te toca')}</span> ` : ''}${esc(aTi(h))}${h.d ? `<small>${diaLargo(h.d)} · ${cc(h.d)}</small>` : ''}</span><span class="verbo">${v}</span></button>`;
}
function agrupar(hs) {
  const out = [], porRegla = {};
  for (const h of hs) (porRegla[h.regla] = porRegla[h.regla] || []).push(h);
  for (const [regla, xs] of Object.entries(porRegla)) {
    if (regla === 'noche_sin_hotel') {
      const porCiudad = {};
      for (const h of xs) (porCiudad[CIUDAD_NOCHE[h.d]] = porCiudad[CIUDAD_NOCHE[h.d]] || []).push(h.d);
      const cs = Object.entries(porCiudad);
      cs.slice(0, 1).forEach(([c, ds]) => out.push({ ...xs[0], d: ds[0], ciudad: c, txt: tr(`No hotel in ${ciu(c)}, ${diaMes(ds[0])} to ${ds[ds.length - 1] + 1}`, `Sin hotel en ${ciu(c)}, del ${ds[0]} al ${diaMes(ds[ds.length - 1] + 1)}`) }));
      if (cs.length > 1) out.push({ ...xs[0], d: cs[1][1][0], ciudad: cs[1][0], txt: tr(`No hotels in ${cs.slice(1).map(([c]) => ciu(c)).join(', ')}`, `Sin hoteles en ${cs.slice(1).map(([c]) => ciu(c)).join(', ')}`) });
    } else if (regla === 'lau_vacio' && xs.length > 2) {
      out.push({ ...xs[0], txt: tr(`${nombre('lau')} has ${xs.length} days with nothing planned`, `${nombre('lau')} tiene ${xs.length} días con horas sin plan`) });
    } else if (regla === 'sin_respiro' && xs.length > 2) {
      out.push({ ...xs[0], txt: tr(`${xs.length} days with too much planned`, `${xs.length} días demasiado llenos`) });
    } else if (regla === 'horario_desconocido' && xs.length > 1) {
      out.push({ ...xs[0], d: null, txt: tr(`${xs.length} places with no opening hours on file`, `${xs.length} lugares sin horario guardado`) });
    } else if (/^ficha_/.test(regla) && xs.length > 1) {
      out.push({ ...xs[0], d: null, txt: tr(`${xs.length} places with no verified source`, `${xs.length} lugares sin fuente verificada`) });
    } else out.push(...xs);
  }
  return out;
}
function pFalta() {
  const sug = E.sugerencias.filter(s => s.estado === 'nueva');
  const A = agrupar(H), r = { ...resumen(H), rojos: A.filter(h => h.sev === 'rojo').length };
  const primero = A.find(h => h.sev === 'rojo' && h.txt.includes(nombre(YO))) || A.find(h => h.sev === 'rojo');
  const resto = A.filter(h => h !== primero);
  const urgTodos = resto.filter(h => h.sev === 'rojo'), pronto = resto.filter(h => h.sev === 'ambar'), rev = resto.filter(h => h.sev === 'info');
  // Urgentes por tipo: un solo renglón por grupo, que abre el primero.
  const lau = YO === 'lau';
  // «N pendientes, M con plan» (P11): con plan = ya tiene responsable y fecha (una tarea con dueño y fecha); un toque muestra quién y cuándo.
  const quienTxt = q => q === 'ambos' ? tr('Both', 'Los dos') : q === YO ? tr('You', 'Tú') : esc(nombre(q));
  const pend = A.filter(h => h.sev === 'rojo' || h.sev === 'ambar'), conP = pend.map(h => ({ h, t: h.regla === 'tarea' ? vivos(E.tareas).find(x => x.id === h.evidencia?.id && x.dueno && x.fecha) : null })).filter(x => x.t);
  const TIPOS = [['hotel', ['noche_sin_hotel'], n => tr(`Hotels missing: ${n}`, `Hoteles que faltan: ${n}`), () => new Set(H.filter(h => h.regla === 'noche_sin_hotel').map(h => CIUDAD_NOCHE[h.d])).size],
    ['tras', ['traslado_falta', 'traslado_sin_boleto'], n => tr(`Transfers: ${n}`, `Traslados: ${n}`), () => H.filter(h => ['traslado_falta', 'traslado_sin_boleto'].includes(h.regla) && h.sev === 'rojo').length],
    ['voto', ['ancla_sin_decidir', 'candidata_cerrada'], n => tr(`Votes: ${n}`, `Votos: ${n}`), () => H.filter(h => ['ancla_sin_decidir', 'candidata_cerrada'].includes(h.regla) && h.sev === 'rojo').length]];
  const grupos = [], urg = [];
  for (const h of urgTodos) { const g = TIPOS.find(t => t[1].includes(h.regla)); if (!g) urg.push(h); else if (!grupos.find(x => x.g === g)) grupos.push({ g, h }); }
  const fGrupo = ({ g, h }) => { const n = Math.max(1, g[3]() - (primero && g[1].includes(primero.regla) ? 1 : 0)), [v, a] = VERBO()[h.regla] || [tr('View', 'Ver'), 'dia'];
    if (a === 'hotel') return `<div class="hall fila grupo-fila hotel-fila"><span class="s ${sevYo(h.sev)}"></span><span class="x">${esc(g[2](n))}${botonesHotel(h.d, h.ciudad || CIUDAD_NOCHE[h.d] || '')}</span></div>`;
    return `<button class="hall fila grupo-fila" data-a="${a}" data-d="${h.d || ''}" data-id="${esc(h.evidencia?.id || '')}" data-c="${esc(h.ciudad || CIUDAD_NOCHE[h.d] || '')}"><span class="s ${sevYo(h.sev)}"></span><span class="x">${esc(g[2](n))}</span><span class="verbo">${v}</span></button>`; };
  const lista = (xs, n = 5) => xs.slice(0, n).map(fHall).join('') + (xs.length > n ? `<details class="mas-filas"><summary>${tr(`See ${xs.length - n} more`, `Ver ${xs.length - n} más`)}</summary>${xs.slice(n).map(fHall).join('')}</details>` : '');
  $('#t-falta').innerHTML = `<h2>${tr('To do', 'Pendientes')}</h2>
    <details class="avance avance-det"><summary>${tr(`${pend.length} pending, ${conP.length} with a plan`, `${pend.length} ${pend.length === 1 ? 'pendiente' : 'pendientes'}, ${conP.length} con plan`)}</summary>
      <ul class="avance-lista">${conP.map(({ t }) => `<li><b>${esc(txt(t, 'txt'))}</b> · ${quienTxt(t.dueno)} · ${esc(fechaTxt(t.fecha))}</li>`).join('')}${pend.length > conP.length ? `<li class="tenue">${tr(`${pend.length - conP.length} with no owner or date yet.`, `${pend.length - conP.length} sin responsable ni fecha todavía.`)}</li>` : ''}</ul>
      <p>${tr(`${r.rojos} ${lau ? 'to plan' : 'urgent'}, ${r.reservar} to book, ${r.decidir} to decide.`, `${r.rojos} ${lau ? 'por planear' : 'urgentes'}, ${r.reservar} por reservar, ${r.decidir} por decidir.`)}</p></details>
    ${primero ? `<div class="siguiente grande"><div class="x"><small>${tr('First up', 'Lo primero')}</small><b>${esc(aTi(primero))}</b></div>${primero.regla === 'noche_sin_hotel' ? botonesHotel(primero.d, primero.ciudad || CIUDAD_NOCHE[primero.d] || '') : fHall(primero).replace('class="hall fila"', 'class="prim solo-verbo"')}</div>` : `<p class="vacio">${tr('No urgent items.', 'No hay pendientes urgentes.')}</p>`}
    ${grupos.length || urg.length ? `<p class="grupo">${lau ? tr('To plan', 'Para planear') : tr('Urgent', 'Urgente')}</p>${grupos.map(fGrupo).join('')}${lista(urg)}` : ''}
    ${pronto.length ? `<p class="grupo">${tr('Soon', 'Pronto')}</p>${lista(pronto)}` : ''}
    ${rev.length || sug.length ? `<details class="mas-filas"><summary>${tr('To check, and suggestions', 'Por revisar, y sugerencias')} (${rev.length + sug.length})</summary>${rev.map(fHall).join('')}
      ${sug.map(s => `<div class="hall"><span class="s info"></span><div class="x">${esc(txt(s, 'txt'))}<small>${tr('Assistant suggestion', 'Sugerencia del asistente')}</small></div><button data-sug="${esc(s.id)}" data-a2="tarea">${tr('Add', 'Agregar')}</button><button data-sug="${esc(s.id)}" data-a2="descartada">${tr('Dismiss', 'Descartar')}</button></div>`).join('')}</details>` : ''}`;
  $('#t-falta').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const { a, d, id, c } = b.dataset;
    if (a === 'hotel') buscarHotel({ ciudad: c, desde: d });
    else if (a === 'hotel-ya') buscarHotel({ ciudad: c, desde: d }, 'ya');
    else if (a === 'plan' && id) formPlan(E.plan.find(p => p.id === id));
    else if (a === 'tras') formTraslado(id ? E.traslados.find(t => t.id === id) : {});
    else if (a === 'mascota') { const h = H.find(x => x.regla === 'mascota'); formTarea({ txt: tr(`Arrange care for ${h.mascota}`, `Encontrar quién cuide a ${h.mascota}`), dueno: h.dueno, fecha: VIAJE.inicio ? new Date(fecha(PRIMERO()) - 13 * 864e5).toISOString().slice(0, 10) : null }); }
    else if (a === 'hecho') { escribe('tareas', { id, hecho: true }); toast(tr('Done.', 'Listo.')); }
    else if (a && ['dia', 'comer', 'gastos'].includes(a)) { if (d) DIA = +d; TAB = a; pintar(); scrollTo(0, 0); }
    if (b.dataset.sug) { const s = E.sugerencias.find(x => x.id === b.dataset.sug); if (b.dataset.a2 === 'tarea') await escribe('tareas', { txt: s.txt, dueno: 'ambos', origen: 'asistente' }); escribe('sugerencias', { id: s.id, estado: b.dataset.a2 }); }
  };
}

// Comer: votos de las comidas grandes y «¿dónde comemos ahora?»
let AHORA_ABIERTO = false;
// Lo que cada quien prefiere evitar, según su perfil
const evitaTanque = rol => { const r = E.perfil.find(p => p.rol === rol)?.respuestas || {}; return /seafood/i.test(r.op_evito || '') || /Vegetarian|Vegan|No seafood/.test(r.op_comida || ''); };
let VER_OCULTOS = false;
function pComer() {
  const turno = turnoEmpate(E.slots);
  const aceptadas = reglasVotoAceptadas(E.acuerdos);
  const ORD = ['desayuno', 'comida', 'aperitivo', 'cena'];
  const dia = E.slots.filter(s => s.d === DIA).sort((a, b) => ORD.indexOf(a.momento) - ORD.indexOf(b.momento));
  const enCiudad = vivos(E.lugares).filter(l => l.tipo !== 'actividad' && l.veredicto !== 'TRAMPA' && l.ciudad && String(CIUDAD[DIA] || '').startsWith(l.ciudad.slice(0, 4)));
  const quienEvita = ['osv', 'lau'].filter(evitaTanque);
  const ocultos = quienEvita.length ? enCiudad.filter(l => l.tanque) : [];
  const listaV = VER_OCULTOS ? enCiudad : enCiudad.filter(l => !ocultos.includes(l));
  const centro = miPos() ? [miPos().lat, miPos().lng] : (COORD[CIUDAD[DIA]] || [0, 0]);
  // R2: comer con evidencia (plato para cada quien, pecera, horario con fuente, aval), en orden estable.
  const rc = opcionesComida({ lugares: vivos(E.lugares), evidencias: E.evidencias || [], d: DIA, ciudad: CIUDAD[DIA], pos: hoyEsDia() === DIA && miPos() ? { lat: miPos().lat, lng: miPos().lng } : null });
  const hAhora = horaRoma();
  const cerca = enCiudad.filter(l => l.lat && !l.tanque && abre(l, DIA, hAhora) !== false).map(l => ({ l, m: distM(centro, [l.lat, l.lng]) })).sort((a, b) => a.m - b.m).slice(0, 6);
  $('#t-comer').innerHTML = `<h2>${tr(`Where to eat on ${diaMes(DIA)}`, `Dónde comer el ${diaMes(DIA)}`)}</h2>
    <button class="prim ancho" id="b-ahora">${tr('Where do we eat now?', '¿Dónde comemos ahorita?')}</button>
    <div id="ahora" ${AHORA_ABIERTO ? '' : 'hidden'}>${cerca.length ? cerca.map(({ l, m }) => `<div class="cerca"><div class="x"><b>${esc(l.nombre)}</b><small>${m < 1500 ? Math.round(m / 80) + tr(' min on foot', ' min a pie') : (m / 1000).toFixed(1) + ' km'}${l.ella ? tr(' · for ', ' · para ') + nombre('lau') + ': ' + esc(l.ella) : ''}${l.el ? tr(' · for ', ' · para ') + nombre('osv') + ': ' + esc(l.el) : ''}</small></div><a class="boton" href="${irA(l.lat, l.lng)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a></div>`).join('') : `<p class="vacio">${tr('Nothing on the list is open right now. Ask the assistant.', 'Nada de la lista está abierto ahorita. Pregúntale al asistente.')}</p>`}</div>
    ${comerHTML(rc, { nombres: { osv: nombre('osv'), lau: nombre('lau') }, hoy: hoyEsDia() === DIA })}
    <p class="nota-reglas">${aceptadas ? tr(`If you both like a place (♥), it's chosen. A ✕ from either of you rules it out; you both count the same. If it's a tie, this time ${turno === YO ? 'you decide' : nombre(turno) + ' decides'}.`, `Si a los dos les gusta un lugar (♥), queda elegido. Una ✕ de cualquiera de los dos lo descarta; los dos cuentan igual. Si hay empate, esta vez ${turno === YO ? 'decides tú' : 'decide ' + nombre(turno)}.`) : tr('Proposed voting rules. You can compare preferences now. Both of you must accept the rules in More → Agreements before choosing by vote.', 'Reglas de voto propuestas. Ya pueden comparar preferencias. Para elegir por votación, ambos deben aceptar las reglas en Más → Acuerdos.')}</p>
    ${dia.map(s => fSlot(s, turno, aceptadas)).join('') || `<p class="vacio">${tr('No meals for this day yet.', 'Todavía no hay comidas para este día.')}</p>`}
    <details class="mas-filas"><summary>${tr('All places in', 'Todos los lugares en')} ${cc(DIA)} (${listaV.length})</summary>${ocultos.length ? `<p class="tenue">${VER_OCULTOS ? tr('Showing all.', 'Mostrando todos.') : tr(`We hid ${ocultos.length} with seafood tanks because ${quienEvita.map(r => r === YO ? 'you' : nombre(r)).join(' and ')} asked to avoid them in ${quienEvita.length > 1 ? 'your profiles' : quienEvita[0] === YO ? 'your profile' : 'their profile'}.`, `Escondimos ${ocultos.length} con peceras de mariscos porque ${quienEvita.map(r => r === YO ? 'tú' : nombre(r)).join(' y ')} ${quienEvita.length > 1 ? 'pidieron' : quienEvita[0] === YO ? 'pediste' : 'pidió'} evitarlas en ${quienEvita.length > 1 ? 'sus perfiles' : quienEvita[0] === YO ? 'tu perfil' : 'su perfil'}.`)} <button type="button" class="liga" data-acc="ocultos">${VER_OCULTOS ? tr('Hide them', 'Ocultarlos') : tr('Show them', 'Mostrarlos')}</button></p>` : ''}${listaV.sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (b.google || 0) - (a.google || 0)).map(fFicha).join('') || `<p class="vacio">${tr('No places listed for this city yet.', 'Todavía no hay lugares en la lista de esta ciudad.')}</p>`}</details>`;
  $('#t-comer').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const { slot, lugar, v, acc } = b.dataset;
    if (acc === 'ocultos') { VER_OCULTOS = !VER_OCULTOS; pintar(); $('#t-comer details.mas-filas').open = true; return; }
    if (b.id === 'b-ahora') { AHORA_ABIERTO = !AHORA_ABIERTO; pintar(); return; }
    if (v) {
      if (!puedeCambiarVoto(ENV(), slot, YO)) return; // ya enviaste: el voto ya no se cambia (el servidor también lo impide)
      const ronda = rondaSlot(slot);
      const ya = VOT().find(x => x.slot_id === slot && x.lugar_id === lugar && x.rol === YO);
      const quitar = () => borra('votos', { slot_id: slot, lugar_id: lugar, rol: YO, ronda });
      if (ya && ya.valor === v) return quitar();
      await escribe('votos', { slot_id: slot, lugar_id: lugar, rol: YO, valor: v, ronda }, 'slot_id,lugar_id,rol,ronda');
      if (v === 'veto') toast(tr(`You ruled out ${L(lugar)?.nombre || 'that place'} for both of you.`, `Descartaste ${L(lugar)?.nombre || 'ese lugar'} para los dos.`), quitar);
    }
    if (acc === 'enviar') {
      if (!puedeEnviarVoto(VOT(), ENV(), slot, YO)) return toast(tr('Vote on at least one option first.', 'Primero vota al menos una opción.'));
      b.disabled = true; // un solo envío; si falla, la pantalla se vuelve a pintar con el botón
      // envío = INSERT simple (una vez por ronda); si ya estaba (reintento tras perder la respuesta), el 23505 cuenta como hecho
      const res = await escribe('votos_enviados', { slot_id: slot, rol: YO, ronda: rondaSlot(slot) }, 'slot_id,rol,ronda', { insertar: true });
      guardado(res, tr('Vote sent.', 'Voto enviado.')); if (!res) pintar();
    }
    // Decidir, reservar y reabrir: SOLO por RPC (el servidor valida votos, reglas aceptadas y turno). Un resultado propuesto
    // (reglas sin aceptar por los dos) no se puede elegir: el botón ni aparece.
    if (acc === 'elegir' && (!E.slots.find(s => s.id === slot)?.ancla || reglasVotoAceptadas(E.acuerdos))) {
      // Decidir pide la papeleta propia enviada en esta ronda (también en un respaldo): si falta, se envía antes, en la misma cola.
      const ronda = rondaSlot(slot);
      if (!(E.votos_enviados || []).some(x => x.slot_id === slot && x.rol === YO && rondaDe(x) === ronda)) await escribe('votos_enviados', { slot_id: slot, rol: YO, ronda }, 'slot_id,rol,ronda', { insertar: true });
      const r = await rpcCola('elegir_slot', { p_slot: slot, p_lugar: lugar }, () => poner('slots', { ...E.slots.find(s => s.id === slot), estado: 'elegido', elegido: lugar, decidido_por: b.dataset.por || null }));
      guardado(r, tr('Chosen.', 'Elegido.'));
    }
    if (acc === 'reservar') formReserva(E.slots.find(s => s.id === slot));
    if (acc === 'desbloquear') { const s = E.slots.find(x => x.id === slot); const r = await rpcCola('reabrir_slot', { p_slot: slot, p_quiero: true }, () => poner('slots', { ...s, desbloqueo: { ...(s.desbloqueo || {}), [YO]: true } })); guardado(r, tr('Asked to reopen.', 'Pediste reabrir.')); }
    if (acc === 'proponer') formCandidata(slot);
  };
}
const VERED = () => tr({ QUEDA: 'Verified', SIN_CONFIRMAR: 'Not confirmed', DUDOSO: 'Doubtful', TRAMPA: 'Tourist trap', CERRADO: 'Closed' }, { QUEDA: 'Verificado', SIN_CONFIRMAR: 'Sin confirmar', DUDOSO: 'Dudoso', TRAMPA: 'Trampa turística', CERRADO: 'Cerrado' });
function fSlot(s, turno, aceptadas) {
  const cands = E.candidatas.filter(c => c.slot_id === s.id);
  const abierto = s.estado === 'abierto';
  // Voto sellado: antes de que los dos envíen solo se ve lo propio. `vv` es lo que esta persona puede ver; todo lo de abajo sale de ahí.
  const sel = abierto && !!s.ancla && SELLADO();
  const env = sel ? estadoEnvio(ENV() || [], s.id, YO) : null; // 'sin_enviar' | 'falta_otro' | 'ambos'
  const vv = abierto ? votosVisibles(VOT(), s.id, YO, ENV()) : VOT();
  const q = quienVoto(s, E.candidatas, vv);
  const completo = (!sel || env === 'ambos') && (!s.ancla || aceptadas); // con los dos votos enviados (o sin sellado) el resultado ya vale
  const r = abierto ? resultadoSellado(s, E.candidatas, VOT(), turno, YO, ENV()) : null;
  const bloqueado = sel && env !== 'sin_enviar'; // ya envié: el voto propio ya no se cambia
  const estEsp = rr => rr.falta === YO ? (q[YO] ? tr('You still need a ♥ on an option that is still open', 'Te falta un ♥ en una opción que siga abierta') : tr('Your turn to vote', 'Te toca votar')) : cap(letreroResultado(rr, q));
  const est = s.estado === 'reservado' ? tr(`Booked for ${esc(s.reserva_hora || '')}${s.reserva_conf ? ', confirmation ' + esc(s.reserva_conf) : ''}`, `Reservado a las ${esc(s.reserva_hora || '')}${s.reserva_conf ? ', confirmación ' + esc(s.reserva_conf) : ''}`) :
    s.estado === 'elegido' ? tr('Chosen, needs a booking', 'Elegido, falta reservar') :
    !abierto ? tr('Done', 'Hecho') :
    r.tipo === 'ninguna' ? tr('None left, add another place', 'No queda ninguna, agrega otro lugar') : // un veto propio ya descarta para los dos: no hace falta esperar al otro
    sel && env === 'sin_enviar' ? (q[YO] ? tr('Send your vote when you\'re ready', 'Envía tu voto cuando quieras') : tr('Your turn to vote', 'Te toca votar')) :
    sel && env === 'falta_otro' ? tr(`Waiting for ${nombre(OTRO())} to send theirs`, `Esperando el voto de ${nombre(OTRO())}`) :
    s.ancla && !aceptadas ? tr('Proposed result · review agreements', 'Resultado propuesto · revisar acuerdos') :
    r.tipo === 'esperando' ? estEsp(r) : r.tipo === 'empate' ? tr(`Tie, ${r.decide === YO ? 'you decide' : nombre(r.decide) + ' decides'}`, `Empate, ${r.decide === YO ? 'decides tú' : 'decide ' + nombre(r.decide)}`) : r.tipo === 'elegida' ? tr('Agreed', 'Acordado') : r.tipo === 'ninguna' ? tr('None left, add another place', 'No queda ninguna, agrega otro lugar') : cap(letreroResultado(r, q));
  const listo = s.estado === 'reservado' || (completo && r?.tipo === 'elegida');
  const momento = cap(momentoEn(s.momento));
  const aviso = !(sel && s.ancla) ? '' :
    env === 'sin_enviar' ? tr(`Pick your ♥ and ✕, then send your vote. You'll see ${nombre(OTRO())}'s once you both send. Until then you can change yours.`, `Elige tus ♥ y ✕ y envía tu voto. Verás el de ${nombre(OTRO())} cuando los dos lo envíen. Mientras tanto puedes cambiar el tuyo.`) :
    env === 'falta_otro' ? tr(`You sent your vote. ${nombre(OTRO())} hasn't sent theirs yet.`, `Enviaste tu voto. ${nombre(OTRO())} todavía no envía el suyo.`) :
    tr('Both votes are in.', 'Ya están los dos votos.');
  return `<div class="slot"><div class="cab"><div><h3>${momento}, ${esc(s.h || MOMENTO_H[s.momento])}</h3><span class="tipo">${s.ancla ? tr('The big meal of the day', 'La comida fuerte del día') : tr('Backup, no vote', 'De respaldo, sin voto')}</span></div><span class="estado ${listo ? 'listo' : 'pend'}">${est}</span></div>
    ${aviso ? `<p class="tenue aviso-voto">${aviso}</p>` : ''}
    ${cands.map(c => {
      const l = L(c.lugar_id) || { nombre: c.lugar_id }; const vs = vv.filter(v => v.slot_id === s.id && v.lugar_id === c.lugar_id);
      const veto = vs.some(v => v.valor === 'veto'); const mio = vs.find(v => v.rol === YO)?.valor;
      const gana = s.elegido === c.lugar_id || (completo && r?.lugar_id === c.lugar_id);
      const det = [l.el && `${nombre('osv')}: ${esc(l.el)}`, l.ella && `${nombre('lau')}: ${esc(l.ella)}`].filter(Boolean).join('. ');
      const ev = [l.veredicto && `<span class="chip v-${estadoVerificacion(l)}">${VERED()[estadoVerificacion(l)]}</span>`, l.id && abre(l, s.d, s.h || MOMENTO_H[s.momento]) === false && `<span class="chip mal">${tr('Closed that day', 'Cerrado ese día')}</span>`, l.id && abre(l, s.d, s.h || MOMENTO_H[s.momento]) === null && `<span class="chip">${tr('Hours unknown', 'Horario sin confirmar')}</span>`, l.tanque && `<span class="chip tanque">${tr('Has a seafood tank', 'Tiene pecera de mariscos')}</span>`, l.google && tr(`${num(l.google)} on Google`, `${num(l.google)} en Google`), l.eur && `${esc(l.eur)} €`].filter(Boolean).join(' ');
      // el voto del otro solo aparece si la regla de arriba lo deja ver; el mío se muestra como marca una vez enviado (ya no hay botones)
      const visibles = vs.filter(v => v.rol !== YO || bloqueado);
      const votos = visibles.map(v => `<span class="${esc(v.rol)}">${nombre(v.rol)} ${v.valor === 'si' ? '♥' : '✕'}</span>`).join(' ');
      return `<div class="cand ${veto ? 'veto' : ''} ${gana ? 'gana' : ''}"><div class="n">${veto ? `<span class="descartado">${tr('Ruled out', 'Descartado')}</span>` : ''}<b>${esc(l.nombre)}</b>${det ? `<div class="det">${det}</div>` : ''}<div class="det">${ev}${votos ? ' ' + votos : ''}</div></div>
        ${s.ancla && abierto && !bloqueado ? `<div class="votar"><button class="voto si ${mio === 'si' ? 'on' : ''}" data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-v="si" aria-label="${tr('Like', 'Me gusta')} ${esc(l.nombre)}" aria-pressed="${mio === 'si'}">♥</button><button class="voto veto ${mio === 'veto' ? 'on' : ''}" data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-v="veto" aria-label="${tr('Rule out', 'Descartar')} ${esc(l.nombre)}" aria-pressed="${mio === 'veto'}">✕</button></div>` : ''}
        ${abierto && ((completo && r?.tipo === 'elegida' && r.lugar_id === c.lugar_id) || (completo && r?.tipo === 'empate' && r.decide === YO && r.opciones.includes(c.lugar_id)) || !s.ancla) ? `<button class="prim" data-slot="${esc(s.id)}" data-lugar="${esc(c.lugar_id)}" data-acc="elegir" ${r?.tipo === 'empate' ? `data-por="${esc(YO)}"` : ''}>${tr('Choose', 'Elegir')}</button>` : ''}
      </div>`;
    }).join('')}
    <div class="pie-dia">${sel && env === 'sin_enviar' ? `<button class="prim" data-slot="${esc(s.id)}" data-acc="enviar" ${puedeEnviarVoto(VOT(), ENV(), s.id, YO) ? '' : 'disabled aria-describedby="nv-' + esc(s.id) + '"'}>${tr('Send my vote', 'Enviar mi voto')}</button>${puedeEnviarVoto(VOT(), ENV(), s.id, YO) ? '' : `<small class="tenue nota-enviar" id="nv-${esc(s.id)}">${tr('Choose at least one option', 'Elige al menos una opción')}</small>`}` : ''}${abierto ? `<button data-slot="${esc(s.id)}" data-acc="proponer">${tr('Suggest another place', 'Sugerir otro lugar')}</button>` : ''}${s.estado === 'elegido' ? `<button class="prim" data-slot="${esc(s.id)}" data-acc="reservar">${tr('Add the booking', 'Agregar la reserva')}</button>` : ''}${s.estado === 'reservado' || s.estado === 'elegido' ? `<button data-slot="${esc(s.id)}" data-acc="desbloquear">${s.desbloqueo?.[YO] ? tr(`Missing ${nombre(OTRO())}'s signature to reopen`, `Falta la firma de ${nombre(OTRO())} para reabrir`) : tr('Ask to reopen', 'Pedir reabrir')}</button>` : ''}</div></div>`;
}
function fFicha(l) {
  return `<div class="ficha">${l.top ? `<div class="top">${tr('One of the city\'s best', 'De lo mejor de la ciudad')}</div>` : ''}<h3>${esc(l.nombre)}</h3>
    ${l.el || l.ella ? `<div class="det">${[l.el && nombre('osv') + ': ' + esc(l.el), l.ella && nombre('lau') + ': ' + esc(l.ella)].filter(Boolean).join('<br>')}</div>` : ''}
    <div class="ev">${l.veredicto ? `<span class="chip v-${estadoVerificacion(l)}">${VERED()[estadoVerificacion(l)]}</span>` : ''}${l.tanque ? `<span class="chip tanque">${tr('Has a seafood tank', 'Tiene pecera de mariscos')}</span>` : ''}${l.google ? `<span>${tr(`${num(l.google)} on Google`, `${num(l.google)} en Google`)}${l.google_n ? ` (${l.google_n} ${tr('reviews', 'reseñas')})` : ''}</span>` : ''}${l.reserva ? `<span>${tr('Book', 'Reservar')} ${esc(l.reserva)}${l.antelacion_dias ? tr(`, ${l.antelacion_dias} days ahead`, `, con ${l.antelacion_dias} días de anticipación`) : ''}</span>` : ''}${l.verificado ? `<span>${tr('Checked', 'Revisado')} ${fFecha(l.verificado)}</span>` : ''}${urlHttp(l.fuente) ? `<a href="${esc(urlHttp(l.fuente))}" target="_blank" rel="noopener">${tr('Source', 'Fuente')}</a>` : ''}${l.lat ? `<a href="${irA(l.lat, l.lng)}" target="_blank" rel="noopener">${tr('Directions', 'Cómo llegar')}</a>` : ''}</div></div>`;
}

// Gastos: el saldo con nombre, y capturar sin escribir
function pGastos() {
  const ps = vivos(E.pagos).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const sc = ps.filter(p => !p.reparto);
  const { saldo: sal, gastado, sinTC } = saldo(ps, TC); // C2: tipo de cambio real, nunca uno fijo
  const mio = YO === 'osv' ? sal : -sal; // positivo: me deben
  const meta = E.presupuesto[0]?.total_eur;
  const parejo = Math.abs(mio) < 1 ? tr('all even', 'van parejos') : mio > 0 ? tr(`${nombre(OTRO())} owes you ${dinero(mio)}`, `${nombre(OTRO())} te debe ${dinero(mio)}`) : tr(`you owe ${nombre(OTRO())} ${dinero(-mio)}`, `le debes ${dinero(-mio)} a ${nombre(OTRO())}`);
  const titulo = sc.length ? tr(`${sc.length} ${sc.length === 1 ? 'payment' : 'payments'} to split`, `${sc.length} ${sc.length === 1 ? 'pago' : 'pagos'} por repartir`) : Math.abs(mio) < 1 ? tr('All even for now', 'Van parejos por ahora') : mio > 0 ? tr(`${nombre(OTRO())} owes you ${dinero(mio)}${enLaTuya(mio)}`, `${nombre(OTRO())} te debe ${dinero(mio)}${enLaTuya(mio)}`) : tr(`You owe ${nombre(OTRO())} ${dinero(-mio)}${enLaTuya(-mio)}`, `Le debes ${dinero(-mio)}${enLaTuya(-mio)} a ${nombre(OTRO())}`);
  $('#t-gastos').innerHTML = `<div class="saldo"><small>${tr('Between', 'Entre')} ${nombre('osv')} ${tr('and', 'y')} ${nombre('lau')}</small><b>${titulo}</b>
      ${sc.length ? `<span class="inc">${tr('For now, ', 'Por ahora, ')}${parejo}.</span>` : ''}
      ${sinTC.filter(p => !conversionPendiente(p)).length ? `<span class="inc">${tr('Some payments aren\'t counted yet: no exchange rate. Open the app with signal to update it.', 'Algunos pagos no entran todavía: falta el tipo de cambio. Abre la app con señal para actualizarlo.')}</span>` : ''}${sinTC.some(conversionPendiente) ? `<span class="inc">${tr('Payments marked «conversion pending» aren\'t counted until the server converts them.', 'Los pagos con «conversión pendiente» no se cuentan hasta que el servidor los convierta.')}</span>` : ''}
      ${meta ? `<div class="barra" title="${tr('Spent vs. budget', 'Gastado vs. presupuesto')}"><i style="width:${Math.min(100, gastado / meta * 100)}%"></i></div><small>${tr(`Spent ${dinero(gastado)} of ${dinero(meta)}`, `Llevan ${dinero(gastado)} de ${dinero(meta)}`)}</small>` : ''}</div>
    ${sc.length ? `<h2>${tr('To split', 'Por repartir')}</h2>${sc.map(fPago).join('')}` : ''}
    <div class="dos-botones"><label class="boton prim" id="ticket-l" ${ASIS_OFF ? 'hidden' : ''}>${tr('Photo of a receipt', 'Foto de un ticket')}<input type="file" accept="image/*" capture="environment" id="ticket" hidden></label><button id="n-pago">${tr('Enter by hand', 'Escribirlo a mano')}</button></div>
    <p class="tenue">${tr('Card payments come in on their own from your bank alert, if you connect it in More. Only the amount, currency and merchant are read.', 'Los pagos con tarjeta entran solos desde el aviso de tu banco, si lo conectas en Más. Solo se lee el monto, la moneda y el comercio.')}</p>
    <h2>${tr('History', 'Historial')}</h2>${ps.filter(p => p.reparto).map(fPago).join('') || `<p class="vacio">${tr('No split payments yet. Take a photo of your first receipt or connect your bank in More.', 'Todavía no hay pagos repartidos. Tómale foto a tu primer ticket o conecta tu banco en Más.')}</p>`}`;
  $('#n-pago').onclick = () => formPago();
  $('#ticket').onchange = e => e.target.files[0] && leerTicket(e.target.files[0]);
  $('#t-gastos').onclick = e => { const b = e.target.closest('button[data-p]'); if (!b) return; const antes = E.pagos.find(p => p.id === b.dataset.p)?.reparto ?? null; const txtR = b.textContent; escribe('pagos', { id: b.dataset.p, reparto: b.dataset.r }).then(res => guardado(res, tr('Saved as: ', 'Quedó como: ') + txtR + '.', () => escribe('pagos', { id: b.dataset.p, reparto: antes }))); };
}
function fPago(p) {
  const et = r => r === 'mitad' ? tr('Split evenly', 'A partes iguales') : r === YO ? tr('Mine', 'Mío') : tr(nombre(r) + '\'s', 'De ' + nombre(r));
  return `<div class="pago ${p.reparto ? '' : 'sc'}"><div class="x"><b>${dinero(p.monto, p.moneda)}</b>${conversionPendiente(p) ? ` <span class="chip">${tr('conversion pending', 'conversión pendiente')}</span>` : ''}${enLaTuya(p.monto, p.moneda)} ${esc(p.comercio || '')}<small>${fFecha(p.fecha)}${p.pagado_por === YO ? tr(', paid by you', ', pagaste tú') : tr(', paid by ', ', pagó ') + nombre(p.pagado_por)}${p.previo ? tr(', before the trip', ', antes del viaje') : ''}${p.fuente === 'banco' ? tr(', bank alert', ', aviso del banco') : p.fuente === 'ticket' ? tr(', receipt photo', ', foto del ticket') : ''}</small></div>
    <div class="seg" role="group" aria-label="${tr('Whose it is', 'De quién es')}">${['mitad', YO, OTRO()].map(r => `<button data-p="${esc(p.id)}" data-r="${esc(r)}" class="${p.reparto === r ? 'on' : ''}" aria-pressed="${p.reparto === r}">${et(r)}</button>`).join('')}</div></div>`;
}
function formPago(pre = {}) {
  dialogo(`<h3>${pre.monto ? tr('Check the receipt', 'Revisa el ticket') : tr('Add a payment', 'Agregar un pago')}</h3>
    <div class="dos"><label>${tr('Amount', 'Monto')}<input name="monto" type="number" step="0.01" inputmode="decimal" required value="${esc(pre.monto || '')}"></label><label>${tr('Currency', 'Moneda')}<select name="moneda">${['EUR', 'MXN', 'CAD', 'USD'].map(m => `<option ${pre.moneda === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>
    <label>${tr('Where', 'Dónde')}<input name="comercio" placeholder="${tr('E.g. Trattoria da Enzo', 'Ej. Trattoria da Enzo')}" value="${esc(pre.comercio || '')}"></label>
    <div class="dos"><label>${tr('Who paid', 'Quién pagó')}<select name="pagado_por"><option value="${YO}">${tr('Me', 'Yo')}</option><option value="${OTRO()}">${nombre(OTRO())}</option></select></label>
    <label>${tr('Whose is it', 'De quién es')}<select name="reparto"><option value="mitad">${tr('Split evenly', 'A partes iguales')}</option><option value="${YO}">${tr('Mine', 'Mío')}</option><option value="${OTRO()}">${tr(nombre(OTRO()) + '\'s', 'De ' + nombre(OTRO()))}</option></select></label></div>
    <label class="chk"><input type="checkbox" name="previo"> ${tr('Paid before the trip', 'Pagado antes del viaje')}</label>`,
    async f => { // el formulario espera a que el pago quede a salvo (cola o servidor); «guardado» solo se dice cuando llegó de verdad
      const r = f.moneda === 'EUR' ? 1 : TC?.r?.[f.moneda];
      const res = await escribe('pagos', { ...f, monto: +f.monto, monto_eur: r ? +(+f.monto / r).toFixed(2) : null, tc_eur: r || null, previo: !!f.previo, fuente: pre.monto ? 'ticket' : 'manual', ciudad: CIUDAD[DIA], fecha: pre.fecha || new Date().toISOString() });
      if (res) guardado(res, tr('Payment saved.', 'Pago guardado.'));
      return res;
    });
}
async function leerTicket(file) {
  if (!sb) { toast(tr('Reading receipts isn\'t available right now. Enter it by hand.', 'Por ahora no se pueden leer tickets. Escríbelo a mano.')); return formPago(); }
  toast(tr('Reading the receipt…', 'Leyendo el ticket…'));
  try {
    const img = await reducir(file, 1400);
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/agente/ticket`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ imagen: img }) });
    const j = await r.json(); if (j?.disponible === false) { asistenteApagado(); return formPago(); } if (!r.ok) throw new Error(j.error || r.status);
    formPago(j);
  } catch (e) { toast(tr('I couldn\'t read the receipt. Enter it by hand.', 'No pude leer el ticket. Escríbelo a mano.')); formPago(); }
}
function reducir(file, lado) {
  return new Promise((ok, mal) => { const i = new Image(); i.onload = () => { const k = Math.min(1, lado / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .85).split(',')[1]); }; i.onerror = mal; i.src = URL.createObjectURL(file); });
}

// Transporte por ciudad. Lo de la fuente oficial va tal cual; lo «no oficial» o «no verificado» lleva una marca aparte.
// Los textos largos del archivo están en español: en inglés se usa este resumen escrito a mano (EN_T) para no mezclar idiomas.
const EN_T = {
  Roma: { pago: 'Tap&Go: pay with a contactless bank card at the metro gates and on buses, no ticket needed.', boletos: ['BIT (single, 100 min)', 'Rome 24 h', 'Rome 48 h', 'Rome 72 h', 'Integrated weekly CIS (7 days)'], aero: 'Leonardo Express to Roma Termini, direct, 32 min, 14 EUR (contactless, full fare). Regional train FL1 and buses: unofficial, not verified.', uber: 'In Italy Uber is usually limited to Uber Black (licensed NCC driver), not regular taxis. No official source; confirm in the app.', avisos: ['The fixed fares include surcharges and tolls. Ask for them before the ride starts.', 'The phone number 06 3570 is the cooperative\'s name; confirm the number you actually dial.', 'Fare table in force since May 21, 2026 (Rome city decision no. 157).'] },
  'Nápoles': { pago: 'Tap&Go: contactless Mastercard at the metro gates. On Busitalia Campania buses, contactless payment is on trial since July 8, 2026.', boletos: ['Single, timed and daily urban ticket'], aero: 'No official train link found. Alibus and others: unofficial, not verified.', uber: 'Same as Rome: probably only Uber Black. No official source; confirm in the app.', avisos: ['Fares go up from October 1, 2026 and the site does not publish the amount: check the Unico Campania fare scheme.', 'The fixed fares already include night, holiday, luggage and the airport surcharge. Ask for them at the start of the ride; the price is per vehicle.', 'The city does not publish radio taxi numbers: ask at a taxi rank or at the hotel.', 'Fare table in force since September 1, 2024 (page updated January 30, 2026).'] },
  Florencia: { pago: 'Contactless card payment: unofficial, not verified. SMS ticket available.', boletos: ['90-min ticket in Florence', 'Urban SMS ticket', 'Tram T2 from the airport, 90 min'], aero: 'No train; tram T2 to the center (see tickets). Vola in bus: unofficial, not verified.', uber: 'No official source; confirm in the app.', avisos: ['The 90-min fare is from the 2025 service charter; there are new fares since August 1, 2026 that could not be read. Confirm.', 'The T2 airport fare comes from the operator\'s English page and may be old.', 'Fixed fares do not include night, summer or luggage surcharges (1.20 EUR per piece).', 'City fare table in force since May 1, 2024; no 2026 table found, confirm. The taxi phone numbers come from a local guide, not an official source.'] },
  Venecia: { pago: 'Contactless card payment: unofficial, not verified.', boletos: ['Single 75 min, full network', '24 h', '48 h', '72 h', '7 days', 'Single at 1.50 EUR'], aero: 'No train. ACTV bus and Alilaguna: unofficial, not verified. The airport connects to the water terminal for the vaporetto and the water taxi.', uber: 'No official source; in Venice a taxi is either by water or at Piazzale Roma.', avisos: ['The official water taxi fare table could not be read. Ask for a closed price before boarding.', 'Prices come from veneziaunica.it, read through a search; confirm before buying.', 'The 1.50 EUR single fare is only for Venezia Unica cardholders (residents and frequent users), not for tourists.', 'The radio taxi number could not be read.'] }
};
const REEMP = [['Aeropuerto Vespucci', 'Vespucci airport'], ['Aeropuerto', 'Airport'], ['Estación', 'Station'], ['Estacion', 'Station'], ['dentro de las Murallas Aurelianas', 'inside the Aurelian Walls'], ['ida y vuelta', 'round trip'], ['Tope Fiumicino con origen o destino dentro del GRA sin tarifa fija', 'Fiumicino cap, origin or destination inside the GRA, no fixed fare'], ['Extraurbana', 'Out of town'], ['solo ida, desde la ciudad', 'one way, from the city'], ['Parque Nacional del Vesubio', 'Vesuvius National Park'], ['hoteles y destinos dentro del centro (área A)', 'hotels and places in the center (zone A)'], ['hoteles de', 'hotels in'], ['Área de renta de autos', 'Car rental area'], ['a centro', 'to the center'], [', día laboral', ', weekday'], ['día laboral', 'weekday'], ['mismo trayecto, festivo', 'same trip, holiday'], ['mismo trayecto, noche', 'same trip, night'], ['festivo', 'holiday'], ['estimado de terceros', 'third-party estimate'], ['según operador', 'per operator'], ['Taxi acuático', 'Water taxi'], ['Taxi terrestre fijo desde', 'Fixed land taxi from'], ['no oficial', 'unofficial'], [' a ', ' to ']];
const enT = t => REEMP.reduce((x, [a, b]) => x.split(a).join(b), t);
const noOf = t => /no oficial|no verificado/i.test(t || '');
const marcaNo = t => noOf(t) ? ` <span class="chip noof">${tr('Unofficial', 'No oficial')}</span>` : '';
const enlace = (u, t) => urlHttp(u) ? `<a class="liga" href="${esc(urlHttp(u))}" target="_blank" rel="noopener">${t}</a>` : '';
function fTransporte() {
  const C = TRANS?.ciudades;
  const titulo = `<p class="seccion">${tr('Getting around', 'Moverse')}</p><h2>${tr('Transport', 'Transporte')}</h2>`;
  if (!C) return titulo + `<p class="tenue">${tr('Loading the transport notes. If this stays empty, open the app once with a signal.', 'Cargando las notas de transporte. Si sigue vacío, abre la app una vez con señal.')}</p>`;
  const aqui = CIUDAD_TAXI[CIUDAD[DIA]] || 'Roma';
  const es = IDIOMA === 'es';
  const fila = (k, v) => v ? `<div class="tr-fila"><small>${k}</small><div>${v}</div></div>` : '';
  const eur = n => dinero(n);
  const bloques = ['Roma', 'Nápoles', 'Florencia', 'Venecia'].filter(c => C[c]).map(c => {
    const d = C[c], tp = d.transporte_publico || {}, ae = d.aeropuerto || {}, tx = d.taxi || {}, en = EN_T[c] || {}, tm = tx.tarifa_taximetro || {};
    const base = taxiBase(c);
    const boletos = (tp.boletos || []).map((b, i) => `<li>${esc(es ? b.tipo : en.boletos?.[i] || '')}${b.eur != null ? `: <b>${eur(b.eur)}</b>` : ''}</li>`).join('');
    const fijas = Object.entries(tx.tarifas_fijas_eur || {}).map(([k, v]) => `<li>${esc(es ? k : enT(k))}: <b>${typeof v === 'number' ? eur(v) : esc(es ? v : enT(String(v)))}</b>${marcaNo(k + ' ' + v)}</li>`).join('');
    const apps = (tx.apps || []).map(a => `${esc(a.nombre)}${noOf(a.nota) ? marcaNo(a.nota) : enlace(a.fuente, tr('official page', 'página oficial'))}`).join('; ');
    const rt = tx.radiotaxi || {}, tels = rt.telefonos || (rt.telefono ? [rt.telefono] : []);
    const telH = tels.map(t => noOf(t) ? tr('number not found', 'sin número oficial') + marcaNo(t) : `<a href="tel:${esc(t.replace(/\s+/g, ''))}">${esc(t)}</a>`).join(', ');
    const avisos = es ? [...(tp.boletos || []).map(b => b.nota), tm.nota, rt.nota, tx.vigencia && 'Vigencia: ' + tx.vigencia].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i) : en.avisos || [];
    const aviso = noOf(tm.estado) || noOf(tx.vigencia);
    return `<details class="avanzado transp" ${c === aqui ? 'open' : ''}><summary>${esc(ciu(c))}</summary>
      <h3>${tr('Public transport', 'Transporte público')}</h3>
      ${fila(tr('Operator', 'Operador'), esc(tp.operador || ''))}${fila('App', noOf(tp.app) ? tr('No official app found', 'Sin app oficial') + marcaNo(tp.app) : esc(tp.app || ''))}
      ${fila(tr('Paying', 'Pago'), esc(es ? tp.pago : en.pago) + marcaNo(tp.pago))}
      ${boletos ? fila(tr('Tickets', 'Boletos'), `<ul>${boletos}</ul>`) : ''}
      ${fila(tr('Buy (official)', 'Compra oficial'), enlace(tp.compra_oficial, tr('Official site', 'Sitio oficial')))}
      <h3>${tr('From the airport', 'Desde el aeropuerto')}</h3>
      ${fila(esc(ae.nombre || ''), esc(es ? [ae.tren, ae.nota].filter(Boolean).join('. ') : en.aero) + marcaNo(ae.tren) + (ae.compra_oficial ? ' ' + enlace(ae.compra_oficial, tr('Official site', 'Sitio oficial')) : ''))}
      <h3>Taxi</h3>
      ${base ? fila(tr('Official meter', 'Taxímetro oficial'), tr(`Starts at ${eur(base.s)}, minimum ride ${eur(base.min)}, about ${eur(Math.round(base.km * 100) / 100)} per km.`, `Arranca en ${eur(base.s)}, corrida mínima ${eur(base.min)}, unos ${eur(Math.round(base.km * 100) / 100)} por km.`)) : fila(tr('Official meter', 'Taxímetro oficial'), tr('Not verified', 'No verificado') + marcaNo('no verificado'))}
      ${fijas ? fila(tr('Fixed fares', 'Tarifas fijas'), `<ul>${fijas}</ul>`) : ''}
      ${fila(tr('Apps', 'Apps'), apps)}${fila(tr('Radio taxi', 'Radiotaxi'), telH)}
      ${fila('Uber', esc(es ? tx.uber?.nota : en.uber) + marcaNo(tx.uber?.funciona))}
      ${fila(tr('Official source', 'Fuente oficial'), [enlace(tx.fuente, tr('Fare table', 'Tabla de tarifas')), enlace(tx.fuente_aeropuerto, tr('Airport taxi', 'Taxi del aeropuerto'))].filter(Boolean).join(' · '))}
      ${avisos.length ? `<h3>${tr('Notices', 'Avisos')}${aviso ? marcaNo('no verificado') : ''}</h3><ul class="tr-avisos">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    </details>`;
  }).join('');
  return titulo + `<p class="tenue">${tr(`Checked ${TRANS.verificado || ''}. Anything marked Unofficial was not found on an official page: confirm before you travel.`, `Revisado el ${TRANS.verificado || ''}. Lo marcado «No oficial» no se encontró en una página oficial: confirmar antes de viajar.`)}</p>${bloques}`;
}

// Conexiones: credenciales por alcance, solo por RPC. El secreto recién emitido vive en CRED.nuevo (memoria) hasta repintar Más.
async function cargarCredenciales() {
  const c = sb || SBDEMO; if (!c) return;
  if (!navigator.onLine && sb) { CRED.estado = 'sin_red'; return; }
  const { data, error } = await c.rpc('mis_credenciales').then(x => x, e => ({ error: e }));
  CRED.lista = error ? null : (data || []); CRED.estado = error ? (esErrorDeRed(error) ? 'sin_red' : null) : null;
}
function pintarConexiones() { const n = $('#conexiones'); if (n) n.innerHTML = conexionesHTML({ lista: CRED.lista || [], nuevo: CRED.nuevo, base: SUPABASE_URL || 'https://ejemplo.supabase.co', estado: CRED.lista ? CRED.estado : (CRED.estado || 'cargando') }); }
async function accionCredencial(acc, alcance) {
  const c = sb || SBDEMO; if (!c) return;
  if (acc === 'revocar' && !confirm(tr('Revoke this connection? Whatever uses it stops working.', '¿Revocar esta conexión? Lo que la use deja de funcionar.'))) return;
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
  guardado(r, accion === 'confirmar' ? tr('Confirmed.', 'Confirmado.') : tr('Discarded.', 'Descartado.'));
}
// Asesor de hoteles: candidatos = lugares tipo hotel (de Supabase); los carriles con los nombres de miembros.
function montarElegirHotel() {
  const c = $('#hoteles-eval'); if (!c) return;
  const ciudad = CIUDAD_NOCHE[DIA] || CIUDAD_NOCHE[PRIMERO()]; const r = ciudad ? rangoNoches(CIUDAD_NOCHE, ciudad, DIAS.find(d => CIUDAD_NOCHE[d] === ciudad) ?? DIA, ULTIMO()) : null;
  const hoteles = vivos(E.lugares).filter(l => l.tipo === 'hotel' && (!ciudad || String(l.ciudad || '').slice(0, 4) === ciudad.slice(0, 4)));
  try { montarHotelesEval(c, { hoteles, plan: vivos(E.plan).map(p => ({ ...p, quien: p.quien })), ciudad, noches: r ? r.hasta - r.desde : 1, nombres: { osv: nombre('osv'), lau: nombre('lau') } }); }
  catch { c.innerHTML = `<p class="vacio">${tr('No hotel candidates yet.', 'Todavía no hay hoteles candidatos.')}</p>`; }
}
// Más: reservas, acuerdos, lo que conecta cada quien y su perfil
async function pMas() {
  const mio = E.perfil.find(p => p.rol === YO), suyo = E.perfil.find(p => p.rol === OTRO());
  const con = mio?.respuestas?.conecta || {}, conO = suyo?.respuestas?.conecta || {};
  const CONECTA = [['ubicacion', tr('My location', 'Mi ubicación'), tr(`${nombre(OTRO())} sees where you are when you share it. It clears itself after 2 hours.`, `${nombre(OTRO())} ve dónde estás cuando la compartes. Se borra sola a las 2 horas.`)], ['pagos', tr('My card payments', 'Mis pagos con tarjeta'), tr('Your bank alerts go into Spending. Only amount, currency and merchant.', 'Los avisos de tu banco entran a Gastos. Solo monto, moneda y comercio.')], ['correos', tr('My confirmations', 'Mis confirmaciones'), tr('You forward a hotel, train or restaurant email and it files itself into the day. Nobody reads your email; only what you forward.', 'Reenvías un correo de hotel, tren o restaurante y se acomoda solo en el día. Nadie lee tu correo; solo lo que reenvías.')], ['tickets', tr('Receipt photos', 'Fotos de tickets'), tr('You take a photo and the assistant reads the amount. The photo isn\'t saved.', 'Tomas la foto y el asistente lee el monto. La foto no se guarda.')]];
  const resp = mio?.respuestas || {}; const llenas = ESENCIAL.filter(k => resp['op_' + k]).length;
  const noches = h => h.hasta - h.desde;
  $('#t-mas').innerHTML = `${bandejaHTML(E.por_confirmar, { buscar: (t, id) => (E[t] || []).find(r => String(r.id) === String(id)) || null })}<p class="seccion">${tr('The trip', 'El viaje')}</p><h2>${tr('Hotels', 'Hoteles')}</h2>${vivos(E.hoteles).sort((a, b) => a.desde - b.desde).map(h => `<div class="hall"><div class="x"><b>${esc(h.nombre)}</b>, ${esc(ciu(txt(h, 'ciudad')))}<small>${tr(`${diaMes(h.desde)} to ${h.hasta}, ${noches(h)} ${noches(h) === 1 ? 'night' : 'nights'}`, `Del ${h.desde} al ${diaMes(h.hasta)}, ${noches(h)} ${noches(h) === 1 ? 'noche' : 'noches'}`)}${h.checkin ? tr(', check-in ', ', check-in ') + esc(h.checkin) : ''}${h.confirmacion ? tr(', booking ', ', reserva ') + esc(h.confirmacion) : ''}</small></div>${h.direccion && h.lat ? `<a class="boton" href="${irA(h.lat, h.lng)}" target="_blank" rel="noopener">${tr('Go', 'Ir')}</a>` : ''}</div>`).join('') || `<p class="vacio">${tr('No hotels yet.', 'Todavía no hay hoteles.')}</p>`}<details class="avanzado" id="d-elegir-hotel"><summary>${tr('Choose a hotel', 'Elegir hotel')}</summary><div id="hoteles-eval"></div></details><button id="n-hotel">${tr('Find hotel', 'Buscar hotel')}</button>
    <h2>${tr('Transfers', 'Traslados')}</h2>${vivos(E.traslados).sort((a, b) => a.d - b.d).map(t => `<div class="hall"><div class="x"><b>${esc(ciu(txt(t, 'de')))} ${tr('to', 'a')} ${esc(ciu(txt(t, 'a')))}</b><small>${diaLargo(t.d)}${t.sale ? tr(', leaves ', ', sale a las ') + esc(t.sale) : ''}${t.medio ? ', ' + esc(txt(t, 'medio')) : ''}</small></div>${t.boleto ? `<span class="chip ok">${tr('Ticket ready', 'Boleto listo')}</span>` : `<span class="chip mal">${tr('Ticket missing', 'Falta el boleto')}</span>`}<button data-tras="${esc(t.id)}">${tr('Edit', 'Editar')}</button></div>`).join('') || `<p class="vacio">${tr('No transfers yet.', 'Todavía no hay traslados.')}</p>`}<button id="n-tras">${tr('Add transfer', 'Agregar traslado')}</button>
    <h2>${tr('Tasks', 'Tareas')}</h2>${vivos(E.tareas).filter(t => !t.hecho).map(t => `<div class="hall"><div class="x">${esc(txt(t, 'txt'))}<small>${t.dueno === YO ? tr('Your turn', 'Te toca') : esc(nombre(t.dueno || 'ambos'))}${t.fecha ? tr(', due ', ', para el ') + fFecha(t.fecha) : ''}</small></div><button data-hecho="${esc(t.id)}">${tr('Done', 'Listo')}</button></div>`).join('') || `<p class="vacio">${tr('No tasks.', 'No hay tareas.')}</p>`}<button id="n-tarea">${tr('Add task', 'Agregar tarea')}</button>
    <p class="seccion">${tr('Between you two', 'Entre ustedes dos')}</p><h2>${tr('Agreements', 'Acuerdos')}</h2><p class="tenue">${tr('They count once you both accept them.', 'Valen cuando los dos los aceptan.')}</p>
    ${E.acuerdos.map(a => `<div class="hall"><div class="x">${esc(txt(a, 'texto'))}<small>${a.osv ? nombre('osv') + tr(' yes', ' sí') : nombre('osv') + tr(' pending', ' pendiente')}, ${a.lau ? nombre('lau') + tr(' yes', ' sí') : nombre('lau') + tr(' pending', ' pendiente')}</small></div><button data-ac="${esc(a.id)}">${a[YO] ? tr('Take back my yes', 'Quitar mi sí') : tr('I agree', 'Estoy de acuerdo')}</button></div>`).join('')}
    <h2>${tr('What you turn on', 'Lo que prendes')}</h2><p class="tenue">${tr('Each of you decides your own. Everything starts off.', 'Cada quien decide lo suyo. Todo empieza apagado.')}</p>
    ${CONECTA.map(([k, t, d]) => `<label class="interruptor"><span class="x"><b>${t}</b><small>${d}</small><small class="otro"><span class="pt ${conO[k] ? 'si' : ''}"></span>${nombre(OTRO())}: ${conO[k] ? tr('has it on', 'lo tiene prendido') : tr('has it off', 'lo tiene apagado')}</small></span><input type="checkbox" role="switch" data-con="${k}" ${con[k] ? 'checked' : ''}><i aria-hidden="true"><em>${con[k] ? tr('On', 'Sí') : tr('Off', 'No')}</em></i></label>`).join('')}
    ${fTransporte()}
    <p class="seccion">${tr('Your account', 'Tu cuenta')}</p>
    ${botonesIdioma()}
    <details class="avanzado"><summary>${tr(`My travel profile, ${llenas} of ${ESENCIAL.length}`, `Mi perfil de viaje, ${llenas} de ${ESENCIAL.length}`)}</summary>${fEntrevista(mio)}</details>
    <details class="avanzado" id="d-conexiones"><summary>${tr('Connections', 'Conexiones')}</summary><div id="conexiones"></div></details>
    ${HUERFANOS ? `<div class="hall"><div class="x"><b>${tr(`${HUERFANOS} unsent changes from an older version`, `${HUERFANOS} cambios sin enviar de una versión anterior`)}</b><small>${tr('We don\'t know whose they are, so they don\'t go out on their own. If they are yours, send them; if not, discard them.', 'No sabemos de quién son, así que no salen solos. Si son tuyos, envíalos; si no, descártalos.')}</small></div><div class="acc"><button data-huerf="adoptar">${tr('They are mine', 'Son míos')}</button><button class="liga" data-huerf="descartar">${tr('Discard', 'Descartar')}</button></div></div>` : ''}
    <details class="avanzado"><summary>${tr('Change history', 'Historial de cambios')}</summary><div id="bit" class="tenue">${tr('Loads when you have signal.', 'Carga cuando tengas señal.')}</div></details>
    <p style="margin-top:24px"><button id="salir">${tr('Sign out', 'Cerrar sesión')}</button></p>`;
  pintarConexiones(); $('#d-conexiones').ontoggle = e => { if (e.target.open && !CRED.lista) cargarCredenciales().then(pintarConexiones); };
  $('#d-elegir-hotel').ontoggle = e => { if (e.target.open) montarElegirHotel(); };
  $('#t-mas').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ac) { const a = E.acuerdos.find(x => x.id === b.dataset.ac); const r = await rpcCola('aprobar_acuerdo', { p_id: a.id, p_version: a.version ?? 1, p_acepto: !a[YO] }, () => poner('acuerdos', { ...a, [YO]: !a[YO] })); guardado(r, tr('Saved.', 'Guardado.')); }
    if (b.dataset.cred) return accionCredencial(b.dataset.cred, b.dataset.alcance);
    if (b.dataset.bandeja) return resolverBandeja(b.dataset.bandeja, b.dataset.accion);
    if (b.dataset.huerf && OUTBOX) { if (b.dataset.huerf === 'adoptar') { await OUTBOX.adoptarHuerfanos(); vaciarYa(); } else if (confirm(tr('Discard those changes?', '¿Descartar esos cambios?'))) await OUTBOX.descartarHuerfanos(); HUERFANOS = (await OUTBOX.huerfanos()).length; pintar(); }
    if (b.dataset.hecho) { escribe('tareas', { id: b.dataset.hecho, hecho: true }); toast(tr('Done.', 'Listo.')); }
    if (b.dataset.tras) formTraslado(E.traslados.find(t => t.id === b.dataset.tras));
    if (b.id === 'n-hotel') buscarHotel(); if (b.id === 'n-tras') formTraslado(); if (b.id === 'n-tarea') formTarea();
    if (b.dataset.copiar !== undefined) { const i = b.previousElementSibling || b.parentElement.querySelector('input'); navigator.clipboard?.writeText(i.value); b.textContent = tr('Copied', 'Copiado'); }
    if (b.dataset.idioma) elegirIdioma(b.dataset.idioma);
    if (b.dataset.op) { const f = $('#f-perfil'); f.querySelector(`[name=op_${b.dataset.op}]`).value = b.dataset.v; f.querySelectorAll(`[data-op=${b.dataset.op}]`).forEach(x => x.classList.toggle('on', x === b)); if (b.dataset.op === 'vista') document.body.classList.toggle('noche', b.dataset.v === 'Night'); if (b.dataset.op === 'piel') aplicaPiel(b.dataset.v); }
    if (b.id === 'salir') { detenerCola(); cerrarBoletos(); await sb?.auth.signOut().catch(() => { }); salirLocal(); }
  };
  $('#t-mas').querySelectorAll('[data-con]').forEach(i => i.onchange = async () => {
    const r = { ...(mio?.respuestas || {}), conecta: { ...con, [i.dataset.con]: i.checked } };
    const ok = await escribe('perfil', { rol: YO, respuestas: r, editado: new Date().toISOString() }, 'rol');
    if (!ok) { i.checked = !i.checked; return; } // P13: si no se guardó, el interruptor regresa a como estaba
    i.nextElementSibling.querySelector('em').textContent = i.checked ? tr('On', 'Sí') : tr('Off', 'No'); guardado(ok, i.checked ? tr('Turned on. You can turn it off whenever you want.', 'Prendido. Lo puedes apagar cuando quieras.') : tr('Turned off. Nothing new is shared from now on.', 'Apagado. Desde ahora ya no se comparte nada nuevo.'));
  });
  const f = $('#f-perfil'); if (f) f.onsubmit = async e => { e.preventDefault(); const res = await escribe('perfil', { rol: YO, respuestas: { ...(mio?.respuestas || {}), ...Object.fromEntries(new FormData(f)) }, listo: true, editado: new Date().toISOString() }, 'rol'); guardado(res, tr('Profile saved. ' + nombre(OTRO()) + ' will see it when planning.', 'Perfil guardado. ' + nombre(OTRO()) + ' lo verá al planear.')); };
  if (sb && navigator.onLine) { const { data } = await sb.from('bitacora').select('tabla,accion,quien,t').neq('tabla', 'votos').order('t', { ascending: false }).limit(25); $('#bit').innerHTML = (data || []).map(x => `${new Date(x.t).toLocaleString(LOC())}: ${esc(nombre(x.quien))}, ${esc(x.accion.toLowerCase())} ${tr('in', 'en')} ${esc(x.tabla)}`).join('<br>'); }
}
const OPC = { comida: ['I eat anything', 'Vegetarian, with cheese and eggs', 'Vegan', 'No seafood'], novedad: ['1', '2', '3', '4', '5'], ritmo: ['One big thing, the rest free', 'Two or three things, with breaks', 'As much as fits'], plan: ['1', '2', '3', '4', '5'], moneda: ['EUR', 'CAD', 'MXN', 'USD'], evito: ['No live seafood tanks', 'No seafood at all'], vista: ['Day', 'Night'], piel: ['Olivetti', 'Memphis', 'Italia'] };
// Los valores guardados en el perfil son estas claves en inglés; la etiqueta se muestra en el idioma de cada quien.
const OPC_ES = { 'No live seafood tanks': 'Sin peceras de mariscos vivos', 'No seafood at all': 'Nada de mariscos', 'One big thing, the rest free': 'Una cosa grande y lo demás libre', 'Two or three things, with breaks': 'Dos o tres cosas, con pausas', 'As much as fits': 'Todo lo que quepa', 'Day': 'Día', 'Night': 'Noche', 'I eat anything': 'Como de todo', 'Vegetarian, with cheese and eggs': 'Sin carne, con queso y huevo', 'Vegan': 'Solo plantas', 'No seafood': 'Sin mariscos', 'Relaxed': 'Tranquilo', 'Medium': 'Medio', 'Full speed': 'A todo gas', 'Nothing in particular': 'Nada en particular', 'Places with live seafood tanks': 'Lugares con peceras de mariscos vivos', 'Seafood in general': 'Mariscos en general' };
const etqOpc = o => tr(o, OPC_ES[o] || o);
const ESENCIAL = ['comida', 'evito', 'novedad', 'ritmo', 'plan'], APARIENCIA = ['vista', 'piel', 'moneda'];
const EXTREMOS = { novedad: [['Somewhere new, even if it flops', 'Somewhere I know I\'ll like'], ['Lo desconocido, aunque salga mal', 'Lo conocido, que sé que me gusta']], plan: [['Everything booked', 'Make it up as we go'], ['Todo reservado', 'Sobre la marcha']] };
const ETQ = () => tr({ novedad: 'New or familiar?', plan: 'Plan or wing it?', vista: 'Appearance', piel: 'Style', moneda: 'Your currency (to see what you spend in it)', comida: 'How you eat', ritmo: 'Your pace', evito: 'What you\'d rather avoid' }, { novedad: '¿Algo nuevo o algo seguro?', plan: '¿Planear o improvisar?', vista: 'Apariencia', piel: 'Estilo', moneda: 'Tu moneda (para ver lo que gastas en ella)', comida: 'Cómo comes', ritmo: 'Tu ritmo', evito: 'Lo que prefieres evitar' });
const PREG = () => tr([['ver', 'What you most want to see or do', 'E.g. the Sistine Chapel, a sunset in Florence'], ['no', 'What you don\'t want to do', 'E.g. lines longer than an hour'], ['gustos', 'What you\'re craving to eat', 'E.g. cacio e pepe, Neapolitan pizza'], ['solo', 'What you want to do on your own', 'E.g. a morning of shopping'], ['mascota', 'Your pet\'s name, if you have one', 'E.g. Toby']],
  [['ver', 'Lo que más quieres ver o hacer', 'Ej. la Capilla Sixtina, un atardecer en Florencia'], ['no', 'Lo que no quieres hacer', 'Ej. filas de más de una hora'], ['gustos', 'Lo que se te antoja comer', 'Ej. cacio e pepe, pizza napolitana'], ['solo', 'Lo que quieres hacer por tu cuenta', 'Ej. una mañana de compras'], ['mascota', 'Cómo se llama tu mascota, si tienes', 'Ej. Toby']]);
function fEntrevista(p) {
  const r = p?.respuestas || {};
  const grupo = ks => ks.map(k => { const os = OPC[k], ex = EXTREMOS[k]; return `<div class="opciones ${ex ? 'escala' : ''}"><span>${ETQ()[k]}</span><input type="hidden" name="op_${k}" value="${esc(r['op_' + k] || '')}">${ex ? `<small class="extremo">${tr(...ex.map(x => x[0]))}</small>` : ''}${os.map(o => { const prox = k === 'piel' && o === 'Italia' && !italiaListo(); return `<button type="button" class="${r['op_' + k] === o ? 'on' : ''}" data-op="${k}" data-v="${esc(o)}" ${prox ? 'disabled aria-disabled="true"' : ''} ${ex ? `aria-label="${o} / 5"` : ''}>${ex ? '' : prox ? tr('Italia, coming soon', 'Italia, próximamente') : etqOpc(o)}</button>`; }).join('')}${ex ? `<small class="extremo">${tr(...ex.map(x => x[1]))}</small>` : ''}</div>`; }).join('');
  return `<form id="f-perfil">${grupo(ESENCIAL)}
    <details class="mas-filas"><summary>${tr('Appearance and currency', 'Apariencia y moneda')}</summary>${grupo(APARIENCIA)}</details>
    <details class="mas-filas"><summary>${tr('Tell us more, if you feel like it', 'Cuéntanos más, si quieres')}</summary>${PREG().map(([k, q, ph]) => `<label>${q}<textarea name="${k}" rows="2" placeholder="${ph}">${esc(r[k] || '')}</textarea></label>`).join('')}</details>
    <button class="prim">${tr('Save my profile', 'Guardar mi perfil')}</button></form>`;
}

// Sin llaves (decisión del 9-dic): el servidor responde {disponible:false, motivo:'sin_llave'}. Entonces la entrada del
// asistente (y la lectura de tickets, que usa el mismo modelo) se OCULTA: nunca un error ni un botón muerto. En la demo no hay servidor.
let ASIS_OFF = (DEMO && !new URLSearchParams(location.search).has('asistente')) || (() => { try { const x = JSON.parse(localStorage.getItem('it27-asistente') || 'null'); return !!x && Date.now() - x.t < 12 * 3600e3; } catch { return false; } })();
function asistenteApagado() { ASIS_OFF = true; try { localStorage.setItem('it27-asistente', JSON.stringify({ t: Date.now() })); } catch { } pintarAsistente(); }
function pintarAsistente() {
  for (const s of ['#fab', '#fab-as', '#h-as', '#asistente', '#ticket-l', '#fab-foto']) document.querySelectorAll(s).forEach(el => { el.hidden = ASIS_OFF; el.classList.toggle('sin-asistente', ASIS_OFF); });
  document.body.classList.toggle('sin-asistente', ASIS_OFF);
}
// Asistente: entiende una frase y propone cambios; nada se guarda sin tu sí
function asistente(inicio = '') {
  if (ASIS_OFF) return;
  const f = $('#dlg-f');
  f.innerHTML = `<h3>${tr('What should we do?', '¿Qué hacemos?')}</h3><p class="tenue">${tr('Type, or dictate with your keyboard mic. E.g. “tomorrow at 7 dinner at Roscioli, already booked” or “where can we watch the sunset in Florence?”.', 'Escribe o dicta con el micrófono del teclado. Ej. “mañana a las 7 cena en Roscioli, ya reservada” o “¿dónde vemos el atardecer en Florencia?”.')}</p>
    <textarea id="as-t" rows="3"></textarea><div id="as-r"></div><div class="dos"><button value="no">${tr('Close', 'Cerrar')}</button><button type="button" class="prim" id="as-ir">${tr('Ask', 'Preguntar')}</button></div>`;
  $('#as-t').value = inicio; abrirDlg(); $('#as-t').focus();
  $('#as-ir').onclick = async () => {
    const texto = $('#as-t').value.trim(); if (!texto) return;
    if (!sb) { $('#as-r').innerHTML = `<p class="vacio">${tr('The assistant isn\'t available right now.', 'El asistente no está disponible por ahora.')}</p>`; return; }
    $('#as-r').innerHTML = `<p class="tenue">${tr('Thinking…', 'Pensando…')}</p>`;
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch(`${SUPABASE_URL}/functions/v1/agente/chat`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ texto, dia: DIA, idioma: IDIOMA }) });
      const j = await r.json(); if (j?.disponible === false) { $('#dlg').close(); asistenteApagado(); return; } if (!r.ok) throw new Error(j.error);
      $('#as-r').innerHTML = `<p class="as-resp">${esc(j.respuesta)}</p>${j.cambios.length ? `<div class="as-cambios">${j.cambios.map(c => `<div class="hall"><div class="x"><b>${esc(c.txt)}</b><small>${c.tabla === 'plan' ? `${diaMes(c.d)}, ${esc(c.h || '')}, ${esc(nombre(c.quien || 'ambos'))}` : tr('Task', 'Tarea')}</small></div></div>`).join('')}</div><button type="button" class="prim ancho" id="as-ok">${tr(`Add ${j.cambios.length === 1 ? 'this' : 'these ' + j.cambios.length}`, `Agregar ${j.cambios.length === 1 ? 'esto' : 'estos ' + j.cambios.length}`)}</button>` : ''}`;
      $('#as-ok')?.addEventListener('click', () => {
        for (const c of j.cambios) c.tabla === 'plan' ? escribe('plan', { d: c.d || DIA, h: c.h || '12:00', quien: c.quien || 'ambos', txt: c.txt, lugar: c.lugar, dur_min: c.dur_min, origen: 'asistente' }) : escribe('tareas', { txt: c.txt, dueno: c.quien || 'ambos', fecha: c.fecha, origen: 'asistente' });
        $('#dlg').close(); toast(tr('Added to the plan.', 'Agregado al plan.'));
      });
    } catch { $('#as-r').innerHTML = `<p class="vacio">${tr('I can\'t answer right now. Try again in a moment.', 'Ahorita no puedo responder. Inténtalo en un momento.')}</p>`; }
  };
}

// ---------- formularios ----------
function dialogo(html, alGuardar, alBorrar) {
  const f = $('#dlg-f'); f.innerHTML = html + `<div class="dos"><button value="no" formnovalidate>${tr('Cancel', 'Cancelar')}</button><button class="prim" value="si">${tr('Save', 'Guardar')}</button></div>${alBorrar ? `<button value="borrar" class="liga peligro" formnovalidate>${tr('Delete', 'Borrar')}</button>` : ''}`;
  const d = abrirDlg();
  // El formulario se cierra solo cuando el cambio ya está a salvo (en la cola de este teléfono o en el servidor): lo tecleado nunca se pierde.
  // Con señal o sin ella el camino es el mismo; el aviso de «guardado» o «pendiente» lo da el toast cuando se sabe.
  const g = f.querySelector('.dos .prim');
  g.onclick = async e => {
    e.preventDefault(); if (!f.reportValidity()) return;
    f.querySelector('.sin-senal')?.remove(); g.disabled = true;
    let r; try { r = await alGuardar(Object.fromEntries(new FormData(f))); } catch { r = null; }
    g.disabled = false;
    if (r === null || r === false) {
      const a = document.createElement('p'); a.className = 'sin-senal'; a.setAttribute('role', 'alert'); f.querySelector('.dos').before(a);
      a.textContent = tr('That couldn\'t be saved. What you typed stays here; try again in a moment.', 'Eso no se pudo guardar. Lo que escribiste sigue aquí; inténtalo otra vez en un momento.'); return;
    }
    d.onclose = null; d.close('hecho');
  };
  d.onclose = () => { const v = d.returnValue; d.onclose = null; d.returnValue = ''; if (v === 'borrar' && alBorrar) alBorrar(); };
}
// Cada apertura empieza limpia: sin onclose ni returnValue de la vez anterior (C1).
function abrirDlg() { const d = $('#dlg'); d.onclose = null; d.returnValue = ''; if (!d.open) d.showModal(); return d; }
const campoL = (n, et, t = 'text', v = '', extra = '') => `<label>${et}<input name="${n}" type="${t}" value="${esc(v)}" ${extra}></label>`;
const campo = (n, ph, t = 'text', v = '') => `<input name="${n}" placeholder="${ph}" type="${t}" value="${esc(v)}">`;
function formPlan(p = {}) {
  const ed = !!p.id, si = v => v ? 'checked' : '';
  dialogo(`<h3>${ed ? tr('Edit', 'Editar') : tr(`Add to ${diaMes(DIA)}`, `Agregar al ${diaMes(DIA)}`)}</h3>
    <div class="dos">${campoL('h', tr('Time', 'Hora'), 'time', p.h || '', 'required')}<label>${tr('Who', 'Quién')}<select name="quien">${['ambos', 'lau', 'osv'].map(r => `<option value="${r}" ${(p.quien || 'ambos') === r ? 'selected' : ''}>${r === 'ambos' ? tr('Both of you', 'Los dos') : esc(nombre(r))}</option>`).join('')}</select></label></div>
    ${campoL('txt', tr('What', 'Qué'), 'text', p.txt || '', 'required')}${campoL('lugar', tr('Where', 'Dónde'), 'text', p.lugar || '')}${campoL('dur_min', tr('Minutes', 'Minutos'), 'number', p.dur_min || '')}
    <label class="chk"><input type="checkbox" name="boleto_obligatorio" ${si(p.boleto_obligatorio)}> ${tr('Needs a ticket', 'Necesita entrada')}</label>
    ${campoL('compra_antes', tr('Buy before', 'Comprar antes de'), 'date', p.compra_antes || '')}
    ${campoL('reservado', tr('Booked: confirmation number (empty if not booked)', 'Reservado: número de confirmación (vacío si no está reservado)'), 'text', p.reservado || '')}`,
    f => escribe('plan', { ...(ed ? { id: p.id } : {}), d: p.d || DIA, h: f.h, quien: f.quien, txt: f.txt.trim(), ...(ed && p.txt_en !== undefined && f.txt.trim() !== p.txt ? { txt_en: null } : {}), lugar: f.lugar || null, dur_min: f.dur_min ? +f.dur_min : null, boleto_obligatorio: !!f.boleto_obligatorio, compra_antes: f.compra_antes || null, reservado: f.reservado.trim() || null }),
    ed ? () => { borrarSuave('plan', p.id); toast(tr('Removed from the plan.', 'Quitado del plan.')); } : null);
}
function formReserva(s) {
  dialogo(`<h3>${tr('Booking', 'Reserva')}: ${esc(L(s.elegido)?.nombre || '')}</h3>${campo('reserva_hora', tr('Time', 'Hora'), 'time', s.h || MOMENTO_H[s.momento])}${campo('reserva_pax', tr('People', 'Personas'), 'number', 2)}${campo('reserva_conf', tr('Confirmation number', 'Número de confirmación'))}${campo('reserva_nombre', tr('Name on the booking', 'A nombre de'))}`,
    f => rpcCola('reservar_slot', { p_slot: s.id, p_hora: f.reserva_hora || null, p_pax: +f.reserva_pax || 2, p_conf: f.reserva_conf || null, p_nombre: f.reserva_nombre || null },
      () => poner('slots', { ...s, estado: 'reservado', ...f, reserva_pax: +f.reserva_pax || 2 })));
}
function formCandidata(slot) {
  const ls = vivos(E.lugares).filter(l => l.veredicto !== 'TRAMPA' && (!l.ciudad || String(CIUDAD[DIA] || '').startsWith(l.ciudad.slice(0, 4))));
  dialogo(`<h3>${tr('Suggest a place', 'Sugerir un lugar')}</h3><select name="lugar_id">${ls.map(l => `<option value="${esc(l.id)}">${esc(l.nombre)}${l.google ? ' · ' + l.google : ''}</option>`).join('')}</select>`,
    // Proponer = INSERT que ignora duplicados (la misma candidata dos veces no cambia nada ni pisa a quien la propuso).
    f => escribe('candidatas', { slot_id: slot, lugar_id: f.lugar_id, propuesta_por: YO }, 'slot_id,lugar_id', { ignorar: true }));
}
// ---------- Buscar hotel (sustituye al formulario): enlaces con las fechas ya puestas, resultados si hay sesión y «Ya reservé» sin teclear ----------
const CIUDAD_IT = { Roma: 'Roma', 'Nápoles': 'Napoli', Florencia: 'Firenze', Siena: 'Siena', Venecia: 'Venezia', 'San Gimignano': 'San Gimignano', Pompeya: 'Pompei' }; // los sitios de reservas entienden mejor el nombre italiano
const DEMO_HOTELES = [
  { id: 'demo-hotel-roma', nombre: 'Hotel Demo Roma', direccion: 'Via di Prova 1, 00184 Roma', web: 'https://hotel-demo.example/roma', lat: 41.8955, lng: 12.4823 },
  { id: 'demo-hotel-napoli', nombre: 'Hotel Demo Napoli', direccion: 'Via di Prova 2, 80133 Napoli', web: 'https://hotel-demo.example/napoli', lat: 40.8518, lng: 14.2681 }];
let BH = null;
const bhDias = (de, a, sel) => Array.from({ length: a - de + 1 }, (_, i) => de + i).map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${esc(diaLargo(d))}</option>`).join('');
const bhCiudades = c0 => [...new Set([c0, ...Object.values(CIUDAD_NOCHE)])].filter(Boolean);
function buscarHotel(pre = {}, modo = 'buscar') {
  const c0 = pre.ciudad || CIUDAD_NOCHE[DIA], d0 = Math.min(ULTIMO(), Math.max(PRIMERO(), +pre.desde || DIA)), r0 = rangoNoches(CIUDAD_NOCHE, c0, d0, ULTIMO());
  BH = { ciudad: c0, a: r0.desde, b: r0.hasta, web: null, nombre: null, n: 0, nq: 0, k: null, res: null, elegido: null, token: Math.random().toString(36).slice(2) + Date.now().toString(36) };
  const f = $('#dlg-f');
  f.innerHTML = `<h3>${tr('Find a hotel', 'Buscar hotel')}</h3>
    <div class="bh-campos"><label>${tr('City', 'Ciudad')}<select id="bh-c">${bhCiudades(c0).map(c => `<option value="${esc(c)}" ${c === c0 ? 'selected' : ''}>${esc(ciu(c))}</option>`).join('')}</select></label>
    <label>${tr('First night', 'Primera noche')}<select id="bh-a">${bhDias(PRIMERO(), ULTIMO(), BH.a)}</select></label>
    <label>${tr('Check-out', 'Salida')}<select id="bh-b">${bhDias(PRIMERO() + 1, ULTIMO(), BH.b)}</select></label></div>
    <p class="tenue" id="bh-info" role="status"></p>
    <div id="bh-enlaces" class="hj-acciones"></div><div id="bh-lista"></div>
    <h4 id="bh-ya-t">${tr('Already booked?', '¿Ya reservaste?')}</h4>
    <label>${tr('Find your hotel by name', 'Busca tu hotel por nombre')}<input type="search" id="bh-q" autocomplete="off" aria-controls="bh-res"></label>
    <ul class="hj-res" id="bh-res" hidden></ul><div id="bh-card"></div>
    <p><button type="button" class="liga" id="bh-mano">${tr('Add by hand', 'Agregar a mano')}</button></p>
    <div class="dos"><button value="no" formnovalidate>${tr('Close', 'Cerrar')}</button></div>`;
  const d = abrirDlg();
  $('#bh-c').onchange = e => { BH.ciudad = e.target.value; const r = rangoNoches(CIUDAD_NOCHE, BH.ciudad, BH.a, ULTIMO()); BH.b = r.hasta; $('#bh-b').innerHTML = bhDias(PRIMERO() + 1, ULTIMO(), BH.b); bhPintar(); };
  $('#bh-a').onchange = e => { BH.a = +e.target.value; if (BH.b <= BH.a) BH.b = BH.a + 1; $('#bh-b').innerHTML = bhDias(PRIMERO() + 1, ULTIMO(), BH.b); bhPintar(); };
  $('#bh-b').onchange = e => { BH.b = +e.target.value; bhPintar(); };
  $('#bh-q').oninput = e => { clearTimeout(BH.kq); const q = e.target.value; BH.kq = setTimeout(() => bhBuscarLugar(q), 250); };
  $('#bh-res').onclick = e => { const b = e.target.closest('[data-i]'); if (b && Array.isArray(BH.res)) bhElegir(BH.res[+b.dataset.i]); };
  $('#bh-mano').onclick = () => { const v = { ciudad: BH.ciudad, desde: BH.a, hasta: BH.b }; d.addEventListener('close', () => formHotel(v), { once: true }); d.close('mano'); };
  bhPintar();
  if (modo === 'ya') { $('#bh-ya-t').scrollIntoView?.({ block: 'start' }); $('#bh-q').focus(); }
}
function bhPintar() {
  const info = $('#bh-info'), box = $('#bh-enlaces'); if (!info || !BH) return;
  const r = enlacesHotel({ ciudad: CIUDAD_IT[BH.ciudad] || BH.ciudad, entrada: diaISO(BH.a), salida: diaISO(BH.b), adultos: 2, web: BH.web });
  if (!r.ok) { info.textContent = tr('Check-out has to be after the first night.', 'La salida tiene que ser después de la primera noche.'); box.innerHTML = ''; $('#bh-lista').innerHTML = ''; return; }
  const n = r.noches; info.textContent = tr(`${n} ${n === 1 ? 'night' : 'nights'}: ${diaLargo(BH.a)} to ${diaLargo(BH.b)}`, `${n} ${n === 1 ? 'noche' : 'noches'}: del ${diaLargo(BH.a)} al ${diaLargo(BH.b)}`);
  const T = { maps: tr(`Google Maps: hotels in ${ciu(BH.ciudad)}`, `Google Maps: hoteles en ${ciu(BH.ciudad)}`), booking: tr(`Booking.com, ${diaLargo(BH.a)} to ${diaLargo(BH.b)}`, `Booking.com, del ${diaLargo(BH.a)} al ${diaLargo(BH.b)}`), oficial: tr('Hotel website', 'Sitio del hotel') + (BH.nombre ? ': ' + BH.nombre : '') };
  box.innerHTML = r.enlaces.map(x => `<a class="boton ${x.id === 'booking' ? 'prim' : ''}" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(T[x.id])}</a>`).join('') + `<p class="tenue">${tr('Booking opens with your dates already set. Maps doesn\'t take dates.', 'Booking se abre con tus fechas ya puestas. Maps no lleva fechas.')}</p>`;
  bhServidor();
}
// Con sesión, la función de hoteles trae precios (sandbox). Sin sesión, sin llave o sin señal, quedan solo los enlaces.
function bhServidor() {
  const lista = $('#bh-lista'); if (!lista || !BH) return; const n = ++BH.n; clearTimeout(BH.k);
  if (!sb || !(BH.b > BH.a)) { lista.innerHTML = ''; return; }
  BH.k = setTimeout(async () => {
    try {
      const { data: { session } } = await sb.auth.getSession(); if (!session || n !== BH.n) return;
      const r = await fetch(`${SUPABASE_URL}/functions/v1/hoteles/buscar`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ ciudad: CIUDAD_IT[BH.ciudad] || BH.ciudad, entrada: diaISO(BH.a), salida: diaISO(BH.b), adultos: 2 }) });
      if (n !== BH.n) return; if (!r.ok) { lista.innerHTML = ''; return; }
      const j = await r.json(); if (j?.disponible === false) { lista.innerHTML = ''; return; } // sin llave: no hay precios, sin aviso de error
      const hs = (j.hoteles || []).slice().sort((x, y) => (y.disponible !== false) - (x.disponible !== false) || (x.total ?? 1e12) - (y.total ?? 1e12)).slice(0, 8);
      const v = { ciudad: CIUDAD_IT[BH.ciudad] || BH.ciudad, entrada: diaISO(BH.a), salida: diaISO(BH.b), adultos: 2 };
      const precio = (x, m) => { try { return dinero(x, m || 'EUR'); } catch { return x + ' ' + (m || ''); } };
      lista.innerHTML = hs.length ? `<h4>${tr('Prices for your dates', 'Precios para tus fechas')}</h4><ul class="bh-lista">${hs.map(h => `<li class="${h.disponible === false ? 'no' : ''}"><div><b>${esc(h.nombre)}</b>${h.estrellas ? ` <span class="tenue">${'★'.repeat(Math.min(5, Math.round(+h.estrellas) || 0))}</span>` : ''}<small>${h.disponible === false ? tr('Not available for those dates', 'No disponible en esas fechas') : `${precio(h.total, h.moneda)} ${tr('total', 'en total')}${h.por_noche ? ` · ${precio(h.por_noche, h.moneda)} ${tr('per night', 'por noche')}` : ''}`}</small></div>${h.disponible === false ? '' : `<a class="boton" href="${esc(enlaceBookingHotel(h.nombre, v))}" target="_blank" rel="noopener">${tr('Book', 'Reservar')}</a>`}</li>`).join('')}</ul><p class="tenue">${tr('Test prices (sandbox). You pay on the provider\'s site, never here.', 'Precios de prueba (sandbox). El pago se hace en el sitio del proveedor, nunca aquí.')}</p>` : '';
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
  card.innerHTML = `<div class="bh-card"><b>${esc(f.nombre)}</b><p>${esc(f.direccion || '')}</p><p class="tenue">${tr(`Saved for ${ciu(BH.ciudad)}: ${diaLargo(BH.a)} to ${diaLargo(BH.b)}.`, `Se guarda en ${ciu(BH.ciudad)}: del ${diaLargo(BH.a)} al ${diaLargo(BH.b)}.`)}</p>
    <a href="${esc(urlHttp(maps) || '#')}" target="_blank" rel="noopener" class="bh-enlace">${tr('Open in Maps', 'Abrir en Maps')}</a>
    <button type="button" class="prim" id="bh-ok">${tr('Yes, this is my hotel', 'Sí, es mi hotel')}</button></div>`;
  bhPintar();
  $('#bh-ok').onclick = async e => {
    if (!(BH.b > BH.a)) return; e.target.disabled = true;
    const r = await escribe('hoteles', { ciudad: BH.ciudad, nombre: f.nombre, direccion: f.direccion || null, lat: f.lat ?? null, lng: f.lng ?? null, desde: BH.a, hasta: BH.b });
    e.target.disabled = false;
    if (!r) { card.insertAdjacentHTML('beforeend', `<p class="sin-senal" role="alert">${tr('That couldn\'t be saved. Try again in a moment.', 'Eso no se pudo guardar. Inténtalo otra vez en un momento.')}</p>`); return; }
    await guardado(r, tr(`Hotel saved: ${f.nombre}.`, `Hotel guardado: ${f.nombre}.`)); const d = $('#dlg'); d.onclose = null; d.close('hecho'); BH = null;
  };
}
// «Agregar a mano»: lo de siempre, pero con etiquetas (no placeholders que se cortan), la ciudad en el idioma de la vista y los días con su nombre.
function formHotel(pre = {}) {
  const c0 = pre.ciudad || CIUDAD_NOCHE[DIA], a0 = Math.min(ULTIMO(), Math.max(PRIMERO(), +pre.desde || DIA)), b0 = +pre.hasta || rangoNoches(CIUDAD_NOCHE, c0, a0, ULTIMO()).hasta;
  dialogo(`<h3>${tr('Add hotel by hand', 'Agregar hotel a mano')}</h3><label>${tr('City', 'Ciudad')}<select name="ciudad">${bhCiudades(c0).map(c => `<option value="${esc(c)}" ${c === c0 ? 'selected' : ''}>${esc(ciu(c))}</option>`).join('')}</select></label>${campoL('nombre', tr('Name', 'Nombre'), 'text', '', 'required')}${campoL('direccion', tr('Address', 'Dirección'))}<div class="dos"><label>${tr('First night', 'Primera noche')}<select name="desde" id="fh-a">${bhDias(3, 18, a0)}</select></label><label>${tr('Check-out day', 'Día de salida')}<select name="hasta" id="fh-b">${bhDias(a0 + 1, 19, Math.max(b0, a0 + 1))}</select></label></div><div class="dos">${campoL('checkin', tr('Check-in time', 'Hora de check-in'), 'time')}${campoL('checkout', tr('Check-out time', 'Hora de check-out'), 'time')}</div>${campoL('confirmacion', tr('Confirmation number', 'Número de confirmación'))}${campoL('costo_eur', tr('Cost in €', 'Costo en €'), 'number', '', 'min="0" step="any"')}`,
    f => escribe('hoteles', { ciudad: f.ciudad, nombre: f.nombre.trim(), direccion: f.direccion.trim() || null, desde: +f.desde, hasta: +f.hasta, checkin: f.checkin || null, checkout: f.checkout || null, confirmacion: f.confirmacion.trim() || null, costo_eur: f.costo_eur ? +f.costo_eur : null }));
  $('#fh-a').onchange = e => { const a = +e.target.value, b = +$('#fh-b').value; $('#fh-b').innerHTML = bhDias(a + 1, ULTIMO(), Math.max(b, a + 1)); };
}
function formTraslado(t = {}) {
  const ed = !!t.id;
  dialogo(`<h3>${ed ? tr('Edit transfer', 'Editar traslado') : tr('Add transfer', 'Agregar traslado')}</h3><div id="tren-links"></div>${campoL('d', tr(`Day of ${mesTxt()}`, `Día de ${mesTxt()}`), 'number', t.d || DIA, `required min="${PRIMERO()}" max="${ULTIMO()}"`)}<div class="dos">${campoL('de', tr('From', 'De'), 'text', t.de || '', 'required')}${campoL('a', tr('To', 'A'), 'text', t.a || '', 'required')}</div><div class="dos">${campoL('sale', tr('Departs', 'Sale'), 'time', t.sale || '')}${campoL('llega', tr('Arrives', 'Llega'), 'time', t.llega || '')}</div>${campoL('medio', tr('How, e.g. Frecciarossa, bus', 'Cómo, ej. Frecciarossa, autobús'), 'text', t.medio || '')}${campoL('boleto', tr('Ticket code (leave empty if you don\'t have it)', 'Código del boleto (déjalo vacío si no lo tienes)'), 'text', t.boleto || '')}${campoL('compra_antes', tr('Buy before', 'Comprar antes de'), 'date', t.compra_antes || '')}`,
    f => escribe('traslados', { ...(ed ? { id: t.id } : {}), ...f, d: +f.d, boleto: f.boleto.trim() || null, compra_antes: f.compra_antes || null }),
    ed ? () => { borrarSuave('traslados', t.id); toast(tr('Transfer removed.', 'Traslado quitado.')); } : null);
  // Trenes: botones a Trenitalia e Italo con la fecha de ese día; abren el sitio oficial (la fecha y la ruta se ven arriba para copiarlas).
  const pintaTren = () => {
    const cont = $('#tren-links'), fm = $('#dlg-f'); if (!cont || !fm) return;
    const d = +fm.elements.d?.value, de = fm.elements.de?.value.trim(), a = fm.elements.a?.value.trim(), r = enlacesTren({ d, de, a });
    const T = { trenitalia: 'Trenitalia', italo: 'Italo' };
    cont.innerHTML = r.ok ? `<p class="tenue">${tr('Look up trains for', 'Buscar trenes para')} ${esc(diaLargo(d))}${de && a ? ': ' + esc(de) + ' → ' + esc(a) : ''}</p><div class="hj-acciones tren-btns">${r.enlaces.map(x => `<a class="boton" href="${esc(x.url)}" target="_blank" rel="noopener">${T[x.id]} · ${esc(diaLargo(d))}</a>`).join('')}</div>` : '';
  };
  ['d', 'de', 'a'].forEach(n => { const i = $('#dlg-f').elements[n]; if (i) i.oninput = pintaTren; }); pintaTren();
}
function formTarea(pre = {}) {
  dialogo(`<h3>${tr('Add task', 'Agregar tarea')}</h3>${campo('txt', tr('What', 'Qué'), 'text', pre.txt || '')}<select name="dueno">${['ambos', 'osv', 'lau'].map(r => `<option value="${r}" ${pre.dueno === r ? 'selected' : ''}>${r === 'ambos' ? tr('Both of you', 'Los dos') : esc(nombre(r))}</option>`).join('')}</select>${campo('fecha', tr('Due date', 'Fecha límite'), 'date', pre.fecha || '')}`,
    f => escribe('tareas', { ...f, fecha: f.fecha || null }));
}
