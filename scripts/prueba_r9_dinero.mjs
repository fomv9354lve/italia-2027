// Road to 9.0 · lógica pura del dinero: T02, T17, T18 (plan §5 S02, §8). Llama a web/reglas.js y web/gastos_logica.js tal cual.
// Correr: nice -n 15 node scripts/prueba_r9_dinero.mjs     (o con otra copia: R9_WEB=/ruta/web)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chk, seguro, fin } from './r9/chk.mjs';
import { F01, F04 } from './r9/fixtures.mjs';
const WEB = process.env.R9_WEB || join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const R = await import(join(WEB, 'reglas.js')), G = await import(join(WEB, 'gastos_logica.js'));
const { saldo } = R, { consolidado, porTipo } = G;
const APP = readFileSync(join(WEB, 'app.js'), 'utf8');
const cobertura = c => c.totalViaje === null || c.incompleto === true || c.completo === false || c.cobertura?.completa === false || c.cobertura?.incompleta === true || c.estimado?.completo === false || c.totalViajeConocido !== undefined || c.futuroDesconocido === true;
const buscaFn = (re) => [...Object.entries(R), ...Object.entries(G)].filter(([k, v]) => typeof v === 'function' && re.test(k)).map(([k]) => k);

// ---------- T02 · desconocido no es cero ----------
{
  const f1 = F01();
  const c = consolidado({ pagos: f1.pagos, hoteles: f1.hoteles, traslados: f1.traslados, plan: f1.plan, presupuesto: null, tc: null });
  chk('T02', 'F01 pagado 0 y nada estimado: el consolidado dice que el total del viaje es incompleto/desconocido (no 0 a secas)', c.totalViaje !== 0 || cobertura(c), `totalViaje=${c.totalViaje}, hayDatos=${c.estimado.hayDatos}, sin marca de cobertura incompleta; llaves: ${Object.keys(c).join(',')}`);
  // Un hotel sin costo y un traslado sin costo no se vuelven 0 en el total: se cuentan como «sin costo».
  const h = consolidado({ pagos: [], hoteles: [{ id: 'h', nombre: 'Hotel X', costo_eur: null }], traslados: [{ id: 't', de: 'A', a: 'B', costo_eur: null }], plan: [], presupuesto: null, tc: null });
  chk('T02', 'hotel y traslado sin costo cuentan como «sin costo» (1 y 1), no como importe', h.estimado.hoteles.sinCosto === 1 && h.estimado.traslados.sinCosto === 1 && h.estimado.hayDatos === false, JSON.stringify({ sh: h.estimado.hoteles.sinCosto, st: h.estimado.traslados.sinCosto }));
  chk('T02', 'hotel y traslado sin costo: el total del viaje no se presenta como 0 conocido', h.totalViaje !== 0 || cobertura(h), `totalViaje=${h.totalViaje}`);
  // Un pago en USD sin tipo de cambio no se suma como 0: queda aparte (sinTC) y no entra en el gastado.
  const s = saldo([{ id: 'u', monto: 40, moneda: 'USD', pagado_por: 'lau', reparto: 'mitad' }], null);
  chk('T02', 'pago en USD sin tipo de cambio: va a «sin conversión», no suma 0 al gasto ni al saldo', s.sinTC.length === 1 && s.gastado === 0 && s.saldo === 0, JSON.stringify(s));
  const pt = porTipo([{ id: 'u', monto: 40, moneda: 'USD', reparto: 'mitad' }], null);
  chk('T02', 'porTipo: el pago sin conversión queda en «pendientes», no en compartido', pt.pendientes.length === 1 && pt.compartido === 0, JSON.stringify(pt));
  // Pagado conocido + estimación incompleta: el total conocido no se vende como total.
  const mix = consolidado({ pagos: [{ id: 'p', monto: 100, moneda: 'EUR', reparto: 'mitad', pagado_por: 'osv', comercio: 'Cena' }], hoteles: [{ id: 'h', nombre: 'Hotel Y', costo_eur: null }], traslados: [], plan: [], presupuesto: null, tc: null });
  chk('T02', 'pagado 100 + hotel sin costo: se distingue el total conocido de la estimación incompleta', mix.estimado.hoteles.sinCosto === 1 && (mix.totalViaje !== 100 || cobertura(mix)), `totalViaje=${mix.totalViaje} sinCosto=${mix.estimado.hoteles.sinCosto}`);
}

// ---------- T17 · F04: reparto y liquidación ----------
{
  const { pagos, esperado } = F04();
  const s = saldo(pagos, null);
  chk('T17', 'F04 total gastado 710', s.gastado === esperado.total, `gastado=${s.gastado}`);
  chk('T17', 'F04 saldo 230 (B le debe 230 a A)', s.saldo === esperado.saldoBDebeA, `saldo=${s.saldo}`);
  const t = porTipo(pagos, null);
  const costoA = t.compartido / 2 + t.osv, costoB = t.compartido / 2 + t.lau;
  chk('T17', 'F04 costo de A 370 y de B 340 (derivado de porTipo: compartido/2 + propio)', costoA === 370 && costoB === 340, `A=${costoA} B=${costoB}`);
  const fns = buscaFn(/costo.*persona|porPersona|costoDe(Cada|Persona)|costos?Por/i);
  if (!fns.length) chk('T17', 'F04 existe una función que calcule el costo por persona (A 370, B 340)', false, 'no existe una función que calcule el costo por persona en web/reglas.js ni web/gastos_logica.js (hoy la interfaz solo suma «compartido / solo tuyo / solo de Mia»)');
  else for (const k of fns) seguro('T17', `F04 ${k} da A 370 y B 340`, () => { const r = (R[k] || G[k])(pagos, null); const j = JSON.stringify(r); return { ok: j.includes('370') && j.includes('340'), extra: j }; });
  // Liquidar 230: B le paga 230 a A. Debe dejar el saldo en cero SIN subir el gasto del viaje (liquidar no es comprar).
  for (const forma of [{ categoria: 'liquidacion', reparto: 'osv' }, { categoria: 'liquidacion', tipo: 'liquidacion', reparto: 'osv' }]) {
    const L = saldo([...pagos, { id: 'f4-liq', monto: 230, moneda: 'EUR', pagado_por: 'lau', fecha: '2032-05-06', ...forma }], null);
    chk('T17', `F04 liquidar 230 deja saldo 0 y el gasto sigue en 710 (registro ${Object.keys(forma).join('+')})`, L.saldo === 0 && L.gastado === 710, `saldo=${L.saldo} gastado=${L.gastado} (la liquidación se cuenta como gasto: ${L.gastado - 710} de más)`);
  }
  const tl = consolidado({ pagos: [...pagos, { id: 'f4-liq', monto: 230, moneda: 'EUR', pagado_por: 'lau', reparto: 'osv', categoria: 'liquidacion' }], hoteles: [], traslados: [], plan: [], presupuesto: null, tc: null });
  chk('T17', 'F04 liquidar no sube el total del viaje del consolidado (710)', tl.pagado.total === 710, `pagado.total=${tl.pagado.total}`);
  chk('T17', 'F04 la liquidación no aparece como categoría de gasto en «porTipo»', porTipo([...pagos, { id: 'f4-liq', monto: 230, moneda: 'EUR', pagado_por: 'lau', reparto: 'osv', categoria: 'liquidacion' }], null).osv === 30, 'la liquidación entró en «solo de Teo»');
  chk('T17', 'F04 existe un modo de registrar una liquidación en la interfaz (no solo «nada que saldar»)', /liquidaci[oó]n|settle up|Settle up|Marcar como saldado|Mark as settled/.test(APP.replace(/Nothing to settle yet|Nada que saldar todav[ií]a/g, '')), 'web/app.js no tiene acción de liquidar: solo el texto «Nada que saldar todavía»');
  // Simetría: el saldo de B es el opuesto del de A (mismo cálculo con los roles invertidos).
  const inv = pagos.map(p => ({ ...p, pagado_por: p.pagado_por === 'osv' ? 'lau' : 'osv', reparto: p.reparto === 'osv' ? 'lau' : p.reparto === 'lau' ? 'osv' : p.reparto }));
  chk('T17', 'F04 simetría: con los roles invertidos el saldo es el opuesto', saldo(inv, null).saldo === -230, `saldo invertido=${saldo(inv, null).saldo}`);
}

// ---------- T18 · parcial, multimoneda, devolución, redondeo, gasto previo ----------
{
  // Pago parcial vinculado a un hotel: dos pagos de 300 no duplican el total de 600.
  const hotel = { id: 'h1', nombre: 'Hotel de prueba', costo_eur: 600 };
  const p1 = { id: 'a', monto: 300, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', comercio: 'Hotel de prueba', categoria: 'hospedaje', bruto: { hotel_id: 'h1' } }; // v53 (FIN-03): la liga es por id, ya no por nombre ni importe
  const c1 = consolidado({ pagos: [p1], hoteles: [hotel], traslados: [], plan: [], presupuesto: null, tc: null });
  chk('T18', 'pago parcial 300 de 600: pagado 300, por pagar 300, total del viaje 600 (sin duplicar)', c1.pagado.total === 300 && c1.estimado.total === 300 && c1.totalViaje === 600, JSON.stringify({ pagado: c1.pagado.total, porPagar: c1.estimado.total, tv: c1.totalViaje }));
  const c2 = consolidado({ pagos: [p1, { ...p1, id: 'b' }], hoteles: [hotel], traslados: [], plan: [], presupuesto: null, tc: null });
  chk('T18', 'segundo pago de 300: pagado 600, por pagar 0, total 600', c2.pagado.total === 600 && c2.estimado.total === 0 && c2.totalViaje === 600, JSON.stringify({ pagado: c2.pagado.total, porPagar: c2.estimado.total, tv: c2.totalViaje }));
  const c3 = consolidado({ pagos: [p1, { ...p1, id: 'b' }, { ...p1, id: 'c', monto: 50 }], hoteles: [hotel], traslados: [], plan: [], presupuesto: null, tc: null });
  chk('T18', 'sobrepago (650 de 600): el gasto real es 650 y no se oculta; por pagar no es negativo', c3.pagado.total === 650 && c3.estimado.total === 0 && c3.totalViaje === 650, JSON.stringify({ pagado: c3.pagado.total, porPagar: c3.estimado.total, tv: c3.totalViaje }));
  // Multimoneda
  const usd = { id: 'u1', monto: 110, moneda: 'USD', tc_eur: 1.1, pagado_por: 'osv', reparto: 'mitad', fecha: '2032-05-04' };
  const mx = { id: 'm1', monto: 2000, moneda: 'MXN', tc_eur: 20, pagado_por: 'lau', reparto: 'mitad', fecha: '2032-05-04' };
  const sm = saldo([usd, mx, { id: 'e1', monto: 50, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' }], null);
  chk('T18', 'multimoneda: USD 110 a 1.1 + MXN 2000 a 20 + EUR 50 = 250 EUR gastados, sin sumar originales', sm.gastado === 250, `gastado=${sm.gastado}`);
  chk('T18', 'multimoneda: saldo = (100 + 50 - 100) / 2 = 25', sm.saldo === 25, `saldo=${sm.saldo}`);
  const fx = { id: 'u2', monto: 110, moneda: 'USD', pagado_por: 'osv', reparto: 'mitad' };
  const sf = saldo([fx], null);
  chk('T18', 'USD sin tipo de cambio guardado no se reconvierte en silencio con el de hoy', sf.sinTC.length === 1 && sf.gastado === 0, JSON.stringify(sf));
  const conTc = saldo([fx], { r: 2 });
  chk('T18', 'el tipo de cambio de hoy no mueve pagos sin FX propio (FX auditable por pago)', conTc.sinTC.length === 1 && conTc.gastado === 0, JSON.stringify(conTc));
  const origen = { ...usd }; saldo([origen], null);
  chk('T18', 'saldo conserva importe y moneda originales del pago (FX/origen)', origen.monto === 110 && origen.moneda === 'USD' && origen.tc_eur === 1.1, JSON.stringify(origen));
  // Devolución (importe negativo): resta del gasto y del saldo.
  const base = [{ id: 'c80', monto: 80, moneda: 'EUR', pagado_por: 'lau', reparto: 'mitad' }];
  const dev = saldo([...base, { id: 'dev', monto: -80, moneda: 'EUR', pagado_por: 'lau', reparto: 'mitad', categoria: 'reembolso' }], null);
  chk('T18', 'devolución total de una cena compartida: gasto 0 y saldo 0', dev.gastado === 0 && dev.saldo === 0, JSON.stringify(dev));
  const devP = saldo([...base, { id: 'dev', monto: -30, moneda: 'EUR', pagado_por: 'lau', reparto: 'mitad', categoria: 'reembolso' }], null);
  chk('T18', 'devolución parcial de 30: gasto 50 y B recupera (saldo -25)', devP.gastado === 50 && devP.saldo === -25, JSON.stringify(devP));
  chk('T18', 'la interfaz acepta registrar una devolución (hoy rechaza importes negativos)', !/Refunds aren't recorded yet|reembolsos todavía no se registran/.test(APP) || /\bkind: 'reembolso'|tipo: 'reembolso'|esReembolso/.test(APP), 'web/app.js: «Los reembolsos todavía no se registran»');
  // Redondeo: el centavo impar lo absorbe quien pagó, determinista, y las partes suman el total.
  const odd = saldo([{ id: 'o1', monto: 100.01, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' }], null);
  chk('T18', 'redondeo: 100.01 compartido pagado por A → B debe 50.00 (el centavo impar lo absorbe quien pagó)', odd.saldo === 50, `saldo=${odd.saldo}`);
  const oddB = saldo([{ id: 'o2', monto: 100.01, moneda: 'EUR', pagado_por: 'lau', reparto: 'mitad' }], null);
  chk('T18', 'redondeo: pagado por B → A debe 50.00 (misma política, simétrica)', oddB.saldo === -50, `saldo=${oddB.saldo}`);
  const iq = saldo([{ id: 'iq', monto: 1201.10, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' }], null);
  chk('T18', 'redondeo: iQ 1201.10 / 2 = 600.55 exacto; sin centavo perdido (saldo 600.55 y gastado 1201.10)', iq.saldo === 600.55 && iq.gastado === 1201.1, JSON.stringify(iq));
  const tres = saldo([0.01, 0.03, 0.05, 1.01, 7.07, 33.33].map((m, i) => ({ id: 'r' + i, monto: m, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' })), null);
  chk('T18', 'redondeo: la suma de saldos de centavos impares es múltiplo exacto de 0.01 (sin deriva de coma flotante)', Math.abs(tres.saldo * 100 - Math.round(tres.saldo * 100)) < 1e-9 && tres.gastado === 41.5, JSON.stringify(tres));
  // Gasto previo (antes del viaje) cuenta; una fila repetida (mismo id) cuenta una sola vez.
  const previo = saldo([{ id: 'pr', monto: 200, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', fecha: '2026-12-01' }, { id: 'pr', monto: 200, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', fecha: '2026-12-01' }], null);
  chk('T18', 'gasto previo al viaje cuenta, y una fila repetida (mismo id) no se cuenta dos veces', previo.gastado === 200 && previo.saldo === 100, JSON.stringify(previo));
  const sinRep = saldo([{ id: 'sr', monto: 90, moneda: 'EUR', pagado_por: 'osv' }], null);
  chk('T18', 'pago sin reparto: cuenta en el gasto pero no mueve el saldo ni se adivina un reparto', sinRep.gastado === 90 && sinRep.saldo === 0, JSON.stringify(sinRep));
  const mal = saldo([{ id: 'mx', monto: 90, moneda: 'EUR', pagado_por: 'nadie', reparto: 'mitad' }], null);
  chk('T18', 'pagador desconocido: no se adivina; queda en «incompletos»', mal.incompletos.length === 1 && mal.saldo === 0, JSON.stringify(mal));
}

// ---------- T19 · OCR + manual + alerta, repetición, compras ajenas ----------
{
  const manual = { id: 'm1', monto: 42.5, moneda: 'EUR', comercio: 'Trattoria de prueba', fecha: '2032-05-04', fuente: 'manual', pagado_por: 'osv', reparto: 'mitad' };
  const alerta = { monto: 42.5, moneda: 'EUR', comercio: 'TRATTORIA DE PRUEBA SRL', fecha: '2032-05-04', fuente: 'banco' };
  const d1 = G.duplicadoDe(alerta, [manual]);
  chk('T19', 'alerta del banco igual a un pago manual (mismo importe, día y comercio): se señala el existente, sin fusionar', d1?.existente?.id === 'm1' && manual.monto === 42.5 && manual.fuente === 'manual', JSON.stringify(d1));
  const pares = G.posiblesDuplicados([{ ...alerta, id: 'a1' }, manual]);
  chk('T19', 'posiblesDuplicados devuelve el par para preguntar y NO modifica ninguno de los dos', pares.length === 1 && pares[0].importado.id === 'a1' && pares[0].captura.id === 'm1', JSON.stringify(pares.map(x => [x.importado.id, x.captura.id])));
  const otraCompra = G.duplicadoDe({ ...alerta, monto: 42.51 }, [manual]);
  chk('T19', 'una compra de otro importe (compra ajena o distinta) no se marca duplicada', otraCompra === null, JSON.stringify(otraCompra));
  const folio = G.duplicadoDe({ monto: 42.5, moneda: 'EUR', comercio: 'Trattoria de prueba', fecha: '2032-05-04', folio: 'B', fuente: 'manual' }, [{ ...manual, bruto: { folio: 'A' } }]);
  chk('T19', 'dos recibos con folio distinto son dos compras, aunque coincidan importe y comercio', folio === null, JSON.stringify(folio));
  const rep = G.duplicadoDe({ huella: 'img:abc', monto: 10, moneda: 'EUR' }, [{ id: 'f1', huella: 'img:abc', monto: 10, moneda: 'EUR' }]);
  chk('T19', 'la misma foto de ticket (misma huella) dos veces: se detecta como repetición de imagen', rep?.nivel === 'imagen', JSON.stringify(rep));
  chk('T19', 'repetición idempotente: la huella con sufijo (#2) sigue siendo la misma base y no cuenta como un pago nuevo', G.baseHuella('img:abc#2') === 'img:abc' && G.huellaLibre('img:abc', [{ huella: 'img:abc' }]) === 'img:abc#2', '');
  const dupl = saldo([{ id: 'x', huella: 'h1', monto: 20, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' }, { id: 'y', huella: 'h1', monto: 20, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad' }], null);
  chk('T19', 'dos filas con la misma huella cuentan una sola vez en el saldo', dupl.gastado === 20, JSON.stringify(dupl));
  const ambiguos = G.posiblesDuplicados([{ ...alerta, id: 'a2' }, { ...manual, id: 'm2' }, { ...manual, id: 'm3' }]);
  chk('T19', 'coincidencia ambigua (una alerta con dos capturas iguales): se pide revisión de los dos pares, no se fusiona', ambiguos.length === 2, JSON.stringify(ambiguos.map(x => [x.importado.id, x.captura.id])));
  chk('T19', 'excluir compras ajenas: existe un filtro por titular/tarjeta en la importación', Object.keys(G).concat(Object.keys(R)).some(k => /ajena|titular|excluir|propias/i.test(k)), 'no existe una función que excluya compras ajenas (S02.4): cualquier alerta del banco entra');
}
fin();
