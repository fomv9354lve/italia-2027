// «Elegir hotel»: compara cada candidato contra el plan real de la pareja. Lógica pura, sin DOM ni red: hoteles_eval_ui.js la pinta.
// Minutos a pie = distM × 1.3 (calle) a 4.5 km/h: aproximado, siempre redondeado a 5 y rotulado «aprox.». Nada de precisión inventada.
// Un dato desconocido NUNCA suma como bueno: puntúa 0 en su criterio y sale en `faltan_datos`. Datos inválidos (coordenadas, escalas) se descartan, no se arreglan.
import { distM } from './tiempos.js';
import { CIUDAD_CON_PUENTES } from '../paquete.js';

export const FACTOR_CALLE = 1.3;
export const KMH_PIE = 4.5;
export const PASO_MIN = 5;
export const PESOS_DEFECTO = Object.freeze({ ubicacion: 0.4, silencio: 0.2, calidad: 0.2, precio: 0.2 });
export const NIVELES = Object.freeze(['€€', '€€€', '€€€€']);
const CRITERIOS = Object.freeze({ ubicacion: ['ubicación', 'location'], silencio: ['silencio', 'quietness'], calidad: ['calificación reciente', 'recent rating'], precio: ['precio', 'price'] });
export const UMBRAL_EXCURSION_M = 3000;  // una actividad a más de esto del núcleo del plan es excursión: no cuenta a pie
export const TOPE_PIE_MIN = 25;          // un tramo a pie de más de esto se hace en taxi o metro; la penalización se detiene aquí
export const TOPE_MALETA_MIN = 15;       // con maleta, más de esto es taxi
const SOLO = new Set(['osv', 'lau', 'ambos']);
const RUIDO = /ruid|movida|discoteca|vida nocturna|noise|noisy|loud|nightlife/i;
const NO_RUIDO_DE_VERDAD = /aire|aparato|portátil|ventilador|air.?con/i;
const taxiDe = w => r5(5 + w * KMH_PIE / 20);       // taxi ≈ 5 min de espera + 20 km/h sobre la misma calle

const coordOk = (la, lo) => typeof la === 'number' && typeof lo === 'number' && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
const num = x => typeof x === 'number' && Number.isFinite(x) ? x : null;
const txt = s => (typeof s === 'string' && s.trim() ? s.trim() : null);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const r5 = m => Math.round(m / PASO_MIN) * PASO_MIN;
const aMin = h => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h ?? '').trim()); return m && +m[1] <= 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const enteros = xs => [...new Set((Array.isArray(xs) ? xs : []).filter(Number.isInteger))].sort((a, b) => a - b);
const mediana = xs => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const pieMin = (a, b) => distM(a, b) * FACTOR_CALLE / 1000 / KMH_PIE * 60;
const resumen = xs => {
  if (!xs.length) return null;
  const med = r5(mediana(xs)), peor = r5(Math.max(...xs)), largos = xs.filter(x => x > TOPE_PIE_MIN);
  return { n: xs.length, mediana: med, peor, aprox: true, taxi_n: largos.length, taxi_min: largos.length ? taxiDe(Math.max(...largos)) : null };
};
/** Ruido que consta en `contras` (frase o null). Ignora el ruido de un aparato de aire. */
export const contraRuido = h => (Array.isArray(h && h.contras) ? h.contras : []).find(c => typeof c === 'string' && RUIDO.test(c) && !NO_RUIDO_DE_VERDAD.test(c)) || null;
const VUELO = /aterriz|aeropuert|aeroport|airport|\blands?\b|\blanding\b|vuelo|flight|despeg|take.?off|fiumicino|ciampino|marco polo/i;
const esVuelo = r => VUELO.test(`${r.txt || ''} ${r.lugar || ''}`);
/** Núcleo del plan: el grupo de actividades más numeroso dentro del umbral. Lo demás son excursiones. */
function separarExcursiones(act, umbral) {
  if (!act.length) return { nucleo: [], fuera: [] };
  let mejor = null;
  for (const a of act) {
    const grupo = act.filter(b => distM(a, b) <= umbral);
    if (!mejor || grupo.length > mejor.length) mejor = grupo;
  }
  return { nucleo: mejor, fuera: act.filter(a => !mejor.includes(a)) };
}
const recortar = (s, n = 90) => { const t = txt(s); return t ? (t.length > n ? t.slice(0, n - 1) + '…' : t) : null; };

/** Lectura del silencio: { score 0..1, valor, evidencia, url, sin_cita } o null si no se sabe. Sin cita no pasa de 0.5. */
export function lecturaSilencio(hotel) {
  const s = hotel && hotel.pareja && hotel.pareja.silencio;
  if (!s || typeof s !== 'object') return null;
  const v = s.valor;
  let score = null;
  if (typeof v === 'boolean') score = v ? 1 : 0;
  else if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10) score = v <= 1 ? v : v / 10;
  else if (typeof v === 'string') {
    const t = v.toLowerCase();
    if (/ruid|noisy|loud|bajo|low|malo/.test(t)) score = 0;
    else if (/mixt|mezcl|mixed/.test(t)) score = 0.4;
    else if (/medi|moder|regular/.test(t)) score = 0.5;
    else if (/silenc|quiet|tranquil|alto|high|bueno/.test(t)) score = 1;
  }
  if (score == null) return null;
  const evidencia = recortar(s.evidencia), sin_cita = !evidencia, ruido = contraRuido(hotel);
  const tope = Math.min(sin_cita ? 0.5 : 1, ruido ? 0.4 : 1);
  const final = Math.min(score, tope);
  return { score: final, valor: typeof v === 'string' ? recortar(v, 40) : v, evidencia, url: txt(s.url), sin_cita, ruido_contra: ruido, pro: final >= 0.75 && !sin_cita && !ruido };
}

/** Calificaciones válidas (valor dentro de escala). Pesa 1 si es de los últimos 18 meses, 0.5 si es vieja o sin fecha. */
export function lecturaCalidad(hotel, hoy = new Date()) {
  const lista = (Array.isArray(hotel && hotel.calificaciones) ? hotel.calificaciones : []).map(c => {
    const valor = num(c && c.valor), escala = num(c && c.escala);
    if (valor == null || escala == null || escala <= 0 || valor < 0 || valor > escala) return null;
    const t = typeof c.fecha === 'string' ? Date.parse(c.fecha) : NaN;
    const meses = Number.isFinite(t) ? (hoy.getTime() - t) / (30.44 * 864e5) : null;
    return { fuente: txt(c.fuente), valor, escala, fecha: Number.isFinite(t) ? c.fecha : null, url: txt(c.url), norm: valor / escala, t: Number.isFinite(t) ? t : -Infinity, reciente: meses != null && meses <= 18 };
  }).filter(Boolean);
  if (!lista.length) return null;
  const pesoTotal = lista.reduce((a, c) => a + (c.reciente ? 1 : 0.5), 0);
  const prom = lista.reduce((a, c) => a + c.norm * (c.reciente ? 1 : 0.5), 0) / pesoTotal;
  const hayReciente = lista.some(c => c.reciente);
  const mejor = [...lista].sort((a, b) => b.t - a.t || b.norm - a.norm)[0];
  return { score: clamp((prom - 0.6) / 0.35) * (hayReciente ? 1 : 0.5), mejor, reciente: hayReciente, n: lista.length };
}

/**
 * Evalúa un hotel contra el plan. `plan`: filas { d, h, quien, txt, lat, lng }; `noches`: días que se quieren cubrir (por omisión, las del hotel).
 * Devuelve { aprox:true, noches_cubiertas:[d], noches_sin_cubrir:[d],
 *  a_pie: { osv, lau, ambos, todos } cada uno { n, mediana, peor, aprox, taxi_n, taxi_min } o null (minutos redondeados a 5; no incluye excursiones) | null si el hotel no tiene coordenadas,
 *  primera_salida: { por_dia:[{d,min}], mediana, peor, aprox } | null,
 *  a_llegada: { min, aprox, puentes|null, nombre, tipo, dias:[llegada, salida] } | null,
 *  actividades_descartadas, faltan_datos:[clave] }.
 */
export function evaluarHotel(hotel, { plan = [], noches, umbral_excursion_m = UMBRAL_EXCURSION_M } = {}) {
  const h = hotel && typeof hotel === 'object' ? hotel : {};
  const faltan = [];
  const propias = enteros(h.noches), pedidas = noches == null ? propias : enteros(noches);
  const cubiertas = pedidas.filter(d => propias.includes(d)), sin = pedidas.filter(d => !propias.includes(d));
  if (!pedidas.length) faltan.push('noches'); else if (sin.length) faltan.push('noches_sin_cubrir');
  const hc = coordOk(h.lat, h.lng);
  if (!hc) faltan.push('coordenadas_hotel');

  // actividades de los días de sus noches, con coordenadas válidas
  let descartadas = 0;
  const act = [];
  (Array.isArray(plan) ? plan : []).forEach((r, i) => {
    if (!r || r.borrado || !cubiertas.includes(r.d) || !SOLO.has(r.quien)) return;
    if (esVuelo(r)) return; // llegada o salida por aeropuerto: no es un destino a pie ni una excursión
    if (!coordOk(r.lat, r.lng)) { descartadas++; return; }
    act.push({ d: r.d, quien: r.quien, h: aMin(r.h), lat: r.lat, lng: r.lng, i });
  });
  const umbral = Number.isFinite(umbral_excursion_m) && umbral_excursion_m > 0 ? umbral_excursion_m : UMBRAL_EXCURSION_M;
  const { nucleo, fuera } = separarExcursiones(act, umbral);
  let a_pie = null, primera = null, excursiones = [];
  const l0 = h.llegada && typeof h.llegada === 'object' && coordOk(h.llegada.lat, h.llegada.lng) ? h.llegada : null;
  if (hc) {
    const m = a => pieMin(h, a);
    const por = q => resumen(nucleo.filter(a => q === 'todos' || a.quien === q).map(m));
    a_pie = { osv: por('osv'), lau: por('lau'), ambos: por('ambos'), todos: por('todos') };
    const dias = cubiertas.map(d => {
      const a = nucleo.filter(x => x.d === d && x.h != null).sort((p, q) => p.h - q.h || p.i - q.i)[0];
      return a ? { d, min: r5(m(a)) } : null;
    }).filter(Boolean);
    for (const d of [...new Set(fuera.map(x => x.d))]) {
      const w = l0 ? pieMin(h, l0) : null;
      excursiones.push({ d, n: fuera.filter(x => x.d === d).length, min: w == null ? null : r5(w), taxi: w != null && w > TOPE_MALETA_MIN, taxi_min: w != null && w > TOPE_MALETA_MIN ? taxiDe(w) : null, salida: l0 ? txt(l0.nombre) : null });
    }
    if (fuera.length && !l0) faltan.push('llegada_para_excursion');
    if (dias.length) primera = { por_dia: dias, mediana: r5(mediana(dias.map(x => x.min))), peor: Math.max(...dias.map(x => x.min)), aprox: true };
  }
  if (cubiertas.length && !nucleo.length) faltan.push('plan_con_coordenadas');

  // llegada con maleta: estación o embarcadero, el día de entrada y el de salida
  const l = h.llegada && typeof h.llegada === 'object' ? h.llegada : null;
  let a_llegada = null;
  if (!l) faltan.push('llegada');
  else if (!coordOk(l.lat, l.lng)) faltan.push('coordenadas_llegada');
  else if (hc && cubiertas.length) {
    const w = pieMin(h, l), taxi = w > TOPE_MALETA_MIN;
    const entero = x => Number.isInteger(x) && x >= 0 ? x : null;
    const puentes = entero(l.puentes_desde_llegada) ?? entero(l.puentes_venecia);   // el campo viejo equivale a «desde la llegada»
    a_llegada = { min: r5(w), aprox: true, taxi, taxi_min: taxi ? taxiDe(w) : null, puentes, puentes_desde_llegada: puentes, puentes_a_pie_desde_estacion: entero(l.puentes_a_pie_desde_estacion),
      nombre: txt(l.nombre), tipo: txt(l.tipo), linea: txt(l.linea), dias: [cubiertas[0], cubiertas[cubiertas.length - 1] + 1] };
  }
  if (l && h.ciudad === CIUDAD_CON_PUENTES && !(Number.isInteger(l.puentes_desde_llegada) && l.puentes_desde_llegada >= 0) && !(Number.isInteger(l.puentes_venecia) && l.puentes_venecia >= 0)) faltan.push('puentes_venecia');

  const p = num(h.precio_noche_ref_eur && h.precio_noche_ref_eur.valor);
  if (!(p > 0)) faltan.push('precio');
  if (!lecturaSilencio(h)) faltan.push('silencio');
  if (!lecturaCalidad(h)) faltan.push('calificaciones');
  if (!txt(h.cancelacion)) faltan.push('cancelacion');
  for (const k of ['cama_matrimonial', 'ascensor', 'aire', 'desayuno_vegetariano']) if (typeof (h.pareja || {})[k] !== 'boolean') faltan.push(k);

  return { aprox: true, noches_cubiertas: cubiertas, noches_sin_cubrir: sin, a_pie, primera_salida: primera, excursiones, a_llegada, actividades_descartadas: descartadas, faltan_datos: faltan };
}

/**
 * Costo estimado de la estancia: precio de referencia × noches (+ tassa si se conoce el monto por persona y noche).
 * `noches`: número o lista de días; por omisión, las del hotel. Siempre estimado, redondeado a 5 €.
 * Devuelve { total|null, por_noche|null, noches, tassa:{incluida, total|null, pendiente}, estimado:true, precio_estimado, falta|null }.
 */
export function costoTotal(hotel, noches, { adultos = 2 } = {}) {
  const h = hotel && typeof hotel === 'object' ? hotel : {};
  const n = typeof noches === 'number' ? (Number.isInteger(noches) && noches > 0 ? noches : 0) : enteros(noches ?? h.noches).length;
  const pr = h.precio_noche_ref_eur || {}, p = num(pr.valor);
  const ta = h.pareja && h.pareja.tassa_aparte;
  const pend = ta === true, tp = num(ta) > 0 ? num(ta) : null;
  const base = { noches: n, estimado: true, aprox: true, precio_estimado: pr.estimado !== false };
  if (!(p > 0) || !n) return { ...base, total: null, por_noche: null, tassa: { incluida: false, total: null, pendiente: pend }, falta: !(p > 0) ? 'precio' : 'noches' };
  const tassa = tp ? tp * n * adultos : 0;
  return { ...base, total: Math.round((p * n + tassa) / 5) * 5, por_noche: Math.round(p), tassa: { incluida: !!tp, total: tp ? Math.round(tassa) : null, pendiente: pend }, falta: null };
}

const frase = (es, en) => ({ es, en });
const pesosEfectivos = pesos => {
  const o = { ...PESOS_DEFECTO };
  for (const k of Object.keys(o)) if (pesos && Number.isFinite(pesos[k]) && pesos[k] >= 0) o[k] = pesos[k];
  return Object.values(o).some(v => v > 0) ? o : { ...PESOS_DEFECTO };
};

function puntuar(h, ev, costo, calidad, silencio, presupuesto) {
  const t = ev.a_pie && ev.a_pie.todos;
  // la distancia a pie tiene techo: pasado TOPE_PIE_MIN se va en taxi o metro y no se sigue castigando
  const pie = t ? 0.7 * (1 - clamp(Math.min(t.mediana, TOPE_PIE_MIN) / 30)) + 0.3 * (1 - clamp(Math.min(t.peor, TOPE_PIE_MIN) / 45)) : null;
  const L = ev.a_llegada;
  const ll = L ? 1 - clamp(Math.min(L.min, TOPE_MALETA_MIN) / 25 + (L.puentes || 0) * 0.12) : null;
  const ubicacion = 0.7 * (pie ?? 0) + 0.3 * (ll ?? 0);
  let precio = 0;
  if (costo.por_noche != null && presupuesto != null) {
    const p = costo.por_noche, b = presupuesto;
    precio = (p <= b ? 1 - 0.4 * p / b : Math.max(0, 0.5 - 2 * (p - b) / b)) * (costo.precio_estimado ? 0.8 : 1);
  }
  return { ubicacion, silencio: silencio ? silencio.score : 0, calidad: calidad ? calidad.score : 0, precio };
}

const plural = (n, a, b) => n === 1 ? a : b;

/** Razones con peso (0..100): las de más peso van primero, y el ruido nunca queda enterrado. */
function razonesDe(h, ev, costo, calidad, silencio, presupuesto) {
  const f = [], c = [];
  const add = (lista, peso, es, en) => lista.push({ es, en: en ?? es, peso });
  const t = ev.a_pie && ev.a_pie.todos;
  if (t) {
    const m = t.mediana;
    if (m <= 15) add(f, 90, `${m} min a pie de media a lo del día (aprox.)`, `${m} min walk on average to the day's plans (approx.)`);
    else if (m > TOPE_PIE_MIN) { const tx = taxiDe(m); add(c, 65, `taxi recomendado (≈${tx} min) a lo del día: a pie serían ${m} min (aprox.)`, `taxi recommended (≈${tx} min) to the day's plans: ${m} min on foot (approx.)`); }
    else if (m > 20) add(c, 65, `${m} min a pie de media a lo del día (aprox.)`, `${m} min walk on average to the day's plans (approx.)`);
    if (t.taxi_n && m <= TOPE_PIE_MIN) add(c, 45, `${t.taxi_n} de ${t.n} tramos conviene hacerlos en taxi (≈${t.taxi_min} min, aprox.)`, `${t.taxi_n} of ${t.n} trips are better by taxi (≈${t.taxi_min} min, approx.)`);
  }
  for (const x of ev.excursiones || []) {
    if (x.min == null) continue;
    const sal = x.salida || 'la estación', salEn = x.salida || 'the station';
    if (x.taxi) add(c, 30, `Día de excursión (día ${x.d}): ${x.min} min a ${sal}; taxi recomendado (≈${x.taxi_min} min)`, `Excursion day (day ${x.d}): ${x.min} min to ${salEn}; taxi recommended (≈${x.taxi_min} min)`);
    else add(f, 30, `Día de excursión (día ${x.d}): ${x.min} min a ${sal} (aprox.)`, `Excursion day (day ${x.d}): ${x.min} min to ${salEn} (approx.)`);
  }
  const L = ev.a_llegada;
  if (L) {
    const pu = L.puentes, pp = L.puentes_a_pie_desde_estacion, nom = L.nombre || 'la estación', nomEn = L.nombre || 'the station';
    const linea = L.linea ? ` (${L.linea})` : '';
    if (pu != null) {
      const extra = pp != null ? [`; a pie desde la estación, ${pp}`, `; on foot from the station, ${pp}`] : ['', ''];
      const es = `${pu} ${plural(pu, 'puente', 'puentes')} desde ${nom}${linea}${extra[0]}`, en = `${pu} ${plural(pu, 'bridge', 'bridges')} from ${nomEn}${linea}${extra[1]}`;
      if (pu >= 3) add(c, 60, es.replace(/^(\d+ \S+)/, '$1 con maleta'), en.replace(/^(\d+ \S+)/, '$1 with luggage'));
      else if (!L.taxi && pu <= 1) add(f, 50, es, en);
      else add(f, 20, es, en);
    }
    if (L.taxi) add(c, 50, `llegada con maleta: taxi recomendado (≈${L.taxi_min} min) desde ${nom}`, `arrival with luggage: taxi recommended (≈${L.taxi_min} min) from ${nomEn}`);
    else if (L.min <= 10 && !(pu > 1) && pu == null) add(f, 50, `${L.min === 0 ? 'a un paso de' : L.min + ' min con maleta desde'} ${nom} (aprox.)`, `${L.min === 0 ? 'steps from' : L.min + ' min with luggage from'} ${nomEn} (approx.)`);
  }
  if (silencio) {
    const ev1 = silencio.evidencia;
    const sil = es => es;
    if (silencio.pro) add(f, 80, `silencio: ${ev1} (cita)`, `quietness: ${ev1} (quote)`);
    else if (silencio.sin_cita) add(c, 40, 'silencio sin cita que lo respalde', 'quietness with no supporting quote');
    else if (silencio.score <= 0.25) add(c, 85, `silencio: ${ev1} (cita)`, `quietness: ${ev1} (quote)`);
    else add(c, 70, `silencio mixto: ${ev1} (cita)`, `mixed quietness: ${ev1} (quote)`);
    void sil;
  }
  const ruido = contraRuido(h);
  if (ruido) { const r = recortar(ruido, 120); add(c, 100, `ruido: ${r}`, `noise: ${r}`); }
  if (calidad) {
    const m = calidad.mejor, fuente = m.fuente || 'sin fuente';
    const fr = [`${m.valor}/${m.escala} en ${fuente}${m.fecha ? ' (' + m.fecha + ')' : ' (sin fecha)'}`, `${m.valor}/${m.escala} on ${fuente}${m.fecha ? ' (' + m.fecha + ')' : ' (undated)'}`];
    if (m.norm >= 0.85 && calidad.reciente) add(f, 70, fr[0], fr[1]);
    else if (m.norm < 0.75 || !calidad.reciente) add(c, 55, fr[0] + (calidad.reciente ? '' : ': no es reciente'), fr[1] + (calidad.reciente ? '' : ': not recent'));
  }
  if (costo.por_noche != null && presupuesto != null) {
    const est = costo.precio_estimado ? ' estimado' : '', estEn = costo.precio_estimado ? ' estimated' : '';
    if (costo.por_noche <= presupuesto) add(f, 60, `dentro del presupuesto: ~${costo.por_noche} €/noche${est}`, `within budget: ~€${costo.por_noche}/night${estEn}`);
    else add(c, 80, `pasa del presupuesto: ~${costo.por_noche} €/noche${est} contra ${presupuesto}`, `over budget: ~€${costo.por_noche}/night${estEn} vs ${presupuesto}`);
  }
  const P = h.pareja || {};
  const si = [['cama_matrimonial', 'cama matrimonial', 'double bed'], ['ascensor', 'ascensor', 'lift'], ['aire', 'aire acondicionado', 'air conditioning'], ['desayuno_vegetariano', 'desayuno vegetariano', 'vegetarian breakfast']];
  for (const [k, es, en] of si) { if (P[k] === true) add(f, 20, es, en); else if (P[k] === false) add(c, 30, `sin ${es}`, `no ${en}`); }
  if (P.tassa_aparte === true) add(c, 25, 'la tassa di soggiorno se paga aparte (monto sin confirmar)', 'tassa di soggiorno is paid separately (amount unconfirmed)');
  if (ev.noches_sin_cubrir.length) add(c, 90, `no cubre las noches ${ev.noches_sin_cubrir.join(', ')}`, `does not cover nights ${ev.noches_sin_cubrir.join(', ')}`);
  for (const x of (Array.isArray(h.contras) ? h.contras : []).filter(x => x !== ruido).slice(0, 2)) { const s = recortar(x, 120); if (s) add(c, 40, s); }
  const nombres = { precio: ['precio', 'price'], silencio: ['silencio', 'quietness'], calificaciones: ['calificaciones', 'ratings'], llegada: ['llegada', 'arrival'], puentes_venecia: ['puentes', 'bridges'], coordenadas_hotel: ['ubicación', 'location'], plan_con_coordenadas: ['plan con coordenadas', 'plan with coordinates'] };
  const sinDato = ev.faltan_datos.filter(k => nombres[k] && !(k === 'precio' && presupuesto == null));
  if (sinDato.length) add(c, 20, `sin dato: ${sinDato.map(k => nombres[k][0]).join(', ')}`, `unknown: ${sinDato.map(k => nombres[k][1]).join(', ')}`);
  const orden = (x, y) => y.peso - x.peso;   // sort estable: a igual peso, el orden de cálculo
  return { f: f.sort(orden), c: c.sort(orden) };
}

/**
 * Ranking explicado. `presupuesto_noche` (€) opcional: sin él no se penaliza el precio y se agrupa por nivel (€€, €€€, €€€€).
 * `pesos` opcional: { ubicacion, silencio, calidad, precio } (se combinan con los de por omisión). `hoy`: Date para «reciente» (por omisión, ahora).
 * Devuelve { aprox:true, agrupado, presupuesto_noche|null, pesos, noches, grupos:[{nivel, ids}],
 *  ranking:[{ pos, id, nombre, grupo, puntaje (0..100, banda de 5), partes:{ubicacion,silencio,calidad,precio} (0..1),
 *   eval, costo, razones_favor:[{es,en}], razones_contra:[{es,en}], empate:{ con:[id], criterio, es, en }|null }] }.
 */
export function compararHoteles(lista, { plan = [], noches, presupuesto_noche, pesos, hoy = new Date(), umbral_excursion_m } = {}) {
  const presupuesto = num(presupuesto_noche) > 0 ? num(presupuesto_noche) : null;
  const w = pesosEfectivos(pesos);
  if (presupuesto == null) w.precio = 0;
  const suma = Object.values(w).reduce((a, b) => a + b, 0);
  const agrupado = presupuesto == null;
  const hs = (Array.isArray(lista) ? lista : []).filter(h => h && typeof h === 'object');
  const filas = hs.map((h, i) => {
    const ev = evaluarHotel(h, { plan, noches, umbral_excursion_m });
    const pedidas = noches == null ? enteros(h.noches) : enteros(noches);
    const costo = costoTotal(h, ev.noches_cubiertas.length || pedidas.length);
    const calidad = lecturaCalidad(h, hoy), silencio = lecturaSilencio(h);
    const partes = puntuar(h, ev, costo, calidad, silencio, presupuesto);
    const cobertura = pedidas.length ? ev.noches_cubiertas.length / pedidas.length : 0;
    const crudo = Object.keys(w).reduce((a, k) => a + w[k] * partes[k], 0) / suma * cobertura * 100;
    const { f, c } = razonesDe(h, ev, costo, calidad, silencio, presupuesto);
    const nivel = NIVELES.includes(h.nivel) ? h.nivel : 'sin_nivel';
    return { i, id: h.id ?? null, nombre: txt(h.nombre) || '', grupo: agrupado ? nivel : null, nivel, puntaje: Math.max(0, Math.min(100, r5(crudo))), partes, eval: ev, costo, razones_favor: f, razones_contra: c };
  });
  const q = x => Math.round(x * 20);
  const orden = k => k == null ? 9 : NIVELES.includes(k) ? NIVELES.indexOf(k) : 8;
  const clave = ['ubicacion', 'silencio', 'calidad', 'precio'];
  const cmp = (a, b) => orden(a.grupo) - orden(b.grupo) || b.puntaje - a.puntaje || (clave.map(k => q(b.partes[k]) - q(a.partes[k])).find(x => x) || 0) || a.nombre.localeCompare(b.nombre) || String(a.id).localeCompare(String(b.id)) || a.i - b.i;
  const orde = [...filas].sort(cmp);
  const quien = r => r.nombre || String(r.id ?? '?');
  orde.forEach((r, i) => {
    r.pos = i + 1; r.empate = null;
    const mismos = orde.filter(o => o.grupo === r.grupo && o.puntaje === r.puntaje && o !== r);
    if (!mismos.length) return;
    const vecino = orde[i + 1] && mismos.includes(orde[i + 1]) ? orde[i + 1] : orde[i - 1];
    const delante = orde.indexOf(vecino) > i;
    const [x, y] = delante ? [r, vecino] : [vecino, r];
    const k = clave.filter(k => w[k] > 0 || k === 'ubicacion').find(k => q(x.partes[k]) !== q(y.partes[k]));
    const nom = mismos.map(quien).join(', ');
    const crit = k ? CRITERIOS[k] : null;
    r.empate = { con: mismos.map(o => o.id), criterio: k || null,
      es: `Empata con ${nom} (${r.puntaje}/100 aprox.); ${crit ? (delante ? 'pasa delante por ' : 'queda detrás por ') + crit[0] : 'sin diferencia en los criterios: orden alfabético'}`,
      en: `Tied with ${nom} (${r.puntaje}/100 approx.); ${crit ? (delante ? 'ranks ahead on ' : 'ranks behind on ') + crit[1] : 'no difference in the criteria: alphabetical order'}` };
  });
  const grupos = agrupado ? [...new Set(orde.map(r => r.grupo))].map(n => ({ nivel: n, ids: orde.filter(r => r.grupo === n).map(r => r.id) })) : [];
  return { aprox: true, agrupado, presupuesto_noche: presupuesto, pesos: w, noches: noches == null ? null : enteros(noches), grupos,
    ranking: orde.map(({ i, nivel, ...r }) => r) };
}
