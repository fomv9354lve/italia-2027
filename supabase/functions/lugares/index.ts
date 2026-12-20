// Intermediario con Google Places API (New). La llave vive solo aquí, nunca en la app. Rutas (POST):
//   /lugares/buscar {texto, ciudad, lat?, lng?, idioma, sessionToken?} → [{place_id, nombre, secundario}]
//   /lugares/ficha  {place_id, d, sessionToken?, idioma}                → ficha con la forma de la tabla lugares
//   /lugares/resolver {texto_o_url, ciudad, idioma?}                    → {place_id, nombre, direccion, via} (enlace de Maps o texto libre)
// Secretos: GOOGLE_PLACES_KEY (opcional), SUPABASE_SERVICE_ROLE_KEY. MODO SIN LLAVES (9-dic-2026, no se paga): sin GOOGLE_PLACES_KEY, buscar, ficha y
// resolver usan Nominatim de OpenStreetMap (./osm.js: User-Agent genérico, 1 consulta por segundo, caché, plazo corto) y devuelven fuente:'osm'.
// Sesión y tope por hora: igual que en la función agente.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { cuota, respuestaCuota, rolInterno, jsonAcotado, rolDeSesion } from '../_shared/cuota.js';
import { cabecerasCors, origenesDeEntorno } from '../_shared/cors.js';
import { leerViaje } from '../_shared/viaje.js';
import { clienteOsm, urlBusqueda, urlFicha, sugerenciasOsm, primerLugarOsm, fichaOsm, RE_ID_OSM } from './osm.js';
import { cuerpoAutocomplete, sugerencias, FIELD_MASK, normalizar, fotoNombre, planResolver, urlDeMaps, cuerpoSearchText, primerLugar, SEARCH_MASK, MASCARA_DETALLE_MINIMO, lugarDeDetalle } from './logica.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const LLAVE = Deno.env.get('GOOGLE_PLACES_KEY') || '';
const ORIGENES = origenesDeEntorno(Deno.env.get('ORIGENES_PERMITIDOS'));
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
const cache = new Map<string, { t: number; v: any }>(); // por place_id e idioma, 24 h
const DIA = 24 * 3600e3;
const API = 'https://places.googleapis.com/v1';
const osm = clienteOsm(); // una cola por instancia: nunca más de 1 consulta por segundo a Nominatim
const SIN_LLAVE = { disponible: false, motivo: 'sin_llave' };

async function google(ruta: string, init: RequestInit & { mascara?: string } = {}) {
  const r = await fetch(API + ruta, { signal: AbortSignal.timeout(8000), ...init, headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': LLAVE, ...(init.mascara ? { 'X-Goog-FieldMask': init.mascara } : {}) } });
  if (!r.ok) throw new Error('Google Places ' + r.status);
  return r.json();
}

// Sigue redirecciones a mano (máx. 5) y solo hacia dominios de Google Maps: evita que un enlace ajeno use el servidor para llegar a otro sitio.
async function expandir(url: string): Promise<string | null> {
  let actual = url;
  for (let i = 0; i < 5; i++) {
    const u = urlDeMaps(actual); if (!u) return null;
    const r = await fetch(u.href, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0' } });
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) { actual = new URL(loc, u.href).href; continue; }
    return u.href;
  }
  return null;
}

async function manejar(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (req.method !== 'POST') return json({ ok: true });
  const ruta = new URL(req.url).pathname.split('/').pop();
  // Quién llama: sesión de la app (JWT) → rol del miembro
  let rol: string | null = null;
  // Llamada interna de ingest (compartir): llave de servicio comprobada en tiempo constante + x-ingest-rol, solo para /resolver.
  rol = rolInterno({ authorization: req.headers.get('authorization'), rolCabecera: req.headers.get('x-ingest-rol'), ruta, llaveServicio: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') });
  if (!rol) {
    rol = await rolDeSesion(sb, req);
  }
  if (!rol) return json({ error: 'not authorized' }, 401);
  const ahora = Date.now();
  { const q = respuestaCuota(await cuota(sb, 'lugares:' + rol, 60, 3600)); if (q) return json({ error: q.error }, q.status); }
  const cu = await jsonAcotado(req, 100_000); if (cu.excedido) return json({ error: 'too_large' }, 413);
  const b: any = cu.b;
  try {
    if (ruta === 'buscar') {
      const texto = String(b.texto || '').trim();
      if (texto.length < 2) return json([]);
      if (!LLAVE) return json(sugerenciasOsm(await osm(urlBusqueda({ texto, ciudad: b.ciudad }))));
      const r = await google('/places:autocomplete', { method: 'POST', body: JSON.stringify(cuerpoAutocomplete({ texto, ciudad: b.ciudad, lat: b.lat, lng: b.lng, idioma: b.idioma, sessionToken: b.sessionToken })) });
      return json(sugerencias(r));
    }
    if (ruta === 'ficha') {
      const id = String(b.place_id || '');
      if (!LLAVE) { // sin llave: solo fichas de OSM; un id de Google no se puede consultar (no se inventa nada)
        if (!RE_ID_OSM.test(id)) return /^[\w-]{10,}$/.test(id) ? json(SIN_LLAVE) : json({ error: 'place_id' }, 400);
        const ficha = fichaOsm((await osm(urlFicha(id)!))?.[0], { hoy: new Date().toISOString().slice(0, 10) });
        return ficha ? json(ficha) : json({ error: 'not_found' }, 404);
      }
      if (!/^[\w-]{10,}$/.test(id)) return json({ error: 'place_id' }, 400);
      const idioma = b.idioma === 'es' ? 'es' : 'en';
      const k = id + '|' + idioma, c = cache.get(k);
      let crudo = c && ahora - c.t < DIA ? c.v : null;
      if (!crudo) {
        const q = new URLSearchParams({ languageCode: idioma });
        if (b.sessionToken) q.set('sessionToken', String(b.sessionToken));
        const place = await google(`/places/${id}?${q}`, { mascara: FIELD_MASK });
        // Primera foto: photoUri temporal (skipHttpRedirect evita que la llave viaje en una redirección al cliente)
        let fotoUrl: string | null = null;
        const nombre = fotoNombre(place);
        if (nombre) fotoUrl = (await google(`/${nombre}/media?maxWidthPx=800&skipHttpRedirect=true`, { method: 'GET' }).catch(() => null))?.photoUri ?? null;
        crudo = { place, fotoUrl };
        cache.set(k, { t: ahora, v: crudo });
      }
      const hoy = new Date().toISOString().slice(0, 10);
      const viaje = await leerViaje(sb).catch(() => null); // fila única de public.viaje: el día de la semana depende de su mes; sin ella abre_ese_dia queda null
      const ficha = normalizar(crudo.place, { d: Number(b.d) || undefined, hoy, fotoUrl: crudo.fotoUrl, idRespaldo: id, viaje });
      if (!ficha) { cache.delete(k); return json({ error: 'incomplete_place' }, 502); }
      return json(ficha);
    }
    if (ruta === 'resolver') {
      let plan = planResolver(b.texto_o_url), via = 'texto';
      if (plan.tipo === 'corto' || plan.tipo === 'cid') {
        const largo = await expandir(plan.url);
        if (!largo) return json({ error: 'unreadable_url' }, 422);
        const de = planResolver(largo);
        if (de.tipo === 'corto' || de.tipo === 'cid') return json({ error: 'unreadable_url' }, 422);
        plan = de; via = 'enlace';
      } else if (plan.tipo === 'place_id' || plan.tipo === 'buscar') via = /^https?:/i.test(String(b.texto_o_url)) ? 'enlace' : 'texto';
      if (plan.tipo === 'error') return json({ error: plan.motivo }, 422);
      if (!LLAVE) { // sin llave: texto (o el nombre que trae el enlace) → OSM; un place_id de Google no se resuelve: 404, queda como sugerencia cruda
        if (plan.tipo !== 'buscar') return json({ error: 'not_found', ...SIN_LLAVE }, 404);
        const p = primerLugarOsm(await osm(urlBusqueda({ texto: plan.texto, ciudad: b.ciudad, limite: 3 })));
        return p ? json({ ...p, via: via === 'enlace' ? 'enlace+texto' : 'texto' }) : json({ error: 'not_found' }, 404);
      }
      if (plan.tipo === 'place_id') {
        // Con el id basta para identificar, pero el nombre hace falta para guardar la sugerencia: detalle mínimo (si falla, queda el id sin nombre).
        const det = await google(`/places/${plan.place_id}?languageCode=${b.idioma === 'es' ? 'es' : 'en'}`, { mascara: MASCARA_DETALLE_MINIMO }).then(lugarDeDetalle).catch(() => null);
        return json(det ? { ...det, via } : { place_id: plan.place_id, via, nombre: null, direccion: null });
      }
      const r = await google('/places:searchText', { method: 'POST', mascara: SEARCH_MASK, body: JSON.stringify(cuerpoSearchText({ texto: plan.texto, ciudad: b.ciudad, idioma: b.idioma })) });
      const p = primerLugar(r);
      if (!p) return json({ error: 'not_found' }, 404);
      return json({ ...p, via: via === 'enlace' ? 'enlace+texto' : 'texto' });
    }
    return json({ error: 'route' }, 404);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 502);
  }
}

// CORS en todas las respuestas (también las de error) y Vary: Origin.
Deno.serve(async req => {
  let r: Response;
  try { r = await manejar(req); } catch (e) { console.error('funcion', e); r = json({ error: 'internal' }, 500); }
  for (const [k, v] of Object.entries(cabecerasCors(req, { permitidos: ORIGENES }))) r.headers.set(k, v);
  return r;
});
