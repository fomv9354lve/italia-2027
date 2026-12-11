// Evidencia de servidor de privacidad e integridad de «Insieme» contra la base LOCAL (nunca la real).
// Requiere la base de scripts/auditoria/base_local.sh encendida (API en 127.0.0.1:55421, cuentas a@, b@ y c@prueba.local).
// Uso: node scripts/prueba_privacidad_servidor.mjs   → «N pruebas, M fallas»; sale con código 1 si hay fallas.
// Cubre: (2) anónimo y tercero por la API real, (3) edición simultánea, (7) cuotas y 401 (por código y por cuota_consumir).
// No usa paquetes ni navegador. Las filas que crea llevan el texto «privacidad-prueba» y se borran al final.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const API = 'http://127.0.0.1:55421', DB = 'supabase_db_insieme_ronda_app';
const RAIZ = new URL('..', import.meta.url);
const ANON = readFileSync(new URL('scripts/prueba_contrato_local.py', RAIZ), 'utf8').match(/ANON = '([^']+)'/)[1]; // llave demo pública de Supabase local
const psql = q => execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-At', '-c', q], { encoding: 'utf8' }).trim();
let ok = 0, fallas = 0;
const chk = (n, c, extra = '') => { if (c) { ok++; console.log('  PASA ', n); } else { fallas++; console.log('  FALLA', n, extra); } };
const rest = async (tok, metodo, ruta, cuerpo, extra = {}) => {
  const r = await fetch(API + ruta, { method: metodo, headers: { apikey: ANON, authorization: 'Bearer ' + (tok || ANON), 'content-type': 'application/json', prefer: 'return=representation', ...extra }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  let j = null; try { j = await r.json(); } catch { /* sin cuerpo */ }
  return { s: r.status, j };
};
const entrar = async email => {
  const cred = { email, password: 'clave-prueba-123' };
  let r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify(cred) });
  if (!r.ok) { await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify(cred) });
    psql(`update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email = '${email}'`);
    r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify(cred) }); }
  return (await r.json()).access_token;
};
const sinDatos = x => x.s >= 400 || (Array.isArray(x.j) && x.j.length === 0);

// Si la API no responde, se dice y no se finge nada.
try { await fetch(API + '/auth/v1/health', { headers: { apikey: ANON } }); } catch { console.log('NO SE PUDO: la base local no responde en ' + API + '. Enciéndela con: bash scripts/auditoria/base_local.sh'); process.exit(2); }
const tablas = psql("select relname from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'public' and relkind = 'r' order by 1").split('\n');
const tA = await entrar('a@prueba.local'), tB = await entrar('b@prueba.local'), tC = await entrar('c@prueba.local');
psql("select count(*) from public.miembros where email = 'c@prueba.local'") === '0' || (console.log('AVISO: c@prueba.local es miembro; debe ser un tercero'), fallas++);

console.log('\n[2] Anónimo y tercero (c) por la API real: ' + tablas.length + ' tablas');
// Huella del contenido de todas las tablas, tomada como superusuario: una escritura «aceptada» con 201 y cuerpo vacío (filtro de entrada de posiciones) no cuenta si no cambió nada.
const huella = () => psql(tablas.map(t => `select '${t}', coalesce(md5(string_agg(x::text, '|' order by x::text)), '-') from public.${t} x`).join(' union all ') + ' order by 1');
for (const [quien, tok] of [['anónimo', null], ['tercero c', tC]]) {
  let lee = 0, esc = 0; const antes = huella();
  for (const t of tablas) {
    const g = await rest(tok, 'GET', `/rest/v1/${t}?select=*&limit=5`); if (!sinDatos(g)) lee++;
    const p = await rest(tok, 'POST', `/rest/v1/${t}`, {}); if (p.s < 400) esc++;
    const u = await rest(tok, 'PATCH', `/rest/v1/${t}?limit=1`, {}); if (!(u.s >= 400 || (Array.isArray(u.j) && u.j.length === 0))) esc++;
    const d = await rest(tok, 'DELETE', `/rest/v1/${t}`); if (!(d.s >= 400 || (Array.isArray(d.j) && d.j.length === 0))) esc++;
  }
  chk(`${quien}: ninguna de ${tablas.length} tablas devuelve filas`, lee === 0, `${lee} tablas leídas`);
  const cambio = huella() !== antes;
  chk(`${quien}: ninguna escritura (POST/PATCH/DELETE) cambia el contenido de ${tablas.length} tablas`, !cambio, 'el contenido cambió');
  console.log(`  (respuestas HTTP que no fueron error ni vacías: ${esc}; si no cambió el contenido, son descartes silenciosos de un trigger, p. ej. posiciones)`);
  const rpcs = { vincular_miembro: {}, emitir_credencial: { p_alcance: 'agente' }, revocar_credencial: { p_alcance: 'agente' }, mis_credenciales: {}, aprobar_acuerdo: { p_id: 'veto', p_ronda: 1, p_ok: true }, elegir_slot: { p_slot: 'x', p_lugar: 'x' }, reabrir_slot: { p_slot: 'x', p_ambos: true },
    reservar_slot: {}, resolver_por_confirmar: {}, cuota_consumir: { p_clave: 'x', p_ventana_s: 60, p_max: 1 }, ingresar_pago_verificado: { p_secreto: 'x', p_fila: {} }, ingresar_posicion: {}, ingresar_reservas_verificado: {}, agregar_evidencias: {}, vigia_aplicar: {}, verificar_credencial: { p_secreto: 'x', p_alcance: 'agente' } };
  let rpcOk = 0; const malas = [];
  for (const [f, args] of Object.entries(rpcs)) { const r = await rest(tok, 'POST', `/rest/v1/rpc/${f}`, args); const exito = r.s < 400 && !(Array.isArray(r.j) && r.j.length === 0) && r.j !== null; if (exito) { rpcOk++; malas.push(f + ' ' + r.s); } }
  chk(`${quien}: ninguna de ${Object.keys(rpcs).length} funciones RPC responde con éxito`, rpcOk === 0, malas.join(', '));
}

console.log('\n[3] Edición simultánea de la misma fila de plan (a y b, campos distintos)');
psql("delete from public.plan where txt = 'privacidad-prueba'");
const nuevo = await rest(tA, 'POST', '/rest/v1/plan', { d: 4, h: '10:00', txt: 'privacidad-prueba', quien: 'ambos' });
const id = nuevo.j?.[0]?.id; chk('a crea una fila de plan', nuevo.s === 201 && !!id, JSON.stringify(nuevo));
const col = (await rest(tA, 'GET', '/rest/v1/plan?select=*&limit=1')).j[0]; const columnas = Object.keys(col);
console.log('  columnas de plan:', columnas.join(', '));
chk('plan no tiene columna de versión (solo editado y editado_por)', !columnas.some(c => /^(version|rev|revision|etag)$/.test(c)) && columnas.includes('editado') && columnas.includes('editado_por'));
const base = nuevo.j[0];
const [ra, rb] = await Promise.all([rest(tA, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { nota: 'nota de a' }), rest(tB, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { alerta: 'alerta de b' })]);
chk('PATCH simultáneo de campos distintos: los dos responden 200', ra.s === 200 && rb.s === 200);
const tras = (await rest(tA, 'GET', `/rest/v1/plan?id=eq.${id}&select=*`)).j[0];
chk('ambos cambios sobreviven (el servidor solo cambia las columnas enviadas)', tras.nota === 'nota de a' && tras.alerta === 'alerta de b', JSON.stringify(tras));
chk('editado cambió respecto al original', tras.editado !== base.editado && ['osv', 'lau'].includes(tras.editado_por));
// Cliente que manda la fila ENTERA con una lectura vieja: pisa en silencio lo que cambió el otro.
await rest(tA, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { ...base, id: undefined, editado: undefined, editado_por: undefined });
const pisada = (await rest(tA, 'GET', `/rest/v1/plan?id=eq.${id}&select=*`)).j[0];
chk('DEFECTO DOCUMENTADO: enviar la fila entera con datos viejos pisa en silencio el cambio del otro (sin detección)', pisada.alerta === null && pisada.nota === null, JSON.stringify(pisada));
// Detección posible HOY con lo que hay: actualización condicionada a editado.
const leido = (await rest(tB, 'GET', `/rest/v1/plan?id=eq.${id}&select=editado`)).j[0].editado;
await rest(tA, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { nota: 'a cambia después de que b leyó' });
const cond = await rest(tB, 'PATCH', `/rest/v1/plan?id=eq.${id}&editado=eq.${encodeURIComponent(leido)}`, { alerta: 'b con lectura vieja' });
chk('PATCH condicionado a editado=<lo leído> devuelve 0 filas cuando otro editó antes (el cliente puede detectar el choque)', cond.s === 200 && Array.isArray(cond.j) && cond.j.length === 0, JSON.stringify(cond));
const leido2 = (await rest(tB, 'GET', `/rest/v1/plan?id=eq.${id}&select=editado`)).j[0].editado;
const cond2 = await rest(tB, 'PATCH', `/rest/v1/plan?id=eq.${id}&editado=eq.${encodeURIComponent(leido2)}`, { alerta: 'b con lectura al día' });
chk('PATCH condicionado con la lectura al día sí entra (1 fila)', cond2.s === 200 && cond2.j.length === 1);
// Borrado suave: ¿se puede seguir actualizando?
await rest(tA, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { borrado: new Date().toISOString() });
const sobreBorrada = await rest(tB, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { nota: 'editada estando borrada' });
// r9: CAMBIO DE ESPERADO. Antes del 9-dic se podía editar una fila quitada; desde ola1_integridad (private.no_editar_quitado) el servidor lo rechaza (P0001) y solo deja restaurarla.
chk('una fila con borrado suave NO se puede editar (solo restaurar): el servidor lo rechaza con «Esto ya se quitó»', sobreBorrada.s >= 400 && JSON.stringify(sobreBorrada.j).includes('Esto ya se quitó'), JSON.stringify(sobreBorrada));
const rec = await rest(tB, 'PATCH', `/rest/v1/plan?id=eq.${id}`, { borrado: null });
chk('y se recupera con borrado = null', rec.s === 200 && rec.j[0].borrado === null);
chk('DELETE real de plan por un miembro: rechazado', (await rest(tA, 'DELETE', `/rest/v1/plan?id=eq.${id}`)).s >= 400);
psql("delete from public.plan where txt = 'privacidad-prueba'");

console.log('\n[7] Límites de uso y 401 sin sesión');
const lee = f => readFileSync(new URL('supabase/functions/' + f, RAIZ), 'utf8');
const fn = { agente: lee('agente/index.ts'), concierge: lee('concierge/index.ts'), ingest: lee('ingest/index.ts'), hoteles: lee('hoteles/index.ts'), lugares: lee('lugares/index.ts'), rutas: lee('rutas/index.ts') };
const cuotas = { agente: /cuota\(sb, 'agente:' \+ rol, 30, 3600\)/, concierge: /cuota\(sb, 'concierge:' \+ rol, 10, 3600\)/, ingest: /cuota\(sb, 'ingest:' \+ m\.rol, 60, 60\)/, hoteles: /cuota\(sb, 'hoteles:' \+ rol, 30, 3600\)/, lugares: /cuota\(sb, 'lugares:' \+ rol, 60, 3600\)/, rutas: /cuota\(sb, 'rutas:' \+ rol, 1500, 3600/ };
for (const [f, re] of Object.entries(cuotas)) chk(`${f}: cuota por rol (osv/lau) presente en el código`, re.test(fn[f]));
for (const f of ['agente', 'concierge']) { const t = fn[f]; chk(`${f}: sin sesión devuelve 401 ANTES de consultar la cuota o el modelo`, t.indexOf("'not authorized' }, 401") > 0 && t.indexOf("'not authorized' }, 401") < t.indexOf('cuota(sb,')); }
chk('agente/correo e ingest autentican por credencial (401/403 si no vale) antes de la cuota', /autenticarCredencial\(sb, secreto, 'agente'\)[\s\S]{0,200}auth|a\.status/.test(fn.agente) && /autenticarCredencial\(sb, secreto, alcance\)[\s\S]{0,120}auth\.status/.test(fn.ingest));
chk('la cuota falla CERRADA (503 si la base no responde) y agotada = 429', /'agotada' \? \{ status: 429/.test(lee('_shared/cuota.js')) && /status: 503/.test(lee('_shared/cuota.js')));
// En vivo: cuota_consumir de verdad (la ejecuta el servicio, como las funciones edge).
psql("delete from public.cuotas where clave like 'privacidad-prueba:%'");
const res = []; for (let i = 0; i < 12; i++) res.push(psql("select public.cuota_consumir('privacidad-prueba:osv', 3600, 10)"));
chk('cuota_consumir: con tope 10, las llamadas 1 a 10 dan t y la 11 y la 12 dan f', res.slice(0, 10).every(x => x === 't') && res[10] === 'f' && res[11] === 'f', res.join(','));
const otro = psql("select public.cuota_consumir('privacidad-prueba:lau', 3600, 10)");
chk('la cuota de otro rol es independiente (lau sigue en t)', otro === 't');
psql("delete from public.cuotas where clave like 'privacidad-prueba:%'");
chk('un autenticado no puede llamar cuota_consumir por la API (no puede darse cupo ni borrarlo)', (await rest(tA, 'POST', '/rest/v1/rpc/cuota_consumir', { p_clave: 'x', p_ventana_s: 60, p_max: 1 })).s >= 400);
const ed = await fetch(`${API}/functions/v1/agente/chat`, { method: 'POST', headers: { apikey: ANON }, body: '{}' }).catch(() => ({ status: 0 }));
console.log(`  NOTA: las funciones edge NO corren en esta base local (edge-runtime excluido); GET /functions/v1/agente/chat respondió ${ed.status}. El 401 real se demuestra por código, no por llamada.`);

console.log(`\n${ok} pruebas, ${fallas} fallas`); process.exit(fallas ? 1 : 0);
