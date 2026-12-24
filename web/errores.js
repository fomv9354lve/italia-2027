// v53 · OBS: registro propio de errores del teléfono (sin servicios externos; todo va a la tabla errores_cliente).
// Qué se guarda por error, y nada más: fecha y hora, versión, superficie, mensaje (≤200, filtrado), archivo y línea,
// familia de navegador, sistema, rol y si había conexión. Nunca el texto de la persona, nombres, correos, importes ni coordenadas.
// La lógica es pura (se prueba con Node: scripts/prueba_v53_obs.mjs); el DOM y la red entran solo por iniciarErrores y montarEstado.

export const MAX_SESION = 20, MAX_TELEFONO = 20, LARGO_MENSAJE = 200, ESPERA_ENVIO_MS = 30e3;
const CLAVE = 'it27-errores';

// ---- Filtro de privacidad: lo que no se puede garantizar limpio, se tapa ----
export function filtrarMensaje(crudo) {
  let s = String(crudo ?? '');
  s = s.replace(/\bhttps?:\/\/\S*/gi, '[url]').replace(/\bwww\.\S+/gi, '[url]');
  s = s.replace(/[^\s@<>()"'`]+@[^\s@<>()"'`]+/g, '[correo]');
  s = s.replace(/\bBearer\s+\S+/gi, '[token]');
  s = s.replace(/\b[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[token]'); // JWT (tres partes)
  s = s.replace(/[A-Za-z0-9_+/=-]{20,}/g, '[token]'); // llaves, uuid, hashes: cualquier tira larga sin espacios
  // Entre comillas (de cualquier tipo): es donde viven los nombres y lo que la persona escribió.
  s = s.replace(/"[^"]*"|“[^”]*”|«[^»]*»|`[^`]*`|‘[^’]*’|(?<![\p{L}\p{N}])'[^']*'/gu, '[texto]');
  // Una comilla que no cierra: se corta desde ahí (lo que sigue podría ser el texto escrito).
  s = s.replace(/["“«`‘].*$/su, '[texto]').replace(/(?<![\p{L}\p{N}])'.*$/su, '[texto]');
  // Importes con moneda, antes que los números.
  s = s.replace(/[€$£¥]\s?\d[\d.,\s]*\d|[€$£¥]\s?\d/g, '[importe]');
  s = s.replace(/\d[\d.,]*\s?(?:€|\$|£|eur(?:os?)?|usd|cad|mxn|pesos?|d[oó]lares?|dollars?)(?![\p{L}])/giu, '[importe]');
  // Números: con decimales (importes, coordenadas), con 4 o más cifras (años, teléfonos, ids) o con separadores.
  s = s.replace(/-?\d[\d.,:/-]*\d|\d/g, m => (/[.,]/.test(m) || (m.match(/\d/g) || []).length >= 4 || /[:/-]/.test(m) && (m.match(/\d/g) || []).length >= 3) ? '[n]' : m);
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > LARGO_MENSAJE ? s.slice(0, LARGO_MENSAJE - 1) + '…' : s;
}

// ---- Navegador y sistema: solo la familia, nunca el user agent completo ----
export function familiaNavegador(ua = '') {
  ua = String(ua);
  if (/EdgA?\/|EdgiOS\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser\//.test(ua)) return 'Samsung Internet';
  if (/Firefox\/|FxiOS\//.test(ua)) return 'Firefox';
  if (/CriOS\/|Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'otro';
}
export function sistemaDe(ua = '') {
  ua = String(ua);
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
  if (/Macintosh|Mac OS X/.test(ua)) return 'macOS';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Linux|X11|CrOS/.test(ua)) return 'Linux';
  return 'otro';
}

// ---- Archivo y línea: solo el nombre del archivo (sin ruta ni parámetros) ----
export function archivoDe(url) { const m = /([A-Za-z0-9_.-]{1,60}\.(?:m?js|html|gs))(?:[?#:]|$)/.exec(String(url || '').split(/[?#]/)[0] + ':'); return m ? m[1] : null; }
export function origenDePila(pila) {
  const m = /([A-Za-z0-9_.-]+\.(?:m?js|html)):(\d+)(?::\d+)?\)?/.exec(String(pila || '').split('\n').find(l => /\.(?:m?js|html):\d+/.test(l)) || '');
  return m ? { archivo: m[1], linea: +m[2] } : { archivo: null, linea: null };
}
const sinParametros = s => (/^[a-z_]{1,24}$/.test(s) ? s : 'otra');
export const superficieDe = (tab, sub) => sinParametros(String(tab || '')) + (sub && /^[a-z_]{1,24}$/.test(String(sub)) ? ':' + sub : '');
export const firmaDe = r => `${r.mensaje}|${r.archivo || ''}|${r.linea || ''}`;
// ---- Lo lanzado que no es un Error (un objeto, o su JSON como texto): se guarda la forma (clase y nombres de campos), no los valores ----
// Un nombre de campo lo escribe el código, no la persona; aun así, lo que no parece identificador (correo, frase, id) se tapa.
const nombreCampo = k => /^[A-Za-z_$][A-Za-z0-9_$]{0,29}$/.test(k) && !/\d{4}/.test(k) && !(k.length >= 16 && /\d/.test(k)) ? k : '?';
const esObjeto = v => !!v && typeof v === 'object';
const camposDe = (o, hondo) => {
  const ks = Object.keys(o), x = ks.slice(0, 12).map(k => { let h = ''; if (hondo && esObjeto(o[k]) && !Array.isArray(o[k])) h = camposDe(o[k], false); return nombreCampo(k) + h; });
  return '{' + x.join(',') + (ks.length > 12 ? ',…' : '') + '}';
};
function formaDe(o, clase) {
  if (!clase) { try { clase = o.constructor?.name; } catch { } }
  const txt = v => typeof v === 'string' && v ? filtrarMensaje(v) : '';
  const dicho = [txt(o.name), txt(o.message) || txt(o.reason) || txt(o.error_description) || txt(o.error)].filter(Boolean).join(': ');
  const codigo = ['code', 'status', 'type'].map(k => /^[A-Za-z0-9_-]{1,19}$/.test(String(o[k] ?? '')) ? ` ${k}=${o[k]}` : '').join('');
  const forma = Array.isArray(o) ? `Array(${o.length})${esObjeto(o[0]) ? ' ' + camposDe(o[0], false) : ''}` : `${nombreCampo(clase || 'Object')}${codigo} ${camposDe(o, true)}`;
  return (dicho ? dicho + ' · ' : '') + forma;
}
const deJSON = t => { if (!/^\s*[[{]/.test(t)) return null; try { const x = JSON.parse(t); return esObjeto(x) ? x : null; } catch { return null; } };
const cortar = s => s.length > LARGO_MENSAJE ? s.slice(0, LARGO_MENSAJE - 1) + '…' : s;
// Devuelve el mensaje ya filtrado.
function textoDe(e, pref = '') {
  try {
    if (e == null) return '';
    if (typeof e === 'string') { const j = deJSON(e); return j ? pref + formaDe(j, 'JSON') : filtrarMensaje(pref + e); }
    if (typeof e !== 'object') return filtrarMensaje(pref + String(e));
    const esError = e instanceof Error || (typeof e.message === 'string' && typeof e.stack === 'string');
    if (!esError) return pref + formaDe(e);
    const n = e.name && e.name !== 'Error' ? e.name + ': ' : '', m = e.message ?? '';
    const j = typeof m === 'string' ? deJSON(m) : esObjeto(m) ? m : null;
    return j ? filtrarMensaje(pref + n) + ' ' + formaDe(j, 'JSON') : filtrarMensaje(pref + n + m);
  } catch { return ''; }
}
const CAMPOS = ['ocurrio', 'version', 'superficie', 'mensaje', 'archivo', 'linea', 'navegador', 'sistema', 'rol', 'en_linea'];

// ---- Núcleo: límites, copia en el teléfono y envío único ----
// deps: leer() -> lista guardada, guardar(lista), enviar(filas) -> true si el servidor las recibió,
// contexto() -> { version, superficie, rol, puedeEnviar, ua }, enLinea(), ahora().
export function crearRegistro({ leer, guardar, enviar, contexto, enLinea = () => true, ahora = () => Date.now(), espera = ESPERA_ENVIO_MS, maxSesion = MAX_SESION, maxTelefono = MAX_TELEFONO }) {
  const vistas = new Set(); let n = 0, dentro = false, enviando = false, ultimo = -Infinity, id = 0;
  const lista = () => { try { const x = leer(); return Array.isArray(x) ? x : []; } catch { return []; } };
  function registrar(err, opc = {}) {
    if (dentro) return null; dentro = true; // si registrar mismo falla, ese fallo no se registra
    try {
      const c = contexto() || {}, ps = origenDePila(err && err.stack);
      const pref = opc.origen && /^[a-z_]{1,16}$/.test(opc.origen) ? opc.origen + ': ' : '';
      const r = {
        ocurrio: new Date(ahora()).toISOString(), version: String(c.version || 'desconocida').slice(0, 40), superficie: /^[a-z_]{1,24}(:[a-z_]{1,24})?$/.test(String(c.superficie || '')) ? c.superficie : 'otra',
        mensaje: cortar(textoDe(err, pref)) || 'sin mensaje', archivo: opc.archivo ?? ps.archivo, linea: Number.isFinite(+(opc.linea ?? ps.linea)) && (opc.linea ?? ps.linea) != null ? Math.trunc(+(opc.linea ?? ps.linea)) : null,
        navegador: familiaNavegador(c.ua), sistema: sistemaDe(c.ua), rol: c.rol === 'osv' || c.rol === 'lau' ? c.rol : null, en_linea: !!enLinea(),
      };
      r.archivo = r.archivo ? archivoDe(r.archivo) : null;
      const f = firmaDe(r);
      if (vistas.has(f) || n >= maxSesion) return null;
      vistas.add(f); n++; r._i = ++id + '-' + ahora();
      guardar(lista().concat(r).slice(-maxTelefono));
      vaciar().catch(() => { });
      return r;
    } catch { return null; } finally { dentro = false; }
  }
  // Envía lo guardado, una sola vez cada uno: lo enviado se quita; si falla (sin tabla, sin red) se queda y no se registra el fallo.
  async function vaciar() {
    if (enviando) return false;
    try {
      const c = contexto() || {};
      if (!c.puedeEnviar || !enLinea() || (c.rol !== 'osv' && c.rol !== 'lau') || ahora() - ultimo < espera) return false;
      const cola = lista(); if (!cola.length) return false;
      enviando = true; ultimo = ahora();
      const ids = new Set(cola.map(r => r._i));
      const filas = cola.map(r => { const o = {}; for (const k of CAMPOS) o[k] = r[k] ?? null; o.rol = r.rol || c.rol; return o; });
      const bien = await enviar(filas);
      if (bien === true) { guardar(lista().filter(r => !ids.has(r._i))); return true; }
      return false;
    } catch { return false; } finally { enviando = false; }
  }
  return { registrar, vaciar, pendientes: lista, sesion: () => n };
}

// ---- Instalación en la app ----
let REG = null, VERSION = 'desconocida', CFG = null;
const almacen = demo => { const k = demo ? 'it27d-errores' : CLAVE; return { leer: () => JSON.parse(localStorage.getItem(k) || '[]'), guardar: l => { try { localStorage.setItem(k, JSON.stringify(l)); } catch { } } }; };
export function iniciarErrores({ demo = false, contexto }) {
  if (REG) return REG; CFG = { demo, contexto };
  const a = almacen(demo);
  REG = crearRegistro({
    leer: a.leer, guardar: a.guardar, enLinea: () => navigator.onLine !== false,
    contexto: () => { let x = {}; try { x = contexto() || {}; } catch { } return { version: VERSION, superficie: x.superficie, rol: x.rol, ua: navigator.userAgent, puedeEnviar: !demo && !!x.sb }; },
    enviar: async filas => { const sb = CFG.contexto()?.sb; if (!sb) return false; const r = await sb.from('errores_cliente').insert(filas).then(x => x, e => ({ error: e })); return !r.error; },
  });
  try { caches.keys().then(ks => { const v = ks.filter(k => /^it27-v\d/.test(k)).sort().pop(); if (v) VERSION = v; }).catch(() => { }); } catch { }
  try {
    addEventListener('error', ev => { REG.registrar(ev.error || ev.message, { archivo: ev.filename, linea: ev.lineno, origen: 'js' }); });
    addEventListener('unhandledrejection', ev => { REG.registrar(ev.reason, { origen: 'promesa' }); });
    addEventListener('online', () => { REG.vaciar().catch(() => { }); });
    setTimeout(() => REG.vaciar().catch(() => { }), 8e3); setTimeout(() => REG.vaciar().catch(() => { }), 45e3); // lo que quedó de la sesión anterior, una vez entrada la cuenta
  } catch { }
  return REG;
}
// La app lo llama a mano donde ya atrapa un error de guardar o cargar. Nunca lanza.
export function registrarError(err, origen) { try { REG?.registrar(err, { origen }); } catch { } }

// ---- Estado de la app (solo para el rol osv; lo pinta la cuenta) ----
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fechaCorta = iso => { const d = new Date(iso); if (isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
export function estadoHTML({ total, filas, en = false, error = false }) {
  const T = (e, s) => en ? e : s, tit = `<h3 class="mas-h" id="cta-estado-h">${T('App status', 'Estado de la app')}</h3>`;
  if (error) return `${tit}<p class="tenue">${T('The error log isn\'t available yet.', 'El registro de errores aún no está disponible.')}</p>`;
  if (!total) return `${tit}<p class="tenue">${T('No errors in the last 7 days.', 'Sin errores en los últimos 7 días.')}</p>`;
  const lis = filas.slice(0, 10).map(f => `<li>${esc(fechaCorta(f.ocurrio))} · ${esc(f.version)} · ${esc(f.superficie)} · ${esc(f.mensaje)}</li>`).join('');
  return `${tit}<p class="tenue">${T(`${total} ${total === 1 ? 'error' : 'errors'} in the last 7 days.`, `${total} ${total === 1 ? 'error' : 'errores'} en los últimos 7 días.`)}</p><ul class="tenue">${lis}</ul>`;
}
export async function montarEstado(el, { sb, demo = false, en = false, rol }) {
  if (!el || rol !== 'osv') return; // a la otra persona no se le muestra nada de esto
  const desde = new Date(Date.now() - 7 * 864e5).toISOString();
  if (demo) {
    let l = []; try { l = almacen(true).leer(); } catch { }
    const r = l.filter(x => x.ocurrio >= desde).sort((a, b) => (a.ocurrio < b.ocurrio ? 1 : -1));
    el.innerHTML = estadoHTML({ total: r.length, filas: r, en }); return;
  }
  try {
    const [c, u] = await Promise.all([
      sb.from('errores_cliente').select('id', { count: 'exact', head: true }).gte('ocurrio', desde),
      sb.from('errores_cliente').select('ocurrio,version,superficie,mensaje').order('ocurrio', { ascending: false }).limit(10)]);
    if (c.error || u.error) throw c.error || u.error;
    el.innerHTML = estadoHTML({ total: c.count || 0, filas: u.data || [], en });
  } catch { el.innerHTML = estadoHTML({ error: true, en }); }
}
