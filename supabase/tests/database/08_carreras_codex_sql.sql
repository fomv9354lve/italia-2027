-- pgTAP 08 · Carreras reales de supabase/migraciones/2026-12-09_codex_sql.sql (revisión de Codex: A1–A4 en PARCIAL).
-- Regla que se prueba: toda operación toma el candado PRIMERO y lee el estado (revocación, veto, ronda, consentimiento)
-- DESPUÉS, dentro del mismo candado; y todo INSERT de voto o envío valida la ronda vigente bajo ese candado.
-- Cuatro sesiones reales por dblink (host=db, alias de red del contenedor en Supabase local): a = servidor (postgres),
-- o = osv, l = lau (authenticated con su JWT), s = llave de servicio. Esas sesiones CONFIRMAN sus datos; todo se borra al
-- final (incluida la bitácora nueva). Dominio .invalid y ids q*/k*: sin datos reales.
begin;
select plan(41);

create schema tprv;
create extension if not exists dblink with schema tprv;
create table tprv.sec (k text primary key, v text);
-- Resultado de la última consulta asíncrona de una sesión: el valor, '<null>' o 'ERROR: <mensaje>'.
create function tprv.res(c text) returns text language plpgsql as $f$
declare r text; e text;
begin
  select x into r from tprv.dblink_get_result(c, false) as t(x text);
  e := tprv.dblink_error_message(c);
  perform * from tprv.dblink_get_result(c, false) as t(x text);
  if e is not null and e <> 'OK' then return 'ERROR: ' || regexp_replace(e, '^ERROR:\s+', ''); end if;
  return coalesce(r, '<null>');
end $f$;
create function tprv.q(c text, p_sql text) returns text language plpgsql as $f$
begin perform tprv.dblink_send_query(c, p_sql); return tprv.res(c); end $f$;
create function tprv.n(p_sql text) returns bigint language sql as $f$
  select x from tprv.dblink('a', p_sql) as t(x bigint)
$f$;

select tprv.dblink_connect(c, 'host=db port=5432 dbname=postgres user=postgres password=postgres') from unnest(array['a','o','l','s']) c;
select tprv.q('o', $q$select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000081","email":"osv8@prueba.invalid","role":"authenticated"}', false)$q$);
select tprv.dblink_exec('o', 'set role authenticated');
select tprv.q('l', $q$select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000082","email":"lau8@prueba.invalid","role":"authenticated"}', false)$q$);
select tprv.dblink_exec('l', 'set role authenticated');
select tprv.dblink_exec('s', 'set role service_role');

-- ===== Datos confirmados por el servidor =====
insert into tprv.sec values ('bitacora', (select x::text from tprv.dblink('a', 'select coalesce(max(id), 0) from public.bitacora') as t(x bigint)));
select tprv.dblink_exec('a', $q$insert into auth.users (id, email, email_confirmed_at) values
  ('bbbbbbbb-0000-0000-0000-000000000081', 'osv8@prueba.invalid', now()),
  ('bbbbbbbb-0000-0000-0000-000000000082', 'lau8@prueba.invalid', now())$q$);
select tprv.dblink_exec('a', $q$insert into public.miembros(email, rol, nombre, user_id) values
  ('osv8@prueba.invalid', 'osv', 'Prueba osv', 'bbbbbbbb-0000-0000-0000-000000000081'),
  ('lau8@prueba.invalid', 'lau', 'Prueba lau', 'bbbbbbbb-0000-0000-0000-000000000082')$q$);
select tprv.dblink_exec('a', $q$insert into public.lugares(id, nombre) values ('q1', 'Lugar q1'), ('q2', 'Lugar q2')$q$);
select tprv.dblink_exec('a', $q$insert into public.slots(id, d, momento, ancla, estado, elegido, ronda) values
  ('k1', 21, 'cena', false, 'abierto', null, 1), ('k2', 22, 'cena', false, 'elegido', 'q1', 1),
  ('k3', 23, 'cena', true, 'elegido', 'q1', 1), ('k4', 24, 'cena', true, 'abierto', null, 2),
  ('k5', 25, 'cena', false, 'abierto', null, 1), ('k6', 26, 'cena', false, 'abierto', null, 1),
  ('k8', 27, 'comida', false, 'abierto', null, 1)$q$);   -- r9 (k): k8 es un respaldo de verdad (comida sin marcar): ahí se conserva lo que antes medía k5
select tprv.dblink_exec('a', $q$insert into public.candidatas(slot_id, lugar_id) values
  ('k1','q1'), ('k1','q2'), ('k2','q1'), ('k3','q1'), ('k4','q1'), ('k5','q1'), ('k6','q1'), ('k8','q1')$q$);
select tprv.dblink_exec('a', $q$insert into public.acuerdos(id, texto) values ('c8', 'texto uno')$q$);
-- r9 (k): las cenas sin marcar (k1, k5, k6) son anclas; el servidor pide veto, elige y empate firmados por los dos y, para decidir un empate, el primer turno acordado.
-- Se firman con el servidor (se deshace en la limpieza de abajo); lo que se prueba aquí son las carreras, no las firmas.
select tprv.dblink_exec('a', $q$insert into public.aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from public.acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing$q$);
select tprv.dblink_exec('a', $q$insert into public.aprobaciones(objeto, objeto_id, rol, ronda) select 'primer_turno', 'lau', r.rol, a.version from public.acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing$q$);
select tprv.dblink_exec('a', $q$update public.acuerdos set version = version where id in ('veto', 'elige', 'empate')$q$);
select tprv.dblink_exec('a', $q$insert into public.perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}')
  on conflict (rol) do update set respuestas = excluded.respuestas$q$);

-- ===== A1: la credencial se lee bajo el candado de su fila =====
insert into tprv.sec values ('p1', tprv.q('o', $q$select public.emitir_credencial('posicion')$q$));
select is(tprv.q('s', format('select public.verificar_credencial(%L, %L)', (select v from tprv.sec where k = 'p1'), 'posicion')),
  'osv', 'premisa A1: la credencial vale y queda marcada como usada');
-- Orden 1: la revocación empieza primero; la verificación llega a mitad.
select tprv.dblink_exec('o', 'begin');
select tprv.q('o', $q$select public.revocar_credencial('posicion')$q$);
select tprv.dblink_send_query('s', format('select public.verificar_credencial(%L, %L)', (select v from tprv.sec where k = 'p1'), 'posicion'));
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('s') = 1, 'A1 orden 1: verificar espera a la revocación en curso');
select tprv.dblink_exec('o', 'commit');
select is(tprv.res('s'), '<null>', 'A1 orden 1: tras la revocación, verificar devuelve null (no el rol leído antes)');
-- Orden 2: la operación verificada empieza primero; la revocación espera a que termine.
insert into tprv.sec values ('p2', tprv.q('o', $q$select public.emitir_credencial('posicion')$q$));
select tprv.dblink_exec('s', 'begin');
select is((select x from tprv.dblink('s', format('select public.verificar_credencial(%L, %L)', (select v from tprv.sec where k = 'p2'), 'posicion')) as t(x text)),
  'osv', 'A1 orden 2: la operación verificada empieza con la credencial vigente');
select tprv.dblink_send_query('o', $q$select public.revocar_credencial('posicion')$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 1, 'A1 orden 2: revocar espera a que termine la operación ya verificada');
select tprv.dblink_exec('s', 'commit');
select is(tprv.res('o'), '1', 'A1 orden 2: después, la revocación entra');
-- Verificar y escribir en la misma transacción (ingest de ubicación): la revocación a mitad no deja escribir.
insert into tprv.sec values ('p3', tprv.q('o', $q$select public.emitir_credencial('posicion')$q$));
select tprv.dblink_exec('o', 'begin');
select tprv.q('o', $q$select public.revocar_credencial('posicion')$q$);
select tprv.dblink_send_query('s', format('select public.ingresar_posicion(%L, 41.9, 12.5, now() - interval %L)', (select v from tprv.sec where k = 'p3'), '1 minute'));
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('s') = 1, 'A1: ingresar_posicion espera a la revocación en curso');
select tprv.dblink_exec('o', 'commit');
select is(tprv.res('s'), 'credencial_invalida', 'A1: con la credencial revocada a mitad, no se escribe');
select is(tprv.n($q$select count(*) from public.posiciones where rol = 'osv'$q$), 0::bigint, 'A1: cero posiciones escritas');
insert into tprv.sec values ('p4', tprv.q('o', $q$select public.emitir_credencial('posicion')$q$));
select is(tprv.q('s', format('select public.ingresar_posicion(%L, 41.9, 12.5, now() - interval %L)', (select v from tprv.sec where k = 'p4'), '0 seconds')),
  'guardado', 'A1: con credencial vigente, verificar y escribir van en una sola transacción');

-- ===== A2: decisiones =====
-- Un veto en borrador (sin enviar) no cuenta ni se revela.
-- r9 (k): CAMBIO DE ESPERADO en k5 (cena sin marcar = ancla): ya no se decide con un solo voto enviado, hacen falta los dos; el servidor lo rechaza.
-- La comprobación de siempre (un veto sin enviar no cuenta ni se revela) pasa a k8, un respaldo de verdad (comida sin marcar).
select tprv.q('l', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k5', 'q1', 'lau', 'veto')$q$);
select tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k5', 'q1', 'osv', 'si')$q$);
select tprv.q('o', $q$insert into public.votos_enviados(slot_id, rol) values ('k5', 'osv')$q$);
select matches(tprv.q('o', $q$select public.elegir_slot('k5', 'q1')$q$), '^ERROR: Faltan los dos votos enviados',
  'r9: una cena sin marcar (ancla) no se decide con un solo voto enviado');
select tprv.q('l', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k8', 'q1', 'lau', 'veto')$q$);
select tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k8', 'q1', 'osv', 'si')$q$);
select tprv.q('o', $q$insert into public.votos_enviados(slot_id, rol) values ('k8', 'osv')$q$);
select matches(tprv.q('o', $q$select public.elegir_slot('k8', 'q1')$q$), '"elegido": "q1"',
  'A2: el veto sin enviar del otro no cuenta ni se revela');
-- Decidir un respaldo exige haber enviado la propia papeleta de la ronda (así nada se ve antes de votar).
select tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k6', 'q1', 'osv', 'si')$q$);
select matches(tprv.q('o', $q$select public.elegir_slot('k6', 'q1')$q$), '^ERROR: Envía tu voto',
  'A2: sin enviar la propia papeleta no se decide');
-- El veto enviado a mitad de la decisión se respeta (candado primero, veto después).
select tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k1', 'q1', 'osv', 'si')$q$);
select tprv.q('o', $q$insert into public.votos_enviados(slot_id, rol) values ('k1', 'osv')$q$);
select tprv.dblink_exec('l', 'begin');
select tprv.dblink_exec('l', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k1', 'q1', 'lau', 'veto')$q$);
select tprv.dblink_exec('l', $q$insert into public.votos_enviados(slot_id, rol) values ('k1', 'lau')$q$);
select tprv.dblink_send_query('o', $q$select public.elegir_slot('k1', 'q1')$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 1, 'A2: elegir espera al voto en curso');
select tprv.dblink_exec('l', 'commit');
select matches(tprv.res('o'), '^ERROR: Ese lugar tiene un veto', 'A2: el veto enviado a mitad se respeta');
select is(tprv.n($q$select count(*) from public.slots where id = 'k1' and estado = 'abierto'$q$), 1::bigint, 'A2: k1 sigue abierto');
-- Un respaldo elegido no se reabre con una sola firma (el veto viejo no se esquiva abriendo ronda nueva).
select is(tprv.q('o', $q$select public.reabrir_slot('k2') ->> 'reabierto'$q$), 'false', 'A2: una sola firma no reabre un respaldo elegido');
select is(tprv.n($q$select count(*) from public.slots where id = 'k2' and estado = 'elegido' and ronda = 1$q$), 1::bigint, 'A2: k2 sigue elegido en la ronda 1');
-- Firmar un acuerdo: se firma la versión que se leyó; si cambió a mitad, no.
select tprv.dblink_exec('a', 'begin');
select tprv.dblink_exec('a', $q$update public.acuerdos set texto = 'texto dos' where id = 'c8'$q$);
select tprv.dblink_send_query('o', $q$select public.aprobar_acuerdo(p_id => 'c8', p_version => 1)$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 1, 'A2: firmar espera al cambio de texto en curso');
select tprv.dblink_exec('a', 'commit');
select matches(tprv.res('o'), '^ERROR: El acuerdo cambió', 'A2: no se firma una versión que ya no es la vigente');
select is(tprv.n($q$select count(*) from public.aprobaciones where objeto = 'acuerdo' and objeto_id = 'c8'$q$), 0::bigint, 'A2: cero firmas en c8');
select matches(tprv.q('o', $q$select public.aprobar_acuerdo(p_id => 'c8', p_version => 2)$q$), '"osv": true', 'A2: la versión vigente sí se firma');

-- ===== A3: el INSERT de voto o envío valida la ronda vigente bajo el candado =====
select is(tprv.q('o', $q$select public.reabrir_slot('k3') ->> 'reabierto'$q$), 'false', 'premisa A3: osv pide reabrir k3');
select tprv.dblink_exec('l', 'begin');
select is((select x from tprv.dblink('l', $q$select public.reabrir_slot('k3') ->> 'reabierto'$q$) as t(x text)), 'true', 'premisa A3: lau reabre k3 (ronda 2, sin confirmar)');
select tprv.dblink_send_query('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor, ronda) values ('k3', 'q1', 'osv', 'si', 1)$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 1, 'A3: el voto de la ronda 1 espera a la reapertura en curso');
select tprv.dblink_exec('l', 'commit');
select matches(tprv.res('o'), '^ERROR: Ese voto es de una ronda cerrada', 'A3: un voto atrasado de la ronda 1 no entra en la 2');
select is(tprv.n($q$select count(*) from public.votos where slot_id = 'k3'$q$), 0::bigint, 'A3: cero votos en k3');
select matches(tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('k3', 'q1', 'osv', 'si')$q$), '^ERROR: Ese voto es de una ronda cerrada',
  'A3: sin ronda explícita vale la 1: en la ronda 2 se rechaza');
select is(tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor, ronda) values ('k3', 'q1', 'osv', 'si', 2)$q$), 'INSERT 0 1', 'A3: con la ronda vigente sí entra');
-- Envío atrasado: osv ya tiene voto en la ronda 2 de k4; llega un envío de la ronda 1.
select tprv.q('o', $q$insert into public.votos(slot_id, lugar_id, rol, valor, ronda) values ('k4', 'q1', 'osv', 'si', 2)$q$);
select tprv.dblink_exec('l', 'begin');
select tprv.dblink_exec('l', $q$insert into public.votos(slot_id, lugar_id, rol, valor, ronda) values ('k4', 'q1', 'lau', 'si', 2)$q$);
select tprv.dblink_send_query('o', $q$insert into public.votos_enviados(slot_id, rol, ronda) values ('k4', 'osv', 1)$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 1, 'A3: el envío atrasado espera al voto en curso');
select tprv.dblink_exec('l', 'commit');
select matches(tprv.res('o'), '^ERROR: Ese envío es de una ronda cerrada', 'A3: un envío de la ronda 1 no congela la ronda 2');
select is(tprv.n($q$select count(*) from public.votos_enviados where slot_id = 'k4'$q$), 0::bigint, 'A3: cero envíos en k4');

-- ===== A4: escribir sobre una posición existente frente al apagado =====
select is(tprv.n($q$select count(*) from public.posiciones where rol = 'osv'$q$), 1::bigint, 'premisa A4: osv tiene una posición guardada');
-- El apagado ya tomó el bloqueo por rol; la escritura de osv toma su fila y pide ese bloqueo.
select tprv.dblink_exec('a', 'begin');
select tprv.q('a', $q$select private.bloquear('insieme:ubicacion:osv')$q$);
select tprv.dblink_send_query('o', $q$update public.posiciones set lat = 45, capturada_en = now() where rol = 'osv'$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 0, 'A4: con la fila tomada, la escritura no espera el bloqueo por rol (no hay ciclo)');
select tprv.dblink_send_query('a', $q$update public.perfil set respuestas = '{"conecta":{"ubicacion":false}}' where rol = 'osv'$q$);
select matches(tprv.res('o'), '^ERROR: La ubicación se está actualizando', 'A4: la escritura cede y pide reintentar (sin interbloqueo)');
select is(tprv.res('a'), 'UPDATE 1', 'A4: el apagado nunca aborta');
select tprv.dblink_exec('a', 'commit');
select is(tprv.n($q$select count(*) from public.posiciones where rol = 'osv'$q$), 0::bigint, 'A4: tras el apagado no queda posición');
-- Reactivar no deja entrar capturas de antes de reactivar, ni capturas sin hora.
select tprv.dblink_exec('a', $q$update public.perfil set respuestas = '{"conecta":{"ubicacion":true}}' where rol = 'osv'$q$);
select tprv.q('o', $q$insert into public.posiciones(rol, lat, lng, capturada_en) values ('osv', 1, 1, now() - interval '30 minutes')$q$);
select is(tprv.n($q$select count(*) from public.posiciones where rol = 'osv'$q$), 0::bigint, 'A4: una captura anterior a reactivar no entra');
select tprv.q('o', $q$insert into public.posiciones(rol, lat, lng) values ('osv', 2, 2)$q$);
select is(tprv.n($q$select count(*) from public.posiciones where rol = 'osv'$q$), 0::bigint, 'A4: una captura sin hora no se toma por recién hecha');
select tprv.q('o', $q$insert into public.posiciones(rol, lat, lng, capturada_en) values ('osv', 3, 3, now()) on conflict (rol) do update set lat = excluded.lat, lng = excluded.lng, capturada_en = excluded.capturada_en$q$);
select is(tprv.n($q$select count(*) from public.posiciones where rol = 'osv' and lat = 3$q$), 1::bigint, 'A4: una captura posterior a reactivar sí entra');

-- ===== Limpieza de lo confirmado =====
select tprv.dblink_exec('o', 'reset role');
select tprv.dblink_exec('a', $q$delete from public.votos_enviados where slot_id like 'k_'$q$);
select tprv.dblink_exec('a', $q$delete from public.votos where slot_id like 'k_'$q$);
select tprv.dblink_exec('a', $q$delete from public.candidatas where slot_id like 'k_'$q$);
select tprv.dblink_exec('a', $q$delete from public.slots where id like 'k_'$q$);
select tprv.dblink_exec('a', $q$delete from public.aprobaciones where objeto_id = 'c8' or objeto_id like 'k_' or objeto = 'primer_turno' or (objeto = 'acuerdo' and objeto_id in ('veto', 'elige', 'empate'))$q$);
select tprv.dblink_exec('a', $q$update public.acuerdos set version = version where id in ('veto', 'elige', 'empate')$q$);
select tprv.dblink_exec('a', $q$delete from public.acuerdos where id = 'c8'$q$);
select tprv.dblink_exec('a', $q$delete from public.lugares where id in ('q1', 'q2')$q$);
select tprv.dblink_exec('a', $q$delete from public.perfil where rol = 'osv'$q$);
select tprv.dblink_exec('a', $q$delete from public.posiciones where rol = 'osv'$q$);
select tprv.dblink_exec('a', $q$delete from private.credenciales where rol = 'osv'$q$);
select tprv.dblink_exec('a', $q$do $d$ begin if to_regclass('private.ubicacion_desde') is not null then delete from private.ubicacion_desde where rol = 'osv'; end if; end $d$$q$);
select tprv.dblink_exec('a', $q$delete from public.miembros where email like '%8@prueba.invalid'$q$);
select tprv.dblink_exec('a', $q$delete from auth.users where email like '%8@prueba.invalid'$q$);
select tprv.dblink_exec('a', format('delete from public.bitacora where id > %s', (select v from tprv.sec where k = 'bitacora')));
select is(tprv.n($q$select (select count(*) from public.slots where id like 'k_') + (select count(*) from public.miembros)
  + (select count(*) from private.credenciales) + (select count(*) from public.bitacora where id > $q$ || (select v from tprv.sec where k = 'bitacora') || ')'),
  0::bigint, 'limpieza: no queda nada confirmado por las sesiones');
select tprv.dblink_disconnect(c) from unnest(array['a','o','l','s']) c;

select * from finish();
rollback;
