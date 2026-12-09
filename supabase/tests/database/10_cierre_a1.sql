-- pgTAP 10 · Verificación independiente del bloque «[cierre A1]» (2026-12-09_codex_sql.sql, al final) y de los trabajadores privados de
-- 2026-12-09_funciones_codex.sql: ingresar_pago_verificado e ingresar_reservas_verificado verifican la credencial y escriben en UNA transacción.
-- Primero, carreras reales por dblink (sesiones a = servidor, o = osv con su JWT, s = llave de servicio) que CONFIRMAN sus datos y los
-- borran al final; después, lo demás en esta transacción. Dominio .invalid; claves «c10|», «k10:»: sin datos reales.
begin;
select plan(52);

create schema tprv;
create extension if not exists dblink with schema tprv;
create table tprv.sec (k text primary key, v text not null);
create function tprv.s(p_k text) returns text language sql as $f$ select v from tprv.sec where k = p_k $f$;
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
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
-- Un ítem de hotel para el lote (ingesta_clave y confirmación variables).
create function tprv.hotel(p_clave text, p_conf text default null) returns jsonb language sql as $f$
  select jsonb_build_object('tabla', 'hoteles', 'fila', jsonb_build_object('nombre', 'Hotel Diez', 'ciudad', 'Roma', 'desde', 3, 'hasta', 5,
                            'confirmacion', p_conf, 'ingesta_clave', p_clave))
$f$;
grant usage on schema tprv to anon, authenticated, service_role;
grant execute on function tprv.s(text), tprv.denegado(text, text), tprv.hotel(text, text) to anon, authenticated, service_role;
grant select on tprv.sec to anon, authenticated, service_role;

-- ===== 1. Revocar en OTRA sesión mientras se escribe (10) =====
select tprv.dblink_connect(c, 'host=db port=5432 dbname=postgres user=postgres password=postgres') from unnest(array['a','o','s']) c;
insert into tprv.sec select 'bitacora', x::text from tprv.dblink('a', 'select coalesce(max(id), 0) from public.bitacora') as t(x bigint);
select tprv.dblink_exec('a', $q$insert into auth.users (id, email, email_confirmed_at) values ('bbbbbbbb-0000-0000-0000-000000000101', 'osv10@prueba.invalid', now())$q$);
select tprv.dblink_exec('a', $q$insert into public.miembros(email, rol, nombre, user_id) values ('osv10@prueba.invalid', 'osv', 'Prueba osv', 'bbbbbbbb-0000-0000-0000-000000000101')$q$);
select tprv.dblink_exec('a', $q$insert into public.perfil(rol, respuestas) values ('osv', '{"conecta":{"pagos":true}}') on conflict (rol) do update set respuestas = excluded.respuestas$q$);
select tprv.q('o', $q$select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000101","role":"authenticated"}', false)$q$);
select tprv.dblink_exec('o', 'set role authenticated');
select tprv.dblink_exec('s', 'set role service_role');
-- Pago, revocación primero.
insert into tprv.sec values ('p1', tprv.q('o', $q$select public.emitir_credencial('pagos')$q$));
select tprv.dblink_exec('o', 'begin');
select tprv.q('o', $q$select public.revocar_credencial('pagos')$q$);
select tprv.dblink_send_query('s', format('select public.ingresar_pago_verificado(%L, %L)', tprv.s('p1'), '{"estado":"cargo","monto":10,"moneda":"EUR","fuente":"prueba","huella":"c10|1"}'));
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('s') = 1, 'pago: la escritura espera a la revocación en curso');
select tprv.dblink_exec('o', 'commit');
select is(tprv.res('s'), 'credencial_invalida', 'pago: con la credencial revocada a mitad, falla');
select is(tprv.n($q$select count(*) from public.pagos where huella like 'c10|%'$q$), 0::bigint, 'pago: no entró nada');
-- Pago, escritura primero: la revocación espera a que termine la escritura ya autorizada.
insert into tprv.sec values ('p2', tprv.q('o', $q$select public.emitir_credencial('pagos')$q$));
select tprv.dblink_exec('s', 'begin');
select is(tprv.q('s', format('select public.ingresar_pago_verificado(%L, %L)', tprv.s('p2'), '{"estado":"cargo","monto":11,"moneda":"EUR","fuente":"prueba","huella":"c10|2"}')),
  'guardado', 'pago: con la credencial vigente se escribe (sin cerrar)');
select tprv.dblink_send_query('o', $q$select public.revocar_credencial('pagos')$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('o') = 1, 'pago: la revocación espera a la escritura en curso');
select tprv.dblink_exec('s', 'commit');
select is(tprv.res('o'), '1', 'pago: después, la revocación entra');
select is(tprv.n($q$select count(*) from public.pagos where huella like 'c10|%'$q$), 1::bigint, 'pago: solo quedó el pago autorizado antes de revocar');
-- Reservas, revocación primero.
insert into tprv.sec values ('r1', tprv.q('o', $q$select public.emitir_credencial('reservas')$q$));
select tprv.dblink_exec('o', 'begin');
select tprv.q('o', $q$select public.revocar_credencial('reservas')$q$);
select tprv.dblink_send_query('s', format('select public.ingresar_reservas_verificado(%L, %L, %L)', tprv.s('r1'), 'reservas', jsonb_build_array(tprv.hotel('k10:carrera'))));
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('s') = 1, 'reservas: la escritura espera a la revocación en curso');
select tprv.dblink_exec('o', 'commit');
select is(tprv.res('s'), '{"error": "credencial_invalida"}', 'reservas: con la credencial revocada a mitad, falla');
select is(tprv.n($q$select count(*) from public.hoteles where ingesta_clave = 'k10:carrera'$q$), 0::bigint, 'reservas: no entró nada');
-- Limpieza de lo confirmado.
select tprv.dblink_exec('o', 'reset role');
select tprv.dblink_exec('a', $q$delete from public.pagos where huella like 'c10|%'$q$);
select tprv.dblink_exec('a', $q$delete from public.hoteles where ingesta_clave like 'k10:%'$q$);
select tprv.dblink_exec('a', $q$delete from public.perfil where rol = 'osv'$q$);
select tprv.dblink_exec('a', $q$delete from private.credenciales where rol = 'osv'$q$);
select tprv.dblink_exec('a', $q$delete from public.miembros where email = 'osv10@prueba.invalid'$q$);
select tprv.dblink_exec('a', $q$delete from auth.users where email = 'osv10@prueba.invalid'$q$);
select tprv.dblink_exec('a', format('delete from public.bitacora where id > %s', tprv.s('bitacora')));
select tprv.dblink_disconnect(c) from unnest(array['a','o','s']) c;

-- ===== Datos de esta transacción =====
insert into auth.users (id, email, email_confirmed_at) values ('aaaaaaaa-0000-0000-0000-000000000001', 'osv@prueba.invalid', now());
insert into miembros(email, rol, nombre, user_id) values ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"pagos":true}}');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
insert into tprv.sec select a, public.emitir_credencial(a) from unnest(array['calendario', 'pagos', 'reservas', 'agente']) a;
set local request.jwt.claims to '{}';
set local role service_role;

-- ===== 2. Alcance equivocado (6) =====
select is(public.ingresar_pago_verificado(tprv.s('calendario'), '{"estado":"cargo","monto":5,"moneda":"EUR","fuente":"prueba","huella":"c10|cal"}'),
  'credencial_invalida', 'la credencial del calendario no paga');
select is(public.ingresar_reservas_verificado(tprv.s('calendario'), 'reservas', jsonb_build_array(tprv.hotel('k10:cal'))),
  '{"error":"credencial_invalida"}'::jsonb, 'la credencial del calendario no reserva');
select is(public.ingresar_reservas_verificado(tprv.s('pagos'), 'reservas', jsonb_build_array(tprv.hotel('k10:pag'))),
  '{"error":"credencial_invalida"}'::jsonb, 'la credencial de pagos no reserva');
select is(public.ingresar_reservas_verificado(tprv.s('calendario'), 'calendario', jsonb_build_array(tprv.hotel('k10:cal2'))),
  '{"error":"credencial_invalida"}'::jsonb, 'pedir el alcance «calendario» en reservas no vale');
select is(public.ingresar_pago_verificado(tprv.s('reservas'), '{"estado":"cargo","monto":5,"moneda":"EUR","fuente":"prueba","huella":"c10|res"}'),
  'credencial_invalida', 'la credencial de reservas no paga');
select is((select count(*) from public.pagos where huella like 'c10|%') + (select count(*) from public.hoteles where ingesta_clave like 'k10:%'),
  0::bigint, 'con alcance equivocado no se escribió nada');

-- ===== 3. Lote con un ítem malo: no se guarda nada (5) =====
select throws_ok(format('select public.ingresar_reservas_verificado(%L, %L, %L)', tprv.s('reservas'), 'reservas',
  jsonb_build_array(tprv.hotel('k10:lote1'), jsonb_build_object('tabla', 'hoteles', 'fila', jsonb_build_object('nombre', 'Sin clave', 'ciudad', 'Roma', 'desde', 3, 'hasta', 4)))),
  'P0001'::char(5), 'ingesta_clave', 'un ítem sin ingesta_clave hace fallar el lote');
select throws_ok(format('select public.ingresar_reservas_verificado(%L, %L, %L)', tprv.s('reservas'), 'reservas',
  jsonb_build_array(tprv.hotel('k10:lote2'), jsonb_build_object('tabla', 'piscinas', 'fila', '{}'::jsonb))),
  'P0001'::char(5), 'tabla', 'un ítem de una tabla no permitida hace fallar el lote');
select is((select count(*) from public.hoteles where ingesta_clave like 'k10:lote%'), 0::bigint, 'el ítem bueno de esos lotes tampoco quedó');
select throws_ok(format('select public.ingresar_reservas_verificado(%L, %L, %L)', tprv.s('reservas'), 'reservas',
  (select jsonb_agg(tprv.hotel('k10:n' || i)) from generate_series(1, 21) i)), 'P0001'::char(5), 'items', 'más de 20 ítems: se rechaza el lote');
select throws_ok(format('select public.ingresar_reservas_verificado(%L, %L, %L)', tprv.s('reservas'), 'reservas', '[]'), 'P0001'::char(5), 'items', 'un lote vacío se rechaza');

-- ===== 4. Vía de reservas: repetida, 23505, reingreso, posible duplicado, descarte y bandeja (17) =====
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas', jsonb_build_array(tprv.hotel('k10:h1', 'C10'))),
  '{"resultado":[{"tabla":"hoteles","guardada":true}]}'::jsonb, 'una reserva nueva se guarda');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas', jsonb_build_array(tprv.hotel('k10:h1', 'C10'))),
  '{"resultado":[{"motivo":"duplicate","guardada":false}]}'::jsonb, 'el mismo mensaje otra vez: repetida');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas',
  jsonb_build_array(tprv.hotel('k10:h2', 'C10') || '{"clave":{"nombre":"Hotel Diez","confirmacion":"C10"}}'::jsonb)),
  '{"resultado":[{"motivo":"duplicate","guardada":false}]}'::jsonb, 'otro mensaje con el mismo código: repetida (identidad con código)');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas', jsonb_build_array(tprv.hotel('k10:h3', 'C10'))),
  '{"resultado":[{"motivo":"duplicate","guardada":false}]}'::jsonb, 'el choque con el índice de negocio (23505) cuenta como repetida');
select is((select count(*) from public.hoteles where confirmacion = 'C10'), 1::bigint, 'sigue habiendo un solo hotel C10');
reset role;
update public.hoteles set borrado = now() where ingesta_clave = 'k10:h1';
set local role service_role;
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas', jsonb_build_array(tprv.hotel('k10:h1', 'C10'))),
  '{"resultado":[{"motivo":"reingreso_de_reserva_borrada","guardada":false,"por_confirmar":true}]}'::jsonb, 'llega de nuevo una reserva borrada: reingreso por confirmar');
select is((select borrado is not null from public.hoteles where ingesta_clave = 'k10:h1'), true, 'la reserva borrada no revive sola');
select is((select count(*) from public.por_confirmar where tipo = 'reingreso' and ref_tabla = 'hoteles'), 1::bigint, 'queda un reingreso en la bandeja');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas',
  jsonb_build_array(tprv.hotel('k10:h4', 'C10') || '{"clave":{"nombre":"Hotel Diez","confirmacion":"C10"}}'::jsonb)),
  '{"resultado":[{"motivo":"reingreso_de_reserva_borrada","guardada":false,"por_confirmar":true}]}'::jsonb, 'por identidad con código, la borrada también es reingreso');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas',
  '[{"tabla":"plan","fila":{"d":6,"h":"20:00","txt":"Cena diez","ingesta_clave":"k10:p1"}}]'::jsonb),
  '{"resultado":[{"tabla":"plan","guardada":true}]}'::jsonb, 'una cena sin código se guarda');
select is(public.ingresar_reservas_verificado(tprv.s('agente'), 'agente',
  '[{"tabla":"plan","fila":{"d":6,"h":"20:00","txt":"Cena diez","ingesta_clave":"k10:p2"},"parecido":{"d":6,"h":"20:00","txt":"Cena diez"}}]'::jsonb),
  '{"resultado":[{"tabla":"plan","guardada":true,"posible_duplicado":true}]}'::jsonb, 'otra parecida sin código (vía agente): se guarda y se pregunta');
select is((select count(*) from public.plan where ingesta_clave in ('k10:p1', 'k10:p2')), 2::bigint, 'se guardaron las dos (no se funden)');
select is((select count(*) from public.por_confirmar where tipo = 'posible_duplicado' and ref_tabla = 'plan'), 1::bigint, 'queda un posible duplicado en la bandeja');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas', '[{"descartar":"fuera_del_viaje"}]'::jsonb),
  '{"resultado":[{"motivo":"fuera_del_viaje","guardada":false}]}'::jsonb, 'un descarte cierto no escribe');
select is(public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas',
  '[{"por_confirmar":true,"motivo":"sin_fecha","huella":"k10:pc1","propuesta":{"tabla":"plan"}}]'::jsonb),
  '{"resultado":[{"motivo":"sin_fecha","guardada":false,"por_confirmar":true}]}'::jsonb, 'lo incierto va a la bandeja');
select is((select count(*) from public.por_confirmar where huella = 'k10:pc1' and tipo = 'reserva'), 1::bigint, 'y queda en la bandeja');
select is(public.ingresar_pago_verificado(tprv.s('pagos'), '{"estado":"cargo","monto":5,"moneda":"EUR","fuente":"prueba","huella":"c10|ok"}'),
  'guardado', 'control: la credencial de pagos sí paga');
reset role;

-- ===== 5. Nadie llama a los trabajadores privados (14) =====
select ok(to_regprocedure('public.ingresar_pago(text,jsonb)') is null, 'la firma pública vieja ingresar_pago(text, jsonb) ya no existe');
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role']) r,
                unnest(array['private.ingresar_pago(text,jsonb)', 'private.ingresar_reserva(text,jsonb)']) f
            where has_function_privilege(r, f, 'EXECUTE')), 0::bigint, 'ni anon, ni authenticated, ni service_role tienen EXECUTE en los trabajadores');
select is((select count(*) from unnest(array['anon', 'authenticated']) r,
                unnest(array['public.ingresar_pago_verificado(text,jsonb)', 'public.ingresar_reservas_verificado(text,text,jsonb)']) f
            where has_function_privilege(r, f, 'EXECUTE')), 0::bigint, 'las RPC verificadas solo las ejecuta la llave de servicio');
select is(has_function_privilege('service_role', 'private.insertar_reserva(text,jsonb,text)', 'EXECUTE'), false, 'service_role tampoco ejecuta insertar_reserva');
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado($q$select private.ingresar_pago('osv', '{"estado":"cargo","monto":1,"huella":"c10|x"}')$q$, 'anónimo no llama a private.ingresar_pago');
select tprv.denegado($q$select private.ingresar_reserva('osv', '{"descartar":"x"}')$q$, 'anónimo no llama a private.ingresar_reserva');
select tprv.denegado($q$select public.ingresar_pago_verificado(tprv.s('pagos'), '{}')$q$, 'anónimo no llama a ingresar_pago_verificado');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
set local role authenticated;
select tprv.denegado($q$select private.ingresar_pago('osv', '{"estado":"cargo","monto":1,"huella":"c10|x"}')$q$, 'un miembro no llama a private.ingresar_pago');
select tprv.denegado($q$select private.ingresar_reserva('osv', '{"descartar":"x"}')$q$, 'un miembro no llama a private.ingresar_reserva');
select tprv.denegado($q$select public.ingresar_reservas_verificado(tprv.s('reservas'), 'reservas', '[]')$q$, 'un miembro no llama a ingresar_reservas_verificado');
reset role;
set local request.jwt.claims to '{"role":"service_role"}';
set local role service_role;
select tprv.denegado($q$select private.ingresar_pago('osv', '{"estado":"cargo","monto":1,"huella":"c10|x"}')$q$, 'la llave de servicio no llama a private.ingresar_pago (solo por la verificada)');
select tprv.denegado($q$select private.ingresar_reserva('osv', '{"descartar":"x"}')$q$, 'la llave de servicio no llama a private.ingresar_reserva');
select tprv.denegado($q$select private.insertar_reserva('plan', '{}', 'osv')$q$, 'la llave de servicio no llama a private.insertar_reserva');
reset role;
select is((select count(*) from public.pagos where huella = 'c10|x'), 0::bigint, 'ninguna de esas llamadas escribió');

select * from finish();
rollback;
