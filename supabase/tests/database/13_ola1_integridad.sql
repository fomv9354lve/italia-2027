-- pgTAP 13 · Ola 1, paquete 6 (LED-004): la escritura condicionada por `editado` que usa la app (sin migración) y la red
-- del servidor de 2026-12-09_ola1_integridad.sql (no editar lo quitado). Datos ficticios (Teo y Mia, dominio .invalid).
-- Nota: dentro de UNA transacción now() no cambia, así que el «cambio del otro» se simula fijando `editado` sin disparadores.
begin;
select plan(14);
-- Filas que tocó una actualización (así se ve lo que PostgREST devuelve con return=representation).
create function pg_temp.filas(q text) returns int language plpgsql as $f$ declare k int; begin execute q; get diagnostics k = row_count; return k; end $f$;

insert into miembros(email, rol, nombre, user_id) values
  ('teo@prueba.invalid', 'osv', 'Teo', 'aaaaaaaa-0000-0000-0000-0000000000a1'),
  ('mia@prueba.invalid', 'lau', 'Mia', 'aaaaaaaa-0000-0000-0000-0000000000a2')
  on conflict do nothing;
insert into plan(id, d, h, txt, lugar, dur_min) values ('00000000-0000-0000-0000-0000000000f1', 3, '15:00', 'Museo ficticio', 'Centro', 60);
-- Lo que Teo leyó: un `editado` fijo y conocido.
set local session_replication_role = replica;
update plan set editado = '2032-05-03 09:00:00.000001+00' where id = '00000000-0000-0000-0000-0000000000f1';
set local session_replication_role = origin;

-- ===== sin migración: la condición sobre `editado` (6) =====
select has_column('public', 'plan', 'editado', 'plan.editado existe (lo usa la app para comparar)');
select ok(exists (select 1 from pg_trigger where tgname = 't_sello_plan'), 'el sello de editado está en plan');
select ok((select count(*) = 7 from pg_trigger where tgname in ('t_sello_plan','t_sello_traslados','t_sello_hoteles','t_sello_pagos','t_sello_tareas','t_sello_lugares','t_sello_slots')), 'y en traslados, hoteles, pagos, tareas, lugares y slots');
-- Mia cambia lugar y minutos (otra petición: otro `editado`).
set local session_replication_role = replica;
update plan set lugar = 'Duomo', dur_min = 120, editado = '2032-05-03 09:05:00.5+00', editado_por = 'lau' where id = '00000000-0000-0000-0000-0000000000f1';
set local session_replication_role = origin;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"teo@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is(pg_temp.filas($q$update plan set h = '15:20' where id = '00000000-0000-0000-0000-0000000000f1' and editado = '2032-05-03T09:00:00.000001+00:00' and borrado is null$q$),
  0, 'Teo con su lectura vieja: 0 filas, no escribe nada');
select is((select lugar || '|' || dur_min || '|' || h from plan where id = '00000000-0000-0000-0000-0000000000f1'), 'Duomo|120|15:00', 'lo de Mia sigue intacto');
select is(pg_temp.filas($q$update plan set h = '15:20' where id = '00000000-0000-0000-0000-0000000000f1' and editado = '2032-05-03T09:05:00.500000+00:00' and borrado is null$q$),
  1, 'tras releer (editado de Mia, escrito con otra forma) el mismo cambio entra');
select is((select lugar || '|' || dur_min || '|' || h || '|' || editado_por from plan where id = '00000000-0000-0000-0000-0000000000f1'), 'Duomo|120|15:20|osv', 'quedan los cambios de los dos; el sello dice quién');

-- ===== con la migración: lo quitado no se edita (7) =====
reset role;
select ok(exists (select 1 from pg_trigger where tgname = 't_no_editar_quitado_plan'), 'trigger no_editar_quitado en plan (migración aplicada)');
select ok((select count(*) = 6 from pg_trigger where tgname like 't_no_editar_quitado_%'), 'y en las 6 tablas con borrado suave');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"mia@prueba.invalid","role":"authenticated"}';
set local role authenticated;
update plan set borrado = now() where id = '00000000-0000-0000-0000-0000000000f1';
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"teo@prueba.invalid","role":"authenticated"}';
select throws_ok($q$update plan set h = '18:00' where id = '00000000-0000-0000-0000-0000000000f1'$q$, 'P0001', 'Esto ya se quitó: restáuralo para cambiarlo',
  'un cliente viejo (sin condición) no puede editar en silencio lo que Mia quitó');
select lives_ok($q$update plan set borrado = now() where id = '00000000-0000-0000-0000-0000000000f1'$q$, 'quitarlo otra vez sigue permitido');
select lives_ok($q$update plan set borrado = null, h = '18:00' where id = '00000000-0000-0000-0000-0000000000f1'$q$, 'restaurarlo con cambios sí se permite');
select is((select h || '|' || coalesce(borrado::text, 'vivo') from plan where id = '00000000-0000-0000-0000-0000000000f1'), '18:00|vivo', 'quedó restaurado con la hora nueva');
reset role;
set local request.jwt.claims to '{"role":"service_role"}';
update plan set borrado = now() where id = '00000000-0000-0000-0000-0000000000f1';
select lives_ok($q$update plan set nota = 'servidor' where id = '00000000-0000-0000-0000-0000000000f1'$q$, 'el servidor (sin rol de miembro) no queda bloqueado');

select * from finish();
rollback;
