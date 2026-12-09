// Pruebas de lógica pura del servidor (ronda 1 de Codex): ingest, vigía, agente/correo, cuota, lugares/resolver y gmail_alertas.gs.
// Uso: node scripts/prueba_servidor.mjs → «ok N pruebas»
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { filaDeReserva as filaDeReservaBase, leerAviso, validarPago, huellaPago, validarUbicacion } from '../supabase/functions/ingest/logica.js';
import { VIAJE, FILA_VIAJE } from './fixtures/viaje_sintetico.mjs'; // viaje sintético: en producción lo lee ingest de public.viaje
import { CAL } from './fixtures/viaje_sintetico.mjs';
const filaDeExtraccion = (ext, u, id, rev, lector, feed) => filaDeExtraccionBase(ext, u, id, rev, lector, feed, CAL);
const filaDeReserva = (c, rol, o = {}) => filaDeReservaBase(c, rol, { viaje: VIAJE, ...o });
import { filaDeExtraccion as filaDeExtraccionBase } from '../supabase/functions/vigia/logica.js';
import { respuestaCorreo } from '../supabase/functions/agente/logica.js';
import { cuota as cuotaCompartida, rolInterno, iguales } from '../supabase/functions/_shared/cuota.js';

let n = 0; const pend = [];
const fallo = (nombre, e) => { console.error('FALLA:', nombre, '\n', e.stack || e.message); process.exit(1); };
const prueba = (nombre, f) => { try { const r = f(); if (r && r.then) pend.push(r.then(() => { n++; }, e => fallo(nombre, e))); else n++; } catch (e) { fallo(nombre, e); } };
const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
const idx = readFileSync(new URL('../supabase/functions/ingest/index.ts', import.meta.url), 'utf8');

// ---- ingest: reservas idempotentes ----
const tr = { tipo: 'traslado', fecha_inicio: '2029-09-08', origen: 'Roma', destino: 'Napoli', hora: '09:10' }; // sin confirmación
prueba('reserva: la clave es estable por mensaje y reserva, y el traslado sin boleto no se busca por contenido', () => {
  const a = filaDeReserva(tr, 'osv', { mensajeId: 'gmail-1', indice: 0 }), b = filaDeReserva(tr, 'osv', { mensajeId: 'gmail-1', indice: 0 });
  assert.equal(a.fila.ingesta_clave, b.fila.ingesta_clave);
  assert.equal(a.clave, undefined, 'sin código real no se adivina un duplicado (antes buscaba boleto=null y guardaba "in the email")');
  assert.equal(a.fila.boleto, 'in the email');
  assert.notEqual(filaDeReserva(tr, 'osv', { mensajeId: 'gmail-1', indice: 1 }).fila.ingesta_clave, a.fila.ingesta_clave);
  assert.notEqual(filaDeReserva(tr, 'osv', { mensajeId: 'gmail-2', indice: 0 }).fila.ingesta_clave, a.fila.ingesta_clave);
});
prueba('reserva: dos hoteles sin confirmación el mismo día NO comparten clave', () => {
  const h = nombre => ({ tipo: 'hotel', nombre, ciudad: 'Roma', fecha_inicio: '2029-09-03', fecha_fin: '2029-09-06' });
  const x = filaDeReserva(h('Hotel A'), 'osv', { mensajeId: 'm', indice: 0 }), y = filaDeReserva(h('Hotel B'), 'osv', { mensajeId: 'm', indice: 1 });
  assert.equal(x.clave, undefined); assert.notEqual(x.fila.ingesta_clave, y.fila.ingesta_clave);
  const sin = filaDeReserva(h('Hotel A'), 'osv'), sin2 = filaDeReserva(h('Hotel B'), 'osv');
  assert.notEqual(sin.fila.ingesta_clave, sin2.fila.ingesta_clave, 'sin id de mensaje la clave sale del contenido');
});
prueba('reserva: con confirmación real sí hay clave de búsqueda; basura devuelve motivo sin lanzar', () => {
  assert.deepEqual(filaDeReserva({ ...tr, confirmacion: 'ABC1' }, 'osv', { mensajeId: 'm' }).clave, { boleto: 'ABC1', d: 8, de: 'Roma', a: 'Napoli', sale: '09:10', medio: null }); // M5: el tramo y la hora forman parte de la identidad
  assert.equal(filaDeReserva('texto', 'osv').motivo, 'bad_reservation');
});
prueba('ingest/index.ts inserta con ON CONFLICT (ingesta_clave) y schema.sql la declara UNIQUE', () => {
  // [cierre A1] La escritura vive en private.insertar_reserva (ON CONFLICT (ingesta_clave)), llamada por ingresar_reservas_verificado.
  assert.match(readFileSync(new URL('../supabase/migraciones/2026-12-09_funciones_codex.sql', import.meta.url), 'utf8'), /on conflict \(ingesta_clave\) do nothing returning id into v_id/); assert.match(idx, /guardarReservas\(sb, secreto, 'reservas'/);
  for (const t of ['hoteles', 'traslados', 'plan']) assert.match(sql, new RegExp(`alter table ${t}\\s+add column if not exists ingesta_clave text unique`));
});

// ---- ingest: pagos ----
prueba('aviso [ronda 5]: el código ISO manda sobre «$»; «$» solo, sin verbo de cargo o con agrupación ambigua NO es un cargo', () => {
  assert.deepEqual(leerAviso('Compra por $25.00 USD en TIENDA X'), { monto: 25, moneda: 'USD', comercio: 'TIENDA X' });
  assert.equal(leerAviso('Compra por $1,234.56 en OXXO'), null, '«$» solo es ambiguo: por confirmar');
  assert.deepEqual([leerAviso('EUR 23.50'), leerAviso('1.234,56 EUR')], [null, null], 'sin verbo de cargo: por confirmar');
  assert.deepEqual([leerAviso('Compra EUR 23.50').monto, leerAviso('Compra 1.234,56 EUR').monto], [23.5, 1234.56]);
  assert.equal(leerAviso('sin monto'), null);
});
prueba('pago [ronda 5]: 400 si no es objeto, 422 si no hay ni importe ni texto; lo dudoso va a «por confirmar» (nunca a pagos)', () => {
  assert.equal(validarPago('x').status, 400); assert.equal(validarPago([]).status, 400); assert.equal(validarPago({}).status, 422);
  for (const b of [{ monto: -3, moneda: 'EUR' }, { monto: 'abc', moneda: 'EUR' }, { monto: 5, moneda: 'XXX' }, { monto: 5, moneda: 'EUR', fecha: 'ayer' }, { texto: 'hola' }, { monto: 1e9, moneda: 'EUR' }, { monto: '12,50', moneda: 'eur' }, { monto: 5 }]) {
    const v = validarPago(b); assert.equal(v.lectura.estado, 'por_confirmar', JSON.stringify(b)); assert.equal(v.leido, null);
  }
  assert.equal(validarPago({ monto: '12.50', moneda: 'eur', comercio: 'Bar' }).leido.monto, 12.5);
  assert.equal(validarPago({ titulo: 'Compra', texto: '$25.00 USD en Z Z Z' }).leido.moneda, 'USD');
});
prueba('pago: huella estable por id del evento; sin id incluye comercio y fecha exacta', () => {
  const v = b => validarPago(b, undefined, Date.parse('2029-09-05T00:00:00Z'));
  const a = v({ id: 'gmail-9', monto: 5 }), b = v({ id: 'gmail-9', monto: 5, comercio: 'otro' });
  assert.equal(huellaPago('osv', a), huellaPago('osv', b));
  assert.notEqual(huellaPago('osv', a), huellaPago('lau', a));
  const x = v({ monto: 5, moneda: 'EUR', comercio: 'Bar Uno', fecha: '2029-09-04T10:00:10Z' }), y = v({ monto: 5, moneda: 'EUR', comercio: 'Bar Dos', fecha: '2029-09-04T10:00:40Z' });
  assert.notEqual(huellaPago('osv', x), huellaPago('osv', y), 'misma cifra y minuto, otro comercio: otra compra');
  assert.equal(huellaPago('osv', x), huellaPago('osv', v({ monto: 5, moneda: 'EUR', comercio: 'Bar Uno', fecha: '2029-09-04T10:00:10Z' })));
});
prueba('pago: lo guardado en bruto no incluye el cuerpo del aviso; y no queda un Map de tokens sin autenticar', () => {
  assert.doesNotMatch(idx, /bruto: b[,\s}]/);
  assert.doesNotMatch(idx, /vistos\.set\(token/);
  assert.ok(idx.indexOf('autenticarCredencial(sb, secretoDe(req.headers), alcance)') < idx.indexOf("cuota(sb, 'ingest:'"), 'primero autentica, luego cuenta');
});

// ---- ingest: ubicación ----
prueba('ubicación: coordenadas y hora validadas (422, no 500); la hora es SIEMPRE la del teléfono y sin ella no se guarda', () => {
  const T = Date.parse('2029-09-04T12:00:00Z');
  for (const b of [{}, { lat: 'x', lon: 1 }, { lat: 95, lon: 1 }, { lat: 1, lon: 200 }, { lat: 41, lon: 12, tst: 'abc' }, { lat: 41, lon: 12, acc: -5 }, { lat: '', lon: 12 }])
    assert.equal(validarUbicacion(b, 'osv', T).status, 422, JSON.stringify(b));
  assert.equal(validarUbicacion(null, 'osv', T).status, 400);
  const f = b => validarUbicacion({ lat: 41.9, lon: 12.5, ...b }, 'lau', T).fila;
  // La hora de captura es la del teléfono (capturada_en) y nunca la del servidor; la base decide si caducó, es del futuro o es más vieja que la guardada.
  assert.equal(f({ tst: T / 1000 - 60 }).capturada_en, '2029-09-04T11:59:00.000Z');
  assert.equal(f({ tst: T / 1000 + 86400 * 30 }).capturada_en, new Date(T + 86400e3 * 30).toISOString(), 'una captura del futuro llega tal cual: la descarta la base');
  assert.equal(f({ tst: 1 }).capturada_en, '1970-01-01T00:00:01.000Z', 'una captura antigua llega tal cual: la descarta la base');
  for (const b of [{}, { tst: null }, { tst: '' }, { tst: true }]) assert.deepEqual(validarUbicacion({ lat: 41.9, lon: 12.5, ...b }, 'lau', T), { sinHora: true }, '[cierre A1/A4] sin tst no se guarda: ' + JSON.stringify(b));
  assert.equal(validarUbicacion({ lat: 41.9, lon: 12.5, tst: 0 }, 'lau', T).status, 422);
  assert.deepEqual([f({ tst: 1 }).rol, f({ tst: 1 }).lat, f({ tst: 1 }).lng], ['lau', 41.9, 12.5]);
});

// ---- vigía ----
prueba('vigía: el aviso nuevo anota su feed', () => {
  const ext = { relevante: true, d: 4, ciudad: 'Roma', tipo: 'huelga', titulo: { en: 'Strike', es: 'Huelga' }, accion: { en: 'Walk', es: 'Camina' }, para: 'ambos' };
  const f = filaDeExtraccion(ext, 'https://x.it/n', 'g1', '2029-09-01T00:00:00Z', 'noticias', 'https://x.it/rss');
  assert.equal(f.bruto.feed, 'https://x.it/rss');
});
prueba('vigía/index.ts revisa los errores de la RPC transaccional (altas+bajas) y de lectura previa', () => {
  const v = readFileSync(new URL('../supabase/functions/vigia/index.ts', import.meta.url), 'utf8');
  assert.match(v, /if \(eAplicar\) throw/); assert.match(v, /'obsoleto'/); assert.match(v, /if \(ePrevias\) throw/);
});

// ---- agente/correo ----
prueba('correo: error al guardar = HTTP 500 y guardado:false; descarte definitivo = 200 con descartado; guardado = guardado:true', () => {
  const c = { tipo: 'hotel', nombre: 'H' };
  assert.deepEqual([respuestaCorreo(c, { error: { message: 'rls' } }).status, respuestaCorreo(c, { error: { message: 'rls' } }).cuerpo.guardado], [500, false]);
  const d = respuestaCorreo({ tipo: 'otro' }, { descarte: 'unknown_type' }); assert.deepEqual([d.status, d.cuerpo.guardado, d.cuerpo.descartado], [200, false, true]);
  const g = respuestaCorreo(c, { error: null, repetido: true }); assert.deepEqual([g.status, g.cuerpo.guardado], [200, true]);
  assert.ok(!JSON.stringify(respuestaCorreo(c, { error: { message: 'detalle interno' } }).cuerpo).includes('detalle interno'));
});

// ---- cuota compartida y autenticación interna ----
prueba('cuota: usa la base (atómica); si no responde falla cerrada (ya no hay respaldo por instancia)', async () => {
  const usos = [];
  const sb = { rpc: async (f, a) => { usos.push([f, a]); return { data: usos.length <= 2, error: null }; } };
  assert.equal(await cuotaCompartida(sb, 'ingest:osv', 2, 60), 'ok'); assert.equal(await cuotaCompartida(sb, 'ingest:osv', 2, 60), 'ok');
  assert.equal(await cuotaCompartida(sb, 'ingest:osv', 2, 60), 'agotada'); assert.deepEqual(usos[0], ['cuota_consumir', { p_clave: 'ingest:osv', p_ventana_s: 60, p_max: 2 }]);
  const caida = { rpc: async () => { throw new Error('red'); } };
  assert.deepEqual([await cuotaCompartida(caida, 'k', 1, 60), await cuotaCompartida(caida, 'k', 1, 60)], ['control', 'control']);
});
prueba('schema.sql: cuota_consumir es atómica (upsert) y solo service_role la ejecuta', () => {
  const f = sql.slice(sql.indexOf('function cuota_consumir'));
  assert.match(f, /on conflict \(clave, ventana\) do update set n = q\.n \+ 1 returning/);
  assert.match(sql, /grant execute on function cuota_consumir\(text, int, int\) to service_role/);
  assert.match(sql, /revoke all on function cuota_consumir\(text, int, int\) from public, anon, authenticated/);
});
prueba('lugares/resolver: ingest entra con la llave de servicio + rol; nada más', () => {
  const K = 'llave-de-servicio-larga';
  const ok = { authorization: 'Bearer ' + K, rolCabecera: 'lau', ruta: 'resolver', llaveServicio: K };
  assert.equal(rolInterno(ok), 'lau');
  assert.equal(rolInterno({ ...ok, ruta: 'ficha' }), null, 'solo /resolver');
  assert.equal(rolInterno({ ...ok, authorization: 'Bearer otra' }), null);
  assert.equal(rolInterno({ ...ok, authorization: '' }), null);
  assert.equal(rolInterno({ ...ok, rolCabecera: 'admin' }), null);
  assert.equal(rolInterno({ ...ok, llaveServicio: '' , authorization: 'Bearer '}), null);
  assert.ok(iguales('abc', 'abc') && !iguales('abc', 'abd') && !iguales('abc', 'abcd'));
  const l = readFileSync(new URL('../supabase/functions/lugares/index.ts', import.meta.url), 'utf8');
  assert.match(l, /rolInterno\(/);
});

// ---- gmail_alertas.gs [ronda 5]: el script ya no interpreta; manda asunto y cuerpo ENMASCARADOS y el servidor decide ----
function cargarGs(correos, respuestas) {
  const props = { WEBHOOK: 'https://x.test/ingest/pago', CONSULTA: 'q', SECRETO: 'secreto-de-pruebas-0123456789' }, enviados = [], etiquetas = [];
  const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    GmailApp: { search: () => [{ getMessages: () => correos.map(c => ({ getId: () => c.id, getSubject: () => c.asunto, getPlainBody: () => c.cuerpo, getDate: () => new Date('2029-09-04T10:00:00Z') })) }] },
    UrlFetchApp: { fetch: (u, o) => { assert.ok(!/[?#]/.test(u), 'sin query en la URL'); assert.match(o.headers.Authorization, /^Bearer secreto-/); enviados.push(JSON.parse(o.payload)); const r = respuestas.shift(); return resp(r[0], r[1]); } },
    JSON, Date, Error, console,
  };
  vm.createContext(ctx); vm.runInContext(readFileSync(new URL('./gmail_alertas.gs', import.meta.url), 'utf8') + '\nthis.revisar = revisar; this.enmascararAvisoBanco = enmascararAvisoBanco;', ctx);
  return { ctx, props, enviados, etiquetas };
}
const banco = { asunto: 'Compra aprobada', cuerpo: 'Compra por EUR 23.50 en TRATTORIA X con tarjeta 4152 3134 5678 9012. Saldo disponible: $48,200.00. Últimos movimientos: Nómina 30,000.' };
prueba('gmail: salen id, fuente, fecha, asunto y cuerpo enmascarados; nunca la tarjeta completa ni el importe del saldo', () => {
  const { ctx, enviados } = cargarGs([{ id: 'a1', ...banco }], [[200, { ok: true, guardado: true }]]);
  ctx.revisar();
  assert.equal(enviados.length, 1);
  assert.deepEqual(Object.keys(enviados[0]).sort(), ['fecha', 'fuente', 'id', 'texto', 'titulo']); // el secreto va en la cabecera, no en el cuerpo
  assert.ok(!JSON.stringify(enviados[0]).match(/48,200|4152 3134|5678/)); assert.match(enviados[0].texto, /\[••••9012\]/);
  assert.equal(LI.validarPago(enviados[0], undefined, Date.parse('2029-09-05T00:00:00Z')).leido.monto, 23.5, 'el servidor lee el cargo del texto enmascarado');
});
prueba('gmail: marca procesado solo con guardado:true (o descartado:true); un error HTTP se reintenta', () => {
  const g = (resp) => { const s = cargarGs([{ id: 'b1', ...banco }], [resp]); s.ctx.revisar(); return JSON.parse(s.props.VISTOS); };
  assert.deepEqual(g([200, { ok: true }]), [], 'ok sin guardado:true no basta');
  assert.deepEqual(g([200, { guardado: false }]), []);
  assert.deepEqual(g([500, { error: 'db' }]), []);
  assert.deepEqual(g([502, 'Bad Gateway']), []);
  assert.deepEqual(g([200, { ok: true, guardado: true, estado: 'por_confirmar' }]), ['b1']);
  assert.deepEqual(g([422, { error: 'no_amount', descartado: true }]), ['b1']);
});
prueba('gmail: la máscara del script es la del servidor', () => {
  const { ctx } = cargarGs([], []);
  for (const t of [banco.cuerpo, 'Compra por $25.00 USD en TIENDA X', 'IBAN IT60X0542811101000000123456 abono 5 EUR', 'CLABE 012180001234567891 · Balance: USD 1,234.56'])
    assert.equal(ctx.enmascararAvisoBanco(t, 280), LI.recortarAviso(t), t);
});

// ---- Ronda 2 parte A (Codex): A5, A6, M3, M4, M6, M12 ----
import * as LI from '../supabase/functions/ingest/logica.js';
import * as CU from '../supabase/functions/_shared/cuota.js';
import * as CO from '../supabase/functions/_shared/cors.js';
prueba('A5: el saldo no es el cargo; «Compra de $25.00 USD. Saldo MXN 1000» = 25 USD', () => {
  assert.deepEqual([LI.leerAviso('Compra de $25.00 USD. Saldo MXN 1000').monto, LI.leerAviso('Compra de $25.00 USD. Saldo MXN 1000').moneda], [25, 'USD']);
  assert.deepEqual([LI.leerAviso('Saldo disponible MXN 1000. Compra por EUR 5.50 en BAR X').monto, LI.leerAviso('Saldo disponible MXN 1000. Compra por EUR 5.50 en BAR X').moneda], [5.5, 'EUR']);
});
prueba('A5: «Compra 18,50 €» se acepta (símbolo después) y el símbolo antes también', () => {
  const a = LI.leerAviso('Compra 18,50 €'), b = LI.leerAviso('Compra €18,50');
  assert.deepEqual([a.monto, a.moneda, b.monto, b.moneda], [18.5, 'EUR', 18.5, 'EUR']);
});
prueba('A5: dos importes en el tramo de la operación = por confirmar (nunca se elige uno)', () => {
  assert.equal(LI.leerAviso('Cargo EUR 10.00 y USD 12.00'), null);
  assert.equal(LI.validarPago({ texto: 'Cargo EUR 10.00 y USD 12.00' }).lectura.motivo, 'varios_importes');
  assert.equal(LI.validarPago({ texto: 'Compra de $25.00 USD. Saldo MXN 1000' }).leido.monto, 25);
});
prueba('A6: la ruta /pago consulta conecta.pagos antes de guardar', () => {
  assert.equal(LI.conexionActiva({ conecta: { pagos: true } }, 'pagos'), true);
  assert.equal(LI.conexionActiva({ conecta: { pagos: false } }, 'pagos'), false);
  assert.equal(LI.conexionActiva({ conecta: {} }, 'pagos'), false); assert.equal(LI.conexionActiva(null, 'pagos'), false);
  const i = idx.indexOf("tipo === 'pago'"), j = idx.indexOf("from('pagos')");
  assert.ok(/conexionActiva\(/.test(idx.slice(i, j)), 'el consentimiento se comprueba antes del upsert de pagos');
});
prueba('M3: la cuota falla cerrada (503) si no se puede verificar, y distingue 429 de 503', async () => {
  const caida = { rpc: async () => { throw new Error('red'); } }, malo = { rpc: async () => ({ data: null, error: { message: 'x' } }) };
  assert.equal(await CU.cuota(caida, 'k', 1, 60), 'control'); assert.equal(await CU.cuota(malo, 'k', 1, 60), 'control');
  assert.equal(await CU.cuota({ rpc: async () => ({ data: false, error: null }) }, 'k', 1, 60), 'agotada');
  assert.equal(await CU.cuota({ rpc: async () => ({ data: true, error: null }) }, 'k', 1, 60), 'ok');
  assert.equal(CU.respuestaCuota('control').status, 503); assert.equal(CU.respuestaCuota('agotada').status, 429); assert.equal(CU.respuestaCuota('ok'), null);
  // dos instancias con el control caído NO conceden un cupo cada una
  const r = await Promise.all([CU.cuota(caida, 'g', 1, 60), CU.cuota(caida, 'g', 1, 60)]); assert.deepEqual(r, ['control', 'control']);
  const args = []; await CU.cuota({ rpc: async (f, a) => { args.push(a); return { data: true, error: null }; } }, 'k', 100, 60, 25); assert.equal(args[0].p_peso, 25);
});
prueba('M3: todas las rutas de coste usan la cuota compartida y el cuerpo se lee con tope', async () => {
  for (const r of ['rutas', 'hoteles', 'agente', 'concierge', 'lugares', 'ingest']) { const s = readFileSync(new URL(`../supabase/functions/${r}/index.ts`, import.meta.url), 'utf8'); assert.match(s, /cuota\(sb,/, r); assert.doesNotMatch(s, /usos\.set\(/, r); }
  const mk = (t, h = {}) => new Request('http://x/', { method: 'POST', body: t, headers: h });
  assert.equal((await CU.leerCuerpoAcotado(mk('abc'), 10)).texto, 'abc');
  assert.equal((await CU.leerCuerpoAcotado(mk('x'.repeat(50)), 10)).excedido, true);
  assert.equal((await CU.leerCuerpoAcotado(mk('x', { 'content-length': '999' }), 10)).excedido, true);
  const chunks = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('x'.repeat(8))); c.enqueue(new TextEncoder().encode('x'.repeat(8))); c.close(); } });
  assert.equal((await CU.leerCuerpoAcotado(new Request('http://x/', { method: 'POST', body: chunks, duplex: 'half' }), 10)).excedido, true, 'sin Content-Length también se corta');
});
prueba('M4: CORS compartido con apikey, x-client-info, Vary y OPTIONS; ingest lo usa en sus respuestas', () => {
  const h = CO.cabecerasCors(new Request('http://x/', { headers: { origin: 'https://app.example' } }), { permitidos: ['https://app.example'] });
  assert.equal(h['access-control-allow-origin'], 'https://app.example'); assert.match(h.vary, /Origin/i);
  for (const x of ['authorization', 'content-type', 'apikey', 'x-client-info']) assert.match(h['access-control-allow-headers'], new RegExp(x));
  assert.equal(CO.cabecerasCors(new Request('http://x/', { headers: { origin: 'https://malo.example' } }), { permitidos: ['https://app.example'] })['access-control-allow-origin'], undefined);
  assert.equal(CO.cabecerasCors(new Request('http://x/'), { permitidos: [] })['access-control-allow-origin'], '*');
  for (const r of ['agente', 'concierge', 'lugares', 'rutas', 'hoteles', 'ingest']) { const s = readFileSync(new URL(`../supabase/functions/${r}/index.ts`, import.meta.url), 'utf8'); assert.match(s, /cabecerasCors/, r); assert.doesNotMatch(s, /'access-control-allow-headers': 'authorization, content-type'/, r); }
});
prueba('M6: la cotización es la de la fecha del gasto; la huella usa emisor y formato canónico', () => {
  assert.equal(LI.urlCotizacion('USD', '2029-09-04T10:00:00.000Z', '2029-09-10'), 'https://api.frankfurter.dev/v1/2029-09-04?from=EUR&symbols=USD');
  assert.equal(LI.urlCotizacion('USD', null, '2029-09-10'), 'https://api.frankfurter.dev/v1/2029-09-10?from=EUR&symbols=USD');
  assert.equal(LI.urlCotizacion('EUR', null, '2029-09-10'), null);
  const v = fuente => ({ id: 'abc', fuente, leido: { monto: 5, moneda: 'EUR', comercio: 'X' }, fecha: null });
  assert.notEqual(LI.huellaPago('osv', v('gmail')), LI.huellaPago('osv', v('macrodroid')), 'el mismo id de emisores distintos no choca');
  const sinId = { id: null, fuente: 'aviso', leido: { monto: 5, moneda: 'EUR', comercio: 'Bar  X' }, fecha: null };
  assert.equal(LI.huellaPago('osv', sinId, '{"monto":5,"moneda":"EUR"}'), LI.huellaPago('osv', sinId, '{ "moneda": "EUR",\n "monto": 5 }'), 'dos serializaciones equivalentes dan la misma huella');
  assert.notEqual(LI.huellaPago('osv', sinId, '{"monto":5}'), LI.huellaPago('osv', sinId, '{"monto":6}'));
});
prueba('M12: calendario: 23:30 + 2 h termina al día siguiente; datos inválidos se omiten', () => {
  assert.equal(LI.finIcs(3, '23:30', 120, VIAJE), '20290904T013000'); assert.equal(LI.finIcs(30, '23:30', 120, VIAJE), '20291001T013000'); assert.equal(LI.finIcs(3, '23:30', 120), null, 'sin viaje no hay fecha');
  assert.equal(LI.inicioIcs(3, '9:05', VIAJE), '20290903T090500'); assert.equal(LI.inicioIcs(3, 'xx', VIAJE), null);
  const ics = LI.construirIcs({ plan: [{ id: 'a', d: 3, h: '23:30', dur_min: 120, quien: 'ambos', txt: 'Cena' }, { id: 'b', d: 99, h: '10:00', quien: 'ambos', txt: 'Malo' }], hoteles: [], slots: [], lugares: [], rol: 'osv', es: true, viaje: VIAJE });
  assert.match(ics, /DTSTART;TZID=Europe\/Rome:20290903T233000/); assert.match(ics, /DTEND;TZID=Europe\/Rome:20290904T013000/); assert.doesNotMatch(ics, /Malo/);
  assert.match(idx, /503/); assert.match(idx, /construirIcs\(/);
});

prueba('SQL pendiente (no aplicado): cuota con peso, ingresar_pago con consentimiento en la transacción, bitácora sin bruto', () => {
  const m = readFileSync(new URL('../supabase/migraciones/2026-12-09_funciones_codex.sql', import.meta.url), 'utf8');
  assert.match(m, /cuota_consumir\(p_clave text, p_ventana_s int, p_max int, p_peso int default 1\)/); assert.match(m, /drop function if exists public\.cuota_consumir\(text, int, int\)/);
  assert.match(m, /function private\.ingresar_pago[\s\S]*for share[\s\S]*connection_off/); assert.doesNotMatch(m, /grant execute on function (public|private)\.ingresar_pago\(text, jsonb\)/, '[cierre A1] solo por ingresar_pago_verificado');
  assert.match(m, /permitidas text\[\] := array\['id'/); assert.doesNotMatch(m, /- quitar/); assert.match(m, /hoteles_identidad_negocio/); assert.match(m, /traslados_identidad_negocio/);
});

await Promise.all(pend);
console.log(`ok ${n} pruebas`);
