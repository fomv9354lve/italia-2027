// Proveedor del modelo, intercambiable (9-dic-2026). Un solo lugar decide a quién se le pregunta y qué se le puede mandar.
//   MODELO_PROVEEDOR = anthropic | gemini | xai | deepseek | openai, con SU llave: ANTHROPIC_API_KEY, GEMINI_API_KEY, XAI_API_KEY,
//   DEEPSEEK_API_KEY u OPENAI_API_KEY. Sin proveedor válido o sin su llave → crearModelo() devuelve null y cada función sigue en
//   «disponible:false» / «por confirmar», como en el modo sin llaves. Compatibilidad: sin MODELO_PROVEEDOR y con ANTHROPIC_API_KEY → anthropic.
//   MODELO_NOMBRE (opcional) cambia el modelo del proveedor; MODELO_NIVEL = gratis | pago (gemini es «gratis» por omisión, el resto «pago»).
// Anthropic se queda como está: el SDK que pasa la función (betas, fallbacks y output_config tal cual) o, sin SDK, la API de mensajes por fetch.
// Los demás van por su endpoint compatible con OpenAI (chat/completions) con fetch, sin SDK. Las funciones arman el cuerpo en formato de
// Anthropic y reciben la respuesta en ese mismo formato ({stop_reason, content:[{type:'text', text}]}); la traducción vive aquí.
// PRIVACIDAD: en nivel gratis el proveedor puede usar lo que recibe. Al nivel gratis salen dos usos: el chat del asistente (la pregunta MÁS el itinerario que lee:
// actividades con hora y lugar, traslados, hoteles con dirección, tareas, pagos, saldo, presupuesto y lugares guardados) y los datos públicos de lugares del concierge.
// Correos (ingest/reserva, agente/correo), imágenes (compartir, tickets) y noticias del vigía no se mandan. Si el asistente no debe salir en nivel gratis, se quita de USOS_GRATIS (decisión del dueño).
// Datos de `miembros` (nombres, correos, ids) no se mandan en ningún nivel: las funciones solo pasan el rol (osv/lau).

export const PROVEEDORES = {
  anthropic: { llave: 'ANTHROPIC_API_KEY', url: 'https://api.anthropic.com/v1/messages', vision: true },
  gemini: { llave: 'GEMINI_API_KEY', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', modelo: 'gemini-flash-latest', vision: true, nivel: 'gratis' },
  xai: { llave: 'XAI_API_KEY', url: 'https://api.x.ai/v1/chat/completions', modelo: 'grok-4', vision: true },
  deepseek: { llave: 'DEEPSEEK_API_KEY', url: 'https://api.deepseek.com/chat/completions', modelo: 'deepseek-chat', vision: false, soloJson: true },
  openai: { llave: 'OPENAI_API_KEY', url: 'https://api.openai.com/v1/chat/completions', modelo: 'gpt-5-mini', vision: true, tokensNuevos: true },
};
// RESPALDO (9-dic, crédito promocional de Anthropic con auto-recarga apagada): MODELO_RESPALDO (gemini) y MODELO_NIVEL_RESPALDO. Si el principal
// responde crédito agotado o llave inválida (402; 401; 400 de crédito o facturación), se pregunta al respaldo SOLO en los usos del nivel
// gratis (asistente y concierge), sea cual sea MODELO_NIVEL_RESPALDO. Sin respaldo válido para ese uso, el error lleva agotado:true y la
// función responde disponible:false (o deja el correo «por confirmar»). Cada respuesta se anota con `registrar` (registroEnBitacora).
// Usos: asistente (agente/chat), concierge, correo (ingest/reserva con texto, agente/correo), imagen (ingest/compartir), ticket (agente/ticket), vigia.
export const USOS_GRATIS = new Set(['asistente', 'concierge']);
const USOS_CON_VISION = new Set(['imagen', 'ticket']);
const PLAZO_MS = 60_000;

const envDeno = k => globalThis.Deno?.env?.get?.(k);
const leer = (env, k) => String(env(k) || '').trim();

// Error del proveedor. agotado: crédito agotado o llave inválida (no se arregla reintentando).
export class ErrorModelo extends Error {
  constructor(status, detalle = '') {
    const d = String(detalle || '');
    const motivo = status === 402 || (status === 400 && /credit|balance|billing|quota|cr[eé]dito/i.test(d)) ? 'sin_credito' : status === 401 ? 'llave_invalida' : null;
    super('modelo ' + status + (motivo ? ' ' + motivo : ''));
    this.status = status; this.motivo = motivo; this.agotado = !!motivo; this.detalle = d.slice(0, 600); // para el registro de diagnóstico (el cuerpo de error del proveedor no trae la llave)
  }
}
// Errores del SDK de Anthropic (APIError: status y cuerpo) → ErrorModelo.
function errorDeSdk(e) {
  if (e instanceof ErrorModelo || !Number.isInteger(e?.status)) return e;
  let d = String(e?.message || ''); try { d += ' ' + JSON.stringify(e.error ?? ''); } catch { /* sin cuerpo */ }
  return new ErrorModelo(e.status, d);
}

// Un proveedor concreto → {proveedor, nivel, vision, permite, llamar} | null.
function crearProveedor(elegido, nivelEnv, { env, Anthropic, pedir }) {
  const p = Object.hasOwn(PROVEEDORES, elegido) ? PROVEEDORES[elegido] : null;
  const llave = p ? leer(env, p.llave) : '';
  if (!p || !llave) return null;
  const nivel = nivelEnv === 'gratis' || nivelEnv === 'pago' ? nivelEnv : (p.nivel || 'pago');
  const nombre = leer(env, 'MODELO_NOMBRE');
  const permite = uso => (nivel === 'pago' || USOS_GRATIS.has(uso)) && (p.vision || !USOS_CON_VISION.has(uso));
  const fallo = async r => { let d = ''; try { d = await r.text(); } catch { /* sin cuerpo */ } return new ErrorModelo(r.status, d.slice(0, 2000)); };
  let llamar;
  if (elegido === 'anthropic') {
    const sdk = Anthropic ? new Anthropic({ apiKey: llave }) : null;
    llamar = async (cuerpo, plazoMs, reintentos) => {
      const c = { ...cuerpo, ...(nombre && !cuerpo.alterno ? { model: nombre } : {}) }; delete c.alterno;
      if (sdk) { try { return await sdk.beta.messages.create(c, { timeout: plazoMs, ...(Number.isInteger(reintentos) ? { maxRetries: reintentos } : {}) }); } catch (e) { throw errorDeSdk(e); } }
      const r = await pedir(p.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': llave, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(c), signal: AbortSignal.timeout(plazoMs) });
      if (!r.ok) throw await fallo(r);
      return await r.json();
    };
  } else {
    // MODELO_NOMBRE es del principal; el respaldo usa siempre el modelo por omisión de su proveedor.
    const modelo = nivelEnv === null ? p.modelo : nombre || p.modelo;
    llamar = async (cuerpo, plazoMs) => {
      const r = await pedir(p.url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + llave }, body: JSON.stringify(cuerpoCompatible(cuerpo, p, modelo)), signal: AbortSignal.timeout(plazoMs) });
      if (!r.ok) throw await fallo(r);
      return respuestaCompatible(await r.json());
    };
  }
  return { proveedor: elegido, nivel, vision: p.vision, permite, llamar };
}

// crearModelo({env, Anthropic, pedir, registrar}) → null | {proveedor, nivel, vision, respaldo, permite(uso), mensajes(cuerpo, {uso, plazoMs})}
// registrar({uso, proveedor, respaldo, motivo}) se llama tras cada respuesta (best effort: si falla, la respuesta sigue).
export function crearModelo({ env = envDeno, Anthropic = null, pedir = (u, i) => globalThis.fetch(u, i), registrar = null } = {}) {
  const deps = { env, Anthropic, pedir };
  const elegido = leer(env, 'MODELO_PROVEEDOR').toLowerCase() || (leer(env, 'ANTHROPIC_API_KEY') ? 'anthropic' : '');
  const principal = crearProveedor(elegido, leer(env, 'MODELO_NIVEL').toLowerCase(), deps);
  const nombreRespaldo = leer(env, 'MODELO_RESPALDO').toLowerCase();
  const r0 = nombreRespaldo && nombreRespaldo !== elegido ? crearProveedor(nombreRespaldo, leer(env, 'MODELO_NIVEL_RESPALDO').toLowerCase() || null, deps) : null;
  // El respaldo nunca pasa de los usos del nivel gratis.
  const respaldo = r0 ? { ...r0, nivel: 'gratis', permite: uso => USOS_GRATIS.has(uso) && r0.permite(uso) } : null;
  if (!principal && !respaldo) return null;
  if (!principal) return envolver(respaldo, null, registrar); // sin la llave del principal: solo lo que el respaldo admite
  return envolver(principal, respaldo, registrar);
}

function envolver(principal, respaldo, registrar) {
  const anotar = async e => { if (registrar) try { await registrar(e); } catch { /* la bitácora no tumba la respuesta */ } };
  return {
    proveedor: principal.proveedor, nivel: principal.nivel, vision: principal.vision, respaldo: respaldo?.proveedor || null,
    permite: principal.permite,
    // alterno: otro modelo del MISMO proveedor (segundo intento del chat): MODELO_NOMBRE no lo pisa. reintentos: tope de reintentos del SDK.
    async mensajes(cuerpo, { uso = '', plazoMs = PLAZO_MS, alterno = '', reintentos } = {}) {
      try {
        const r = await principal.llamar(alterno && principal.proveedor === 'anthropic' ? { ...cuerpo, model: alterno, alterno: true } : cuerpo, plazoMs, reintentos);
        await anotar({ uso, proveedor: principal.proveedor, respaldo: false, motivo: alterno ? 'segundo_intento' : null });
        return r;
      } catch (e) {
        // Antes los fallos no dejaban rastro y no se podía saber cuántas veces no contestó. Solo nombre y estado, nunca el texto.
        if (!e?.agotado) await anotar({ uso, proveedor: principal.proveedor, respaldo: false, fallo: true, motivo: String(e?.status || e?.name || 'error') });
        if (!e?.agotado || !respaldo || !respaldo.permite(uso)) throw e;
        const r = await respaldo.llamar(cuerpo, plazoMs);
        await anotar({ uso, proveedor: respaldo.proveedor, respaldo: true, motivo: e.motivo });
        return r;
      }
    },
  };
}

// Anota en la bitácora qué proveedor respondió (sin el contenido): tabla 'modelo', fila = uso, accion 'respuesta' | 'respaldo'.
export const registroEnBitacora = (sb, origen) => async e => {
  const { error } = await sb.from('bitacora').insert({ tabla: 'modelo', fila: e.uso || null, accion: e.fallo ? 'fallo' : e.respaldo ? 'respaldo' : 'respuesta', quien: origen,
    despues: { proveedor: e.proveedor, respaldo: e.respaldo, motivo: e.motivo || null } });
  if (error) throw new Error(error.message);
};

// ---- Traducción Anthropic → chat/completions ----
const textoDe = s => typeof s === 'string' ? s : Array.isArray(s) ? s.filter(b => b?.type === 'text').map(b => b.text).join('\n') : '';
function parte(b) {
  if (b?.type === 'text') return { type: 'text', text: b.text };
  if (b?.type === 'image' && b.source?.type === 'base64') return { type: 'image_url', image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } };
  throw new Error('bloque no soportado: ' + b?.type);
}
export function cuerpoCompatible(cuerpo, p, modelo) {
  const esquema = cuerpo.output_config?.format?.type === 'json_schema' ? cuerpo.output_config.format.schema : null;
  let sistema = textoDe(cuerpo.system);
  // DeepSeek solo tiene modo JSON (sin esquema): el esquema va en las instrucciones y la respuesta se valida igual en la función.
  if (esquema && p.soloJson) sistema += '\n\nReply with JSON only, matching this JSON Schema exactly:\n' + JSON.stringify(esquema);
  const out = {
    model: modelo,
    messages: [{ role: 'system', content: sistema }, ...(cuerpo.messages || []).map(m => ({
      role: m.role, content: typeof m.content === 'string' ? m.content : m.content.map(parte),
    }))],
  };
  out[p.tokensNuevos ? 'max_completion_tokens' : 'max_tokens'] = cuerpo.max_tokens;
  if (esquema) out.response_format = p.soloJson ? { type: 'json_object' } : { type: 'json_schema', json_schema: { name: 'respuesta', schema: esquema, strict: true } };
  return out;
}
const FIN = { stop: 'end_turn', length: 'max_tokens', content_filter: 'refusal' };
export function respuestaCompatible(j) {
  const c = j?.choices?.[0]; const msg = c?.message || {};
  if (msg.refusal) return { stop_reason: 'refusal', content: [] };
  const texto = typeof msg.content === 'string' ? msg.content : textoDe(msg.content);
  const parada = FIN[c?.finish_reason] || (c ? 'end_turn' : 'refusal');
  // ARQ-12: un 200 sin texto no es una respuesta: se trata como rechazo (las funciones ya lo manejan) y no como un «end_turn» vacío que acaba en TypeError.
  if (!texto && parada === 'end_turn') return { stop_reason: 'refusal', content: [] };
  return { stop_reason: parada, content: texto ? [{ type: 'text', text: texto }] : [] };
}
