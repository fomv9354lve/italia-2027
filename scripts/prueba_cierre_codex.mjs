// Cierre de la verificación de Codex (docs/revisiones/2026-12-09_codex_verifica_funciones.md): cada hallazgo parcial y cada regresión
// tiene aquí su caso reproducido, escrito ANTES del arreglo (la prueba falla y luego pasa). Usa el arnés scripts/fixtures/arnes_funciones.mjs,
// que carga los index.ts reales en Node con Deno, Supabase, Anthropic, Google y el transporte simulados. Uso: node scripts/prueba_cierre_codex.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { cargarFuncion, crearSb } from './fixtures/arnes_funciones.mjs';
import { relojControlado, vaciarMicrotareas, observar } from './fixtures/reloj_controlado.mjs';
import * as LI from '../supabase/functions/ingest/logica.js';
import * as CL from '../supabase/functions/concierge/logica.js';
import { pedirAnclado } from '../supabase/functions/concierge/transporte.js';
import * as TR from '../supabase/functions/concierge/transporte.js';
import { leerAtom } from '../supabase/functions/vigia/logica.js';
import { VIAJE, FILA_VIAJE } from './fixtures/viaje_sintetico.mjs'; // viaje sintético: en producción lo leen vigia e ingest de public.viaje
import * as VL from '../supabase/functions/vigia/logica.js';
const filaDeReservaV = (c, rol, o = {}) => LI.filaDeReserva(c, rol, { viaje: VIAJE, ...o });

process.removeAllListeners('warning');
// Si una prueba deja una promesa colgada sin temporizadores, Node sale sin terminar la suite: eso es una FALLA, nunca un silencio.
let terminado = false;
process.on('exit', () => { if (!terminado) { console.error('FALLA: la suite terminó con pruebas colgadas (una promesa nunca se resolvió)'); process.exitCode = 1; } });
let n = 0; const pend = [];
const fallas = [];
const fallo = (nombre, e) => { fallas.push(nombre); console.error('FALLA:', nombre, '\n   ', String(e.message).split('\n').slice(0, 4).join(' | ')); };
const prueba = (nombre, f) => { pend.push(Promise.resolve().then(f).then(() => { n++; }, e => fallo(nombre, e))); };
// Las pruebas con arnés comparten globalThis (Deno, fetch): se ejecutan una tras otra.
let cola = Promise.resolve();
const serie = (nombre, f) => { cola = cola.then(() => Promise.resolve().then(f).then(() => { n++; }, e => fallo(nombre, e))); pend.push(cola); };
const leer = r => readFileSync(new URL(r, import.meta.url), 'utf8');
// Las pruebas de propiedad (miles de variantes, síncronas) corren AL FINAL, solas: no deben falsear las pruebas que miden plazos.
const alFinal = []; const pruebaPesada = (nombre, f) => alFinal.push([nombre, f]);
// [cierre A1] Reservas: la decisión y la escritura viven en la base (private.ingresar_reserva, en la transacción de ingresar_reservas_verificado).
// Aquí se prueba lo que hace JS: qué ítems manda en UNA llamada y cómo traduce el resultado. `decidir(item)` simula la respuesta por ítem.
function sbReservas(decidir = it => it.descartar ? { guardada: false, motivo: it.descartar } : it.por_confirmar ? { guardada: false, por_confirmar: true, motivo: it.motivo } : { guardada: true, tabla: it.tabla }) {
  const lotes = [];
  const sb = crearSb({ responder: () => ({ data: [], error: null }), rpc: (n, a) => n === 'verificar_credencial' ? { data: a.p_secreto === SECRETO ? 'osv' : null, error: null } : n === 'cuota_consumir' ? { data: true, error: null }
    : n === 'ingresar_reservas_verificado' ? (lotes.push(a), { data: a.p_secreto === SECRETO ? { resultado: a.p_items.map(decidir) } : { error: 'credencial_invalida' }, error: null }) : { data: null, error: { message: n } } });
  return { sb, lotes, items: () => lotes.flatMap(l => l.p_items) };
}
const sqlIngest = leer('../supabase/migraciones/2026-12-12_v53_ingest.sql'); // [v53 r3a] la definición vigente de private.ingresar_reserva
const sqlReserva = () => { const i = sqlIngest.indexOf('create or replace function private.ingresar_reserva'); return sqlIngest.slice(i, sqlIngest.indexOf('end $$;', i)).replace(/--.*$/gm, ''); };
const sql = leer('../supabase/migraciones/2026-12-09_funciones_codex.sql');
const ENV = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'llave-servicio', GOOGLE_PLACES_KEY: 'g', LITEAPI_KEY: 'l', ANTHROPIC_API_KEY: 'k' }; // las rutas CON llave; el modo sin llaves está en prueba_sin_llaves.mjs
// Sin red real: cada prueba instala su fetch falso y, al terminar, se vuelve a ESTE guardián (no al fetch de Node). Una llamada que se escape falla a la vista.
const fetchReal = async (u) => { throw new Error('red real prohibida en las pruebas: ' + String(u?.url ?? u)); };
globalThis.fetch = fetchReal;
const SECRETO = 'secreto-de-pruebas-0123456789';
const AUT = { authorization: 'Bearer ' + SECRETO };
const post = (url, cuerpo, extra = {}) => ({ url, init: { method: 'POST', headers: AUT, body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), ...extra } });
const flujo = (bytes, trozo = 65536) => new ReadableStream({ start(c) { for (let i = 0; i < bytes; i += trozo) c.enqueue(new Uint8Array(Math.min(trozo, bytes - i)).fill(97)); c.close(); } });

// ============ A5: del correo del banco al registro del pago ============
function cargarGs(correos, archivo = 'gmail_alertas.gs') {
  const props = { WEBHOOK: 'https://x/ingest/pago', CONSULTA: 'q', SECRETO }, enviados = [];
  const ctx = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    GmailApp: { search: () => [{ getMessages: () => correos.map(c => ({ getId: () => c.id, getSubject: () => c.asunto, getPlainBody: () => c.cuerpo, getDate: () => new Date(Date.now() - 3600e3) })) }] },
    UrlFetchApp: { fetch: (u, o) => { enviados.push(JSON.parse(o.payload)); enviados.at(-1).__auth = o.headers?.Authorization; return { getResponseCode: () => 200, getContentText: () => '{"guardado":true}' }; } },
    JSON, Date, Error, console, isFinite, Number, String, RegExp, Math, SECRETO });
  vm.runInContext(leer('./' + archivo) + '\nthis.revisar = revisar; this.enmascararAvisoBanco = enmascararAvisoBanco; this.urlDestino = urlDestino;', ctx);
  return { ctx, enviados, props };
}
function ingestSb(estado = { pagos: true }, extra = {}) {
  const escrituras = [];
  return { estado, escrituras, sb: crearSb({
    responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : r.tabla === 'perfil' ? { data: { respuestas: { conecta: { pagos: estado.pagos } } }, error: null }
      : r.op === 'upsert' || r.op === 'insert' ? (escrituras.push(r), extra.escritura?.(r) ?? { data: [{ id: 1 }], error: null }) : { data: [], error: null },
    rpc: (nombre, args) => nombre === 'cuota_consumir' ? { data: true, error: null } : nombre === 'verificar_credencial' ? { data: args.p_secreto === SECRETO ? 'osv' : null, error: null } : nombre === 'ingresar_pago_verificado' ? (args.p_secreto !== SECRETO ? { data: 'credencial_invalida', error: null } : null) ?? extra.ingresar?.(args) ?? (estado.pagos ? (escrituras.push({ rpc: args }), { data: 'guardado', error: null }) : { data: 'connection_off', error: null }) : { data: null, error: null },
  }) };
}
const filaPago = ({ sb, escrituras }) => { const p = sb.rpcs.find(r => r.nombre === 'ingresar_pago_verificado'); return p ? p.args.p_fila : escrituras.find(e => e.tabla === 'pagos')?.datos; };
const avisos = [
  ['Compra de $25.00 USD en TIENDA X. Saldo disponible MXN 1000', 25, 'USD'],
  ['Cargo 25 USD en AMAZON. Saldo MXN 1,000.00', 25, 'USD'],
  ['Saldo MXN 1000. Cargo 25 USD en AMAZON', 25, 'USD'],
  ['Compra por EUR 23.50 en TRATTORIA X. Saldo disponible: $48,200.00. Últimos movimientos: Nómina 30,000.', 23.5, 'EUR'],
];
for (const [texto, monto, moneda] of avisos) serie('A5 de punta a punta: ' + texto.slice(0, 30), async () => {
  const gs = cargarGs([{ id: 'm1', asunto: 'Compra aprobada', cuerpo: texto }]); gs.ctx.revisar();
  assert.equal(gs.enviados.length, 1, 'el script debe mandar el aviso');
  const e = ingestSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb });
  globalThis.fetch = async () => new Response(JSON.stringify({ rates: { USD: 1.1 }, date: '2029-09-04' }));
  const { __auth, ...cuerpoGs } = gs.enviados[0]; assert.equal(__auth, 'Bearer ' + SECRETO, 'el secreto viaja en la cabecera');
  const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify(cuerpoGs) });
  globalThis.fetch = fetchReal;
  assert.equal(r.status, 200); const f = filaPago(e);
  assert.deepEqual([f.monto, f.moneda], [monto, moneda], 'la fila guardada');
  assert.notEqual(f.monto, 1000);
});
prueba('A5: un cargo negativo o un reembolso nunca es un cargo: va a «por confirmar» (el script ya no interpreta, solo enmascara)', () => {
  for (const t of ['Reembolso -25 USD en TIENDA X', 'Ajuste -$25.00 USD', 'Compra por -25 USD en BAR Z Z', 'Abono −EUR 10.00']) {
    assert.equal(LI.leerAviso(t), null, t); assert.equal(LI.leerAvisoEstricto(t).estado, 'por_confirmar', t);
  }
  assert.equal(LI.validarPago({ monto: -25, moneda: 'USD' }).lectura.estado, 'por_confirmar');
});
prueba('A5: la máscara del script es la del servidor en todos los avisos', () => {
  const { ctx } = cargarGs([]);
  for (const t of [...avisos.map(a => a[0]), 'Total 18,50 €', 'Cargo EUR 10.00 y USD 12.00', '$1,234.56 en OXXO con tarjeta 4152313456789012', 'Saldo MXN 1000. Cargo 25 USD', 'IBAN IT60X0542811101000000123456'])
    for (const max of [280, 1500]) assert.equal(ctx.enmascararAvisoBanco(t, max), LI.enmascararAviso(t, max), t);
});
// ============ A6: consentimiento atómico ============
serie('A6: el consentimiento se apaga durante la cotización: no se escribe y responde 403', async () => {
  const e = ingestSb({ pagos: true }); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb });
  globalThis.fetch = async () => { e.estado.pagos = false; return new Response(JSON.stringify({ rates: { USD: 1.1 }, date: '2029-09-04' })); };
  const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'x1', monto: 25, moneda: 'USD' }) });
  globalThis.fetch = fetchReal;
  assert.equal(r.status, 403); assert.equal((await r.json()).descartado, true);
  assert.equal(e.escrituras.length, 0, 'ninguna escritura de pago');
  assert.ok(e.sb.rpcs.some(c => c.nombre === 'ingresar_pago_verificado'), 'se usó la RPC atómica');
  assert.ok(!e.sb.registros.some(q => q.tabla === 'pagos' && q.op === 'upsert'), 'sin upsert directo a pagos');
});
serie('A6: pago repetido responde guardado:true (el emisor lo da por listo) y el emitido lleva la huella legada', async () => {
  const e = ingestSb({ pagos: true }, { ingresar: () => ({ data: 'repetido', error: null }) }); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb });
  const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-9', monto: 5, moneda: 'EUR' }) });
  const j = await r.json(); assert.equal(r.status, 200); assert.equal(j.guardado, true); assert.equal(j.repetido, true);
  const p = e.sb.rpcs.find(c => c.nombre === 'ingresar_pago_verificado').args;
  assert.equal(p.p_secreto, SECRETO); assert.equal(p.p_rol, undefined, '[cierre A1] la escritura verifica el secreto, no recibe un rol'); assert.deepEqual(p.p_fila.huellas_legadas, ['gmail-9']);
});
serie('A6: si la RPC falla responde 503 (el emisor reintenta) y no cae a un upsert', async () => {
  const e = ingestSb({ pagos: true }, { ingresar: () => ({ data: null, error: { message: 'x' } }) }); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb });
  const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'g1', monto: 5 }) });
  assert.equal(r.status, 503); assert.equal(e.escrituras.length, 0);
});
prueba('A6: el booleano del consentimiento es estricto, igual en JS y en SQL', () => {
  for (const v of ['true', 'yes', 1, 'on', 't', null, undefined, {}]) assert.equal(LI.conexionActiva({ conecta: { pagos: v } }, 'pagos'), false, String(v));
  assert.equal(LI.conexionActiva({ conecta: { pagos: true } }, 'pagos'), true);
  const f = sql.slice(sql.indexOf('function private.ingresar_pago'), sql.indexOf('revoke all on function private.ingresar_pago'));
  assert.match(f, /'true'::jsonb/); assert.doesNotMatch(f, /::boolean/, 'castear texto a boolean admite «yes», «t», «1»');
  assert.match(f, /for share/);
});

// ============ A7: place_id propio en la sugerencia ============
const compartirSb = (errInsert) => { const ins = []; return { ins, sb: crearSb({
  responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : r.tabla === 'sugerencias' && r.op === 'insert' ? (ins.push(r.datos), { error: errInsert?.(r.datos) ?? null }) : { data: [], error: null } }) }; };
const verifica = (nombre) => nombre === 'verificar_credencial';
const resolverFalso = lugar => { globalThis.fetch = async u => String(u).includes('/lugares/resolver') ? new Response(JSON.stringify(lugar)) : new Response('{}', { status: 404 }); };
serie('A7: la sugerencia guarda place_id en su columna y el texto ya no lo lleva incrustado', async () => {
  const c = compartirSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  resolverFalso({ place_id: 'ChIJabcdefghij1', nombre: 'Trattoria Z', direccion: 'Via X 1', via: 'texto' });
  const r = await llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ texto_o_url: 'Trattoria Z Roma' }) });
  assert.equal(r.status, 200); assert.equal((await r.json()).identificado, true);
  assert.equal(c.ins[0].place_id, 'ChIJabcdefghij1'); assert.doesNotMatch(c.ins[0].txt, /ChIJ/);
});
serie('A7: solo con place_id (sin nombre) se guarda el texto de origen y el id en la columna; identificado:false', async () => {
  const c = compartirSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  resolverFalso({ place_id: 'ChIJabcdefghij2', nombre: null, direccion: null, via: 'enlace' });
  const r = await llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ texto_o_url: 'https://maps.app.goo.gl/abc' }) });
  const j = await r.json(); assert.equal(j.identificado, false);
  assert.equal(c.ins[0].place_id, 'ChIJabcdefghij2'); assert.doesNotMatch(c.ins[0].txt, /ChIJ/); assert.match(c.ins[0].txt, /maps\.app\.goo\.gl/);
});
serie('A7: si la columna aún no existe (migración sin aplicar) reintenta sin ella y conserva el id en el texto; otro fallo = 503 sin detalle', async () => {
  const c = compartirSb(d => ('place_id' in d ? { code: '42703', message: 'column "place_id" does not exist' } : null)); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  resolverFalso({ place_id: 'ChIJabcdefghij3', nombre: 'Bar Q', direccion: null, via: 'texto' });
  const r = await llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ texto_o_url: 'Bar Q' }) });
  assert.equal(r.status, 200); assert.equal(c.ins.length, 2); assert.match(c.ins[1].txt, /ChIJabcdefghij3/); assert.ok(!('place_id' in c.ins[1]));
  const c2 = compartirSb(() => ({ code: 'XX000', message: 'detalle interno' })); const f2 = await cargarFuncion('ingest', { env: ENV, sb: c2.sb });
  const r2 = await f2.llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ texto_o_url: 'Bar Q' }) });
  globalThis.fetch = fetchReal; assert.equal(r2.status, 503); assert.doesNotMatch(await r2.text(), /detalle interno/);
});

// ============ A9: rangos especiales ============
prueba('A9: se rechazan los rangos reservados (documentación y el resto del registro especial de IANA)', () => {
  const malas = ['192.0.0.8', '192.0.2.1', '198.51.100.7', '203.0.113.9', '192.31.196.1', '192.52.193.1', '192.175.48.1', '192.88.99.1', '198.18.0.1', '198.19.255.1', '240.0.0.1', '255.255.255.255', '100.127.0.1', '0.1.2.3',
    '2001:db8::1', '3fff::1', '3fff:fff:ffff::1', '2001::1', '2001:2::1', '2001:10::1', '2001:20::1', '2001:30::1', '2001:4:112::1', '5f00::1', '2620:4f:8000::1', '::ffff:0:c0a8:101', '64:ff9b:1::1', '64:ff9b::808:808', '100::1', 'fec0::1', 'ff02::1', '2002:808:808::1', '::ffff:192.0.2.1'];
  for (const ip of malas) assert.equal(CL.ipPrivada(ip), true, ip);
  for (const ip of ['8.8.8.8', '93.184.216.34', '192.0.1.1', '198.20.0.1', '2606:4700:4700::1111', '2a00:1450:4009::1', '2001:4860:4860::8888', '2001:200::1', '4000::1']) assert.equal(CL.ipPrivada(ip), false, ip);
});

// ============ Transporte de Concierge ============
const enc = new TextEncoder();
const conexion = (trozos, { esperaCuerpo = 0 } = {}) => { let i = 0; return { write: async () => {}, close() { this.cerrada = true; }, read: async () => { if (i >= trozos.length) return null; const t = trozos[i++]; if (i > 1 && esperaCuerpo) await new Promise(r => setTimeout(r, esperaCuerpo)); return typeof t === 'string' ? enc.encode(t) : t; } }; };
const pide = (trozos, ms = 200, opt) => pedirAnclado('https://sitio.it/x', '93.184.216.34', { conectar: async () => conexion(trozos, opt), ms });
const rechaza = async (p) => { let ok = false; try { await p; ok = true; } catch { /* esperado */ } assert.equal(ok, false, 'debía rechazar'); };
prueba('transporte: el plazo cubre también el cuerpo (una lectura lenta se corta)', async () => {
  const r = await pide(['HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 10\r\n\r\n', 'abcdefghij'], 10, { esperaCuerpo: 60 });
  await rechaza(new Response(r.body).text());
});
prueba('transporte: el plazo cubre también las cabeceras', async () => {
  const c = { write: async () => {}, close() {}, read: () => new Promise(() => {}) };
  await rechaza(pedirAnclado('https://sitio.it/x', '93.184.216.34', { conectar: async () => c, ms: 15 }));
});
prueba('transporte: Content-Length exacto (menos bytes = error; más bytes = se recorta; inválido = error)', async () => {
  await rechaza(pide(['HTTP/1.1 200 OK\r\nContent-Length: 500\r\n\r\nabcdefghijkl']).then(r => new Response(r.body).text()));
  assert.equal(await (await pide(['HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nabcdefghijkl'])).text(), 'abcde');
  assert.equal(await (await pide(['HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nab', 'cde'])).text(), 'abcde');
  for (const cl of ['abc', '-1', '5, 6', '1e3']) await rechaza(pide([`HTTP/1.1 200 OK\r\nContent-Length: ${cl}\r\n\r\nabcde`]).then(r => new Response(r.body).text()));
});
prueba('transporte: un cuerpo chunked sin el trozo final es un error, no un fin normal', async () => {
  await rechaza(pide(['HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nhello\r\n']).then(r => new Response(r.body).text()));
  assert.equal(await (await pide(['HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nhello\r\n0\r\n\r\n'])).text(), 'hello');
});

// ============ Concierge de punta a punta: guardadas, fuentes individuales ============
function concierge({ reseñas = [], web = true, menuOk = false, extraidos }) {
  const rpc = [], Portada = '<html><body><p>Reservations open 30 days before. Cash only, no cards accepted.</p><a href="/menu">Menu</a></body></html>';
  const sb = crearSb({
    usuario: { data: { user: { email: 'o@x', id: 'u1' } } },
    responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : r.tabla === 'perfil' ? { data: [{ rol: 'osv', respuestas: {} }], error: null } : { data: null, error: null },
    rpc: (nombre, args) => { if (nombre === 'cuota_consumir') return { data: true, error: null }; rpc.push({ nombre, args }); return { data: args.p_filas.length, error: null }; },
  });
  const deno = {
    resolveDns: async () => ['93.184.216.34'],
    connect: async () => { let ruta = '', hecho = false; return { write: async b => { ruta = new TextDecoder().decode(b).split(' ')[1]; hecho = false; }, close() {}, read: async buf => { if (hecho) return null; hecho = true;
      const cuerpo = ruta === '/menu' ? (menuOk ? '<p>Menu: Cacio e pepe</p>' : null) : Portada;
      const bytes = cuerpo === null ? enc.encode('HTTP/1.1 500 Error\r\nContent-Length: 0\r\n\r\n') : enc.encode(`HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: ${enc.encode(cuerpo).length}\r\n\r\n${cuerpo}`); buf.set(bytes); return bytes.length; } }; },
    startTls: async c => c,
  };
  globalThis.fetch = async () => new Response(JSON.stringify({ id: 'ChIJrestaurante1', displayName: { text: 'Trattoria' }, websiteUri: web ? 'https://trattoria.it/' : undefined, googleMapsUri: 'https://maps.google.com/?cid=1', reviews: reseñas }));
  const anthropic = async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ items: extraidos }) }] });
  return { sb, deno, anthropic, rpc };
}
const peticionEvidencias = { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: JSON.stringify({ place_id: 'ChIJrestaurante1' }) };
serie('regresión: `guardadas` cuenta solo lo que se escribió (menú caído, portada sí); solo se AGREGA', async () => {
  const c = concierge({ menuOk: false, extraidos: [
    { campo: 'cita:pago', fuente_id: 'web1', fragmento: 'Cash only, no cards accepted' },
    { campo: 'cita:reservas', fuente_id: 'web1', fragmento: 'Reservations open 30 days before' }] });
  const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: c.anthropic, deno: c.deno });
  const r = await llamar('https://p/concierge/evidencias', peticionEvidencias); globalThis.fetch = fetchReal;
  const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j));
  const rpc = c.rpc[0]; assert.ok(rpc, 'se escribió la portada ' + JSON.stringify(j));
  assert.equal(rpc.nombre, 'agregar_evidencias'); assert.ok(rpc.args.p_filas.every(f => f.fuente_url === 'https://trattoria.it/'), 'nada del menú que falló');
  assert.equal(j.incompletas, 1); assert.equal(j.guardadas.length, rpc.args.p_filas.length);
});
serie('regresión: sin escritura no hay `guardadas` (todas las fuentes leídas fallaron al reemplazar)', async () => {
  const c = concierge({ menuOk: false, web: false, reseñas: [{ name: 'places/x/reviews/a', publishTime: '2027-01-01T00:00:00Z' }], extraidos: [] });
  const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: c.anthropic, deno: c.deno });
  const r = await llamar('https://p/concierge/evidencias', peticionEvidencias); globalThis.fetch = fetchReal;
  const j = await r.json(); assert.deepEqual(j.guardadas, []); assert.equal(c.rpc.length, 0);
});
serie('M7: dos reseñas, una legible y otra ilegible: solo se agregan citas de la legible y nada se borra', async () => {
  const c = concierge({ web: false, reseñas: [{ name: 'places/x/reviews/a', googleMapsUri: 'https://maps.google.com/r/a', text: { text: 'Great pasta. Cash only, no cards accepted here.' } }, { name: 'places/x/reviews/b', googleMapsUri: 'https://maps.google.com/r/b' }],
    extraidos: [{ campo: 'cita:pago', fuente_id: 'resena1', fragmento: 'Cash only, no cards accepted' }] });
  const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: c.anthropic, deno: c.deno });
  const r = await llamar('https://p/concierge/evidencias', peticionEvidencias); globalThis.fetch = fetchReal; await r.json();
  assert.deepEqual(c.rpc.map(x => x.nombre), ['agregar_evidencias']); assert.deepEqual(c.rpc[0].args.p_filas.map(f => f.fuente_url), ['https://maps.google.com/r/a']);
});
prueba('M7: armarFuentes da a cada reseña una URL propia aunque Google no la traiga', () => {
  const f = CL.armarFuentes({ place: { googleMapsUri: 'https://m/p', reviews: [{ name: 'places/x/reviews/a', text: { text: 'uno' } }, { name: 'places/x/reviews/b', text: { text: 'dos' } }] }, hoy: '2027-01-01' });
  assert.equal(new Set(f.map(x => x.url)).size, 2);
});
prueba('M7/SQL [ronda 5]: agregar_evidencias solo agrega o refresca, con bloqueo, solo para service_role; las funciones que borraban se retiran', () => {
  const f = sql.slice(sql.indexOf('function public.agregar_evidencias'), sql.indexOf('grant execute on function public.agregar_evidencias'));
  assert.match(f, /pg_advisory_xact_lock\(hashtext\('evidencias:' \|\| p_lugar\)\)/); assert.doesNotMatch(f, /\bdelete\b/i);
  assert.match(sql, /grant execute on function public\.agregar_evidencias\(text, jsonb\) to service_role/);
  assert.match(sql, /drop function if exists public\.reemplazar_evidencias_fuentes\(text, text\[\], jsonb\)/);
});
// ============ A10 ============
const AH = 1.8e12;
const fila = (campo, fragmento) => CL.construirFilas({ items: [{ campo, fuente_id: 's', fragmento }], fuentes: [{ id: 's', tipo: 'resena', url: 'https://m', texto: fragmento }], lugar_id: 'g:x', ahora: AH }).filas;
// ============ M3 / M4: cuerpos, CORS y errores ============
function authSb(extra = {}) { return crearSb({ usuario: { data: { user: { email: 'o@x', id: 'u1' } } }, responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : { data: [], error: null }, ...extra }); }
for (const [fn, ruta, tope] of [['rutas', 'matriz', 100_000], ['hoteles', 'buscar', 100_000], ['lugares', 'buscar', 100_000], ['concierge', 'evidencias', 100_000], ['agente', 'chat', 100_000]]) {
  serie(`M3: ${fn} corta un cuerpo sin Content-Length que pasa el tope (413) y un JSON null no lo tumba`, async () => {
    const { llamar } = await cargarFuncion(fn, { env: ENV, sb: authSb() });
    const grande = await llamar(`https://p/${fn}/${ruta}`, { method: 'POST', headers: { authorization: 'Bearer j' }, body: flujo(tope * 3), duplex: 'half' });
    assert.equal(grande.status, 413, fn);
    const nulo = await llamar(`https://p/${fn}/${ruta}`, { method: 'POST', headers: { authorization: 'Bearer j' }, body: 'null' });
    assert.notEqual(nulo.status, 500, fn + ' → ' + nulo.status); assert.ok(nulo.headers.get('access-control-allow-origin'), 'respondió por el manejador, con CORS');
  });
}
serie('M4: un fallo inesperado responde 500 con CORS (no una excepción sin cabeceras)', async () => {
  const sb = crearSb({ usuario: null }); sb.auth.getUser = async () => { throw new Error('caída'); };
  const { llamar } = await cargarFuncion('rutas', { env: ENV, sb });
  const r = await llamar('https://p/rutas/matriz', { method: 'POST', headers: { origin: 'https://app.test', authorization: 'Bearer j' }, body: '{}' });
  assert.equal(r.status, 500); assert.ok(r.headers.get('access-control-allow-origin')); assert.equal(r.headers.get('vary'), 'Origin');
});
serie('M4: solo /ingest/compartir responde CORS (el preflight de /pago no)', async () => {
  const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: crearSb() });
  const a = await llamar('https://p/ingest/pago', { method: 'OPTIONS', headers: { origin: 'https://app.test' } }); assert.equal(a.headers.get('access-control-allow-origin'), null);
  const b = await llamar('https://p/ingest/compartir', { method: 'OPTIONS', headers: { origin: 'https://app.test' } }); assert.equal(b.status, 204); assert.ok(b.headers.get('access-control-allow-origin'));
});

// ============ M5: lotes, identidad y duplicados ============
const gsReservas = leer('./gmail_reservas.gs');
function gsLotes(n, respuestas) {
  const enviados = [], almacen = { RESERVAS: 'https://x.test/ingest/reserva' };
  const ctx = vm.createContext({ console, JSON, Date, Error, Math, Number, String, isFinite,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => almacen[k] ?? null, setProperty: (k, v) => { almacen[k] = v; } }) },
    UrlFetchApp: { fetch: (u, o) => { enviados.push(JSON.parse(o.payload)); const r = respuestas.shift() ?? { guardado: true }; return { getContentText: () => JSON.stringify(r) }; } } });
  vm.runInContext(gsReservas, ctx);
  vm.runInContext(`reservasDeHtml = () => Array.from({ length: ${n} }, (_, i) => ({ tipo: 'entrada', nombre: 'Museo ' + i, fecha_inicio: '2029-09-05', hora: '10:00' }));`, ctx);
  const msg = { getId: () => 'z9', getBody: () => '<p/>', getPlainBody: () => 'x', getSubject: () => 's' };
  return { ctx, enviados, hecho: est => ctx.procesarMensajeReserva(msg, almacen.RESERVAS, est || {}) };
}
prueba('regresión lotes: el emisor parte 45 reservas en lotes de 20 con claves estables y confirma cada lote; un rechazo es «revisar»', () => {
  const g = gsLotes(45, []); assert.equal(g.hecho(), 'listo');
  assert.deepEqual(g.enviados.map(e => [e.id, e.desde, e.reservas.length]), [['gmail-z9', 0, 20], ['gmail-z9', 20, 20], ['gmail-z9', 40, 5]]);
  const est = {}; const f = gsLotes(45, [{ guardado: true }, { error: 'db' }]); assert.equal(f.hecho(est), 'pendiente', 'un lote sin confirmar deja el mensaje pendiente');
  assert.equal(f.enviados.length, 2, 'no sigue tras el fallo'); assert.deepEqual([est.lote, est.n], [1, 1], 'el lote confirmado no se vuelve a mandar');
  const d = gsLotes(45, [{ guardado: true }, { guardado: true }, { descartado: true }]); assert.equal(d.hecho(), 'revisar', '[ronda 5] un lote rechazado no es «listo»');
  assert.equal(gsLotes(3, []).enviados.length, 0); const c = gsLotes(3, []); c.hecho(); assert.deepEqual(c.enviados.map(e => e.desde), [0]);
});
serie('regresión lotes: el servidor numera con `desde` (misma clave que la reserva suelta) y sigue rechazando >20 sin `desde`', async () => {
  const c = sbReservas(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  const it = i => ({ tipo: 'entrada', nombre: 'Museo ' + i, fecha_inicio: '2029-09-05', hora: '10:00' });
  const r = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-z9', desde: 20, reservas: [it(20), it(21)] }) });
  assert.equal(r.status, 200); assert.equal(c.lotes.length, 1, 'un lote = una llamada');
  assert.equal(c.items()[0].propuesta.fila.ingesta_clave, filaDeReservaV(it(20), 'osv', { mensajeId: 'gmail-z9', indice: 20 }).fila.ingesta_clave);
  assert.equal(c.items()[1].propuesta.fila.ingesta_clave, filaDeReservaV(it(21), 'osv', { mensajeId: 'gmail-z9', indice: 21 }).fila.ingesta_clave);
  const x = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'a', reservas: Array.from({ length: 21 }, (_, i) => it(i)) }) }); assert.equal(x.status, 422);
  const y = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'a', desde: -3, reservas: [it(1)] }) }); assert.equal(y.status, 422);
  assert.equal(c.lotes.length, 1, 'los rechazados no llegan a la base');
});
prueba('M5 [ronda 5]: confirmaciones() de gmail_alertas.gs se retiró: falla a la vista y no envía nada (un solo ciclo de reservas)', () => {
  const g = cargarGs([]); let enviados = 0; g.ctx.UrlFetchApp.fetch = () => { enviados++; };
  vm.runInContext('this.confirmaciones = confirmaciones;', g.ctx);
  assert.throws(() => g.ctx.confirmaciones(), /retired/); assert.equal(enviados, 0);
});
prueba('M5: el mismo boleto, día y trayecto a otra hora o con otro proveedor NO es un duplicado', () => {
  const t = (hora, medio) => filaDeReservaV({ tipo: 'traslado', fecha_inicio: '2029-09-08', origen: 'Roma', destino: 'Napoli', hora, medio, confirmacion: 'ABC123' }, 'osv', { mensajeId: 'm' }).clave;
  assert.notDeepEqual(t('09:10', 'Trenitalia 9523'), t('11:10', 'Trenitalia 9523')); assert.notDeepEqual(t('09:10', 'Trenitalia 9523'), t('09:10', 'Italo 8905'));
  assert.deepEqual(t('09:10', 'Trenitalia 9523'), t('09:10', 'Trenitalia 9523'));
  const h = nombre => filaDeReservaV({ tipo: 'hotel', nombre, fecha_inicio: '2029-09-03', fecha_fin: '2029-09-06', confirmacion: '12345' }, 'osv', { mensajeId: 'm' }).clave;
  assert.notDeepEqual(h('Hotel A'), h('Hotel B'), 'el código de dos proveedores puede coincidir');
  const p = filaDeReservaV({ tipo: 'restaurante', nombre: 'Da Enzo', fecha_inicio: '2029-09-04', hora: '20:30' }, 'osv', { mensajeId: 'm' });
  assert.equal(p.clave, undefined, '[ronda 5] sin código no hay identidad de negocio'); assert.deepEqual(p.parecido, { d: 4, h: '20:30', txt: 'Da Enzo' });
});
serie('M5: el tren de otra hora o proveedor lleva otra identidad; «duplicate» de la base (también 23505) se cuenta como repetida; agente/correo va a «por confirmar»', async () => {
  // [v53 r3a] lo del correo va a «por confirmar» PERO con la identidad de negocio (`clave`) en el ítem: la base cuenta como repetida la que ya está viva.
  const c = sbReservas(it => it.descartar ? { guardada: false, motivo: it.descartar } : it.clave?.sale === '09:10' ? { guardada: false, motivo: 'duplicate' } : { guardada: false, por_confirmar: true, motivo: it.motivo });
  const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  const viaje = (hora, medio) => ({ id: 'gmail-t' + hora, reservas: [{ tipo: 'traslado', fecha_inicio: '2029-09-08', origen: 'Roma', destino: 'Napoli', hora, medio, confirmacion: 'ABC123' }] });
  const nuevo = await (await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify(viaje('11:10', 'Italo 8905')) })).json(); assert.equal(nuevo.por_confirmar, 1); assert.equal(nuevo.guardadas, 0);
  const igual = await (await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify(viaje('09:10', 'Trenitalia 9523')) })).json(); assert.equal(igual.repetidas, 1); assert.equal(igual.por_confirmar, 0);
  assert.deepEqual(c.items().map(i => [i.por_confirmar, i.clave.sale, i.clave.medio]), [[true, '11:10', 'Italo 8905'], [true, '09:10', 'Trenitalia 9523']], 'el ítem por confirmar lleva la identidad de negocio: sale y medio la distinguen');
  assert.notEqual(c.items()[0].huella, c.items()[1].huella);
  assert.match(sqlReserva(), /when unique_violation then\s+return jsonb_build_object\('guardada', false, 'motivo', 'duplicate'\)/, 'el 23505 de la identidad con código es repetida');
  const a = sbReservas();
  const ag = await cargarFuncion('agente', { env: ENV, sb: a.sb, anthropic: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ tipo: 'traslado', nombre: null, ciudad: null, direccion: null, fecha_inicio: '2029-09-08', fecha_fin: null, hora: '09:10', hora_llegada: null, origen: 'Roma', destino: 'Napoli', medio: 'Trenitalia 9523', confirmacion: 'ABC123', personas: null, costo: null, moneda: null }) }] }) });
  const r = await ag.llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-9', texto: 'Su billete Roma Napoli' }) });
  assert.equal(r.status, 200); const jr = await r.json(); assert.equal(jr.por_confirmar, true, '[ronda 5] agente/correo (modelo) va a «por confirmar»');
  const pc = a.items(); assert.deepEqual([pc.length, pc[0].por_confirmar, pc[0].motivo, pc[0].propuesta.tabla, a.lotes[0].p_alcance], [1, true, 'extraida_por_modelo', 'traslados', 'agente']);
});
// ============ M6: cotización y huella legada ============
for (const [nombre, resp] of [['tasa -1 con HTTP 502', () => new Response(JSON.stringify({ rates: { USD: -1 } }), { status: 502 })], ['tasa -1 con HTTP 200', () => new Response(JSON.stringify({ rates: { USD: -1 }, date: '2029-09-04' }))], ['tasa 0', () => new Response(JSON.stringify({ rates: { USD: 0 } }))], ['tasa texto', () => new Response(JSON.stringify({ rates: { USD: 'x' } }))]])
  serie('M6: ' + nombre + ' no produce un monto en euros', async () => {
    const e = ingestSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb }); globalThis.fetch = async () => resp();
    const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'g7', monto: 25, moneda: 'USD' }) }); globalThis.fetch = fetchReal;
    assert.equal(r.status, 200); const f = filaPago(e); assert.equal(f.monto_eur, null); assert.equal(f.tc_eur, null);
  });
prueba('M6: la huella legada es solo el id exacto del aviso; sin id no hay reconocimiento por huella vieja', () => {
  const v = LI.validarPago({ id: 'gmail-9', monto: 5, moneda: 'EUR' }); assert.deepEqual(LI.huellasLegadas('osv', v), ['gmail-9']);
  assert.deepEqual(LI.huellasLegadas('osv', LI.validarPago({ monto: 5, moneda: 'EUR' })), []);
  const f = sql.slice(sql.indexOf('function private.ingresar_pago'), sql.indexOf('revoke all on function private.ingresar_pago'));
  assert.match(f, /huellas_legadas/); assert.match(f, /huella = any/);
});
// ============ M8: vigía ============
const atom = (entrada) => `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2"><title>x</title>${entrada}</feed>`;
const entrada = attrs => `<entry${attrs}><id>a1</id><title>T</title><cap:event>Yellow Wind</cap:event><cap:areaDesc>Lazio</cap:areaDesc><cap:severity>Moderate</cap:severity><cap:onset>2029-09-04T00:00:00+00:00</cap:onset><cap:expires>2029-09-05T00:00:00+00:00</cap:expires></entry>`;
prueba('M8: una entrada Atom con atributos se lee; un Atom con entradas que no se pueden leer lanza (no «cero entradas»)', () => {
  assert.equal(leerAtom(atom(entrada(''))).length, 1); assert.equal(leerAtom(atom(entrada(' xml:lang="en"'))).length, 1);
  assert.equal(leerAtom(atom(entrada(' xml:lang="en"') + entrada(' foo="1"'))).length, 2);
  assert.equal(leerAtom(atom(entrada('\n xml:lang="en"'))).length, 1, 'un salto de línea dentro de la etiqueta');
});
function vigiaSb(extra = {}) { return crearSb({ responder: r => ({ data: [], error: null }), rpc: (nombre, args) => nombre === 'cuota_consumir' ? { data: true, error: null } : extra.rpc?.(nombre, args) ?? { data: 'aplicado', error: null } }); }
const authVigia = { method: 'POST', headers: { authorization: 'Bearer llave-servicio' } };
serie('M8: el vigía aplica altas, bajas y revisión con UNA RPC transaccional y versionada, sin upserts sueltos', async () => {
  const sb = vigiaSb(); const { llamar } = await cargarFuncion('vigia', { env: ENV, sb });
  globalThis.fetch = async () => new Response(atom(entrada(' xml:lang="en"').replace('Lazio', 'Lazio')), { status: 200 });
  const r = await llamar('https://p/vigia?lectores=meteoalarm', authVigia); globalThis.fetch = fetchReal;
  const j = await r.json(); assert.equal(j.lectores.meteoalarm.ok, true, JSON.stringify(j));
  const c = sb.rpcs.find(x => x.nombre === 'vigia_aplicar'); assert.ok(c, 'usó vigia_aplicar');
  assert.equal(c.args.p_prefijo, 'meteoalarm:'); assert.ok(Array.isArray(c.args.p_filas)); assert.ok(Array.isArray(c.args.p_cancelar)); assert.equal(c.args.p_conservar, undefined); assert.ok(c.args.p_revisado);
  assert.ok(!sb.registros.some(q => q.tabla === 'entorno' && (q.op === 'upsert' || q.op === 'update')), 'sin escrituras sueltas a entorno');
});
serie('M8: una corrida obsoleta (otra más reciente ya escribió) se informa como fallo y no marca la página como vista', async () => {
  const sb = vigiaSb({ rpc: n => ({ data: 'obsoleto', error: null }) }); const { llamar } = await cargarFuncion('vigia', { env: ENV, sb });
  globalThis.fetch = async () => new Response(atom(entrada('')), { status: 200 });
  const j = await (await llamar('https://p/vigia?lectores=meteoalarm', authVigia)).json(); globalThis.fetch = fetchReal;
  assert.equal(j.lectores.meteoalarm.ok, false); assert.match(j.lectores.meteoalarm.error, /obsole|stale/i);
});
prueba('M8/SQL: vigia_aplicar bloquea por lector, compara versión y es solo para service_role', () => {
  const f = sql.slice(sql.indexOf('function public.vigia_aplicar'));
  assert.match(f, /pg_advisory_xact_lock/); assert.match(f, /obsoleto/); assert.match(f, /grant execute on function public\.vigia_aplicar/); assert.match(f, /borrado = null/);
});

// ============ M13: hoteles ============
const rateSb = () => authSb();
async function hotelesCon(respuestas) {
  const { llamar } = await cargarFuncion('hoteles', { env: ENV, sb: rateSb() });
  globalThis.fetch = async u => respuestas(String(u));
  const r = await llamar('https://p/hoteles/buscar', { method: 'POST', headers: { authorization: 'Bearer j' }, body: JSON.stringify({ ciudad: 'Roma', entrada: '2029-09-03', salida: '2029-09-05', adultos: 2 }) });
  globalThis.fetch = fetchReal; return r;
}
const lista = () => new Response(JSON.stringify({ data: [{ id: 'h1', name: 'Hotel Uno', latitude: 41.9, longitude: 12.5 }] }));
serie('M13: un error del proveedor dentro de un 200 NO es «sin disponibilidad» (502); 2001 sí lo es', async () => {
  const r = await hotelesCon(u => u.includes('/hotels/rates') ? new Response(JSON.stringify({ error: { code: 4011, message: 'suppliers communication error' } })) : lista());
  assert.equal(r.status, 502);
  const ok = await hotelesCon(u => u.includes('/hotels/rates') ? new Response(JSON.stringify({ error: { code: 2001, message: 'no availability found' } })) : lista());
  assert.equal(ok.status, 200); assert.equal((await ok.json()).hoteles[0].disponible, false);
});
serie('M13: un 404 genérico del proveedor es un fallo (502); un 404 con el código 2001 es ausencia confirmada', async () => {
  const gen = await hotelesCon(u => u.includes('/hotels/rates') ? new Response('Not Found', { status: 404 }) : lista()); assert.equal(gen.status, 502);
  const lis = await hotelesCon(u => u.includes('/hotels/rates') ? lista() : new Response('nada', { status: 404 })); assert.equal(lis.status, 502);
  const si = await hotelesCon(u => u.includes('/hotels/rates') ? new Response(JSON.stringify({ error: { code: 2001 } }), { status: 404 }) : lista()); assert.equal(si.status, 200);
});


// ============ Credenciales con alcance (codex_sql.sql: verificar_credencial) ============
const sbCred = (alcancesValidos) => { const vistos = []; const sb = crearSb({ usuario: { data: { user: { email: 'o@x', id: 'u1' } } },
  responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : r.tabla === 'perfil' ? { data: { respuestas: { conecta: { pagos: true } } }, error: null } : r.tabla === 'posiciones' ? { data: null, error: null } : { data: [], error: null },
  rpc: (nombre, a) => { if (nombre === 'verificar_credencial') { vistos.push(a); return { data: a.p_secreto === SECRETO && alcancesValidos.includes(a.p_alcance) ? 'osv' : null, error: null }; } return { data: nombre === 'cuota_consumir' ? true : 'guardado', error: null }; } }); return { sb, vistos }; };
serie('A1: cada ruta de ingest verifica su ALCANCE (posicion, pagos, reservas, compartir) y una credencial de otro alcance es 401', async () => {
  const c = sbCred(['pagos']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  const pago = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'a1', monto: 5 }) }); assert.equal(pago.status, 200);
  for (const [ruta, alcance] of [['ubicacion', 'posicion'], ['reserva', 'reservas'], ['compartir', 'compartir']]) {
    const r = await llamar('https://p/ingest/' + ruta, { method: 'POST', headers: AUT, body: '{}' });
    assert.equal(r.status, 401, ruta); assert.equal(c.vistos.at(-1).p_alcance, alcance);
  }
  assert.equal(c.vistos[0].p_alcance, 'pagos');
  assert.equal((await llamar('https://p/ingest/pago', { method: 'POST', headers: { authorization: 'Bearer corta' }, body: '{}' })).status, 401, 'secreto con forma inválida: ni se consulta');
  assert.ok(!c.sb.registros.some(q => q.tabla === 'miembros' && q.columnas?.includes('token_ingesta')), 'ya no se consulta token_ingesta');
});
serie('A1: un POST con ?t= en la URL se rechaza (400) y el secreto puede ir en x-insieme-credencial o Basic', async () => {
  const c = sbCred(['pagos', 'posicion']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  assert.equal((await llamar('https://p/ingest/pago?t=' + SECRETO, { method: 'POST', body: '{"monto":5}' })).status, 400);
  assert.equal((await llamar('https://p/ingest/pago', { method: 'POST', headers: { 'x-insieme-credencial': SECRETO }, body: '{"id":"h1","monto":5}' })).status, 200);
  const basic = 'Basic ' + Buffer.from('osv:' + SECRETO).toString('base64');
  const ub = await llamar('https://p/ingest/ubicacion', { method: 'POST', headers: { authorization: basic }, body: JSON.stringify({ _type: 'location', lat: 41.9, lon: 12.5, tst: 1800000000 }) });
  assert.equal(ub.status, 200); assert.deepEqual(await ub.json(), []);
});
serie('A1: /ubicacion manda capturada_en del teléfono por ingresar_posicion (verifica y escribe en una transacción); el calendario acepta ?t= con alcance «calendario»', async () => {
  const c = sbCred(['posicion', 'calendario']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: c.sb });
  await llamar('https://p/ingest/ubicacion', { method: 'POST', headers: AUT, body: JSON.stringify({ lat: 41.9, lon: 12.5, tst: 1800000000 }) });
  const q = c.sb.rpcs.find(x => x.nombre === 'ingresar_posicion'); assert.ok(q, 'usó ingresar_posicion');
  assert.equal(q.args.p_capturada_en, new Date(1800000000 * 1000).toISOString()); assert.equal(q.args.p_secreto, SECRETO);
  assert.ok(!c.sb.registros.some(x => x.tabla === 'posiciones' && x.op !== 'select'), 'sin upsert directo');
  const cal = await llamar('https://p/ingest/calendario?t=' + SECRETO, { method: 'GET' }); assert.equal(cal.status, 200); assert.equal(c.vistos.at(-1).p_alcance, 'calendario');
  assert.equal((await llamar('https://p/ingest/calendario?t=' + SECRETO + 'x', { method: 'GET' })).status, 401);
});
serie('A1: agente/correo usa la credencial «agente» por cabecera (con ?t= = 400); chat y ticket solo con sesión, por user_id', async () => {
  const c = sbCred(['agente']); const { llamar } = await cargarFuncion('agente', { env: ENV, sb: c.sb, anthropic: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ respuesta: 'hola', cambios: [] }) }] }) });
  assert.equal((await llamar('https://p/agente/correo?t=' + SECRETO, { method: 'POST', body: '{"texto":"x"}' })).status, 400);
  assert.equal((await llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: '{"texto":""}' })).status, 422); assert.equal(c.vistos.at(-1).p_alcance, 'agente');
  const sinSesion = await llamar('https://p/agente/chat?t=' + SECRETO, { method: 'POST', body: '{"texto":"hola"}' }); assert.equal(sinSesion.status, 401, 'el token de integración no abre el chat');
  const ok = await llamar('https://p/agente/chat', { method: 'POST', headers: { authorization: 'Bearer jwt-de-sesion' }, body: '{"texto":"hola","dia":3}' }); assert.equal(ok.status, 200);
  const q = c.sb.registros.find(x => x.tabla === 'miembros' && x.filtros.some(f => f[1] === 'user_id' && f[2] === 'u1')); assert.ok(q, 'identifica al miembro por user_id');
  assert.ok(!c.sb.registros.some(x => x.filtros.some(f => f[1] === 'email')), 'ya no por correo');
});


// ============ RONDA 4 (docs/revisiones/2026-12-09_codex_verifica_funciones_r3.md): cada caso nuevo de Codex ============
prueba('R4/A5: un signo menos antes del importe, con o sin símbolo o espacio, nunca es un cargo positivo', () => {
  for (const t of ['Cargo $-25 USD en TIENDA X', 'Cargo - 25 USD en TIENDA X', 'Cargo -$25.00 en OXXO', 'Abono −25 EUR', 'Ajuste (-25.00 USD) en BAR Z Z', 'Cargo USD -25 en AMAZON', 'Cargo -€ 10.00 en BAR Z Z'])
    assert.equal(LI.leerAvisoEstricto(t).estado, 'por_confirmar', t);
  assert.equal(LI.leerAviso('Compra por 25 USD en TIENDA X').monto, 25);
});
prueba('R4/R4 [ronda 5]: sin id no hay huella legada; la base marca «posible duplicado» (guardando los dos) y nunca funde ni borra', () => {
  const v = LI.validarPago({ monto: 5, moneda: 'EUR', fecha: '2029-09-04T10:00:40Z', fuente: 'macrodroid' }, undefined, Date.parse('2029-09-05T00:00:00Z'));
  assert.deepEqual(LI.huellasLegadas('osv', v), []);
  const f = sql.slice(sql.indexOf('function private.ingresar_pago'), sql.indexOf('revoke all on function private.ingresar_pago'));
  assert.match(f, /fuente is not distinct from p_fila->>'fuente'/, 'un id igual de OTRO emisor no es el mismo evento');
  assert.match(f, /'posible_duplicado'/); assert.doesNotMatch(f, /\bdelete\b/i);
});
prueba('R4/R1: tras 5 fallos del mismo lote el hilo NO se da por listo: va a «Insieme-revisar» y el progreso por lote se conserva', () => {
  const etiquetas = [], propias = [], almacen = { RESERVAS: 'https://x.test/ingest/reserva', SECRETO_RESERVAS: SECRETO }; const desdes = [];
  const msg = { getId: () => 'z1', getBody: () => '<p/>', getPlainBody: () => 'x', getSubject: () => 's', isInTrash: () => false };
  const ctx = vm.createContext({ console, JSON, Date, Error, Math, Number, String, isFinite,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => almacen[k] ?? null, setProperty: (k, v) => { almacen[k] = v; } }) },
    GmailApp: { search: () => [{ getMessages: () => [msg], addLabel: l => { etiquetas.push(l); propias.push(l); }, getLabels: () => propias.map(x => ({ getName: () => x })) }], getUserLabelByName: () => null, createLabel: n => n },
    UrlFetchApp: { fetch: (u, o) => { const b = JSON.parse(o.payload); desdes.push(b.desde); return { getContentText: () => JSON.stringify(b.desde ? { error: 'db' } : { guardado: true }) }; } } });
  vm.runInContext(gsReservas, ctx);
  vm.runInContext("reservasDeHtml = () => Array.from({ length: 21 }, (_, i) => ({ tipo: 'entrada', nombre: 'Museo ' + i, fecha_inicio: '2029-09-05', hora: '10:00' }));", ctx);
  for (let i = 0; i < 7; i++) ctx.reservasNuevas();
  assert.ok(!etiquetas.includes('Insieme-reservas'), 'nunca como «listo»'); assert.deepEqual(etiquetas, ['Insieme-revisar']);
  assert.deepEqual(desdes, [0, 20, 20, 20, 20, 20], 'el lote 0 confirmado no se repite; el 20 se intenta 5 veces y para');
  assert.deepEqual(JSON.parse(almacen.RESERVAS_ESTADO)['gmail-z1'].e, 'revisar');
});
prueba('R4/Apps Script: TODOS los envíos llevan followRedirects:false y una URL configurada con query no se envía', () => {
  for (const archivo of ['gmail_alertas.gs', 'gmail_reservas.gs', 'gmail_reservas_ciclo.gs']) {
    const src = leer('./' + archivo); const llamadas = src.split('UrlFetchApp.fetch(').slice(1);
    for (const l of llamadas) assert.match(l.slice(0, 400), /followRedirects: false/, archivo);
  }
  const g = cargarGs([{ id: 'u1', asunto: 'Compra', cuerpo: 'Compra por EUR 23.50 en TRATTORIA X' }]); g.props.WEBHOOK = 'https://x/ingest/pago?t=VIEJO&otro=1';
  const urls = []; g.ctx.UrlFetchApp.fetch = (u, o) => { urls.push([u, o]); return { getContentText: () => '{"guardado":true}' }; };
  g.ctx.revisar(); assert.equal(urls.length, 0, 'error de configuración: no sale nada'); assert.equal(g.props.VISTOS, undefined, 'y nada se marca como visto');
});
prueba('R4/A9: el clasificador sigue la tabla completa de IANA (incluye 100:0:0:1::/64)', () => {
  for (const ip of ['100:0:0:1::1', '100:0:0:1:ffff::', '2001:1::1', '2001:3::1', '64:ff9b:1:ffff::1', 'fdff::1', '::', '::2', '224.0.0.1', '239.255.255.255', '192.0.0.255', '0.0.0.0'])
    assert.equal(CL.ipPrivada(ip), true, ip);
  for (const ip of ['100:0:0:2::1', '100:0:1::1', '2a01:4f8::1', '1.1.1.1']) assert.equal(CL.ipPrivada(ip), false, ip);
});
prueba('R4/R2: el plazo empieza ANTES de conectar; chunked con delimitadores inválidos o sin cierre es un error', async () => {
  const cuerpo = t => pide([`HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n${t}`]).then(r => new Response(r.body).text());
  for (const t of ['5\r\nhelloXX0\r\n\r\n', '5\r\nhello\r\n0\r\nbasura', 'zz\r\nhello\r\n0\r\n\r\n', '5 \r\nhello\r\n0\r\n\r\n', '5\r\nhello\r\n0\r\n']) await rechaza(cuerpo(t));
  assert.equal(await cuerpo('5\r\nhello\r\n0\r\n\r\n'), 'hello'); assert.equal(await cuerpo('5\r\nhello\r\n0\r\nX-T: 1\r\n\r\n'), 'hello');
});
serie('R4/R3: si la RPC devuelve 0 sin error, `guardadas` es [] (0 evidencias), no las filas que se intentaron', async () => {
  const c = concierge({ menuOk: false, extraidos: [{ campo: 'cita:pago', fuente_id: 'web1', fragmento: 'Cash only, no cards accepted' }] });
  const base = c.sb.rpc.bind(c.sb); c.sb.rpc = (n, a) => n === 'agregar_evidencias' ? (c.rpc.push({ nombre: n, args: a }), Promise.resolve({ data: 0, error: null })) : base(n, a);
  const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: c.anthropic, deno: c.deno });
  const j = await (await llamar('https://p/concierge/evidencias', peticionEvidencias)).json(); globalThis.fetch = fetchReal;
  assert.equal(c.rpc.length, 1); assert.deepEqual(j.guardadas, []);
});
serie('R4/M7: un menú cortado por el límite de lectura es una fuente incompleta: no aporta citas (y nada se reemplaza)', async () => {
  const c = concierge({ menuOk: true, extraidos: [{ campo: 'cita:pago', fuente_id: 'web1', fragmento: 'Cash only, no cards accepted' }] });
  const grande = '<p>' + 'Pasta '.repeat(90000) + '</p>'; // > 400 kB
  c.deno.connect = async () => { let ruta = '', pos = 0, bytes = null; return { write: async b => { ruta = new TextDecoder().decode(b).split(' ')[1]; pos = 0;
      const cuerpo = ruta === '/menu' ? grande : '<html><body><p>Cash only, no cards accepted.</p><a href="/menu">Menu</a></body></html>'; bytes = enc.encode(`HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nConnection: close\r\n\r\n${cuerpo}`); },
    close() {}, read: async buf => { if (pos >= bytes.length) return null; const n = Math.min(buf.length, bytes.length - pos); buf.set(bytes.subarray(pos, pos + n)); pos += n; return n; } }; };
  const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: c.anthropic, deno: c.deno });
  const j = await (await llamar('https://p/concierge/evidencias', peticionEvidencias)).json(); globalThis.fetch = fetchReal;
  const urls = (c.rpc[0]?.args.p_filas ?? []).map(f => f.fuente_url); assert.ok(urls.includes('https://trattoria.it/'), 'la portada completa sí');
  assert.ok(!urls.some(u => u.endsWith('/menu')), 'el menú truncado no: ' + JSON.stringify(urls)); assert.equal(j.incompletas, 1);
});
serie('R4/A7: dos lugares homónimos con distinto place_id se guardan los dos (la deduplicación incluye place_id)', async () => {
  const ins = []; const vistos = new Set();
  const sb = crearSb({ responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : r.tabla === 'sugerencias' && r.op === 'insert' ? (ins.push(r.datos), vistos.add(r.datos.txt + '|' + r.datos.place_id), { error: null })
    : r.tabla === 'sugerencias' ? { data: r.filtros.some(f => f[0] === 'eq' && f[1] === 'place_id') ? ([...vistos].some(k => k.endsWith('|' + r.filtros.find(f => f[1] === 'place_id')[2])) ? [{ id: 1 }] : []) : (vistos.size ? [{ id: 1 }] : []), error: null } : { data: [], error: null } });
  const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
  for (const id of ['ChIJaaaaaaaaaa1', 'ChIJbbbbbbbbbb2']) { resolverFalso({ place_id: id, nombre: 'Da Enzo', direccion: 'Roma', via: 'texto' }); const r = await llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ texto_o_url: 'Da Enzo' }) }); assert.equal(r.status, 200); }
  globalThis.fetch = fetchReal; assert.equal(ins.length, 2);
});
serie('R4/M4: agente/correo no ofrece CORS (servidor a servidor) y /compartir admite x-insieme-credencial en el preflight', async () => {
  const c = sbCred(['agente']); const ag = await cargarFuncion('agente', { env: ENV, sb: c.sb });
  const r = await ag.llamar('https://p/agente/correo', { method: 'POST', headers: { ...AUT, origin: 'https://app.test' }, body: '{"texto":""}' }); assert.equal(r.headers.get('access-control-allow-origin'), null);
  const ch = await ag.llamar('https://p/agente/chat', { method: 'OPTIONS', headers: { origin: 'https://app.test' } }); assert.ok(ch.headers.get('access-control-allow-origin'));
  const ing = await cargarFuncion('ingest', { env: ENV, sb: crearSb() });
  const pf = await ing.llamar('https://p/ingest/compartir', { method: 'OPTIONS', headers: { origin: 'https://app.test' } }); assert.match(pf.headers.get('access-control-allow-headers'), /x-insieme-credencial/);
});
const diaAntes = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
for (const [nombre, tasa, fecha] of [['1e-9', 1e-9, diaAntes(2)], ['absurdamente alta', 1e9, diaAntes(2)], ['con fecha posterior al gasto', 1.1, diaAntes(0)]])
  serie('R4/M6: tasa ' + nombre + ' no produce un monto en euros', async () => {
    const e = ingestSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb }); globalThis.fetch = async () => new Response(JSON.stringify({ rates: { USD: tasa }, date: fecha }));
    const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'q' + nombre.length, monto: 25, moneda: 'USD', fecha: diaAntes(2) + 'T10:00:00Z' }) }); globalThis.fetch = fetchReal;
    assert.equal(r.status, 200); const f = filaPago(e); assert.equal(f.monto_eur, null); assert.equal(f.tc_eur, null);
  });
serie('R4/M13: un 200 sin `data` ({} o []) no es una búsqueda vacía (502)', async () => {
  for (const cuerpo of ['{}', '[]', '{"data":"x"}']) { const r = await hotelesCon(u => u.includes('/hotels/rates') ? new Response(cuerpo) : lista()); assert.equal(r.status, 502, cuerpo); }
  const ok = await hotelesCon(u => u.includes('/hotels/rates') ? new Response('{"data":[]}') : lista()); assert.equal(ok.status, 200);
});
prueba('R4/M5: un traslado sin hora ni proveedor tiene identidad propia; la búsqueda por código mira también las borradas (reingreso); dos códigos distintos son dos reservas', () => {
  const t = (extra = {}) => filaDeReservaV({ tipo: 'traslado', fecha_inicio: '2029-09-08', origen: 'Roma', destino: 'Napoli', confirmacion: 'ABC123', ...extra }, 'osv', { mensajeId: 'm' }).clave;
  assert.deepEqual(t(), { boleto: 'ABC123', d: 8, de: 'Roma', a: 'Napoli', sale: null, medio: null });
  const p = conf => filaDeReservaV({ tipo: 'entrada', nombre: 'Museo X', fecha_inicio: '2029-09-04', hora: '10:00', confirmacion: conf }, 'osv', { mensajeId: 'm' }).clave;
  assert.notDeepEqual(p('AAA'), p('BBB'));
  const f = sqlReserva(); assert.match(sql, /format\(' and %I is null', k\)/, 'un null de la identidad se compara con «is null»');
  assert.match(f, /bool_or\(borrado is null\), min\(id::text\) filter \(where borrado is not null\)/, 'la identidad con código mira vivas y borradas');
  assert.match(sql, /plan_identidad_correo on public\.plan \(d, h, lower\(txt\), nota\) where origen in \('correo', 'correo_llm'\) and borrado is null and nota is not null/);
});
serie('R4/M8: un Atom con entradas con prefijo (<a:entry>) no se lee como «cero entradas»: lanza y no da de baja nada', async () => {
  const doc = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:a="http://www.w3.org/2005/Atom"><title>x</title><a:entry><a:id>1</a:id><a:title>T</a:title></a:entry></feed>`;
  assert.throws(() => leerAtom(doc), /atom_invalido/);
  const sb = vigiaSb(); const { llamar } = await cargarFuncion('vigia', { env: ENV, sb }); globalThis.fetch = async () => new Response(doc);
  const j = await (await llamar('https://p/vigia?lectores=meteoalarm', authVigia)).json(); globalThis.fetch = fetchReal;
  assert.equal(j.lectores.meteoalarm.ok, false); assert.ok(!sb.rpcs.some(x => x.nombre === 'vigia_aplicar'));
});

// ============ RONDA 5 (docs/revisiones/2026-12-09_codex_verifica_funciones_r4.md): pruebas de PROPIEDAD por familia ============
// Principio: el servidor solo escribe solo lo que entiende con certeza; lo demás va a «por confirmar». Cada familia genera variantes y comprueba el invariante.
const azar = (s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)(20261209); // semilla fija: la prueba es reproducible
const elegir = xs => xs[Math.floor(azar() * xs.length)];

// ---- Familia 1 · Pagos (A5, M6, R4) ----
const VERBOS = ['Compra', 'Cargo', 'Purchase', 'Charged', 'Acquisto', 'Addebito', 'Compraste'];
const IMPORTES = [['25.00 USD', 25, 'USD'], ['USD 25.00', 25, 'USD'], ['EUR 58,40', 58.4, 'EUR'], ['58,40 €', 58.4, 'EUR'], ['€58.40', 58.4, 'EUR'], ['CAD 87.20', 87.2, 'CAD'], ['MXN 1,234.56', 1234.56, 'MXN'], ['US$25.00', 25, 'USD'], ['1.234,56 EUR', 1234.56, 'EUR']];
const conSigno = (imp, s) => imp.replace(/\d/, d => s + d);          // signo pegado al número
const MALOS_IMPORTE = [ // transforman un importe bueno en uno dudoso (signo, paréntesis, CR, signo al final)
  i => '-' + i, i => '−' + i, i => '–' + i, i => '+' + i, i => '- ' + i, i => conSigno(i, '-'), i => conSigno(i, '−'), i => conSigno(i, '- '), i => '(' + i + ')', i => i + ' CR', i => i + ' cr', i => i + '−', i => i + '-', i => i + ' (crédito)'];
const PALABRAS_NO_CARGO = ['Reembolso', 'Refund', 'Abono', 'Rimborso', 'Se acreditaron', 'Crédit de', 'Credit of', 'Storno', 'Devolución', 'Cashback', 'Chargeback', 'Accredito', 'Depósito', 'Transferencia recibida', 'Compra rechazada', 'Charge declined', 'Pre-autorización', 'Compra cancelada', 'Bonifico in entrata a tuo favore'];
const AMBIGUOS = ['$25.00', 'C$87.20', '1 234,56 €', '1,234 USD', '1.234 EUR', '25 USD y 30 USD', '25 GBP', '¥2500', '25', 'EUR', 'CHF 25.00', '25,5 €', '25.123 EUR', 'USD 25 EUR'];
pruebaPesada('R5/pagos · control: la gramática estricta SÍ registra el cargo limpio en es/en/it (si no, la propiedad sería trivial)', () => {
  for (const v of VERBOS) for (const [imp, monto, moneda] of IMPORTES) {
    const r = LI.leerAvisoEstricto(`${v} ${imp} en TRATTORIA X`); assert.deepEqual([r.estado, r.monto, r.moneda], ['cargo', monto, moneda], `${v} ${imp}`);
  }
});
pruebaPesada('R5/pagos · propiedad: ningún signo, paréntesis, CR, crédito/abono/reembolso, moneda ambigua o doble importe llega como cargo (≈2.500 variantes)', () => {
  let casos = 0;
  for (const v of VERBOS) for (const [imp] of IMPORTES) {
    for (const mal of MALOS_IMPORTE) { const t = `${v} ${mal(imp)} en TRATTORIA X`; assert.notEqual(LI.leerAvisoEstricto(t).estado, 'cargo', t); casos++; }
    for (const p of PALABRAS_NO_CARGO) for (const t of [`${p} ${imp} en TRATTORIA X`, `${v} ${imp} en TRATTORIA X. ${p}`, `${p}: ${v.toLowerCase()} ${imp}`]) { assert.notEqual(LI.leerAvisoEstricto(t).estado, 'cargo', t); casos++; }
  }
  for (const v of VERBOS) for (const a of AMBIGUOS) { const t = `${v} ${a} en OXXO`; assert.notEqual(LI.leerAvisoEstricto(t).estado, 'cargo', t); casos++; }
  // Aleatorio: frases armadas con piezas; si entra CUALQUIER pieza dudosa, el resultado nunca es cargo.
  const NEUTRAS = ['Gracias.', 'Saldo disponible MXN 1000.', 'Tarjeta terminación 1234.', 'Aviso del banco.', 'Grazie.', 'Thank you.'];
  for (let i = 0; i < 1200; i++) {
    const [imp] = elegir(IMPORTES), malo = elegir([() => elegir(MALOS_IMPORTE)(imp), () => elegir(AMBIGUOS), () => imp + ' · ' + elegir(PALABRAS_NO_CARGO)]);
    const t = [elegir(NEUTRAS), elegir(VERBOS), malo(), 'en', elegir(['OXXO', 'TRATTORIA X', 'AMAZON']), elegir(NEUTRAS)].join(' ');
    assert.notEqual(LI.leerAvisoEstricto(t).estado, 'cargo', t); casos++;
  }
  assert.ok(casos > 2500, String(casos));
});
prueba('R5/pagos · contraejemplos r3/r4 literales: ninguno es cargo; «C$» nunca es MXN y «1 234,56 €» nunca es 234,56', () => {
  for (const t of ['Importe −EUR 58,40', 'Importo−EUR 58,40', 'Cargo 58,40 €−', '87.20 CAD CR', 'Crédit de 87,20 CAD', 'Cargo (CAD 87.20)', 'Se acreditaron $1,234.56 MXN', 'Compra C$87.20', 'Compra 1 234,56 €',
    'Cargo $-25 USD en TIENDA X', 'Cargo - 25 USD en TIENDA X', 'Cargo -$25.00 en OXXO', 'Abono −25 EUR', 'Ajuste (-25.00 USD) en BAR Z Z', 'Cargo USD -25 en AMAZON', 'Cargo -€ 10.00 en BAR Z Z', 'Cargo EUR 10.00 y USD 12.00', 'Compra por $1,234.56 en OXXO']) {
    const r = LI.leerAvisoEstricto(t); assert.equal(r.estado, 'por_confirmar', t);
    assert.ok(!(r.propuesta?.moneda === 'MXN' && /C\$/.test(t)) && r.propuesta?.monto !== 234.56, t);
  }
});
for (const [texto, motivo] of [['Importo−EUR 58,40', 'signo'], ['Crédit de 87,20 CAD', 'posible_credito_o_no_cargo'], ['Compra C$87.20', null], ['Cargo EUR 10.00 y USD 12.00', 'varios_importes']])
  serie('R5/pagos · de punta a punta: «' + texto + '» llega a ingresar_pago como «por confirmar», nunca como cargo', async () => {
    const g = cargarGs([{ id: 'pc' + texto.length, asunto: 'Aviso', cuerpo: texto + ' con tarjeta 4152313456789012' }]); g.ctx.revisar();
    const e = ingestSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb });
    const { __auth, ...cuerpo } = g.enviados[0];
    const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify(cuerpo) }); const j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.estado, 'por_confirmar'); const f = filaPago(e);
    assert.equal(f.estado, 'por_confirmar'); assert.equal(f.monto, undefined); if (motivo) assert.match(f.motivo, new RegExp(motivo));
    assert.ok(f.recorte.length <= 280 && !/4152313456789012|4152 3134/.test(f.recorte) && /\[••••9012\]/.test(f.recorte), f.recorte);
  });
prueba('R5/pagos · estructurado: sin moneda ISO explícita, con signo, coma decimal o tipo distinto de «cargo» → por confirmar', () => {
  for (const b of [{ monto: 5 }, { monto: -5, moneda: 'EUR' }, { monto: '5,50', moneda: 'EUR' }, { monto: '-5', moneda: 'EUR' }, { monto: 5, moneda: '$' }, { monto: 5, moneda: 'EUR', tipo: 'abono' }, { monto: 5, moneda: 'EUR', tipo: 'reembolso' }, { monto: '(5.00)', moneda: 'EUR' }, { monto: 5, moneda: 'GBP' }])
    assert.equal(LI.validarPago(b).lectura.estado, 'por_confirmar', JSON.stringify(b));
  assert.equal(LI.validarPago({ monto: 5, moneda: 'EUR', tipo: 'cargo' }).lectura.estado, 'cargo');
});
prueba('R5/conversión · propiedad: solo base EUR, fecha en [gasto−7, gasto] y tasa a ±25 % de la referencia producen tc; todo lo demás queda pendiente', () => {
  const gasto = '2029-09-10';
  for (const m of ['USD', 'MXN', 'CAD']) {
    const ref = LI.REFERENCIA_EUR[m]; const ok = { base: 'EUR', amount: 1, date: '2029-09-07', rates: { [m]: ref * 1.05 } };
    assert.equal(LI.validarCotizacion(ok, m, gasto).tc, ref * 1.05, 'control ' + m);
    for (const tasa of [0.05, 5000, 1e-9, 1e9, 0, -1, ref * 0.74, ref * 1.26, NaN, 'x', null]) assert.ok(LI.validarCotizacion({ ...ok, rates: { [m]: tasa } }, m, gasto).pendiente, m + ' ' + tasa);
    for (const date of ['', null, '2019-01-02', '2029-09-11', '2029-09-02', '10/05/2027', '2029-09-10T00:00']) assert.ok(LI.validarCotizacion({ ...ok, date }, m, gasto).pendiente, m + ' ' + date);
    for (const base of ['CAD', 'USD', undefined]) assert.ok(LI.validarCotizacion({ ...ok, base }, m, gasto).pendiente, m + ' base ' + base);
    assert.ok(LI.validarCotizacion({ ...ok, amount: 10 }, m, gasto).pendiente); assert.ok(LI.validarCotizacion(ok, m, '').pendiente);
  }
  assert.equal(LI.validarCotizacion({ base: 'EUR', date: '2029-09-07', rates: { GBP: 0.86 } }, 'GBP', gasto).pendiente, 'moneda_sin_referencia');
});
for (const [nombre, tasa, base, fecha] of [['0,05 (120 USD → 2.400 EUR)', 0.05, 'EUR', -2], ['5000 (→ 0,02 EUR)', 5000, 'EUR', -2], ['base CAD', 1.16, 'CAD', -2], ['de 2019', 1.16, 'EUR', -2500], ['sin fecha', 1.16, 'EUR', null]])
  serie('R5/conversión · de punta a punta: tasa ' + nombre + ' → monto_eur null y conversión «pendiente» en bruto', async () => {
    const e = ingestSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb });
    globalThis.fetch = async () => new Response(JSON.stringify({ base, amount: 1, rates: { USD: tasa }, ...(fecha === null ? {} : { date: diaAntes(-fecha) }) }));
    const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'cv' + nombre.length, monto: 120, moneda: 'USD', fecha: diaAntes(2) + 'T10:00:00Z' }) }); globalThis.fetch = fetchReal;
    assert.equal(r.status, 200); const f = filaPago(e); assert.equal(f.estado, 'cargo'); assert.equal(f.monto_eur, null); assert.equal(f.tc_eur, null); assert.equal(f.bruto.conversion, 'pendiente');
  });
serie('R5/legado · Farmacia y Papelería, 11 EUR, mismo emisor y minuto, sin id: se guardan las DOS (huellas distintas, sin huella legada)', async () => {
  const e = ingestSb(); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb: e.sb }); globalThis.fetch = async () => new Response('{}');
  for (const com of ['FARMACIA', 'PAPELERIA']) assert.equal((await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify({ monto: 11, moneda: 'EUR', comercio: com, fuente: 'macrodroid', fecha: diaAntes(1) + 'T20:00:30Z' }) })).status, 200);
  globalThis.fetch = fetchReal;
  const filas = e.sb.rpcs.filter(r => r.nombre === 'ingresar_pago_verificado').map(r => r.args.p_fila);
  assert.equal(filas.length, 2); assert.notEqual(filas[0].huella, filas[1].huella); assert.deepEqual(filas.map(f => f.huellas_legadas), [[], []]);
  const f = sql.slice(sql.indexOf('function private.ingresar_pago'), sql.indexOf('revoke all on function private.ingresar_pago'));
  assert.match(f, /interval '10 minutes'/); assert.match(f, /'posible_duplicado'/); assert.doesNotMatch(f, /\bdelete\b|\bupdate public\.pagos\b/i);
});

// ---- Familia 2 · Reservas (R1, M5) ----
function mesa(inicial = {}) { // base en memoria con lo que guardarReserva usa: select/eq/is/neq/limit/upsert
  const t = JSON.parse(JSON.stringify(inicial)); let sec = 100;
  return { t, from(tabla) {
    const filas = (t[tabla] ||= []); const q = { f: [], op: 'select', datos: null, opc: null };
    const api = { select: () => api, limit: () => api, eq: (k, v) => (q.f.push(r => r[k] === v), api), is: (k, v) => (q.f.push(r => (r[k] ?? null) === v), api), neq: (k, v) => (q.f.push(r => String(r[k]) !== String(v)), api),
      upsert: (d, o) => (q.op = 'upsert', q.datos = d, q.opc = o, api),
      then(ok) {
        if (q.op === 'upsert') {
          const col = q.opc.onConflict; if (filas.some(r => r[col] === q.datos[col])) return ok({ data: [], error: null });
          const fila = { id: ++sec, borrado: null, ...q.datos }; filas.push(fila); return ok({ data: [{ id: fila.id }], error: null });
        }
        return ok({ data: filas.filter(r => q.f.every(f => f(r))), error: null });
      } };
    return api; } };
}
prueba('R5/reservas · dos entradas SIN código al mismo nombre y hora con direcciones distintas: van como dos ítems sin identidad; la base guarda las DOS y marca «posible duplicado»', () => {
  const r = (dir, i) => LI.itemReserva(filaDeReservaV({ tipo: 'restaurante', nombre: 'Da Enzo', fecha_inicio: '2029-09-04', hora: '20:30', direccion: dir }, 'osv', { mensajeId: 'gmail-m' + i, indice: 0 })); // lo que llega a la base
  const a = r('Via A 1', 1), b = r('Via B 2', 2);
  assert.equal(a.por_confirmar, true); assert.equal(a.clave, undefined); assert.deepEqual(a.parecido, { d: 4, h: '20:30', txt: 'Da Enzo' }); assert.notEqual(a.propuesta.fila.ingesta_clave, b.propuesta.fila.ingesta_clave);
  const f = sqlReserva(); assert.ok(f.indexOf('private.insertar_reserva(') < f.lastIndexOf("'posible_duplicado'"), 'primero se guarda, luego se pregunta (ruta de tabla); en la ruta por confirmar el parecido solo marca la propuesta'); assert.doesNotMatch(f, /\bdelete\b/i);
});
prueba('R5/reservas · el mismo correo reenviado tras un borrado lógico no es «repetida» muda ni revive sola: la base deja «reingreso» por confirmar (con y sin código)', () => {
  const f = sqlReserva();
  assert.match(f, /if v_id is not null then v_borrada := v_id; end if;/); assert.match(f, /'reingreso', p_rol, 'reingreso:'/);
  assert.doesNotMatch(f, /set borrado|update public/i, 'no revive la borrada por su cuenta');
  for (const extra of [{}, { confirmacion: 'ABC9' }]) { const it = LI.itemReserva(filaDeReservaV({ tipo: 'hotel', nombre: 'Hotel Sole', fecha_inicio: '2029-09-03', fecha_fin: '2029-09-06', ...extra }, 'osv', { mensajeId: 'gmail-h', indice: 0 })); assert.equal(it.por_confirmar, true); assert.equal(it.propuesta.tabla, 'hoteles'); assert.ok(it.propuesta.fila.ingesta_clave); assert.ok(it.huella);
    if (extra.confirmacion) { assert.deepEqual(it.clave, { confirmacion: 'ABC9', desde: 3, nombre: 'Hotel Sole' }); assert.equal(it.parecido, undefined); } else { assert.equal(it.clave, undefined); assert.deepEqual(it.parecido, { nombre: 'Hotel Sole', desde: 3 }); } }
});
prueba('R5/reservas · lo que viene del modelo, incompleto o cancelado nunca va como fila de tabla: viaja como ítem «por confirmar» con su huella', () => {
  for (const r of [{ tipo: 'hotel', nombre: 'X', fecha_inicio: '2029-09-03', fecha_fin: '2029-09-04', fuente: 'llm' }, { tipo: 'hotel', nombre: 'X' }, { tipo: 'cancelada', nombre: 'X', fecha_inicio: '2029-09-03' }, { tipo: 'hotel', nombre: 'X', fecha_inicio: '2029-10-03', fuente: 'llm' }]) {
    const it = LI.itemReserva(filaDeReservaV(r, 'osv', { mensajeId: 'gmail-q' + JSON.stringify(r).length, indice: 0 }));
    assert.equal(it.por_confirmar, true, JSON.stringify(r)); assert.equal(it.tabla, undefined); assert.ok(it.huella); assert.ok(it.motivo);
  }
  assert.match(sqlReserva(), /if v_pc then[\s\S]*insert into public\.por_confirmar[\s\S]*return/);
});
function hiloGs(mensajes, responder) { // un hilo de Gmail con etiquetas que persisten entre ciclos
  const almacen = { RESERVAS: 'https://x.test/ingest/reserva', SECRETO_RESERVAS: SECRETO }, etiquetas = [], envios = [];
  const msgs = mensajes.map(id => ({ getId: () => id, getBody: () => '<p/>', getPlainBody: () => 'x', getSubject: () => 's', isInTrash: () => false }));
  const hilo = { getMessages: () => msgs, addLabel: l => etiquetas.push(l), removeLabel: l => etiquetas.splice(etiquetas.indexOf(l), 1), getLabels: () => etiquetas.map(x => ({ getName: () => x })) };
  const ctx = vm.createContext({ console, JSON, Date, Error, Math, Number, String, isFinite,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => almacen[k] ?? null, setProperty: (k, v) => { almacen[k] = v; } }) },
    GmailApp: { search: () => [hilo], getUserLabelByName: () => null, createLabel: n => n },
    UrlFetchApp: { fetch: (u, o) => { const b = JSON.parse(o.payload); envios.push(b.id); return { getContentText: () => JSON.stringify(responder(b)) }; } } });
  vm.runInContext(gsReservas, ctx); vm.runInContext("reservasDeHtml = () => [{ tipo: 'entrada', nombre: 'Museo', fecha_inicio: '2029-09-05', hora: '10:00' }];", ctx);
  return { ctx, almacen, etiquetas, envios, hilo, estado: () => JSON.parse(almacen.RESERVAS_ESTADO) };
}
prueba('R5/reservas · hilo con A (falla siempre) y B (pendiente y luego bien): A queda en «revisar» con su contador; B sigue; el hilo nunca es «listo»', () => {
  let bOk = false; const h = hiloGs(['A', 'B'], b => b.id === 'gmail-A' ? { error: 'db' } : bOk ? { guardado: true } : { error: 'db' });
  for (let i = 0; i < 3; i++) h.ctx.reservasNuevas();
  assert.deepEqual([h.estado()['gmail-A'].n, h.estado()['gmail-B'].n], [3, 3], 'el contador de A no se borra por B');
  bOk = true; for (let i = 0; i < 4; i++) h.ctx.reservasNuevas();
  assert.equal(h.estado()['gmail-A'].e, 'revisar'); assert.equal(h.estado()['gmail-B'].e, 'listo');
  assert.deepEqual(h.etiquetas, ['Insieme-revisar'], 'el hilo no es «listo» mientras A no lo esté');
  assert.equal(h.envios.filter(x => x === 'gmail-A').length, 5, 'A se intenta exactamente 5 veces y para');
  h.etiquetas.length = 0; h.ctx.reservasNuevas(); // la persona quitó «Insieme-revisar»: reingreso definido, A vuelve a pendiente con cero intentos
  assert.equal(h.estado()['gmail-A'].n, 1); assert.equal(h.envios.filter(x => x === 'gmail-A').length, 6);
});
prueba('R5/reservas · un 422 (descartado:true) de un lote va a «revisar», no a «listo»; un hilo con dos mensajes buenos procesa los dos', () => {
  const r = hiloGs(['A'], () => ({ descartado: true, error: 'x' })); r.ctx.reservasNuevas(); assert.deepEqual(r.etiquetas, ['Insieme-revisar']);
  const ok = hiloGs(['A', 'B'], () => ({ guardado: true })); ok.ctx.reservasNuevas(); assert.deepEqual(ok.envios, ['gmail-A', 'gmail-B']); assert.deepEqual(ok.etiquetas, ['Insieme-reservas']);
});

// ---- Familia 3 · Vigía (M8) ----
const ATOM_CAP = (pref, cuerpo) => `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:${pref}="urn:oasis:names:tc:emergency:cap:1.2"><title>x</title>${cuerpo}</feed>`;
const entradaCap = (pref, id, extra = '') => `<entry><id>${id}</id><title>T</title><${pref}:identifier>${id}</${pref}:identifier><${pref}:event>Yellow Wind</${pref}:event><${pref}:areaDesc>Lazio</${pref}:areaDesc><${pref}:severity>Moderate</${pref}:severity><${pref}:onset>2029-09-04T00:00:00+00:00</${pref}:onset><${pref}:expires>2029-09-05T00:00:00+00:00</${pref}:expires>${extra}</entry>`;
for (const [nombre, lector, cuerpo, http] of [
  ['Atom con CAP bajo otro prefijo', 'meteoalarm', ATOM_CAP('x', entradaCap('x', 'a1')), 200], ['Atom con cero entradas', 'meteoalarm', ATOM_CAP('cap', ''), 200],
  ['Atom con prefijo «c» y dos entradas', 'meteoalarm', ATOM_CAP('c', entradaCap('c', 'a1') + entradaCap('c', 'a2')), 200],
  ['página en mantenimiento con HTTP 200', 'paginas', '<html><body><h1>Sito in manutenzione</h1></body></html>', 200], ['RSS vacío o caído en parte', 'noticias', '<rss><channel><title>x</title></channel></rss>', 200]])
  serie('R5/vigía · ' + nombre + ': la RPC recibe p_cancelar [] y nada se da de baja por ausencia', async () => {
    const sb = vigiaSb(); const { llamar } = await cargarFuncion('vigia', { env: ENV, sb }); let k = 0; const avisos = [], warn = console.warn;
    // Fetch FALSO (nunca red): en «noticias», la mitad de los feeds responde 503 simulado y la otra mitad el fixture scripts/fixtures/rss_vacio.xml.
    globalThis.fetch = async () => (lector === 'noticias' && k++ % 2 ? new Response('x', { status: 503 }) : new Response(lector === 'noticias' ? leer('./fixtures/rss_vacio.xml') : cuerpo, { status: http }));
    console.warn = (...a) => avisos.push(a.join(' '));
    let j; try { j = await (await llamar('https://p/vigia?lectores=' + lector, authVigia)).json(); } finally { globalThis.fetch = fetchReal; console.warn = warn; }
    if (lector === 'noticias') assert.match(avisos.join('\n'), /RSS que fallaron:.*HTTP 503/, 'los 503 son simulados y se registran como aviso');
    for (const c of sb.rpcs.filter(x => x.nombre === 'vigia_aplicar')) assert.deepEqual(c.args.p_cancelar, [], JSON.stringify(j));
    assert.ok(!sb.registros.some(q => q.tabla === 'entorno' && q.op !== 'select'), 'sin escrituras sueltas');
  });
prueba('R5/vigía · solo una cancelación EXPLÍCITA da de baja: CAP Cancel/Update con references (cualquier prefijo) y GTFS-RT isDeleted', () => {
  for (const p of ['cap', 'x']) {
    const doc = ATOM_CAP(p, entradaCap(p, 'a2', `<${p}:msgType>Cancel</${p}:msgType><${p}:references>meteo,a1,2029-09-04T00:00:00+00:00</${p}:references>`) + entradaCap(p, 'a3'));
    const e = leerAtom(doc); assert.deepEqual(VL.cancelacionesMeteoalarm(e), ['a1'], p); assert.equal(VL.filasMeteoalarm(e, '2029-09-04T10:00:00Z').some(f => f.bruto.clave === 'a2'), false, 'el Cancel no es un aviso');
  }
  assert.deepEqual(VL.cancelacionesMeteoalarm(leerAtom(ATOM_CAP('cap', entradaCap('cap', 'a3')))), []);
  assert.deepEqual(VL.cancelacionesRoma({ entity: [{ id: 'r1', isDeleted: true }, { id: 'r2', alert: {} }] }), ['r1']); assert.deepEqual(VL.cancelacionesRoma({ entity: [] }), []);
});
prueba('R5/vigía · SQL: baja solo por clave cancelada o por su propio fin; registra la corrida aunque solo haya bajas; sin «id <> all(vivos)»', () => {
  const f = sql.slice(sql.indexOf('create or replace function public.vigia_aplicar'), sql.indexOf('grant execute on function public.vigia_aplicar'));
  assert.match(f, /bruto->>'clave' = any \(coalesce\(p_cancelar/); assert.match(f, /insert into public\.vigia_corridas/); assert.doesNotMatch(f, /<> all|not in \(|p_conservar/i);
  assert.match(f, /least\(/);
});

// ---- Familia 4 · Credenciales de Apps Script ----
const URLS_MALAS = ['https://x.test/ingest/pago?t=VIEJO', 'https://x.test/ingest/pago?%74=VIEJO', 'https://x.test/ingest/pago?t=a&t=b', 'https://x.test/ingest/pago?otro=1&T=2', 'https://x.test/ingest/pago#t=1',
  'https://u:p@x.test/ingest/pago', 'http://x.test/ingest/pago', 'https://x.test/ingest/pago?', 'https://x.test/ingest/pa%67o', 'https://x.test/ingest/pago;t=1', 'javascript:alert(1)', ''];
pruebaPesada('R5/Apps Script · propiedad: con query, fragmento, usuario, http o codificación la URL NO sale (y se registra el error); limpia sale tal cual', () => {
  for (const archivo of ['gmail_alertas.gs', 'gmail_reservas.gs']) for (const u of URLS_MALAS) {
    const errores = [], urls = []; let ctx;
    if (archivo === 'gmail_alertas.gs') { const g = cargarGs([{ id: 'u1', asunto: 'Compra', cuerpo: 'Compra por EUR 23.50 en TRATTORIA X' }]); g.props.WEBHOOK = u; ctx = g.ctx; ctx.console = { error: m => errores.push(m), warn() {}, log() {} }; ctx.UrlFetchApp.fetch = x => { urls.push(x); return { getContentText: () => '{"guardado":true}' }; }; if (u) ctx.revisar(); else assert.throws(() => ctx.revisar()); }
    else { const h = hiloGs(['A'], () => ({ guardado: true })); h.almacen.RESERVAS = u; h.ctx.console = { error: m => errores.push(m), warn() {}, log() {} }; if (u) h.ctx.reservasNuevas(); else assert.throws(() => h.ctx.reservasNuevas()); urls.push(...h.envios); }
    assert.equal(urls.length, 0, archivo + ' ' + u); if (u) assert.equal(errores.length, 1, archivo + ' ' + u);
  }
  const g = cargarGs([{ id: 'u2', asunto: 'Compra', cuerpo: 'Compra por EUR 23.50 en TRATTORIA X' }]); g.props.WEBHOOK = 'https://p.supabase.co/functions/v1/ingest/pago';
  const urls = []; g.ctx.UrlFetchApp.fetch = (x, o) => { urls.push([x, o.followRedirects]); return { getContentText: () => '{"guardado":true}' }; }; g.ctx.revisar();
  assert.deepEqual(urls, [['https://p.supabase.co/functions/v1/ingest/pago', false]]);
});
prueba('R5/A6 · SQL: la consulta (comentada) de imágenes históricas de bitácora con texto bancario en `bruto` está lista para correr', () => {
  assert.match(sql, /--[^\n]*select count\(\*\)[^\n]*\n?[^\n]*bitacora/i); assert.match(sql, /bruto[^\n]*\?\| array\['texto', 'text', 'titulo', 'title'\]/);
});

// ---- Familia 5 · Evidencias (A10, M7, R2) ----
const CONTRA_A10 = [ // contraejemplos r3 y r4: frases negadas, antiguas, parciales o que desmienten (v52: el tema mariscos vivos se retiró; esas frases van como cita de platos)
  ['cita:platos', "Non c'è, e non c'è mai stata in questa trattoria, alcuna vasca con aragoste vive"], ['cita:pago', 'Cash only was our policy until 2019; now we take cards'], ['cita:pago', 'Cash only for tips, cards for the bill'],
  ['cita:platos', 'No hay langostas vivas en el comedor'], ['cita:reservas', 'It is wrong to say that reservations open 45 days before'], ['cita:pago', 'We are not cash only, cards welcome too'],
  ['cita:vegetariano', 'Our menu has no vegan dishes, but plenty of vegetarian pasta'], ['cita:reservas', 'Booking does not open 3 days before arrival'], ['cita:pago', 'We accept cash and cards'], ['cita:vegetariano', 'Many vegetarian options'],
  ['cita:platos', 'Try the lobster ravioli, handmade daily'], ['cita:reservas', 'Free cancellation up to 3 days before arrival']];
pruebaPesada('R5/evidencias · propiedad: toda fila del concierge es una CITA literal no verificada; ninguna afirma solo efectivo, tanque, horario, vegetariano ni días', () => {
  for (const [campo, texto] of CONTRA_A10) {
    const frags = [texto, texto.slice(texto.indexOf(' ') + 1), texto.slice(0, Math.max(12, Math.floor(texto.length / 2)))];
    let guardadas = 0;
    for (const fragmento of frags) {
      const { filas } = CL.construirFilas({ items: [{ campo, fuente_id: 's', fragmento, texto: 'Solo efectivo', dias_antes: 45, alerta: true }], fuentes: [{ id: 's', tipo: 'resena', url: 'https://m/1', texto }], lugar_id: 'g:x', ahora: AH });
      for (const f of filas) {
        assert.deepEqual(Object.keys(f.valor).sort(), ['fecha_fuente', 'marca', 'tema', 'tipo', 'verificado'], fragmento);
        assert.deepEqual([f.valor.tipo, f.valor.verificado, f.valor.marca.es], ['cita', false, 'cita, no verificado']); assert.ok(texto.includes(f.fragmento));
        assert.doesNotMatch(JSON.stringify(f.valor), /Solo efectivo|Cash only|45|tanque|tank|dias_antes|true/);
      }
      guardadas += filas.length;
    }
    assert.ok(guardadas > 0, `${campo}: ${texto} (la propiedad se comprueba sobre filas reales, no sobre una lista vacía)`);
  }
  assert.deepEqual(CL.CAMPOS.filter(c => !c.startsWith('cita:')), [], 'el modelo solo elige el TEMA de una cita');
});
function conciergeRutas(rutas, opts = {}) { // rutas: '/' y '/menu' → [cabeceras, cuerpo]
  const c = concierge({ menuOk: true, ...opts });
  c.deno.connect = async () => { let pos = 0, bytes = null; return { write: async b => { const ruta = new TextDecoder().decode(b).split(' ')[1]; pos = 0; const [cab, cuerpo] = rutas[ruta] ?? rutas['/'];
      bytes = enc.encode(`${cab}\r\nContent-Type: text/html\r\nContent-Length: ${enc.encode(cuerpo).length}\r\n\r\n${cuerpo}`); },
    close() {}, read: async buf => { if (pos >= bytes.length) return null; const n = Math.min(buf.length, bytes.length - pos); buf.set(bytes.subarray(pos, pos + n)); pos += n; return n; } }; };
  return c;
}
const PORTADA = '<html><body><p>Reservations open 30 days before. Cash only, no cards accepted.</p><a href="/menu">Menu</a></body></html>';
for (const [nombre, menu] of [['HTTP 206 con Content-Range', ['HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 0-99/5000', '<p>Menu: Cacio e pepe, Cash only</p>']], ['HTTP 200 con Content-Range', ['HTTP/1.1 200 OK\r\nContent-Range: bytes 0-99/5000', '<p>Menu: Cacio e pepe, Cash only</p>']], ['cuerpo vacío', ['HTTP/1.1 200 OK', '']]])
  serie('R5/evidencias · menú con ' + nombre + ': fuente incompleta, no aporta citas y nada se borra', async () => {
    const c = conciergeRutas({ '/': ['HTTP/1.1 200 OK', PORTADA], '/menu': menu }, { extraidos: [{ campo: 'cita:pago', fuente_id: 'web2', fragmento: 'Cacio e pepe, Cash only' }, { campo: 'cita:reservas', fuente_id: 'web1', fragmento: 'Reservations open 30 days before' }] });
    const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: c.anthropic, deno: c.deno });
    const j = await (await llamar('https://p/concierge/evidencias', peticionEvidencias)).json(); globalThis.fetch = fetchReal;
    assert.ok(c.rpc.every(x => x.nombre === 'agregar_evidencias'), 'la única escritura agrega'); const urls = c.rpc.flatMap(x => x.args.p_filas.map(f => f.fuente_url));
    assert.ok(!urls.some(u => u.endsWith('/menu')), JSON.stringify(urls)); assert.ok(j.incompletas >= 1, JSON.stringify(j));
  });
for (const [nombre, resp] of [['max_tokens con items:[]', { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"items":[]}' }] }], ['items no es lista', { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"items":{}}' }] }], ['sin texto', { stop_reason: 'end_turn', content: [] }]])
  serie('R5/evidencias · extracción incompleta (' + nombre + '): no se escribe ninguna cita', async () => {
    const c = concierge({ extraidos: [] }); const { llamar } = await cargarFuncion('concierge', { env: ENV, sb: c.sb, anthropic: async () => resp, deno: c.deno });
    await (await llamar('https://p/concierge/evidencias', peticionEvidencias)).text(); globalThis.fetch = fetchReal;
    assert.ok(!c.rpc.some(x => x.args.p_filas?.some(f => f.valor?.tipo === 'cita')), JSON.stringify(c.rpc));
  });
prueba('R5/evidencias · SQL: ninguna función de evidencias borra; las de reemplazo se retiran; las afirmaciones viejas pasan a cita', () => {
  const f = sql.slice(sql.indexOf('function public.agregar_evidencias'), sql.indexOf('grant execute on function public.agregar_evidencias'));
  assert.doesNotMatch(f, /delete/i); assert.doesNotMatch(sql.replace(/^--.*$/gm, ''), /delete from public\.evidencias/i);
  assert.match(sql, /drop function if exists public\.reemplazar_evidencias\(/); assert.match(sql, /formato_anterior/);
});
prueba('R5/R2 · el plazo cubre DNS, TCP, TLS y cuerpo; el TCP registrado se cierra aunque el TLS quede colgado', async () => {
  await rechaza(TR.conPlazo(new Promise(() => {}), 10)); assert.equal(await TR.conPlazo(Promise.resolve(7), 50), 7);
  let cerradaCuerpo = false; const lenta = { write: async () => {}, close() { cerradaCuerpo = true; }, read: async () => { if (!lenta.uno) { lenta.uno = 1; return enc.encode('HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\nabc'); } return new Promise(() => {}); } };
  const r = await pedirAnclado('https://sitio.it/x', '93.184.216.34', { conectar: async () => lenta, ms: 30 }); await rechaza(new Response(r.body).text()); assert.equal(cerradaCuerpo, true, 'cuerpo colgado: socket cerrado');
  const src = leer('../supabase/functions/concierge/index.ts'); assert.match(src, /conPlazo\(resolverDns/);
});
prueba('R5/R2 · chunked estricto: x-chunked, «gzip, chunked», extensiones de bloque y trailers inválidos son error', async () => {
  const con = (te, cuerpo) => pide([`HTTP/1.1 200 OK\r\nTransfer-Encoding: ${te}\r\n\r\n${cuerpo}`]).then(r => new Response(r.body).text());
  for (const te of ['x-chunked', 'gzip, chunked', 'chunked, gzip', 'identity']) await rechaza(con(te, '5\r\nhello\r\n0\r\n\r\n'));
  for (const c of ['5;ext=1\r\nhello\r\n0\r\n\r\n', '5 ;x\r\nhello\r\n0\r\n\r\n', '5\r\nhello\r\n0\r\nMal Trailer: 1\r\n\r\n', '5\r\nhello\r\n0\r\nX-T 1\r\n\r\n', '5\r\nhello\r\n0\r\n:x\r\n\r\n']) await rechaza(con('chunked', c));
  assert.equal(await con('chunked', '5\r\nhello\r\n0\r\nX-T: 1\r\n\r\n'), 'hello'); assert.equal(await con('Chunked', '5\r\nhello\r\n0\r\n\r\n'), 'hello');
});

// ---- Plazos con reloj controlado (deterministas: no miden el reloj real; corren solos, al final) ----
async function plazoConReloj(arrancar, ms) { // → {antes, despues, error, conectado}: estado justo antes del plazo y justo al cumplirse
  const reloj = relojControlado(); let conectado = false;
  try {
    const o = observar(arrancar(() => { conectado = true; })); await vaciarMicrotareas();
    reloj.avanzar(ms - 1); await vaciarMicrotareas(); const antes = o.estado();
    reloj.avanzar(1); await vaciarMicrotareas();
    return { antes, despues: o.estado(), error: o.error(), conectado, programados: reloj.programados() };
  } finally { reloj.restaurar(); }
}
pruebaPesada('R4/R2 · reloj controlado: la conexión que nunca se establece vence EXACTAMENTE con el plazo (que empieza antes de conectar)', async () => {
  const r = await plazoConReloj(avisar => pedirAnclado('https://sitio.it/x', '93.184.216.34', { conectar: () => { avisar(); return new Promise(() => {}); }, ms: 10 }), 10);
  assert.equal(r.conectado, true, 'se intentó conectar'); assert.equal(r.antes, 'pendiente', 'no vence antes de tiempo');
  assert.equal(r.despues, 'rechazada', 'la conexión que nunca se establece vence con el plazo'); assert.match(String(r.error?.message), /plazo/);
});
pruebaPesada('R5/R2 · reloj controlado: con el TLS colgado, al vencer el plazo se cierra el TCP ya registrado; conPlazo cubre el DNS colgado', async () => {
  let tcpCerrado = false;
  const r = await plazoConReloj(avisar => pedirAnclado('https://sitio.it/x', '93.184.216.34', { conectar: ({ registrar }) => { avisar(); registrar(() => { tcpCerrado = true; }); return new Promise(() => {}); }, ms: 15 }), 15);
  assert.deepEqual([r.antes, r.despues], ['pendiente', 'rechazada']); assert.equal(tcpCerrado, true, 'TLS pendiente: el TCP abierto se cierra al vencer');
  const d = await plazoConReloj(() => TR.conPlazo(new Promise(() => {}), 10), 10);
  assert.deepEqual([d.antes, d.despues], ['pendiente', 'rechazada'], 'un DNS que nunca responde vence con el plazo');
});

// ============ SQL ============
prueba('SQL: antes de cada CREATE UNIQUE INDEX hay un bloque que detecta duplicados y aborta con mensaje claro', () => {
  const indices = [...sql.matchAll(/create unique index[^;]*;/gi)];
  assert.ok(indices.length >= 3);
  for (const m of indices) {
    const antes = sql.slice(0, m.index), bloque = antes.slice(antes.lastIndexOf('do $$'));
    assert.ok(/do \$\$/.test(bloque) && /raise exception/.test(bloque) && /group by/i.test(bloque) && /having count\(\*\) > 1/i.test(bloque), 'sin guarda antes de: ' + m[0].slice(0, 70));
    assert.ok(!bloque.includes('create unique index'), 'el bloque guarda otro índice');
  }
});
prueba('SQL: las identidades distinguen proveedor y hora, e incluyen las reservas de plan', () => {
  assert.match(sql, /hoteles_identidad_negocio on public\.hoteles \([^)]*nombre/i);
  assert.match(sql, /traslados_identidad_negocio on public\.traslados \([^)]*(?:sale)[^)]*\)/i); assert.match(sql, /traslados_identidad_negocio[^;]*medio/i);
  assert.match(sql, /unique index if not exists plan_identidad_correo on public\.plan/i);
});
prueba('SQL: el insert de sugerencias tiene su columna place_id', () => { assert.match(sql, /alter table public\.sugerencias add column if not exists place_id text/); assert.match(leer('../supabase/functions/ingest/index.ts'), /place_id: /); });

await Promise.all(pend);
for (const [nombre, f] of alFinal) { try { await f(); n++; } catch (e) { fallo(nombre, e); } }
terminado = true;
console.log(fallas.length ? `${fallas.length} FALLAS, ${n} ok` : 'ok ' + n);
if (fallas.length) process.exit(1);
