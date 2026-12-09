// Cuota compartida entre instancias (pg: función cuota_consumir, al final de schema.sql) y utilidades de autenticación interna.
// Solo se llama con una identidad YA autenticada (rol osv/lau): nunca con claves que manda un desconocido.
// Falla CERRADA: si la base no responde, no se concede cupo por instancia (devuelve 'control' → HTTP 503), para que
// varias instancias no repartan cada una su propio tope. 'agotada' (HTTP 429) es otra cosa: el cupo sí se verificó y se acabó.
// `peso` pondera la llamada (p. ej. elementos de una matriz de rutas); requiere la versión con p_peso de cuota_consumir
// (supabase/migraciones/2026-12-09_funciones_codex.sql). Con peso 1 se llama con la firma original.
export async function cuota(sb, clave, max, ventanaSeg, peso = 1) {
  try {
    const args = { p_clave: clave, p_ventana_s: ventanaSeg, p_max: max };
    if (peso > 1) args.p_peso = Math.ceil(peso);
    const { data, error } = await sb.rpc('cuota_consumir', args);
    if (!error && typeof data === 'boolean') return data ? 'ok' : 'agotada';
  } catch { /* cae a 'control' */ }
  return 'control';
}
// null si hay cupo; si no, {status, error} listo para la respuesta.
export const respuestaCuota = r => r === 'ok' ? null : r === 'agotada' ? { status: 429, error: 'Too many requests' } : { status: 503, error: 'quota check unavailable' };

// Lee el cuerpo por flujo con tope de bytes: corta en cuanto lo supera, con o sin Content-Length. → {texto} o {excedido:true}
export async function leerCuerpoAcotado(req, maxBytes) {
  if (Number(req.headers.get('content-length') || 0) > maxBytes) { await req.body?.cancel().catch(() => {}); return { excedido: true }; }
  if (!req.body) return { texto: '' };
  const lector = req.body.getReader(), dec = new TextDecoder(); let n = 0, texto = '';
  for (;;) {
    const { done, value } = await lector.read(); if (done) break;
    n += value.length;
    if (n > maxBytes) { await lector.cancel().catch(() => {}); return { excedido: true }; }
    texto += dec.decode(value, { stream: true });
  }
  return { texto: texto + dec.decode() };
}

// Comparación en tiempo constante.
export function iguales(a, b) {
  a = String(a ?? ''); b = String(b ?? '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

// Llamada interna (ingest → lugares/resolver): la llave de servicio en Authorization y el rol en x-ingest-rol.
// Solo vale para las rutas de la lista y para un rol conocido; cualquier otra cosa devuelve null.
export function rolInterno({ authorization, rolCabecera, ruta, llaveServicio, rutasPermitidas = ['resolver'] }) {
  if (!llaveServicio || !rutasPermitidas.includes(ruta)) return null;
  const tok = String(authorization || '').replace(/^Bearer\s+/i, '');
  if (!tok || !iguales(tok, llaveServicio)) return null;
  return rolCabecera === 'osv' || rolCabecera === 'lau' ? rolCabecera : null;
}

// Cuerpo JSON por flujo con tope de bytes (413 si lo pasa, con o sin Content-Length). `b` siempre es un objeto: «null», un número o un arreglo valen {}.
// → {b, invalido?} | {excedido:true}
export async function jsonAcotado(req, maxBytes) {
  const { texto, excedido } = await leerCuerpoAcotado(req, maxBytes);
  if (excedido) return { excedido: true };
  let v; try { v = texto ? JSON.parse(texto) : {}; } catch { return { b: {}, invalido: true }; }
  return { b: v && typeof v === 'object' && !Array.isArray(v) ? v : {} };
}

// Rol de quien llama con la sesión de la app: el miembro se identifica por user_id del JWT (no por el correo, que una cuenta sin confirmar podría reclamar).
export async function rolDeSesion(sb, req) {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return null;
  const { data } = await sb.auth.getUser(jwt);
  if (!data?.user?.id) return null;
  return (await sb.from('miembros').select('rol').eq('user_id', data.user.id).maybeSingle()).data?.rol ?? null;
}

// Secreto de una credencial de integración: `Authorization: Bearer <secreto>`, `x-insieme-credencial`, o Basic con el secreto como contraseña (OwnTracks).
export function secretoDe(headers) {
  const a = headers.get('authorization') || '';
  const b = a.match(/^Bearer\s+(\S+)$/i); if (b) return b[1];
  const c = a.match(/^Basic\s+(\S+)$/i);
  if (c) { try { const t = atob(c[1]), i = t.indexOf(':'); return i >= 0 ? t.slice(i + 1) : t; } catch { return ''; } }
  return headers.get('x-insieme-credencial') || '';
}

// Verifica el secreto contra el alcance de la ruta. → {rol} | {status, error}. Misma respuesta (401) para secreto inválido y alcance equivocado.
export async function autenticarCredencial(sb, secreto, alcance) {
  if (!secreto || secreto.length < 20 || secreto.length > 200) return { status: 401, error: 'credential' };
  let r; try { r = await sb.rpc('verificar_credencial', { p_secreto: secreto, p_alcance: alcance }); } catch { return { status: 503, error: 'credential check unavailable' }; }
  if (r.error) return { status: 503, error: 'credential check unavailable' };
  return typeof r.data === 'string' && r.data ? { rol: r.data } : { status: 401, error: 'credential' };
}
