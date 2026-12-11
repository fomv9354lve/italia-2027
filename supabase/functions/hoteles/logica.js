// Lógica pura de hoteles (sin red). Referencia LiteAPI (docs.nuitee.com, antes docs.liteapi.travel; leída el 9-dic-2026):
//   GET  https://api.liteapi.travel/v3.0/data/hotels?latitude&longitude&radius(min 1000 m)&limit | countryCode&cityName   (cabecera X-API-Key)
//        → data[] {id, name, address, latitude, longitude, main_photo, stars}
//   POST https://api.liteapi.travel/v3.0/hotels/rates {hotelIds[], occupancies[{adults}], currency, guestNationality, checkin, checkout}
//        → data[] {hotelId, roomTypes[] {offerId, rates[] {name, boardName, retailRate.total[] {amount, currency}}}}
// NO CONFIRMADO (no se vio en la doc): forma exacta de cancelación/reembolso por tarifa, el paso /rates/prebook y el Payment SDK.
// Sandbox: la llave de sandbox se pone en LITEAPI_KEY; el pago lo hace siempre la persona en el Payment SDK o en la página del proveedor.
import { centroDe } from '../lugares/logica.js';

export const LITEAPI = { base: 'https://api.liteapi.travel/v3.0', hoteles: '/data/hotels', tarifas: '/hotels/rates' };
export const MAX_HOTELES = 20;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const dias = s => Math.round(Date.parse(s + 'T00:00:00Z') / 86400000);
const validaFecha = s => { if (typeof s !== 'string' || !FECHA.test(s)) return false; const t = Date.parse(s + 'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s; }; // mes 13 → NaN: nunca llega a toISOString() con una fecha inválida

// Valida {ciudad, entrada, salida, adultos}. Devuelve {ok:true, v} o {ok:false, motivo}.
export function validarBusqueda(b) {
  b = b || {};
  const ciudad = String(b.ciudad || '').trim().slice(0, 60);
  if (!ciudad) return { ok: false, motivo: 'city_required' };
  if (!validaFecha(b.entrada) || !validaFecha(b.salida)) return { ok: false, motivo: 'bad_dates' };
  const noches = dias(b.salida) - dias(b.entrada);
  if (noches < 1 || noches > 30) return { ok: false, motivo: 'bad_dates' };
  const adultos = b.adultos == null ? 2 : Math.trunc(Number(b.adultos));
  if (!(adultos >= 1 && adultos <= 4)) return { ok: false, motivo: 'bad_adults' };
  return { ok: true, v: { ciudad, entrada: b.entrada, salida: b.salida, adultos, noches, centro: centroDe(ciudad) } };
}

// Respuesta de LiteAPI → 'ok' | 'vacio' (ausencia CONFIRMADA: error.code 2001) | 'error' (fallo del proveedor: HTTP de error sin 2001, error dentro de un 200, cuerpo ilegible).
export function veredictoProveedor(status, cuerpo) {
  const cod = Number(cuerpo?.error?.code);
  if (cod === 2001) return 'vacio';
  if (cuerpo?.error || !cuerpo || typeof cuerpo !== 'object' || !Array.isArray(cuerpo.data)) return 'error'; // la respuesta de éxito siempre trae `data` (arreglo)
  return status >= 200 && status < 300 ? 'ok' : 'error';
}

// Consulta de hoteles por coordenadas si la ciudad es del viaje; si no, por nombre en Italia.
export function paramsHoteles(v, limite = 60) {
  const q = new URLSearchParams();
  if (v.centro) { q.set('latitude', v.centro.lat); q.set('longitude', v.centro.lng); q.set('radius', 4000); }
  else { q.set('countryCode', 'IT'); q.set('cityName', v.ciudad); }
  q.set('limit', limite);
  return q.toString();
}

// Hoteles de LiteAPI → los primeros MAX_HOTELES con coordenadas e id.
export function hotelesDeLista(resp) {
  return (resp?.data || []).filter(h => h?.id && h?.name).slice(0, MAX_HOTELES)
    .map(h => ({ id: String(h.id), nombre: h.name, direccion: h.address || null, lat: h.latitude ?? null, lng: h.longitude ?? null, foto: h.main_photo || null, estrellas: h.stars ?? null }));
}

export const cuerpoTarifas = (v, ids, moneda = 'EUR', nacionalidad = 'MX') => ({
  hotelIds: ids, occupancies: [{ adults: v.adultos }], currency: moneda, guestNationality: nacionalidad, checkin: v.entrada, checkout: v.salida,
});

// Importe de la tarifa: número finito y > 0 (null, «» y negativos no son un precio; Number(null) sería 0).
const importe = x => { const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x) : NaN; return Number.isFinite(n) && n > 0 ? n : null; };
// Total de la tarifa en la moneda pedida, o en otra si no hay (se marca: no es comparable). retailRate.total es lista de {amount, currency}.
const totalDe = (rate, moneda) => {
  const t = rate?.retailRate?.total; if (!Array.isArray(t)) return null;
  const validos = t.map(y => ({ monto: importe(y?.amount), moneda: typeof y?.currency === 'string' ? y.currency.toUpperCase() : null })).filter(y => y.monto !== null && y.moneda);
  const igual = validos.find(y => y.moneda === moneda);
  return igual ? { ...igual, comparable: true } : validos[0] ? { ...validos[0], comparable: false } : null;
};

// Une hoteles + tarifas: por hotel, la oferta comparable más barata (misma moneda pedida). Si solo hay ofertas en otra moneda queda
// «disponible, sin precio comparable» (total null). Sin oferta válida → «sin disponibilidad». Orden: con precio, sin precio comparable, sin disponibilidad.
export function combinar(hoteles, tarifas, v, moneda = 'EUR') {
  const porId = new Map((tarifas?.data || []).map(d => [String(d.hotelId), d]));
  const filas = hoteles.map(h => {
    let mejor = null, otra = null;
    for (const rt of porId.get(h.id)?.roomTypes || []) for (const r of rt.rates || []) {
      const t = totalDe(r, moneda); if (!t) continue;
      const o = { ...t, offerId: rt.offerId || null, tarifa: r.name || null, pension: r.boardName || null };
      if (t.comparable) { if (!mejor || t.monto < mejor.monto) mejor = o; } else if (!otra) otra = o;
    }
    const x = mejor || otra;
    const fila = { ...h, disponible: !!x, total: mejor?.monto ?? null, moneda: x?.moneda ?? null, por_noche: mejor ? Math.round(mejor.monto / v.noches * 100) / 100 : null, offerId: x?.offerId ?? null, tarifa: x?.tarifa ?? null, pension: x?.pension ?? null };
    if (otra && !mejor) fila.sin_precio_comparable = true;
    return fila;
  });
  const rango = f => (f.total !== null ? 0 : f.disponible ? 1 : 2);
  return filas.sort((a, b) => rango(a) - rango(b) || (a.total ?? 0) - (b.total ?? 0));
}

// ---------- Enlaces profundos ----------
const enc = encodeURIComponent;
export const enlaceMaps = ciudad => `https://www.google.com/maps/search/?api=1&query=${enc('hoteles en ' + ciudad + ', Italia')}`;
export const enlaceBooking = v => `https://www.booking.com/searchresults.html?${new URLSearchParams({ ss: v.ciudad + ', Italia', checkin: v.entrada, checkout: v.salida, group_adults: v.adultos, no_rooms: 1, group_children: 0 })}`;
// Solo https y sin credenciales; la web oficial viene de la ficha del lugar (websiteUri) cuando se conoce.
export function webOficial(url) {
  try { const u = new URL(String(url || '')); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
// Maps no admite fechas en la URL de búsqueda (la doc de Maps URLs no las define): fechas_prellenadas = false.
export function enlaces(b) {
  const r = validarBusqueda(b); if (!r.ok) return r;
  const v = r.v, web = webOficial(b.web);
  const lista = [
    { id: 'maps', titulo: 'Google Maps: hoteles en ' + v.ciudad, url: enlaceMaps(v.ciudad), fechas_prellenadas: false },
    { id: 'booking', titulo: 'Booking.com', url: enlaceBooking(v), fechas_prellenadas: true },
  ];
  if (web) lista.push({ id: 'oficial', titulo: 'Web oficial' + (b.nombre ? ': ' + String(b.nombre).slice(0, 60) : ''), url: web, fechas_prellenadas: false });
  return { ok: true, enlaces: lista, pago: 'en el sitio del proveedor; el asistente no paga' };
}

/**
 * ¿Los importes de esta llave son de prueba? Una llave de producción de LiteAPI empieza con «prod_» (las de prueba, con «sand_»).
 * Ante la duda manda la prueba: solo una llave que se reconoce como de producción, o el ajuste explícito LITEAPI_ENTORNO=produccion, quita el aviso.
 * Devuelve { sandbox, entorno } para declararlo en la respuesta de /buscar; la app lo lee antes de pintar un importe.
 */
export function entornoDeLlave(llave, forzado = '') {
  const f = String(forzado || '').trim().toLowerCase();
  if (f === 'prueba' || f === 'sandbox') return { sandbox: true, entorno: 'prueba' };
  if (f === 'produccion') return { sandbox: false, entorno: 'produccion' };
  const real = /^prod_/i.test(String(llave || '').trim());
  return real ? { sandbox: false, entorno: 'produccion' } : { sandbox: true, entorno: 'prueba' };
}
