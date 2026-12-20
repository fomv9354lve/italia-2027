// v53 · paquete SYNC: cola sin señal, service worker, CSP y caché. Lógica pura con servidor falso (Node). Sale con 1 si algo falla.
// OFF-03 (petición colgada), OFF-04 (navigator.onLine atascado), OFF-01 (fila inexistente: qué no se aplicó), OFF-02 (SW sin mezcla de versiones),
// ARQ-05 (el SW dice su versión), SEG-03 (CSP aplicada, sin manejadores en línea), UX-05 (MapLibre fuera del primer pantallazo, caché larga solo con versión),
// SEG-06 (texto al cerrar sesión).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const { crearOutbox, almacenMemoria, motivoDe = () => undefined } = await import('../web/offline/outbox.js'); // import dinámico: sin el arreglo, cada caso falla por separado
import { textoCierre } from '../web/r9_cuenta.js';

const raiz = fileURLToPath(new URL('../', import.meta.url)), leer = f => readFileSync(raiz + f, 'utf8');
let n = 0, mal = 0;
const caso = async (t, f) => { try { await Promise.race([f(), new Promise((_, m) => setTimeout(() => m(new Error('no terminó en 5 s (se quedó colgada)')), 5000))]); n++; console.log('  ✓', t); } catch (e) { mal++; console.log('  ✗', t, '\n     ', e?.message || e); } };
const reloj = () => { const q = []; return { q, set: (f, ms) => (q.push({ f, ms }), q.length), clear: () => { } }; };
const espera = ms => new Promise(s => setTimeout(s, ms));

// Cliente falso con la forma de supabase-js: los constructores aceptan .abortSignal() y se resuelven como promesa.
function sbFalso(responder) {
  const log = [];
  const q = (op, extra) => { const c = { op, ...extra, senal: null }; log.push(c); const p = { abortSignal(s) { c.senal = s; return p; }, eq: (k, v) => ((c.eq ||= []).push([k, v]), p), is: () => p, select: () => p, maybeSingle: () => p, match: () => p, then: (ok, ko) => Promise.resolve().then(() => responder(c)).then(ok, ko) }; return p; };
  return { log, from: tabla => ({ upsert: (fila, o) => q('upsert', { tabla, fila, o }), update: resto => q('update', { tabla, resto }), select: () => q('select', { tabla }), insert: fila => q('insert', { tabla, fila }), delete: () => q('delete', { tabla }) }), rpc: (fn, a) => q('rpc', { fn, a }) };
}

await caso('OFF-03 · una petición que nunca contesta se corta a tiempo: la entrada sigue en cola, el motivo es «tiempo» y la señal de corte se activó', async () => {
  let colgar = true;
  const sb = sbFalso(c => colgar ? new Promise(() => { }) : { error: null });
  const rl = reloj(); const ob = crearOutbox({ almacen: almacenMemoria(), reloj: rl, tiempoMax: 60, azar: () => 0.5 });
  await ob.encolar('plan', { id: 'p1', h: '11:00' }); await ob.encolar('plan', { id: 'p2', h: '13:00' });
  const t0 = Date.now(); const r = await ob.vaciar(sb);
  assert.ok(Date.now() - t0 < 2000, 'tardó ' + (Date.now() - t0) + ' ms (sin tope se queda colgada para siempre)');
  assert.equal(r.detenido, true); assert.equal(r.motivo, 'tiempo'); assert.equal(ob.motivo(), 'tiempo');
  assert.equal(await ob.pendientes(), 2, 'nada se pierde');
  assert.equal(sb.log[0].senal?.aborted, true, 'supabase-js recibe la señal y corta la petición');
  assert.equal(rl.q.length, 1, 'queda programado un reintento');
  colgar = false; const r2 = await ob.vaciar(sb);
  assert.equal(r2.enviados, 2); assert.equal(await ob.pendientes(), 0); assert.equal(ob.motivo(), null);
});
await caso('OFF-03 · el tope también cubre la relectura de un choque (resolverChoque)', async () => {
  const sb = sbFalso(c => c.op === 'update' ? { data: [], error: null } : new Promise(() => { }));
  const ob = crearOutbox({ almacen: almacenMemoria(), reloj: reloj(), tiempoMax: 60 });
  await ob.encolar('plan', { id: 'p1', h: '11:00' }, null, { existe: true, base: { editado: 'e1', campos: { h: '10:00' }, vivo: true } });
  const t0 = Date.now(); const r = await ob.vaciar(sb);
  assert.ok(Date.now() - t0 < 2000); assert.equal(r.detenido, true); assert.equal(await ob.pendientes(), 1);
});
await caso('OFF-04 · navigator.onLine en «sin red» ya no bloquea: se intenta de verdad y sale', async () => {
  const sb = sbFalso(() => ({ error: null }));
  const ob = crearOutbox({ almacen: almacenMemoria(), reloj: reloj(), enLinea: () => false });
  await ob.encolar('plan', { id: 'p1', h: '07:07' }); const r = await ob.vaciar(sb);
  assert.equal(sb.log.length, 1, 'llamó al servidor'); assert.equal(r.enviados, 1); assert.equal(await ob.pendientes(), 0);
});
await caso('OFF-04/09 · el motivo distingue tiempo, sesión, servidor y red', () => {
  assert.equal(motivoDe({ name: 'AbortError', tiempo: true, message: 'x' }), 'tiempo');
  assert.equal(motivoDe({ status: 401, message: 'JWT expired' }), 'sesion'); assert.equal(motivoDe({ code: 'PGRST301', message: 'JWT expired' }), 'sesion');
  assert.equal(motivoDe({ status: 503 }), 'servidor'); assert.equal(motivoDe({ status: 429 }), 'servidor');
  assert.equal(motivoDe({ message: 'TypeError: Failed to fetch' }), 'red'); assert.equal(motivoDe(null), null);
});
await caso('OFF-01 · fila que ya no existe: el choque lleva lo que no se aplicó (antes iba vacío y el aviso decía «: .»)', async () => {
  const sb = sbFalso(c => c.op === 'update' ? { data: [], error: null } : { data: null, error: null });
  const ob = crearOutbox({ almacen: almacenMemoria(), reloj: reloj() });
  await ob.encolar('plan', { id: 'p1', h: '11:00' }, null, { existe: true, base: { editado: 'e1', campos: { h: '10:00' }, vivo: true } });
  const r = await ob.vaciar(sb); assert.equal(r.conflictos, 1);
  const [c] = await ob.conflictos(); assert.equal(c.conflicto.tipo, 'no_existe'); assert.deepEqual(c.conflicto.enviar, { h: '11:00' });
});
await caso('OFF-01 · app.js: terminar() no devuelve «guardado» para un cambio descartado por fila inexistente', () => {
  const a = leer('web/app.js');
  const term = a.slice(a.indexOf('async function terminar('), a.indexOf('// ---------- edición simultánea'));
  assert.match(term, /CID_DESCARTADOS\.has\(cid\)\) return 'fallo'/);
  const dlg = a.slice(a.indexOf("if (c.tipo === 'no_existe') {"), a.indexOf("if (c.tipo === 'borrado') {"));
  assert.ok(dlg.indexOf('CID_DESCARTADOS.add(e.cid)') >= 0 && dlg.indexOf('CID_DESCARTADOS.add(e.cid)') < dlg.indexOf('resolverConflicto'), 'se anota ANTES de quitarlo de la cola');
  assert.doesNotMatch(dlg, /couldn't be applied: \$\{/, 'sin «: .» cuando no hay detalle');
});

// ---- service worker en una caja de arena: caches, fetch y Request falsos ----
function cajaSW({ red }) {
  const oyentes = {}, cachesM = new Map(), llamadas = [];
  const abrir = nombre => { if (!cachesM.has(nombre)) cachesM.set(nombre, new Map()); const m = cachesM.get(nombre);
    return { match: async (rq, o) => { const u = typeof rq === 'string' ? rq : rq.url; const k = o?.ignoreSearch ? u.split('?')[0] : u; const r = m.get(k); return r ? r.clone() : undefined; },
      put: async (rq, r) => { m.set(typeof rq === 'string' ? rq : rq.url, r); }, addAll: async rs => { for (const r of rs) { llamadas.push(r); m.set(new URL(r.url, 'http://x/web/sw.js').href, new Response('instalado')); } }, add: async () => { }, keys: async () => [...m.keys()] }; };
  const ctx = { self: { addEventListener: (t, f) => (oyentes[t] = f), location: { origin: 'http://x' }, skipWaiting: () => { }, clients: { claim: () => { } } }, caches: { open: async n => abrir(n), keys: async () => [...cachesM.keys()], delete: async n => cachesM.delete(n) },
    fetch: async rq => { llamadas.push({ fetch: rq.url }); return new Response(red(rq.url)); }, Request: class { constructor(u, o = {}) { this.url = u; this.cache = o.cache; } }, URL, Response, Promise, console };
  vm.runInNewContext(leer('web/sw.js'), ctx);
  const V = leer('web/sw.js').match(/const V = '([^']+)'/)[1];
  const pedir = async (url, mode = 'no-cors') => { let p, esperas = []; oyentes.fetch({ request: { url, method: 'GET', mode }, respondWith: x => (p = x), waitUntil: x => esperas.push(x) }); const r = await p; await Promise.all(esperas); await espera(5); return r ? r.text() : null; };
  return { oyentes, cachesM, llamadas, abrir, V, pedir };
}
await caso('OFF-02 · la caché de una versión no se mezcla: con app.js nuevo en el servidor, la caché versionada sigue con el suyo', async () => {
  const sw = cajaSW({ red: u => u.endsWith('app.js') ? '// MARCADOR_NUEVO' : 'red' });
  await (await sw.abrir(sw.V)).put('http://x/web/app.js', new Response('// viejo'));
  assert.equal(await sw.pedir('http://x/web/app.js'), '// viejo');
  await sw.pedir('http://x/web/app.js');
  const guardado = await (await (await sw.abrir(sw.V)).match('http://x/web/app.js')).text();
  assert.equal(guardado, '// viejo', 'la caché ' + sw.V + ' recibió un archivo de otra versión');
});
await caso('OFF-02 · código propio que no está en la versión se sirve de la red sin guardarse en ella; fotos sí se guardan', async () => {
  const sw = cajaSW({ red: () => 'de la red' });
  assert.equal(await sw.pedir('http://x/web/otro_modulo.js'), 'de la red');
  assert.equal(await (await sw.abrir(sw.V)).match('http://x/web/otro_modulo.js'), undefined);
  assert.equal(await sw.pedir('http://x/web/fotos/a.jpg'), 'de la red');
  assert.ok(await (await sw.abrir(sw.V)).match('http://x/web/fotos/a.jpg'));
});
await caso('OFF-02 · al instalar, cada archivo se pide saltando la caché HTTP (cache: reload)', async () => {
  const sw = cajaSW({ red: () => '' }); let p; sw.oyentes.install({ waitUntil: x => (p = x) }); await p;
  const rs = sw.llamadas.filter(x => x.url); assert.ok(rs.length > 50); assert.ok(rs.every(r => r.cache === 'reload'));
});
await caso('ARQ-05 · el service worker contesta su versión por mensaje', async () => {
  const sw = cajaSW({ red: () => '' }); let v = null; sw.oyentes.message({ data: 'version', ports: [{ postMessage: x => (v = x) }] });
  assert.equal(v, sw.V); assert.match(leer('web/app.js'), /postMessage\('version'/);
});

// ---- cabeceras (Cloudflare _headers) ----
const cab = leer('scripts/despliegue/_headers');
const reglas = (() => { const out = []; let cur = null; for (const l of cab.split('\n')) { if (/^\s*#/.test(l) || !l.trim()) continue; if (!/^\s/.test(l)) { cur = { ruta: l.trim(), h: [] }; out.push(cur); } else cur?.h.push(l.trim()); } return out; })();
await caso('SEG-03 · la CSP completa se APLICA (no solo informe) con script-src \'self\' y frame-ancestors', () => {
  const todo = reglas.find(r => r.ruta === '/*'); assert.ok(todo);
  assert.ok(!todo.h.some(h => /report-only/i.test(h)), 'sigue en Report-Only');
  const csp = todo.h.filter(h => /^content-security-policy:/i.test(h)); assert.equal(csp.length, 1, 'una sola CSP');
  for (const d of ["script-src 'self'", "frame-ancestors 'none'", "object-src 'none'", 'worker-src \'self\' blob:', 'wss://*.supabase.co']) assert.ok(csp[0].includes(d), d);
  const connect = csp[0].match(/connect-src ([^;]+)/)[1]; assert.match(connect, /upload\.wikimedia\.org/, 'el SW pide las fotos con fetch: connect-src');
  assert.doesNotMatch(csp[0], /unsafe-eval|script-src[^;]*unsafe-inline/);
});
await caso('SEG-03 · ninguna plantilla de web/ lleva manejadores en línea (la CSP los bloquearía)', () => {
  const malos = []; for (const f of readdirSync(raiz + 'web')) if (/\.(js|html)$/.test(f)) { const t = leer('web/' + f); for (const m of t.matchAll(/\son(error|load|click|submit|change|input)=["']/g)) malos.push(f + ': ' + m[0]); }
  assert.deepEqual(malos, []);
});
await caso('UX-05 · caché larga solo para lo versionado y fotos; index y app.js sin caché larga; sw.js no-cache', () => {
  const cc = ruta => reglas.find(r => r.ruta === ruta)?.h.find(h => /^cache-control:/i.test(h)) || '';
  assert.match(cc('/web/vendor/maplibre-gl-4.7.1.js'), /max-age=31536000.*immutable/); assert.match(cc('/web/vendor/maplibre-gl-4.7.1.css'), /immutable/);
  assert.match(cc('/web/fotos/*'), /max-age=\d{5,}/); assert.match(cc('/web/sw.js'), /no-cache/);
  assert.ok(!reglas.some(r => /^\/(web\/?)?(\*|app\.js|index\.html|.*\.js)$/.test(r.ruta) && r.ruta !== '/*' && r.ruta !== '/web/sw.js' && !/maplibre/.test(r.ruta)), 'ninguna regla da caché larga al código sin versión');
  assert.ok(!reglas.find(r => r.ruta === '/*').h.some(h => /^cache-control:/i.test(h)));
});
await caso('UX-05 · MapLibre fuera de index.html (se pide al llegar al mapa) y sigue en la caché del SW para usarse sin señal', () => {
  const html = leer('web/index.html'), sw = leer('web/sw.js');
  assert.doesNotMatch(html, /maplibre/); assert.match(sw, /'\.\/vendor\/maplibre-gl-4\.7\.1\.js'/); assert.match(sw, /'\.\/vendor\/maplibre-gl-4\.7\.1\.css'/);
  assert.match(leer('web/app.js'), /function cargarMapa\(\)/);
  assert.doesNotMatch(html, /Offline · last saved data/, 'el texto fijo que nunca se veía (INS-005) se quitó');
});
await caso('SEG-06 · cerrar sesión no borra lo no enviado ni los boletos, y el aviso lo dice (decisión del dueño, 16-dic-2026)', () => {
  assert.match(textoCierre(1, true), /It stays on this phone/); assert.match(textoCierre(1, true), /Tickets saved on this phone stay/);
  assert.match(textoCierre(2, false), /se quedan en este teléfono/); assert.match(textoCierre(0, false), /boletos guardados en este teléfono se quedan/);
  for (const n of [0, 1, 2]) for (const en of [true, false]) assert.doesNotMatch(textoCierre(n, en), /borrar|delete|remove/i);
  const a = leer('web/app.js'), salir = a.slice(a.indexOf("if (b.id === 'salir' || b.id === 'salir-todo')"), a.indexOf("if (b.id === 'r9-vaciar-copia')"));
  assert.ok(salir.length > 100 && !/descartarTodo|quitarBoletosLocales|r9BorrarBoleto/.test(salir), 'cerrar sesión no vacía la cola ni los boletos');
  const borrar = a.slice(a.indexOf('async function borrarMiCuenta'), a.indexOf('async function quitarBoletosLocales'));
  assert.ok(/descartarTodo/.test(borrar) && /quitarBoletosLocales/.test(borrar), 'borrar la cuenta sí los quita');
});

console.log(mal ? `FALLAN ${mal} de ${n + mal}` : `ok ${n} pruebas v53 SYNC`);
process.exit(mal ? 1 : 0);
