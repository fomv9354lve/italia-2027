// Sin señal: la app y el mapa ya vistos se sirven de la caché; los datos los guarda la app en localStorage y la cola de envío en IndexedDB.
// Todo lo que app.js necesita para arrancar sin red está en BASE (módulo de Supabase y MapLibre locales, cola de envío).
const V = 'it27-v40';
const BASE = ['./', './index.html', './app.js', './reglas.js', './config.js', './estilo.css', './manifest.webmanifest', './icono.svg', './recos.js', './recos.css', './motor/sigue.js', './motor/tiempos.js', './hoteles.js', './vendor/supabase-js.mjs', './offline/outbox.js', './vendor/maplibre-gl-4.7.1.js', './vendor/maplibre-gl-4.7.1.css', './comer.js', './conexiones.js', './bandeja.js', './muestra.js', './icono-192.png', './icono-512.png', './motor/compromiso.js', './compromiso_ui.js', './compromiso.css', './motor/reencuentro.js', './reencuentro_ui.js', './reencuentro.css', './boletos_ui.js', './boletos.css', './offline/boletos.js', './sigue_ui.js', './sigue.css', './hoteles_eval_ui.js', './hoteles_eval.css', './motor/hoteles_eval.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE).then(() => Promise.all(['../datos/transporte_oficial.json'].map(u => c.add(u).catch(() => { }))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('it27-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  const mapa = /openfreemap/.test(u.hostname);
  e.respondWith(caches.open(mapa ? 'it27-mapa' : V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    const red = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return mapa ? (hit || red) : (red.then(r => r || hit));
  }));
});
