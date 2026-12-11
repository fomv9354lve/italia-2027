// Ola 1 · paquete 6 (integridad): lógica pura de la cola ante la edición simultánea (LED-004) y de los enlaces (LED-022/023).
// Correr: node scripts/prueba_ola1_integridad.mjs
import assert from 'node:assert/strict';
import { crearOutbox, almacenMemoria, normValor, igualValor, baseDe, fusionar } from '../web/offline/outbox.js';

let n = 0; const ok = (m) => { n++; console.log('  ✓', m); };
const reloj = () => ({ set: () => 1, clear: () => { } });

// «Servidor» en memoria con la semántica de PostgREST + private.sello: cada UPDATE sella `editado`; los filtros eq/is se cumplen o no hay fila.
function servidor(filas) {
  const T = structuredClone(filas); let tic = 0; const log = [];
  const sello = () => `2032-05-03T10:00:${String(++tic).padStart(2, '0')}.123456+00:00`;
  const cadena = (hacer) => { const fs = []; let uno = false, sel = false; const b = { eq(c, v) { fs.push([c, v]); return b; }, is(c, v) { fs.push([c, v]); return b; }, select() { sel = true; return b; }, maybeSingle() { uno = true; return b; }, then(ok, mal) { return Promise.resolve().then(() => hacer(fs, uno, sel)).then(ok, mal); } }; return b; };
  const coincide = (r, fs) => fs.every(([c, v]) => c === 'editado' ? Date.parse(r[c]) === Date.parse(v) : (r[c] ?? null) === v);
  const sb = { from: t => ({
    update: resto => cadena((fs, _u, sel) => { const xs = (T[t] || []).filter(r => coincide(r, fs)); xs.forEach(r => { Object.assign(r, resto, { editado: sello() }); }); log.push({ op: 'update', t, resto, fs }); return { data: sel ? structuredClone(xs) : null, error: null }; }),
    upsert: (f) => cadena((_fs, _u, sel) => { const r = { ...f, editado: sello() }; (T[t] ||= []).push(r); log.push({ op: 'upsert', t, f }); return { data: sel ? [structuredClone(r)] : null, error: null }; }),
    select: () => cadena((fs, uno) => { const xs = (T[t] || []).filter(r => coincide(r, fs)); log.push({ op: 'select', t, fs }); return { data: uno ? structuredClone(xs[0] ?? null) : structuredClone(xs), error: null }; }),
  }) };
  return { sb, T, log, otro: (t, id, cambios) => { const r = T[t].find(x => x.id === id); Object.assign(r, cambios, { editado: sello(), editado_por: 'lau' }); return structuredClone(r); } };
}
const cola = () => crearOutbox({ almacen: almacenMemoria(), enLinea: () => true, reloj: reloj(), azar: () => 0.5, dueno: 'u-teo' });
const FILA = { id: 'p1', d: 3, h: '15:00:00', txt: 'Museo', lugar: 'Centro', dur_min: 60, nota: null, alerta: null, borrado: null, editado: '2032-05-03T09:00:00.000001+00:00', editado_por: 'osv' };

console.log('Normalización de valores');
assert.ok(igualValor('15:20', '15:20:00') && igualValor('', null) && igualValor(undefined, null) && igualValor('12.50', 12.5)); ok('hora, vacío y número equivalentes');
assert.ok(igualValor('2032-05-03T10:00:00.123Z', '2032-05-03T10:00:00.123+00:00') && igualValor('2032-05-03T10:00:00.123Z', '2032-05-03 10:00:00.123+00')); ok('la misma marca de tiempo en tres formas');
assert.ok(!igualValor('15:20', '15:21') && !igualValor('a', 'b') && !igualValor(null, 'x')); ok('valores distintos siguen distintos');
assert.equal(normValor({ b: 1, a: 2 }), normValor({ a: 2, b: 1 })); ok('objetos con llaves en otro orden son iguales');

console.log('Base y fusión de tres vías');
{ const b = baseDe(FILA, { id: 'p1', h: '16:00', lugar: 'Centro' });
  assert.deepEqual(b, { editado: FILA.editado, campos: { h: '15:00:00', lugar: 'Centro' }, vivo: true }); ok('baseDe guarda editado, valores leídos y «vivo»');
  assert.equal(baseDe({ id: 'x' }, { id: 'x', h: 1 }), null); ok('sin editado no hay base (la cola manda como antes)');
  assert.equal(baseDe(FILA, { id: 'p1', borrado: null }).vivo, false); ok('restaurar (toca borrado) no exige que siga viva'); }
{ const base = baseDe(FILA, { h: '15:20', lugar: 'Centro', dur_min: 60 });
  const f = fusionar(base, { h: '15:20', lugar: 'Centro', dur_min: 60 }, { ...FILA, lugar: 'Duomo', dur_min: 120 });
  assert.deepEqual(f.enviar, { h: '15:20' }); assert.equal(f.choques.length, 0); ok('caso Fable: mi hora entra; lugar y minutos del otro se quedan'); }
{ const base = baseDe(FILA, { h: '15:20' }); const f = fusionar(base, { h: '15:20' }, { ...FILA, h: '18:00' });
  assert.deepEqual(f.choques, [{ campo: 'h', base: '15:00:00', mio: '15:20', suyo: '18:00' }]); ok('los dos cambiaron la hora: choque, nada se envía'); }
{ const f = fusionar(baseDe(FILA, { h: '16:00' }), { h: '16:00' }, { ...FILA, borrado: '2032-05-03T11:00:00Z' });
  assert.ok(f.borradoPorOtro); ok('el otro la quitó: se detecta'); }

console.log('Cola contra el servidor simulado');
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '15:20', lugar: 'Centro', dur_min: 60 }, null, { existe: true, base: baseDe(FILA, { h: 1, lugar: 1, dur_min: 1 }) });
  S.otro('plan', 'p1', { lugar: 'Duomo', dur_min: 120 });
  const r = await ob.vaciar(S.sb);
  const fin = S.T.plan[0];
  assert.equal(r.enviados, 1); assert.equal(fin.h, '15:20'); assert.equal(fin.lugar, 'Duomo'); assert.equal(fin.dur_min, 120); ok('MU-01: B cambia lugar y minutos, A la hora sin señal: sobreviven los tres');
  assert.deepEqual(S.log.filter(l => l.op === 'update').at(-1).resto, { h: '15:20' }); ok('la segunda escritura manda SOLO lo que A cambió'); }
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '15:20' }, null, { existe: true, base: baseDe(FILA, { h: 1 }) });
  await ob.encolar('plan', { id: 'p1', nota: 'A' }, null, { existe: true, base: baseDe(FILA, { nota: 1 }) });
  await ob.encolar('plan', { id: 'p2', txt: 'Otra' });
  S.otro('plan', 'p1', { h: '18:00' });
  const r = await ob.vaciar(S.sb);
  assert.equal(S.T.plan[0].h, '18:00'); ok('choque en la hora: no se escribe nada encima del otro');
  assert.equal(r.conflictos, 1); assert.equal((await ob.conflictos()).length, 1); assert.equal(await ob.pendientes(), 2); ok('queda un conflicto por decidir y cuenta como pendiente');
  assert.equal(S.T.plan[0].nota, null); ok('lo que sigue de la MISMA fila espera a la decisión (orden por fila)');
  assert.ok(S.T.plan.some(x => x.id === 'p2')); ok('lo de otras filas no se bloquea');
  const [c] = await ob.conflictos(); assert.equal(c.conflicto.tipo, 'campos'); assert.equal(c.conflicto.servidor.h, '18:00'); ok('el conflicto trae la fila del otro para enseñarla');
  await ob.resolverConflicto(c.cid, { id: 'p1', h: '15:20' }); const r2 = await ob.vaciar(S.sb);
  assert.equal(S.T.plan[0].h, '15:20'); assert.equal(S.T.plan[0].nota, 'A'); assert.equal(r2.conflictos, 0); assert.equal(await ob.pendientes(), 0); ok('elige «el mío»: entra la hora y luego la nota en orden'); }
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '15:20' }, null, { existe: true, base: baseDe(FILA, { h: 1 }) });
  S.otro('plan', 'p1', { h: '18:00' }); await ob.vaciar(S.sb); const [c] = await ob.conflictos();
  S.otro('plan', 'p1', { h: '19:00' }); // vuelve a cambiar mientras se decide
  await ob.resolverConflicto(c.cid, { id: 'p1', h: '15:20' }); await ob.vaciar(S.sb);
  assert.equal(S.T.plan[0].h, '19:00'); assert.equal((await ob.conflictos())[0].conflicto.servidor.h, '19:00'); ok('si cambió otra vez mientras se decidía, vuelve a preguntar (compara contra lo que se enseñó)');
  await ob.resolverConflicto((await ob.conflictos())[0].cid, null); assert.equal(await ob.pendientes(), 0); ok('elige «el suyo»: se descarta lo mío sin escribir'); }
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '16:00' }, null, { existe: true, base: baseDe(FILA, { h: 1 }) });
  S.otro('plan', 'p1', { borrado: '2032-05-03T11:00:00.000000+00:00' });
  await ob.vaciar(S.sb); const [c] = await ob.conflictos();
  assert.equal(c.conflicto.tipo, 'borrado'); assert.equal(S.T.plan[0].h, '15:00:00'); ok('MU-02: editar lo que el otro quitó no se guarda en silencio: conflicto «borrado»');
  await ob.resolverConflicto(c.cid, { id: 'p1', h: '16:00', borrado: null }); await ob.vaciar(S.sb);
  assert.equal(S.T.plan[0].borrado, null); assert.equal(S.T.plan[0].h, '16:00'); ok('«restaurar con mis cambios» la devuelve con la hora nueva'); }
{ const S = servidor({ plan: [{ ...FILA, borrado: '2032-05-03T11:00:00Z', editado: '2032-05-03T11:00:00Z' }] }); const ob = cola();
  const leida = S.T.plan[0];
  await ob.encolar('plan', { id: 'p1', h: '16:00' }, null, { existe: true, base: baseDe(leida, { h: 1 }) });
  await ob.vaciar(S.sb); assert.equal((await ob.conflictos())[0]?.conflicto.tipo, 'borrado'); assert.equal(S.T.plan[0].h, '15:00:00'); ok('aunque el `editado` coincida, una fila ya quitada no acepta la edición (filtro borrado is null)'); }
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '15:20' }, null, { existe: true, base: baseDe(FILA, { h: 1 }) });
  await ob.encolar('plan', { id: 'p1', nota: 'x' }, null, { existe: true, base: baseDe({ ...FILA, h: '15:20' }, { nota: 1 }) }); // segunda edición sin señal: misma lectura
  const r = await ob.vaciar(S.sb);
  assert.equal(r.enviados, 2); assert.equal(r.conflictos, 0); assert.equal(S.T.plan[0].h, '15:20'); assert.equal(S.T.plan[0].nota, 'x'); ok('dos ediciones propias seguidas sin señal: ningún choque falso consigo mismo'); }
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '15:20' }, null, { existe: true }); // entrada vieja (v44) sin base
  S.otro('plan', 'p1', { h: '18:00' }); await ob.vaciar(S.sb);
  assert.equal(S.T.plan[0].h, '15:20'); ok('entradas de colas viejas sin base se mandan como antes (compatibilidad)'); }
{ const S = servidor({ plan: [] }); const ob = cola();
  const env = []; const ob2 = crearOutbox({ almacen: almacenMemoria(), enLinea: () => true, reloj: reloj(), dueno: 'u', alEnviar: (e, d) => env.push(d) });
  await ob2.encolar('plan', { txt: 'Nuevo' }, null, { devolver: true }); await ob2.vaciar(S.sb);
  assert.ok(env[0]?.[0]?.editado); ok('al crear se pide la fila guardada: trae el `editado` del servidor para la siguiente edición'); }
{ const S = servidor({ plan: [{ ...FILA }] }); const ob = cola();
  await ob.encolar('plan', { id: 'p1', h: '15:20' }, null, { existe: true, base: baseDe(FILA, { h: 1 }) });
  const e = (await ob.lista())[0]; assert.equal(e.base.editado, FILA.editado); ok('la cola sin señal guarda el `editado` leído al editar'); }

console.log('Pruebas que no pueden fallar (LED-117) y manifiesto (LED-116)');
{ const fs = await import('node:fs'); const dir = new URL('./', import.meta.url);
  const malas = fs.readdirSync(dir).filter(f => /\.(py|mjs)$/.test(f) && f !== 'prueba_ola1_integridad.mjs').filter(f => /\bor True\b|\|\|\s*true\s*\)\s*;?\s*$/m.test(fs.readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(malas, []); ok('ninguna prueba de scripts/ tiene una aserción «or True» que nunca falle');
  const man = JSON.parse(fs.readFileSync(new URL('../web/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal('share_target' in man, false); ok('el manifiesto no anuncia «Compartir → Insieme» sin quién lo atienda'); }

console.log(`\n${n} pruebas, 0 fallas`);
