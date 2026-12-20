// v53 · paquete DINERO: FIN-01 a FIN-09 y ARQ-03 a nivel de lógica. Uso: node scripts/prueba_v53_dinero.mjs (sale con código 1 si algo falla).
// El oráculo completo (200 000 comparaciones) está en scripts/prueba_v53_dinero_oraculo.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saldo, heredaReembolsos, sinRepetidos } from '../web/reglas.js';
import * as G from '../web/gastos_logica.js';
import * as I from '../supabase/functions/ingest/logica.js';
const { consolidado, porTipo, porCategoria, errorImporte, errorEdicionPago, validarCotizacion, urlCotizacion } = G;
let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exitCode = 1; } };
const P = (id, monto, extra = {}) => ({ id, monto, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', ...extra });
const R = (id, monto, de, extra = {}) => P(id, monto, { bruto: { reembolsa: de }, ...extra });
const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');

// FIN-01
ok('FIN-01 original 100 mitad + reembolso 40: cambiar el original a «solo de la otra persona» deja saldo 60 (no 80)', () => {
  const A = P('a', 100), r = R('r', 40, 'a');
  assert.equal(saldo([A, r], null).saldo, 30);
  const s = saldo([{ ...A, reparto: 'lau' }, r], null); assert.equal(s.saldo, 60); assert.equal(s.gastado, 60); assert.equal(s.costo.lau, 60);
});
ok('FIN-01 el reembolso sigue también al pagador y a la categoría del original', () => {
  const A = P('a', 100, { categoria: 'comida' }), r = R('r', 40, 'a', { categoria: 'otro' });
  const A2 = { ...A, pagado_por: 'lau', reparto: 'osv', categoria: 'compras' };
  assert.equal(saldo([A2, r], null).saldo, -60); assert.equal(porCategoria([A2, r], null).compras, 60); assert.equal(porCategoria([A2, r], null).otro, undefined);
});
ok('FIN-01 heredaReembolsos no cambia los pagos de entrada y es idempotente', () => {
  const A = P('a', 100), r = R('r', 40, 'a', { reparto: 'osv' }); const xs = [A, r], copia = JSON.stringify(xs);
  const h = heredaReembolsos(xs); assert.equal(JSON.stringify(xs), copia); assert.equal(h[1].reparto, 'mitad'); assert.deepEqual(heredaReembolsos(h), h);
});
ok('FIN-01 un reembolso sin original vivo queda tal cual y no cuenta', () => {
  const r = R('r', 40, 'a'); assert.equal(heredaReembolsos([r])[0], r); const s = saldo([r], null); assert.equal(s.gastado, 0); assert.equal(s.sueltos.length, 1);
});
ok('FIN-01 bajar el original por debajo de lo devuelto se rechaza; igual o más, no; cambiar de moneda con reembolsos, se rechaza', () => {
  const A = P('a', 100), r = R('r', 40, 'a');
  assert.equal(errorEdicionPago(A, { monto: 30, moneda: 'EUR' }, [A, r]).codigo, 'menos_que_devuelto');
  assert.equal(errorEdicionPago(A, { monto: 30, moneda: 'EUR' }, [A, r]).devuelto, 40);
  assert.equal(errorEdicionPago(A, { monto: 40, moneda: 'EUR' }, [A, r]), ''); assert.equal(errorEdicionPago(A, { monto: 500, moneda: 'EUR' }, [A, r]), '');
  assert.equal(errorEdicionPago(A, { monto: 100, moneda: 'USD' }, [A, r]).codigo, 'moneda_con_reembolsos');
  assert.equal(errorEdicionPago(A, { monto: 1, moneda: 'USD' }, [A]), ''); // sin reembolsos, libre
  assert.equal(errorEdicionPago(A, { monto: 30, moneda: 'EUR' }, [A, { ...r, borrado: 'x' }]), ''); // un reembolso quitado ya no ata
});
// FIN-02
ok('FIN-02 el reembolso de un pago sin repartir no cuenta como «por repartir» y, al repartir el original, lo sigue', () => {
  const A = P('a', 100, { reparto: null }), r = R('r', 20, 'a', { reparto: null });
  const t = porTipo([A, r], null); assert.equal(t.sinRepartir, 80); assert.equal(t.n.sinRepartir, 0);
  assert.equal(saldo([A, r], null).saldo, 0);
  const s = saldo([{ ...A, reparto: 'mitad' }, r], null); assert.equal(s.saldo, 40); assert.equal(s.gastado, 80);
});
// FIN-03
const H1 = { id: 'h1', nombre: 'Hotel Aurora', ciudad: 'Roma', desde: 1, hasta: 3, costo_eur: 300 }, T1 = { id: 't1', de: 'Roma', a: 'Napoles', medio: 'Tren', costo_eur: 45 };
const cons = (pagos, o = {}) => consolidado({ pagos, hoteles: [H1], traslados: [T1], plan: [], presupuesto: null, tc: null, ...o });
ok('FIN-03 un taxi de 45 en transporte NO paga un tren de 45: total 390, 45 sin ligar', () => {
  const c = cons([P('x', 45, { categoria: 'transporte', comercio: 'Tren Italo' })]); assert.equal(c.estimado.traslados.total, 45); assert.equal(c.totalViaje, 390); assert.deepEqual([c.noLigado.n, c.noLigado.total], [1, 45]);
});
ok('FIN-03 un anticipo de hotel sin ligar no se adivina por nombre ni por importe', () => {
  let c = cons([P('x', 300, { categoria: 'hospedaje', comercio: 'Hotel Aurora Roma' })]); assert.equal(c.estimado.hoteles.total, 300); assert.equal(c.estimado.hoteles.lineas[0].ligadoPor, null); assert.equal(c.noLigado.total, 300);
  c = cons([P('x', 100, { categoria: 'hospedaje', comercio: 'Booking.com' })]); assert.equal(c.totalViaje, 445); // 100 pagados + 300 + 45 por pagar: se dice «no ligado», no se resta solo
});
ok('FIN-03 con vínculo explícito se cuenta una vez (hotel_id, traslado_id) y un reembolso sigue la liga', () => {
  const c = cons([P('h', 100, { categoria: 'hospedaje', bruto: { hotel_id: 'h1' } }), R('rh', 40, 'h'), P('t', 45, { categoria: 'transporte', bruto: { traslado_id: 't1' } })]);
  assert.equal(c.estimado.hoteles.lineas[0].pagado, 60); assert.equal(c.estimado.hoteles.total, 240); assert.equal(c.estimado.hoteles.lineas[0].ligadoPor, 'id');
  assert.equal(c.estimado.traslados.total, 0); assert.equal(c.totalViaje, 60 + 45 + 240); assert.equal(c.noLigado.n, 0);
});
ok('FIN-03 solo hospedaje y transporte sin liga entran en «no ligado»; lo demás, no', () => {
  const c = cons([P('x', 20, { categoria: 'comida' }), P('y', 15), P('z', 10, { categoria: 'hospedaje' })]); assert.deepEqual([c.noLigado.n, c.noLigado.total], [1, 10]);
});
ok('FIN-03 una actividad sigue ligándose solo por plan_id', () => {
  const c = consolidado({ pagos: [P('x', 25, { plan_id: 'a1' }), P('y', 25)], hoteles: [], traslados: [], plan: [{ id: 'a1', txt: 'Coliseo', costo_eur: 25, d: 4 }], presupuesto: null, tc: null }); assert.equal(c.estimado.actividades.total, 0); assert.equal(c.totalViaje, 50);
});
// FIN-05
ok('FIN-05 importes menores a un centavo se rechazan', () => {
  for (const v of ['0.001', '1e-9', '0.009', '0.0099']) assert.equal(errorImporte(v), 'menos_de_un_centavo', v);
  for (const v of ['0.01', '1', '100000']) assert.equal(errorImporte(v), '', v);
  assert.equal(errorImporte('100000.01'), 'tope'); assert.equal(errorImporte('0'), 'cero'); assert.equal(errorImporte('-5'), 'negativo'); assert.equal(errorImporte(''), 'invalido'); assert.equal(errorImporte('NaN'), 'invalido');
});
// FIN-06
ok('FIN-06 una huella repetida cuenta una vez en todas las cifras (saldo, por tipo, por categoría, consolidado)', () => {
  const a = P('a', 20, { huella: 'zz', categoria: 'comida' }), b = P('b', 20, { huella: 'zz', categoria: 'comida' });
  assert.equal(saldo([a, b], null).gastado, 20); assert.equal(porTipo([a, b], null).compartido, 20); assert.equal(porCategoria([a, b], null).comida, 20); assert.equal(consolidado({ pagos: [a, b], hoteles: [], traslados: [], plan: [], presupuesto: null, tc: null }).pagado.total, 20);
  assert.equal(sinRepetidos([a, b, P('c', 5)]).length, 2);
});
// FIN-07
ok('FIN-07 el importador topa en 100 000, igual que la interfaz', () => {
  assert.equal(I.MONTO_MAX, G.MONTO_MAX); assert.equal(G.MONTO_MAX, 100000);
  const v = (monto, extra = {}) => I.validarPago({ monto, moneda: 'EUR', comercio: 'X', ...extra }, undefined, Date.parse('2032-05-04T10:00:00Z'));
  const dentro = v('99999.99'), fuera = v('100000.01'), medio = v('500000');
  assert.equal(dentro.lectura?.estado, 'cargo'); assert.equal(fuera.lectura?.estado, 'por_confirmar'); assert.equal(fuera.lectura.motivo, 'importe_no_valido'); assert.equal(medio.lectura?.estado, 'por_confirmar');
});
// FIN-08 y FIN-09 (lectura de fuentes)
ok('FIN-08 el esquema del lector deja monto y moneda en null cuando no se leen', () => {
  const t = leer('../supabase/functions/agente/index.ts'), l = t.split('\n').find(x => x.startsWith('const TICKET'));
  assert.ok(l.includes("monto: nul('number')")); assert.ok(l.includes("anyOf: [{ type: 'string', enum: ['EUR', 'MXN', 'CAD', 'USD'] }, { type: 'null' }]")); assert.ok(/never guess an amount or a currency/.test(t));
});
ok('FIN-09 el folio leído se ve en el formulario (no hay campo oculto)', () => {
  const a = leer('../web/app.js'); assert.ok(!/type="hidden" name="folio"/.test(a)); assert.ok(/name="folio" maxlength="40"/.test(a));
});
// ARQ-03: una sola regla de conversión
ok('ARQ-03 el cliente y el servidor dan lo mismo en una tabla de respuestas (válidas y no)', () => {
  const dia = '2032-05-04', r = (rates, date = '2032-05-04', base = 'EUR', amount = 1) => ({ amount, base, date, rates });
  const casos = [[r({ MXN: 21.5 }), 'MXN'], [r({ MXN: 900 }), 'MXN'], [r({ MXN: 3 }), 'MXN'], [r({ MXN: '21.5' }), 'MXN'], [r({ MXN: 21.5 }, '2032-04-26'), 'MXN'], [r({ MXN: 21.5 }, '2032-04-27'), 'MXN'], [r({ MXN: 21.5 }, '2032-05-05'), 'MXN'],
    [r({ USD: 1.09 }, dia, 'USD'), 'USD'], [r({ CAD: 1.55 }, dia, 'EUR', 2), 'CAD'], [r({ CAD: 1.55 }), 'CAD'], [r({ USD: 1.09 }), 'GBP'], [null, 'USD'], [r({ USD: Infinity }), 'USD'], [r({ USD: 1.09 }, 'ayer'), 'USD'], [r({ USD: 1.4 }), 'USD'], [r({ USD: 0.82 }), 'USD'], [r({ USD: 0.81 }), 'USD']];
  for (const [resp, m] of casos) assert.deepEqual(G.validarCotizacion(resp, m, dia), I.validarCotizacion(resp, m, dia), JSON.stringify([resp, m]));
  assert.deepEqual(G.validarCotizacion(r({ USD: 1.09 }), 'USD', dia), { tc: 1.09, fecha: dia });
  assert.equal(G.validarCotizacion(r({ MXN: 900 }), 'MXN', dia).pendiente, 'tasa_fuera_de_banda'); assert.equal(G.validarCotizacion(r({ MXN: 21.5 }, '2032-04-26'), 'MXN', dia).pendiente, 'fecha_fuera_de_ventana');
  assert.equal(G.urlCotizacion('MXN', '2032-05-04T10:00:00Z', '2032-06-01'), I.urlCotizacion('MXN', '2032-05-04T10:00:00Z', '2032-06-01')); assert.equal(G.urlCotizacion('EUR', dia, dia), null);
});
ok('ARQ-03 las constantes y el texto de las funciones son idénticos en los dos archivos', () => {
  assert.deepEqual(G.REFERENCIA_EUR, I.REFERENCIA_EUR); assert.equal(G.BANDA_TASA, I.BANDA_TASA); assert.equal(G.DIAS_TASA, I.DIAS_TASA);
  const cuerpo = (t, nombre) => { const i = t.indexOf('export function ' + nombre), j = t.indexOf('\n}\n', i); return t.slice(i, j + 3); };
  const cli = leer('../web/gastos_logica.js'), srv = leer('../supabase/functions/ingest/logica.js');
  for (const f of ['urlCotizacion', 'validarCotizacion']) assert.equal(cuerpo(cli, f), cuerpo(srv, f), f);
});
ok('ARQ-03 el cliente usa la regla: app.js valida lo que pide y lo que guarda', () => {
  const a = leer('../web/app.js'); assert.ok(a.includes('async function cotizaCliente')); assert.ok(a.includes('validarCotizacion(j, m, hoy)')); assert.ok(!/tc_fecha: TC\.fecha \|\|/.test(a)); assert.ok(!/TC\?\.r\?\.\[f\.moneda\]/.test(a));
});
// FIN-04: migración
ok('FIN-04 la migración es aditiva e idempotente y todo va NOT VALID', () => {
  const m = leer('../supabase/migraciones/2026-12-12_v53_dinero.sql'), sql = m.replace(/--.*$/gm, '');
  assert.ok(/not exists \(select 1 from pg_constraint where conname = r\.nombre/.test(sql)); assert.ok(/not valid/i.test(sql));
  assert.ok(!/\bdrop\b|\bdelete\b|\bupdate\b|\btruncate\b/i.test(sql), 'no borra ni cambia filas');
  for (const c of ['pagos_monto_rango', 'pagos_moneda_valida', 'pagos_tc_eur_positivo', 'pagos_monto_eur_rango', 'hoteles_costo_eur_rango', 'traslados_costo_eur_rango', 'presupuesto_total_eur_rango']) assert.ok(sql.includes(c), c);
  assert.ok(!sql.includes("categoria = ''reembolso''"), 'ronda 2: la rama de reembolso negativo era inalcanzable (pagos_categoria_valida no admite esa categoría) y se quitó; el reembolso es un pago positivo con bruto.reembolsa'); assert.ok(sql.includes('monto > 0 and monto <= 100000'));
  assert.equal((sql.match(/\badd constraint\b/gi) || []).length, 1); // un solo punto de creación, dentro del ciclo
  assert.equal(G.COSTO_MAX, 100000); assert.equal(G.PRESUPUESTO_MAX, 1000000);
});
console.log(n + ' comprobaciones pasaron' + (process.exitCode ? ' (HAY FALLAS)' : ''));
