#!/usr/bin/env node
// Prueba de la migración contra Supabase LOCAL (Docker). Nunca toca la base remota.
// Requiere: SUPABASE_SERVICE_ROLE_KEY y SUPABASE_ANON_KEY del Supabase local (npx supabase status -o env).
// Hace: doble carga con migrar_portal.mjs, cuenta filas (cero duplicados la segunda vez), cobertura días 3-18,
// y lectura con dos cuentas de prueba (osv y lau) según las políticas. Limpia lo que crea.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = (process.env.SUPABASE_URL || 'http://127.0.0.1:54321').replace(/\/$/, '');
const SK = process.env.SUPABASE_SERVICE_ROLE_KEY, AK = process.env.SUPABASE_ANON_KEY;
if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(URL_)) { console.error('Solo local.'); process.exit(2); }
if (!SK || !AK) { console.error('Faltan SUPABASE_SERVICE_ROLE_KEY y SUPABASE_ANON_KEY.'); process.exit(2); }
const MIGRAR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrar_portal.mjs');

let ok = 0, mal = 0;
const check = (c, m, extra = '') => { if (c) ok++; else mal++; console.log(`${c ? 'ok  ' : 'FALLA'} ${m}${extra ? ' · ' + extra : ''}`); };
const rest = async (tabla, { key = SK, token, query = '', method = 'GET', body, count = false, prefer } = {}) => {
  const h = { apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json' };
  if (count) h.Prefer = 'count=exact'; if (prefer) h.Prefer = prefer;
  const r = await fetch(`${URL_}/rest/v1/${tabla}${query ? '?' + query : ''}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch { /* vacío */ }
  const total = count ? Number((r.headers.get('content-range') || '').split('/')[1]) : null;
  return { status: r.status, j, total };
};
const n = async (tabla, query = '', opts = {}) => (await rest(tabla, { ...opts, query: query + '&select=*&limit=1', count: true })).total;
const TABLAS = ['lugares', 'evidencias', 'slots', 'candidatas', 'plan', 'tareas'];
const conteos = async () => Object.fromEntries(await Promise.all(TABLAS.map(async (t) => [t, await n(t)])));
const cargar = () => { const r = spawnSync('nice', ['-n', '15', 'node', MIGRAR, '--destino', 'local'], { env: process.env, encoding: 'utf8' }); return r.status === 0; };

// 1. doble carga
check(cargar(), 'carga 1 sin error');
const c1 = await conteos();
check(cargar(), 'carga 2 sin error');
const c2 = await conteos();
check(JSON.stringify(c1) === JSON.stringify(c2), 'segunda carga no duplica (conteos idénticos)', JSON.stringify(c2));
const idsPlan = (await rest('plan', { query: 'select=ingesta_clave&limit=1000' })).j.map((x) => x.ingesta_clave);
check(new Set(idsPlan).size === idsPlan.length && c2.plan === 62, 'plan: 62 claves únicas');
check(c2.tareas === 11, 'tareas: 11');
check(c2.lugares === 134, 'lugares: 134');
const ver = await n('lugares', 'fuente=neq.portal:sin_verificar');
const sin = await n('lugares', 'fuente=eq.portal:sin_verificar');
check(sin === 83 && ver === 51, 'lugares: 51 verificados + 83 sin verificar', `${ver}+${sin}`);
const trampa = await rest('lugares', { query: 'or=(id.eq.d08d,id.eq.d10a,nombre.ilike.*Sorbillo Lungomare*,nombre.ilike.*All\'Antico Vinaio*)&select=id' });
check(trampa.j.length === 0, 'TRAMPAS (Sorbillo Lungomare, All\'Antico Vinaio) no entraron');
check((await n('lugares', 'id=eq.il-latini')) === 1, 'Il Latini presente según comida verificada');
const peceras = await n('evidencias', 'campo=eq.alerta:pecera');
check(peceras === 51, 'evidencia de pecera (con base) en las 51 verificadas', String(peceras));
for (const campo of ['plato_osv', 'plato_lau', 'horario', 'aval', 'confianza']) check((await n('evidencias', `campo=eq.${campo}`)) >= 51 - 3, `evidencias ${campo} presentes`);
const rls = (await rest('evidencias', { query: 'select=id&fragmento=eq.&limit=1' })).j;
check(Array.isArray(rls) && rls.length === 0, 'ninguna evidencia con fragmento vacío');
const sinVer = await rest('lugares', { query: 'fuente=eq.portal:sin_verificar&select=para' });
check(sinVer.j.every((x) => ['osv', 'lau', 'juntos'].includes(x.para)), 'sin verificar con para osv/lau/juntos');

// slots: ninguno proviene de `ahora`; las opciones `ahora` siguen como lugares con evidencia
{
  const hist = Object.fromEntries((await rest('slots', { query: 'select=id&limit=1000' })).j.map((x) => [x.id, 1]));
  const f = JSON.parse(spawnSync('node', [MIGRAR, '--destino', 'local', '--json-filas'], { env: process.env, encoding: 'utf8' }).stdout);
  check(Object.keys(hist).length === f.slots.length && f.slots.every((i) => hist[i]), 'slots en base = slots esperados (ninguno viene de `ahora`)', String(f.slots.length));
  const ev = (await rest('evidencias', { query: 'campo=eq.confianza&select=valor&limit=1000' })).j;
  const ahora = ev.filter((e) => (e.valor.comidas || []).includes('ahora'));
  check(ahora.length > 0 && ahora.every((e) => Array.isArray(e.valor.dias_abierto_viaje)), 'lugares `ahora` con evidencia (comidas incluye ahora, dias_abierto_viaje)', String(ahora.length));
}
// 2. cobertura por día
const planDias = (await rest('plan', { query: 'select=d,quien&limit=1000' })).j;
const slotsC = (await rest('candidatas', { query: 'select=slot_id&limit=2000' })).j;
const slotsD = (await rest('slots', { query: 'select=id,d,momento&limit=1000' })).j;
const conCand = new Set(slotsC.map((x) => x.slot_id));
const faltaPlan = [], faltaComida = [];
for (let d = 3; d <= 18; d++) {
  if (!planDias.some((p) => p.d === d)) faltaPlan.push(d);
  if (!slotsD.some((s) => s.d === d && conCand.has(s.id) && ['comida', 'cena'].includes(s.momento))) faltaComida.push(d);
}
check(faltaPlan.length === 0, 'cada día 3-18 tiene plan', faltaPlan.join(','));
check(faltaComida.length === 0, 'cada día 3-18 tiene opciones de comida/cena', faltaComida.join(','));
check(planDias.some((p) => p.quien === 'osv') && planDias.some((p) => p.quien === 'lau') && planDias.some((p) => p.quien === 'ambos'), 'plan con los dos carriles (osv, lau) y ambos');

// 3. dos cuentas de prueba
const stamp = Date.now(); const clave = 'Prueba-' + stamp + '-x';
const cuentas = {};
for (const rol of ['osv', 'lau', 'ajeno']) {
  const email = `prueba-${rol}-${stamp}@example.test`;
  const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: clave, email_confirm: true }) });
  const u = await r.json(); cuentas[rol] = { email, id: u.id };
  if (rol !== 'ajeno') await rest('miembros', { method: 'POST', body: { email, rol, nombre: 'Prueba ' + rol }, prefer: 'return=minimal' });
  const t = await (await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: AK, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: clave }) })).json();
  cuentas[rol].token = t.access_token;
  if (rol !== 'ajeno') { const v = await rest('rpc/vincular_miembro', { key: AK, token: t.access_token, method: 'POST', body: {} }); cuentas[rol].vinculo = v.status < 300; }
}
check(cuentas.osv.vinculo && cuentas.lau.vinculo, 'vincular_miembro tras el primer login (osv y lau)');
check(Object.values(cuentas).every((c) => c.token), 'tres cuentas de prueba con sesión (osv, lau, ajeno)');
const lee = (rol, tabla, q = '') => rest(tabla, { key: AK, token: cuentas[rol].token, query: q + '&select=*&limit=1', count: true });
for (const rol of ['osv', 'lau']) {
  for (const t of ['plan', 'lugares', 'slots', 'candidatas', 'evidencias', 'tareas']) {
    const r = await lee(rol, t); check(r.status < 300 && r.total === c2[t], `${rol} lee ${t} completo (RLS: miembros)`, `${r.total}/${c2[t]}`);
  }
  const q = await lee(rol, 'plan', 'quien=in.(ambos,' + rol + ')');
  check(q.total > 0, `${rol} tiene su carril en el plan (quien=${rol} o ambos)`, String(q.total));
}
const aj = await lee('ajeno', 'plan'); check(aj.total === 0 || aj.status >= 400, 'cuenta ajena (no miembro) no lee plan', `status ${aj.status} total ${aj.total}`);
const an = await rest('plan', { key: AK, query: 'select=id&limit=1' }); check(an.status >= 400 || (Array.isArray(an.j) && an.j.length === 0), 'anónimo no lee plan', `status ${an.status}`);
// entorno: seguridad solo osv
const sufijo = 'prueba-mig-' + stamp;
await rest('entorno', { method: 'POST', prefer: 'return=minimal', body: [
  { id: sufijo + '-a', tipo: 'noticia', titulo: { es: 'x' }, accion: { es: 'x' }, para: 'ambos', fuente: 'http://prueba.test', revisado: new Date().toISOString() },
  { id: sufijo + '-o', tipo: 'seguridad', titulo: { es: 'x' }, accion: { es: 'x' }, para: 'osv', fuente: 'http://prueba.test', revisado: new Date().toISOString() }] });
const eo = await lee('osv', 'entorno', 'id=like.' + sufijo + '*'), el = await lee('lau', 'entorno', 'id=like.' + sufijo + '*');
check(eo.total === 2 && el.total === 1, 'entorno: osv ve 2 (ambos+osv), lau ve 1 (solo ambos)', `${eo.total}/${el.total}`);
// voto sellado
const sid = slotsC.length ? slotsC[0].slot_id : null;
const cand = (await rest('candidatas', { query: `slot_id=eq.${sid}&select=lugar_id&limit=1` })).j[0];
const voto = await rest('votos', { key: AK, token: cuentas.osv.token, method: 'POST', prefer: 'return=minimal', body: { slot_id: sid, lugar_id: cand.lugar_id, rol: 'osv', valor: 'si' } });
check(voto.status < 300, 'osv vota en un slot migrado', `status ${voto.status}`);
const vo = await lee('osv', 'votos', `slot_id=eq.${sid}`), vl = await lee('lau', 'votos', `slot_id=eq.${sid}`);
check(vo.total === 1 && vl.total === 0, 'voto sellado: osv ve el suyo, lau no lo ve hasta votar', `${vo.total}/${vl.total}`);

// limpieza
await rest('votos', { method: 'DELETE', query: `slot_id=eq.${sid}&rol=eq.osv` });
await rest('entorno', { method: 'DELETE', query: 'id=like.' + sufijo + '*' });
for (const rol of ['osv', 'lau']) await rest('miembros', { method: 'DELETE', query: `email=eq.${encodeURIComponent(cuentas[rol].email)}` });
for (const c of Object.values(cuentas)) if (c.id) await fetch(`${URL_}/auth/v1/admin/users/${c.id}`, { method: 'DELETE', headers: { apikey: SK, Authorization: `Bearer ${SK}` } });
const resto = await n('votos', `slot_id=eq.${sid}`);
check(resto === 0, 'limpieza de pruebas (voto, entorno, miembros, usuarios)');

console.log(`\n${ok} ok · ${mal} fallas`);
process.exit(mal ? 1 : 0);
