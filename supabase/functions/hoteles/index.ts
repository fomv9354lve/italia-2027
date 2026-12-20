// Búsqueda de hoteles con LiteAPI (sandbox) y enlaces profundos. Rutas (POST, con sesión de la app):
//   /hoteles/buscar  {ciudad, entrada, salida, adultos:2} → [{id, nombre, total, por_noche, offerId, disponible…}] ordenado por precio
//   /hoteles/enlaces {ciudad, entrada, salida, adultos:2, web?, nombre?} → [{id, titulo, url, fechas_prellenadas}]
// El pago NUNCA pasa por aquí: la persona termina en el Payment SDK de LiteAPI (no confirmado en la doc leída) o en la página del proveedor.
// Secretos: LITEAPI_KEY (llave de sandbox; `supabase secrets set LITEAPI_KEY=...`), SUPABASE_SERVICE_ROLE_KEY. Sin llave (modo sin llaves, 9-dic), /buscar responde 200 {disponible:false, motivo:'sin_llave'}, nunca 503: la app usa los candidatos ya
// investigados y /enlaces (Booking y web oficial), que no necesitan llave.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { LITEAPI, validarBusqueda, paramsHoteles, hotelesDeLista, cuerpoTarifas, combinar, enlaces, veredictoProveedor, entornoDeLlave } from './logica.js';
import { cuota, respuestaCuota, jsonAcotado, rolDeSesion } from '../_shared/cuota.js';
import { cabecerasCors, origenesDeEntorno } from '../_shared/cors.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const LLAVE = Deno.env.get('LITEAPI_KEY') || '';
const ENTORNO = entornoDeLlave(LLAVE, Deno.env.get('LITEAPI_ENTORNO') || '');
const ORIGENES = origenesDeEntorno(Deno.env.get('ORIGENES_PERMITIDOS'));
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

// LiteAPI (docs.nuitee.com, errores del flujo de reserva): «no availability found» es el código 2001 (HTTP 200, o 404 en algunos endpoints). Cualquier otro
// error —también el que llega dentro de un 200— es un fallo del proveedor (502), no «sin disponibilidad».
async function lite(ruta: string, init: RequestInit = {}) {
  const r = await fetch(LITEAPI.base + ruta, { signal: AbortSignal.timeout(10000), ...init, headers: { 'content-type': 'application/json', accept: 'application/json', 'X-API-Key': LLAVE } });
  let cuerpo: any = null; try { cuerpo = await r.json(); } catch { /* sin JSON */ }
  const v = veredictoProveedor(r.status, cuerpo);
  if (v === 'vacio') return { data: [] };
  if (v === 'error') throw new Error('LiteAPI ' + r.status + (cuerpo?.error?.code ? ' ' + cuerpo.error.code : ''));
  return cuerpo;
}

async function manejar(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (req.method !== 'POST') return json({ ok: true });
  const ruta = new URL(req.url).pathname.split('/').pop();
  const rol = await rolDeSesion(sb, req);
  if (!rol) return json({ error: 'not authorized' }, 401);
  { const q = respuestaCuota(await cuota(sb, 'hoteles:' + rol, 30, 3600)); if (q) return json({ error: q.error }, q.status); }
  const cu = await jsonAcotado(req, 100_000); if (cu.excedido) return json({ error: 'too_large' }, 413);
  if (cu.invalido) return json({ error: 'bad json' }, 400);
  const b: any = cu.b;
  try {
    if (ruta === 'enlaces') { const r = enlaces(b); return r.ok ? json(r) : json({ error: r.motivo }, 422); }
    if (ruta === 'buscar') {
      if (!LLAVE) return json({ disponible: false, motivo: 'sin_llave' });
      const r = validarBusqueda(b); if (!r.ok) return json({ error: r.motivo }, 422);
      const hoteles = hotelesDeLista(await lite(LITEAPI.hoteles + '?' + paramsHoteles(r.v)));
      if (!hoteles.length) return json({ hoteles: [], sandbox: ENTORNO.sandbox, entorno: ENTORNO.entorno, pago: 'en el sitio del proveedor' });
      const tarifas = await lite(LITEAPI.tarifas, { method: 'POST', body: JSON.stringify(cuerpoTarifas(r.v, hoteles.map(h => h.id))) });
      return json({ hoteles: combinar(hoteles, tarifas, r.v), noches: r.v.noches, sandbox: ENTORNO.sandbox, entorno: ENTORNO.entorno, pago: 'en el sitio del proveedor; el asistente no paga' });
    }
    return json({ error: 'route' }, 404);
  } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
}

// CORS en todas las respuestas (también las de error) y Vary: Origin.
Deno.serve(async req => {
  let r: Response;
  try { r = await manejar(req); } catch (e) { console.error('funcion', e); r = json({ error: 'internal' }, 500); }
  for (const [k, v] of Object.entries(cabecerasCors(req, { permitidos: ORIGENES }))) r.headers.set(k, v);
  return r;
});
