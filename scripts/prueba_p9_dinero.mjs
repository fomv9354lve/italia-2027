// Road to 9.0 · paquete j_dinero: lógica pura del dinero (Q02, S02.1 a S02.5, C06.1, C06.2). Uso: node scripts/prueba_p9_dinero.mjs
import assert from 'node:assert/strict';
import { saldo, costoPorPersona, esLiquidacion, aCentavosEur } from '../web/reglas.js';
import { consolidado, porTipo, porCategoria, reembolsable, origenTC, excluirAjenas, duplicadoDe, posiblesDuplicados } from '../web/gastos_logica.js';
let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exitCode = 1; } };
const P = (id, monto, pagado_por, reparto, extra = {}) => ({ id, monto, moneda: 'EUR', pagado_por, reparto, ...extra });
const F04 = () => [P(1, 600, 'osv', 'mitad', { categoria: 'hospedaje', comercio: 'Hotel' }), P(2, 80, 'lau', 'mitad', { categoria: 'comida' }), P(3, 30, 'lau', 'osv', { categoria: 'entradas' })];
const vacio = { hoteles: [], traslados: [], plan: [], presupuesto: null, tc: null };
const LIQ = (m = 230) => P('liq', m, 'lau', 'osv', { bruto: { tipo: 'liquidacion' } });

ok('S02.2 F04: gastado 710, saldo 230, costo A 370 y B 340', () => { const s = saldo(F04(), null); assert.equal(s.gastado, 710); assert.equal(s.saldo, 230); assert.deepEqual(costoPorPersona(F04(), null), { osv: 370, lau: 340 }); });
ok('S02.2 las dos cuentas ven el saldo con signo opuesto (roles invertidos)', () => { const inv = F04().map(p => ({ ...p, pagado_por: p.pagado_por === 'osv' ? 'lau' : 'osv', reparto: p.reparto === 'osv' ? 'lau' : p.reparto })); assert.equal(saldo(inv, null).saldo, -230); });
ok('T17 liquidar 230 (forma bruto.tipo): saldo 0, gasto 710, costos intactos, no es categoría ni porTipo ni consolidado', () => {
  const L = [...F04(), LIQ()], s = saldo(L, null);
  assert.equal(s.saldo, 0); assert.equal(s.gastado, 710); assert.deepEqual(s.costo, { osv: 370, lau: 340 });
  assert.equal(porTipo(L, null).osv, 30); assert.equal(consolidado({ pagos: L, ...vacio }).pagado.total, 710); assert.deepEqual(porCategoria(L, null), { hospedaje: 600, comida: 80, entradas: 30 });
});
ok('T17 liquidar con categoria liquidacion también vale', () => { const s = saldo([...F04(), P('l2', 230, 'lau', 'osv', { categoria: 'liquidacion' })], null); assert.equal(s.saldo, 0); assert.equal(s.gastado, 710); });
ok('T17 liquidación parcial (100) deja saldo 130', () => assert.equal(saldo([...F04(), LIQ(100)], null).saldo, 130));
ok('T17 la liquidación se puede quitar: borrada, el saldo vuelve a 230', () => assert.equal(saldo([...F04(), { ...LIQ(), borrado: '2032-05-10' }], null).saldo, 230));
ok('T18 pago parcial no duplica: 300 de 600', () => { const h = [{ id: 'h', nombre: 'Hotel de prueba', costo_eur: 600 }], p = P('a', 300, 'osv', 'mitad', { comercio: 'Hotel de prueba', bruto: { hotel_id: 'h' } }); const c = consolidado({ pagos: [p], ...vacio, hoteles: h }); assert.equal(c.pagado.total, 300); assert.equal(c.estimado.total, 300); assert.equal(c.totalViaje, 600); });
ok('T18 devolución ligada: total baja gasto, costo y saldo; parcial 30 de 80', () => {
  const base = [P('c', 80, 'lau', 'mitad', { categoria: 'comida' })];
  const tot = saldo([...base, P('r', 80, 'lau', 'mitad', { categoria: 'comida', bruto: { reembolsa: 'c' } })], null);
  assert.equal(tot.gastado, 0); assert.equal(tot.saldo, 0); assert.deepEqual(tot.costo, { osv: 0, lau: 0 });
  const par = saldo([...base, P('r', 30, 'lau', 'mitad', { bruto: { reembolsa: 'c' } })], null);
  assert.equal(par.gastado, 50); assert.equal(par.saldo, -25); assert.equal(porCategoria([...base, P('r', 30, 'lau', 'mitad', { categoria: 'comida', bruto: { reembolsa: 'c' } })], null).comida, 50);
});
ok('T18 devolución sin original vivo no cuenta y se avisa; con el original restaurado vuelve a restar', () => {
  const o = P('c', 80, 'lau', 'mitad'), r = P('r', 80, 'lau', 'mitad', { bruto: { reembolsa: 'c' } });
  const s = saldo([{ ...o, borrado: 'x' }, r], null); assert.equal(s.gastado, 0); assert.equal(s.sueltos.length, 1);
  assert.equal(saldo([o, r], null).gastado, 0);
});
ok('S02.5 reembolsable = importe menos lo ya devuelto', () => { const o = P('c', 80, 'lau', 'mitad'); assert.equal(reembolsable(o, [o, P('r', 30, 'lau', 'mitad', { bruto: { reembolsa: 'c' } })]), 50); assert.equal(reembolsable({ ...o, borrado: 'x' }, [o]), 0); });
ok('S02.5 editar, borrar y restaurar recalculan (función pura del conjunto vivo)', () => {
  const L = F04(); assert.equal(saldo(L, null).saldo, 230);
  assert.equal(saldo(L.map(p => p.id === 1 ? { ...p, monto: 400 } : p), null).saldo, 230 - 100);
  assert.equal(saldo(L.map(p => p.id === 1 ? { ...p, borrado: 'x' } : p), null).gastado, 110);
  assert.equal(saldo(L.map(p => p.id === 1 ? { ...p, borrado: null } : p), null).gastado, 710);
});
ok('S02.3 varias monedas: se suman euros, nunca originales; el original y la moneda se conservan', () => {
  const usd = P('u', 110, 'osv', 'mitad', { moneda: 'USD', tc_eur: 1.1 }), mx = P('m', 2000, 'lau', 'mitad', { moneda: 'MXN', tc_eur: 20 }); const copia = JSON.stringify(usd);
  assert.equal(saldo([usd, mx, P('e', 50, 'osv', 'mitad')], null).gastado, 250); assert.equal(JSON.stringify(usd), copia);
  assert.equal(saldo([P('s', 40, 'osv', 'mitad', { moneda: 'USD' })], { r: { USD: 2 } }).sinTC.length, 1);
});
ok('S02.3 origenTC enseña original, moneda, euros, tasa, fecha y fuente', () => { const o = origenTC(P('u', 110, 'osv', 'mitad', { moneda: 'USD', tc_eur: 1.1, bruto: { tc_fecha: '2032-05-04', tc_fuente: 'bce' } })); assert.deepEqual(o, { original: 110, moneda: 'USD', eur: 100, tasa: 1.1, fecha: '2032-05-04', fuente: 'bce' }); assert.equal(origenTC(P('e', 5, 'osv', 'mitad')), null); });
ok('S02.3 redondeo: 1201,10 entre 2 = 600,55; 100,01 lo absorbe quien pagó; conversión determinista', () => {
  assert.equal(saldo([P(1, 1201.10, 'osv', 'mitad')], null).saldo, 600.55); assert.equal(saldo([P(1, 100.01, 'osv', 'mitad')], null).saldo, 50); assert.equal(saldo([P(1, 100.01, 'lau', 'mitad')], null).saldo, -50);
  assert.deepEqual(costoPorPersona([P(1, 100.01, 'osv', 'mitad')], null), { osv: 50.01, lau: 50 });
  assert.equal(aCentavosEur(110, 1.1), 10000); assert.equal(aCentavosEur(1.005, 1), 101);
});
ok('Q02 desconocido no es cero: sin nada pagado ni costos, hayAlgo=false y la cobertura es incompleta', () => { const c = consolidado({ pagos: [], ...vacio, noches: [3, 4, 5], tramos: 2 }); assert.equal(c.hayAlgo, false); assert.equal(c.completo, false); assert.equal(c.cobertura.nochesSinPrecio, 3); assert.equal(c.cobertura.tramosSinPrecio, 2); });
ok('C06.1 cobertura en cuentas: 15 noches, un hotel de 2 noches con precio, 13 faltan', () => { const c = consolidado({ pagos: [], ...vacio, hoteles: [{ id: 'h', nombre: 'X', desde: 3, hasta: 5, costo_eur: 200 }, { id: 'g', nombre: 'Y', desde: 5, hasta: 8 }], noches: Array.from({ length: 15 }, (_, i) => 3 + i) }); assert.equal(c.cobertura.nochesSinPrecio, 13); assert.equal(c.cobertura.nochesSinHotel, 10); assert.equal(c.hayAlgo, true); assert.equal(c.completo, false); });
ok('C06.1 cobertura completa solo cuando todo tiene precio', () => { const c = consolidado({ pagos: [], ...vacio, hoteles: [{ id: 'h', nombre: 'X', desde: 3, hasta: 5, costo_eur: 200 }], noches: [3, 4], tramos: 0 }); assert.equal(c.completo, true); });
ok('S02.1 comidas: entran solo con unidad confirmada Y decisión explícita; si no, fuera y contadas', () => {
  const comidas = [{ precio_eur: 20, unidad: 'persona', cantidad: 2, decidido: true }, { precio_eur: 30, unidad: 'persona', cantidad: 2 }, { precio_eur: 15, unidad: null, cantidad: 2, decidido: true }, { precio_eur: 12, unidad: 'plato', cantidad: 3, decidido: true }];
  const c = consolidado({ pagos: [], ...vacio, comidas }); assert.equal(c.estimado.comidas.total, 76); assert.equal(c.estimado.comidas.incluidas, 2); assert.equal(c.estimado.comidas.fuera, 2); assert.equal(c.estimado.total, 76);
  assert.equal(consolidado({ pagos: [], ...vacio }).estimado.comidas.total, 0);
});
ok('S02.1 hotel pagado no se cuenta dos veces; sobrepago visible', () => { const h = [{ id: 'h', nombre: 'Hotel de prueba', costo_eur: 600 }], p = [P('a', 600, 'osv', 'mitad', { comercio: 'Hotel de prueba', bruto: { hotel_id: 'h' } })]; const c = consolidado({ pagos: p, ...vacio, hoteles: h }); assert.equal(c.totalViaje, 600); assert.equal(c.estimado.total, 0); });
ok('Filas de prueba (origen o fuente prueba) no cambian saldo, totales ni estimados', () => {
  const x = [...F04(), P('t1', 500, 'osv', 'mitad', { origen: 'prueba', categoria: 'comida' }), P('t2', 70, 'lau', 'osv', { fuente: 'prueba' })];
  assert.deepEqual(saldo(x, null), saldo(F04(), null)); assert.equal(porTipo(x, null).compartido, 680); assert.deepEqual(porCategoria(x, null), porCategoria(F04(), null));
  assert.equal(consolidado({ pagos: x, ...vacio }).totalViaje, 710);
});
ok('S02.4 compras ajenas: excluirAjenas las quita', () => assert.deepEqual(excluirAjenas([P(1, 5, 'osv', 'mitad'), P(2, 9, 'osv', 'mitad', { bruto: { ajena: true } })]).map(p => p.id), [1]));
ok('T19 la misma compra a mano, por foto y por aviso: se señala, no se fusiona ni se cuenta tres veces sin confirmar', () => {
  const m = P('m', 42.5, 'osv', 'mitad', { comercio: 'Trattoria', fecha: '2032-05-04', fuente: 'manual' }), f = P('f', 42.5, 'osv', 'mitad', { comercio: 'Trattoria', fecha: '2032-05-04', fuente: 'ticket', huella: 'img:a' }), a = P('a', 42.5, 'osv', null, { comercio: 'TRATTORIA SRL', fecha: '2032-05-04', fuente: 'banco' });
  assert.equal(duplicadoDe({ ...f, folio: null }, [m]).nivel, 'origen'); assert.equal(duplicadoDe({ huella: 'img:a', monto: 1, moneda: 'EUR' }, [f]).nivel, 'imagen');
  assert.equal(posiblesDuplicados([m, f, a]).length, 2); assert.equal(saldo([m, f, a], null).gastado, 127.5); // sin confirmar siguen siendo tres filas: la app pregunta antes de juntar
});
console.log(`${n} pasan`);
