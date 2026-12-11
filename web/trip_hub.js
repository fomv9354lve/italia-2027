// R9 · p_trip_stays: lógica pura de la portada de Trip y de Stays (sin DOM ni red). Cada cuenta de obligaciones sigue viviendo en su función dueña
// (coberturaViaje, requisitos/reservaVigente, acuerdosAvance, indiceDocs, histLista, consolidado); aquí solo hay lo que no tenía dueño:
// texto de «hace cuánto», resumen de documentos, estación de un hotel y distancia en línea recta, estado de pago de una línea de hotel.
import { distM } from './motor/tiempos.js';

const PLANO = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// «hace 2 h» / «2 h ago». t: fecha ISO o milisegundos. Sin fecha válida: ''.
export function haceTexto(t, ahora = Date.now(), en = false) {
  const x = typeof t === 'number' ? t : Date.parse(t); if (!Number.isFinite(x)) return '';
  const min = Math.max(0, Math.round((ahora - x) / 60000));
  const u = (n, e, s) => en ? `${n} ${e} ago` : `hace ${n} ${s}`;
  if (min < 1) return en ? 'just now' : 'ahora mismo';
  if (min < 60) return u(min, 'min', 'min');
  if (min < 1440) return u(Math.round(min / 60), 'h', 'h');
  return u(Math.round(min / 1440), Math.round(min / 1440) === 1 ? 'day' : 'days', Math.round(min / 1440) === 1 ? 'día' : 'días');
}

// H1: «reserva sin archivo» solo cuenta lo que ya está reservado (con código o marcada como reservada); una entrada sin reservar todavía no.
// Resumen de las filas de indiceDocs (reservas_logica.js). guardados === null en la fila (archivo 'sin_leer') significa que no se pudo leer el teléfono: no se afirma nada.
export function resumenDocs(filas) {
  const f = filas || [];
  const sinLeer = f.length > 0 && f.every(x => x.archivo === 'sin_leer');
  return { total: f.length, guardados: f.filter(x => x.archivo === 'guardado').length, sinArchivo: f.filter(x => x.archivo === 'no_guardado' && (!x.tipo || x.codigo || x.reservada)).length, sinLeer };
}

// Distancia legible: «350 m», «1,2 km». Una sola regla para el centro de las paradas y para la estación.
export function textoDistancia(m, en = false) {
  if (!Number.isFinite(m)) return '';
  if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  // Sin decimal inútil: «232 km», no «232,0 km».
  const k = m >= 9950 ? String(Math.round(m / 1000)) : (m / 1000).toFixed(1);
  return `${en ? k : k.replace('.', ',')} km`;
}
// S2: un hotel a más de 50 km de su ciudad tiene coordenadas que no corresponden a esa ciudad: no se da distancia como si sirviera.
export const LIMITE_COORDS_M = 50000;
export const coordsFueraDeCiudad = (...metros) => metros.some(m => Number.isFinite(m) && m > LIMITE_COORDS_M);
// S7: entre 15 y 50 km todavía cabe un hotel real (uno del aeropuerto), pero ya no es «cerca de la estación»: la distancia se da con una advertencia.
export const LIMITE_CERCA_M = 15000;
export const distanciaLejana = m => Number.isFinite(m) && m > LIMITE_CERCA_M && m <= LIMITE_COORDS_M;

const mismaCiudad = (a, b) => PLANO(a).slice(0, 4) === PLANO(b).slice(0, 4) && PLANO(a).length > 0 && PLANO(b).length > 0;
const tieneCoords = o => o && o.lat != null && o.lng != null && o.lat !== '' && o.lng !== '' && Number.isFinite(+o.lat) && Number.isFinite(+o.lng);
export const hotelTieneCoords = tieneCoords;

/**
 * Estación que se usa para medir un hotel. `estaciones`: la lista de datos/estaciones.json. `traslados`: traslados vivos.
 * Si un traslado de llegada a la ciudad del hotel (el día de entrada) o de salida (el día de salida del hotel) nombra una estación conocida de esa
 * ciudad, se usa esa (vía 'traslado'); si no, la principal de la ciudad (vía 'principal'). Sin estación conocida: null (no se inventa nada).
 */
export function estacionDeHotel(h, estaciones, traslados = []) {
  const lista = (estaciones || []).filter(e => mismaCiudad(e.ciudad, h?.ciudad) && tieneCoords(e));
  if (!lista.length) return null;
  const nombra = txt => { const n = PLANO(txt); return n ? lista.find(e => { const m = PLANO(e.nombre.replace(/\(.*\)/, '')); return m && (n.includes(m) || m.includes(n)); }) : null; };
  const usadas = [];
  for (const t of traslados || []) {
    if (!t || t.borrado) continue;
    if (t.d === h.desde && mismaCiudad(t.a, h.ciudad)) usadas.push(nombra(t.estacion_llega));
    if (t.d === h.hasta && mismaCiudad(t.de, h.ciudad)) usadas.push(nombra(t.estacion_sale));
  }
  const dePaso = usadas.find(Boolean);
  if (dePaso) return { ...dePaso, via: 'traslado' };
  const p = lista.find(e => e.rol === 'principal');
  return p ? { ...p, via: 'principal' } : null;
}

/** Distancia en línea recta (metros) del hotel a la estación, o null si falta cualquiera de las dos coordenadas. */
export function distanciaHotelEstacion(h, est) {
  if (!tieneCoords(h) || !tieneCoords(est)) return null;
  return distM({ lat: +h.lat, lng: +h.lng }, { lat: +est.lat, lng: +est.lng });
}

/**
 * Estado de pago de un hotel a partir de su línea de consolidado().estimado.hoteles.lineas (la función dueña del dinero).
 * Devuelve null si no hay pago ligado. por: 'id' (ligado al hotel), 'nombre' o 'importe' (coincidencia de respaldo).
 */
export function estadoPagoHotel(linea) {
  if (!linea || !(linea.pagado > 0)) return null;
  const por = linea.ligadoPor || null;
  if (linea.costo === null || linea.costo === undefined) return { estado: 'sin_total', pagado: linea.pagado, costo: null, por };
  const sobra = Math.round((linea.pagado - linea.costo) * 100) / 100;
  return { estado: linea.porPagar > 0 ? 'parcial' : 'pagado', pagado: linea.pagado, costo: linea.costo, por, excedente: sobra > 0 ? sobra : 0 };
}
/** Texto único del estado de pago de un hotel (lo leen Stays y Spending). fmt da formato al importe; en = inglés. Un sobrepago nombra el excedente. */
export function textoPagoHotel(pg, fmt, en = false) {
  if (!pg) return '';
  if (pg.estado === 'sin_total') return en ? `${fmt(pg.pagado)} paid, total not noted` : `${fmt(pg.pagado)} pagados, total sin anotar`;
  if (pg.estado === 'parcial') return en ? `partly paid, ${fmt(pg.pagado)} of ${fmt(pg.costo)}` : `pagado en parte, ${fmt(pg.pagado)} de ${fmt(pg.costo)}`;
  const sobra = pg.excedente > 0 ? (en ? ` (${fmt(pg.excedente)} more than the cost)` : ` (${fmt(pg.excedente)} más que el costo)`) : '';
  return (en ? `paid, ${fmt(pg.pagado)}` : `pagado, ${fmt(pg.pagado)}`) + sobra;
}
