// Modo sin llaves (decisión del organizador, 9-dic-2026): ni GOOGLE_PLACES_KEY ni ANTHROPIC_API_KEY. La app funciona completa sin ellas:
// lugares → Nominatim (OSM), rutas → estimado en línea recta, concierge y asistente → {disponible:false, motivo:'sin_llave'},
// correo sin leer → «por confirmar» (motivo sin_modelo), vigía → solo lo determinista. Sin red real: fetch falso. Uso: node scripts/prueba_sin_llaves.mjs
import assert from 'node:assert/strict';
import { cargarFuncion, crearSb } from './fixtures/arnes_funciones.mjs';
import { relojControlado, vaciarMicrotareas, observar } from './fixtures/reloj_controlado.mjs';
import { minutosCapa0 } from '../web/motor/tiempos.js';
import * as OSM from '../supabase/functions/lugares/osm.js';

process.removeAllListeners('warning');
let n = 0, terminado = false; const fallas = []; let cola = Promise.resolve();
process.on('exit', () => { if (!terminado) { console.error('FALLA: la suite terminó con pruebas colgadas'); process.exitCode = 1; } });
const prueba = (nombre, f) => { cola = cola.then(() => Promise.resolve().then(f).then(() => { n++; }, e => { fallas.push(nombre); console.error('FALLA:', nombre, '\n   ', String(e.message).split('\n').slice(0, 4).join(' | ')); })); };
const SIN = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'llave-servicio' }; // ninguna llave de terceros
const S = 'secreto-de-pruebas-0123456789', AUT = { authorization: 'Bearer ' + S };
const guardian = async u => { throw new Error('red real prohibida: ' + String(u?.url ?? u)); }; globalThis.fetch = guardian;
const sinModelo = () => { throw new Error('se llamó al modelo sin llave'); };
const sbSesion = (extra = {}) => crearSb({ usuario: { data: { user: { id: 'u1', email: 'o@x' } } }, responder: r => r.tabla === 'miembros' ? { data: { rol: 'osv' }, error: null } : r.tabla === 'perfil' ? { data: [{ rol: 'osv', respuestas: {} }], error: null } : { data: r.unico ? null : [], error: null },
  rpc: (nombre, a) => nombre === 'cuota_consumir' ? { data: true, error: null } : nombre === 'verificar_credencial' ? { data: a.p_secreto === S ? 'osv' : null, error: null } : extra.rpc?.(nombre, a) ?? { data: null, error: { message: 'rpc ' + nombre } } });
const SESION = { method: 'POST', headers: { authorization: 'Bearer jwt' } };
const conFetch = async (falso, f) => { globalThis.fetch = falso; try { return await f(); } finally { globalThis.fetch = guardian; } };
const resp = (cuerpo, status = 200) => new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
const NOM = [{ osm_type: 'node', osm_id: 2345678901, lat: '41.8986', lon: '12.4769', name: 'Da Enzo al 29', display_name: 'Da Enzo al 29, Via dei Vascellari, Trastevere, Roma, Lazio, Italia' },
  { osm_type: 'way', osm_id: 98765, lat: '41.89', lon: '12.47', name: '', display_name: 'Trattoria X, Roma, Italia' }, { osm_type: 'node', osm_id: 1, lat: '48.85', lon: '2.35', name: 'Paris', display_name: 'Paris, France' }];
const DETALLE = [{ osm_type: 'node', osm_id: 2345678901, lat: '41.8986', lon: '12.4769', name: 'Da Enzo al 29', display_name: 'Da Enzo al 29, Roma', extratags: { website: 'https://daenzoal29.com' } }];

// ---- 1. lugares → Nominatim ----
prueba('lugares/buscar sin llave: Nominatim con jsonv2, it, es; User-Agent genérico; misma forma con fuente:"osm"', async () => {
  const pedidos = []; const { llamar } = await cargarFuncion('lugares', { env: SIN, sb: sbSesion() });
  const r = await conFetch(async (u, i) => { pedidos.push([String(u), i]); return resp(NOM); }, () => llamar('https://p/lugares/buscar', { ...SESION, body: JSON.stringify({ texto: 'Da Enzo', ciudad: 'Roma', idioma: 'en' }) }));
  assert.equal(r.status, 200); const j = await r.json();
  assert.deepEqual(j[0], { place_id: 'osm-node-2345678901', nombre: 'Da Enzo al 29', secundario: 'Via dei Vascellari, Trastevere, Roma, Lazio, Italia', fuente: 'osm' });
  assert.ok(j.every(x => x.fuente === 'osm' && Object.keys(x).sort().join() === 'fuente,nombre,place_id,secundario'));
  assert.equal(pedidos.length, 1); const u = new URL(pedidos[0][0]);
  assert.equal(u.origin + u.pathname, 'https://nominatim.openstreetmap.org/search');
  assert.deepEqual([u.searchParams.get('format'), u.searchParams.get('countrycodes'), u.searchParams.get('accept-language')], ['jsonv2', 'it', 'es']);
  assert.match(u.searchParams.get('q'), /Da Enzo/); assert.ok(pedidos[0][1].signal, 'plazo corto (AbortSignal)');
  assert.equal(pedidos[0][1].headers['user-agent'], 'Insieme-viaje/1.0'); assert.doesNotMatch(JSON.stringify(pedidos[0]), new RegExp(['@', 'os' + 'valdo', 'lau' + 'ra', 'gmail'].join('|'), 'i'), 'sin correo ni datos personales');
});
prueba('lugares sin llave: como máximo 1 consulta por segundo (reloj controlado) y caché de lo ya buscado', async () => {
  const pedidos = []; const { llamar } = await cargarFuncion('lugares', { env: SIN, sb: sbSesion() });
  const reloj = relojControlado(); globalThis.fetch = async u => { pedidos.push(String(u)); return resp(NOM); };
  try {
    const a = observar(llamar('https://p/lugares/buscar', { ...SESION, body: JSON.stringify({ texto: 'Uno', ciudad: 'Roma' }) }));
    const b = observar(llamar('https://p/lugares/buscar', { ...SESION, body: JSON.stringify({ texto: 'Dos', ciudad: 'Roma' }) }));
    await vaciarMicrotareas(); assert.equal(pedidos.length, 1, 'la segunda espera su turno'); assert.equal(a.estado(), 'resuelta');
    reloj.avanzar(999); await vaciarMicrotareas(); assert.equal(pedidos.length, 1, 'antes del segundo no sale');
    reloj.avanzar(1); await vaciarMicrotareas(); assert.equal(pedidos.length, 2); assert.equal(b.estado(), 'resuelta');
    reloj.avanzar(1000); await vaciarMicrotareas();
    const c = observar(llamar('https://p/lugares/buscar', { ...SESION, body: JSON.stringify({ texto: 'Uno', ciudad: 'Roma' }) })); await vaciarMicrotareas();
    assert.equal(c.estado(), 'resuelta'); assert.equal(pedidos.length, 2, 'lo ya buscado sale de la caché');
  } finally { reloj.restaurar(); globalThis.fetch = guardian; }
});
prueba('lugares/ficha sin llave: un id de OSM da la ficha con lo que OSM trae y null en lo demás; un id de Google da disponible:false', async () => {
  const pedidos = []; const { llamar } = await cargarFuncion('lugares', { env: SIN, sb: sbSesion() });
  const r = await conFetch(async u => { pedidos.push(String(u)); return resp(DETALLE); }, () => llamar('https://p/lugares/ficha', { ...SESION, body: JSON.stringify({ place_id: 'osm-node-2345678901', d: 4 }) }));
  assert.equal(r.status, 200); const f = await r.json();
  assert.deepEqual([f.id, f.nombre, f.lat, f.lng, f.web, f.fuente, f.maps_url], ['osm-node-2345678901', 'Da Enzo al 29', 41.8986, 12.4769, 'https://daenzoal29.com', 'osm', 'https://www.openstreetmap.org/node/2345678901']);
  for (const k of ['horario', 'abre_ese_dia', 'google', 'google_n', 'precio_nivel', 'tel', 'reservable', 'vegetariano', 'resumen', 'foto_url']) assert.equal(f[k], null, k + ' no se inventa');
  const u = new URL(pedidos[0]); assert.equal(u.pathname, '/lookup'); assert.equal(u.searchParams.get('osm_ids'), 'N2345678901');
  const g = await llamar('https://p/lugares/ficha', { ...SESION, body: JSON.stringify({ place_id: 'ChIJabcdefghijk', d: 4 }) });
  assert.equal(g.status, 200); assert.deepEqual(await g.json(), { disponible: false, motivo: 'sin_llave' });
});
prueba('lugares/resolver sin llave: texto → primer resultado de OSM en Italia; place_id de Google → 404 (queda como sugerencia cruda)', async () => {
  const { llamar } = await cargarFuncion('lugares', { env: SIN, sb: sbSesion() });
  const r = await conFetch(async () => resp(NOM.slice(2).concat(NOM)), () => llamar('https://p/lugares/resolver', { ...SESION, body: JSON.stringify({ texto_o_url: 'Da Enzo', ciudad: 'Roma' }) }));
  assert.equal(r.status, 200); const j = await r.json();
  assert.deepEqual([j.place_id, j.nombre, j.fuente, j.via], ['osm-node-2345678901', 'Da Enzo al 29', 'osm', 'texto'], 'París (fuera de Italia) se salta');
  const g = await llamar('https://p/lugares/resolver', { ...SESION, body: JSON.stringify({ texto_o_url: 'ChIJabcdefghijk' }) }); assert.equal(g.status, 404);
});
prueba('lugares sin llave: Nominatim caído → 502 (no 500 «missing»), y nunca se llama a Google', async () => {
  const pedidos = []; const { llamar } = await cargarFuncion('lugares', { env: SIN, sb: sbSesion() });
  const r = await conFetch(async u => { pedidos.push(String(u)); return resp('x', 503); }, () => llamar('https://p/lugares/buscar', { ...SESION, body: JSON.stringify({ texto: 'Tres' }) }));
  assert.equal(r.status, 502); assert.ok(pedidos.every(u => !/googleapis/.test(u)));
});
prueba('osm.js: nunca inventa (sin nombre ni id no hay sugerencia; sin extratags, web y tel null)', () => {
  assert.deepEqual(OSM.sugerenciasOsm([{ osm_type: 'node', display_name: 'X' }, { osm_type: 'foo', osm_id: 1, name: 'Y' }, null]), []);
  const f = OSM.fichaOsm({ osm_type: 'way', osm_id: 5, lat: 'x', lon: '12', display_name: 'Z' }); assert.deepEqual([f.lat, f.lng, f.web, f.tel, f.nombre], [null, 12, null, null, 'Z']);
  assert.equal(OSM.urlFicha('ChIJabc'), null); assert.equal(OSM.primerLugarOsm([NOM[2]]), null);
});

// ---- 2. rutas → línea recta, la fórmula de web/motor/tiempos.js ----
const P = (lat, lng) => ({ waypoint: { location: { latLng: { latitude: lat, longitude: lng } } } });
prueba('rutas sin llave: 200 {estimado:true, fuente:"linea_recta", min} con la MISMA fórmula que tiempos.js (×1.3, 4.5 km/h); sin coordenadas, null', async () => {
  const { llamar } = await cargarFuncion('rutas', { env: SIN, sb: sbSesion() });
  const o = [P(41.8986, 12.4769), { waypoint: { placeId: 'ChIJabcdefghijk' } }], d = [P(41.9009, 12.4833), P(41.8902, 12.4922)];
  const r = await llamar('https://p/rutas/matriz', { ...SESION, body: JSON.stringify({ origins: o, destinations: d, travelMode: 'WALK' }) });
  assert.equal(r.status, 200); const j = await r.json();
  assert.equal(j.estimado, true); assert.equal(j.fuente, 'linea_recta'); assert.equal(j.min.length, 4);
  for (const e of j.min) {
    const a = o[e.originIndex].waypoint.location?.latLng, b = d[e.destinationIndex].waypoint.location.latLng;
    if (!a) { assert.equal(e.min, null, 'sin coordenadas no se inventa'); continue; }
    assert.equal(e.min, minutosCapa0({ lat: a.latitude, lng: a.longitude }, { lat: b.latitude, lng: b.longitude }, 'Roma'), 'coincide con la capa 0 del motor');
  }
  assert.equal((await llamar('https://p/rutas/matriz', { ...SESION, body: JSON.stringify({ origins: [], destinations: d, travelMode: 'WALK' }) })).status, 400);
  const sinSesion = await cargarFuncion('rutas', { env: SIN, sb: crearSb() }); assert.equal((await sinSesion.llamar('https://p/rutas/matriz', { method: 'POST', body: '{}' })).status, 401);
});

// ---- 3. concierge ----
for (const [nombre, env] of [['sin ninguna llave', SIN], ['con Places pero sin modelo', { ...SIN, GOOGLE_PLACES_KEY: 'g' }]])
  prueba('concierge ' + nombre + ': 200 {disponible:false, motivo:"sin_llave"}; no afirma nada ni toca las evidencias que ya existen', async () => {
    const sb = sbSesion(); const pedidos = [];
    const { llamar } = await cargarFuncion('concierge', { env, sb, anthropic: sinModelo });
    const r = await conFetch(async u => { pedidos.push(String(u)); return resp({}); }, () => llamar('https://p/concierge/evidencias', { ...SESION, body: JSON.stringify({ place_id: 'ChIJrestaurante1' }) }));
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { disponible: false, motivo: 'sin_llave' });
    assert.deepEqual(pedidos, []); assert.ok(!sb.rpcs.some(x => /evidencias/.test(x.nombre))); assert.ok(!sb.registros.some(x => x.tabla === 'evidencias' || x.op !== 'select'));
  });

// ---- 4. agente ----
for (const ruta of ['chat', 'ticket'])
  prueba('agente/' + ruta + ' sin llave: 200 {disponible:false, motivo:"sin_llave"} sin llamar al modelo', async () => {
    const { llamar } = await cargarFuncion('agente', { env: SIN, sb: sbSesion(), anthropic: sinModelo });
    const r = await llamar('https://p/agente/' + ruta, { ...SESION, body: JSON.stringify({ texto: 'hola', dia: 3, imagen: 'aGVsbG8=' }) });
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { disponible: false, motivo: 'sin_llave' });
  });
const sbReservas = () => { const lotes = []; const sb = sbSesion({ rpc: (nombre, a) => nombre === 'ingresar_reservas_verificado' ? (lotes.push(a), { data: { resultado: a.p_items.map(i => i.por_confirmar ? { guardada: false, por_confirmar: true, motivo: i.motivo } : { guardada: true, tabla: i.tabla }) }, error: null }) : undefined }); return { sb, lotes }; };
const CORREO = 'Gentile cliente, confermiamo la prenotazione per 2 persone il 4 maggio alle 20:30. Carta 4152313456789012. Codice ABC123.';
prueba('agente/correo sin llave: el correo va a «por confirmar» (sin_modelo) con su recorte enmascarado, y el script lo da por listo (200)', async () => {
  const c = sbReservas(); const { llamar } = await cargarFuncion('agente', { env: SIN, sb: c.sb, anthropic: sinModelo });
  const r = await llamar('https://p/agente/correo', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-55', texto: CORREO }) }); const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual([j.guardado, j.por_confirmar], [true, true]);
  const it = c.lotes[0].p_items[0]; assert.deepEqual([c.lotes[0].p_alcance, it.por_confirmar, it.motivo], ['agente', true, 'sin_modelo']);
  assert.ok(it.recorte.length <= 280 && /confermiamo/.test(it.recorte) && !/4152313456789012/.test(it.recorte), it.recorte); assert.ok(it.huella);
});

// ---- 5. ingest ----
prueba('ingest/reserva con {texto} sin llave: NO 500; un ítem «por confirmar» (sin_modelo) con recorte; el lote queda listo; la huella es estable', async () => {
  const huellas = [];
  for (let k = 0; k < 2; k++) {
    const c = sbReservas(); const { llamar } = await cargarFuncion('ingest', { env: SIN, sb: c.sb });
    const r = await conFetch(sinModelo, () => llamar('https://p/ingest/reserva', { method: 'POST', headers: AUT, body: JSON.stringify({ id: 'gmail-77', texto: 'Subject: Conferma\n' + CORREO }) }));
    const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual([j.guardado, j.por_confirmar], [true, 1]);
    const it = c.lotes[0].p_items; assert.equal(it.length, 1); assert.equal(it[0].motivo, 'sin_modelo'); assert.ok(it[0].recorte && !/4152313456789012/.test(it[0].recorte)); huellas.push(it[0].huella);
  }
  assert.equal(huellas[0], huellas[1], 'un reintento del mismo correo no duplica la bandeja');
});
prueba('ingest/compartir con imagen sin llave: no 500; se guarda la sugerencia sin leer la imagen y sin llamar al modelo', async () => {
  const sb = crearSb({ responder: r => r.op === 'insert' ? { error: null } : { data: [], error: null }, rpc: (nombre, a) => nombre === 'verificar_credencial' ? { data: a.p_secreto === S ? 'osv' : null, error: null } : { data: true, error: null } });
  const { llamar } = await cargarFuncion('ingest', { env: SIN, sb });
  const r = await conFetch(sinModelo, () => llamar('https://p/ingest/compartir', { method: 'POST', headers: AUT, body: JSON.stringify({ imagen: 'A'.repeat(120), ciudad: 'Roma' }) }));
  const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.sin_modelo, true);
  assert.ok(sb.registros.some(x => x.tabla === 'sugerencias' && x.op === 'insert'));
});

// ---- 6. vigía ----
prueba('vigía sin llave: carga, sigue con lo determinista (meteoalarm aplica) y noticias/páginas se omiten sin llamar al modelo ni fallar', async () => {
  const sb = crearSb({ responder: () => ({ data: [], error: null }), rpc: (n) => n === 'cuota_consumir' ? { data: true, error: null } : { data: { altas: 0 }, error: null } });
  const { llamar } = await cargarFuncion('vigia', { env: SIN, sb, anthropic: sinModelo });
  const atom = '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>x</title></feed>';
  const rss = '<rss><channel><title>x</title><item><title>Sciopero dei trasporti a Roma il 5 maggio</title><link>https://n/1</link><guid>g1</guid><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate><description>Sciopero</description></item></channel></rss>';
  const r = await conFetch(async u => resp(/meteoalarm/.test(String(u)) ? atom : /rss|xml/.test(String(u)) ? rss : '<html><body>Circolazione regolare sciopero</body></html>'), () => llamar('https://p/vigia?lectores=meteoalarm,noticias,paginas', { method: 'POST', headers: { authorization: 'Bearer llave-servicio' } }));
  const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(j.lectores.meteoalarm.ok, true, JSON.stringify(j));
  for (const l of ['noticias', 'paginas']) { assert.equal(j.lectores[l].ok, true, l + ' ' + JSON.stringify(j.lectores[l])); assert.equal(j.lectores[l].sin_modelo, true, l); }
});

await cola; terminado = true;
console.log(fallas.length ? `${fallas.length} FALLAS, ${n} ok` : 'ok ' + n);
if (fallas.length) process.exit(1);
