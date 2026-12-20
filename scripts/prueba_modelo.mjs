// Proveedor del modelo intercambiable (supabase/functions/_shared/modelo.js) y privacidad por nivel. Sin red: fetch falso.
// Uso: node scripts/prueba_modelo.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cargarFuncion, crearSb } from './fixtures/arnes_funciones.mjs';

process.removeAllListeners('warning');
let n = 0, terminado = false; const fallas = []; let cola = Promise.resolve();
process.on('exit', () => { if (!terminado) { console.error('FALLA: la suite terminó con pruebas colgadas'); process.exitCode = 1; } });
const prueba = (nombre, f) => { cola = cola.then(() => Promise.resolve().then(f).then(() => { n++; }, e => { fallas.push(nombre); console.error('FALLA:', nombre, '\n   ', String(e.message).split('\n').slice(0, 4).join(' | ')); })); };
const leer = r => readFileSync(new URL(r, import.meta.url), 'utf8');
const guardian = async u => { throw new Error('red real prohibida: ' + String(u?.url ?? u)); }; globalThis.fetch = guardian;
const BASE = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'llave-servicio' };
const S = 'secreto-de-pruebas-0123456789', AUT = { authorization: 'Bearer ' + S }, SESION = { method: 'POST', headers: { authorization: 'Bearer jwt' } };
const resp = (c, status = 200) => new Response(typeof c === 'string' ? c : JSON.stringify(c), { status, headers: { 'content-type': 'application/json' } });
const sinAnthropic = () => { throw new Error('no debía llamar al SDK de Anthropic'); };
const ENDPOINTS = { gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', xai: 'https://api.x.ai/v1/chat/completions', deepseek: 'https://api.deepseek.com/chat/completions', openai: 'https://api.openai.com/v1/chat/completions' };
const LLAVES = { anthropic: 'ANTHROPIC_API_KEY', gemini: 'GEMINI_API_KEY', xai: 'XAI_API_KEY', deepseek: 'DEEPSEEK_API_KEY', openai: 'OPENAI_API_KEY' };
const M = await import('../supabase/functions/_shared/modelo.js');
const env = o => k => o[k];
const respuestaChat = (contenido, fin = 'stop') => resp({ choices: [{ message: { role: 'assistant', content: typeof contenido === 'string' ? contenido : JSON.stringify(contenido) }, finish_reason: fin }] });

// ---- 1. crearModelo ----
prueba('crearModelo: sin proveedor, proveedor desconocido o sin su llave → null (todo sigue en disponible:false)', () => {
  assert.equal(M.crearModelo({ env: env({}) }), null);
  assert.equal(M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'mistral', OPENAI_API_KEY: 'k' }) }), null);
  for (const p of Object.keys(LLAVES)) assert.equal(M.crearModelo({ env: env({ MODELO_PROVEEDOR: p }) }), null, p + ' sin llave');
  assert.equal(M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'gemini', OPENAI_API_KEY: 'k' }) }), null, 'la llave de OTRO proveedor no vale');
  assert.equal(M.crearModelo({ env: env({ ANTHROPIC_API_KEY: 'k' }) }).proveedor, 'anthropic', 'compatibilidad: con solo la llave de Anthropic, Anthropic');
});
for (const p of ['gemini', 'xai', 'deepseek', 'openai'])
  prueba(`crearModelo(${p}): chat/completions compatible con OpenAI por fetch (sin SDK), con su llave, esquema y respuesta traducidos`, async () => {
    const pedidos = []; const m = M.crearModelo({ env: env({ MODELO_PROVEEDOR: p, [LLAVES[p]]: 'llave-' + p, MODELO_NIVEL: 'pago' }), pedir: async (u, i) => { pedidos.push([u, i]); return respuestaChat({ a: 1 }); } });
    assert.equal(m.proveedor, p);
    const esquema = { type: 'object', properties: { a: { type: 'number' } }, required: ['a'], additionalProperties: false };
    const r = await m.mensajes({ model: 'claude-opus-5-5', max_tokens: 300, system: 'Sistema X', betas: ['b'], fallbacks: 'default', output_config: { effort: 'low', format: { type: 'json_schema', schema: esquema } },
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } }, { type: 'text', text: 'Hola' }] }] });
    assert.deepEqual(r, { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"a":1}' }] });
    const [u, i] = pedidos[0]; const b = JSON.parse(i.body);
    assert.equal(u, ENDPOINTS[p]); assert.equal(i.method, 'POST'); assert.equal(i.headers.authorization, 'Bearer llave-' + p); assert.ok(i.signal);
    assert.equal(b.messages[0].role, 'system'); assert.match(b.messages[0].content, /Sistema X/); assert.equal(p === 'openai' ? b.max_completion_tokens : b.max_tokens, 300); assert.notEqual(b.model, 'claude-opus-5-5');
    assert.ok(!('betas' in b) && !('fallbacks' in b) && !('output_config' in b));
    if (p === 'deepseek') { assert.deepEqual(b.response_format, { type: 'json_object' }); assert.match(b.messages[0].content, /"additionalProperties":false/); }
    else assert.deepEqual(b.response_format, { type: 'json_schema', json_schema: { name: 'respuesta', schema: esquema, strict: true } });
    const partes = b.messages[1].content; assert.equal(partes[1].text, 'Hola');
    if (m.vision) assert.deepEqual(partes[0], { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } });
  });
prueba('traducción del fin: length → max_tokens, content_filter o refusal → refusal; error HTTP → excepción; MODELO_NOMBRE manda', async () => {
  for (const [fin, esperado] of [['length', 'max_tokens'], ['content_filter', 'refusal'], ['stop', 'end_turn']]) {
    const m = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'openai', OPENAI_API_KEY: 'k' }), pedir: async () => respuestaChat('{}', fin) });
    assert.equal((await m.mensajes({ max_tokens: 10, system: 's', messages: [{ role: 'user', content: 'x' }] })).stop_reason, esperado);
  }
  const rehusa = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'openai', OPENAI_API_KEY: 'k' }), pedir: async () => resp({ choices: [{ message: { content: null, refusal: 'no' }, finish_reason: 'stop' }] }) });
  assert.equal((await rehusa.mensajes({ max_tokens: 10, system: 's', messages: [{ role: 'user', content: 'x' }] })).stop_reason, 'refusal');
  const cae = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'xai', XAI_API_KEY: 'k' }), pedir: async () => resp('x', 503) });
  await assert.rejects(cae.mensajes({ max_tokens: 10, system: 's', messages: [{ role: 'user', content: 'x' }] }), /503/);
  let modelo; const nom = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'gemini', GEMINI_API_KEY: 'k', MODELO_NOMBRE: 'gemini-x' }), pedir: async (u, i) => { modelo = JSON.parse(i.body).model; return respuestaChat('{}'); } });
  await nom.mensajes({ max_tokens: 10, system: 's', messages: [{ role: 'user', content: 'x' }] }); assert.equal(modelo, 'gemini-x');
});
prueba('anthropic: se queda como está (SDK inyectado con betas y fallbacks, o la API de mensajes por fetch si no hay SDK)', async () => {
  const vistos = []; class SDK { constructor() { this.beta = { messages: { create: async b => (vistos.push(b), { stop_reason: 'end_turn', content: [{ type: 'text', text: '{}' }] }) } }; } }
  const m = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'anthropic', ANTHROPIC_API_KEY: 'k' }), Anthropic: SDK });
  const cuerpo = { model: 'claude-opus-5-5', max_tokens: 10, system: 's', betas: ['x'], messages: [{ role: 'user', content: 'x' }] };
  await m.mensajes(cuerpo); assert.deepEqual(vistos[0], cuerpo);
  const pedidos = []; const f = M.crearModelo({ env: env({ ANTHROPIC_API_KEY: 'k' }), pedir: async (u, i) => (pedidos.push([u, i]), resp({ stop_reason: 'end_turn', content: [] })) });
  await f.mensajes(cuerpo); assert.equal(pedidos[0][0], 'https://api.anthropic.com/v1/messages'); assert.equal(pedidos[0][1].headers['x-api-key'], 'k');
});
prueba('niveles: gemini es «gratis» por omisión: solo asistente y concierge; MODELO_NIVEL=pago, u otro proveedor, permite todo', () => {
  const g = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'gemini', GEMINI_API_KEY: 'k' }) });
  assert.equal(g.nivel, 'gratis');
  assert.deepEqual(['asistente', 'concierge', 'correo', 'imagen', 'ticket', 'vigia'].map(u => g.permite(u)), [true, true, false, false, false, false]);
  const gp = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'gemini', GEMINI_API_KEY: 'k', MODELO_NIVEL: 'pago' }) }); assert.ok(['correo', 'imagen', 'ticket', 'vigia'].every(u => gp.permite(u)));
  const o = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'openai', OPENAI_API_KEY: 'k' }) }); assert.equal(o.nivel, 'pago'); assert.ok(o.permite('correo'));
  const og = M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'openai', OPENAI_API_KEY: 'k', MODELO_NIVEL: 'gratis' }) }); assert.equal(og.permite('correo'), false);
  assert.equal(M.crearModelo({ env: env({ MODELO_PROVEEDOR: 'deepseek', DEEPSEEK_API_KEY: 'k' }) }).permite('imagen'), false, 'deepseek no ve imágenes');
});

// ---- 2. Las funciones usan el módulo ----
prueba('concierge, agente, ingest y vigía usan _shared/modelo.js y ya no leen ANTHROPIC_API_KEY directo', () => {
  for (const f of ['concierge', 'agente', 'ingest', 'vigia']) {
    const src = leer(`../supabase/functions/${f}/index.ts`).replace(/^\s*\/\/.*$/gm, '');
    assert.match(src, /from '\.\.\/_shared\/modelo\.js'/, f); assert.match(src, /crearModelo\(/, f);
    assert.doesNotMatch(src, /ANTHROPIC_API_KEY|api\.anthropic\.com|x-api-key/, f + ' lee la llave o llama a Anthropic por su cuenta');
  }
});

// ---- 3. Privacidad con gemini gratis ----
const GEM = { ...BASE, MODELO_PROVEEDOR: 'gemini', GEMINI_API_KEY: 'llave-gemini' };
const MIEMBROS = [{ rol: 'osv', email: 'alfa.privado@ejemplo.com', user_id: 'uuid-osv', nombre: 'Persona Alfa' }, { rol: 'lau', email: 'beta.privado@ejemplo.com', user_id: 'uuid-lau', nombre: 'Persona Beta Gamma' }];
const sbTodo = (lotes = []) => crearSb({ usuario: { data: { user: { id: 'uuid-osv', email: 'alfa.privado@ejemplo.com' } } },
  responder: r => r.tabla === 'miembros' ? { data: r.unico ? MIEMBROS[0] : MIEMBROS, error: null } : r.tabla === 'perfil' ? { data: [{ rol: 'osv', respuestas: { nombre: 'Persona Alfa', op_comida: 'Carne' } }, { rol: 'lau', respuestas: { nombre: 'Persona Beta Gamma', op_comida: 'Vegetariana' } }], error: null }
    : r.tabla === 'plan' ? { data: [{ d: 4, h: '20:30', quien: 'ambos', txt: 'Cena en Trastevere', lugar: null }], error: null } : r.tabla === 'lugares' ? { data: [{ nombre: 'Trattoria Prova', ciudad: 'Roma', veredicto: 'sí', el: null, ella: null }], error: null } : { data: r.unico ? null : [], error: null },
  rpc: (nombre, a) => nombre === 'cuota_consumir' ? { data: true, error: null } : nombre === 'verificar_credencial' ? { data: a.p_secreto === S ? 'osv' : null, error: null }
    : nombre === 'ingresar_reservas_verificado' ? (lotes.push(a), { data: { resultado: a.p_items.map(i => i.por_confirmar ? { guardada: false, por_confirmar: true, motivo: i.motivo } : { guardada: true, tabla: i.tabla }) }, error: null }) : { data: null, error: { message: nombre } } });
const CORREO = 'Gentile cliente, confermiamo la prenotazione per 2 persone il 4 settembre 2029 alle 20:30 da Trattoria Prova. Codice ABC123. Saluti.';
prueba('gemini gratis: ingest/reserva NO manda el correo al modelo; queda «por confirmar» (sin_modelo)', async () => {
  const lotes = [], salidas = []; const { llamar } = await cargarFuncion('ingest', { env: GEM, sb: sbTodo(lotes) });
  globalThis.fetch = async u => { salidas.push(String(u)); return respuestaChat({}); };
  try { const r = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-1', texto: CORREO }) }); assert.equal(r.status, 200); assert.equal((await r.json()).por_confirmar, 1); }
  finally { globalThis.fetch = guardian; }
  assert.deepEqual(salidas, [], 'ninguna llamada a ningún modelo'); assert.equal(lotes[0].p_items[0].motivo, 'sin_modelo');
});
prueba('gemini gratis: agente/correo tampoco; agente/ticket y la imagen de /compartir no salen (disponible:false o sin_modelo)', async () => {
  const lotes = [], salidas = []; const { llamar } = await cargarFuncion('agente', { env: GEM, sb: sbTodo(lotes), anthropic: sinAnthropic });
  globalThis.fetch = async u => { salidas.push(String(u)); return respuestaChat({}); };
  try {
    const c = await llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-2', texto: CORREO }) }); assert.equal(c.status, 200); assert.equal((await c.json()).motivo, 'sin_modelo');
    const t = await llamar('https://p/agente/ticket', { ...SESION, body: JSON.stringify({ imagen: 'A'.repeat(200) }) }); assert.equal(t.status, 200); assert.deepEqual(await t.json(), { disponible: false, motivo: 'privacidad_nivel_gratis' });
    const ing = await cargarFuncion('ingest', { env: GEM, sb: crearSb({ responder: r => r.op === 'insert' ? { error: null } : { data: [], error: null }, rpc: (nm, a) => nm === 'verificar_credencial' ? { data: 'osv', error: null } : { data: true, error: null } }) });
    const im = await ing.llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ imagen: 'A'.repeat(200) }) }); assert.equal((await im.json()).sin_modelo, true);
  } finally { globalThis.fetch = guardian; }
  assert.deepEqual(salidas, []); assert.equal(lotes[0].p_items[0].motivo, 'sin_modelo');
});
prueba('gemini gratis: el asistente SÍ pregunta, al endpoint de Gemini, y no lleva nombres, correos ni ids de miembros', async () => {
  const salidas = []; const { llamar } = await cargarFuncion('agente', { env: GEM, sb: sbTodo(), anthropic: sinAnthropic });
  globalThis.fetch = async (u, i) => { salidas.push([String(u), i.body]); return respuestaChat({ respuesta: 'Claro', cambios: [] }); };
  let r; try { r = await llamar('https://p/agente/chat', { ...SESION, body: JSON.stringify({ texto: '¿Dónde cenamos?', dia: 4, idioma: 'es' }) }); } finally { globalThis.fetch = guardian; }
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { respuesta: 'Claro', cambios: [] });
  assert.equal(salidas.length, 1); assert.equal(salidas[0][0], ENDPOINTS.gemini);
  assert.match(salidas[0][1], /Dónde cenamos/); assert.doesNotMatch(salidas[0][1], /Persona|Alfa|Beta|Gamma|privado@|uuid-/, 'sin datos de miembros');
});
prueba('gemini gratis: el vigía no manda noticias (sin_modelo) y sigue con lo determinista', async () => {
  const sb = crearSb({ responder: () => ({ data: [], error: null }), rpc: n => n === 'cuota_consumir' ? { data: true, error: null } : { data: { altas: 0 }, error: null } }); const salidas = [];
  const { llamar } = await cargarFuncion('vigia', { env: { ...GEM }, sb, anthropic: sinAnthropic });
  globalThis.fetch = async u => { salidas.push(String(u)); return resp('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>x</title></feed>'); };
  let j; try { j = await (await llamar('https://p/vigia?lectores=meteoalarm,noticias', { method: 'POST', headers: { authorization: 'Bearer llave-servicio' } })).json(); } finally { globalThis.fetch = guardian; }
  assert.equal(j.lectores.meteoalarm.ok, true); assert.equal(j.lectores.noticias.sin_modelo, true); assert.ok(!salidas.some(u => /googleapis|openai|x\.ai|deepseek/.test(u)));
});
prueba('openai de pago: agente/correo sí lee el correo con el modelo (y va a «por confirmar» como extraída por modelo)', async () => {
  const lotes = [], salidas = []; const { llamar } = await cargarFuncion('agente', { env: { ...BASE, MODELO_PROVEEDOR: 'openai', OPENAI_API_KEY: 'k' }, sb: sbTodo(lotes), anthropic: sinAnthropic });
  globalThis.fetch = async (u, i) => { salidas.push(String(u)); return respuestaChat({ tipo: 'restaurante', nombre: 'Trattoria Prova', ciudad: 'Roma', direccion: null, fecha_inicio: '2029-09-04', fecha_fin: null, hora: '20:30', hora_llegada: null, origen: null, destino: null, medio: null, confirmacion: 'ABC123', personas: 2, costo: null, moneda: null }); };
  let r; try { r = await llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-3', texto: CORREO }) }); } finally { globalThis.fetch = guardian; }
  assert.equal(r.status, 200); assert.deepEqual(salidas, [ENDPOINTS.openai]); assert.equal(lotes[0].p_items[0].motivo, 'extraida_por_modelo');
});

// ---- 4. Respaldo: Anthropic principal (crédito promocional) y Gemini gratis de respaldo ----
const CONF = { MODELO_PROVEEDOR: 'anthropic', ANTHROPIC_API_KEY: 'llave-a', MODELO_RESPALDO: 'gemini', GEMINI_API_KEY: 'llave-g', MODELO_NIVEL_RESPALDO: 'gratis' };
const CUERPO = { model: 'claude-opus-5-5', max_tokens: 50, system: 's', messages: [{ role: 'user', content: 'hola' }] };
const SIN_CREDITO = JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } });
// pedir falso: Anthropic responde `estadoA` (por fetch, sin SDK); Gemini responde bien. Anota a quién se llamó y qué registró la bitácora.
function conRespaldo(estadoA, cuerpoA = SIN_CREDITO, extra = {}) {
  const llamadas = [], bitacora = [];
  const m = M.crearModelo({ env: env({ ...CONF, ...extra }), registrar: async e => { bitacora.push(e); },
    pedir: async (u, i) => { llamadas.push(u); return u.includes('anthropic') ? resp(cuerpoA, estadoA) : respuestaChat({ ok: 1 }); } });
  return { m, llamadas, bitacora };
}
prueba('respaldo: crédito agotado (400 de crédito), llave inválida (401) o 402 → Gemini, solo para asistente y concierge; la bitácora dice quién respondió', async () => {
  for (const [estado, cuerpo, motivo, uso] of [[400, SIN_CREDITO, 'sin_credito', 'asistente'], [401, '{"error":{"type":"authentication_error"}}', 'llave_invalida', 'concierge'], [402, '{}', 'sin_credito', 'asistente']]) {
    const { m, llamadas, bitacora } = conRespaldo(estado, cuerpo);
    assert.equal(m.proveedor, 'anthropic'); assert.equal(m.respaldo, 'gemini');
    const r = await m.mensajes(CUERPO, { uso });
    assert.equal(r.content[0].text, '{"ok":1}', estado + ''); assert.deepEqual(llamadas, ['https://api.anthropic.com/v1/messages', ENDPOINTS.gemini]);
    assert.deepEqual(bitacora, [{ uso, proveedor: 'gemini', respaldo: true, motivo }]);
  }
  const ok = M.crearModelo({ env: env(CONF), registrar: async e => { ok.b.push(e); }, pedir: async () => resp({ stop_reason: 'end_turn', content: [] }) }); ok.b = [];
  await ok.mensajes(CUERPO, { uso: 'correo' }); assert.deepEqual(ok.b, [{ uso: 'correo', proveedor: 'anthropic', respaldo: false, motivo: null }]);
});
prueba('respaldo: NUNCA para correo, imagen, ticket ni vigía (aunque MODELO_NIVEL_RESPALDO diga pago): error agotado, sin llamar a Gemini', async () => {
  for (const uso of ['correo', 'imagen', 'ticket', 'vigia', '']) {
    const { m, llamadas, bitacora } = conRespaldo(400, SIN_CREDITO, { MODELO_NIVEL_RESPALDO: 'pago' });
    await assert.rejects(m.mensajes(CUERPO, { uso }), e => e.agotado === true && e.motivo === 'sin_credito');
    assert.deepEqual(llamadas, ['https://api.anthropic.com/v1/messages'], uso); assert.deepEqual(bitacora, []);
  }
});
prueba('respaldo: un 400 que no es de crédito, un 429 o un 500 NO cambian de proveedor; sin respaldo válido, error agotado', async () => {
  for (const [estado, cuerpo] of [[400, '{"error":{"message":"max_tokens: too large"}}'], [429, '{}'], [500, '{}']]) {
    const { m, llamadas } = conRespaldo(estado, cuerpo);
    await assert.rejects(m.mensajes(CUERPO, { uso: 'asistente' }), e => e.agotado === false && e.status === estado);
    assert.equal(llamadas.length, 1);
  }
  const sinG = conRespaldo(400, SIN_CREDITO, { GEMINI_API_KEY: '' });
  assert.equal(sinG.m.respaldo, null); await assert.rejects(sinG.m.mensajes(CUERPO, { uso: 'asistente' }), e => e.agotado); assert.equal(sinG.llamadas.length, 1);
});
prueba('respaldo con SDK de Anthropic: el APIError del SDK (status 400, crédito) también pasa a Gemini', async () => {
  class SDK { constructor() { this.beta = { messages: { create: async () => { throw Object.assign(new Error('400 ' + SIN_CREDITO), { status: 400, error: JSON.parse(SIN_CREDITO) }); } } }; } }
  const ll = []; const m = M.crearModelo({ env: env(CONF), Anthropic: SDK, pedir: async u => (ll.push(u), respuestaChat({ ok: 2 })) });
  assert.equal((await m.mensajes(CUERPO, { uso: 'concierge' })).content[0].text, '{"ok":2}'); assert.deepEqual(ll, [ENDPOINTS.gemini]);
});
prueba('sin la llave del principal pero con respaldo: solo asistente y concierge (permite), el resto queda sin modelo', () => {
  const m = M.crearModelo({ env: env({ ...CONF, ANTHROPIC_API_KEY: '' }) });
  assert.equal(m.proveedor, 'gemini'); assert.equal(m.nivel, 'gratis');
  assert.deepEqual(['asistente', 'concierge', 'correo', 'imagen', 'ticket', 'vigia'].map(u => m.permite(u)), [true, true, false, false, false, false]);
});
const errorCredito = () => { throw Object.assign(new Error('400 ' + SIN_CREDITO), { status: 400, error: JSON.parse(SIN_CREDITO) }); };
const ANT = { ...BASE, ...CONF };
prueba('agente/chat con Anthropic sin crédito: responde Gemini, sin datos de miembros, y la bitácora anota proveedor gemini (respaldo)', async () => {
  const sb = sbTodo(), salidas = []; const { llamar } = await cargarFuncion('agente', { env: ANT, sb, anthropic: errorCredito });
  globalThis.fetch = async (u, i) => { salidas.push([String(u), i.body]); return respuestaChat({ respuesta: 'Claro', cambios: [] }); };
  let r; try { r = await llamar('https://p/agente/chat', { ...SESION, body: JSON.stringify({ texto: '¿Dónde cenamos?', dia: 4, idioma: 'es' }) }); } finally { globalThis.fetch = guardian; }
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { respuesta: 'Claro', cambios: [] });
  assert.deepEqual(salidas.map(x => x[0]), [ENDPOINTS.gemini]); assert.doesNotMatch(salidas[0][1], /Persona|Alfa|Beta|Gamma|privado@|uuid-/);
  const b = sb.registros.filter(x => x.tabla === 'bitacora'); assert.equal(b.length, 1);
  assert.deepEqual(b[0].datos, { tabla: 'modelo', fila: 'asistente', accion: 'respaldo', quien: 'agente', despues: { proveedor: 'gemini', respaldo: true, motivo: 'sin_credito' } });
});
prueba('agente/correo con Anthropic sin crédito: el correo NO va a Gemini; queda «por confirmar» (sin_modelo) y el script lo da por listo', async () => {
  const lotes = [], salidas = []; const { llamar } = await cargarFuncion('agente', { env: ANT, sb: sbTodo(lotes), anthropic: errorCredito });
  globalThis.fetch = async u => { salidas.push(String(u)); return respuestaChat({}); };
  let r; try { r = await llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-4', texto: CORREO }) }); } finally { globalThis.fetch = guardian; }
  assert.equal(r.status, 200); assert.equal((await r.json()).motivo, 'sin_modelo'); assert.deepEqual(salidas, []); assert.equal(lotes[0].p_items[0].motivo, 'sin_modelo');
});
prueba('ingest/reserva con Anthropic sin crédito (por fetch): no pasa a Gemini, queda «por confirmar» (sin_modelo), 200', async () => {
  const lotes = [], salidas = []; const { llamar } = await cargarFuncion('ingest', { env: ANT, sb: sbTodo(lotes) });
  globalThis.fetch = async u => { salidas.push(String(u)); return String(u).includes('anthropic') ? resp(SIN_CREDITO, 400) : respuestaChat({}); };
  let r; try { r = await llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-5', texto: CORREO }) }); } finally { globalThis.fetch = guardian; }
  assert.equal(r.status, 200); assert.equal((await r.json()).sin_modelo, true);
  assert.deepEqual(salidas, ['https://api.anthropic.com/v1/messages']); assert.equal(lotes[0].p_items[0].motivo, 'sin_modelo');
});
prueba('sin respaldo válido: agente/chat con Anthropic sin crédito → 200 {disponible:false, motivo:"sin_credito"}', async () => {
  const { llamar } = await cargarFuncion('agente', { env: { ...BASE, MODELO_PROVEEDOR: 'anthropic', ANTHROPIC_API_KEY: 'llave-a' }, sb: sbTodo(), anthropic: errorCredito });
  const r = await llamar('https://p/agente/chat', { ...SESION, body: JSON.stringify({ texto: 'hola', dia: 4 }) });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { disponible: false, motivo: 'sin_credito' });
});

// ---- 4b. «Que conteste siempre»: segundo intento con otro modelo de Anthropic, nunca Google por una saturación ----
const chatCon = async (anthropic, cupo = [true]) => {
  const sb = sbTodo(), salidas = []; let k = 0; const { llamar } = await cargarFuncion('agente', { env: ANT, sb, anthropic });
  const rpc = sb.rpc; sb.rpc = async (nm, a) => nm === 'cuota_consumir' ? { data: cupo[Math.min(k++, cupo.length - 1)], error: null } : rpc(nm, a);
  globalThis.fetch = async u => { salidas.push(String(u)); return respuestaChat({ respuesta: 'Google', cambios: [] }); };
  try { const r = await llamar('https://p/agente/chat', { ...SESION, body: JSON.stringify({ texto: '¿Qué hay hoy?', dia: 4, idioma: 'es' }) }); return { estado: r.status, j: await r.json(), salidas, b: sb.registros.filter(x => x.tabla === 'bitacora').map(x => x.datos) }; }
  finally { globalThis.fetch = guardian; }
};
const bien = { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ respuesta: 'Hoy hay un paseo.', cambios: [] }) }] };
const falla = status => Object.assign(new Error('x'), { status, error: {} });
prueba('chat: si el principal se satura, tarda, rechaza o manda JSON roto, contesta el segundo modelo y nada sale a Google', async () => {
  for (const malo of [() => { throw falla(529); }, () => { throw falla(429); }, () => { throw falla(500); }, () => { throw Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' }); }, () => ({ stop_reason: 'refusal', content: [] }), () => ({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"resp' }] })]) {
    const pedidos = []; const r = await chatCon(c => { pedidos.push(c); return c.model === 'claude-sonnet-5-5' ? bien : malo(); });
    assert.equal(r.estado, 200); assert.equal(r.j.respuesta, 'Hoy hay un paseo.'); assert.deepEqual(pedidos.map(c => c.model), ['claude-opus-5-5', 'claude-sonnet-5-5']);
    assert.ok(!('fallbacks' in pedidos[1]) && !('alterno' in pedidos[1])); assert.deepEqual(r.salidas, []); assert.ok(r.b.some(x => x.despues.motivo === 'segundo_intento'), 'queda anotado que contestó el segundo');
  }
});
prueba('chat: si fallan los dos modelos, 502 (la app enseña el plan); sin cupo no hay segundo intento', async () => {
  let n1 = 0; const r = await chatCon(() => { n1++; throw falla(529); }); assert.equal(r.estado, 502); assert.equal(n1, 2); assert.deepEqual(r.salidas, []);
  let n2 = 0; const s = await chatCon(() => { n2++; throw falla(529); }, [true, false]); assert.equal(s.estado, 502); assert.equal(n2, 1);
});

// ---- 5. hoteles sin llave ----
prueba('hoteles/buscar sin LITEAPI_KEY: 200 {disponible:false, motivo:"sin_llave"} (nunca 503); /enlaces sigue sin llave', async () => {
  const { llamar } = await cargarFuncion('hoteles', { env: BASE, sb: sbTodo() });
  const r = await llamar('https://p/hoteles/buscar', { ...SESION, body: JSON.stringify({ ciudad: 'Roma', entrada: '2029-09-03', salida: '2029-09-06', adultos: 2 }) });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { disponible: false, motivo: 'sin_llave' });
  const e = await llamar('https://p/hoteles/enlaces', { ...SESION, body: JSON.stringify({ ciudad: 'Roma', entrada: '2029-09-03', salida: '2029-09-06', adultos: 2 }) }); assert.equal(e.status, 200);
});

await cola; terminado = true;
console.log(fallas.length ? `${fallas.length} FALLAS, ${n} ok` : 'ok ' + n);
if (fallas.length) process.exit(1);
