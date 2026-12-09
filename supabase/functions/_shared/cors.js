// CORS compartido por las rutas que llama el navegador (agente, concierge, lugares, rutas, hoteles y ingest/compartir).
// Orígenes: secreto ORIGENES_PERMITIDOS (lista separada por comas, p. ej. la URL de la app). Sin lista (aún no desplegada) se deja «*»:
// las rutas se autentican con cabecera Authorization / x-token, no con cookies, así que «*» no concede acceso por sí solo.
export const CABECERAS_PERMITIDAS = 'authorization, content-type, apikey, x-client-info, x-token, x-insieme-credencial';
export function cabecerasCors(req, { permitidos = [], metodos = 'POST, OPTIONS' } = {}) {
  const origen = req.headers.get('origin') || '';
  const h = { vary: 'Origin', 'access-control-allow-headers': CABECERAS_PERMITIDAS, 'access-control-allow-methods': metodos, 'access-control-max-age': '600' };
  if (!permitidos.length) h['access-control-allow-origin'] = '*';
  else if (permitidos.includes(origen)) h['access-control-allow-origin'] = origen;
  return h;
}
export const origenesDeEntorno = valor => String(valor || '').split(',').map(x => x.trim()).filter(Boolean);
