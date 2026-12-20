// [v53 DINERO] Copia del oráculo del auditor (FIN_oraculo.mjs) adaptada a las reglas v53: un reembolso hereda el reparto vigente de su original (FIN-01/02), cada fila repetida cuenta una vez en todas las cifras (FIN-06) y Total del viaje liga solo por id (FIN-03). Sale con código 1 si algo falla.
// FIN_oraculo.mjs: oraculo contable independiente (BigInt, centavos enteros, modelo de "posicion neta") contra web/reglas.js y web/gastos_logica.js.
// Uso: nice -n 15 node FIN_oraculo.mjs [semilla] > ../evidencia/FIN/oraculo_salida.txt
import { saldo } from '../web/reglas.js';
import { porTipo, porCategoria, consolidado, duplicadoDe, posiblesDuplicados, reembolsable, fechaFueraDeViaje, errorImporte, errorEdicionPago } from '../web/gastos_logica.js';
const SEED = +(process.argv[2] || 20261212);
// ---------- PRNG ----------
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = xs => xs[Math.floor(rnd() * xs.length)], chance = p => rnd() < p;
// ---------- Oraculo ----------
// decimal exacto de un numero JS (String(x) sin exponente) -> {n: BigInt, s: escala 10^s}
function dec(x) { let t = String(x); if (/e/i.test(t)) { t = Number(x).toFixed(10); } const neg = t.startsWith('-'); if (neg) t = t.slice(1); const [a, b = ''] = t.split('.'); return { n: BigInt(a + b) * (neg ? -1n : 1n), d: 10n ** BigInt(b.length) }; }
// redondeo mitad lejos de cero de num/den (den>0)
function rdiv(num, den) { const neg = num < 0n; const a = neg ? -num : num; let q = a / den; if ((a % den) * 2n >= den) q += 1n; return neg ? -q : q; }
const finito = x => x !== null && x !== undefined && x !== '' && Number.isFinite(+x);
function eurCent(p) { // BigInt centavos | null (sin conversion) | 'NF' (importe no finito)
  if (p.monto_eur != null && finito(p.monto_eur)) { const v = dec(+p.monto_eur); return rdiv(v.n * 100n, v.d); }
  if (p.monto_eur == null && p.bruto?.conversion === 'pendiente') return null;
  const mon = (p.moneda || 'EUR').toUpperCase();
  if (mon === 'EUR') { if (!finito(p.monto)) return 'NF'; const v = dec(+p.monto); return rdiv(v.n * 100n, v.d); }
  if (!(+p.tc_eur > 0)) return null;
  if (!finito(p.monto)) return 'NF';
  const m = dec(+p.monto), t = dec(+p.tc_eur); // monto/tc*100 = m.n*t.d*100 / (m.d*t.n)
  return rdiv(m.n * t.d * 100n, m.d * t.n);
}
const esPrueba = p => p.origen === 'prueba' || p.fuente === 'prueba';
const esLiq = p => p.categoria === 'liquidacion' || p.bruto?.tipo === 'liquidacion';
function oraculo(pagos) {
  const vivos0 = pagos.filter(p => p && !p.borrado && !esPrueba(p)), porIdO = new Map(vivos0.filter(p => p.id != null).map(p => [p.id, p]));
  // v53: el reembolso toma pagador, reparto y categoria de su original vivo
  const vivos = vivos0.map(p => { const o = p.bruto?.reembolsa != null ? porIdO.get(p.bruto.reembolsa) : null; return o ? { ...p, pagado_por: o.pagado_por, reparto: o.reparto ?? null, categoria: o.categoria ?? null } : p; });
  const idsVivos = new Set(vivos.map(p => p.id).filter(i => i != null));
  const R = { gastado: 0n, liquidado: 0n, saldo: 0n, costo: { osv: 0n, lau: 0n }, sinTC: 0, incompletos: 0, sueltos: 0, tipo: { compartido: 0n, osv: 0n, lau: 0n, sinRepartir: 0n }, pendTipo: 0, cat: {}, paid: { osv: 0n, lau: 0n }, share: { osv: 0n, lau: 0n } };
  const ids = new Set(), huellas = new Set(), idsT = new Set(), idsC = new Set();
  const signo = p => { const o = p.bruto?.reembolsa; return o == null ? 1n : idsVivos.has(o) ? -1n : 0n; };
  // porTipo y porCategoria: dedup por id y por huella (v53: misma regla que el saldo)
  const hT = new Set(), hC = new Set();
  for (const p of vivos) {
    if (p.id != null) { if (idsT.has(p.id)) continue; idsT.add(p.id); }
    if (p.huella) { if (hT.has(p.huella)) continue; hT.add(p.huella); }
    if (esLiq(p)) continue; const sg = signo(p); if (sg === 0n) continue;
    const e = eurCent(p); if (e === null || e === 'NF') { R.pendTipo++; continue; }
    const k = p.reparto === 'mitad' ? 'compartido' : (p.reparto === 'osv' || p.reparto === 'lau') ? p.reparto : 'sinRepartir';
    R.tipo[k] += sg * e;
  }
  for (const p of vivos) {
    if (p.id != null) { if (idsC.has(p.id)) continue; idsC.add(p.id); }
    if (p.huella) { if (hC.has(p.huella)) continue; hC.add(p.huella); }
    if (!p.categoria || esLiq(p)) continue;
    const sg = signo(p), e = eurCent(p); if (sg === 0n || e === null || e === 'NF') continue;
    R.cat[p.categoria] = (R.cat[p.categoria] || 0n) + sg * e;
  }
  for (const p of vivos) { // saldo: dedup por id y por huella
    if (p.id != null) { if (ids.has(p.id)) continue; ids.add(p.id); }
    if (p.huella) { if (huellas.has(p.huella)) continue; huellas.add(p.huella); }
    const sg = signo(p); if (sg === 0n) { R.sueltos++; continue; }
    const e = eurCent(p); if (e === null) { R.sinTC++; continue; }
    if (e === 'NF') { if (p.reparto) R.incompletos++; continue; }
    const c = sg * e, liq = esLiq(p);
    if (!liq) R.gastado += c;
    if (!p.reparto) continue;
    if (!['mitad', 'osv', 'lau'].includes(p.reparto) || !['osv', 'lau'].includes(p.pagado_por)) { R.incompletos++; continue; }
    const otro = p.pagado_por === 'osv' ? 'lau' : 'osv', a = c < 0n ? -c : c, neg = c < 0n;
    let sPag, sOtro;
    if (p.reparto === 'mitad') { sOtro = a / 2n; sPag = a - sOtro; } else if (p.reparto === p.pagado_por) { sPag = a; sOtro = 0n; } else { sPag = 0n; sOtro = a; }
    if (neg) { sPag = -sPag; sOtro = -sOtro; }
    R.paid[p.pagado_por] += c; R.share[p.pagado_por] += sPag; R.share[otro] += sOtro;
    if (!liq) { R.liquidado += c; R.costo[p.pagado_por] += sPag; R.costo[otro] += sOtro; }
  }
  R.saldo = R.paid.osv - R.share.osv; // positivo: lau le debe a osv
  R.conserva = (R.paid.osv + R.paid.lau) - (R.share.osv + R.share.lau) === 0n && R.saldo === -(R.paid.lau - R.share.lau);
  return R;
}
const E = b => Number(b) / 100;
// ---------- Generador ----------
let seq = 0;
function genPago(prev) {
  const id = chance(0.02) && prev.length ? pick(prev).id : 'p' + (seq++);
  const tipoMonto = rnd();
  let c = tipoMonto < .03 ? 0 : tipoMonto < .06 ? -ri(1, 50000) : tipoMonto < .12 ? ri(1, 99) : tipoMonto < .9 ? ri(100, 60000) : tipoMonto < .97 ? ri(60000, 10000000) : ri(10000000, 100000000000);
  const mon = chance(.55) ? 'EUR' : pick(['MXN', 'USD', 'CAD', 'MXN', 'USD', 'GBP']);
  const p = { id, monto: c / 100, moneda: mon, fecha: pick(['2032-05-04T10:00:00Z', '2032-05-10', '2032-04-01', '2032-06-30T23:59:00Z', '2020-01-01', null, '2032-05-04T10:00:00Z']), pagado_por: chance(.9) ? pick(['osv', 'lau']) : pick(['ambos', null, 'x', '']), reparto: chance(.15) ? pick([null, '']) : chance(.04) ? pick(['ambos', 'x']) : pick(['mitad', 'mitad', 'osv', 'lau']), categoria: chance(.2) ? null : pick(['comida', 'hospedaje', 'transporte', 'entradas', 'compras', 'otro', 'raro']), borrado: chance(.1) ? '2032-05-01T00:00:00Z' : null, previo: chance(.1), bruto: null };
  if (chance(.03)) p.fuente = 'prueba';
  if (mon !== 'EUR') { const t = ri(8000, 300000), r = rnd();
    if (r < .55) { p.tc_eur = t / 10000; p.monto_eur = E(rdiv(BigInt(c) * 10000n, BigInt(t))); }
    else if (r < .75) { p.tc_eur = t / 10000; p.monto_eur = null; }
    else if (r < .85) { p.monto_eur = null; p.tc_eur = null; p.bruto = chance(.5) ? { conversion: 'pendiente' } : null; }
    else if (r < .93) { p.monto_eur = E(ri(0, 1000000)); p.tc_eur = null; } // monto_eur capturado a mano sin tasa
    else { p.tc_eur = pick([0, -3, null]); p.monto_eur = null; } // tasa invalida
  } else if (chance(.1)) { p.monto_eur = c / 100; p.tc_eur = 1; }
  const r2 = rnd();
  if (r2 < .06) { p.bruto = { ...(p.bruto || {}), tipo: 'liquidacion' }; p.categoria = null; p.monto = Math.abs(p.monto) || .01; p.moneda = 'EUR'; p.monto_eur = p.monto; p.tc_eur = 1; if (chance(.8)) { p.pagado_por = pick(['osv', 'lau']); p.reparto = p.pagado_por === 'osv' ? 'lau' : 'osv'; } }
  else if (r2 < .14 && prev.length) { const o = pick(prev); p.bruto = { ...(p.bruto || {}), reembolsa: o.id }; p.monto = Math.abs(p.monto) || .01; if (chance(.8)) { p.moneda = o.moneda; p.pagado_por = o.pagado_por; p.reparto = o.reparto; p.categoria = o.categoria; if (chance(.8)) { p.monto_eur = o.monto_eur != null ? Math.round(o.monto_eur * p.monto / (o.monto || 1) * 100) / 100 : null; p.tc_eur = o.tc_eur ?? null; } } }
  if (chance(.02)) p.huella = 'h' + ri(1, 5);
  return p;
}
function genEscenario() { const n = ri(0, 14), xs = []; for (let i = 0; i < n; i++) xs.push(genPago(xs)); return xs; }
// ---------- Comparacion ----------
const fallos = []; let comprobaciones = 0, escenarios = 0;
let deriva = 0, derivaMax = 0; // deriva = difiere solo por coma flotante (igual al centavo)
const igual = (esc, nombre, app, orc, ctx) => { comprobaciones++; const o = typeof orc === 'bigint' ? E(orc) : orc; if (Object.is(app, NaN)) { fallos.push({ esc, nombre, app, oraculo: o, ctx }); return; } if (Math.abs(app - o) > 1e-9) { if (Math.round(app * 100) === Math.round(o * 100)) { deriva++; derivaMax = Math.max(derivaMax, Math.abs(app - o)); } else fallos.push({ esc, nombre, app, oraculo: o, ctx }); } };
function comparar(xs, esc, etiqueta) {
  const o = oraculo(xs), s = saldo(xs, null), t = porTipo(xs, null), c = porCategoria(xs, null), cons = consolidado({ pagos: xs, hoteles: [], traslados: [], plan: [], presupuesto: null, tc: null });
  const cx = { etiqueta };
  igual(esc, 'saldo', s.saldo, o.saldo, cx); igual(esc, 'gastado', s.gastado, o.gastado, cx); igual(esc, 'liquidado', s.liquidado, o.liquidado, cx);
  igual(esc, 'costo.osv', s.costo.osv, o.costo.osv, cx); igual(esc, 'costo.lau', s.costo.lau, o.costo.lau, cx);
  igual(esc, 'n.sinTC', s.sinTC.length, o.sinTC, cx); igual(esc, 'n.incompletos', s.incompletos.length, o.incompletos, cx); igual(esc, 'n.sueltos', s.sueltos.length, o.sueltos, cx);
  for (const k of ['compartido', 'osv', 'lau', 'sinRepartir']) igual(esc, 'porTipo.' + k, t[k], o.tipo[k], cx);
  igual(esc, 'porTipo.pendientes', t.pendientes.length, o.pendTipo, cx);
  const claves = new Set([...Object.keys(c), ...Object.keys(o.cat)]); for (const k of claves) igual(esc, 'porCategoria.' + k, c[k] ?? 0, o.cat[k] ?? 0n, cx);
  igual(esc, 'consolidado.pagado.total', cons.pagado.total, o.tipo.compartido + o.tipo.osv + o.tipo.lau + o.tipo.sinRepartir, cx);
  // invariantes (propiedades), en la app
  const inv = (n, ok, extra) => { comprobaciones++; if (!ok) fallos.push({ esc, nombre: 'INV ' + n, app: extra, oraculo: null, ctx: cx }); };
  inv('costo.osv+costo.lau == liquidado', Math.round((s.costo.osv + s.costo.lau) * 100) === Math.round(s.liquidado * 100), [s.costo, s.liquidado]);
  inv('oraculo conserva dinero (pagado-asignado=0)', o.conserva, null);
  inv('gastado(saldo) == pagado.total(porTipo) [misma definicion]', Math.round(s.gastado * 100) === Math.round(cons.pagado.total * 100) , [s.gastado, cons.pagado.total]);
  return { o, s };
}
// ---------- Corrida aleatoria ----------
for (let i = 0; i < 2500; i++) {
  escenarios++; const xs = genEscenario(), esc = i;
  comparar(xs, esc, 'base');
  if (xs.length) {
    const j = ri(0, xs.length - 1), copia = xs.map(p => ({ ...p }));
    // editar: cambia monto, reparto y pagador de una fila (como formPago en modo edicion, sin tocar monto_eur salvo recalculo)
    const ed = copia.map((p, k) => k === j ? { ...p, monto: ri(1, 90000) / 100, monto_eur: p.moneda === 'EUR' ? null : p.monto_eur, reparto: pick(['mitad', 'osv', 'lau']), pagado_por: pick(['osv', 'lau']) } : p);
    comparar(ed, esc, 'editar');
    const el = copia.map((p, k) => k === j ? { ...p, borrado: '2032-05-02T00:00:00Z' } : p); comparar(el, esc, 'eliminar');
    const sinFila = copia.filter((_, k) => k !== j); // quitar la fila == marcarla borrada (misma cifra) salvo que otra fila reembolsaba de ella (ya cubierto por el oraculo)
    const a = saldo(el, null), b = saldo(sinFila, null); comprobaciones++; if (a.saldo !== b.saldo || a.gastado !== b.gastado) fallos.push({ esc, nombre: 'INV borrar == quitar', app: [a.saldo, b.saldo], oraculo: null, ctx: {} });
    const rs = el.map((p, k) => k === j ? { ...p, borrado: null } : p); comparar(rs, esc, 'restaurar'); // restaurar vuelve a la cifra original
    const r0 = saldo(xs, null), r1 = saldo(rs, null); comprobaciones++; if (xs[j].borrado == null && (r0.saldo !== r1.saldo || r0.gastado !== r1.gastado)) fallos.push({ esc, nombre: 'INV borrar+restaurar identidad', app: [r0.saldo, r1.saldo], oraculo: null, ctx: {} });
  }
  // liquidar: una liquidacion por el saldo vigente lo deja en cero (como formLiquidar), si no hay incompletos que lo impidan
  const s0 = saldo(xs, null); if (s0.saldo !== 0) {
    const mio = s0.saldo, pagador = mio > 0 ? 'lau' : 'osv', recibe = mio > 0 ? 'osv' : 'lau', m = Math.abs(mio);
    const liq = { id: 'liq' + i, monto: m, moneda: 'EUR', monto_eur: m, tc_eur: 1, pagado_por: pagador, reparto: recibe, bruto: { tipo: 'liquidacion' }, fecha: '2032-05-05' };
    const s1 = saldo([...xs, liq], null), o1 = oraculo([...xs, liq]); comprobaciones += 2;
    if (Math.abs(s1.saldo) > 1e-9) fallos.push({ esc: i, nombre: 'INV liquidar deja saldo 0', app: s1.saldo, oraculo: E(o1.saldo), ctx: { antes: s0.saldo } });
    if (Math.abs(s1.gastado - s0.gastado) > 1e-9) fallos.push({ esc: i, nombre: 'INV liquidar no cambia gastado', app: [s0.gastado, s1.gastado], oraculo: null, ctx: {} });
  }
}

// ---------- Redondeo en empates exactos y subcentavos (5000 casos dirigidos) ----------
let empates = 0, empatesFallan = [];
for (let i = 0; i < 5000; i++) {
  const mon = pick(['MXN', 'USD', 'CAD']), tc = pick([2, 4, 5, 8, 0.5, 20, 16, 0.25, 1.25, 2.5, 10, 40]), m = ri(1, 400000) / 100;
  const p = { id: 'e' + i, monto: m, moneda: mon, tc_eur: tc, monto_eur: null, pagado_por: 'osv', reparto: 'mitad' };
  const q = i % 2 ? { id: 'e' + i, monto: ri(1, 100000) / 1000, moneda: 'EUR', pagado_por: 'lau', reparto: 'osv' } : p; // EUR con milesimas (subcentavo)
  const o = oraculo([q]), s = saldo([q], null); empates++;
  if (Math.round(s.gastado * 100) !== Number(o.gastado)) empatesFallan.push({ q, app: s.gastado, oraculo: E(o.gastado) });
}
console.log(`Empates/subcentavos: ${empates} casos, discrepancias=${empatesFallan.length}`); for (const f of empatesFallan.slice(0, 5)) console.log('  EMPATE FALLA', JSON.stringify(f));
// ---------- Casos manuales ----------
const man = []; const caso = (nombre, ok, detalle) => { man.push({ nombre, ok: !!ok, detalle }); };
const P = o => ({ id: 'm' + (seq++), fecha: '2032-05-04T10:00:00Z', moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', ...o });
{ // 50/50 centavo impar: 0.01 pagado por osv -> lau debe 0 (osv absorbe)
  const s = saldo([P({ monto: 0.01 })], null); caso('50/50 de 0.01: debe 0.00 (el pagador absorbe el centavo)', s.saldo === 0 && s.costo.osv === 0.01 && s.costo.lau === 0, s);
  const s2 = saldo([P({ monto: 10.01 })], null); caso('50/50 de 10.01: lau debe 5.00, osv costo 5.01', s2.saldo === 5 && s2.costo.osv === 5.01 && s2.costo.lau === 5, s2);
  const s3 = saldo([P({ monto: 10, reparto: 'lau' })], null); caso('Pago de osv que es solo de lau: lau debe 10', s3.saldo === 10 && s3.costo.lau === 10 && s3.costo.osv === 0, s3);
  const s4 = saldo([P({ monto: 10, reparto: 'osv' })], null); caso('Pago de osv que es solo suyo: saldo 0', s4.saldo === 0 && s4.costo.osv === 10, s4);
  const s5 = saldo([P({ monto: 0 })], null); caso('Importe 0 no cambia nada', s5.saldo === 0 && s5.gastado === 0, s5);
  const s6 = saldo([P({ monto: -20 })], null); caso('Importe negativo en BD (sin reembolso ligado) RESTA del gasto (la BD lo admite, no hay CHECK)', s6.gastado === -20, s6);
  const s7 = saldo([P({ monto: 1.005 }), P({ monto: 2.675 }), P({ monto: 0.005 }), P({ monto: 0.004 })], null); caso('Redondeo medio-centavo hacia afuera: 1.005->1.01, 2.675->2.68, 0.005->0.01, 0.004->0.00 (gastado 3.70)', Math.abs(s7.gastado - 3.70) < 1e-9, s7);
  const s8 = saldo([P({ monto: 1e9 })], null); caso('Extremo 1e9: sin perdida', s8.gastado === 1e9, s8);
  const s9 = saldo([P({ monto: 10, pagado_por: 'ambos' })], null); caso('Pagador desconocido con reparto: no entra al saldo, cuenta en gastado y en incompletos', s9.saldo === 0 && s9.gastado === 10 && s9.incompletos.length === 1, s9);
  const s10 = saldo([P({ monto: 10, pagado_por: null, reparto: null })], null); caso('Pagador null sin reparto: gastado 10, sin incompletos (queda «por repartir»)', s10.gastado === 10 && s10.incompletos.length === 0, s10);
  const A = P({ monto: 100 }), Rf = P({ monto: 30, bruto: { reembolsa: A.id } }); const s11 = saldo([A, Rf], null); caso('Reembolso 30 de 100 mitad: gastado 70, lau debe 35', s11.gastado === 70 && s11.saldo === 35, s11);
  const s12 = saldo([{ ...A, borrado: 'x' }, Rf], null); caso('Reembolso con original borrado: no cuenta (suelto)', s12.gastado === 0 && s12.sueltos.length === 1, s12);
  const d = P({ monto: 20, huella: 'zz' }), d2 = P({ monto: 20, huella: 'zz' }); const s13 = saldo([d, d2], null), t13 = porTipo([d, d2], null); caso('Misma huella, dos ids: saldo y porTipo cuentan una vez (20) (FIN-06)', s13.gastado === 20 && t13.compartido === 20, { saldoGastado: s13.gastado, porTipo: t13.compartido });
  const m1 = P({ monto: 100, moneda: 'MXN', tc_eur: 20, monto_eur: null }); const s14 = saldo([m1], { r: { MXN: 18 } }); caso('Moneda: usa el tc_eur GUARDADO (100 MXN / 20 = 5 EUR), no el de hoy', s14.gastado === 5, s14);
  const m2 = P({ monto: 100, moneda: 'MXN', tc_eur: null, monto_eur: null }); const s15 = saldo([m2], { r: { MXN: 20 } }); caso('Moneda sin tasa guardada: NO se convierte con la tasa de hoy; va a sinTC', s15.gastado === 0 && s15.sinTC.length === 1, s15);
  const m3 = P({ monto: 7.77, moneda: 'USD', tc_eur: 1.0888 }); const s16 = saldo([m3], null); caso('USD 7.77 / 1.0888 = 7.1361 -> 7.14', s16.gastado === 7.14, s16);
  const m4 = P({ monto: 0.03, moneda: 'MXN', tc_eur: 20 }); const s17 = saldo([m4], null); caso('MXN 0.03/20 = 0.0015 EUR -> 0.00 (el importe pequeno desaparece, no hay minimo en la BD)', s17.gastado === 0, s17);
  const m5 = P({ monto: 10, moneda: 'GBP', tc_eur: null }); const s18 = saldo([m5], null); caso('Moneda fuera de las cuatro de la app (GBP) sin tasa: sinTC', s18.sinTC.length === 1 && s18.gastado === 0, s18);
  const f1 = P({ monto: 10, fecha: null }), f2 = P({ monto: 10, fecha: '1999-01-01' }), f3 = P({ monto: 10, fecha: '2030-01-01' }); const s19 = saldo([f1, f2, f3], null); caso('Gastos sin fecha, de 1999 y de 2030 entran al gasto sin filtro de periodo (30)', s19.gastado === 30, s19);
  const c1 = porCategoria([P({ monto: 10, categoria: null }), P({ monto: 5, categoria: 'comida' })], null); caso('Sin categoria: no aparece en el desglose por categoria (el desglose suma menos que gastado)', c1.comida === 5 && Object.keys(c1).length === 1, c1);
}
{ // Doble conteo y reservas (consolidado)
  const tc = null, H = (o) => ({ id: 'h1', nombre: 'Hotel Aurora Roma', ciudad: 'Roma', desde: '2032-05-03', hasta: '2032-05-06', costo_eur: 300, ...o });
  const base = pagos => consolidado({ pagos, hoteles: [H()], traslados: [], plan: [], presupuesto: { total_eur: 1000 }, tc });
  let c = base([]); caso('Hotel 300 sin pago: por pagar 300, pagado 0, total 300', c.estimado.total === 300 && c.pagado.total === 0 && c.totalViaje === 300, { por: c.estimado.total, tv: c.totalViaje });
  c = base([P({ monto: 300, comercio: 'Hotel Aurora Roma', categoria: 'hospedaje', bruto: { hotel_id: 'h1' } })]); caso('Hotel 300 + pago 300 ligado por hotel_id: total 300 (una vez)', c.totalViaje === 300 && c.estimado.total === 0, { tv: c.totalViaje });
  c = base([P({ monto: 100, comercio: 'Booking', categoria: 'hospedaje', bruto: { hotel_id: 'h1' } })]); caso('Anticipo 100 ligado por id: por pagar 200, total 300', c.totalViaje === 300 && c.estimado.total === 200, { tv: c.totalViaje, por: c.estimado.total });
  c = base([P({ monto: 100, comercio: 'Booking.com', categoria: 'hospedaje' })]); caso('Anticipo 100 SIN hotel_id: ya no se adivina; total 400 pero queda como NO LIGADO 100 (FIN-03: se dice, no se cuenta como pagado de otra cosa)', c.totalViaje === 400 && c.noLigado.total === 100 && c.noLigado.n === 1, { tv: c.totalViaje, por: c.estimado.total, pagado: c.pagado.total });
  c = base([P({ monto: 300, comercio: 'Booking.com', categoria: 'hospedaje' })]); caso('Pago 300 hospedaje sin hotel_id con mismo importe: ya NO se liga por importe -> total 600 y 300 no ligado (FIN-03)', c.totalViaje === 600 && c.noLigado.total === 300, { tv: c.totalViaje });
  c = base([P({ monto: 300, comercio: 'Taxi', categoria: 'hospedaje' }), P({ monto: 300, comercio: 'Cena', categoria: 'hospedaje' })]); caso('Dos pagos distintos de 300 con categoria hospedaje: solo uno se liga; el otro suma -> total 900 (hotel 300 por pagar + dos pagos de 300 sin liga)', c.totalViaje === 900, { tv: c.totalViaje });
  c = base([P({ monto: 300, comercio: 'Cena de gala', categoria: 'hospedaje' })]); caso('Una cena de 300 mal categorizada como hospedaje ya NO paga el hotel: por pagar 300 (FIN-03)', c.estimado.total === 300 && c.pagado.total === 300, { por: c.estimado.total });
  const T = consolidado({ pagos: [P({ monto: 45, comercio: 'Taxi aeropuerto', categoria: 'transporte' })], hoteles: [], traslados: [{ id: 't1', de: 'Roma', a: 'Napoles', medio: 'Tren Italo', costo_eur: 45 }], plan: [], presupuesto: null, tc });
  caso('Traslado 45 + taxi 45 categoria transporte: el taxi ya NO paga el tren; total 90 (FIN-03)', T.totalViaje === 90 && T.noLigado.total === 45, { tv: T.totalViaje });
  const A = consolidado({ pagos: [P({ monto: 25, comercio: 'Coliseo', plan_id: 'a1' })], hoteles: [], traslados: [], plan: [{ id: 'a1', txt: 'Coliseo', costo_eur: 25, d: 4 }], presupuesto: null, tc }); caso('Actividad 25 con plan_id y pago 25: una vez', A.totalViaje === 25, { tv: A.totalViaje });
  const M = consolidado({ pagos: [], hoteles: [], traslados: [], plan: [], presupuesto: null, tc, comidas: [{ precio_eur: 20, unidad: 'persona', cantidad: 2, decidido: true }, { precio_eur: 20, unidad: 'persona', cantidad: 2, decidido: false }] }); caso('Comidas: solo las decididas con unidad entran (40); no hay pagado', M.estimado.comidas.total === 40, M.estimado.comidas);
  const Pr = base([P({ monto: 900 })]); caso('Presupuesto 1000: restantePagado 100; restanteEstimado = 1000-900-300=-200 (pago 900 no hospedaje)', Pr.restantePagado === 100 && Pr.restanteEstimado === -200, { rp: Pr.restantePagado, re: Pr.restanteEstimado });
  const Lq = consolidado({ pagos: [P({ monto: 50, bruto: { tipo: 'liquidacion' }, reparto: 'lau', pagado_por: 'osv' })], hoteles: [], traslados: [], plan: [], presupuesto: null, tc }); caso('Liquidacion no es gasto: pagado.total 0', Lq.pagado.total === 0, Lq.pagado);
}
{ // Reembolso y edicion del original (escenario de la UI: formPago modo edicion no toca los reembolsos hijos)
  const A = P({ monto: 100, reparto: 'mitad', pagado_por: 'osv' }), Rf = P({ monto: 40, reparto: 'mitad', pagado_por: 'osv', bruto: { reembolsa: A.id } });
  const antes = saldo([A, Rf], null);
  const A2 = { ...A, reparto: 'lau' }; const despues = saldo([A2, Rf], null); // el usuario cambia "De quien es" del original a «Solo de la otra persona»
  caso('Cambiar el reparto del original (mitad -> lau) el reembolso hijo lo sigue: lau debe 60 (FIN-01)', despues.saldo === 60 && despues.gastado === 60, { antes: antes.saldo, despues: despues.saldo, esperadoCoherente: 60 });
  const A3 = { ...A, monto: 30 }; const s3 = saldo([A3, Rf], null); const e3 = errorEdicionPago(A, { monto: 30, moneda: 'EUR' }, [A, Rf]); caso('Reducir el monto del original a 30 con reembolso de 40 ya registrado: se rechaza la edicion (no queda gasto negativo) (FIN-01)', e3.codigo === 'menos_que_devuelto' && e3.devuelto === 40 && errorEdicionPago(A, { monto: 40, moneda: 'EUR' }, [A, Rf]) === '' && errorEdicionPago(A, { monto: 100, moneda: 'MXN' }, [A, Rf]).codigo === 'moneda_con_reembolsos' && errorEdicionPago(A, { monto: 10, moneda: 'EUR' }, [A]) === '', { e3, gastado: s3.gastado, reembolsable: reembolsable(A3, [A3, Rf]) });
  const A4 = P({ monto: 100, reparto: null }), R4 = P({ monto: 20, reparto: null, bruto: { reembolsa: A4.id } }); const A4r = { ...A4, reparto: 'mitad' }; const s4 = saldo([A4r, R4], null); const s4b = saldo([A4, R4], null), t4b = porTipo([A4, R4], null); caso('Original sin repartir -> luego repartido: el reembolso lo sigue, lau debe 40 (FIN-02); sin repartir, el reembolso resta de «sin repartir» y no es un pago por repartir', s4.saldo === 40 && s4b.saldo === 0 && t4b.sinRepartir === 80, { s4, s4b, t4b });
  const Ep = P({ monto: 100, moneda: 'MXN', tc_eur: 20, monto_eur: 5 }); const Er = P({ monto: 40, moneda: 'MXN', tc_eur: 20, monto_eur: 2, bruto: { reembolsa: Ep.id } }); const Ep2 = { ...Ep, monto: 200, monto_eur: 10 }; const s5 = saldo([Ep2, Er], null); caso('Editar monto del original (100->200 MXN) no actualiza el reembolso (2 EUR): gastado 8 (coherente: 10-2)', s5.gastado === 8, s5);
}
{ // Duplicados
  const a = P({ monto: 12.5, comercio: 'Trattoria Da Enzo', fecha: '2032-05-04T10:00:00Z', fuente: 'manual' });
  caso('Duplicado: mismo importe/comercio/dia -> nivel contenido', duplicadoDe({ monto: 12.5, moneda: 'EUR', comercio: 'Da Enzo', fecha: '2032-05-04', fuente: 'manual' }, [a])?.nivel === 'contenido', null);
  caso('Duplicado: mismo importe, comercio distinto -> no', duplicadoDe({ monto: 12.5, moneda: 'EUR', comercio: 'Bar Roma', fecha: '2032-05-04', fuente: 'manual' }, [a]) === null, null);
  caso('Duplicado: dia siguiente captura vs captura -> no (compra legitima)', duplicadoDe({ monto: 12.5, moneda: 'EUR', comercio: 'Da Enzo', fecha: '2032-05-05', fuente: 'manual' }, [a]) === null, null);
  caso('Duplicado: pago borrado no cuenta', duplicadoDe({ monto: 12.5, moneda: 'EUR', comercio: 'Da Enzo', fecha: '2032-05-04', fuente: 'manual' }, [{ ...a, borrado: 'x' }]) === null, null);
  caso('Duplicado: misma huella de imagen -> nivel imagen', duplicadoDe({ monto: 99, moneda: 'EUR', comercio: 'x', fecha: '2032-05-04', huella: 'img:abc#2' }, [{ ...a, huella: 'img:abc' }])?.nivel === 'imagen', null);
  caso('Duplicado: sin comercio en uno de los dos es compatible con cualquiera (falso positivo posible): 12.50 sin comercio = Da Enzo', duplicadoDe({ monto: 12.5, moneda: 'EUR', comercio: '', fecha: '2032-05-04', fuente: 'manual' }, [a])?.nivel === 'contenido', null);
  caso('Fecha fuera de viaje: 2004 se cuestiona', fechaFueraDeViaje('2004-05-01', { inicio: '2032-05-03', fin: '2032-05-18' }, [], '2032-04-01')?.motivo === 'antes', null);
  caso('Fecha fuera de viaje: 2032-06-30 (despues del regreso+14) se cuestiona', fechaFueraDeViaje('2032-06-30', { inicio: '2032-05-03', fin: '2032-05-18' }, [], '2032-06-01')?.motivo === 'despues', null);
}
{ // v53: casos nuevos
  const H1 = { id: 'h1', nombre: 'Hotel Aurora', ciudad: 'Roma', desde: 1, hasta: 3, costo_eur: 300 }, T1 = { id: 't1', de: 'Roma', a: 'Napoles', medio: 'Tren', costo_eur: 45 };
  const cn = (pagos, extra = {}) => consolidado({ pagos, hoteles: [H1], traslados: [T1], plan: [], presupuesto: null, tc: null, ...extra });
  let c = cn([P({ monto: 45, categoria: 'transporte', bruto: { traslado_id: 't1' } })]); caso('Traslado ligado por traslado_id: 45 pagado, por pagar 0 del traslado, total 345', c.estimado.traslados.total === 0 && c.totalViaje === 345 && c.noLigado.n === 0, c);
  const Ah = P({ monto: 100, categoria: 'hospedaje', bruto: { hotel_id: 'h1' } }), Rh = P({ monto: 40, bruto: { reembolsa: Ah.id } });
  c = cn([Ah, Rh]); caso('Reembolso de un anticipo ligado al hotel: sigue la liga (pagado 60, por pagar 240)', c.estimado.hoteles.lineas[0].pagado === 60 && c.estimado.hoteles.total === 240 && c.totalViaje === 345, c.estimado.hoteles);
  c = cn([P({ monto: 100, categoria: 'hospedaje' }), P({ monto: 20, categoria: 'otro' })]); caso('Solo hospedaje y transporte sin liga entran en noLigado (100, no 120)', c.noLigado.total === 100 && c.noLigado.n === 1, c.noLigado);
  caso('FIN-05: importes menores a un centavo se rechazan', ['0.001', '1e-9', '0.009'].every(v => errorImporte(v) === 'menos_de_un_centavo') && errorImporte('0.01') === '' && errorImporte('100000') === '' && errorImporte('100000.01') === 'tope' && errorImporte('-1') === 'negativo' && errorImporte('0') === 'cero' && errorImporte('') === 'invalido' && errorImporte('abc') === 'invalido', null);
  const C1 = P({ monto: 50, pagado_por: 'lau', reparto: 'osv', categoria: 'comida' }), C2 = P({ monto: 10, reparto: 'mitad', bruto: { reembolsa: C1.id } }); const sC = saldo([C1, C2], null), cC = porCategoria([C1, C2], null);
  caso('Reembolso de un pago que osv le debe a lau: hereda pagador lau y reparto osv (saldo -40) y la categoria (comida 40)', sC.saldo === -40 && cC.comida === 40, { sC, cC });
}
// ---------- Salida ----------
const porNombre = {}; for (const f of fallos) porNombre[f.nombre] = (porNombre[f.nombre] || 0) + 1;
console.log(`FIN_oraculo semilla=${SEED} escenarios=${escenarios} comprobaciones_aleatorias=${comprobaciones} fallos=${fallos.length}`);
console.log(`Deriva solo de coma flotante (igual al centavo, no cambia lo que se ve): ${deriva} comparaciones, maxima ${derivaMax}`);
console.log('Fallos por tipo:', JSON.stringify(porNombre));
for (const f of fallos.slice(0, 15)) console.log('FALLO', JSON.stringify(f));
console.log(`\nCasos manuales: ${man.length}, ok=${man.filter(m => m.ok).length}`);
for (const m of man) console.log((m.ok ? 'OK    ' : 'FALLA ') + m.nombre + (m.ok ? '' : '  -> ' + JSON.stringify(m.detalle)));
console.log('\nDetalle informativo (valores observados):'); for (const m of man.filter(m => /DIVERGENCIA|DOBLE|SUBCONTEO|Falso positivo|NEGATIVO|lau debe 50|Cambiar el reparto/.test(m.nombre))) console.log(' -', m.nombre, JSON.stringify(m.detalle));

if (fallos.length || empatesFallan.length || man.some(m => !m.ok)) { console.log('\nPRUEBA FALLA'); process.exit(1); }
