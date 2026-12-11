// «Me sigue»: en qué ciudad estamos, la tarjeta «Benvenuti» (una vez por ciudad) y las recomendaciones
// ordenadas por lo que está abierto ahora y por cercanía. Lógica pura, sin DOM ni red: app.js la pinta.
// Límite: en iPhone una PWA no rastrea en segundo plano; la ciudad por GPS solo se ve con la app abierta.
import { distM } from './tiempos.js';
import { cierraDia, dow } from '../reglas.js';

// El itinerario (fechas y ciudad de cada día) NO vive aquí: este archivo es público antes del login. app.js lo inyecta
// con configurarViaje() después de entrar, con datos de Supabase. Sin configurar: «fuera del viaje», nunca datos inventados.
let VIAJE = null;
const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const parteFecha = s => { const m = FECHA_ISO.exec(String(s ?? '')); if (!m) return null; const [y, mo, d] = [+m[1], +m[2], +m[3]]; const t = new Date(Date.UTC(y, mo - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y, mo, d } : null; };
const mapaCiudades = (o, di, df) => {
  if (!o || typeof o !== 'object') return null;
  const r = {};
  for (const [k, v] of Object.entries(o)) { const d = Number(k); if (!Number.isInteger(d) || d < di || d > df || typeof v !== 'string' || !v.trim()) return null; r[d] = v; }
  return Object.freeze(r);
};
/**
 * Inyecta el itinerario: configurarViaje({ inicio:'YYYY-MM-DD', fin:'YYYY-MM-DD', ciudad_dia:{ d: ciudad }, ciudad_noche:{ d: ciudad } }).
 * inicio y fin en el mismo mes; las llaves son el día del mes. ciudad_noche es opcional (si falta, igual a ciudad_dia).
 * Devuelve true si quedó configurado; con datos inválidos o null deja el módulo SIN configurar y devuelve false.
 */
export function configurarViaje(cfg) {
  VIAJE = null;
  const i = parteFecha(cfg?.inicio), f = parteFecha(cfg?.fin);
  if (!i || !f || i.y !== f.y || i.mo !== f.mo || i.d > f.d) return false;
  const dia = mapaCiudades(cfg.ciudad_dia, i.d, f.d);
  if (!dia || !Object.keys(dia).length) return false;
  const noche = cfg.ciudad_noche == null ? dia : mapaCiudades(cfg.ciudad_noche, i.d, f.d);
  if (!noche) return false;
  VIAJE = Object.freeze({ anio: i.y, mes: i.mo, desde: i.d, hasta: f.d, dia, noche });
  return true;
}
export const viajeConfigurado = () => VIAJE !== null;
/** Día del mes (entero) dentro del viaje y con ciudad; sin configurar siempre false. */
export const esDiaDelViaje = d => !!VIAJE && Number.isInteger(d) && d >= VIAJE.desde && d <= VIAJE.hasta && !!VIAJE.dia[d];
export const diasDelViaje = () => VIAJE ? Object.keys(VIAJE.dia).map(Number).sort((a, b) => a - b) : [];
export const ciudadDelDia = d => esDiaDelViaje(d) ? VIAJE.dia[d] : null;
export const ciudadDeLaNoche = d => esDiaDelViaje(d) ? (VIAJE.noche[d] || null) : null;
/** { anio, mes } del viaje (mes 1..12) o null. */
export const mesDelViaje = () => VIAJE ? { anio: VIAJE.anio, mes: VIAJE.mes } : null;

// Centros y radio de captura (km). Pompeya y San Gimignano son chicos: radio corto para no comerse a Nápoles ni a Siena.
export const CENTROS = Object.freeze({
  Roma: { lat: 41.9, lng: 12.5, km: 25 },
  'Nápoles': { lat: 40.85, lng: 14.27, km: 15 },
  Pompeya: { lat: 40.75, lng: 14.49, km: 5 },
  Florencia: { lat: 43.77, lng: 11.25, km: 15 },
  Siena: { lat: 43.32, lng: 11.33, km: 10 },
  'San Gimignano': { lat: 43.47, lng: 11.04, km: 5 },
  Venecia: { lat: 45.44, lng: 12.33, km: 15 },
});

// Acento de cada ciudad: solo variables de la paleta (la piel decide el color real; regla 80/20, oro plano).
export const ACENTO = Object.freeze({ Roma: '--acento', 'Nápoles': '--acento-2', Pompeya: '--acento-2', Florencia: '--acento-3', Siena: '--acento-3', 'San Gimignano': '--acento-4', Venecia: '--acento-4' });


// Todo cálculo de reloj pasa por Intl con Europe/Rome (horario de verano incluido); nunca un offset fijo.
const FMT_ROMA = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
/** Partes de la hora de Roma de un instante: { y, mo, d, h, mi, s } o null si la fecha no es válida. */
export function partesRoma(ahora = new Date()) {
  const t = ahora instanceof Date ? ahora.getTime() : Number(ahora);
  if (!Number.isFinite(t)) return null;
  let p; try { p = Object.fromEntries(FMT_ROMA.formatToParts(new Date(t)).map(x => [x.type, +x.value])); } catch { return null; }
  return { y: p.year, mo: p.month, d: p.day, h: p.hour % 24, mi: p.minute, s: p.second };
}
/** Día del viaje (día del mes) según la hora de Roma, o null fuera del viaje o sin configurar. */
export function diaDelViaje(ahora = new Date()) {
  const p = partesRoma(ahora);
  if (!VIAJE || !p || p.y !== VIAJE.anio || p.mo !== VIAJE.mes) return null;
  return esDiaDelViaje(p.d) ? p.d : null;
}

/** Hora de Roma «HH:MM» para comparar con horarios; fecha inválida → null. */
export function horaRoma(ahora = new Date()) {
  const p = partesRoma(ahora);
  return p ? `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}` : null;
}

/** Instante (ms) de una hora de pared de Roma. Hora inexistente (salto de primavera) → se adelanta; repetida (otoño) → la primera. */
export function instanteRoma(y, mo, d, h, mi) {
  const pared = Date.UTC(y, mo - 1, d, h, mi); // Roma está en UTC+1 (invierno) o UTC+2 (verano): se prueban ambos y Intl decide
  const cand = [pared - 7200000, pared - 3600000].filter(t => { const p = partesRoma(new Date(t)); return p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi; });
  return cand.length ? cand[0] : pared - 3600000;
}
/**
 * Suma minutos REALES a { d, h:'HH:MM' } (hora de pared de Roma del mes del viaje). Respeta el horario de verano:
 * 01:55 + 10 min el 28-mar-2027 da 03:05. Devuelve { d, h } o null (sin configurar, fecha fuera del viaje o resultado fuera del viaje).
 */
export function sumarMinutosRoma(enc, minutos) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(enc?.h ?? '');
  if (!VIAJE || !m || !esDiaDelViaje(enc.d) || !Number.isFinite(minutos)) return null;
  const p = partesRoma(new Date(instanteRoma(VIAJE.anio, VIAJE.mes, enc.d, +m[1], +m[2]) + minutos * 60000));
  if (!p || p.y !== VIAJE.anio || p.mo !== VIAJE.mes || !esDiaDelViaje(p.d)) return null;
  return { d: p.d, h: `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}` };
}

/** Ciudad del viaje más cercana a la posición, si cae dentro de su radio; si no, null. */
export function ciudadPorGPS(pos) {
  if (!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return null;
  let mejor = null, dm = Infinity;
  for (const [c, k] of Object.entries(CENTROS)) {
    const m = distM(pos, k);
    if (m <= k.km * 1000 && m < dm) { mejor = c; dm = m; }
  }
  return mejor;
}

/**
 * Posición utilizable: consentimiento activo, coordenadas válidas, con hora, ni futura ni de más de 30 min.
 * Es la ÚNICA posición que se usa, tanto para la ciudad como para las distancias. Si no pasa, null.
 */
export function posicionValida(pos, { ubicacion = false, ahora = new Date() } = {}) {
  if (!ubicacion || !pos || pos.t == null) return null;
  const { lat, lng } = pos;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const edad = ahora - new Date(pos.t);
  if (!Number.isFinite(edad) || edad < -60e3 || edad > 30 * 60e3) return null; // 1 min de tolerancia de reloj
  return { lat, lng, t: pos.t };
}

/**
 * Ciudad actual. Fuera de las fechas del viaje: null (el GPS no inventa viaje). Dentro: GPS si hay posición
 * válida (posicionValida) y cae en una ciudad del viaje; si no, la ciudad del itinerario de ese día.
 * Devuelve { ciudad, fuente: 'gps' | 'fecha', pos } (pos = la posición validada o null).
 */
export function ciudadActual({ ubicacion = false, pos = null, ahora = new Date() } = {}) {
  const d = diaDelViaje(ahora);
  if (!d) return null;
  const p = posicionValida(pos, { ubicacion, ahora });
  const c = p && ciudadPorGPS(p);
  return c ? { ciudad: c, fuente: 'gps', pos: p } : { ciudad: ciudadDelDia(d), fuente: 'fecha', pos: null };
}

/** ¿Toca la tarjeta «Benvenuti»? Una vez por ciudad: `vistas` es la lista guardada de ciudades ya saludadas. */
export const tocaBenvenuti = (ciudad, vistas = []) => !!ciudad && !vistas.includes(ciudad);
export const marcarVista = (ciudad, vistas = []) => vistas.includes(ciudad) ? vistas : [...vistas, ciudad];

/** Hotel de la noche d (desde ≤ d < hasta). `hoteles` ya filtrados de borrados. */
export const hotelDeLaNoche = (hoteles = [], d) => d == null ? null : hoteles.find(h => h.desde <= d && d < h.hasta) || null;

const coordOk = r => Number.isFinite(r?.lat) && Number.isFinite(r?.lng) && Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180;
const aMin = h => { const m = /^(\d{1,2}):(\d{2})$/.exec(h || ''); return m && +m[1] <= 24 && +m[2] < 60 && (+m[1] < 24 || +m[2] === 0) ? +m[1] * 60 + +m[2] : null; }; // cierres: «24:00» vale
const aMinAhora = h => { const m = aMin(h); return m != null && m < 1440 ? m : null; }; // la hora de ahora nunca es 24:xx

/**
 * Estado de una recomendación el día d a la hora h («HH:MM», hora de Roma):
 * 'cerrado_hoy' (cierra todo el día), 'abierto', 'cerrado_ahora' (fuera de sus tramos), o null si no se sabe.
 * Tramos [apertura, cierre): a la hora exacta de cierre ya está cerrado. Un tramo que cruza medianoche
 * (lun 20:00–02:00) sigue abierto el martes a la 01:00. Sin hora válida no se afirma nada sobre «ahora».
 */
export function estadoAhora(r, d, h) {
  if (d == null) return null;
  const dc = Array.isArray(r.dias_cerrado) ? r.dias_cerrado.join(' ') : '';
  if (cierraDia([r.cierra, dc].filter(Boolean).join(' ') || null, d)) return 'cerrado_hoy';
  if (!r.horario) return null;
  const m = aMinAhora(h);
  const ayer = r.horario[dow(d - 1)], hoy = r.horario[dow(d)];
  // El tramo de ayer que cruza medianoche cuenta aunque hoy no tenga entrada.
  const arrastre = m != null && Array.isArray(ayer) && ayer.some(([a, b]) => { const x = aMin(a), y = aMin(b); return x != null && y != null && y <= x && m < y; });
  if (arrastre) return 'abierto';
  if (hoy === undefined) return null;
  if (!hoy || !hoy.length) return 'cerrado_hoy';
  if (m == null) return null;
  const dentro = hoy.some(([a, b]) => { const x = aMin(a), y = aMin(b); if (x == null || y == null) return false; return y <= x ? m >= x : m >= x && m < y; });
  return dentro ? 'abierto' : 'cerrado_ahora';
}

/**
 * Recomendaciones de la ciudad ordenadas: abiertas, luego sin dato, luego cerradas ahora, al final cerradas hoy;
 * dentro de cada grupo, la más cercana. La distancia SOLO se calcula si la posición pasa posicionValida aquí mismo
 * (`ubicacion` true = consentimiento activo, con hora, reciente y en la fecha de `ahora`); si no, orden original y m = null.
 * Cada una sale con { r, estado, m } (m = metros o null).
 */
export function ordenarRecos(recos = [], { ciudad, pos = null, d = null, h = null, ubicacion = false, ahora = new Date() } = {}) {
  const PESO = { abierto: 0, null: 1, cerrado_ahora: 2, cerrado_hoy: 3 };
  const p = posicionValida(pos, { ubicacion, ahora });
  return recos
    .map((r, i) => ({ r, i, estado: estadoAhora(r, d, h), m: p && coordOk(r) ? Math.round(distM(p, r)) : null }))
    .filter(x => !ciudad || x.r.ciudad === ciudad)
    .sort((a, b) => PESO[a.estado] - PESO[b.estado] || (a.m ?? Infinity) - (b.m ?? Infinity) || a.i - b.i)
    .map(({ r, estado, m }) => ({ r, estado, m }));
}

/**
 * Datos de la tarjeta «Benvenuti a <ciudad>». Sin texto armado: la UI traduce y pinta.
 * clima: { tipo, t, real } de climaDe(d) en app.js; transporte: datos/transporte_oficial.json.
 * «Cómo moverse» solo con datos de ESA ciudad: Siena, San Gimignano y Pompeya no tienen y no heredan los de otra.
 * `pos` + `ubicacion` + `ahora`: la distancia se calcula solo si la posición pasa posicionValida (consentimiento y fecha).
 */
export function benvenuti(ciudad, { d = null, hoteles = [], transporte = null, clima = null, recos = [], pos = null, h = null, ubicacion = false, ahora = new Date(), en = null } = {}) {
  if (!ciudad || !CENTROS[ciudad]) return null;
  const t = transporte?.ciudades?.[ciudad]?.transporte_publico || null;
  return {
    ciudad,
    acento: ACENTO[ciudad],
    hotel: hotelDeLaNoche(hoteles, d),
    moverse: t ? { operador: t.operador, pago: t.pago, operador_en: en?.operador || null, pago_en: en?.pago || null, app: t.app || null, sitio: t.compra_oficial || t.sitio || null } : null,
    clima,
    cerca: ordenarRecos(recos, { ciudad, pos, d, h, ubicacion, ahora }).slice(0, 3),
    dia: d == null ? null : { d, dow: dow(d) },
  };
}
