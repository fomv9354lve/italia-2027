// Road to 9.0 · paquete u_votos: salida de una ronda sin decisión (S03.1, T20 a T22).
// 1) Tabla de verdad en lógica pura contra web/reglas.js (qué puede decidir o aceptar cada quien en cada estado de la ronda).
// 2) Cliente contra servidor, celda por celda: los mismos casos se repiten en la base LOCAL (Docker, dentro de UNA transacción con
//    rollback, con lock_timeout y statement_timeout) llamando a elegir_slot como cada persona, y se compara con lo que la app ofrece.
//    Sin base local (o con SIN_BASE=1) la parte 2 se salta y lo dice.
// Correr: node scripts/prueba_p9_votos_salida.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as R from '../web/reglas.js';

let n = 0;
const ok = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };

// ---------- Casos: cena que se decide entre los dos, reglas de voto aceptadas por los dos ----------
// l1 la propuso osv, l2 lau; l3 la sugirió osv y nadie la votó (sugerencia tardía o sin votar).
const CANDS = [['l1', 'osv'], ['l2', 'lau'], ['l3', 'osv']];
const CASOS = {
  sin_votos: { enviados: [], votos: [] },
  esperando_al_otro: { enviados: ['osv'], votos: [['osv', 'l1', 'si']] },
  coincidencia: { enviados: ['osv', 'lau'], votos: [['osv', 'l1', 'si'], ['lau', 'l1', 'si'], ['osv', 'l2', 'si']] },
  empate: { enviados: ['osv', 'lau'], votos: [['osv', 'l1', 'si'], ['osv', 'l2', 'si'], ['lau', 'l1', 'si'], ['lau', 'l2', 'si']] },
  sin_coincidencia: { enviados: ['osv', 'lau'], votos: [['osv', 'l1', 'si'], ['lau', 'l2', 'si']] },
  todo_vetado: { enviados: ['osv', 'lau'], votos: [['osv', 'l1', 'si'], ['osv', 'l2', 'veto'], ['lau', 'l2', 'si'], ['lau', 'l1', 'veto']] },
  un_solo_corazon: { enviados: ['osv', 'lau'], votos: [['osv', 'l1', 'si'], ['lau', 'l2', 'veto']] },
};
const slot = { id: 'pv', d: 50, momento: 'cena' };
const cands = (sid = 'pv') => CANDS.map(([l, p]) => ({ slot_id: sid, lugar_id: l, propuesta_por: p }));
const votos = (k, sid = 'pv') => CASOS[k].votos.map(([rol, lugar_id, valor]) => ({ slot_id: sid, rol, lugar_id, valor }));
// Lo que la app ofrece (web/app.js, fSlot): con los dos votos enviados, «Decidir» en la coincidencia, «Decidir» al del turno en un empate
// con turno, y «Acepto este lugar» en lo que dé aceptablesTrasVoto. Antes de que los dos envíen, nada.
function ofreceCliente(k, rol, turno) {
  if (CASOS[k].enviados.length < 2) return [];
  const vv = votos(k), r = R.resultado(slot, cands(), vv, turno);
  if (r.tipo === 'elegida') return [r.lugar_id];
  if (r.tipo === 'empate') return r.decide === rol ? [...r.opciones].sort() : [];
  return R.aceptablesTrasVoto(slot, cands(), vv, rol, turno).sort();
}
const OFRECE = {
  // turno null = no han acordado quién elige primero (y sin historia de empates)
  null: { sin_votos: [[], []], esperando_al_otro: [[], []], coincidencia: [['l1'], ['l1']], empate: [[], ['l3']],
          sin_coincidencia: [['l2'], ['l1', 'l3']], todo_vetado: [[], ['l3']], un_solo_corazon: [[], ['l1', 'l3']] },
  lau: { sin_votos: [[], []], esperando_al_otro: [[], []], coincidencia: [['l1'], ['l1']], empate: [[], ['l1', 'l2']],
         sin_coincidencia: [['l2'], ['l1', 'l3']], todo_vetado: [[], ['l3']], un_solo_corazon: [[], ['l1', 'l3']] },
};

console.log('1. Tabla de verdad (lógica pura, web/reglas.js)');
for (const turno of [null, 'lau']) for (const k of Object.keys(CASOS)) {
  ok(`S03.1/T20-T22 ${k}, primer turno ${turno ?? 'sin acordar'}: osv ${JSON.stringify(OFRECE[turno][k][0])}, lau ${JSON.stringify(OFRECE[turno][k][1])}`, () => {
    assert.deepEqual(ofreceCliente(k, 'osv', turno), OFRECE[turno][k][0]);
    assert.deepEqual(ofreceCliente(k, 'lau', turno), OFRECE[turno][k][1]);
  });
}
ok('S03.1 un lugar con ✕ nunca se ofrece, en ningún caso', () => {
  for (const turno of [null, 'lau']) for (const k of Object.keys(CASOS)) for (const rol of ['osv', 'lau']) {
    const vet = votos(k).filter(v => v.valor === 'veto').map(v => v.lugar_id);
    assert.ok(!ofreceCliente(k, rol, turno).some(l => vet.includes(l)), `${k} ${rol}`);
  }
});
ok('S03.1 nadie acepta lo propio: en la salida, nunca un lugar que quien acepta votó o sugirió sin votos', () => {
  for (const turno of [null, 'lau']) for (const k of Object.keys(CASOS)) for (const rol of ['osv', 'lau']) {
    if (!R.haySalidaDeVoto(slot, cands(), votos(k), turno)) continue;
    for (const l of R.aceptablesTrasVoto(slot, cands(), votos(k), rol, turno)) {
      assert.ok(!votos(k).some(v => v.lugar_id === l && v.rol === rol), `${k} ${rol} ${l}: lo votó`);
      assert.ok(votos(k).some(v => v.lugar_id === l) || CANDS.find(c => c[0] === l)[1] !== rol, `${k} ${rol} ${l}: lo sugirió`);
    }
  }
});
ok('S03.1 la ronda con resultado no tiene salida (coincidencia; empate con turno)', () => {
  assert.equal(R.haySalidaDeVoto(slot, cands(), votos('coincidencia'), null), false);
  assert.equal(R.haySalidaDeVoto(slot, cands(), votos('empate'), 'lau'), false);
  assert.equal(R.haySalidaDeVoto(slot, cands(), votos('empate'), null), true, 'empate sin primer turno: sí hay salida');
});
ok('S03.1 la comida marcada como principal tiene la misma salida que la cena sin marcar', () => {
  for (const k of Object.keys(CASOS)) for (const rol of ['osv', 'lau'])
    assert.deepEqual(R.aceptablesTrasVoto({ ...slot, ancla: true }, cands(), votos(k), rol, null), R.aceptablesTrasVoto(slot, cands(), votos(k), rol, null));
});
ok('T22 el texto dice por qué quedó así, en una frase y en los dos idiomas', () => {
  R.setIdioma('es');
  assert.equal(R.letreroSalida(slot, cands(), votos('sin_coincidencia'), 'osv', null), 'puedes aceptar un lugar que propuso ' + R.nombre('lau'));
  assert.match(R.letreroSalida(slot, cands(), votos('todo_vetado'), 'osv', null), /^falta que .+ acepte$/);
  assert.equal(R.letreroSalida(slot, cands(), votos('empate'), 'osv', 'lau'), null);
  assert.equal(R.textoRechazoConocido('Falta acordar quién elige primero en un empate'), 'Todavía no acuerdan quién elige primero en un empate (Viaje → Juntos).');
  assert.equal(R.textoRechazoConocido('El voto todavía no da un resultado: solo se acepta un lugar que puso el otro'), 'El voto no dio un lugar: solo puedes aceptar un lugar que puso el otro.');
  R.setIdioma('en');
  assert.equal(R.letreroSalida(slot, cands(), votos('sin_coincidencia'), 'osv', null), 'you can accept a place ' + R.nombre('lau') + ' put forward');
  assert.equal(R.textoRechazoConocido('Falta acordar quién elige primero en un empate'), 'You have not agreed yet who chooses first in a tie (Trip → Together).');
  assert.equal(R.textoRechazoConocido('El voto todavía no da un resultado'), 'The vote gave no place: you can only accept a place the other person put forward.');
});

// ---------- 2. Cliente contra servidor ----------
console.log('2. Cliente contra servidor, celda por celda (base local)');
const DB = 'supabase_db_insieme_ronda_app';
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
    `insert into public.lugares (id, nombre) values ('pv_l1', 'PV uno'), ('pv_l2', 'PV dos'), ('pv_l3', 'PV tres') on conflict do nothing;`];
  let d = 80;
  for (const k of Object.keys(CASOS)) {
    const sid = 'pv_' + k;
    q.push(`insert into public.slots (id, d, momento, ancla, estado) values ('${sid}', ${d++}, 'cena', null, 'abierto');`);
    q.push(...CANDS.map(([l, p]) => `insert into public.candidatas (slot_id, lugar_id, propuesta_por) values ('${sid}', 'pv_${l}', '${p}');`));
    q.push(...CASOS[k].votos.map(([rol, l, v]) => `insert into public.votos (slot_id, lugar_id, rol, valor, ronda) values ('${sid}', 'pv_${l}', '${rol}', '${v}', 1);`));
    q.push(...CASOS[k].enviados.map(rol => `insert into public.votos_enviados (slot_id, rol, ronda) values ('${sid}', '${rol}', 1);`));
    for (const rol of ['osv', 'lau']) for (const [l] of CANDS) {
      q.push(`savepoint s; select pv_t.como('${rol}'); \\echo MARCA|${k}|${rol}|${l}`,
        `select 'DECIDE|' || (public.elegir_slot('${sid}', 'pv_${l}') ->> 'elegido');`, `rollback to savepoint s;`);
    }
  }
  q.push('rollback;');
  return q.join('\n');
}
function servidorConErrores(turno) {
  // psql manda los ERROR a stderr; se juntan con 2>&1 para leerlos en orden.
  return execFileSync('sh', ['-c', `docker exec -i -e PGOPTIONS='-c client_min_messages=warning' ${DB} sh -c "psql -U postgres -d postgres -X -At 2>&1"`],
    { input: sqlServidor(turno), encoding: 'utf8', timeout: 180000 });
}
let hayBase = !process.env.SIN_BASE;
if (hayBase) { try { execFileSync('docker', ['exec', DB, 'psql', '-U', 'postgres', '-At', '-c', 'select 1'], { stdio: 'pipe', timeout: 20000 }); } catch { hayBase = false; } }
if (!hayBase) console.log('  (parte 2 NO corrida: no hay base local)');
else for (const turno of [null, 'lau']) {
  const salida = servidorConErrores(turno).split('\n');
  ok(`T20-T22 la corrida en la base no se abortó (primer turno ${turno ?? 'sin acordar'})`, () => assert.ok(!salida.some(l => /transaction is aborted|does not exist|permission denied/.test(l)), salida.filter(l => /ERROR/.test(l)).slice(0, 3).join(' / ')));
  if (process.env.DEPURA) console.log(salida.filter(l => /ERROR/.test(l)).slice(0, 6).join('\n'));
  const celdas = {};
  let actual = null;
  for (const ln of salida) {
    if (ln.startsWith('MARCA|')) { actual = ln.slice(6); celdas[actual] = 'sin respuesta'; continue; }
    if (!actual) continue;
    if (ln.startsWith('DECIDE|')) { celdas[actual] = 'decide'; actual = null; }
    else if (/ERROR:/.test(ln)) { celdas[actual] = ln.replace(/^.*ERROR:\s*/, ''); actual = null; }
  }
  const tabla = [];
  for (const k of Object.keys(CASOS)) {
    const fila = { caso: k };
    for (const rol of ['osv', 'lau']) {
      const srv = CANDS.map(([l]) => l).filter(l => celdas[`${k}|${rol}|${l}`] === 'decide');
      const cli = ofreceCliente(k, rol, turno);
      fila[rol] = { cliente: cli, servidor: srv, rechazos: CANDS.map(([l]) => l).filter(l => !srv.includes(l)).map(l => `${l}: ${celdas[`${k}|${rol}|${l}`]}`) };
      ok(`T20-T22 cliente = servidor · ${k} · primer turno ${turno ?? 'sin acordar'} · ${rol}: ${JSON.stringify(cli)}`, () => assert.deepEqual(srv, cli, JSON.stringify(fila[rol])));
    }
    tabla.push(fila);
  }
  if (process.env.TABLA) console.log(JSON.stringify({ turno, tabla }, null, 1));
}
console.log(`ok ${n}`);
