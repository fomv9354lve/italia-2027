// Buscar hotel y traslados: enlaces con fechas ya puestas. Lógica pura, sin DOM ni red (la app la pinta).
// Copia de la parte pura de supabase/functions/hoteles/logica.js (esa importa ../lugares/logica.js, que es de servidor); scripts/prueba_hoteles_web.mjs
// comprueba que los enlaces salen idénticos. Maps no admite fechas en su URL de búsqueda; Booking sí.
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const dias = s => Math.round(Date.parse(s + 'T00:00:00Z') / 86400000);
const validaFecha = s => { if (typeof s !== 'string' || !FECHA.test(s)) return false; const t = Date.parse(s + 'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s; };
const enc = encodeURIComponent;

// Año y mes del viaje: los fija la app tras el login (el código es público y no lleva fechas del viaje).
let ANIO = null, MES = null;
export function configurarAnio(anio, mes) { ANIO = Number.isInteger(anio) ? anio : null; MES = Number.isInteger(mes) && mes >= 1 && mes <= 12 ? mes : null; }
/** Día del mes del viaje (número) → 'AAAA-MM-DD' (sin configurar: ''). */
export const diaISO = d => ANIO && MES ? `${ANIO}-${String(MES).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';

/**
 * Noches seguidas en la misma ciudad desde el día `desde`: devuelve {desde, hasta} donde `hasta` es el día de salida.
 * `ciudadNoche` es el mapa día → ciudad donde se duerme; `ultimo` es el día de salida del viaje.
 */
export function rangoNoches(ciudadNoche, ciudad, desde, ultimo = 18) {
  let h = desde; while (h < ultimo && ciudadNoche[h] === ciudad) h++;
  return { desde, hasta: Math.max(h, desde + 1) };
}

/**
 * Estancia de una ciudad según el itinerario: primera noche en que se duerme en `ciudad` (desde `primero`) y el día de salida.
 * Devuelve null si el itinerario no la tiene. Es la única fuente de las fechas del buscador al cambiar de ciudad.
 */
export function estanciaCiudad(ciudadNoche, ciudad, primero = 1, ultimo = 18) {
  for (let d = primero; d < ultimo; d++) if (ciudadNoche[d] === ciudad) return rangoNoches(ciudadNoche, ciudad, d, ultimo);
  return null;
}

/** Valida {ciudad, entrada, salida, adultos}. Devuelve {ok:true, v} o {ok:false, motivo}. Igual que el servidor, sin el centro de la ciudad. */
export function validarBusqueda(b) {
  b = b || {};
  const ciudad = String(b.ciudad || '').trim().slice(0, 60);
  if (!ciudad) return { ok: false, motivo: 'city_required' };
  if (!validaFecha(b.entrada) || !validaFecha(b.salida)) return { ok: false, motivo: 'bad_dates' };
  const noches = dias(b.salida) - dias(b.entrada);
  if (noches < 1 || noches > 30) return { ok: false, motivo: 'bad_dates' };
  const adultos = b.adultos == null ? 2 : Math.trunc(Number(b.adultos));
  if (!(adultos >= 1 && adultos <= 4)) return { ok: false, motivo: 'bad_adults' };
  return { ok: true, v: { ciudad, entrada: b.entrada, salida: b.salida, adultos, noches } };
}

export const enlaceMaps = ciudad => `https://www.google.com/maps/search/?api=1&query=${enc('hoteles en ' + ciudad + ', Italia')}`;
export const enlaceBooking = v => `https://www.booking.com/searchresults.html?${new URLSearchParams({ ss: v.ciudad + ', Italia', checkin: v.entrada, checkout: v.salida, group_adults: v.adultos, no_rooms: 1, group_children: 0 })}`;
/** Solo https y sin credenciales. */
export function webOficial(url) {
  try { const u = new URL(String(url || '')); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
/** Enlaces para buscar hotel: Maps (sin fechas), Booking (con fechas) y la web oficial si se conoce. */
export function enlacesHotel(b) {
  const r = validarBusqueda(b); if (!r.ok) return r;
  const v = r.v, web = webOficial(b.web);
  const lista = [{ id: 'maps', url: enlaceMaps(v.ciudad), fechas_prellenadas: false }, { id: 'booking', url: enlaceBooking(v), fechas_prellenadas: true }];
  if (web) lista.push({ id: 'oficial', url: web, fechas_prellenadas: false });
  return { ok: true, enlaces: lista, noches: v.noches };
}
/** Booking para un hotel concreto (de los resultados de /hoteles/buscar). */
export const enlaceBookingHotel = (nombre, v) => enlaceBooking({ ...v, ciudad: String(nombre || '').slice(0, 80) + ', ' + v.ciudad });

/**
 * Trenes: los sitios oficiales de Trenitalia e Italo. No documentan una URL de búsqueda con fecha que podamos garantizar,
 * así que el botón abre el sitio y la app muestra la ruta y la fecha para copiarlas (fechas_prellenadas: false).
 */
export function enlacesTren({ d, de, a } = {}) {
  if (!(d >= 1 && d <= 31)) return { ok: false, motivo: 'bad_dates' };
  return { ok: true, fecha: diaISO(d), de: de || '', a: a || '', enlaces: [
    { id: 'trenitalia', url: 'https://www.trenitalia.com/en.html', fechas_prellenadas: false },
    { id: 'italo', url: 'https://www.italotreno.com/en', fechas_prellenadas: false }] };
}
