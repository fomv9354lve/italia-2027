// Lógica pura de la función `concierge` (sin Deno ni red). Se prueba con scripts/prueba_concierge.mjs y scripts/prueba_cierre_codex.mjs.
// [ronda 5] Regla: el concierge NO deriva hechos de texto libre (solo efectivo, horario, vegetariano, antelación de reserva).
// De la web y las reseñas guarda y muestra SOLO la cita textual, con su URL y fecha, marcada «cita, no verificado»; el modelo solo elige qué citas
// tocan cada tema. Las únicas AFIRMACIONES son datos estructurados del proveedor (Google Places: paymentOptions, servesVegetarianFood).
// Las evidencias solo se AGREGAN (RPC agregar_evidencias): nunca se borra ni reemplaza nada por una lectura nueva; lo viejo vence solo (caduca).

// Temas de cita: encabezados NEUTROS («lo que dice la fuente sobre…»), no afirmaciones. Los horarios no están: solo los da Places en vivo.
export const CAMPOS = ['cita:reservas', 'cita:platos', 'cita:pago', 'cita:vegetariano'];
export const campoPermitido = c => CAMPOS.includes(c);
export const TEMAS = {
  'cita:reservas': { en: 'What the source says about booking', es: 'Lo que dice la fuente sobre reservar' },
  'cita:platos': { en: 'What the source says about dishes', es: 'Lo que dice la fuente sobre los platos' },
  'cita:pago': { en: 'What the source says about payment', es: 'Lo que dice la fuente sobre formas de pago' },
  'cita:vegetariano': { en: 'What the source says about vegetarian food', es: 'Lo que dice la fuente sobre comida vegetariana' },
};
export const MARCA_CITA = { en: 'quote, not verified', es: 'cita, no verificado' };

// Caducidad en días: citas de reservas 45; el resto y los datos del proveedor, 30.
export const CADUCIDAD_DIAS = { 'cita:reservas': 45 };
export const DIAS_POR_DEFECTO = 30;
export const diasCaducidad = campo => CADUCIDAD_DIAS[campo] ?? DIAS_POR_DEFECTO;
export function caduca(campo, verificado) {
  const t = new Date(verificado).getTime();
  if (!Number.isFinite(t)) throw new Error('fecha inválida');
  return new Date(t + diasCaducidad(campo) * 86400e3).toISOString();
}

// Normalización solo para detectar duplicados; NUNCA para validar la cita.
export const normalizarTexto = s => String(s ?? '').normalize('NFC').replace(/[\s\u00a0]+/g, ' ').trim().toLowerCase();

// Largo en caracteres visibles (grafemas): un emoji compuesto cuenta 1, no sus unidades UTF-16.
export const largoVisible = s => {
  s = String(s ?? '');
  if (typeof Intl !== 'undefined' && Intl.Segmenter) { let n = 0; for (const _ of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)) n++; return n; }
  return Array.from(s).length;
};
export const MIN_FRAGMENTO = 8, MAX_FRAGMENTO = 200; // caracteres visibles; con menos, casi cualquier texto lo contiene
export const MAX_TEXTO_FUENTE = 30000;               // lo que se le entrega al modelo por fuente: armarFuentes ya lo recorta a esto

// Contrato literal: el fragmento es un tramo EXACTO (mayúsculas, espacios, acentos y comillas incluidos) del texto entregado al modelo.
export function fragmentoLiteral(fragmento, fuenteTexto) {
  if (typeof fragmento !== 'string' || typeof fuenteTexto !== 'string') return false;
  const v = largoVisible(fragmento.trim());
  if (v < MIN_FRAGMENTO || largoVisible(fragmento) > MAX_FRAGMENTO) return false;
  return fuenteTexto.includes(fragmento);
}

// HTML → texto plano, determinista (el fragmento se compara contra este mismo texto).
export function htmlATexto(html, max = 40000) {
  const ent = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };
  return String(html || '')
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, m => ent[m])
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff)))
    .replace(/[\s ]+/g, ' ').trim().slice(0, max);
}

// Solo http(s) público: sin localhost, redes privadas ni IP literales (protege de SSRF al leer websiteUri).
export function urlPublica(u) {
  let x; try { x = new URL(u); } catch { return null; }
  if (x.protocol !== 'https:' && x.protocol !== 'http:') return null;
  const h = x.hostname.toLowerCase();
  if (x.username || x.password) return null;
  if (!/^[a-z]{2,}$/.test(h.split('.').pop())) return null; // el TLD es de letras: fuera IP en cualquier forma
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.') || h.startsWith('[') || /^\d+(\.\d+){3}$/.test(h)) return null;
  return x;
}
// Enlace al menú dentro de una página, si lo hay (mismo dominio).
export function enlaceMenu(html, base) {
  for (const m of String(html || '').matchAll(/<a\s[^>]*href=["']([^"']+)["']/gi)) {
    if (!/menu|carta|men%C3%B9|menù/i.test(m[1])) continue;
    const x = urlPublica(new URL(m[1], base).href);
    if (x && x.hostname === new URL(base).hostname && /\.(pdf|jpe?g|png|webp)$/i.test(x.pathname) === false) return x.href;
  }
  return null;
}

// Identidad estable de una reseña: su enlace propio, o el del lugar + el nombre de recurso de la reseña (así dos reseñas nunca comparten fuente).
export const urlResena = (r, place, i) => r?.googleMapsUri || (place?.googleMapsUri ? `${place.googleMapsUri}#${r?.name || 'resena' + (i + 1)}` : '');
// Fuentes de texto del lugar: [{id, tipo, url, texto, fecha}] con id estable para que el LLM las cite.
export function armarFuentes({ place, web = [], hoy }) {
  const f = [];
  (place?.reviews || []).slice(0, 5).forEach((r, i) => {
    const texto = String(r?.originalText?.text || r?.text?.text || '').slice(0, MAX_TEXTO_FUENTE);
    if (texto.trim()) f.push({ id: 'resena' + (i + 1), tipo: 'resena', url: urlResena(r, place, i), texto, fecha: r.publishTime || hoy });
  });
  web.forEach((w, i) => { if (w.texto) f.push({ id: 'web' + (i + 1), tipo: 'web_oficial', url: w.url, texto: String(w.texto).slice(0, MAX_TEXTO_FUENTE), fecha: hoy }); });
  return f.filter(x => x.url);
}

// Esquema JSON que se le pide a Claude (salida estructurada): solo tema, fuente y cita. El modelo no devuelve valores, platos, horarios ni fechas.
const obj = (props, req = Object.keys(props)) => ({ type: 'object', properties: props, required: req, additionalProperties: false });
export const ESQUEMA = obj({
  items: { type: 'array', items: obj({
    campo: { type: 'string', enum: CAMPOS },      // tema de la cita
    fuente_id: { type: 'string' },                // id de la fuente de donde sale (resena1, web1…)
    fragmento: { type: 'string' },                // cita literal, copiada tal cual de esa fuente
  }) },
});
// Una cita con una hora del día no se guarda: los horarios solo vienen de Places en vivo.
export const HORARIO = /\b(?:[01]?\d|2[0-3])\s*[:.h]\s*[0-5]\d\b|\b\d{1,2}\s*(?:am|pm)\b/i;

// M2: al modelo solo viajan las preferencias alimentarias (lista explícita), nunca el JSON completo del perfil.
export const PREFERENCIAS_ALIMENTARIAS = ['op_comida', 'op_evito'];
// v52: la respuesta de «evito» que la app retiró (la de v51 y antes) no viaja al modelo; la app la muestra como «Nothing in particular».
const RETIRADA = { op_evito: /tank/i };
export function preferenciasParaIa(perfiles) {
  const out = (Array.isArray(perfiles) ? perfiles : []).filter(p => p && (p.rol === 'osv' || p.rol === 'lau')).map(p => ({
    rol: p.rol, ...Object.fromEntries(PREFERENCIAS_ALIMENTARIAS.filter(k => typeof p.respuestas?.[k] === 'string' && p.respuestas[k].trim() && !RETIRADA[k]?.test(p.respuestas[k])).map(k => [k.replace(/^op_/, ''), p.respuestas[k].trim().slice(0, 300)])),
  }));
  return JSON.stringify(out);
}

// Verifica cada cita contra su fuente y arma las filas de `evidencias`. Devuelve {filas, descartados:[{item, motivo}]}.
// El valor guardado NO dice nada sobre el lugar: es {tipo:'cita', verificado:false, tema, marca} y el texto mostrado es el fragmento literal.
export function construirFilas({ items, fuentes, lugar_id, ahora }) {
  const porId = new Map(fuentes.map(f => [f.id, f]));
  const filas = [], descartados = [], vistos = new Set();
  for (const it of Array.isArray(items) ? items : []) {
    const rechazar = motivo => descartados.push({ item: it, motivo });
    if (!it || typeof it !== 'object') { rechazar('forma'); continue; }
    if (!campoPermitido(it.campo)) { rechazar('campo'); continue; }
    const f = porId.get(it.fuente_id);
    if (!f) { rechazar('fuente'); continue; }
    if (!fragmentoLiteral(it.fragmento, f.texto)) { rechazar('fragmento'); continue; }
    if (HORARIO.test(it.fragmento)) { rechazar('horario'); continue; }
    const clave = it.campo + '|' + f.url + '|' + normalizarTexto(it.fragmento);
    if (vistos.has(clave)) { rechazar('duplicado'); continue; }
    vistos.add(clave);
    filas.push({
      lugar_id, campo: it.campo, valor: { tipo: 'cita', verificado: false, tema: it.campo, marca: MARCA_CITA, fecha_fuente: f.fecha || null }, fragmento: it.fragmento,
      fuente_url: f.url, tipo_fuente: f.tipo, verificado: new Date(ahora).toISOString(), caduca: caduca(it.campo, ahora),
    });
  }
  return { filas, descartados };
}

// Afirmaciones: SOLO datos estructurados del proveedor (Google Places). Un booleano ausente no afirma nada.
export function afirmacionesPlaces({ place, lugar_id, ahora }) {
  const url = place?.googleMapsUri; if (!url) return [];
  const datos = [
    ['places:solo_efectivo', 'paymentOptions.acceptsCashOnly', place?.paymentOptions?.acceptsCashOnly, { en: 'Cash only (Google)', es: 'Solo efectivo (Google)' }, { en: 'Not cash only (Google)', es: 'No es solo efectivo (Google)' }],
    ['places:vegetariano', 'servesVegetarianFood', place?.servesVegetarianFood, { en: 'Serves vegetarian food (Google)', es: 'Sirve comida vegetariana (Google)' }, { en: 'No vegetarian food (Google)', es: 'Sin comida vegetariana (Google)' }],
  ];
  return datos.filter(([, , v]) => typeof v === 'boolean').map(([campo, ruta, v, si, no]) => ({
    lugar_id, campo, valor: { tipo: 'dato_proveedor', proveedor: 'google_places', ruta, valor: v, texto: (v ? si : no).en, texto_es: (v ? si : no).es },
    fragmento: `Google Places ${ruta} = ${v}`, fuente_url: url, tipo_fuente: 'places', verificado: new Date(ahora).toISOString(), caduca: caduca(campo, ahora),
  }));
}

// Solo se usan fuentes COMPLETAS: una respuesta 206, truncada o vacía no aporta citas (y, como nada se reemplaza, tampoco puede borrar las de antes).
export const filasDeFuentesCompletas = ({ filas, incompletas = [] }) => (filas || []).filter(f => !incompletas.includes(f.fuente_url));

// ---- Lectura segura de la web: redirecciones a mano, cada salto validado, cuerpo acotado ----
// Registro de direcciones de propósito especial de IANA (IPv4 e IPv6), completo: todo lo no alcanzable globalmente, de documentación, de transición, multicast y reservado.
// Una dirección es «pública» solo si NO cae en ningún prefijo de estas tablas. https://www.iana.org/assignments/iana-ipv4-special-registry / iana-ipv6-special-registry
const PREFIJOS_V4 = [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.31.196.0', 24],
  ['192.52.193.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['192.175.48.0', 24], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]; // 224/3 = multicast, reservado 240/4 y difusión 255.255.255.255
const aNum4 = p => (((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0);
const v4Privada = ip => {
  const p = ip.split('.').map(Number); if (p.length !== 4 || p.some(n => !(n >= 0 && n <= 255))) return true;
  const n = aNum4(p);
  return PREFIJOS_V4.some(([base, bits]) => { const m = (0xffffffff << (32 - bits)) >>> 0; return (n & m) >>> 0 === (aNum4(base.split('.').map(Number)) & m) >>> 0; });
};
// IPv6 → ocho grupos de 16 bits (admite «::» y cola IPv4); null si no es una IPv6 válida.
function grupos6(ip) {
  let t = ip; const v4 = t.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) { const p = v4[1].split('.').map(Number); if (p.length !== 4 || p.some(n => !(n >= 0 && n <= 255))) return null; t = t.slice(0, -v4[1].length) + ((p[0] << 8) | p[1]).toString(16) + ':' + ((p[2] << 8) | p[3]).toString(16); }
  const dos = t.split('::'); if (dos.length > 2) return null;
  const a = dos[0] ? dos[0].split(':') : [], b = dos.length === 2 && dos[1] ? dos[1].split(':') : [];
  const g = dos.length === 2 ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
  if (g.length !== 8 || g.some(x => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return g.map(x => parseInt(x, 16));
}
const PREFIJOS_V6 = [['::', 128], ['::1', 128], ['::', 96], ['::ffff:0:0:0', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['100:0:0:1::', 64], ['2001::', 23], ['2001:db8::', 32],
  ['2002::', 16], ['2620:4f:8000::', 48], ['3fff::', 20], ['5f00::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]].map(([b, bits]) => [grupos6(b), bits]);
const enPrefijo6 = (g, base, bits) => { for (let i = 0; i < 8 && bits > 0; i++, bits -= 16) { const m = bits >= 16 ? 0xffff : (0xffff << (16 - bits)) & 0xffff; if ((g[i] & m) !== (base[i] & m)) return false; } return true; };
export function ipPrivada(ip) {
  ip = String(ip || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return v4Privada(ip);
  if (!ip.includes(':')) return true; // no es una IP reconocible: no se confía
  const g = grupos6(ip); if (!g) return true;
  if (g.slice(0, 5).every(x => x === 0) && g[5] === 0xffff) return v4Privada(`${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`); // mapeada ::ffff:a.b.c.d (en cualquier forma): vale lo que su IPv4
  return PREFIJOS_V6.some(([base, bits]) => enPrefijo6(g, base, bits));
}
// Resuelve y valida ANTES de conectar, y conecta a la IP validada (`ir(href, ip)`), no al nombre: así el DNS no puede cambiar entre la comprobación y la conexión.
//   `resolver(host)` → lista de IP (todas deben ser públicas). `ir(href, ip)` → Response sin seguir redirecciones; el cuerpo de una redirección se cancela.
//   Compatibilidad: sin `resolver`, `hostPublico(host)` (booleano) y `ir(href)` como antes (solo pruebas).
export async function leerSeguro(url, { ir, resolver, hostPublico, maxSaltos = 4 }) {
  let actual = url;
  for (let i = 0; i <= maxSaltos; i++) {
    const u = urlPublica(actual); if (!u) return null;
    if (u.port && u.port !== '80' && u.port !== '443') return null;
    let ip;
    if (resolver) {
      const ips = await resolver(u.hostname);
      if (!Array.isArray(ips) || !ips.length || ips.some(x => ipPrivada(x))) return null;
      ip = ips[0];
    } else if (hostPublico && !(await hostPublico(u.hostname))) return null;
    const r = await ir(u.href, ip);
    if (!r) return null;
    if (r.status >= 300 && r.status < 400) {
      await r.body?.cancel().catch(() => {});
      const loc = r.headers.get('location'); if (!loc) return null;
      try { actual = new URL(loc, u.href).href; } catch { return null; }
      continue;
    }
    return { respuesta: r, url: u.href };
  }
  return null; // demasiados saltos
}
// Lee el cuerpo como texto cortando en `max` bytes durante la descarga. `textoAcotadoInfo` dice además si se cortó (una fuente cortada es incompleta: no se reemplaza su evidencia).
export async function textoAcotadoInfo(r, max = 400000) {
  if (!r.body) { const t = String(await r.text()); return { texto: t.slice(0, max), truncado: t.length > max }; }
  const lector = r.body.getReader(), dec = new TextDecoder(); let out = '', n = 0, truncado = false;
  for (;;) {
    const { done, value } = await lector.read(); if (done) break;
    n += value.length; out += dec.decode(value, { stream: true });
    if (n >= max) { truncado = true; await lector.cancel().catch(() => {}); break; }
  }
  return { texto: out.slice(0, max), truncado };
}
export const textoAcotado = async (r, max = 400000) => (await textoAcotadoInfo(r, max)).texto;
