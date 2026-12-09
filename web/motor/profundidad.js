// Profundidad «turista ↔ local» de un lugar (docs/MOTOR_RUTAS.md §1). Módulo puro: sin DOM, sin red, sin dependencias.
//   prof = calidad × (0.30·alejamiento + 0.25·nicho + 0.15·idioma + 0.20·editorial + 0.10·precio)
//   fama = 0.5·(1 − nicho) + 0.3·(1 − alejamiento) + 0.2·[tourist_attraction o hotspot]
//   S(m) = (1 − m)·fama + m·prof        (m: 0 turista, 0.5 mixto, 1 local)
// Los pesos son HIPÓTESIS; web/motor/calibrar.js los ajusta con los 30 lugares etiquetados a mano.
//
// Forma de un lugar (todo opcional; lo que falte baja a «Sin confirmar», nunca se inventa):
//   { id, nombre, lat, lng, rating, n /*userRatingCount*/, precio_nivel /*0..4, como lugares/logica.js*/,
//     price_range /*{min,max} en EUR, si Places lo trajo*/, es_comida, types:[...],
//     reviews:[{languageCode}], editorial:[{lista, anio, url}], osm:{brand, wikipedia} }
// Contexto de ciudad: { hotspots:[{nombre, es, lat, lng}], D_m, ns:[userRatingCount de los candidatos ya resueltos], p_it }
//   (hotspots y D_m salen de datos/hotspots.json → ciudades[ciudad]).

export const PESOS = Object.freeze({ alejamiento: 0.30, nicho: 0.25, idioma: 0.15, editorial: 0.20, precio: 0.10 });
export const CLAVES = Object.freeze(['alejamiento', 'nicho', 'idioma', 'editorial', 'precio']);
export const D_DEFECTO_M = 700;
export const P_IT_DEFECTO = 0.3;
export const MIN_RESENAS_NICHO = 30;
export const TRAMPA = Object.freeze({ cerca_m: 150, nicho_max: 0.3, idioma_max: 0.2, baja_turista: 0.4 });

const num = x => typeof x === 'number' && Number.isFinite(x);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Metros entre dos puntos (haversine, radio 6 371 008.8 m). */
export function distM(a, b) {
  const R = 6371008.8, rad = Math.PI / 180;
  const f1 = a.lat * rad, f2 = b.lat * rad, df = (b.lat - a.lat) * rad, dl = (b.lng - a.lng) * rad;
  const h = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Compuerta de calidad: bajo 3.8 no entra, 4.4 o más pasa completa. Sin rating: 0.5 y sinConfirmar. */
export function calidad(rating) {
  if (!num(rating)) return { valor: 0.5, sinConfirmar: true };
  return { valor: clamp((rating - 3.8) / 0.6), sinConfirmar: false };
}

/** nicho = 1 − percentil(log n) dentro de la ciudad. n < 30 → 0.5 (pocos datos). Percentil: mitad de empates. */
export function nicho(n, ns = []) {
  if (!num(n) || n < 0) return { valor: 0.5, sinConfirmar: true };
  if (n < MIN_RESENAS_NICHO) return { valor: 0.5, sinConfirmar: false, pocosDatos: true };
  const L = Math.log(n + 1), otros = ns.filter(x => num(x) && x >= 0).map(x => Math.log(x + 1));
  if (!otros.length) return { valor: 0.5, sinConfirmar: true };
  let menos = 0, iguales = 0;
  for (const o of otros) { if (o < L - 1e-12) menos++; else if (Math.abs(o - L) <= 1e-12) iguales++; }
  return { valor: clamp(1 - (menos + iguales / 2) / otros.length), sinConfirmar: false };
}

/** Hotspot más cercano y distancia en metros. */
export function hotspotCercano(punto, hotspots = []) {
  let mejor = null;
  if (!punto || !num(punto.lat) || !num(punto.lng)) return null;
  for (const h of hotspots) { const d = distM(punto, h); if (!mejor || d < mejor.d) mejor = { hotspot: h, d }; }
  return mejor;
}

/** alejamiento = min(1, d / D). Sin coordenadas u hotspots: 0.5 y sinConfirmar. */
export function alejamiento(punto, hotspots, D = D_DEFECTO_M) {
  const c = hotspotCercano(punto, hotspots);
  if (!c) return { valor: 0.5, sinConfirmar: true };
  return { valor: Math.min(1, c.d / D), sinConfirmar: false, d: c.d, hotspot: c.hotspot };
}

/** idioma = (k_it + 1.5·p) / (r + 1.5): se encoge hacia el prior p de la ciudad; r = reseñas con idioma conocido (máx. 5). */
export function idioma(reviews, p = P_IT_DEFECTO) {
  const langs = (Array.isArray(reviews) ? reviews : []).map(r => String(r?.languageCode || r?.idioma || '').toLowerCase()).filter(Boolean).slice(0, 5);
  const k = langs.filter(l => l === 'it' || l.startsWith('it-')).length;
  return { valor: (k + 1.5 * p) / (langs.length + 1.5), sinConfirmar: langs.length === 0, k_it: k, r: langs.length };
}

/** editorial: 1.0 con ≥2 listas o con Osterie con Chiocciola; 0.7 con una; 0 sin ninguna. */
export function editorial(listas) {
  const l = (Array.isArray(listas) ? listas : []).filter(x => x && x.lista);
  if (!l.length) return { valor: 0, sinConfirmar: false, listas: [] };
  const chiocciola = l.some(x => /osterie/i.test(x.lista));
  return { valor: l.length >= 2 || chiocciola ? 1 : 0.7, sinConfirmar: false, listas: l };
}

const PRECIO_COMIDA = { 0: 1, 1: 1, 2: 0.8, 3: 0.4, 4: 0.2 };
/** precio: comida 1→1.0, 2→0.8, 3→0.4, 4→0.2, desconocido→0.5; atracciones 0.5 fijo. */
export function precio(nivel, esComida) {
  if (!esComida) return { valor: 0.5, sinConfirmar: false };
  if (!num(nivel) || !(nivel in PRECIO_COMIDA)) return { valor: 0.5, sinConfirmar: true };
  return { valor: PRECIO_COMIDA[nivel], sinConfirmar: false };
}

/**
 * Profundidad completa. No muta la entrada. Devuelve:
 *  { prof, calidad, comp:{clave:valor}, aporte:{clave: calidad·peso·valor}, sinConfirmar:[campos], trampa, cercano:{hotspot,d}|null, det:{…} }
 */
export function profundidad(lugar, ctx = {}, pesos = PESOS) {
  const hs = ctx.hotspots || [];
  const cal = calidad(lugar.rating);
  const ale = alejamiento(lugar, hs, ctx.D_m || D_DEFECTO_M);
  let nic = nicho(lugar.n, ctx.ns || []);
  const osm = lugar.osm || {};
  let valNicho = nic.valor;
  if (osm.brand) valNicho -= 0.3;
  if (osm.wikipedia) valNicho -= 0.1;
  nic = { ...nic, valor: clamp(valNicho) };
  const idi = idioma(lugar.reviews, num(ctx.p_it) ? ctx.p_it : P_IT_DEFECTO);
  const edi = editorial(lugar.editorial);
  const pre = precio(lugar.precio_nivel, !!lugar.es_comida);
  const det = { calidad: cal, alejamiento: ale, nicho: nic, idioma: idi, editorial: edi, precio: pre };
  const comp = {}, aporte = {};
  let suma = 0;
  for (const k of CLAVES) { comp[k] = det[k].valor; aporte[k] = (pesos[k] || 0) * comp[k]; suma += aporte[k]; }
  const prof = cal.valor * suma;
  for (const k of CLAVES) aporte[k] *= cal.valor;
  const sinConfirmar = [];
  if (cal.sinConfirmar) sinConfirmar.push('rating');
  if (nic.sinConfirmar) sinConfirmar.push('userRatingCount');
  if (idi.sinConfirmar) sinConfirmar.push('reseñas');
  const cercano = ale.hotspot ? { hotspot: ale.hotspot, d: ale.d } : null;
  // Trampa de turistas: a menos de 150 m de un hotspot, nicho bajo e idioma < 0.2 (regla heurística, no verdad).
  const trampa = !!(cercano && cercano.d < TRAMPA.cerca_m && comp.nicho < TRAMPA.nicho_max && comp.idioma < TRAMPA.idioma_max);
  return { prof, calidad: cal.valor, comp, aporte, sinConfirmar, trampa, cercano, det };
}

/** fama = 0.5·(1 − nicho) + 0.3·(1 − alejamiento) + 0.2·[tourist_attraction en types o está en hotspots]. */
export function fama(lugar, res, ctx = {}) {
  const esHot = (Array.isArray(lugar.types) && lugar.types.includes('tourist_attraction')) ||
    (res.cercano && res.cercano.d < 60 && !!ctx.hotspots?.length) || !!lugar.es_hotspot;
  return 0.5 * (1 - res.comp.nicho) + 0.3 * (1 - res.comp.alejamiento) + 0.2 * (esHot ? 1 : 0);
}

/**
 * S(v) = (1 − m)·fama + m·prof. Con trampa de turistas: excluido en modo local (m ≥ 1) y −40 % en turista (escalado por 1 − m).
 * Devuelve { S, excluido }.
 */
export function puntaje(lugar, res, m, ctx = {}) {
  const mm = clamp(num(m) ? m : 0.5);
  let S = (1 - mm) * fama(lugar, res, ctx) + mm * res.prof;
  if (res.trampa) {
    if (mm >= 1) return { S: 0, excluido: true };
    S *= 1 - TRAMPA.baja_turista * (1 - mm);
  }
  return { S, excluido: false };
}

/** Premio por persona: p_i(v) = fit_i/3 × (0.5 + 0.5·S). fit 0, ausente o veto → null (el lugar sale para esa persona). */
export function premioPersona(fit, S, veto = false) {
  if (veto || !num(fit) || fit <= 0) return null;
  return (Math.min(3, fit) / 3) * (0.5 + 0.5 * clamp(S));
}

const km1 = m => (m / 1000).toFixed(1);
const FRASES = {
  alejamiento: (res) => {
    const c = res.cercano; if (!c) return null;
    return `a ${c.d < 1000 ? Math.round(c.d / 10) * 10 + ' m' : km1(c.d) + ' km'} de ${c.hotspot.es || c.hotspot.nombre}`;
  },
  nicho: (res, l) => {
    if (!num(l.n)) return null;
    return num(l.rating) ? `solo ${l.n} reseñas y ${l.rating.toFixed(1)} de nota` : `solo ${l.n} reseñas`;
  },
  idioma: (res) => {
    const d = res.det.idioma; if (!d.r) return null;
    return `${d.k_it} de ${d.r} reseñas originales en italiano${d.r < 5 ? ' (muestra chica)' : ''}`;
  },
  editorial: (res) => {
    const l = res.det.editorial.listas; if (!l.length) return null;
    return l.map(x => x.anio ? `${x.lista} ${x.anio}` : x.lista).join(' y ');
  },
  precio: (res, l) => {
    const r = l.price_range;
    if (r && num(r.min) && num(r.max)) return `cuenta de ${r.min} a ${r.max} €`;
    if (num(l.precio_nivel) && l.es_comida) return `nivel de precio ${l.precio_nivel} de 4`;
    return null;
  },
};

/**
 * Chip «Por qué es local»: los 2 componentes que más aportan a prof, cada uno con su frase de plantilla.
 * Una frase solo existe si el dato está en la entrada (sin evidencia no se muestra). Se agrega «Sin confirmar» si faltan datos.
 * → { texto, razones:[{clave, frase, enlace|null, aporte}], sinConfirmar:bool, faltan:[campos] }
 */
export function chip(lugar, res) {
  const orden = [...CLAVES].sort((a, b) => res.aporte[b] - res.aporte[a] || CLAVES.indexOf(a) - CLAVES.indexOf(b));
  const razones = [];
  for (const k of orden) {
    if (razones.length === 2) break;
    if (!(res.aporte[k] > 0)) continue;
    const frase = FRASES[k](res, lugar);
    if (!frase) continue; // sin evidencia no se muestra: pasa al siguiente componente
    razones.push({ clave: k, frase, enlace: k === 'editorial' ? (res.det.editorial.listas[0]?.url || null) : null, aporte: res.aporte[k] });
  }
  const sin = res.sinConfirmar.length > 0;
  const texto = razones.map(r => r.frase).join(' · ') + (sin ? (razones.length ? ' · ' : '') + 'Sin confirmar' : '');
  return { texto, razones, sinConfirmar: sin, faltan: res.sinConfirmar.slice() };
}

/** Atajo para la app: evalúa un lote de lugares de una misma ciudad (rellena ctx.ns con los n de todos). */
export function evaluarCiudad(lugares, datosCiudad = {}, opciones = {}) {
  const ns = lugares.map(l => l.n).filter(num);
  const ctx = { hotspots: datosCiudad.hotspots || [], D_m: datosCiudad.D_m || D_DEFECTO_M, ns, p_it: opciones.p_it };
  const m = num(opciones.m) ? opciones.m : 0.5;
  return lugares.map(l => {
    const res = profundidad(l, ctx, opciones.pesos || PESOS);
    return { lugar: l, res, ...puntaje(l, res, m, ctx), chip: chip(l, res) };
  });
}
