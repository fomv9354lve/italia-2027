// Ola 1 · paquete Más: lógica pura (sin DOM, sin red) para poder probarla con Node.
// Historial en lenguaje de viajero, exportar los datos propios y razones de contraste.
import { PAQUETE } from './paquete.js';

// Qué tablas se cuentan en el historial y cómo se llaman. Lo que no está aquí (votos, perfil, posiciones, miembros,
// sugerencias, la propia bitácora, slots y candidatas) es operación interna y no se muestra.
const TABLAS = {
  plan: ['a plan item', 'un punto del plan'], hoteles: ['a hotel', 'un hotel'], traslados: ['a transfer', 'un traslado'],
  lugares: ['a place', 'un lugar'], pagos: ['a payment', 'un pago'], tareas: ['a task', 'una tarea'],
  acuerdos: ['an agreement', 'un acuerdo'], presupuesto: ['the budget', 'el presupuesto'],
};
const VERBOS = { add: ['added', 'agregó'], mod: ['changed', 'cambió'], del: ['removed', 'quitó'], back: ['restored', 'restauró'] };

// Nombre legible de la fila afectada (sin ids ni valores internos).
// Dos pagos iguales se distinguen por fecha y quién pagó (P03.1): «Bar, 10 EUR · 4 may · pagó Teo».
// A2: fecha de calendario («4 may», «May 4») en el idioma de la vista, nunca ISO. Con año solo si no es el actual.
export function fechaLegible(v, en = false, ahora = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? '')); if (!m) return String(v ?? '');
  const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
  return d.toLocaleDateString(en ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', ...(+m[1] !== ahora.getFullYear() ? { year: 'numeric' } : {}) });
}
export function tituloCompleto(tabla, f, roles, en = false) {
  if (!f || typeof f !== 'object') return '';
  let t = tabla === 'traslados' ? [f.de, f.a].filter(Boolean).join(' → ')
    : tabla === 'pagos' ? [f.comercio, f.monto != null && f.moneda ? `${f.monto} ${f.moneda}` : ''].filter(Boolean).join(', ')
    : f.txt || f.nombre || f.texto || f.comercio || f.concepto || '';
  t = String(t || '').trim();
  if (tabla === 'pagos' && t) {
    const dia = f.fecha ? String(f.fecha).slice(0, 10) : '', quien = roles?.[f.pagado_por];
    t += (dia ? ` · ${fechaLegible(dia, en)}` : '') + (quien ? ` · ${quien}` : '');
  }
  return t;
}
export function tituloFila(tabla, f, roles, en = false) { return tituloCompleto(tabla, f, roles, en).slice(0, 80); }

// Campos que no se enseñan en el detalle: internos, de control o personales de otra persona.
const OCULTOS = new Set(['id', 'editado', 'editado_por', 'base_editado', 'borrado', 'huella', 'bruto', 'ingesta_clave', 'origen', 'propuesta_por', 'previo', 'creado']);
const ETQ_CAMPO = {
  txt: ['text', 'texto'], h: ['time', 'hora'], d: ['day', 'día'], dur_min: ['minutes', 'minutos'], quien: ['who', 'quién'], lugar: ['place', 'lugar'], nota: ['note', 'nota'],
  nombre: ['name', 'nombre'], ciudad: ['city', 'ciudad'], desde: ['from night', 'desde la noche'], hasta: ['until night', 'hasta la noche'], checkin: ['check-in', 'entrada'], checkout: ['check-out', 'salida'],
  confirmacion: ['confirmation', 'confirmación'], sale: ['leaves', 'sale'], llega: ['arrives', 'llega'], de: ['from', 'de'], a: ['to', 'a'], medio: ['mode', 'medio'], boleto: ['ticket', 'boleto'],
  monto: ['amount', 'monto'], moneda: ['currency', 'moneda'], comercio: ['merchant', 'comercio'], fecha: ['date', 'fecha'], pagado_por: ['paid by', 'pagó'], reparto: ['split', 'reparto'], reservado: ['booked', 'reservado'],
  hecho: ['done', 'hecho'], dueno: ['owner', 'responsable'], costo_eur: ['cost (EUR)', 'costo (EUR)'], direccion: ['address', 'dirección'], texto: ['text', 'texto'], osv: ['agreed (1st)', 'acepta (1.º)'], lau: ['agreed (2nd)', 'acepta (2.º)'], version: ['version', 'versión'],
  lat: ['latitude', 'latitud'], lng: ['longitude', 'longitud'], telefono: ['phone', 'teléfono'], cancela_hasta: ['free cancellation until', 'cancelación gratis hasta'], pagado: ['paid', 'pagado'], estacion_sale: ['leaves from', 'sale de la estación'], estacion_llega: ['arrives at', 'llega a la estación'], numero_servicio: ['service number', 'número de servicio'],
  total_eur: ['total (EUR)', 'total (EUR)'], boleto_obligatorio: ['ticket required', 'boleto obligatorio'], alerta: ['alert', 'alerta'], reserva: ['booking', 'reserva'], tipo: ['type', 'tipo'],
};
// R6-2: una persona se dice por su nombre y un reparto por partes se lee, no sale como código.
const REPARTO_T = { mitad: ['half each', 'mitad y mitad'], ambos: ['both', 'los dos'] };
const verV = (v, en, roles = null) => typeof v === 'string' && roles?.[v] ? roles[v] : typeof v === 'string' && Object.hasOwn(REPARTO_T, v) ? REPARTO_T[v][en ? 0 : 1]
  : v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length && Object.values(v).every(n => ['number', 'string', 'boolean'].includes(typeof n)) ? Object.entries(v).map(([k, n]) => `${roles?.[k] || k}: ${n}`).join(', ')
  : v === null || v === undefined || v === '' ? (en ? '(empty)' : '(vacío)') : typeof v === 'boolean' ? (v ? (en ? 'yes' : 'sí') : 'no') : typeof v === 'object' ? JSON.stringify(v) : String(v);
// Qué cambió: [{ campo, antes, despues }] de un UPDATE (nada en INSERT/DELETE ni en perfil). Valores largos se recortan en la vista, no aquí.
export function detalleCambio(x, en = false, roles = null) {
  const a = String(x?.accion || '').toUpperCase();
  if (x?.tabla === 'perfil' || x?.tabla === 'votos' || !['UPDATE', 'INSERT', 'DELETE'].includes(a)) return [];
  const ant = a === 'INSERT' ? {} : x.antes || {}, des = a === 'DELETE' ? {} : x.despues || {}, i = en ? 0 : 1, r = [];
  // A4: una alta o una baja enseña sus datos con etiqueta (sin los internos ni los vacíos); un campo sin etiqueta se llama «otro dato», nunca por su nombre técnico.
  for (const k of Object.keys(a === 'DELETE' ? x.antes || {} : des)) {
    const v0 = ant[k], v1 = des[k];
    if (OCULTOS.has(k) || JSON.stringify(v0 ?? null) === JSON.stringify(v1 ?? null)) continue;
    if (a !== 'UPDATE' && (!ETQ_CAMPO[k] || (a === 'INSERT' ? v1 : v0) === null || (a === 'INSERT' ? v1 : v0) === '')) continue;
    r.push({ campo: (ETQ_CAMPO[k] || ['another detail', 'otro dato'])[i], antes: verV(v0, en, roles), despues: verV(v1, en, roles), ...(a === 'INSERT' ? { solo: 'despues' } : a === 'DELETE' ? { solo: 'antes' } : {}) });
  }
  return r;
}

// Una fila de bitácora → { t, quien, texto } o null si es una operación interna.
// x: { tabla, accion, quien, t, antes, despues }; roles: { osv: 'Teo', lau: 'Mia' }; en: true para inglés.
export function histFila(x, roles, en) {
  // (P03.1) además del texto: `fila` (identidad), `completo` (título sin recortar) y `detalle` (antes y después).
  const perfil = x?.tabla === 'perfil', tb = perfil ? ['', ''] : TABLAS[x?.tabla]; if (!tb) return null;
  const nom = roles?.[x.quien]; if (!nom) return null; // postgres, funciones y cargas: no son de ninguno de los dos
  const i = en ? 0 : 1, a = String(x.accion || '').toUpperCase(), ant = x.antes || {}, des = x.despues || {};
  // R5-1: toda fila lleva la misma forma (fila, tabla, completo, detalle); las dos salidas cortas no la traían y el historial entero dejaba de pintarse.
  const ficha = (texto, completo = '', detalle = []) => ({ t: x.t, quien: x.quien, texto, fila: x.fila ?? null, tabla: x.tabla, completo, detalle });
  if (perfil) return a === 'DELETE' ? null : ficha(en ? `${nom} updated their travel preferences` : `${nom} actualizó sus preferencias de viaje`);
  if (x.tabla === 'plan' && a === 'UPDATE' && !des.borrado && !ant.borrado && des.h && ant.h && des.h !== ant.h && tituloFila('plan', des, roles))
  {
    const corto = tituloFila('plan', des, roles, en), largo = tituloCompleto('plan', des, roles, en);
    return ficha(en ? `${nom} moved “${corto}” to ${des.h}` : `${nom} movió «${corto}» a las ${des.h}`, largo.length > corto.length ? largo : '', detalleCambio(x, en, roles));
  }
  const v = a === 'INSERT' ? VERBOS.add : a === 'DELETE' ? VERBOS.del
    : des.borrado && !ant.borrado ? VERBOS.del : ant.borrado && !des.borrado ? VERBOS.back : VERBOS.mod;
  const base = a === 'DELETE' ? ant : des, tit = tituloFila(x.tabla, base, roles, en), comp = tituloCompleto(x.tabla, base, roles, en);
  const texto = `${nom} ${v[i]} ${tb[i]}${tit ? (en ? ': “' : ': «') + tit + (en ? '”' : '»') : ''}`;
  return ficha(texto, comp.length > tit.length ? comp : '', detalleCambio(x, en, roles));
}

// Lista final: sin operaciones internas, sin repetidos seguidos, a lo más n.
export function histLista(filas, roles, en, n = 25) {
  const r = [];
  for (const x of filas || []) {
    const h = histFila(x, roles, en); if (!h) continue;
    const p = r[r.length - 1]; if (p && p.texto === h.texto && (p.fila ?? null) === (h.fila ?? null) && Math.abs(new Date(p.t) - new Date(h.t)) < 60e3) continue; // misma frase y misma fila: es el mismo cambio; otra fila (otro pago igual) se conserva
    r.push(h); if (r.length >= n) break;
  }
  return r;
}

// Exportar lo que la app ya tiene cargado: JSON local, nada sale a ningún servidor.
// (B04.7) Solo lo propio y lo compartido del viaje: del perfil, las posiciones y los miembros solo va la fila de quien exporta; de la otra persona, el nombre.
const SOLO_PROPIO = new Set(['perfil', 'posiciones']);
export function paqueteDatos(E, meta = {}, yo = null, en = false) {
  const tablas = {};
  for (const k of Object.keys(E || {}).sort()) {
    const v = E[k];
    if (yo && SOLO_PROPIO.has(k) && Array.isArray(v)) tablas[k] = v.filter(r => r?.rol === yo);
    else if (yo && k === 'miembros' && Array.isArray(v)) tablas[k] = v.map(m => m?.rol === yo ? m : { rol: m?.rol, nombre: m?.nombre });
    else tablas[k] = v;
  }
  return { exportado: new Date().toISOString(), aviso: en ? 'Copy of what the app has loaded on this device. It includes your own profile and what is shared on the trip, not the other person\'s private profile.' : 'Copia de lo que la app tiene cargado en este dispositivo. Incluye tu propio perfil y lo compartido del viaje, no el perfil privado de la otra persona.', ...meta, tablas };
}
export const nombreArchivoDatos = (hoy = new Date()) => `${PAQUETE.app.toLowerCase()}-mis-datos-${hoy.toLocaleDateString('sv')}.json`;

// Contraste WCAG 2.x entre dos colores #rrggbb.
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function luminancia(hex) { const n = parseInt(hex.replace('#', ''), 16); return 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); }
export function contraste(a, b) { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
