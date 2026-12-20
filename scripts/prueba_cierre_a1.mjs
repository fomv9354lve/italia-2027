// Cierre de la ventana A1 (credencial revocada ENTRE verificar y escribir). Cada ruta que escribe con credencial (pago, reserva, agente/correo,
// ubicación) debe escribir con UNA llamada que verifica dentro de la transacción (codex_sql.sql, bloque «[cierre A1]»).
// Arnés en memoria: scripts/fixtures/arnes_funciones.mjs (bovedaCredenciales). Uso: node scripts/prueba_cierre_a1.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cargarFuncion, crearSb, bovedaCredenciales } from './fixtures/arnes_funciones.mjs';

process.removeAllListeners('warning');
let n = 0; const fallas = []; let cola = Promise.resolve();
const serie = (nombre, f) => { cola = cola.then(() => Promise.resolve().then(f).then(() => { n++; }, e => { fallas.push(nombre); console.error('FALLA:', nombre, '\n   ', String(e.message).split('\n').slice(0, 4).join(' | ')); })); };
const prueba = serie;
const leer = r => readFileSync(new URL(r, import.meta.url), 'utf8');
const ENV = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'llave-servicio', ANTHROPIC_API_KEY: 'k' };
const S = 'secreto-de-pruebas-0123456789', AUT = { authorization: 'Bearer ' + S };
const TABLAS = ['pagos', 'hoteles', 'traslados', 'plan', 'por_confirmar', 'posiciones'];
const escriturasDirectas = sb => sb.registros.filter(r => TABLAS.includes(r.tabla) && r.op !== 'select');
const lecturasDeReserva = sb => sb.registros.filter(r => ['hoteles', 'traslados', 'plan', 'por_confirmar'].includes(r.tabla));
function montar(alcances, { revocarTrasVerificar = false, ...op } = {}) {
  let b; b = bovedaCredenciales({ [S]: { rol: 'osv', alcances } }, { ...op, alVerificar: revocarTrasVerificar ? s => b.revocar(s) : undefined });
  const sb = crearSb({ rpc: b.rpc, responder: r => r.tabla === 'perfil' ? { data: { respuestas: { conecta: { pagos: true, ubicacion: true } } }, error: null } : r.op === 'upsert' || r.op === 'insert' ? { data: [{ id: 'x1' }], error: null } : { data: r.unico ? null : [], error: null } });
  return { b, sb };
}
const escribe = sb => sb.rpcs.filter(r => /^ingresar_/.test(r.nombre));
const pago = { id: 'gmail-1', monto: 12.5, moneda: 'EUR', comercio: 'BAR', fecha: '2026-12-01T10:00:00Z' };
const reserva = { id: 'gmail-r1', reservas: [{ tipo: 'restaurante', nombre: 'Da Enzo', fecha_inicio: '2029-09-04', hora: '20:30' }, { tipo: 'hotel', nombre: 'Hotel Sole', fecha_inicio: '2029-09-03', fecha_fin: '2029-09-06', confirmacion: 'H1' }] };
const llmCorreo = async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ tipo: 'hotel', nombre: 'Hotel Sole', ciudad: 'Roma', direccion: null, fecha_inicio: '2029-09-03', fecha_fin: '2029-09-06', hora: null, hora_llegada: null, origen: null, destino: null, medio: null, confirmacion: 'H1', personas: null, costo: null, moneda: null }) }] });

// ---- 1. Revocada ENTRE la verificación y la escritura: no escribe nada ----
for (const [ruta, alcances, cuerpo, fn] of [['ingest/pago', ['pagos'], pago, 'ingest'], ['ingest/reserva', ['reservas'], reserva, 'ingest'], ['ingest/ubicacion', ['posicion'], { _type: 'location', lat: 41.9, lon: 12.5, tst: Math.floor(Date.now() / 1000) - 60 }, 'ingest'], ['agente/correo', ['agente'], { id: 'gmail-9', texto: 'Su reserva en Hotel Sole' }, 'agente']])
  serie(`A1 · ${ruta}: una credencial revocada entre verificar y escribir NO escribe (401)`, async () => {
    const { b, sb } = montar(alcances, { revocarTrasVerificar: true });
    const { llamar } = await cargarFuncion(fn, { env: ENV, sb, anthropic: llmCorreo });
    const r = await llamar('https://p/' + ruta, { method: 'POST', headers: AUT, body: JSON.stringify(cuerpo) });
    assert.deepEqual(b.escrituras, [], 'la RPC escribió con la credencial revocada: ' + JSON.stringify(b.escrituras).slice(0, 200));
    assert.deepEqual(escriturasDirectas(sb).map(x => x.tabla + ':' + x.op), [], 'escritura directa en tabla, fuera de la transacción verificada');
    assert.equal(r.status, 401, 'responde 401');
  });

// ---- 2. Con credencial válida: UNA llamada que lleva el secreto; nada de p_rol ni de tablas sueltas ----
serie('A1 · /pago: una sola RPC ingresar_pago_verificado({p_secreto, p_fila}); la firma vieja no se usa', async () => {
  const { b, sb } = montar(['pagos']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
  const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify(pago) }); assert.equal(r.status, 200);
  assert.deepEqual(escribe(sb).map(x => x.nombre), ['ingresar_pago_verificado']); const a = escribe(sb)[0].args;
  assert.deepEqual(Object.keys(a).sort(), ['p_fila', 'p_secreto']); assert.equal(a.p_secreto, S); assert.equal(a.p_fila.estado, 'cargo');
  assert.equal(b.escrituras.length, 1);
});
serie('A1 · /pago: «credencial_invalida» de la RPC es 401 y no se marca como guardado', async () => {
  const { b, sb } = montar(['pagos']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
  b.rpc.__ = 0; sb.rpc = ((orig) => function (n, a) { return n === 'ingresar_pago_verificado' ? (this.rpcs.push({ nombre: n, args: a }), Promise.resolve({ data: 'credencial_invalida', error: null })) : orig.call(this, n, a); })(sb.rpc);
  const r = await llamar('https://p/ingest/pago', { method: 'POST', headers: AUT, body: JSON.stringify(pago) }); const j = await r.json();
  assert.equal(r.status, 401); assert.notEqual(j.guardado, true);
});
serie('A1 · /reserva: un lote = UNA RPC ingresar_reservas_verificado({p_secreto, p_alcance:"reservas", p_items}); ninguna consulta suelta a las tablas', async () => {
  const { b, sb } = montar(['reservas']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
  const r = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify(reserva) }); const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.guardado, true); assert.equal(j.guardadas, 0); assert.equal(j.por_confirmar, 2); // [v53 r2, SEG-04] todo lo del correo va a «por confirmar»
  assert.deepEqual(escribe(sb).map(x => x.nombre), ['ingresar_reservas_verificado']); const a = escribe(sb)[0].args;
  assert.deepEqual([a.p_secreto, a.p_alcance, a.p_items.length], [S, 'reservas', 2]); assert.equal(a.p_items[0].por_confirmar, true); assert.equal(a.p_items[0].propuesta.tabla, 'plan'); assert.ok(a.p_items[0].propuesta.fila.ingesta_clave);
  assert.deepEqual(lecturasDeReserva(sb), [], 'ni lecturas ni escrituras sueltas: la decisión (duplicado, reingreso, posible duplicado) va en la RPC');
});
serie('A1 · /reserva: lo que va a «por confirmar» o se descarta con certeza también viaja en la misma RPC (la bandeja se mantiene)', async () => {
  const { b, sb } = montar(['reservas']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
  const lote = { id: 'gmail-r2', reservas: [{ tipo: 'hotel', nombre: 'X' }, { tipo: 'hotel', nombre: 'Y', fecha_inicio: '2029-10-10', fecha_fin: '2029-10-12' }, { tipo: 'cancelada', nombre: 'Z', fecha_inicio: '2029-09-04' }] };
  const j = await (await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify(lote) })).json();
  const it = escribe(sb)[0].args.p_items;
  assert.deepEqual(it.map(x => x.por_confirmar ? 'pc:' + x.motivo : x.descartar ? 'fuera:' + x.descartar : x.tabla), ['pc:sin_fecha_legible', 'fuera:outside_trip_dates', 'pc:cancelacion_recibida']);
  assert.ok(it[0].huella && it[2].huella); assert.deepEqual([j.por_confirmar, j.descartadas], [2, 1]);
});
serie('A1 · /reserva: «credencial_invalida» → 401; error de la RPC → 500 (el script reintenta)', async () => {
  for (const [resp, status] of [[{ data: { error: 'credencial_invalida' }, error: null }, 401], [{ data: null, error: { message: 'x' } }, 500]]) {
    const { sb } = montar(['reservas']); const base = sb.rpc;
    sb.rpc = function (n, a) { return n === 'ingresar_reservas_verificado' ? Promise.resolve(resp) : base.call(this, n, a); };
    const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
    const r = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify(reserva) }); assert.equal(r.status, status); assert.notEqual((await r.json()).guardado, true);
  }
});
serie('A1 · agente/correo: lo leído por el modelo va a la MISMA RPC con p_alcance «agente» (y queda por confirmar)', async () => {
  const { b, sb } = montar(['agente']); const { llamar } = await cargarFuncion('agente', { env: ENV, sb, anthropic: llmCorreo });
  const r = await llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-9', texto: 'Su reserva en Hotel Sole' }) }); const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.por_confirmar, true);
  const a = escribe(sb); assert.deepEqual(a.map(x => [x.nombre, x.args.p_alcance, x.args.p_items.length]), [['ingresar_reservas_verificado', 'agente', 1]]);
  assert.equal(a[0].args.p_items[0].por_confirmar, true); assert.equal(a[0].args.p_items[0].motivo, 'extraida_por_modelo'); assert.deepEqual(lecturasDeReserva(sb), []);
});
serie('A1/A4 · /ubicacion: UNA RPC ingresar_posicion con la hora del teléfono; nada de upsert directo', async () => {
  const { b, sb } = montar(['posicion']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb }); const tst = Math.floor(Date.now() / 1000) - 60;
  const r = await llamar('https://p/ingest/ubicacion', { method: 'POST', headers: AUT, body: JSON.stringify({ _type: 'location', lat: 41.9, lon: 12.5, tst, acc: 12, batt: 80 }) });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), []);
  assert.deepEqual(escribe(sb).map(x => x.nombre), ['ingresar_posicion']);
  assert.deepEqual(escribe(sb)[0].args, { p_secreto: S, p_lat: 41.9, p_lng: 12.5, p_capturada_en: new Date(tst * 1000).toISOString(), p_precision_m: 12, p_bateria: 80, p_etiqueta: null, p_fuente: 'owntracks' });
  assert.deepEqual(escriturasDirectas(sb), []);
});
serie('A4 · /ubicacion: sin hora de captura (tst) no se guarda ni se llama a la base; 200 [] para que OwnTracks no reintente', async () => {
  const { b, sb } = montar(['posicion']); const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
  for (const cuerpo of [{ lat: 41.9, lon: 12.5 }, { _type: 'location', lat: 41.9, lon: 12.5, tst: null }, { lat: 41.9, lon: 12.5, tst: '' }]) {
    const r = await llamar('https://p/ingest/ubicacion', { method: 'POST', headers: AUT, body: JSON.stringify(cuerpo) });
    assert.equal(r.status, 200, JSON.stringify(cuerpo)); assert.deepEqual(await r.json(), []);
  }
  assert.deepEqual(escribe(sb), []); assert.deepEqual(escriturasDirectas(sb), []); assert.deepEqual(b.escrituras, []);
});
serie('A1 · /ubicacion: «credencial_invalida» → 401; «descartado» → 200 []; error → 500', async () => {
  for (const [resp, status] of [[{ data: 'credencial_invalida', error: null }, 401], [{ data: 'descartado', error: null }, 200], [{ data: null, error: { message: 'x' } }, 500]]) {
    const { sb } = montar(['posicion']); const base = sb.rpc;
    sb.rpc = function (n, a) { return n === 'ingresar_posicion' ? Promise.resolve(resp) : base.call(this, n, a); };
    const { llamar } = await cargarFuncion('ingest', { env: ENV, sb });
    assert.equal((await llamar('https://p/ingest/ubicacion', { method: 'POST', headers: AUT, body: JSON.stringify({ lat: 41.9, lon: 12.5, tst: 1800000000 }) })).status, status, JSON.stringify(resp));
  }
});
prueba('A1 · las funciones no conservan ninguna vía de escritura sin verificar', () => {
  const ing = leer('../supabase/functions/ingest/index.ts'), ag = leer('../supabase/functions/agente/index.ts'), li = leer('../supabase/functions/ingest/logica.js');
  assert.doesNotMatch(ing, /rpc\('ingresar_pago'/); assert.doesNotMatch(ing, /from\('posiciones'\)/); assert.doesNotMatch(ing + ag, /guardarReserva\b/);
  assert.doesNotMatch(li, /export async function guardarReserva\b|from\('por_confirmar'\)|\.upsert\(/, 'la lógica ya no escribe en tablas por su cuenta');
});

// ---- 3. SQL: bloque «[cierre A1]» al final de codex_sql.sql ----
const csql = leer('../supabase/migraciones/2026-12-09_codex_sql.sql'), fsql = leer('../supabase/migraciones/2026-12-09_funciones_codex.sql');
const sinComentarios = t => t.replace(/--.*$/gm, '');
const cierre = csql.slice(csql.indexOf('[cierre A1]'));
const cuerpo = (src, firma) => { const i = src.indexOf('create or replace function ' + firma); assert.ok(i >= 0, 'falta ' + firma); return src.slice(i, src.indexOf('end $$;', i)); };
prueba('SQL [cierre A1]: el bloque existe en codex_sql.sql y corre DENTRO de una transacción (begin … commit)', () => {
  const sc = sinComentarios(csql), i = sc.indexOf('create or replace function public.ingresar_pago_verificado'); assert.ok(i > 0 && csql.includes('[cierre A1]'));
  const antes = sc.slice(0, i), despues = sc.slice(i);
  assert.ok(antes.lastIndexOf('begin;') > antes.lastIndexOf('commit;'), 'hay un begin abierto antes del bloque');
  assert.ok(despues.indexOf('commit;') > despues.indexOf('grant execute on function public.ingresar_reservas_verificado'), 'y el commit llega después de sus permisos');
});
prueba('SQL [cierre A1]: ingresar_pago_verificado y ingresar_reservas_verificado verifican la credencial ANTES de escribir, en la misma función', () => {
  for (const [firma, alcance] of [['public.ingresar_pago_verificado(p_secreto text, p_fila jsonb)', "'pagos'"], ['public.ingresar_reservas_verificado(p_secreto text, p_alcance text, p_items jsonb)', 'p_alcance']]) {
    const f = sinComentarios(cuerpo(cierre, firma));
    const v = f.indexOf('public.verificar_credencial(p_secreto, ' + alcance + ')'); assert.ok(v > 0, firma + ': no verifica con su alcance');
    const w = f.search(/insert into|perform private\.ingresar_|private\.ingresar_[a-z]+\(/); assert.ok(w > v, firma + ': escribe antes de verificar');
    assert.match(f, /credencial_invalida/); assert.match(f, /security definer set search_path = ''/);
  }
  assert.match(sinComentarios(cuerpo(cierre, 'public.ingresar_reservas_verificado')), /p_alcance not in \('reservas', 'agente'\)/);
});
prueba('SQL [cierre A1]: no queda ninguna firma que escriba sin verificar; las nuevas, solo para service_role', () => {
  const c = sinComentarios(cierre);
  assert.match(c, /drop function if exists public\.ingresar_pago\(text, jsonb\)/);
  assert.match(c, /revoke all on function private\.ingresar_pago\(text, jsonb\) from public, anon, authenticated, service_role/);
  assert.match(c, /revoke all on function private\.ingresar_reserva\(text, jsonb\) from public, anon, authenticated, service_role/);
  for (const f of ['public.ingresar_pago_verificado(text, jsonb)', 'public.ingresar_reservas_verificado(text, text, jsonb)']) {
    assert.ok(c.includes('revoke all on function ' + f + ' from public, anon, authenticated'), f); assert.ok(c.includes('grant execute on function ' + f + ' to service_role'), f);
  }
  const fs = sinComentarios(fsql);
  assert.doesNotMatch(fs, /create or replace function public\.ingresar_pago\(/, 'funciones_codex.sql ya no crea la firma pública vieja');
  assert.doesNotMatch(fs, /grant execute on function public\.ingresar_pago\(text, jsonb\)/);
  assert.match(fs, /drop function if exists public\.ingresar_pago\(text, jsonb\)/, 'y la retira si existía (cualquier orden de migraciones)');
  assert.match(fs, /create or replace function private\.ingresar_pago\(p_rol text, p_fila jsonb\)/); assert.match(fs, /create or replace function private\.ingresar_reserva\(p_rol text, p_item jsonb\)/);
  assert.match(fs, /revoke all on function private\.ingresar_pago\(text, jsonb\) from public, anon, authenticated, service_role/);
});
prueba('SQL: private.ingresar_reserva conserva la lógica de ronda 5 (bandeja, reingreso, posible duplicado, 23505 = repetida) bajo un candado', () => {
  const f = sinComentarios(cuerpo(fsql, 'private.ingresar_reserva(p_rol text, p_item jsonb)'));
  for (const x of [/private\.bloquear\('insieme:reservas'\)/, /'reingreso'/, /'posible_duplicado'/, /'reserva'/, /when unique_violation/, /ingesta_clave/, /on conflict \(huella\) do nothing/]) assert.match(f, x);
  assert.doesNotMatch(f, /\bdelete\b/i);
});

await cola;
console.log(fallas.length ? `${fallas.length} FALLAS, ${n} ok` : 'ok ' + n);
if (fallas.length) process.exit(1);
