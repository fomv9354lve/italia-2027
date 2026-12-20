import assert from 'node:assert/strict';
import { crearOutbox, almacenMemoria, almacenIDB, esErrorDeRed, esperaMs, textoPendientes } from '../web/offline/outbox.js';
let n = 0; const ok = () => { n++; };
const reloj = () => { const q = []; return { q, set: (f, ms) => (q.push({ f, ms }), q.length), clear: () => { } }; };
const falsoSb = (guion) => { const log = []; return { log, from: tabla => ({
  upsert: (fila, o) => ({ then: (r) => r(guion({ op: 'upsert', tabla, fila, o })) }),
  update: (resto) => ({ eq: (c, v) => ({ then: (r) => r(guion({ op: 'update', tabla, resto, id: v })) }) }) }) }; };
const mk = (sbRes, extra = {}) => { const log = []; const sb = { from: tabla => ({
  upsert: (fila, o) => { log.push({ op: 'upsert', tabla, fila, o }); return Promise.resolve(sbRes(log.at(-1))); },
  update: resto => ({ eq: (c, v) => { log.push({ op: 'update', tabla, resto, id: v }); return Promise.resolve(sbRes(log.at(-1))); } }) }) };
  return { sb, log, ob: crearOutbox({ almacen: almacenMemoria(), enLinea: () => true, reloj: reloj(), azar: () => 0.5, ...extra }) }; };

// 1. FIFO, uuid de cliente, contador
{ const { sb, log, ob } = mk(() => ({ error: null }));
  const a = await ob.encolar('gastos', { monto: 5 }); const b = await ob.encolar('lugares', { id: 'x1', nombre: 'A' }); await ob.encolar('gastos', { monto: 7 });
  assert.match(a.fila.id, /^[0-9a-f-]{36}$/); ok();
  assert.equal(await ob.pendientes(), 3); ok();
  const r = await ob.vaciar(sb); assert.equal(r.enviados, 3); assert.equal(await ob.pendientes(), 0); ok();
  assert.deepEqual(log.map(l => l.tabla), ['gastos', 'lugares', 'gastos']); ok();
  assert.equal(log[0].fila.id, a.fila.id); assert.equal(log[0].o.onConflict, 'id'); ok(); }
// 2. update parcial y onConflict
{ const { sb, log, ob } = mk(() => ({ error: null }));
  await ob.encolar('lugares', { id: 'x1', borrado: 'hoy' }, null, { existe: true }); await ob.encolar('votos', { slot_id: 1, rol: 'osv', v: 1 }, 'slot_id,rol');
  await ob.vaciar(sb); assert.deepEqual(log[0], { op: 'update', tabla: 'lugares', resto: { borrado: 'hoy' }, id: 'x1' }); ok();
  assert.equal(log[1].o.onConflict, 'slot_id,rol'); assert.equal(log[1].fila.id, undefined); ok(); }
// 3. error de red: se detiene, conserva orden, reintenta con espera exponencial y no duplica
{ let falla = true; const rl = reloj(); const { sb, log, ob } = mk(() => falla ? { error: { message: 'TypeError: Failed to fetch' } } : { error: null }, { reloj: rl });
  await ob.encolar('gastos', { monto: 1 }); await ob.encolar('gastos', { monto: 2 });
  let r = await ob.vaciar(sb); assert.equal(r.detenido, true); assert.equal(await ob.pendientes(), 2); assert.equal(rl.q.length, 1); ok();
  assert.equal(log.length, 1); ok(); // no sigue tras el fallo: conserva orden
  const id1 = log[0].fila.id; falla = false; await rl.q[0].f(); await new Promise(s => setTimeout(s, 5));
  assert.equal(await ob.pendientes(), 0); assert.equal(log[1].fila.id, id1); ok(); // mismo id al reintentar
  assert.equal(log.filter(l => l.fila.monto === 1).length, 2); ok(); }
// 4. error permanente no bloquea
{ const { sb, log, ob } = mk(l => l.fila.monto === 1 ? { error: { code: '23502', message: 'not null' } } : { error: null });
  await ob.encolar('gastos', { monto: 1 }); await ob.encolar('gastos', { monto: 2 });
  const r = await ob.vaciar(sb); assert.equal(r.fallidos, 1); assert.equal(r.enviados, 1); assert.equal((await ob.fallidos()).length, 1); assert.equal(await ob.pendientes(), 0); ok();
  await ob.descartarFallidos(); assert.equal((await ob.fallidos()).length, 0); ok(); }
// 5. sin señal: v53 (OFF-04) navigator.onLine ya no bloquea: se intenta igual y el fallo de red deja la entrada en cola;
//    iniciar escucha online y visibilitychange (antes esta prueba exigía «no llama a sb» con onLine=false: era el defecto OFF-04).
{ let en = false; const { sb, log, ob } = mk(() => en ? { error: null } : { error: { message: 'TypeError: Failed to fetch' } }, { enLinea: () => en });
  const h = {}; const ev = { addEventListener: (k, f) => h[k] = f, removeEventListener: (k) => delete h[k] };
  const doc = { ...ev, visibilityState: 'hidden', addEventListener: (k, f) => h['d' + k] = f, removeEventListener: () => { } };
  await ob.encolar('gastos', { monto: 1 }); const quitar = ob.iniciar(sb, ev, doc); await new Promise(s => setTimeout(s, 5));
  assert.equal(log.length, 1); assert.equal(await ob.pendientes(), 1); assert.equal(ob.motivo(), 'red'); ok(); en = true; h.online(); await new Promise(s => setTimeout(s, 5)); assert.equal(log.length, 2); assert.equal(await ob.pendientes(), 0); assert.equal(ob.motivo(), null); ok();
  await ob.encolar('gastos', { monto: 2 }); doc.visibilityState = 'visible'; h.dvisibilitychange(); await new Promise(s => setTimeout(s, 5)); assert.equal(log.length, 3); ok(); quitar(); assert.equal(h.online, undefined); ok(); }
// 6. suscripción, textos, espera, clasificador
{ const { ob } = mk(() => ({ error: null })); const vistos = []; ob.suscribir(v => vistos.push(v)); await ob.encolar('a', { x: 1 }); await new Promise(s => setTimeout(s, 5));
  assert.equal(vistos.at(-1), 1); ok(); }
assert.equal(textoPendientes(3), '3 cambios por enviar'); assert.equal(textoPendientes(1), '1 cambio por enviar'); assert.equal(textoPendientes(0), ''); assert.equal(textoPendientes(2, 'en'), '2 changes to send'); ok();
assert.ok(esperaMs(0, 2000, 60000, () => .5) === 2000 && esperaMs(10, 2000, 60000, () => .5) === 60000 && esperaMs(2, 2000, 60000, () => .5) === 8000); ok();
assert.ok(esErrorDeRed({ status: 503 }) && esErrorDeRed({ message: 'Failed to fetch' }) && !esErrorDeRed({ code: '42501', message: 'rls' }) && !esErrorDeRed({ status: 400 })); ok();
// 8. integración con la app: borrar con llave compuesta, sesión por renovar, lista, vueltas extra y aviso al enviar
{ const log = []; const sb = { from: tabla => ({ upsert: () => Promise.resolve({ error: null }), update: () => ({ eq: () => Promise.resolve({ error: null }) }),
    delete: () => ({ match: m => { log.push({ op: 'delete', tabla, m }); return Promise.resolve({ error: null }); } }) }) };
  const enviados = []; const ob = crearOutbox({ almacen: almacenMemoria(), enLinea: () => true, reloj: reloj(), alEnviar: e => enviados.push(e.modo) });
  const r = await ob.encolar('votos', { slot_id: 's1', lugar_id: 'a', rol: 'lau' }, null, { borrar: true });
  assert.equal(r.fila.id, undefined); ok(); // un borrado no inventa id
  assert.equal((await ob.lista())[0].modo, 'delete'); assert.equal((await ob.lista()).length, 1); ok();
  await ob.vaciar(sb); assert.deepEqual(log[0], { op: 'delete', tabla: 'votos', m: { slot_id: 's1', lugar_id: 'a', rol: 'lau' } }); ok();
  assert.deepEqual(enviados, ['delete']); ok(); } // alEnviar de la fábrica se llama aunque vaciar() no lo reciba
{ // JWT vencido o 401: se reintenta (supabase-js renueva la sesión), no se manda a «fallidos»
  let n401 = 2; const { sb, ob } = mk(() => n401-- > 0 ? { error: { code: 'PGRST301', message: 'JWT expired' } } : { error: null });
  await ob.encolar('gastos', { monto: 1 }); let r = await ob.vaciar(sb);
  assert.equal(r.detenido, true); assert.equal((await ob.fallidos()).length, 0); assert.equal(await ob.pendientes(), 1); ok();
  r = await ob.vaciar(sb); r = await ob.vaciar(sb); assert.equal(await ob.pendientes(), 0); ok();
  assert.ok(esErrorDeRed({ status: 401 }) && esErrorDeRed({ code: 'PGRST303', message: 'x' }) && esErrorDeRed({ message: 'JWT expired' })); ok();
  assert.ok(!esErrorDeRed({ code: '42501', message: 'new row violates row-level security policy' })); ok(); }
{ // algo que entra mientras se envía sale en la misma vaciada (antes quedaba esperando al siguiente evento)
  let ob2; const log = []; const sb = { from: tabla => ({ upsert: fila => { log.push(fila.n); if (fila.n === 1) ob2.encolar('t', { n: 2 }); return Promise.resolve({ error: null }); } }) };
  ob2 = crearOutbox({ almacen: almacenMemoria(), enLinea: () => true, reloj: reloj() }); await ob2.encolar('t', { n: 1 });
  await ob2.vaciar(sb); assert.deepEqual(log, [1, 2]); assert.equal(await ob2.pendientes(), 0); ok(); }
{ // un fallo de fetch con la red «conectada» deja la cola intacta y programa reintento (no depende de navigator.onLine)
  const rl = reloj(); const { sb, ob } = mk(() => ({ error: { message: 'TypeError: Failed to fetch' } }), { reloj: rl });
  await ob.encolar('gastos', { monto: 9 }); const r = await ob.vaciar(sb); assert.equal(r.detenido, true); assert.equal(r.pendientes, 1); assert.equal(rl.q.length, 1); ok(); }
// 7. IndexedDB real (fake-indexeddb) si está disponible
try { await import(process.env.FAKE_IDB || 'fake-indexeddb/auto'); const indexedDB = globalThis.indexedDB; assert.ok(indexedDB);
  const ob = crearOutbox({ almacen: almacenIDB(indexedDB, 'prueba'), enLinea: () => true, reloj: reloj() }); const log = [];
  const sb = { from: t => ({ upsert: f => (log.push(f), Promise.resolve({ error: null })) }) };
  await ob.encolar('t', { a: 1 }); await ob.encolar('t', { a: 2 }); assert.equal(await ob.pendientes(), 2); await ob.vaciar(sb);
  assert.deepEqual(log.map(f => f.a), [1, 2]); assert.equal(await ob.pendientes(), 0); ok(); console.log('(IndexedDB simulado: probado)');
} catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; console.log('(fake-indexeddb no disponible: IDB sin probar)'); }
console.log('ok ' + n);
