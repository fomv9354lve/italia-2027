-- pgTAP 16 · Road to 9.0, paquete s_vuelta5b (revisión final de servidor).
--  P2-1  Insertar con base_editado puesto lo deja nulo, y la fila se puede editar después (r9_m: disparador before insert or update).
--  P3    sesion_viva(): sin session_id cuenta; sesión sin not_after o con not_after futuro cuenta; con not_after vencido no cuenta (r9_m).
--  P3    acuerdos.texto_en pasa a null si cambia texto y texto_en no cambia en la misma escritura (r9_s). Con y sin la columna.
-- La guarda de repetición de r9_k (P2-2) y el reverso se prueban en scripts/prueba_p9_vuelta5b.py (aplican archivos a la base local).
-- Autónoma: cuentas ficticias propias (.invalid), UNA transacción con rollback. Sin dblink.
begin;
select plan(45);

insert into miembros(email, rol, nombre) values
  ('v5-osv@prueba.invalid', 'osv', 'Prueba v5 osv'),
  ('v5-lau@prueba.invalid', 'lau', 'Prueba v5 lau');
insert into auth.users (id, email, email_confirmed_at) values
  ('cccccccc-0000-0000-0000-0000000000a1', 'v5-osv@prueba.invalid', now()),
  ('cccccccc-0000-0000-0000-0000000000b2', 'v5-lau@prueba.invalid', now());
update miembros set user_id = case rol when 'osv' then 'cccccccc-0000-0000-0000-0000000000a1'::uuid else 'cccccccc-0000-0000-0000-0000000000b2'::uuid end
 where email in ('v5-osv@prueba.invalid', 'v5-lau@prueba.invalid');
create schema v5_t;
grant usage on schema v5_t to authenticated;
create function v5_t.como(p_rol text, p_sesion text default null) returns void language plpgsql as $f$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', case p_rol when 'osv' then 'cccccccc-0000-0000-0000-0000000000a1'
    else 'cccccccc-0000-0000-0000-0000000000b2' end, 'role', 'authenticated', 'session_id', p_sesion)::text, true);
  set local role authenticated;
end $f$;
grant execute on function v5_t.como(text, text) to authenticated;

-- ===== P2-1: base_editado al insertar =====
select v5_t.como('osv');
select lives_ok($q$insert into plan(id, d, h, txt, base_editado) values ('00000000-0000-4000-8000-000000005a01', 4, '10:00', 'v5 plan', '2020-01-01')$q$, 'P2-1: insertar con base_editado puesto no falla');
select is((select base_editado from plan where id = '00000000-0000-4000-8000-000000005a01'), null::timestamptz, 'P2-1: al insertar, base_editado queda nulo');
select lives_ok($q$update plan set txt = 'v5 plan (osv)' where id = '00000000-0000-4000-8000-000000005a01'$q$, 'P2-1: osv puede editar la fila insertada así');
select v5_t.como('lau');
select lives_ok($q$update plan set txt = 'v5 plan (lau)' where id = '00000000-0000-4000-8000-000000005a01'$q$, 'P2-1: lau también (antes: PT409 para siempre)');
select is((select txt from plan where id = '00000000-0000-4000-8000-000000005a01'), 'v5 plan (lau)', 'P2-1: lo guardado es lo último');
select throws_ok($q$update plan set txt = 'x', base_editado = now() - interval '1 day' where id = '00000000-0000-4000-8000-000000005a01'$q$, 'PT409'::char(5), null,
  'P2-1: la protección de UPDATE con revisión vieja sigue funcionando');
select lives_ok($q$update plan set txt = 'v5 plan (al día)', base_editado = editado where id = '00000000-0000-4000-8000-000000005a01'$q$, 'P2-1: y con la revisión al día pasa');
-- Un upsert sobre una fila que ya existe sigue protegido: el INSERT no limpia base_editado cuando hay conflicto (lo decide la parte UPDATE).
select throws_ok($q$insert into plan(id, d, h, txt, base_editado) values ('00000000-0000-4000-8000-000000005a01', 4, '10:00', 'x', now() - interval '1 day')
  on conflict (id) do update set txt = excluded.txt, base_editado = excluded.base_editado$q$, 'PT409'::char(5), null, 'P2-1: un upsert con revisión vieja sigue rechazado (el INSERT no la borra)');
select lives_ok($q$insert into plan(id, d, h, txt, base_editado) values ('00000000-0000-4000-8000-000000005a01', 4, '10:00', 'v5 plan (upsert)', (select editado from plan where id = '00000000-0000-4000-8000-000000005a01'))
  on conflict (id) do update set txt = excluded.txt, base_editado = excluded.base_editado$q$, 'P2-1: un upsert con la revisión al día pasa');
select is((select base_editado from plan where id = '00000000-0000-4000-8000-000000005a01'), null::timestamptz, 'P2-1: y tampoco guarda base_editado');
-- Las otras cinco tablas con sello: insertar con base_editado y poder editar.
select lives_ok($q$insert into traslados(id, d, de, a, base_editado) values ('00000000-0000-4000-8000-000000005a02', 4, 'A', 'B', '2020-01-01')$q$, 'P2-1: traslados inserta con base_editado');
select lives_ok($q$insert into hoteles(id, ciudad, nombre, desde, hasta, base_editado) values ('00000000-0000-4000-8000-000000005a03', 'Roma', 'Hotel v5', 3, 5, '2020-01-01')$q$, 'P2-1: hoteles inserta con base_editado');
select lives_ok($q$insert into pagos(id, monto, moneda, comercio, fecha, base_editado) values ('00000000-0000-4000-8000-000000005a04', 10, 'EUR', 'Bar v5', current_date, '2020-01-01')$q$, 'P2-1: pagos inserta con base_editado');
select lives_ok($q$insert into tareas(id, txt, base_editado) values ('00000000-0000-4000-8000-000000005a05', 'Tarea v5', '2020-01-01')$q$, 'P2-1: tareas inserta con base_editado');
select lives_ok($q$insert into lugares(id, nombre, base_editado) values ('v5_l1', 'Lugar v5', '2020-01-01')$q$, 'P2-1: lugares inserta con base_editado');
select v5_t.como('osv');
select is((select count(*)::int from (select base_editado from traslados where id = '00000000-0000-4000-8000-000000005a02' union all select base_editado from hoteles where id = '00000000-0000-4000-8000-000000005a03'
  union all select base_editado from pagos where id = '00000000-0000-4000-8000-000000005a04' union all select base_editado from tareas where id = '00000000-0000-4000-8000-000000005a05'
  union all select base_editado from lugares where id = 'v5_l1') q where base_editado is not null), 0, 'P2-1: ninguna de las cinco guardó base_editado');
select lives_ok($q$update traslados set de = 'A2' where id = '00000000-0000-4000-8000-000000005a02'$q$, 'P2-1: traslados se edita después');
select lives_ok($q$update lugares set nombre = 'Lugar v5b' where id = 'v5_l1'$q$, 'P2-1: lugares se edita después');
reset role;

-- ===== P3: sesion_viva() con not_after =====
insert into auth.sessions(id, user_id, created_at, updated_at, not_after) values
  ('cccccccc-0000-0000-0000-0000000000d1', 'cccccccc-0000-0000-0000-0000000000a1', now(), now(), null),
  ('cccccccc-0000-0000-0000-0000000000d2', 'cccccccc-0000-0000-0000-0000000000a1', now(), now(), now() + interval '1 hour'),
  ('cccccccc-0000-0000-0000-0000000000d3', 'cccccccc-0000-0000-0000-0000000000a1', now(), now(), now() - interval '1 minute');
select set_config('request.jwt.claims', json_build_object('sub', 'cccccccc-0000-0000-0000-0000000000a1', 'role', 'authenticated', 'session_id', 'cccccccc-0000-0000-0000-0000000000d1')::text, true);
select ok(private.sesion_viva(), 'sesion_viva: sesión sin not_after cuenta como viva');
select set_config('request.jwt.claims', json_build_object('sub', 'cccccccc-0000-0000-0000-0000000000a1', 'role', 'authenticated', 'session_id', 'cccccccc-0000-0000-0000-0000000000d2')::text, true);
select ok(private.sesion_viva(), 'sesion_viva: not_after en el futuro cuenta como viva');
select set_config('request.jwt.claims', json_build_object('sub', 'cccccccc-0000-0000-0000-0000000000a1', 'role', 'authenticated', 'session_id', 'cccccccc-0000-0000-0000-0000000000d3')::text, true);
select ok(not private.sesion_viva(), 'sesion_viva: not_after vencido NO cuenta como viva');
select v5_t.como('osv', 'cccccccc-0000-0000-0000-0000000000d3');
select is((select count(*)::int from plan), 0, 'sesion_viva: con la sesión caducada, el miembro no lee nada (RLS)');
select v5_t.como('osv', 'cccccccc-0000-0000-0000-0000000000d2');
select ok((select count(*)::int from plan) >= 1, 'sesion_viva: con la sesión vigente lee lo suyo');
reset role;

-- ===== P3: texto_en =====
-- Sin la columna (la añade datos/aplicar/7_gastos_cuenta.sql después de las migraciones): cambiar texto no falla.
insert into acuerdos(id, texto) values ('v5_ac', 'uno');
select lives_ok($q$update acuerdos set texto = 'dos' where id = 'v5_ac'$q$, 'texto_en: sin la columna, cambiar texto no rompe el disparador');
alter table acuerdos add column if not exists texto_en text;
update acuerdos set texto_en = 'one' where id = 'v5_ac';
update acuerdos set osv = true where id = 'v5_ac';
select is((select texto_en from acuerdos where id = 'v5_ac'), 'one', 'texto_en: cambiar otra columna no lo toca');
update acuerdos set texto = 'tres' where id = 'v5_ac';
select is((select texto_en from acuerdos where id = 'v5_ac'), null, 'texto_en: cambia texto y texto_en no viene: pasa a null');
update acuerdos set texto = 'cuatro', texto_en = 'four' where id = 'v5_ac';
select is((select texto_en from acuerdos where id = 'v5_ac'), 'four', 'texto_en: si viene en la misma escritura con valor nuevo, se respeta');


-- ===== D-R2: elegir_slot rechaza un lugar cerrado ese día (private.lugar_cerrado, en r9_u_votos) =====
select set_config('request.jwt.claims', '', true);
-- Viaje ficticio que empieza el lunes 3 (slots.d es el día del mes; 143, 150... son lunes y 144 es martes, días que la siembra no usa).
insert into viaje (id, inicio, fin, ciudad_dia, ciudad_noche) values (1, '2032-05-03', '2032-05-18', '{}', '{}')
  on conflict (id) do update set inicio = excluded.inicio, fin = excluded.fin;
insert into aprobaciones (objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing;
insert into aprobaciones (objeto, objeto_id, rol, ronda) select 'primer_turno', 'osv', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing;
update acuerdos set version = version where id in ('veto', 'elige', 'empate');
insert into lugares (id, nombre, horario) values
  ('v5c_cerrado', 'V5 cerrado todos los días', '{"lun":null,"mar":null,"mie":null,"jue":null,"vie":null,"sab":null,"dom":null}'::jsonb), ('v5c_abierto', 'V5 abierto', null), ('v5c_franjas', 'V5 con franjas', '{"lun":[["12:30","15:00"],["19:30","23:00"]],"mar":[["12:30","15:00"],["19:30","23:00"]],"mie":[["12:30","15:00"],["19:30","23:00"]],"jue":[["12:30","15:00"],["19:30","23:00"]],"vie":[["12:30","15:00"],["19:30","23:00"]],"sab":[["12:30","15:00"],["19:30","23:00"]],"dom":[["12:30","15:00"],["19:30","23:00"]]}'::jsonb),
  ('v5c_otro_dia', 'V5 horario de otro día', '{"dom": null}'::jsonb), ('v5c_martes', 'V5 cierra martes', '{"mar": null}'::jsonb);
-- Cada slot: id, día, hora, y los votos de los dos (todos enviados).
create function v5_t.slot(p_id text, p_d int, p_h text, p_lugares text[], p_osv text[], p_lau text[]) returns void language plpgsql as $f$
declare l text;
begin
  perform set_config('request.jwt.claims', '', true);
  insert into slots (id, d, momento, ancla, estado, h) values (p_id, p_d, 'cena', null, 'abierto', p_h);
  foreach l in array p_lugares loop insert into candidatas (slot_id, lugar_id, propuesta_por) values (p_id, l, 'osv'); end loop;
  foreach l in array p_osv loop insert into votos (slot_id, lugar_id, rol, valor, ronda) values (p_id, l, 'osv', 'si', 1); end loop;
  foreach l in array p_lau loop insert into votos (slot_id, lugar_id, rol, valor, ronda) values (p_id, l, 'lau', 'si', 1); end loop;
  insert into votos_enviados (slot_id, rol, ronda) values (p_id, 'osv', 1), (p_id, 'lau', 1);
end $f$;
select v5_t.slot('v5c_a', 143, null, array['v5c_cerrado', 'v5c_abierto'], array['v5c_cerrado'], array['v5c_cerrado']);
select v5_t.slot('v5c_b', 150, null, array['v5c_cerrado', 'v5c_abierto'], array['v5c_cerrado', 'v5c_abierto'], array['v5c_cerrado', 'v5c_abierto']);
select v5_t.slot('v5c_c', 157, null, array['v5c_cerrado', 'v5c_abierto'], array['v5c_cerrado'], array['v5c_abierto']);
select v5_t.slot('v5c_d', 164, null, array['v5c_abierto'], array['v5c_abierto'], array['v5c_abierto']);
select v5_t.slot('v5c_e', 171, null, array['v5c_otro_dia'], array['v5c_otro_dia'], array['v5c_otro_dia']);
select v5_t.slot('v5c_f', 178, '16:00', array['v5c_franjas'], array['v5c_franjas'], array['v5c_franjas']);
select v5_t.slot('v5c_g', 185, '20:00', array['v5c_franjas'], array['v5c_franjas'], array['v5c_franjas']);
select v5_t.slot('v5c_h', 192, null, array['v5c_franjas'], array['v5c_franjas'], array['v5c_franjas']);
select v5_t.slot('v5c_i', 199, null, array['v5c_martes'], array['v5c_martes'], array['v5c_martes']);
select v5_t.slot('v5c_j', 144, null, array['v5c_martes'], array['v5c_martes'], array['v5c_martes']);
create table v5_t.turno0 as select private.turno_empate() as t;
grant select on v5_t.turno0 to authenticated;

select v5_t.como('osv');
select throws_ok($q$select public.elegir_slot('v5c_a', 'v5c_cerrado')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'D-R2: coincidencia en un lugar cerrado: se rechaza con lugar_cerrado');
select throws_ok($q$select public.elegir_slot('v5c_a', 'v5c_abierto')$q$, 'P0001'::char(5), 'El resultado del voto es otro lugar', 'D-R2: y el otro lugar tampoco: la ronda ya dio resultado en el cerrado (callejón de servidor; la salida es planearla desde Día)');
select throws_ok($q$select public.elegir_slot('v5c_b', 'v5c_cerrado')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'D-R2: empate con uno cerrado, con mi turno: el cerrado se rechaza');
reset role;
select is((select t from v5_t.turno0), private.turno_empate(), 'D-R2: el rechazo no gastó el turno (turno_empate igual que antes)');
select is((select count(*)::int from slots where id in ('v5c_a', 'v5c_b') and (estado <> 'abierto' or decidido_por is not null or elegido is not null)), 0, 'D-R2: los dos slots rechazados siguen abiertos, sin decidir');
select v5_t.como('osv');
select lives_ok($q$select public.elegir_slot('v5c_b', 'v5c_abierto')$q$, 'D-R2: empate con uno cerrado: el abierto sí se decide (con mi turno)');
select is((select decidido_por from slots where id = 'v5c_b'), 'osv', 'D-R2: y ahí sí gasta el turno');
select v5_t.como('lau');
select throws_ok($q$select public.elegir_slot('v5c_c', 'v5c_cerrado')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'D-R2: salida «uno propone, el otro acepta» sobre un cerrado: se rechaza');
reset role;
select is((select count(*)::int from aprobaciones where objeto = 'salida' and objeto_id = 'v5c_c'), 0, 'D-R2: no queda registro de salida');
select v5_t.como('osv');
select lives_ok($q$select public.elegir_slot('v5c_c', 'v5c_abierto')$q$, 'D-R2: la salida sobre el lugar abierto sí pasa (sin turno)');
select lives_ok($q$select public.elegir_slot('v5c_d', 'v5c_abierto')$q$, 'D-R2: lugar sin horario (null): no se rechaza, no saber no es estar cerrado');
select lives_ok($q$select public.elegir_slot('v5c_e', 'v5c_otro_dia')$q$, 'D-R2: horario sin la llave de ese día: no se rechaza');
select throws_ok($q$select public.elegir_slot('v5c_f', 'v5c_franjas')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'D-R2: slot a las 16:00 con franjas 12:30-15:00 y 19:30-23:00: cerrado');
select lives_ok($q$select public.elegir_slot('v5c_g', 'v5c_franjas')$q$, 'D-R2: slot a las 20:00 dentro de la franja: se decide');
select lives_ok($q$select public.elegir_slot('v5c_h', 'v5c_franjas')$q$, 'D-R2: slot sin hora usa la de la cena (20:15), dentro de la franja: se decide');
select lives_ok($q$select public.elegir_slot('v5c_i', 'v5c_martes')$q$, 'D-R2: cierra solo los martes: un lunes se decide');
select throws_ok($q$select public.elegir_slot('v5c_j', 'v5c_martes')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'D-R2: y un martes (d=4) se rechaza: el día de la semana sale de inicio del viaje + d');
reset role;
select is((select count(*)::int from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname = 'lugar_cerrado' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 0, 'D-R2: private.lugar_cerrado no la ejecuta anon ni authenticated');

select * from finish();
rollback;
