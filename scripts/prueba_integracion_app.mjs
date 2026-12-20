// Guardias de la integración (9-dic): sin señal, seguridad y votos. Revisan el código fuente de la app; las de comportamiento
// están en prueba_auditoria_app.py y prueba_arranque_app.py. Cada una falla si se deshace el arreglo correspondiente.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const leer = r => readFileSync(resolve(raiz, r), 'utf8');
const app = leer('web/app.js'), html = leer('web/index.html'), sw = leer('web/sw.js'), sql = leer('supabase/schema.sql');
let n = 0; const ok = (nombre, f) => { try { f(); n++; } catch (e) { console.error('✗ ' + nombre + '\n  ' + e.message.split('\n')[0]); process.exitCode = 1; } };

ok('sin señal: app.js importa el módulo de Supabase y la cola desde archivos propios, no de un CDN', () => {
  assert.match(app, /from '\.\/vendor\/supabase-js\.mjs'/); assert.match(app, /from '\.\/offline\/outbox\.js'/);
  assert.doesNotMatch(app, /esm\.sh|unpkg\.com|jsdelivr|cdnjs/);
});
ok('sin señal: index.html carga MapLibre de web/vendor con versión fija (sin CDN) y los archivos existen', () => {
  // v53 (UX-05): MapLibre ya no va en index.html (se baja al llegar al mapa); lo pide app.js, también de web/vendor con versión fija.
  assert.doesNotMatch(html, /esm\.sh|unpkg\.com|jsdelivr|cdnjs/); assert.doesNotMatch(app, /esm\.sh|unpkg\.com|jsdelivr|cdnjs/); assert.match(app, /'vendor\/maplibre-gl-4\.7\.1\.js'/); assert.match(app, /'vendor\/maplibre-gl-4\.7\.1\.css'/);
  for (const f of ['maplibre-gl-4.7.1.js', 'maplibre-gl-4.7.1.css', 'supabase-js.mjs']) assert.ok(existsSync(resolve(raiz, 'web/vendor', f)) && readFileSync(resolve(raiz, 'web/vendor', f)).length > 5000, f);
  assert.match(app, /if \(!window\.maplibregl\) return vigilarMapa\(\);/); // el mapa es opcional si no cargó (v53: y se pide cuando está por verse)
});
ok('sin señal: el módulo local de Supabase exporta createClient', async () => {});
{ const m = await import(pathToFileURL(resolve(raiz, 'web/vendor/supabase-js.mjs')).href); assert.equal(typeof m.createClient, 'function'); n++; }
ok('sin señal: sw.js subió de versión (> v36) y precachea vendor, cola y todo lo que existe', () => {
  const v = +sw.match(/const V = 'it27-v(\d+)'/)[1]; assert.ok(v >= 37, 'versión ' + v);
  const base = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]).filter(f => f && !f.endsWith('/'));
  for (const f of ['vendor/supabase-js.mjs', 'offline/outbox.js', 'vendor/maplibre-gl-4.7.1.js', 'vendor/maplibre-gl-4.7.1.css', 'reglas.js', 'app.js']) assert.ok(base.includes(f), 'falta ' + f);
  for (const f of base) assert.ok(existsSync(resolve(raiz, 'web', f)), 'no existe ' + f);
});
ok('sin señal: escribe() encola siempre; el error de fetch cuenta como sin señal; el formulario espera antes de cerrar', () => {
  assert.match(app, /OUTBOX\.encolar\(tabla, fila/); assert.match(app, /async function terminar\(/); assert.match(app, /RED_CAIDA/);
  assert.match(app, /g\.onclick = async e => \{[\s\S]*await alGuardar\(/); // dialogo(): await antes de cerrar
  assert.doesNotMatch(app, /escribe\('pagos', \{[^\n]*\}\); toast\(tr\('Payment saved/); // el éxito ya no se anuncia antes de la confirmación
});
ok('sin señal: el arranque separa error de red de «no estás en la lista» y no guarda tablas vacías', () => {
  assert.match(app, /if \(esErrorDeRed\(error\)\)/); assert.match(app, /Array\.isArray\(r\.data\)/); assert.match(app, /CARGADAS\.add/);
  assert.doesNotMatch(app, /localStorage\.it27yo|localStorage\.it27\s*=/); // ni identidad ni copia sin dueño
  assert.match(app, /c\.email !== email/); // la copia es de una identidad
});
ok('seguridad: miembros se lee por columnas y las credenciales por rpc(mis_credenciales), solo en memoria', () => {
  assert.doesNotMatch(app, /from\('miembros'\)\.select\('\*'\)/); assert.match(app, /COLS_MIEMBRO = 'email,rol,nombre,user_id,creado'/); assert.match(app, /rpc\('mis_credenciales'\)/); assert.doesNotMatch(app, /rpc\('mi_token'\)/); // 9-dic: mi_token se cambió por credenciales (codex_sql)
  assert.doesNotMatch(app, /localStorage[^;\n]*(TOKEN|token_ingesta)/); assert.doesNotMatch(app, /localStorage[^;\n]*CRED/);
});
ok('seguridad: el .ics no entrega el token de escritura (queda pendiente de servidor)', () => { assert.doesNotMatch(app, /ingest\/calendario\?t=/); });
ok('seguridad: ningún id ni hora de la base va sin escapar a un atributo o a una plantilla', () => {
  const malos = [...app.matchAll(/(data-[a-z0-9-]+|value|href)="\$\{(?!esc\()([^}]*)\}"/g)].map(m => m[0]).filter(x => /\.(id|lugar_id|slot_id|h|reserva_hora)\}"/.test(x));
  assert.deepEqual(malos, []);
  const html_ = app.replace(/\.setText\(`[^`]*`\)/g, ''); // setText escribe texto, no HTML
  for (const raro of ['${prox.h}', '${s.h ||', '${r.h}', '${p.h}', '${ht.h}', '${s.reserva_hora']) assert.ok(!html_.includes(raro), 'sin escapar: ' + raro);
  assert.match(app, /const urlHttp = /); assert.doesNotMatch(app, /href="\$\{esc\((l\.fuente|e\.fuente|f\.web|reservaUrl)\)\}"/);
});
ok('votos: cambio() identifica por la llave compuesta (slot_id, lugar_id, rol), no por rol', () => {
  assert.match(app, /votos: \['slot_id', 'lugar_id', 'rol'(, 'ronda')?\]/); // 9-dic: la llave suma la ronda (codex_sql A3) assert.doesNotMatch(app, /r\.id \?\? r\.rol/);
  assert.match(app, /async function recargarVotos\(/); assert.match(app, /recargarVotos\(fila\.slot_id\)/);
});
ok('votos: letreros y resultado salen de lo que se puede ver (votosVisibles / resultadoSellado), y hay botón «Enviar mi voto»', () => {
  assert.match(app, /votosVisibles\(VOT\(\), s\.id, YO, ENV\(\)\)/); assert.match(app, /const VOT = \(\) => deRondaVigente\(E\.votos, E\.slots\)/); // 9-dic: votos solo de la ronda vigente (codex_sql A3) assert.match(app, /resultadoSellado\(/); assert.match(app, /data-acc="enviar"/);
  assert.match(app, /puedeCambiarVoto\(ENV\(\), slot, YO\)/); assert.match(app, /quienVoto\(/); assert.match(app, /letreroResultado\(/);
});
ok('servidor: el SQL nuevo va al final de schema.sql (votos_enviados, candado tras enviar) y no repite los arreglos de privacidad ya aplicados', () => {
  const i = sql.indexOf('create table if not exists votos_enviados'); assert.ok(i > sql.indexOf('Arreglos de privacidad de la revisión de Codex'));
  for (const k of ['voto_no_tras_enviar', 'leer_sellado', 'enviar_exige_voto']) assert.ok(sql.indexOf(k, i) > i, k);
  assert.equal((sql.match(/create or replace function mi_token\(\)/g) || []).length, 1);
  assert.equal((sql.match(/grant select \(email, rol, nombre, user_id, creado\) on miembros/g) || []).length, 1);
});
console.log('ok ' + n + ' guardias');
