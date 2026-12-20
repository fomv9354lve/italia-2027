// Intermediario con Google Routes API (computeRouteMatrix) para web/motor/tiempos.js. La llave vive solo aquí.
//   POST /rutas/matriz {origins, destinations, travelMode:'WALK'|'TRANSIT'} (cuerpo de cuerpoMatriz) → arreglo de elementos de Routes
// Secretos: GOOGLE_PLACES_KEY (opcional; misma llave de Maps con Routes API), SUPABASE_SERVICE_ROLE_KEY. MODO SIN LLAVES (9-dic-2026): sin ella responde 200
// {estimado:true, fuente:'linea_recta', modo:'WALK', min:[{originIndex, destinationIndex, min}]} con la fórmula de web/motor/tiempos.js (./estimado.js).
// NO DESPLEGADO, NO PROBADO (no hay Deno en la Mac de trabajo). Tope por hora igual que en `lugares`; topes de elementos 625 (WALK) y 100 (TRANSIT).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { cuota, respuestaCuota, jsonAcotado, rolDeSesion } from '../_shared/cuota.js';
import { cabecerasCors, origenesDeEntorno } from '../_shared/cors.js';
import { matrizEstimada } from './estimado.js';
import { matrizValhalla, respaldo, TOPE_ELEMENTOS as TOPE_VALHALLA } from './valhalla.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const LLAVE = Deno.env.get('GOOGLE_PLACES_KEY') || '';
const ORIGENES = origenesDeEntorno(Deno.env.get('ORIGENES_PERMITIDOS'));
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
// Proveedor de tiempos a pie: SOLO sale hacia el servidor público de Valhalla si el dueño pone RUTAS_PROVEEDOR=valhalla. Sin la variable, nada sale (estimado o Google, como antes).
const VALHALLA = Deno.env.get('RUTAS_PROVEEDOR') === 'valhalla';
const MASCARA = 'originIndex,destinationIndex,duration,distanceMeters,status,condition';
const TOPE: Record<string, number> = { WALK: 625, TRANSIT: 100 };
const punto = (w: any) => w?.waypoint && (typeof w.waypoint.placeId === 'string' && /^[\w-]{10,}$/.test(w.waypoint.placeId) || (Number.isFinite(w.waypoint.location?.latLng?.latitude) && Number.isFinite(w.waypoint.location?.latLng?.longitude) && Math.abs(w.waypoint.location.latLng.latitude) <= 90 && Math.abs(w.waypoint.location.latLng.longitude) <= 180));

async function manejar(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (req.method !== 'POST') return json({ ok: true });
  const rol = await rolDeSesion(sb, req);
  if (!rol) return json({ error: 'not authorized' }, 401);
  const cu = await jsonAcotado(req, 100_000); if (cu.excedido) return json({ error: 'too_large' }, 413);
  const b: any = cu.b;
  const modo = String(b.travelMode || '');
  const o = Array.isArray(b.origins) ? b.origins : [], d = Array.isArray(b.destinations) ? b.destinations : [];
  if (!TOPE[modo] || !o.length || !d.length || o.length * d.length > TOPE[modo] || !o.every(punto) || !d.every(punto)) return json({ error: 'bad_request' }, 400);
  const aValhalla = VALHALLA && modo === 'WALK'; // TRANSIT sigue en estimado/Google
  if (aValhalla && o.length * d.length > TOPE_VALHALLA) return json({ error: 'bad_request' }, 400);
  if (!LLAVE && !aValhalla) return json(matrizEstimada(o, d)); // sin red ni costo: no gasta cuota
  // Cuota ponderada: 1 500 elementos de matriz por persona por hora (una consulta de 25 elementos pesa 25).
  { const q = respuestaCuota(await cuota(sb, 'rutas:' + rol, 1500, 3600, o.length * d.length)); if (q) return json({ error: q.error }, q.status); }
  if (aValhalla) {
    // El servidor público pide 1 petición por segundo EN TOTAL: además del candado por instancia, un cupo compartido entre instancias (45 por minuto).
    if (await cuota(sb, 'valhalla:global', 45, 60, 1) === 'agotada') return json(respaldo(o, d, 'cupo global'));
    return json(await matrizValhalla(o, d, { fetch })); // nunca lanza: si falla, responde el estimado con respaldo:true
  }
  try {
    const r = await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': LLAVE, 'X-Goog-FieldMask': MASCARA }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ origins: o, destinations: d, travelMode: modo }),
    });
    if (!r.ok) return json({ error: 'Google Routes ' + r.status }, 502);
    return json(await r.json());
  } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
}

// CORS en todas las respuestas (también las de error) y Vary: Origin.
Deno.serve(async req => {
  let r: Response;
  try { r = await manejar(req); } catch (e) { console.error('funcion', e); r = json({ error: 'internal' }, 500); }
  for (const [k, v] of Object.entries(cabecerasCors(req, { permitidos: ORIGENES }))) r.headers.set(k, v);
  return r;
});
