// Sin señal: la app y el mapa ya vistos se sirven de la caché; los datos los guarda la app en localStorage y la cola de envío en IndexedDB.
// Todo lo que app.js necesita para arrancar sin red está en BASE (módulo de Supabase y MapLibre locales, cola de envío).
const V = 'it27-v57'; // v56: pegar una confirmación separa origen y destino en un renglón y nombra lo que falta (la cola en IndexedDB y la copia en localStorage no cambian de forma)
const BASE = ['./', './index.html', './app.js', './reglas.js', './paquete.js', './config.js', './estilo.css', './manifest.webmanifest', './icono.svg', './recos.js', './recos.css', './motor/sigue.js', './motor/tiempos.js', './hoteles.js', './vendor/supabase-js.mjs', './offline/outbox.js', './vendor/maplibre-gl-4.7.1.js', './vendor/maplibre-gl-4.7.1.css', './comer.js', './errores.js', './conexiones.js', './bandeja.js', './muestra.js', './icono-192.png', './icono-512.png', './motor/compromiso.js', './compromiso_ui.js', './compromiso.css', './motor/reencuentro.js', './reencuentro_ui.js', './reencuentro.css', './boletos_ui.js', './boletos.css', './offline/boletos.js', './sigue_ui.js', './sigue.css', './hoteles_eval_ui.js', './hoteles_eval.css', './motor/hoteles_eval.js', './marca.css', './marca/app-icon-micro.svg', './marca/app-icon.svg', './marca/app-icon-180.png', './marca/app-icon-192.png', './marca/app-icon-512.png', './marca/app-icon-maskable-192.png', './marca/app-icon-maskable-512.png', './marca/lockup-horizontal-ui-color.svg', './marca/lockup-horizontal-ui-mono-white.svg', './marca/lockup-horizontal-display-color.svg', './marca/lockup-horizontal-display-mono-white.svg', './marca/nav-day.svg', './marca/nav-todo.svg', './marca/nav-eat.svg', './marca/nav-spending.svg', './marca/nav-more.svg', './ola1_integridad.css', './gastos_logica.js', './lugares_cliente.js', './mas_ola1.js', './ola1_dia.css', './ola1_gastos.css', './ola1_mas.css', './ola1_pendientes.css', './ola1_recos.css', './ola2_comer.css', './ola2_hoteles.css', './ola2_navegacion.css', './ola3_navegacion.css', './ola3_gastos.css', './ola3_votos.css', './ola3_remates.css', './margen_ui.js', './motor/margen.js', './ola4_bateria.css', './ola4_comer2.css', './ola4_encimes.css', './ola4_falta.css', './ola4_gastosviaje.css', './ola4_margen.css', './ola4_mover.css', './ola4_remates.css', './ola4_rutas.css', './datos_publicos.js', './ola5_conexiones.css', './ola5_dia_ficha.css', './ola5_fotos.css', './ola5_guias.css', './r9_asistente.css', './r9_cuenta.js', './r9_h_obligaciones.css', './r9_i_reservas_docs.css', './r9_j_dinero.css', './r9_l_logistica.css', './r9_o_moverse_recos.css', './r9_p_trip_stays.css', './r9_seguridad_cuenta.css', './reservas_logica.js', './trip_hub.js', './r9_n_interfaz.css', './r9_n_interfaz.js', './r9_w_dia_comer.css', './r9_w_todo_trip.css', './r9_carga.js', './r9_s_vuelta3b.css', './r9_vuelta4a.css'];
// v53 (OFF-02): la caché de una versión se llena SOLO aquí, de golpe, con la red (cache:'reload' salta la caché HTTP del navegador, que ahora
// guarda algunos archivos más tiempo). Después nadie escribe código en ella: una versión no puede quedar mezclada con archivos de otra.
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' }))).then(() => Promise.all(['../datos/transporte_oficial.json'].map(u => c.add(u).catch(() => { }))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('it27-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// v53 (ARQ-05): la app pregunta qué versión está al mando (se ve en la cuenta, «Este teléfono»).
self.addEventListener('message', e => { if (e.data === 'version') e.ports?.[0]?.postMessage(V); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co') || u.hostname === 'photon.komoot.io') return; // las búsquedas no se guardan en el teléfono
  const mapa = /openfreemap/.test(u.hostname);
  e.respondWith(caches.open(mapa ? 'it27-mapa' : V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    const propio = u.origin === self.location.origin;
    // Código propio (html, js, css, manifest) que no está en la versión instalada no se guarda en ella: se sirve de la red tal cual.
    const codigo = propio && (e.request.mode === 'navigate' || /\.(m?js|css|html|webmanifest)$/.test(u.pathname));
    if (hit && propio) return hit; // el cascarón de la app: solo de la caché de su versión; lo nuevo llega con la versión nueva (install)
    const red = fetch(e.request).then(r => { if (r.ok && !codigo) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    if (hit && mapa) { e.waitUntil(red.catch(() => { })); return hit; }
    return red.then(r => r || hit);
  }));
});
