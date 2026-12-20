// v53 ronda 3A (H4): el contexto del asistente y la app dicen LO MISMO de un hotel pagado sin número de confirmación. Demo 2032, sin red.
// Correr: node scripts/prueba_v53r3a.mjs (sale con 1 si algo falla).
import assert from 'node:assert/strict';
const G = await import('../web/reglas.js'), L = await import('../supabase/functions/agente/logica.js');
G.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
let n = 0, f = 0;
const ok = (nombre, fn) => { try { fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 300)); } };
const h = { id: 'h1', nombre: 'Hotel Sole', ciudad: 'Roma', desde: 3, hasta: 6, costo_eur: 300, confirmacion: null };
// El servidor lee los pagos con columnas planas (hotel_id, reembolsa); la app, con bruto. Se prueban las dos formas contra la MISMA regla de la app.
const enApp = p => ({ ...p, bruto: { ...(p.hotel_id ? { hotel_id: p.hotel_id } : {}), ...(p.reembolsa ? { reembolsa: p.reembolsa } : {}) } });
const pago = { id: 'p1', monto: 300, moneda: 'EUR', monto_eur: 300, pagado_por: 'osv', fecha: '2032-01-10', hotel_id: 'h1' };
const ctx = (hotel, pagos) => L.construirContexto({ plan: [], traslados: [], hoteles: [hotel], tareas: [], pagos, lugares: [], slots: [], viaje: { inicio: '2032-05-03', fin: '2032-05-18' }, d: 3, ahora: new Date('2031-12-01'), texto: '' });
const dice = c => ({ sinConf: /Hoteles registrados sin número de confirmación \((\d+)/.exec(c)?.[1], marca: /\(sin confirmación\)/.test(c) });
const casos = [
  ['pagado por completo, sin número: sigue sin confirmar (decisión del dueño, 16-dic-2026)', h, [pago], '1', true],
  ['pagado y con número', { ...h, confirmacion: 'ABC9' }, [pago], '0', false],
  ['pago parcial (200 de 300)', h, [{ ...pago, monto: 200, monto_eur: 200 }], '1', true],
  ['pagado y reembolsado 100: ya no cubre', h, [pago, { id: 'r1', monto: 100, moneda: 'EUR', monto_eur: 100, reembolsa: 'p1' }], '1', true],
  ['pago de un hotel distinto', h, [{ ...pago, hotel_id: 'h9' }], '1', true],
  ['pagos sin cargar: solo se mira el número', h, undefined, '1', true],
  ['sin costo: no hay con qué comparar', { ...h, costo_eur: null }, [pago], '1', true],
  ['pago de prueba no cuenta', h, [{ ...pago, fuente: 'prueba' }], '1', true],
  ['con número de confirmación', { ...h, confirmacion: 'ABC9' }, [], '0', false],
];
for (const [nombre, hotel, pagos, sinConf, marca] of casos) ok(nombre + ': servidor y app coinciden', () => {
  const app = G.estadoHotel(hotel, pagos && pagos.map(enApp)) !== 'tentativa', srv = dice(ctx(hotel, pagos));
  assert.equal(srv.sinConf, sinConf, 'conteo del servidor'); assert.equal(srv.marca, marca, 'marca (sin confirmación)');
  assert.equal(app, sinConf === '0', 'la app coincide con el servidor');
});
ok('COLUMNAS_CHAT pide la confirmación de hoteles y las dos claves de bruto, no bruto entero', () => {
  assert.match(L.COLUMNAS_CHAT.hoteles, /\bconfirmacion\b/); assert.match(L.COLUMNAS_CHAT.pagos, /hotel_id:bruto->>hotel_id,reembolsa:bruto->>reembolsa/); assert.doesNotMatch(L.COLUMNAS_CHAT.pagos, /(^|,)bruto(,|$)/);
});
const B = await import('../web/bandeja.js');
ok('la bandeja dice que una reserva se parece a una que ya está (propuesta.parecido_a) y la pone al lado; sin la marca, no', () => {
  const x = { id: 'pp', tipo: 'reserva', rol: 'osv', motivo: 'correo_sin_verificar', estado: 'pendiente', creado: '2032-05-01T10:00:00Z', propuesta: { tabla: 'hoteles', parecido_a: 'h1', fila: { nombre: 'Hotel Sole', ciudad: 'Roma', desde: 3, hasta: 6 } } };
  const buscar = (t, id) => (t === 'hoteles' && id === 'h1' ? { nombre: 'Hotel Sole', ciudad: 'Roma', desde: 3 } : null);
  const con = B.bandejaHTML([x], { buscar }), sin = B.bandejaHTML([{ ...x, propuesta: { ...x.propuesta, parecido_a: undefined } }], { buscar });
  assert.match(con, /Se parece a una que ya está guardada|It looks like one already saved/); assert.match(con, /Ya estaba|Already there/); assert.doesNotMatch(sin, /Se parece a una|It looks like one/);
});
ok('la bandeja dice que otro pendiente parecido espera (propuesta.parecido_pendiente) y lo pone al lado', () => {
  const a = { id: 'p1', tipo: 'reserva', rol: 'osv', motivo: 'correo_sin_verificar', estado: 'pendiente', creado: '2032-05-01T10:00:00Z', propuesta: { tabla: 'hoteles', fila: { nombre: 'Hotel Mare', ciudad: 'Roma', desde: 7, hasta: 9 } } };
  const b = { ...a, id: 'p2', propuesta: { ...a.propuesta, parecido_pendiente: 'p1' } };
  const h = B.bandejaHTML([a, b]);
  assert.match(h, /Se parece a otra reserva que espera|It looks like another booking waiting/); assert.match(h, /También espera|Waiting too/);
  assert.equal((h.match(/Se parece a otra reserva que espera|It looks like another booking waiting/g) || []).length, 1, 'solo el segundo lleva la marca');
});
// N2: resolverBandeja de web/app.js con el servidor diciendo 'ya_existia' (se ejecuta la función real con piezas falsas, sin navegador).
const fuente = (await import('node:fs')).readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const cuerpo = fuente.slice(fuente.indexOf('async function resolverBandeja('), fuente.indexOf('// Pegar una confirmación (ola 5)'));
const correr = async (accion, respuesta) => {
  const textos = [];
  const fn = new Function('E', 'datosDe', 'rpcCola', 'guardado', 'tr', 'alerta', 'poner', 'document', 'CSS', cuerpo + '; return resolverBandeja;');
  const r = fn({ por_confirmar: [{ id: 'x1', tipo: 'reserva', propuesta: {} }] }, () => ({ datos: null }), async () => respuesta, (res, txt) => textos.push(txt), (en, es) => es, () => { }, () => { }, { querySelector: () => null }, { escape: x => x });
  await r('x1', accion); return textos[0];
};
const t1 = await correr('confirmar', ['ya_existia']), t2 = await correr('confirmar', ['confirmado']), t3 = await correr('descartar', ['descartado']);
ok('N2: textos de la pantalla', () => { assert.equal(t1, 'Ya estaba guardada: no se creó otra.'); assert.equal(t2, 'Confirmado. Ya está en tu viaje.'); assert.equal(t3, 'Descartado.'); });
console.log(`${n} ok, ${f} fallas`); if (f) process.exit(1);
