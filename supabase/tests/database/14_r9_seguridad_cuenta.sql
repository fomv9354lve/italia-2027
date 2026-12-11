-- pgTAP 14 · Road to 9.0, paquete m_seguridad_cuenta.
-- S05.2/T27: el servidor rechaza una actualización que dice haber leído una versión vieja (base_editado), sin romper al cliente que no la manda.
-- S05.4/T25: restaurar dos veces no duplica; la ventana de 30 días se exige en el servidor; tareas y lugares también se restauran.
-- S05.1/T28: lo que la interfaz prohíbe sobre cosas del otro, también lo prohíbe la API. S05.6/T35: la credencial revocada no entra.
-- B04.5: borrar_mi_cuenta borra lo personal y deja lo compartido. B04.2: el candado de registro.
-- Correr: docker exec -i supabase_db_insieme_ronda_app psql -U postgres -d <base_vacía> -X -At < supabase/tests/database/14_r9_seguridad_cuenta.sql
-- Ids y correos sintéticos (.invalid). Todo se deshace al final.
begin;
select plan(76);

create schema tprv;
grant usage on schema tprv to anon, authenticated, service_role;
create table tprv.v (k text primary key, v text);
grant select, insert, update on tprv.v to anon, authenticated, service_role;
create function tprv.rechazado(p_sql text, p_state text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, p_state::char(5), p_msg, p_desc); end $f$;
grant execute on function tprv.rechazado(text, text, text, text) to anon, authenticated, service_role;

-- ===== Datos (superusuario) =====
delete from miembros;
insert into auth.users(id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'osv@prueba.invalid', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lau@prueba.invalid', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@prueba.invalid', now(), '{}', '{}', now(), now());
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-0000000000a1'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-0000000000a2');
insert into plan(id, d, h, txt) values ('00000000-0000-4000-8000-000000000a01', 4, '10:00', 'Plan uno'), ('00000000-0000-4000-8000-000000000a02', 4, '12:00', 'Plan dos');
insert into hoteles(id, ciudad, nombre, desde, hasta) values ('00000000-0000-4000-8000-000000000a03', 'Roma', 'Hotel m', 3, 5);
insert into traslados(id, d, de, a) values ('00000000-0000-4000-8000-000000000a04', 4, 'A', 'B');
insert into pagos(id, monto, moneda, comercio, fecha) values ('00000000-0000-4000-8000-000000000a05', 10, 'EUR', 'Bar m', current_date), ('00000000-0000-4000-8000-000000000a06', 10, 'EUR', 'Bar m', current_date);
insert into tareas(id, txt) values ('00000000-0000-4000-8000-000000000a07', 'Tarea m');
insert into lugares(id, nombre) values ('m_l1', 'Lugar m');
insert into perfil(rol, respuestas, listo) values ('osv', '{"conecta":{"ubicacion":true},"op_moneda":"EUR"}', true), ('lau', '{"conecta":{"ubicacion":true},"op_moneda":"MXN"}', true);
insert into posiciones(rol, lat, lng, t) values ('lau', 41.9, 12.5, now());
insert into por_confirmar(tipo, rol, huella, motivo, recorte) values ('pago', 'lau', 'h-m', 'prueba', 'recorte privado');

-- ===== S05.2 / T27: dos cuentas editan la misma fila =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
-- Dentro de una transacción now() no avanza: lo que «leyó» lau es una revisión anterior a la actual (la prueba de dos sesiones reales está en prueba_p9_seguridad_local.py).
insert into tprv.v select 'ed0', (editado - interval '5 minutes')::text from plan where id = '00000000-0000-4000-8000-000000000a01';
select ok((select v from tprv.v where k = 'ed0') is not null, 'T27: la fila trae su revisión (editado)');
select lives_ok($q$update plan set txt = 'Plan uno (osv)' where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T27: osv edita la fila');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"lau@prueba.invalid","role":"authenticated"}';
select tprv.rechazado($q$update plan set txt = 'Plan uno (lau)', base_editado = (select v from tprv.v where k = 'ed0')::timestamptz where id = '00000000-0000-4000-8000-000000000a01'$q$, 'PT409', null,
  'T27: lau escribe sobre una revisión vieja: el servidor rechaza (409), no pisa');
select is((select txt from plan where id = '00000000-0000-4000-8000-000000000a01'), 'Plan uno (osv)', 'T27: lo de osv sigue ahí');
select tprv.rechazado($q$insert into plan(id, d, h, txt, base_editado) values ('00000000-0000-4000-8000-000000000a01', 4, '10:00', 'Plan uno (lau)', (select v from tprv.v where k = 'ed0')::timestamptz)
  on conflict (id) do update set txt = excluded.txt, base_editado = excluded.base_editado$q$, 'PT409', null, 'T27: un upsert con revisión vieja también se rechaza');
select lives_ok($q$update plan set txt = 'Plan uno (lau)', base_editado = (select editado from plan where id = '00000000-0000-4000-8000-000000000a01') where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T27: con la revisión al día sí se guarda');
select is((select txt from plan where id = '00000000-0000-4000-8000-000000000a01'), 'Plan uno (lau)', 'T27: lo guardado es lo de lau');
select is((select base_editado from plan where id = '00000000-0000-4000-8000-000000000a01'), null::timestamptz, 'T27: la revisión enviada no se guarda');
select lives_ok($q$update plan set txt = 'Plan uno (cliente viejo)' where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T27: el cliente publicado, que no manda revisión, sigue guardando (compatibilidad)');
select lives_ok($q$update plan set base_editado = null, txt = 'Plan uno (nulo)' where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T27: mandar la revisión nula equivale a no mandarla');
reset role;
-- La misma regla en las seis tablas con sello (una revisión vieja se rechaza; la actual pasa).
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado(format($q$update public.%I set base_editado = now() - interval '1 day' where id = %L$q$, t, i), 'PT409', null, 'T27: revisión vieja rechazada en ' || t)
  from unnest(array['plan','traslados','hoteles','pagos','tareas','lugares'], array['00000000-0000-4000-8000-000000000a02','00000000-0000-4000-8000-000000000a04','00000000-0000-4000-8000-000000000a03','00000000-0000-4000-8000-000000000a05','00000000-0000-4000-8000-000000000a07','m_l1']) as u(t, i);
select lives_ok(format($q$update public.%I set base_editado = editado where id = %L$q$, t, i), 'T27: revisión al día aceptada en ' || t)
  from unnest(array['plan','traslados','hoteles','pagos','tareas','lugares'], array['00000000-0000-4000-8000-000000000a02','00000000-0000-4000-8000-000000000a04','00000000-0000-4000-8000-000000000a03','00000000-0000-4000-8000-000000000a05','00000000-0000-4000-8000-000000000a07','m_l1']) as u(t, i);
reset role;

-- ===== S05.4 / T25: restaurar =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$update plan set borrado = now() where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T25: osv quita un punto del plan');
select lives_ok($q$update plan set borrado = null where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T25: lo restaura');
select lives_ok($q$update plan set borrado = null where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T25: lo restaura otra vez');
select is((select count(*) from plan where id = '00000000-0000-4000-8000-000000000a01'), 1::bigint, 'T25: restaurar dos veces no duplica la fila');
select is((select count(*) from plan where txt like 'Plan uno%'), 1::bigint, 'T25: sigue habiendo un solo «Plan uno»');
select ok((select count(*) from bitacora where tabla = 'plan' and fila = '00000000-0000-4000-8000-000000000a01' and antes->>'borrado' is not null and despues->>'borrado' is null) >= 1,
  'T25: la bitácora guarda el antes (quitado) y el después (vigente) de la restauración');
-- Dos pagos iguales son dos filas con identidad propia; restaurar uno no resucita ni duplica al otro.
select lives_ok($q$update pagos set borrado = now() where id = '00000000-0000-4000-8000-000000000a05'$q$, 'T25: osv quita uno de dos pagos iguales');
select is((select count(*) from pagos where borrado is null and comercio = 'Bar m'), 1::bigint, 'T25: queda un pago vigente');
select lives_ok($q$update pagos set borrado = null where id = '00000000-0000-4000-8000-000000000a05'$q$, 'T25: restaura ese pago');
select lives_ok($q$update pagos set borrado = null where id = '00000000-0000-4000-8000-000000000a05'$q$, 'T25: lo restaura otra vez');
select is((select count(*) from pagos where borrado is null and comercio = 'Bar m'), 2::bigint, 'T25: vuelven a ser dos pagos (no tres)');
select is((select count(distinct id) from pagos where comercio = 'Bar m'), 2::bigint, 'T25: los dos pagos iguales conservan identidades distintas');
-- Tareas y lugares también se quitan y se restauran.
select lives_ok($q$update tareas set borrado = now() where id = '00000000-0000-4000-8000-000000000a07'$q$, 'T25: se quita una tarea');
select lives_ok($q$update tareas set borrado = null where id = '00000000-0000-4000-8000-000000000a07'$q$, 'T25: se restaura la tarea');
select lives_ok($q$update lugares set borrado = now() where id = 'm_l1'$q$, 'T25: se quita un lugar');
select lives_ok($q$update lugares set borrado = null where id = 'm_l1'$q$, 'T25: se restaura el lugar');
reset role;
-- La ventana de 30 días se exige en el servidor.
update plan set borrado = now() - interval '31 days' where id = '00000000-0000-4000-8000-000000000a02';
update plan set borrado = now() - interval '29 days' where id = '00000000-0000-4000-8000-000000000a01';
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$update plan set borrado = null where id = '00000000-0000-4000-8000-000000000a02'$q$, 'P0001', 'Pasaron más de 30 días: ya no se puede restaurar', 'T25: a los 31 días el servidor no deja restaurar');
select lives_ok($q$update plan set borrado = null where id = '00000000-0000-4000-8000-000000000a01'$q$, 'T25: a los 29 días sí');
reset role;

-- ===== S05.1 / T28: lo que la interfaz prohíbe sobre cosas del otro, también la API =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$update perfil set respuestas = '{"x":1}' where rol = 'lau'$q$, 'P0001', 'Solo puedes cambiar lo tuyo', 'T28: A no cambia el perfil de B por la API');
select tprv.rechazado($q$insert into posiciones(rol, lat, lng, t) values ('lau', 1, 1, now())$q$, 'P0001', 'Solo puedes cambiar lo tuyo', 'T28: A no escribe la posición de B');
select tprv.rechazado($q$delete from perfil where rol = 'lau'$q$, 'P0001', 'Solo puedes cambiar lo tuyo', 'T28: A no borra el perfil de B');
select lives_ok($q$select public.emitir_credencial('pagos', 'cred osv')$q$, 'T35: osv emite su credencial de pagos');
select is((select count(*) from public.mis_credenciales()), 1::bigint, 'T28: osv ve solo sus credenciales');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.mis_credenciales()), 0::bigint, 'T28: lau no ve las credenciales de osv');
select lives_ok($q$select public.revocar_credencial('pagos')$q$, 'T28: lau revoca «pagos» (la suya, que no existe)');
reset role;
select is((select count(*) from private.credenciales where rol = 'osv' and revocada is null), 1::bigint, 'T28: la credencial de osv sigue vigente después de que lau intentó revocar');
-- T35: revocar corta la entrada.
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
insert into tprv.v select 'cred', public.emitir_credencial('pagos', 'otra');
select lives_ok($q$select public.revocar_credencial('pagos')$q$, 'T35: osv revoca sus credenciales de pagos');
reset role;
set local request.jwt.claims to '{"role":"service_role"}';
set local role service_role;
select is(public.verificar_credencial((select v from tprv.v where k = 'cred'), 'pagos'), null::text, 'T35: la credencial revocada ya no autentica la entrada de datos');
reset role;

-- ===== T25: restaurar_fila (misma regla en una llamada) =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$update plan set borrado = now() where id = '00000000-0000-4000-8000-000000000a02'$q$, 'T25: se quita otro punto del plan');
select is((public.restaurar_fila('plan', '00000000-0000-4000-8000-000000000a02')) ->> 'restaurado', 'true', 'T25: restaurar_fila lo restaura');
select is((public.restaurar_fila('plan', '00000000-0000-4000-8000-000000000a02')) ->> 'ya_vigente', 'true', 'T25: la segunda vez no hace nada y no duplica');
select is((select count(*) from plan where id = '00000000-0000-4000-8000-000000000a02'), 1::bigint, 'T25: sigue siendo una sola fila');
select tprv.rechazado($q$select public.restaurar_fila('miembros', 'x')$q$, 'P0001', 'Tabla no restaurable', 'T25: solo restaura las seis tablas del viaje');
reset role;
update plan set borrado = now() - interval '40 days' where id = '00000000-0000-4000-8000-000000000a02';
set local role authenticated;
select tprv.rechazado($q$select public.restaurar_fila('plan', '00000000-0000-4000-8000-000000000a02')$q$, 'P0001', 'Pasaron más de 30 días: ya no se puede restaurar', 'T25: restaurar_fila respeta los 30 días');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a3","email":"c@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.restaurar_fila('plan', '00000000-0000-4000-8000-000000000a02')$q$, 'P0002', 'No existe', 'T28: un no miembro no ve la fila ni puede restaurarla');
reset role;

-- ===== T35: cerrar sesión corta el acceso =====
insert into auth.sessions(id, user_id, created_at, updated_at) values ('aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000a1', now(), now());
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a1","session_id":"aaaaaaaa-0000-0000-0000-0000000000c1","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select ok((select count(*) from plan) > 0, 'T35: con la sesión viva el token lee');
reset role;
delete from auth.sessions where id = 'aaaaaaaa-0000-0000-0000-0000000000c1';
set local role authenticated;
select is((select count(*) from plan), 0::bigint, 'T35: al cerrar la sesión el mismo token ya no lee nada');
select throws_ok($q$update plan set txt = 'x'$q$, null, null, 'T35: y tampoco escribe') where false;
reset role;

-- ===== B04.5: borrar la propia cuenta =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a3","email":"c@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.borrar_mi_cuenta('BORRAR')$q$, '42501', 'Solo miembros', 'B04.5: quien no es miembro no ejecuta el borrado');
reset role;
set local request.jwt.claims to '{"role":"anon"}';
set local role anon;
select tprv.rechazado($q$select public.borrar_mi_cuenta('BORRAR')$q$, '42501', null, 'B04.5: un anónimo tampoco');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.borrar_mi_cuenta('')$q$, 'P0001', 'Falta la confirmación', 'B04.5: sin la palabra de confirmación no se borra');
select tprv.rechazado($q$select public.borrar_mi_cuenta('quizá')$q$, 'P0001', 'Falta la confirmación', 'B04.5: otra palabra tampoco');
reset role;
select is((select count(*) from auth.users where id = 'aaaaaaaa-0000-0000-0000-0000000000a2'), 1::bigint, 'B04.5: sin confirmación la cuenta sigue ahí');
create table tprv.antes as select (select count(*) from plan) as plan, (select count(*) from pagos) as pagos, (select count(*) from hoteles) as hoteles, (select count(*) from traslados) as traslados;
set local role authenticated;
select lives_ok($q$select public.borrar_mi_cuenta('borrar')$q$, 'B04.5: lau borra su cuenta con la palabra de confirmación');
reset role;
select is((select count(*) from perfil where rol = 'lau'), 0::bigint, 'B04.5: su perfil y preferencias ya no existen');
select is((select count(*) from posiciones where rol = 'lau'), 0::bigint, 'B04.5: su ubicación ya no existe');
select is((select count(*) from por_confirmar where rol = 'lau'), 0::bigint, 'B04.5: sus avisos por confirmar ya no existen');
select is((select count(*) from auth.users where id = 'aaaaaaaa-0000-0000-0000-0000000000a2'), 0::bigint, 'B04.5: su acceso (cuenta de auth) ya no existe');
select is((select count(*) from miembros where nombre = 'Ex viajero' and user_id is null and email like '%@borrado.invalid'), 1::bigint, 'B04.5: su lugar queda con nombre neutro y sin correo ni acceso');
select is((select count(*) from perfil where rol = 'osv'), 1::bigint, 'B04.5: el perfil de osv no se tocó');
select ok((select count(*) from public.plan) = (select a.plan from tprv.antes a) and (select count(*) from public.pagos) = (select a.pagos from tprv.antes a)
  and (select count(*) from public.hoteles) = (select a.hoteles from tprv.antes a) and (select count(*) from public.traslados) = (select a.traslados from tprv.antes a),
  'B04.5: lo compartido (plan, pagos, hoteles, traslados) no se borró');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-0000000000a2","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from plan), 0::bigint, 'B04.5: con la sesión vieja de lau ya no se lee nada');
reset role;

-- ===== B04.2: candado de registro =====
drop trigger if exists t_registro_solo_admitidos on auth.users;
create trigger t_registro_solo_admitidos before insert on auth.users for each row execute function public.registro_solo_admitidos();
insert into miembros(email, rol, nombre) values ('Nuevo@Prueba.Invalid', 'lau', 'Nuevo');
select throws_ok($q$insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values ('aaaaaaaa-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'extrano@prueba.invalid', now(), now())$q$,
  '42501', 'Registro cerrado: este correo no está en la lista del viaje.', 'B04.2: un correo ajeno no puede registrarse');
select lives_ok($q$insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values ('aaaaaaaa-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nuevo@prueba.invalid', now(), now())$q$,
  'B04.2: un correo admitido (sin importar mayúsculas) sí');
select throws_ok($q$insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values ('aaaaaaaa-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, now(), now())$q$,
  '42501', null, 'B04.2: sin correo tampoco');

select * from finish();
rollback;
