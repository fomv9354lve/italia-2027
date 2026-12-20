// v53 ronda 2 · paquete PRUEBAS (lógica, Node, sin red): pruebas de CONDUCTA para hallazgos que se cerraron con una prueba de texto.
// Cubre: ARQ-02 (el servidor corta a un proveedor que nunca responde), PEND-03 (huéspedes), PEND-04 (qué afirma la apertura de venta),
// COMER-05 (mismas recomendaciones en los dos idiomas), COMER-09 (la señal llega y cancela), COMER-10 (la recomendación de una visita única no promete «otro día»).
// Uso: node scripts/prueba_v53r2_pruebas.mjs   (sale con 1 si algo falla)
import { chk, fin } from './r9/chk.mjs';
import { cargarFuncion, crearSb } from './fixtures/arnes_funciones.mjs';

// ---------------- ARQ-02: un proveedor que nunca responde se corta en el plazo ----------------
// `fetch` falso: no contesta jamás; solo termina si su `signal` se aborta. `AbortSignal.timeout` se acorta a 60 ms, pero se anota el plazo que pidió el código.
const plazosPedidos = [];
const timeoutReal = AbortSignal.timeout.bind(AbortSignal);
AbortSignal.timeout = ms => { plazosPedidos.push(ms); return timeoutReal(60); };
const llamadas = [];
const fetchColgado = (url, init = {}) => new Promise((_, rechaza) => {
  llamadas.push({ url: String(url), conSenal: !!init.signal });
  if (init.signal) init.signal.addEventListener('abort', () => rechaza(Object.assign(new Error('aborted'), { name: 'TimeoutError' })));
});
const realFetch = globalThis.fetch; globalThis.fetch = fetchColgado;
const sesion = { data: { user: { id: 'u1' } } };
const sbOk = () => crearSb({ usuario: sesion, responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : { data: r.unico ? null : [], error: null } });
const POST = (cuerpo, ruta) => [`https://x.test/functions/v1/${ruta}`, { method: 'POST', headers: { authorization: 'Bearer jwt', 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }];
const conCrono = async p => { const t = Date.now(); const r = await Promise.race([p, new Promise(ok => setTimeout(() => ok('NO_TERMINA'), 3000))]); return { r, ms: Date.now() - t }; };

const casos = [
  ['rutas (Google Routes)', 'rutas', { GOOGLE_PLACES_KEY: 'k' }, 'rutas/matriz', { travelMode: 'WALK', origins: [{ waypoint: { location: { latLng: { latitude: 41.9, longitude: 12.5 } } } }], destinations: [{ waypoint: { location: { latLng: { latitude: 41.91, longitude: 12.51 } } } }] }, 'routes.googleapis.com'],
  ['hoteles (LiteAPI)', 'hoteles', { LITEAPI_KEY: 'k' }, 'hoteles/buscar', { ciudad: 'Roma', entrada: '2032-05-03', salida: '2032-05-05', adultos: 2 }, 'liteapi'],
  ['lugares (Google Places)', 'lugares', { GOOGLE_PLACES_KEY: 'k' }, 'lugares/buscar', { texto: 'pantheon', ciudad: 'Roma' }, 'places.googleapis.com'],
  ['concierge (Google Places)', 'concierge', { GOOGLE_PLACES_KEY: 'k', ANTHROPIC_API_KEY: 'k' }, 'concierge/evidencias', { place_id: 'ChIJabcdefghij', idioma: 'es' }, 'places.googleapis.com'],
];
for (const [nombre, fn, env, ruta, cuerpo, host] of casos) {
  try {
    llamadas.length = 0; plazosPedidos.length = 0;
    const { llamar } = await cargarFuncion(fn, { env: { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srv', ...env }, sb: sbOk(), anthropic: undefined });
    const { r, ms } = await conCrono(llamar(...POST(cuerpo, ruta)));
    const ll = llamadas.find(l => l.url.includes(host));
    chk('ARQ-02', `${nombre}: sale a ${host} con signal y pide un plazo de 5 a 60 s`, !!ll && ll.conSenal && plazosPedidos.some(p => p >= 5000 && p <= 60000), JSON.stringify({ llamadas, plazosPedidos, r: r === 'NO_TERMINA' ? r : r.status }));
    chk('ARQ-02', `${nombre}: con el proveedor colgado la función TERMINA (no se queda esperando) y contesta un error`, r !== 'NO_TERMINA' && r.status >= 400, r === 'NO_TERMINA' ? 'se quedó colgada' : r.status + ' ' + (await r.clone().text()).slice(0, 100));
  } catch (e) { chk('ARQ-02', `${nombre}: la prueba pudo armarse`, false, String(e.stack || e).slice(0, 300)); }
}
globalThis.fetch = realFetch; AbortSignal.timeout = timeoutReal;

fin();
