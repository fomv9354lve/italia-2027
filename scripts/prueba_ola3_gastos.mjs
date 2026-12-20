// Ola 3 · paquete Gastos: duplicados en tres niveles (LED-276), fecha fuera del viaje (G45-02), total sin doble conteo (LED-251),
// actividades en el estimado (LED-252) y recibo ilegible o que no es recibo (servidor). Funciones reales, datos ficticios (Teo = osv, Mia = lau).
// Uso: node scripts/prueba_ola3_gastos.mjs
import assert from 'node:assert/strict';
import { duplicadoDe, fechaFueraDeViaje, consolidado, huellaBytes, huellaLibre, baseHuella } from '../web/gastos_logica.js';
import { normalizarTicket } from '../supabase/functions/agente/logica.js';

let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };
const okA = async (nombre, f) => { try { await f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };
let k = 0;
const P = o => ({ id: 'p' + (k++), fecha: '2032-05-04T10:00:00Z', moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', fuente: 'manual', ...o });
const TC = { r: { EUR: 1, MXN: 20 } };
const N = o => ({ monto: 23.5, moneda: 'EUR', comercio: 'Trattoria Prueba', fecha: '2032-05-04', fuente: 'ticket', ...o });

// ---- LED-276 nivel a: la imagen ----
await okA('la misma imagen da la misma huella y otra imagen otra', async () => { const a = await huellaBytes(new Uint8Array([1, 2, 3]).buffer), b = await huellaBytes(new Uint8Array([1, 2, 3]).buffer), c = await huellaBytes(new Uint8Array([1, 2, 4]).buffer); assert.equal(a, b); assert.notEqual(a, c); assert.match(a, /^img:/); });
ok('misma huella: duplicado de imagen aunque el contenido leído sea otro', () => { const d = duplicadoDe(N({ huella: 'img:aa', monto: 99 }), [P({ huella: 'img:aa', monto: 23.5 })]); assert.equal(d.nivel, 'imagen'); });
ok('la huella con sufijo (registrada de todos modos) sigue contando como la misma imagen', () => assert.equal(duplicadoDe(N({ huella: 'img:aa' }), [P({ huella: 'img:aa#2', monto: 1 })]).nivel, 'imagen'));
ok('huellaLibre: la columna es única, así que una imagen repetida lleva sufijo y la nueva queda libre', () => { assert.equal(huellaLibre('img:aa', []), 'img:aa'); assert.equal(huellaLibre('img:aa', [{ huella: 'img:aa' }]), 'img:aa#2'); assert.equal(huellaLibre('img:aa', [{ huella: 'img:aa' }, { huella: 'img:aa#2', borrado: 'x' }]), 'img:aa#3'); assert.equal(baseHuella('img:aa#3'), 'img:aa'); });
ok('un pago borrado no cuenta como duplicado (aunque su huella siga ocupada)', () => assert.equal(duplicadoDe(N({ huella: 'img:aa' }), [P({ huella: 'img:aa', borrado: 'x' })]), null));

// ---- nivel b: el contenido ----
ok('mismo comercio (con otra escritura), importe, moneda y día entre dos fotos = contenido', () => { const d = duplicadoDe(N({ comercio: 'TRATTORIA  prueba' }), [P({ fuente: 'ticket', monto: 23.5, comercio: 'Trattoria Prueba', fecha: '2032-05-04' })]); assert.equal(d.nivel, 'contenido'); });
ok('captura a mano repetida el mismo día = contenido', () => assert.equal(duplicadoDe(N({ fuente: 'manual' }), [P({ monto: 23.5, comercio: 'Trattoria Prueba' })]).nivel, 'contenido'));
ok('otro importe, otra moneda, otro comercio o dos días de diferencia: no es duplicado', () => {
  const e = [P({ fuente: 'ticket', monto: 23.5, comercio: 'Trattoria Prueba' })];
  assert.equal(duplicadoDe(N({ monto: 23.6 }), e), null); assert.equal(duplicadoDe(N({ moneda: 'USD' }), e), null); assert.equal(duplicadoDe(N({ comercio: 'Gelateria Sole' }), e), null);
  assert.equal(duplicadoDe(N({ fecha: '2032-05-05' }), e), null, 'misma captura a un día de distancia no se señala');
});
ok('con folio: distinto folio = dos compras; mismo folio = duplicado aunque pase un día', () => {
  const e = [P({ fuente: 'ticket', monto: 23.5, bruto: { folio: 'A-100' } })];
  assert.equal(duplicadoDe(N({ folio: 'A-101' }), e), null); assert.equal(duplicadoDe(N({ folio: 'a 100' }), e).nivel, 'contenido'); assert.equal(duplicadoDe(N({ folio: 'A-100', fecha: '2032-05-05' }), e).nivel, 'contenido');
});

// ---- nivel c: origen cruzado ----
ok('foto frente a un aviso del banco del mismo importe y día = origen', () => { const d = duplicadoDe(N(), [P({ fuente: 'banco', monto: 23.5, reparto: null })]); assert.equal(d.nivel, 'origen'); assert.equal(d.existente.fuente, 'banco'); });
ok('foto frente a un pago a mano a un día de diferencia = origen; a dos días no', () => { assert.equal(duplicadoDe(N({ fecha: '2032-05-05' }), [P({ fuente: 'manual', monto: 23.5 })]).nivel, 'origen'); assert.equal(duplicadoDe(N({ fecha: '2032-05-06' }), [P({ fuente: 'manual', monto: 23.5 })]), null); });
ok('lo ya borrado no se señala y entre varios se prefiere el contenido sobre el origen', () => { assert.equal(duplicadoDe(N(), [P({ fuente: 'banco', monto: 23.5, borrado: 'x' })]), null); const d = duplicadoDe(N(), [P({ id: 'b', fuente: 'banco', monto: 23.5 }), P({ id: 't', fuente: 'ticket', monto: 23.5 })]); assert.equal(d.existente.id, 't'); assert.equal(d.nivel, 'contenido'); });
ok('un pago nuevo sin importe válido no se compara', () => assert.equal(duplicadoDe(N({ monto: 0 }), [P({ fuente: 'ticket', monto: 23.5 })]), null));

// ---- G45-02: fecha fuera del viaje ----
const V = { inicio: '2032-05-03', fin: '2032-05-18' }, HOY = '2032-04-01';
ok('un recibo de 2004 se cuestiona (antes del viaje)', () => assert.equal(fechaFueraDeViaje('2004-03-09', V, [], HOY).motivo, 'antes'));
ok('dentro del viaje y unos días después del regreso no se cuestiona; un mes después sí', () => { assert.equal(fechaFueraDeViaje('2032-05-10', V, [], HOY), null); assert.equal(fechaFueraDeViaje('2032-05-25', V, [], '2032-05-26'), null); assert.equal(fechaFueraDeViaje('2032-06-30', V, [], '2032-08-01').motivo, 'despues'); });
ok('un pago «previo» razonable adelanta el comienzo de la ventana; uno de 2004 marcado previo no cuenta', () => {
  assert.equal(fechaFueraDeViaje('2031-09-01', V, [], HOY).motivo, 'antes');
  assert.equal(fechaFueraDeViaje('2031-09-01', V, [P({ previo: true, fecha: '2031-08-15T10:00:00Z' })], HOY), null);
  assert.equal(fechaFueraDeViaje('2031-09-01', V, [P({ previo: true, fecha: '2004-08-15T10:00:00Z' })], HOY).motivo, 'antes');
});
ok('hoy (o ayer) nunca se cuestiona, aunque falten meses para el viaje', () => { assert.equal(fechaFueraDeViaje('2032-04-01', V, [], HOY), null); assert.equal(fechaFueraDeViaje('2032-03-31', V, [], HOY), null); });
ok('sin viaje cargado solo se cuestiona lo muy viejo o muy lejano', () => { assert.equal(fechaFueraDeViaje('2004-03-09', null, [], HOY).motivo, 'sin_viaje'); assert.equal(fechaFueraDeViaje('2032-03-09', null, [], HOY), null); });

// ---- LED-251 / LED-252: cada cosa una vez ----
const H = [{ id: 'h1', nombre: 'Hotel Aurora', ciudad: 'Roma', costo_eur: 450 }, { id: 'h2', nombre: 'Hotel Dos', ciudad: 'Siena' }];
ok('un hotel ya pagado (ligado por id) cuenta una vez: lo pagado NO se suma otra vez al estimado', () => {
  const c = consolidado({ pagos: [P({ monto: 450, comercio: 'Aurora', previo: true, bruto: { hotel_id: H[0].id } })], hoteles: H, traslados: [], presupuesto: { total_eur: 1000 }, tc: TC });
  assert.equal(c.pagado.total, 450); assert.equal(c.estimado.hoteles.bruto, 450); assert.equal(c.estimado.total, 0); assert.equal(c.estimado.yaPagado, 450); assert.equal(c.totalViaje, 450); assert.equal(c.restanteEstimado, 550);
  assert.equal(c.estimado.hoteles.lineas[0].pagado, 450); assert.equal(c.estimado.hoteles.lineas[0].porPagar, 0);
});
ok('un anticipo parcial descuenta solo lo pagado: faltan 350 de 450', () => { const c = consolidado({ pagos: [P({ monto: 100, comercio: 'Hotel Aurora Roma', bruto: { hotel_id: 'h1' } })], hoteles: H, traslados: [], tc: TC }); assert.equal(c.estimado.total, 350); assert.equal(c.totalViaje, 450); });
ok('un traslado pagado y ligado por traslado_id cuenta una vez; sin liga, aunque el importe coincida, no se adivina [v53, FIN-03]', () => {
  const T = [{ id: 't1', de: 'Roma', a: 'Siena', costo_eur: 35 }];
  assert.equal(consolidado({ pagos: [P({ monto: 35, categoria: 'transporte', comercio: 'Trenitalia', bruto: { traslado_id: 't1' } })], hoteles: [], traslados: T, tc: TC }).totalViaje, 35);
  assert.equal(consolidado({ pagos: [P({ monto: 35, categoria: 'transporte', comercio: 'Trenitalia' })], hoteles: [], traslados: T, tc: TC }).totalViaje, 70);
  assert.equal(consolidado({ pagos: [P({ monto: 12, categoria: 'transporte' })], hoteles: [], traslados: T, tc: TC }).totalViaje, 47);
});
ok('un mismo pago no descuenta dos reservas', () => { const c = consolidado({ pagos: [P({ monto: 450, comercio: 'Aurora', bruto: { hotel_id: 'h1' } })], hoteles: [H[0], { id: 'h3', nombre: 'Aurora Annex', costo_eur: 450 }], traslados: [], tc: TC }); assert.equal(c.estimado.total, 450); });
ok('sin pagos ligados todo sigue igual que antes (estimado = costos capturados)', () => assert.equal(consolidado({ pagos: [P({ monto: 20 })], hoteles: H, traslados: [], tc: TC }).estimado.total, 450));
ok('actividades con costo_eur entran al estimado; sin la columna no se dice nada; las gratis no se listan', () => {
  const plan = [{ id: 'a1', txt: 'Museo', costo_eur: 25 }, { id: 'a2', txt: 'Paseo', costo_eur: null }, { id: 'a3', txt: 'Cena', costo_eur: 0 }];
  const c = consolidado({ pagos: [], hoteles: [], traslados: [], plan, tc: TC });
  assert.equal(c.estimado.actividades.total, 25); assert.equal(c.estimado.total, 25); assert.equal(c.estimado.actividades.disponible, true); assert.equal(c.estimado.actividades.lineas.length, 1);
  const sin = consolidado({ pagos: [], hoteles: [], traslados: [], plan: [{ id: 'a1', txt: 'Museo' }], tc: TC });
  assert.equal(sin.estimado.actividades.disponible, false); assert.equal(sin.estimado.total, 0); assert.equal(sin.estimado.hayDatos, false);
});
ok('una actividad pagada (pago con su plan_id) cuenta una vez', () => { const c = consolidado({ pagos: [P({ monto: 25, plan_id: 'a1' })], hoteles: [], traslados: [], plan: [{ id: 'a1', txt: 'Museo', costo_eur: 25 }], tc: TC }); assert.equal(c.estimado.total, 0); assert.equal(c.totalViaje, 25); });

// ---- servidor: recibo ilegible y foto que no es recibo (respuestas escritas a mano, sin llamar al modelo) ----
ok('el modelo dice que la foto no es un recibo: es_recibo false', () => { const t = normalizarTicket({ monto: null, moneda: null, comercio: null, fecha: null, es_recibo: false }); assert.equal(t.es_recibo, false); assert.equal(t.legible, false); });
ok('recibo ilegible: todo null y legible false (la app no abre un borrador)', () => { const t = normalizarTicket({ monto: null, moneda: null, comercio: null, fecha: null, es_recibo: true }); assert.equal(t.es_recibo, true); assert.equal(t.legible, false); assert.equal(t.monto, null); });
ok('recibo parcial (solo el comercio) sigue siendo legible; un recibo completo trae su folio saneado', () => { assert.equal(normalizarTicket({ comercio: 'Bar Sole' }).legible, true); const t = normalizarTicket({ monto: 12.5, moneda: 'EUR', comercio: 'Bar', fecha: '2032-05-04', folio: '  A-100  ', es_recibo: true }); assert.equal(t.folio, 'A-100'); assert.equal(t.es_recibo, true); });
ok('sin el campo es_recibo (respuestas viejas) se asume que sí es un recibo', () => assert.equal(normalizarTicket({ monto: 5, moneda: 'EUR' }).es_recibo, true));

console.log(`ok ${n} pruebas del paquete Gastos (ola 3)`);
