// Lógica pura de la pestaña Gastos (ola 1, paquete 4). Sin DOM ni estado global: se prueba en Node (scripts/prueba_ola1_gastos.mjs).
import { esRealDinero, esPrueba, aEur, esLiquidacion, signoPago, reembolsaDe, aCentavosEur, heredaReembolsos, sinRepetidos, devueltoDe } from './reglas.js';
import { PAQUETE } from './paquete.js';

const vivos = xs => (xs || []).filter(x => x && !x.borrado);
const reales = xs => vivos(xs).filter(esRealDinero); // filas de prueba fuera de todo cálculo de dinero
// [v53] Lo que de verdad cuenta: reales, con el reparto de cada reembolso tomado de su original (FIN-01/02) y cada fila repetida una sola vez (FIN-06).
const efectivos = xs => sinRepetidos(heredaReembolsos(reales(xs)));
const cent = x => Math.sign(x) * Math.round(Math.abs(x) * 100 + 1e-9);
export const FUENTES_CAPTURA = ['manual', 'ticket']; // lo que una persona capturó; cualquier otra fuente (banco, aviso, correo…) es una importación
export const esImportado = p => !!p?.fuente && !FUENTES_CAPTURA.includes(p.fuente);
const dia = f => String(f ?? '').slice(0, 10);
const norm = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const dias = (a, b) => Math.abs(Date.parse(dia(a) + 'T12:00:00Z') - Date.parse(dia(b) + 'T12:00:00Z')) / 864e5;
// Dos comercios son compatibles si alguno falta o uno contiene al otro o comparten el arranque (4 letras).
export const comercioCompatible = (a, b) => { const x = norm(a), y = norm(b); return !x || !y || x.includes(y) || y.includes(x) || (x.length >= 4 && y.length >= 4 && x.slice(0, 4) === y.slice(0, 4)); };

// Posibles duplicados entre una importación (aviso del banco, correo) y algo capturado a mano o por foto de ticket.
// Mismo importe al centavo, misma moneda, fechas a lo más a un día y comercio compatible. NUNCA fusiona: solo señala el par para preguntar.
// Dos importaciones iguales o dos capturas iguales no se señalan aquí (pueden ser dos compras legítimas; para las capturas ya avisa el formulario).
// descartados: Set de claves «idA|idB» que la persona ya dijo que son distintas.
export function posiblesDuplicados(pagos, descartados = new Set()) {
  const ps = vivos(pagos), out = [];
  for (const a of ps.filter(esImportado)) for (const b of ps.filter(x => !esImportado(x) && x.id !== a.id)) {
    if (a.moneda !== b.moneda || cent(+a.monto) !== cent(+b.monto) || !(+a.monto > 0)) continue;
    if (dias(a.fecha, b.fecha) > 1 || !comercioCompatible(a.comercio, b.comercio)) continue;
    if (descartados.has(clavePar(a, b))) continue;
    out.push({ importado: a, captura: b });
  }
  return out;
}
export const clavePar = (a, b) => [String(a.id), String(b.id)].sort().join('|');

// Total en euros por tipo de reparto (compartido = a partes iguales; personal = solo de uno). Lo que no tiene reparto ni tipo de cambio no entra.
export function porTipo(pagos, tc) {
  const r = { pendientes: [], compartido: 0, osv: 0, lau: 0, sinRepartir: 0, n: { compartido: 0, osv: 0, lau: 0, sinRepartir: 0 } }, idsVivos = new Set(reales(pagos).map(p => p.id).filter(i => i != null));
  for (const p of efectivos(pagos)) {
    if (esLiquidacion(p)) continue; // liquidar no es gastar
    const sg = signoPago(p, idsVivos); if (sg === 0) continue; // reembolso sin original vivo: no cuenta
    const k = p.reparto === 'mitad' ? 'compartido' : (p.reparto === 'osv' || p.reparto === 'lau') ? p.reparto : 'sinRepartir';
    const m = aEur(p, tc); if (m == null || !Number.isFinite(m)) { r.pendientes.push(p); continue; } // sin conversión confirmada: aparte, nunca se suma a ciegas
    r[k] += sg * cent(m); r.n[k] += sg;
  }
  for (const k of ['compartido', 'osv', 'lau', 'sinRepartir']) r[k] = r[k] / 100 + 0;
  return r;
}

// Consolidado del viaje: lo PAGADO (tabla pagos) y lo ESTIMADO (costo_eur de hoteles, traslados y, si la base ya tiene la columna, actividades).
// [v53, FIN-03] Un pago se liga a una reserva SOLO por vínculo explícito: bruto.hotel_id (hotel), bruto.traslado_id (traslado) o plan_id (actividad). Se acabó adivinar por nombre, importe o categoría:
// un taxi de 45 ya no «paga» un tren de 45, ni un anticipo sin ligar «paga» el hotel por parecerse. Un pago de hospedaje o transporte sin vínculo se cuenta como pagado y se reporta en `noLigado`, sin tocar ninguna línea.
// Un reembolso sigue a su original (misma liga). estimado.total es solo lo que FALTA por pagar de lo ligado; estimado.bruto es lo estimado antes de descontar; totalViaje = pagado + por pagar.
// No inventa nada: lo que no tiene costo se cuenta aparte y las comidas no entran (no hay dato).
export function consolidado({ pagos, hoteles, traslados, plan, presupuesto, tc, noches, tramos, comidas }) {
  const pagado = porTipo(pagos, tc), total = pagado.compartido + pagado.osv + pagado.lau + pagado.sinRepartir;
  const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(+v) || +v < 0) ? null : +v;
  const idsV = new Set(reales(pagos).map(p => p.id).filter(i => i != null));
  const libres = efectivos(pagos).filter(p => !esLiquidacion(p) && signoPago(p, idsV) !== 0).map(p => ({ p, eur: signoPago(p, idsV) * aEur(p, tc), usado: false })).filter(x => x.eur != null && Number.isFinite(x.eur));
  const toma = f => { // suma en euros los pagos aún sin ligar que cumplen f y los marca como ligados (un pago descuenta una sola línea)
    const xs = libres.filter(x => !x.usado && f(x.p, x.eur)); xs.forEach(x => { x.usado = true; });
    return xs.reduce((s, x) => s + cent(x.eur), 0) / 100;
  };
  const linea = (x, etiqueta, d, ligar) => { const costo = num(x.costo_eur), ligado = ligar(x, costo); return { id: x.id, etiqueta, costo, d, pagado: ligado, porPagar: costo === null ? 0 : Math.max(0, Math.round((costo - ligado) * 100) / 100) }; };
  const liga = (campo, x) => p => p.bruto?.[campo] != null && String(p.bruto[campo]) === String(x.id);
  const h = vivos(hoteles).map(x => { const pag = toma(liga('hotel_id', x)); return { ...linea(x, [x.nombre, x.ciudad].filter(Boolean).join(', '), x.d ?? x.desde ?? null, () => pag), ligadoPor: libres.some(l => liga('hotel_id', x)(l.p)) ? 'id' : null }; });
  const t = vivos(traslados).map(x => linea(x, [x.de, x.a].filter(Boolean).join(' → '), x.d ?? x.desde ?? null, x => toma(liga('traslado_id', x))));
  const hayCostoPlan = (plan || []).some(x => x && 'costo_eur' in x); // la columna llega con la migración de la ola 1: sin ella no se dice nada de actividades
  const a = vivos(plan).filter(x => num(x.costo_eur) > 0).map(x => linea(x, x.txt || x.lugar || '', x.d ?? null, (x, costo) => toma((p, eur) => p.plan_id != null && p.plan_id === x.id)));
  // Pagos de hospedaje o transporte que ninguna reserva reclamó: están en «pagado», pero no se sabe a qué reserva pertenecen. Se dicen, no se adivinan.
  const sinLiga = libres.filter(x => !x.usado && (x.p.categoria === 'hospedaje' || x.p.categoria === 'transporte')), noLigado = { n: sinLiga.filter(x => reembolsaDe(x.p) == null).length, total: sinLiga.reduce((s, x) => s + cent(x.eur), 0) / 100 };
  const suma = (ls, k) => Math.round(ls.reduce((s, l) => s + (k === 'costo' ? (l.costo ?? 0) : l[k]), 0) * 100) / 100;
  const grupo = ls => ({ lineas: ls, total: suma(ls, 'porPagar'), bruto: suma(ls, 'costo'), yaPagado: Math.round((suma(ls, 'costo') - suma(ls, 'porPagar')) * 100) / 100, sinCosto: ls.filter(l => l.costo === null).length });
  const gh = grupo(h), gt = grupo(t), ga = { ...grupo(a), disponible: hayCostoPlan, sinCosto: 0 };
  // [r9, S02.1] Comidas: entran al estimado SOLO con el precio en euros, una unidad confirmada (persona, plato o menú), una cantidad y una decisión explícita (decidido === true). Si no, quedan fuera y se cuentan en `fuera`.
  const UNIDADES = ['persona', 'plato', 'menu'];
  const comidasOk = (comidas || []).filter(c => c && num(c.precio_eur) !== null && UNIDADES.includes(c.unidad) && c.decidido === true && +c.cantidad > 0);
  const gc = { total: Math.round(comidasOk.reduce((s, c) => s + cent(num(c.precio_eur) * +c.cantidad), 0)) / 100, incluidas: comidasOk.length, fuera: (comidas || []).length - comidasOk.length };
  const porPagar = Math.round((gh.total + gt.total + ga.total + gc.total) * 100) / 100, meta = num(presupuesto?.total_eur);
  // [r9, Q02] Cobertura: qué parte de lo que el viaje necesita tiene precio. `noches` = lista de noches del viaje (la misma cuenta que usa Trip); `tramos` = cuántos cambios de ciudad piden traslado.
  const cubre = (d, soloConCosto) => vivos(hoteles).some(h => h.desde <= d && d < h.hasta && (!soloConCosto || num(h.costo_eur) !== null));
  const nochesTotal = Array.isArray(noches) ? noches.length : null;
  const nochesSinPrecio = nochesTotal === null ? null : noches.filter(d => !cubre(d, true)).length, nochesSinHotel = nochesTotal === null ? null : noches.filter(d => !cubre(d, false)).length;
  const tramosSinPrecio = Number.isFinite(tramos) ? Math.max(0, tramos - gt.lineas.filter(l => l.costo !== null).length) : gt.sinCosto;
  const completa = (nochesSinPrecio === null ? gh.sinCosto === 0 && gh.lineas.length > 0 : nochesSinPrecio === 0) && tramosSinPrecio === 0 && gh.sinCosto === 0 && gt.sinCosto === 0 && ga.sinCosto === 0;
  const cobertura = { completa, nochesTotal, nochesSinPrecio, nochesSinHotel, tramosSinPrecio, comidasFuera: gc.fuera, comidasIncluidas: gc.incluidas };
  const pagadoTotal = total, totalConocido = Math.round((pagadoTotal + porPagar) * 100) / 100;
  return {
    cobertura, completo: completa, totalConocido,
    // `hayAlgo`: lo único que justifica un «total» en pantalla: hay dinero pagado o un costo conocido por pagar. Con 0 y el futuro desconocido no se presenta total.
    noLigado, // pagos de hospedaje o transporte sin vínculo a una reserva: {n, total} (ya cuentan en pagado)
    hayAlgo: pagadoTotal !== 0 || porPagar > 0 || gh.bruto + gt.bruto + ga.bruto > 0,
    pagado: { total, ...pagado },
    estimado: { hoteles: gh, traslados: gt, actividades: ga, comidas: gc, total: porPagar, bruto: Math.round((gh.bruto + gt.bruto + ga.bruto) * 100) / 100, yaPagado: Math.round((gh.yaPagado + gt.yaPagado + ga.yaPagado) * 100) / 100, hayDatos: gh.bruto + gt.bruto + ga.bruto + gc.total > 0 },
    totalViaje: totalConocido, // lo CONOCIDO (no el total real si `completo` es false): pagado + lo que falta por pagar de lo estimado: cada cosa una vez
    presupuesto: meta, // null si no hay
    restantePagado: meta === null ? null : meta - total, // presupuesto menos lo ya pagado
    restanteEstimado: meta === null ? null : meta - total - porPagar, // presupuesto menos lo pagado y lo que falta por pagar
  };
}

// [ola 3, LED-276] Huella del archivo de una foto: SHA-256 (o, sin crypto.subtle, FNV-1a de 32 bits) con prefijo «img:» para no chocar con las huellas de avisos.
export async function huellaBytes(buf) {
  const u = new Uint8Array(buf);
  try { if (globalThis.crypto?.subtle) return 'img:' + [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', u))].map(b => b.toString(16).padStart(2, '0')).join(''); } catch { }
  let h = 0x811c9dc5; for (const b of u) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return 'img:f' + h.toString(16).padStart(8, '0') + u.length.toString(16);
}
export const baseHuella = h => String(h ?? '').replace(/#\d+$/, '');
// La columna huella es única (también entre filas borradas): si ya hubo un pago con esta imagen y la persona decide registrarlo de todos modos, la huella lleva un sufijo.
export function huellaLibre(h, pagos) {
  if (!h) return null; const usadas = new Set((pagos || []).map(p => p?.huella).filter(Boolean)); let k = 1, c = h;
  while (usadas.has(c)) c = `${h}#${++k}`; return c;
}
const diaLocal = f => { const d = new Date(f); return !String(f).includes('T') || Number.isNaN(+d) ? dia(f) : d.toLocaleDateString('sv'); }; // una fecha sola (AAAA-MM-DD) es de calendario: no pasa por zona horaria
const distDias = (a, b) => Math.min(dias(dia(a), dia(b)), dias(diaLocal(a), diaLocal(b)), dias(dia(a), diaLocal(b)), dias(diaLocal(a), dia(b)));
const esCaptura = p => !esImportado(p);

// [ola 3, LED-276] Posible duplicado de un pago que está por guardarse, en tres niveles (el primero que aplica, de mayor a menor certeza):
//  imagen: la misma foto (huella del archivo). contenido: misma captura (foto o a mano) con mismo comercio parecido, importe, moneda y día (si ambos traen folio, deben coincidir).
//  origen: lo mismo a ±1 día pero venido de otro origen (foto frente a aviso del banco o a un pago a mano).
// Nunca decide: solo señala el existente; la persona elige. nuevo: { monto, moneda, comercio, fecha, folio, huella, fuente }. Los borrados no cuentan.
export function duplicadoDe(nuevo, pagos) {
  const ps = vivos(pagos); if (!nuevo) return null;
  if (nuevo.huella) { const h = baseHuella(nuevo.huella), e = ps.find(p => p.huella && baseHuella(p.huella) === h); if (e) return { nivel: 'imagen', existente: e }; }
  if (!(+nuevo.monto > 0)) return null;
  const folioN = norm(nuevo.folio); let mejor = null;
  for (const p of ps) {
    if (p.moneda !== nuevo.moneda || cent(+p.monto) !== cent(+nuevo.monto) || !comercioCompatible(p.comercio, nuevo.comercio)) continue;
    const d = distDias(p.fecha, nuevo.fecha), folioP = norm(p.bruto?.folio);
    if (folioN && folioP && folioN !== folioP) continue; // dos recibos con folio distinto son dos compras
    const mismoFolio = !!folioN && folioN === folioP;
    const nivel = mismoFolio && d <= 1 ? 'contenido' : esCaptura(p) && (p.fuente || 'manual') === (nuevo.fuente || 'manual') ? (d === 0 ? 'contenido' : null) : d <= 1 ? 'origen' : null;
    if (!nivel) continue;
    if (!mejor || (nivel === 'contenido' && mejor.nivel === 'origen') || (nivel === mejor.nivel && d < mejor.d)) mejor = { nivel, existente: p, d };
  }
  return mejor && { nivel: mejor.nivel, existente: mejor.existente };
}

// [ola 3, G45-02] Fecha fuera de un periodo razonable del viaje: antes del primer pago «previo» razonable (o, si no hay, 120 días antes de salir) o después del regreso (14 días de margen).
// Un pago «previo» solo cuenta como razonable si es de los dos años anteriores a la salida. Una fecha de hoy o de ayer/mañana nunca se cuestiona (se captura en el momento).
// Devuelve null si está bien, o { motivo: 'antes' | 'despues' | 'sin_viaje', desde, hasta } con la ventana usada. Sin viaje cargado: solo lo viejo (más de 2 años) o lejano en el futuro.
export function fechaFueraDeViaje(fecha, viaje, pagos, hoy) {
  const f = dia(fecha), h = dia(hoy); if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
  const suma = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(h) && dias(f, h) <= 2) return null;
  const ini = dia(viaje?.inicio), fin = dia(viaje?.fin);
  if (!ini || !fin) { const desde = /^\d{4}/.test(h) ? suma(h, -730) : null, hasta = /^\d{4}/.test(h) ? suma(h, 366) : null; return desde && (f < desde || f > hasta) ? { motivo: 'sin_viaje', desde, hasta } : null; }
  const previos = vivos(pagos).filter(p => p.previo).map(p => dia(p.fecha)).filter(d => d >= suma(ini, -730) && d <= fin).sort();
  const desde = previos.length && previos[0] < suma(ini, -120) ? previos[0] : suma(ini, -120), hasta = suma(fin, 14);
  return f < desde ? { motivo: 'antes', desde, hasta } : f > hasta ? { motivo: 'despues', desde, hasta } : null;
}

// Última importación (aviso del banco, correo): { fecha, comercio, n } o null si no ha llegado ninguna.
export function ultimaImportacion(pagos) {
  const xs = vivos(pagos).filter(esImportado).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  return xs.length ? { fecha: xs[0].fecha, comercio: xs[0].comercio || null, n: xs.length } : null;
}

// [r9, S02.2] Gasto por categoría en euros (centavos enteros): sin liquidaciones, neto de reembolsos, solo pagos con conversión. Devuelve { categoria: euros }.
export function porCategoria(pagos, tc) {
  const idsV = new Set(reales(pagos).map(p => p.id).filter(i => i != null)), r = {};
  for (const p of efectivos(pagos)) {
    if (!p.categoria || esLiquidacion(p)) continue;
    const sg = signoPago(p, idsV), m = aEur(p, tc); if (sg === 0 || m == null || !Number.isFinite(m)) continue;
    r[p.categoria] = (r[p.categoria] || 0) + sg * cent(m);
  }
  for (const k of Object.keys(r)) r[k] = r[k] / 100 + 0;
  return r;
}
// [r9, S02.5] Cuánto se puede devolver de un pago: su importe menos lo ya devuelto (en la moneda del pago, centavos enteros). 0 si el original no está vivo.
export function reembolsable(original, pagos) {
  if (!original || original.borrado) return 0;
  return Math.max(0, cent(+original.monto) - devueltoDe(original, pagos)) / 100;
}
// [r9, S02.3] Origen de la conversión de un pago, para enseñarlo: importe y moneda originales, tasa, fecha y fuente. null si es en euros o no tiene tasa propia.
export function origenTC(p) {
  const m = (p?.moneda || PAQUETE.dinero.base).toUpperCase(); if (!p || m === PAQUETE.dinero.base) return null;
  const tasa = +p.tc_eur > 0 ? +p.tc_eur : null;
  return { original: +p.monto, moneda: m, eur: p.monto_eur != null && !isNaN(+p.monto_eur) ? +p.monto_eur : (tasa ? aCentavosEur(p.monto, tasa) / 100 : null), tasa, fecha: p.bruto?.tc_fecha || null, fuente: p.bruto?.tc_fuente || (p.fuente === 'banco' ? 'bce' : null) };
}
// [r9, S02.4, T19] Compras ajenas: una importación que la persona marcó «no es mía» (bruto.ajena) se excluye de todo. Se guarda borrada, así que una importación repetida (misma huella) no la trae de vuelta.
export const esAjena = p => p?.bruto?.ajena === true;
export const excluirAjenas = pagos => (pagos || []).filter(p => !esAjena(p));

// [v53, FIN-05/07] Tope de un pago capturado, en la moneda capturada. El importador de avisos usa el mismo (ingest/logica.js, MONTO_MAX).
export const MONTO_MAX = PAQUETE.dinero.monto_max;
// Topes por moneda y monedas sin centavos, si la configuración los trae; si no, vale el tope único y dos decimales.
export const topeDe = m => PAQUETE.dinero.topes?.[m] ?? MONTO_MAX, sinCentavos = m => !!PAQUETE.dinero.sin_centavos?.includes(m);
// [v53, FIN-04] Topes de costos y presupuesto: los mismos que los CHECK de supabase/migraciones/2026-12-12_v53_dinero.sql.
export const COSTO_MAX = PAQUETE.dinero.costo_max, PRESUPUESTO_MAX = PAQUETE.dinero.presupuesto_max;
// [v53, FIN-05] Código de error del importe de un formulario, o '' si es válido (la app lo traduce). Mínimo un centavo; el atributo min del campo ya no es lo único que lo impide.
export function errorImporte(v, moneda) {
  const t = String(v ?? '').trim(), m = Number(t);
  if (t === '' || !Number.isFinite(m)) return 'invalido';
  if (m < 0) return 'negativo';
  if (m === 0) return 'cero';
  if (m < 0.01) return 'menos_de_un_centavo';
  if (sinCentavos(moneda) && !Number.isInteger(m)) return 'sin_centavos';
  if (m > topeDe(moneda)) return 'tope';
  return '';
}
// [v53, FIN-01] ¿Se puede guardar esta edición de un pago que ya tiene reembolsos? Regla simple: el importe no baja de lo ya devuelto y la moneda no cambia
// (los reembolsos están en la moneda del original; si hay que cambiarlas, primero se quitan). Devuelve '' si está bien, o { codigo, devuelto }.
export function errorEdicionPago(original, nuevo, pagos) {
  const dev = devueltoDe(original, pagos); if (!dev) return '';
  if (nuevo?.moneda && original?.moneda && nuevo.moneda !== original.moneda) return { codigo: 'moneda_con_reembolsos', devuelto: dev / 100 };
  if (cent(+nuevo?.monto) < dev) return { codigo: 'menos_que_devuelto', devuelto: dev / 100 };
  return '';
}

// [v53, ARQ-03] Conversión a EUR: UNA sola regla para el cliente y el servidor. Esto es copia literal de supabase/functions/ingest/logica.js (REFERENCIA_EUR, BANDA_TASA, DIAS_TASA, urlCotizacion, validarCotizacion);
// la CSP y el service worker no dejan importar entre carpetas, así que scripts/prueba_v53_dinero.mjs compara los dos textos y falla si se separan. Base fija EUR, tasa del día del gasto (hasta 7 días antes), banda de ±25 % de una referencia.
// Referencias aproximadas de diciembre de 2026 (unidades de la moneda por 1 EUR). Son una banda de cordura, no la tasa usada.
export const REFERENCIA_EUR = { fecha: '2026-12-09', fuente: 'BCE eurofxref-daily', USD: 1.088, MXN: 21.5384, CAD: 1.5491 };
export const BANDA_TASA = 0.25, DIAS_TASA = 7;
export function urlCotizacion(moneda, fechaIso, hoy) {
  if (moneda === 'EUR') return null;
  const dia = typeof fechaIso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fechaIso) ? fechaIso.slice(0, 10) : hoy;
  return `https://api.frankfurter.dev/v1/${dia}?from=EUR&symbols=${moneda}`;
}
export function validarCotizacion(r, moneda, diaGasto) {
  const ref = REFERENCIA_EUR[moneda];
  if (!ref) return { pendiente: 'moneda_sin_referencia' };
  if (!r || typeof r !== 'object' || r.base !== 'EUR' || (r.amount != null && r.amount !== 1)) return { pendiente: 'base_no_eur' };
  const tc = r.rates?.[moneda], fecha = r.date;
  if (typeof tc !== 'number' || !Number.isFinite(tc)) return { pendiente: 'tasa_invalida' };
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{4}-\d{2}-\d{2}$/.test(diaGasto || '')) return { pendiente: 'fecha_invalida' };
  const minimo = new Date(Date.parse(diaGasto + 'T00:00:00Z') - DIAS_TASA * 864e5).toISOString().slice(0, 10);
  if (fecha > diaGasto || fecha < minimo) return { pendiente: 'fecha_fuera_de_ventana' };
  if (tc < ref * (1 - BANDA_TASA) || tc > ref * (1 + BANDA_TASA)) return { pendiente: 'tasa_fuera_de_banda' };
  return { tc, fecha };
}
