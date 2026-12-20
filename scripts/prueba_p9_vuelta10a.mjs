// Road to 9.0 · vuelta 10a (P3 de Day y Eat). Sin modelos, sin red. Texto de código y SQL; la conducta de servidor está en pgTAP 18 y la de pantalla en prueba_p9_vuelta10a.py.
//  D-S6  reabrir_slot: retirar la firma propia (p_quiero false) no pasa por las comprobaciones de resultado ni de votos enviados; la demo igual; el rechazo en inglés ya no es el genérico.
//  D-S7  Día usa la misma regla que Eat para «reserva cancelada» (una sola función, slotReservaCancelada).
//  D-N5/N6/N7/N8  funciones y CSS (ajustarFecha, acortarNombre, acomodarHoy, rules bajo 260 px).
// Correr: node scripts/prueba_p9_vuelta10a.mjs      (RAIZ=<otra copia> para compararla, p. ej. la base)
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const RAIZ = process.env.RAIZ || decodeURIComponent(new URL('../', import.meta.url).pathname);
const leer = p => readFileSync(RAIZ + '/' + p, 'utf8');
let n = 0, f = 0;
const ok = (nombre, fn) => { try { fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 300)); } };
const U = leer('supabase/migraciones/2026-12-10_r9_u_votos.sql'), A = leer('web/app.js'), C3 = leer('web/ola3_navegacion.css'), C4 = leer('web/r9_vuelta4a.css');
const i = U.lastIndexOf('create or replace function public.reabrir_slot(p_slot text, p_quiero boolean default true)'), c = U.lastIndexOf('commit;');
const F = U.slice(i, c);

console.log('D-S6 · servidor');
ok('D-S6: en reabrir_slot, la comprobación del resultado solo aplica con p_quiero true', () => {
  assert.match(F, /if coalesce\(p_quiero, false\) and \(\(r ->> 'tipo' = 'elegida'/);
  assert.match(F, /raise exception 'El voto ya da un resultado: hay que decidirlo'/);
});
ok('D-S6: y la de «los dos votos enviados» también (retirar la firma propia se puede SIEMPRE)', () => assert.match(F, /if coalesce\(p_quiero, false\) and \(select count\(distinct rol\) from public\.votos_enviados/));
ok('D-S6: nada más cambió: mismas firmas, mismos permisos, misma ronda nueva con las dos firmas', () => {
  assert.match(F, /insert into public\.aprobaciones \(objeto, objeto_id, rol, ronda\) values \('reabrir', p_slot, v_rol, s\.ronda\) on conflict do nothing;/);
  assert.match(F, /delete from public\.aprobaciones where objeto = 'reabrir' and objeto_id = p_slot and rol = v_rol and ronda = s\.ronda;/);
  assert.match(F, /if coalesce\(p_quiero, false\) and v_osv and v_lau then/);
  assert.match(F, /grant execute on function public\.reabrir_slot\(text, boolean\) to authenticated, service_role;/);
  assert.match(F, /revoke all on function public\.reabrir_slot\(text, boolean\) from public, anon;/);
  assert.match(F, /elsif s\.estado not in \('elegido', 'reservado'\) then/);
});
ok('D-S6: los comentarios de cabecera del reverso siguen tal cual', () => {
  assert.match(U, /NUNCA `drop function public\.reabrir_slot`/); assert.match(U, /NUNCA correr 2026-12-10_ola3_reabrir_ronda\.sql como reverso/);
  assert.match(U, /restaurar public\.reabrir_slot EXACTAMENTE como estaba en la base real/); assert.match(U, /drop function if exists private\.lugar_cerrado\(text, text\);/);
});
ok('D-S6: hay pgTAP 18 con los casos nuevos y los 31 de 17 siguen', () => {
  assert.ok(existsSync(RAIZ + '/supabase/tests/database/18_r9_vuelta10a.sql'), 'falta 18_r9_vuelta10a.sql');
  assert.match(leer('supabase/tests/database/18_r9_vuelta10a.sql'), /select plan\(20\);/); assert.match(leer('supabase/tests/database/17_r9_vuelta6b.sql'), /select plan\(31\);/);
});

console.log('D-S6 · cliente y demo');
ok('D-S6: la RPC simulada no revisa el resultado ni los envíos al retirar la firma (p_quiero false)', () => {
  const k = A.indexOf('reabrir_slot: ({ p_slot, p_quiero }) => {'), fin = A.indexOf('reservar_slot: ({ p_slot', k), cuerpo = A.slice(k, fin);
  assert.match(cuerpo, /s\.estado === 'abierto' && p_quiero !== false/); assert.match(cuerpo, /s\.estado !== 'abierto' && !\['elegido', 'reservado'\]/);
});
ok('D-S6: el rechazo de reabrir_slot tiene su frase en inglés y en español (no el genérico)', () => {
  assert.match(A, /const RECHAZO_REABRIR = \[/); assert.match(A, /That vote already gives a result you can decide\./); assert.match(A, /Both of you need to send your vote before voting again\./);
  assert.match(A, /function textoRechazo\(m, code\) \{ const x = RECHAZO_REABRIR\.find/);
});

console.log('D-S7 · Día y Eat con una sola regla');
ok('D-S7: slotReservaCancelada es la única definición y la usan Eat (tarjeta) y Día (fila derivada)', () => {
  assert.equal((A.match(/function slotReservaCancelada\(/g) || []).length, 1);
  assert.match(A, /const resCancelada = slotReservaCancelada\(s, cands\);/);
  assert.match(A, /\.\.\.\(slotReservaCancelada\(s, E\.candidatas\.filter\(c => c\.slot_id === s\.id\)\) \? \{ cancelada: true \} : \{\}\)/);
  assert.equal((A.match(/conf === 'cancelada'/g) || []).length >= 2, true);
});

console.log('D-N5 · aviso compacto de encime');
ok('D-N5: el aviso del día dice «para ti» a quien mira, y acorta los nombres (acortarNombre) con el completo en aria-label', () => {
  assert.match(A, /function acortarNombre\(/); assert.match(A, /function ajustarAvisos\(/);
  assert.match(A, /tr\('you', 'ti'\)|'for you'|`for you`/); assert.match(A, /setAttribute\('aria-label'/);
});
ok('D-N5: el aviso compacto tiene aire vertical y alto de unos 48 px', () => assert.match(C4, /#cab-dia \.avisos\.compacto \.aviso \{ min-height: 48px; padding-top: 2px; padding-bottom: 2px; \}/));

console.log('D-N6/N8 · fecha de la portada');
ok('D-N6: ajustarFecha pone la abreviatura propia del día (nunca puntos suspensivos a media palabra) y corre al pintar, con las fuentes y al girar', () => {
  assert.match(A, /function ajustarFecha\(\)/); assert.match(A, /const encajarDia = \(\) => \{ encajarCabecera\(true\); ajustarFecha\(\)/);
  assert.match(A, /encajarCabecera\(false\); ajustarFecha\(\);/);
});
ok('D-N8: bajo 260 px la placa de la fecha va a ancho completo (sin calc(100% - 150px)) y «Editar» no se encima con el título', () => {
  const k = C3.indexOf('vuelta10a (D-N8)'); assert.ok(k > 0); const b = C3.slice(k);
  assert.match(b, /@media \(max-width:259px\)/); assert.match(b, /max-width:calc\(100% - 8px\)/); assert.doesNotMatch(b, /100% - 150px/); assert.match(b, /\.paso-cab button\.editar\{margin:0 0 0 auto\}/);
});

console.log('D-N7 · botón «Hoy»');
ok('D-N7: acomodarHoy busca un sitio libre (arriba, al otro lado, bajo la barra de días) en vez de quedarse encima de un control', () => {
  const k = A.indexOf('function acomodarHoy()'), fin = A.indexOf('let HOY_T = 0;'), cuerpo = A.slice(k, fin);
  assert.doesNotMatch(cuerpo, /no hay lugar sano arriba: se queda en su sitio/); assert.match(cuerpo, /\[otro, sano\], \[r\.left, piso\], \[otro, piso\]/); assert.match(cuerpo, /otro = r\.left < innerWidth \/ 2/); assert.match(cuerpo, /main \[role=button\], main \[tabindex="0"\]/); assert.match(cuerpo, /\.dias/); assert.doesNotMatch(cuerpo, /#fab/); /* v53: el flotante ya no existe */
});

console.log(`ok ${n}  fallas ${f}`);
process.exit(f ? 1 : 0);
