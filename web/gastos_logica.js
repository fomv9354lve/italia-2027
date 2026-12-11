// Lógica pura de la pestaña Gastos (ola 1, paquete 4). Sin DOM ni estado global: se prueba en Node (scripts/prueba_ola1_gastos.mjs).
import { esRealDinero, esPrueba, aEur, esLiquidacion, signoPago, reembolsaDe, aCentavosEur } from './reglas.js';

const vivos = xs => (xs || []).filter(x => x && !x.borrado);
const reales = xs => vivos(xs).filter(esRealDinero); // filas de prueba fuera de todo cálculo de dinero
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
  const r = { pendientes: [], compartido: 0, osv: 0, lau: 0, sinRepartir: 0, n: { compartido: 0, osv: 0, lau: 0, sinRepartir: 0 } }, ids = new Set(), idsVivos = new Set(reales(pagos).map(p => p.id).filter(i => i != null));
  for (const p of reales(pagos)) {
    if (p.id != null) { if (ids.has(p.id)) continue; ids.add(p.id); }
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
// [ola 3, LED-251/252] Cada cosa cuenta UNA vez: un pago ligado a una reserva (mismo comercio que el hotel, mismo importe en la categoría, o plan_id de la actividad)
// descuenta lo ya pagado del estimado de esa línea. estimado.total es solo lo que FALTA por pagar; estimado.bruto es lo estimado antes de descontar; totalViaje = pagado + por pagar.
// No inventa nada: lo que no tiene costo se cuenta aparte y las comidas no entran (no hay dato).
const PALABRAS_GENERICAS = /\b(hotel|albergo|hostel|residence|residenza|casa|b ?& ?b|bnb|prueba|test|apartamento|apartment|apartahotel|posada|the|de|di|del|da|la|il|le)\b/g;
const nucleo = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' ').replace(PALABRAS_GENERICAS, ' ').replace(/[^a-z0-9]/g, '');
// [R9 vuelta 3, S9] Respaldo por nombre de un hotel: el concepto del pago debe CONTENER el nombre distintivo del hotel (sin palabras genéricas), de 4 letras o más, o ser su nombre completo. Nunca al revés.
const nombreDeHotel = (concepto, hotel) => { const x = nucleo(concepto), y = nucleo(hotel); return (y.length >= 4 && x.includes(y)) || (norm(concepto).length >= 6 && norm(concepto) === norm(hotel)); }; // o el concepto es el nombre completo del hotel, tal cual
const mismoNombre = (a, b) => { const x = nucleo(a), y = nucleo(b); return x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x)); };
export function consolidado({ pagos, hoteles, traslados, plan, presupuesto, tc, noches, tramos, comidas }) {
  const pagado = porTipo(pagos, tc), total = pagado.compartido + pagado.osv + pagado.lau + pagado.sinRepartir;
  const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(+v) || +v < 0) ? null : +v;
  const idsV = new Set(reales(pagos).map(p => p.id).filter(i => i != null));
  const libres = reales(pagos).filter(p => !esLiquidacion(p) && signoPago(p, idsV) !== 0).map(p => ({ p, eur: signoPago(p, idsV) * aEur(p, tc), usado: false })).filter(x => x.eur != null && Number.isFinite(x.eur));
  const toma = f => { // suma en euros los pagos aún sin ligar que cumplen f y los marca como ligados (un pago descuenta una sola línea)
    const xs = libres.filter(x => !x.usado && f(x.p, x.eur)); xs.forEach(x => { x.usado = true; });
    return xs.reduce((s, x) => s + cent(x.eur), 0) / 100;
  };
  const linea = (x, etiqueta, d, ligar) => { const costo = num(x.costo_eur), ligado = ligar(x, costo); return { id: x.id, etiqueta, costo, d, pagado: ligado, porPagar: costo === null ? 0 : Math.max(0, Math.round((costo - ligado) * 100) / 100) }; };
  const igualImporte = (eur, costo) => costo !== null && cent(eur) === cent(costo);
  // [r9, C04.3] Un pago se liga al hotel por su identificador (bruto.hotel_id, sin migración). Primero van todos los ligados por id, para que ningún hotel se lleve el pago de otro;
  // solo si el hotel no tiene pagos ligados se prueba el respaldo: coincidencia por nombre y, después, por importe en la categoría de hospedaje. `ligadoPor` dice cuál fue.
  const idDe = x => p => p.bruto?.hotel_id != null && String(p.bruto.hotel_id) === String(x.id);
  const hv = vivos(hoteles), ligadoPor = new Map(), porId = new Map(hv.map(x => { const n = libres.filter(l => !l.usado && idDe(x)(l.p)).length; return [x.id, n ? { n, eur: toma(idDe(x)) } : null]; }));
  const h = hv.map(x => { const l = linea(x, [x.nombre, x.ciudad].filter(Boolean).join(', '), x.d ?? x.desde ?? null, (x, costo) => {
    const i = porId.get(x.id); if (i) { ligadoPor.set(x.id, 'id'); return i.eur; }
    if (esPrueba(x)) return 0; // una fila de prueba nunca liga con dinero real
    const a = toma(p => nombreDeHotel(p.comercio, x.nombre)), b = toma((p, eur) => p.categoria === 'hospedaje' && igualImporte(eur, costo));
    if (a || b) ligadoPor.set(x.id, a ? 'nombre' : 'importe');
    return a + b;
  }); return { ...l, ligadoPor: ligadoPor.get(x.id) || null }; });
  const t = vivos(traslados).map(x => linea(x, [x.de, x.a].filter(Boolean).join(' → '), x.d ?? x.desde ?? null, (x, costo) => toma((p, eur) => mismoNombre(p.comercio, x.medio) && igualImporte(eur, costo) || (p.categoria === 'transporte' && igualImporte(eur, costo)))));
  const hayCostoPlan = (plan || []).some(x => x && 'costo_eur' in x); // la columna llega con la migración de la ola 1: sin ella no se dice nada de actividades
  const a = vivos(plan).filter(x => num(x.costo_eur) > 0).map(x => linea(x, x.txt || x.lugar || '', x.d ?? null, (x, costo) => toma((p, eur) => p.plan_id != null && p.plan_id === x.id)));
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
  const idsV = new Set(reales(pagos).map(p => p.id).filter(i => i != null)), r = {}, ids = new Set();
  for (const p of reales(pagos)) {
    if (!p.categoria || esLiquidacion(p)) continue;
    if (p.id != null) { if (ids.has(p.id)) continue; ids.add(p.id); }
    const sg = signoPago(p, idsV), m = aEur(p, tc); if (sg === 0 || m == null || !Number.isFinite(m)) continue;
    r[p.categoria] = (r[p.categoria] || 0) + sg * cent(m);
  }
  for (const k of Object.keys(r)) r[k] = r[k] / 100 + 0;
  return r;
}
// [r9, S02.5] Cuánto se puede devolver de un pago: su importe menos lo ya devuelto (en la moneda del pago, centavos enteros). 0 si el original no está vivo.
export function reembolsable(original, pagos) {
  if (!original || original.borrado) return 0;
  const ya = vivos(pagos).filter(p => reembolsaDe(p) === original.id).reduce((s, p) => s + cent(+p.monto), 0);
  return Math.max(0, cent(+original.monto) - ya) / 100;
}
// [r9, S02.3] Origen de la conversión de un pago, para enseñarlo: importe y moneda originales, tasa, fecha y fuente. null si es en euros o no tiene tasa propia.
export function origenTC(p) {
  const m = (p?.moneda || 'EUR').toUpperCase(); if (!p || m === 'EUR') return null;
  const tasa = +p.tc_eur > 0 ? +p.tc_eur : null;
  return { original: +p.monto, moneda: m, eur: p.monto_eur != null && !isNaN(+p.monto_eur) ? +p.monto_eur : (tasa ? aCentavosEur(p.monto, tasa) / 100 : null), tasa, fecha: p.bruto?.tc_fecha || null, fuente: p.bruto?.tc_fuente || (p.fuente === 'banco' ? 'bce' : null) };
}
// [r9, S02.4, T19] Compras ajenas: una importación que la persona marcó «no es mía» (bruto.ajena) se excluye de todo. Se guarda borrada, así que una importación repetida (misma huella) no la trae de vuelta.
export const esAjena = p => p?.bruto?.ajena === true;
export const excluirAjenas = pagos => (pagos || []).filter(p => !esAjena(p));
