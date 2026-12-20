// Road to 9.0 · vuelta 6b (cierre de la segunda pasada del revisor de servidor). Sin modelos, sin red.
//  P2-N1  reabrir_slot deja volver a votar cuando el voto cae en un lugar cerrado (texto de la migración, reverso, generar_reverso; la conducta está en pgTAP 17 y la pantalla en el .py).
//  P3-N2  `reset insieme.repetir_bloque;` al final de r9_s_vuelta2b y cabeceras al día.
//  P3-N3  agente/index.ts: si el reintento por idioma lanza un error, se devuelve la primera respuesta (se ejecuta el trozo real de index.ts con un modelo simulado).
//  P3-N1 y N4  documentados en el comentario de su función.
// Correr: node scripts/prueba_p9_vuelta6b.mjs      (RAIZ=<otra copia> para compararla, p. ej. la base)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reintentarPorIdioma } from '../supabase/functions/agente/logica.js';

const RAIZ = process.env.RAIZ || decodeURIComponent(new URL('../', import.meta.url).pathname);
const leer = p => readFileSync(RAIZ + '/' + p, 'utf8');
let n = 0, f = 0;
const ok = async (nombre, fn) => { try { await fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 300)); } };
const U = leer('supabase/migraciones/2026-12-10_r9_u_votos.sql'), K = leer('supabase/migraciones/2026-12-10_r9_k_acuerdos_comer.sql'), S = leer('supabase/migraciones/2026-12-10_r9_s_vuelta2b.sql');
const M = leer('supabase/migraciones/2026-12-10_r9_m_seguridad_cuenta.sql'), IDX = leer('supabase/functions/agente/index.ts');
const sinComentarios = t => t.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');

console.log('P2-N1 · servidor');
await ok('P2-N1: r9_u redefine reabrir_slot antes del commit, con las dos firmas y los mismos permisos', () => {
  const i = U.lastIndexOf('create or replace function public.reabrir_slot(p_slot text, p_quiero boolean default true)'), c = U.lastIndexOf('commit;');
  assert.ok(i > 0 && c > i, 'reabrir_slot va antes del commit');
  const cuerpo = U.slice(i, c);
  assert.match(cuerpo, /private\.lugar_cerrado\(r ->> 'lugar_id', p_slot\)/); assert.match(cuerpo, /jsonb_array_elements_text\(r -> 'opciones'\)/);
  assert.match(cuerpo, /grant execute on function public\.reabrir_slot\(text, boolean\) to authenticated, service_role;/);
  assert.match(cuerpo, /revoke all on function public\.reabrir_slot\(text, boolean\) from public, anon;/);
});
// Integrador (revisión de servidor, P2-N5): el reverso de reabrir_slot es lo que generar_reverso.sql guardó de la base real; ni drop ni «correr ola3».
await ok('P2-N1: el reverso anotado restaura reabrir_slot tal como estaba en la base real (sin drop, sin correr ola3) y quita lugar_cerrado', () => {
  assert.match(U, /restaurar public\.reabrir_slot EXACTAMENTE como estaba en la base real/); assert.match(U, /generar_reverso\.sql/);
  assert.match(U, /NUNCA `drop function public\.reabrir_slot`/); assert.match(U, /NUNCA correr 2026-12-10_ola3_reabrir_ronda\.sql como reverso/);
  assert.doesNotMatch(U, /Si la base real no ten[ií]a reabrir_slot antes: drop function/); assert.match(U, /drop function if exists private\.lugar_cerrado\(text, text\);/);
});
await ok('P2-N1: generar_reverso.sql guarda también reabrir_slot de la base real', () => {
  assert.match(leer('scripts/auditoria/v49_semilla_fea/generar_reverso.sql'), /\('public','reabrir_slot'\)/);
});
await ok('P2-N1: schema.sql lo dice en su encabezado (no trae la función)', () => assert.match(leer('supabase/schema.sql'), /reabrir_slot que deja volver a votar/));

console.log('P3-N2 · variable de repetición');
await ok('P3-N2: r9_s_vuelta2b termina con `reset insieme.repetir_bloque;` después del commit', () => {
  const t = sinComentarios(S).trim(); assert.ok(t.endsWith('commit;\n\nreset insieme.repetir_bloque;'), t.slice(-80));
});
await ok('P3-N2: r9_k explica que `set local` no sirve y quién quita la variable', () => { assert.match(K, /set local/); assert.match(K, /reset insieme\.repetir_bloque/); });
await ok('P3-N2: schema.sql y la cabecera de s mencionan el reset', () => { assert.match(leer('supabase/schema.sql'), /reset insieme\.repetir_bloque/); assert.match(S, /vuelta6b \(P3-N2\)/); });

console.log('P3-N3 · agente, reintento que falla');
// El trozo real de index.ts: desde `if (await reintentarPorIdioma(` hasta antes de `const v = validarRespuesta`. Se le quitan solo los tipos de TypeScript.
const trozo = () => { const a = IDX.indexOf('if (await reintentarPorIdioma('), b = Math.max(IDX.indexOf('const v = validarRespuesta'), IDX.indexOf('const v = cerrarChat')); /* [r4b] el cierre se llama cerrarChat (validarRespuesta + mover/quitar) */ assert.ok(a > 0 && b > a, 'no se encontró el trozo'); return IDX.slice(a, b).replace(/\(e as any\)/g, '(e)').replace(/\(e as Error\)/g, '(e)'); };
const AF = Object.getPrototypeOf(async () => {}).constructor;
const correr = async (segunda) => {
  const llamadas = []; const pedir = async (...a) => { llamadas.push(a[0]); return segunda(); };
  const errores = []; const consola = { error: (...a) => errores.push(a.join(' ')) };
  const cuotas = []; const cuota = async () => { cuotas.push(1); return 'ok'; };
  const fn = new AF('r', 'pedir', 'encabezado', 'CHAT', 'SISTEMA_CHAT', 'rango', 'previos', 'idioma', 'texto', 'reintentarPorIdioma', 'cuota', 'sb', 'rol', 'console', 'esquema', 'sistema', trozo() + '\nreturn r;'); // [r4b] el reintento usa el mismo esquema y sistema que la primera llamada (variables esquema y sistema)
  const r = await fn({ respuesta: 'Tienes la cena a las 8 de la noche en Roma.', cambios: [] }, pedir, () => 'enc', 'CHAT', () => 'SIS', '', [], 'en', 'What do I have tonight, please?', reintentarPorIdioma, cuota, {}, 'osv', consola, 'CHAT', 'SIS');
  return { r, llamadas, errores, cuotas };
};
await ok('P3-N3: si el segundo llamado lanza un error, se devuelve la primera respuesta (no se propaga)', async () => {
  const x = await correr(async () => { throw Object.assign(new Error('modelo caído'), { status: 529 }); });
  assert.equal(x.r.respuesta, 'Tienes la cena a las 8 de la noche en Roma.'); assert.equal(x.llamadas.length, 1, 'sí se intentó el reintento'); assert.equal(x.cuotas.length, 1);
  // Integrador (revisión de servidor, P3-N8): el registro lleva nombre y estado del error, nunca su mensaje (puede citar la salida del modelo).
  assert.ok(x.errores.some(e => /agente_reintento_fallo/.test(e) && /529/.test(e)), 'queda registrado');
  assert.ok(!x.errores.some(e => /modelo caído/.test(e)), 'el registro no lleva el mensaje del error');
});
await ok('P3-N3: el registro del fallo no lleva el texto de la persona', async () => {
  const x = await correr(async () => { throw new Error('boom'); }); assert.ok(!x.errores.join('').includes('What do I have tonight, please?'));
});
await ok('P3-N3: control, si el reintento sale bien se usa la segunda respuesta', async () => {
  const x = await correr(async () => ({ respuesta: 'Open tonight: none.', cambios: [] })); assert.equal(x.r.respuesta, 'Open tonight: none.'); assert.equal(x.errores.length, 0);
});

console.log('P3-N1 y P3-N4 · documentados');
await ok('P3-N1: el comentario de revision_y_ventana dice la carrera y por qué no se cierra', () => assert.match(M, /LÍMITE CONOCIDO \(vuelta6b, P3-N1\)[\s\S]{0,700}sin 409/));
await ok('P3-N4: el comentario de lugar_cerrado dice que slots.d es el día del mes de inicio', () => assert.match(U, /vuelta6b \(P3-N4\)[\s\S]{0,400}día del mes de inicio del viaje/));

console.log(`\nok ${n}  fallas ${f}`);
process.exit(f ? 1 : 0);
