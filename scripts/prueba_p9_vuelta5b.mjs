// Road to 9.0 · vuelta 5b (cierre de la revisión final de servidor). Todo con datos ficticios (Teo = osv, Mia = lau). Sin modelos ni red.
//  P2-4  una sola función de resultado (la del servidor, con TODAS las candidatas) para la votación de comidas, con lugares cerrados ese día
//        (tabla de lógica pura + cliente contra la base LOCAL celda por celda; sin base local se salta y lo dice).
//  P3    carrera «los dos aceptan a la vez» · reserva cancelada manda · autores de foto contra textos de interfaz · cuota del agente por llamada al modelo
//        · guarda de r9_k y cabeceras de repetición · reverso de r9_k sin revoke a service_role.
// Correr: node scripts/prueba_p9_vuelta5b.mjs   (SIN_BASE=1 salta la parte de la base)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as R from '../web/reglas.js';
import * as RL from '../web/reservas_logica.js';
import { tipoDeAncla } from '../web/motor/margen.js';
import { reintentarPorIdioma } from '../supabase/functions/agente/logica.js';

let n = 0;
const ok = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };
const okA = async (nombre, f) => { await f(); n++; console.log('  ✓', nombre); };
const leer = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// ---------- Casos: cena que se decide entre los dos, reglas de voto aceptadas ----------
// l1 la propuso Teo, l2 Mia, l3 la sugirió Teo y nadie la votó. `cerrados` es lo que la app sabe del horario (el servidor no lo sabe).
const CANDS = [['l1', 'osv'], ['l2', 'lau'], ['l3', 'osv']];
const SI = (...ls) => ls.map(l => ['osv', l, 'si']), SIM = (...ls) => ls.map(l => ['lau', l, 'si']);
const CASOS = {
  coincidencia_en_cerrado: { votos: [...SI('l1', 'l2'), ...SIM('l1')], cerrados: ['l1'] },
  coincidencia_en_abierto_con_otro_cerrado: { votos: [...SI('l1', 'l2'), ...SIM('l2')], cerrados: ['l1'] },
  empate_con_uno_cerrado: { votos: [...SI('l1', 'l2'), ...SIM('l1', 'l2')], cerrados: ['l1'] },
  empate_con_todos_los_empatados_cerrados: { votos: [...SI('l1', 'l2'), ...SIM('l1', 'l2')], cerrados: ['l1', 'l2'] },
  salida_sobre_un_cerrado: { votos: [...SI('l1'), ...SIM('l2')], cerrados: ['l1'] },
  salida_ambos_en_cerrados: { votos: [...SI('l1'), ...SIM('l2')], cerrados: ['l1', 'l2'] },
  cerrado_vetado: { votos: [...SI('l2'), ['lau', 'l1', 'veto'], ...SIM('l2', 'l3')], cerrados: ['l1'] },
  cerrado_vetado_y_sin_coincidencia: { votos: [...SI('l1', 'l3'), ['lau', 'l1', 'veto'], ...SIM('l2')], cerrados: ['l1'] },
  todos_cerrados_con_coincidencia: { votos: [...SI('l1'), ...SIM('l1')], cerrados: ['l1', 'l2', 'l3'] },
  todos_cerrados_sin_coincidencia: { votos: [...SI('l1'), ...SIM('l2')], cerrados: ['l1', 'l2', 'l3'] },
  control_sin_cerrados_coincidencia: { votos: [...SI('l1'), ...SIM('l1')], cerrados: [] },
  control_sin_cerrados_sin_coincidencia: { votos: [...SI('l1'), ...SIM('l2')], cerrados: [] },
};
const slot = { id: 'pv5', d: 50, momento: 'cena' };
const cands = () => CANDS.map(([l, p]) => ({ slot_id: 'pv5', lugar_id: l, propuesta_por: p }));
const votosDe = k => CASOS[k].votos.map(([rol, lugar_id, valor]) => ({ slot_id: 'pv5', rol, lugar_id, valor }));
const cerr = k => id => CASOS[k].cerrados.includes(id);
const dec = (k, rol, turno) => R.decisionComida(slot, cands(), votosDe(k), turno, rol, cerr(k));
// Lo que la tarjeta ofrece (botón «Decidir» o «Acepto»), con los dos votos enviados.
const ofrece = (k, rol, turno) => { const D = dec(k, rol, turno); return [...D.decidir, ...D.aceptar].sort(); };

console.log('1. Tabla de verdad con lugares cerrados (lógica pura, reglas.js decisionComida)');
const T = {
  // [caso, turno] -> { osv: [botones], lau: [botones], callejon, resultado }
  coincidencia_en_cerrado: { null: { osv: [], lau: [], callejon: 'resultado', tipo: 'elegida' } },
  coincidencia_en_abierto_con_otro_cerrado: { null: { osv: ['l2'], lau: ['l2'], callejon: null, tipo: 'elegida' } },
  empate_con_uno_cerrado: {
    osv: { osv: ['l2'], lau: [], callejon: null, tipo: 'empate' },
    lau: { osv: [], lau: ['l2'], callejon: null, tipo: 'empate' },
    null: { osv: [], lau: ['l3'], callejon: null, tipo: 'sin_decision' },
  },
  empate_con_todos_los_empatados_cerrados: { osv: { osv: [], lau: [], callejon: 'empatados', tipo: 'empate' }, lau: { osv: [], lau: [], callejon: 'empatados', tipo: 'empate' } },
  salida_sobre_un_cerrado: { null: { osv: ['l2'], lau: ['l3'], callejon: null, tipo: 'sin_decision' } },
  salida_ambos_en_cerrados: { null: { osv: [], lau: ['l3'], callejon: null, tipo: 'sin_decision' } },
  cerrado_vetado: { null: { osv: ['l2'], lau: ['l2'], callejon: null, tipo: 'elegida' } },
  cerrado_vetado_y_sin_coincidencia: { null: { osv: ['l2'], lau: ['l3'], callejon: null, tipo: 'sin_decision' } },
  todos_cerrados_con_coincidencia: { null: { osv: [], lau: [], callejon: 'resultado', tipo: 'elegida' } },
  todos_cerrados_sin_coincidencia: { null: { osv: [], lau: [], callejon: null, tipo: 'sin_decision' } },
  control_sin_cerrados_coincidencia: { null: { osv: ['l1'], lau: ['l1'], callejon: null, tipo: 'elegida' } },
  control_sin_cerrados_sin_coincidencia: { null: { osv: ['l2'], lau: ['l1', 'l3'], callejon: null, tipo: 'sin_decision' } },
};
for (const [k, porTurno] of Object.entries(T)) for (const [t, esp] of Object.entries(porTurno)) {
  const turno = t === 'null' ? null : t;
  ok(`P2-4 ${k}, primer turno ${t}: Teo ${JSON.stringify(esp.osv)}, Mia ${JSON.stringify(esp.lau)}, callejón ${esp.callejon}`, () => {
    assert.equal(dec(k, 'osv', turno).r.tipo, esp.tipo);
    assert.deepEqual(ofrece(k, 'osv', turno), esp.osv, `${k} ${t} Teo`);
    assert.deepEqual(ofrece(k, 'lau', turno), esp.lau, `${k} ${t} Mia`);
    assert.equal(dec(k, 'osv', turno).callejon, esp.callejon);
    assert.equal(dec(k, 'lau', turno).callejon, esp.callejon);
  });
}
ok('P2-4 el resultado es el del servidor: el mismo que resultado() con TODAS las candidatas, haya o no cerrados', () => {
  for (const k of Object.keys(CASOS)) for (const turno of [null, 'osv', 'lau'])
    assert.deepEqual(dec(k, 'osv', turno).r, R.resultado(slot, cands(), votosDe(k), turno), k);
});
ok('P2-4 un lugar cerrado nunca lleva botón de decidir ni de aceptar, en ningún caso, turno ni persona', () => {
  for (const k of Object.keys(CASOS)) for (const turno of [null, 'osv', 'lau']) for (const rol of ['osv', 'lau']) {
    const bt = ofrece(k, rol, turno);
    assert.ok(!bt.some(l => CASOS[k].cerrados.includes(l)), `${k} ${turno} ${rol}: ${bt}`);
    assert.ok(!bt.some(l => votosDe(k).some(v => v.lugar_id === l && v.valor === 'veto')), `${k} ${rol}: ofrece un vetado`);
  }
});
ok('P2-4 los cerrados que SÍ serían aceptables se avisan aparte (no se ofrecen)', () => {
  assert.deepEqual(dec('salida_sobre_un_cerrado', 'lau', null).aceptarCerrado, ['l1']);
  assert.deepEqual(dec('salida_sobre_un_cerrado', 'osv', null).esperaCerrado, ['l1']);
  assert.equal(dec('empate_con_uno_cerrado', 'osv', 'osv').empateConCerrado, true);
  assert.equal(dec('empate_con_todos_los_empatados_cerrados', 'osv', 'osv').empateConCerrado, false, 'ahí es callejón, no un aviso');
});

// ---------- 2. Cliente contra servidor ----------
console.log('2. Cliente contra servidor, celda por celda, con lugares cerrados (base local)');
const DB = 'supabase_db_insieme_ronda_app';
const nombresCasos = Object.keys(CASOS);
function sqlServidor(turno) {
  const q = [`set lock_timeout = '20s'; set statement_timeout = '120s';`, 'begin;',
    `create schema pv_t; create function pv_t.como(p_rol text) returns void language plpgsql as $f$ declare v uuid; begin reset role;
       select user_id into v from public.miembros where rol = p_rol and user_id is not null limit 1;
       perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true); set local role authenticated; end $f$;`,
    `grant usage on schema pv_t to authenticated; grant execute on function pv_t.como(text) to authenticated;`,
    `delete from public.aprobaciones where objeto in ('acuerdo', 'primer_turno'); delete from public.slots where decidido_por is not null;`,
    `insert into public.aprobaciones (objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from public.acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate');`,
    turno ? `insert into public.aprobaciones (objeto, objeto_id, rol, ronda) select 'primer_turno', '${turno}', r.rol, a.version from public.acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate';` : '',
    `update public.acuerdos set version = version;`,
    `insert into public.lugares (id, nombre) values ('pv5_l1', 'PV5 uno'), ('pv5_l2', 'PV5 dos'), ('pv5_l3', 'PV5 tres') on conflict do nothing;`];
  let d = 60;
  for (const k of nombresCasos) {
    const sid = 'pv5_' + k;
    q.push(`insert into public.slots (id, d, momento, ancla, estado) values ('${sid}', ${d++}, 'cena', null, 'abierto');`);
    q.push(...CANDS.map(([l, p]) => `insert into public.candidatas (slot_id, lugar_id, propuesta_por) values ('${sid}', 'pv5_${l}', '${p}');`));
    q.push(...CASOS[k].votos.map(([rol, l, v]) => `insert into public.votos (slot_id, lugar_id, rol, valor, ronda) values ('${sid}', 'pv5_${l}', '${rol}', '${v}', 1);`));
    q.push(...['osv', 'lau'].map(rol => `insert into public.votos_enviados (slot_id, rol, ronda) values ('${sid}', '${rol}', 1);`));
    for (const rol of ['osv', 'lau']) for (const [l] of CANDS) {
      q.push(`savepoint s; select pv_t.como('${rol}'); \\echo MARCA|${k}|${rol}|${l}`,
        `select 'DECIDE|' || (public.elegir_slot('${sid}', 'pv5_${l}') ->> 'elegido');`, `rollback to savepoint s;`);
    }
  }
  q.push('rollback;');
  return q.join('\n');
}
let hayBase = !process.env.SIN_BASE;
if (hayBase) { try { execFileSync('docker', ['exec', DB, 'psql', '-U', 'postgres', '-At', '-c', 'select 1'], { stdio: 'pipe', timeout: 20000 }); } catch { hayBase = false; } }
if (!hayBase) console.log('  (parte 2 NO corrida: no hay base local)');
else for (const turno of [null, 'osv', 'lau']) {
  const salida = execFileSync('sh', ['-c', `docker exec -i -e PGOPTIONS='-c client_min_messages=warning' ${DB} sh -c "psql -U postgres -d postgres -X -At 2>&1"`],
    { input: sqlServidor(turno), encoding: 'utf8', timeout: 180000 }).split('\n');
  ok(`P2-4 la corrida en la base no se abortó (primer turno ${turno ?? 'sin acordar'})`, () => assert.ok(!salida.some(l => /transaction is aborted|does not exist|permission denied/.test(l)), salida.filter(l => /ERROR/.test(l)).slice(0, 3).join(' / ')));
  const celdas = {}; let actual = null;
  for (const ln of salida) {
    if (ln.startsWith('MARCA|')) { actual = ln.slice(6); celdas[actual] = 'sin respuesta'; continue; }
    if (!actual) continue;
    if (ln.startsWith('DECIDE|')) { celdas[actual] = 'decide'; actual = null; }
    else if (/ERROR:/.test(ln)) { celdas[actual] = ln.replace(/^.*ERROR:\s*/, ''); actual = null; }
  }
  for (const k of nombresCasos) for (const rol of ['osv', 'lau']) {
    const srv = CANDS.map(([l]) => l).filter(l => celdas[`${k}|${rol}|${l}`] === 'decide'), cli = ofrece(k, rol, turno);
    ok(`P2-4 cliente ⊆ servidor · ${k} · turno ${turno ?? 'sin acordar'} · ${rol}: la app ofrece ${JSON.stringify(cli)}`, () => {
      assert.ok(cli.every(l => srv.includes(l)), `la app ofrece algo que el servidor rechaza: cliente ${cli}, servidor ${srv}`);
      // lo ÚNICO que el servidor acepta y la app no ofrece son lugares cerrados (el servidor no conoce horarios): ninguna otra diferencia
      const faltan = srv.filter(l => !cli.includes(l));
      assert.ok(faltan.every(l => CASOS[k].cerrados.includes(l)), `el servidor acepta ${faltan} y la app no, y no son cerrados`);
    });
    // y el resultado que el cliente calcula es el del servidor: si la coincidencia/turno cae en un lugar, el servidor solo acepta ESE (más lo cerrado que no ofrece)
    const D = dec(k, rol, turno);
    if (D.r.tipo === 'elegida') ok(`P2-4 coincidencia · ${k} · ${turno ?? 'sin turno'} · ${rol}: el servidor acepta exactamente el lugar del resultado`, () => assert.deepEqual(srv, [D.r.lugar_id]));
  }
}

// ---------- 3. P3 carrera: lo que de verdad quedó decidido ----------
console.log('3. Los dos aceptan a la vez (P3)');
ok('P3-carrera si lo decidido es otro lugar que el elegido, se devuelve ese lugar', () => {
  assert.equal(R.decididoDistinto({ estado: 'elegido', elegido: 'l2' }, 'l1'), 'l2');
  assert.equal(R.decididoDistinto({ estado: 'reservado', elegido: 'l2' }, 'l1'), 'l2');
});
ok('P3-carrera si lo decidido coincide con lo elegido, o sigue abierto, o no hay fila: null (éxito normal)', () => {
  assert.equal(R.decididoDistinto({ estado: 'elegido', elegido: 'l1' }, 'l1'), null);
  assert.equal(R.decididoDistinto({ estado: 'abierto', elegido: null }, 'l1'), null);
  assert.equal(R.decididoDistinto(undefined, 'l1'), null);
});

// ---------- 4. P3 reserva cancelada manda ----------
console.log('4. Reservada y cancelada a la vez (lo que puede dejar un cliente v49): cancelada manda');
const act = { id: 'a1', d: 4, h: '10:00', quien: 'ambos', txt: 'Museo', reservado: 'ABC123', cancelada: true, dur_min: 60 };
ok('P3-reserva estadoReserva: cancelada gana sobre reservada', () => { assert.equal(RL.estadoReserva(act).conf, 'cancelada'); assert.equal(RL.estadoReserva({ ...act, cancelada: false }).conf, 'reservada'); });
ok('P3-reserva reservaVigente y cuentaReservas: no cuenta', () => {
  assert.equal(RL.reservaVigente(act), false);
  const c = RL.cuentaReservas([act, { ...act, id: 'a2', cancelada: false }]);
  assert.equal(c.total, 2); assert.equal(c.ok, 1);
});
ok('P3-reserva bloqueoPropuesta: una reserva cancelada no bloquea una propuesta encimada; una vigente sí', () => {
  const prop = { tabla: 'plan', d: 4, h: '10:15', quien: 'ambos', txt: 'Algo', dur_min: 30 };
  assert.equal(R.bloqueoPropuesta(prop, { plan: [act] }), null);
  assert.ok(R.bloqueoPropuesta(prop, { plan: [{ ...act, cancelada: false }] }));
});
ok('P3-reserva el margen no toma una reserva cancelada como compromiso fijo', () => {
  assert.notEqual(tipoDeAncla({ ...act, estado: undefined }, { esSlot: true }).tipo, 'reserva_comida');
  assert.equal(tipoDeAncla({ ...act, cancelada: false }, { esSlot: true }).tipo, 'reserva_comida');
});
ok('P3-reserva el simulador (diasQueEncajan) no dice «ya tiene reserva» de una cancelada', () => {
  const dia = R.diasQueEncajan({ ...act, id: 'x', lugar_id: null }, { plan: [], traslados: [], lugares: [], ciudades: {}, ciudadesDia: {} });
  const dia2 = R.diasQueEncajan({ ...act, id: 'x', cancelada: false, lugar_id: null }, { plan: [], traslados: [], lugares: [], ciudades: {}, ciudadesDia: {} });
  const txt = d => JSON.stringify(d);
  assert.ok(!/ya tiene reserva|already booked/.test(txt(dia)), txt(dia).slice(0, 200));
  assert.ok(/ya tiene reserva|already booked/.test(txt(dia2)) || dia2.length === 0, txt(dia2).slice(0, 200));
});

// ---------- 5. P3 autores de foto ----------
console.log('5. Datos: autor de foto contra textos de interfaz (datos/aplicar/7_fotos.sql)');
const fotos = leer('datos/aplicar/7_fotos.sql');
const INTERFAZ = /(enviar|compartir|send to|share|click|clic\b|descargar|download|ver m[aá]s|read more|log ?in|iniciar sesi|e-?mail|correo|amigo|friend|cookie|menu\b|men[uú]\b|https?:|www\.|©|unknown|desconocido|anonymous|anónimo)/i;
ok('P3-foto ningún foto_autor del archivo parece un texto de interfaz', () => {
  const autores = [...fotos.matchAll(/'foto_autor', '([^']*)'/g)].map(m => m[1]);
  assert.ok(autores.length >= 20, 'se esperaban ~27 autores, hay ' + autores.length);
  assert.deepEqual(autores.filter(a => INTERFAZ.test(a) || a.trim().length < 3), []);
});
ok('P3-foto la regla sí detecta el autor falso que había («Enviar a un amigo»)', () => assert.ok(INTERFAZ.test('Enviar a un amigo')));
ok('P3-foto forte-prenestino queda sin foto y con foto_sin (CC BY 2.0 sin autor real no se puede atribuir)', () => {
  assert.ok(!/'foto_autor', 'Enviar a un amigo'/.test(fotos));
  assert.match(fotos, /where id = 'forte-prenestino'/);
  const reco = JSON.parse(leer('datos/recomendaciones.json')).find(r => r.id === 'forte-prenestino');
  assert.equal(reco.foto, null); assert.equal(reco.foto_autor, null); assert.ok(reco.foto_sin.en && reco.foto_sin.es);
  const carga = leer('datos/recos_carga.sql');
  assert.ok(!carga.includes('Enviar a un amigo'));
});

// ---------- 6. P3 agente: cuota por llamada al modelo ----------
console.log('6. Función agente: el reintento por idioma cuenta una llamada más');
await okA('P3-agente sin discrepancia de idioma: no se reintenta y NO se consume cuota extra', async () => {
  let consumos = 0;
  const r = await reintentarPorIdioma({ respuesta: { respuesta: 'Tienes la cena a las 8 de la noche en Roma.' }, idioma: 'es', texto: '¿Qué tengo hoy en la noche?', cuotaMas: async () => { consumos++; return 'ok'; } });
  assert.equal(r, false); assert.equal(consumos, 0);
});
await okA('P3-agente respuesta en otro idioma: se reintenta y se consume UNA unidad más de cuota', async () => {
  let consumos = 0;
  const r = await reintentarPorIdioma({ respuesta: { respuesta: 'You have dinner at eight tonight in Rome, and there is a table for two.' }, idioma: 'es', texto: '¿Qué tengo hoy en la noche, por favor?', cuotaMas: async () => { consumos++; return 'ok'; } });
  assert.equal(r, true); assert.equal(consumos, 1);
});
await okA('P3-agente sin cupo (agotada o control): no se reintenta, se queda la primera respuesta', async () => {
  for (const q of ['agotada', 'control']) {
    const r = await reintentarPorIdioma({ respuesta: { respuesta: 'You have dinner at eight tonight in Rome, and there is a table for two.' }, idioma: 'es', texto: '¿Qué tengo hoy en la noche, por favor?', cuotaMas: async () => q });
    assert.equal(r, false, q);
  }
});
await okA('P3-agente si la persona pide el otro idioma a propósito, tampoco se reintenta ni se cobra', async () => {
  let consumos = 0;
  const r = await reintentarPorIdioma({ respuesta: { respuesta: 'You have dinner at eight tonight in Rome, and there is a table for two.' }, idioma: 'es', texto: '¿Qué tengo hoy? Respóndeme in English please', cuotaMas: async () => { consumos++; return 'ok'; } });
  assert.equal(r, false); assert.equal(consumos, 0);
});
ok('P3-agente index.ts usa el reintento con cuota (no hay un segundo pedir() suelto sin cobrar)', () => {
  const ts = leer('supabase/functions/agente/index.ts');
  assert.match(ts, /reintentarPorIdioma\(\{ respuesta: r, idioma, texto, cuotaMas: \(\) => cuota\(sb, 'agente:' \+ rol, 30, 3600\) \}\)/);
  assert.ok(!/idr && idr !== idioma/.test(ts), 'quedó la condición vieja que reintentaba sin cobrar');
});

// ---------- 7. Migraciones: guarda de repetición, cabeceras, reverso ----------
console.log('7. Migraciones (P2-2, P2-1, P3)');
const K = leer('supabase/migraciones/2026-12-10_r9_k_acuerdos_comer.sql'), U = leer('supabase/migraciones/2026-12-10_r9_u_votos.sql'), S = leer('supabase/migraciones/2026-12-10_r9_s_vuelta2b.sql'), M = leer('supabase/migraciones/2026-12-10_r9_m_seguridad_cuenta.sql');
const REGLA = /desde el archivo que[\s-]*fall[óo][\s-]*y todos los que siguen/i;
ok('P2-2 las tres migraciones traen la regla «si hay que repetir, se repite desde el archivo que falló y todos los que siguen»', () => {
  for (const [nom, t] of [['k', K], ['u', U], ['s', S]]) assert.match(t, REGLA, nom);
});
ok('P2-2 r9_k trae la guarda (u o s ya aplicadas) y la variable que la salta, dentro de la transacción', () => {
  assert.match(K, /to_regprocedure\('private\.aceptable_tras_voto\(text,integer,text,text\)'\) is not null/);
  assert.match(K, /primer_turno_osv/); assert.match(K, /insieme\.repetir_bloque/);
  const b = K.indexOf('\nbegin;\n'), g = K.indexOf("current_setting('insieme.repetir_bloque'"), a = K.indexOf('\nalter table public.aprobaciones drop constraint if exists');
  assert.ok(b > 0 && b < g && g < a, 'la guarda va tras begin y antes de cambiar nada');
});
ok('P3-reverso r9_k: el reverso ya no manda quitar elegir_slot a service_role (la v49 lo tenía)', () => {
  assert.ok(!/^--\s*REVERSO, añadido/m.test(K));
  assert.ok(!/^--.*revoke execute on function public\.elegir_slot\(text, text\) from service_role/m.test(K) || /NO se quita/.test(K));
  assert.match(K, /NO se quita ningún permiso de elegir_slot/);
});
ok('P2-1 r9_m: el disparador pasa a before insert or update y limpia base_editado al insertar', () => {
  assert.match(M, /before insert or update on public\.%1\$s/);
  assert.match(M, /if tg_op = 'INSERT' then/);
});
ok('P3-sesión r9_m: sesion_viva() mira not_after', () => assert.match(M, /s\.not_after is null or s\.not_after > now\(\)/));
ok('P3-texto_en r9_s: el disparador de acuerdos vacía texto_en si cambia texto', () => { assert.match(S, /jsonb_populate_record\(new, jsonb_build_object\('texto_en', null\)\)/); });

console.log(`ok ${n}`);
