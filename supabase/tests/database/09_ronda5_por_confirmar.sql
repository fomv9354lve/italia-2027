-- pgTAP 09 · Verificación independiente de los bloques «[ronda 5]» de supabase/migraciones/2026-12-09_funciones_codex.sql:
-- bandeja public.por_confirmar (RLS y permisos), resolver_por_confirmar (no miembro, ya resuelto, descartar, carrera real) y
-- evidencias que solo se agregan. La carrera usa sesiones reales por dblink (host=db) que CONFIRMAN sus datos; van primero
-- y se borran antes de sembrar lo de esta transacción (así no chocan claves únicas entre sesiones). Dominio .invalid.
begin;
select plan(30);

create schema tprv;
create extension if not exists dblink with schema tprv;
create table tprv.sec (k text primary key, v text);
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
create function tprv.rechazado(p_sql text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, 'P0001'::char(5), p_msg, p_desc); end $f$;
grant usage on schema tprv to anon, authenticated;
grant execute on function tprv.denegado(text, text), tprv.rechazado(text, text, text) to anon, authenticated;
grant select on tprv.sec to authenticated;

-- ===== Carrera real: dos personas resuelven la misma entrada a la vez (8) =====
select tprv.dblink_connect(c, 'host=db port=5432 dbname=postgres user=postgres password=postgres') from unnest(array['a','o','l']) c;
insert into tprv.sec values ('bitacora', (select x::text from tprv.dblink('a', 'select coalesce(max(id), 0) from public.bitacora') as t(x bigint)));
select tprv.dblink_exec('a', $q$insert into auth.users (id, email, email_confirmed_at) values
  ('cccccccc-0000-0000-0000-000000000091', 'osv9@prueba.invalid', now()),
  ('cccccccc-0000-0000-0000-000000000092', 'lau9@prueba.invalid', now())$q$);
select tprv.dblink_exec('a', $q$insert into public.miembros(email, rol, nombre, user_id) values
  ('osv9@prueba.invalid', 'osv', 'Prueba osv', 'cccccccc-0000-0000-0000-000000000091'),
  ('lau9@prueba.invalid', 'lau', 'Prueba lau', 'cccccccc-0000-0000-0000-000000000092')$q$);
select tprv.q('o', $q$select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000091","role":"authenticated"}', false)$q$);
select tprv.dblink_exec('o', 'set role authenticated');
select tprv.q('l', $q$select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000092","role":"authenticated"}', false)$q$);
select tprv.dblink_exec('l', 'set role authenticated');
select tprv.dblink_exec('a', $q$insert into public.por_confirmar (id, tipo, huella, motivo, propuesta) values
  ('dddddddd-0000-0000-0000-000000000001', 'reserva', 'carrera9:1', 'prueba',
   '{"tabla":"hoteles","fila":{"nombre":"Hotel Carrera9","ciudad":"Roma","desde":3,"hasta":5,"confirmacion":"C9A"}}'),
  ('dddddddd-0000-0000-0000-000000000002', 'reserva', 'carrera9:2', 'prueba',
   '{"tabla":"hoteles","fila":{"nombre":"Hotel Carrera9","ciudad":"Roma","desde":6,"hasta":7,"confirmacion":"C9B"}}')$q$);
-- Confirmar contra confirmar: la segunda espera y no vuelve a insertar.
select tprv.dblink_exec('o', 'begin');
select is(tprv.q('o', $q$select public.resolver_por_confirmar('dddddddd-0000-0000-0000-000000000001', 'confirmar')$q$), 'confirmado', 'carrera: osv confirma primero (sin cerrar)');
select tprv.dblink_send_query('l', $q$select public.resolver_por_confirmar('dddddddd-0000-0000-0000-000000000001', 'confirmar')$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('l') = 1, 'carrera: la segunda resolución espera a la primera (for update)');
select tprv.dblink_exec('o', 'commit');
select is(tprv.res('l'), 'confirmado', 'carrera: la segunda recibe el estado ya resuelto');
select is(tprv.n($q$select count(*) from public.hoteles where confirmacion = 'C9A'$q$), 1::bigint, 'carrera: la reserva se insertó una sola vez');
select is((select x from tprv.dblink('a', $q$select resuelto_por from public.por_confirmar where huella = 'carrera9:1'$q$) as t(x text)), 'osv', 'carrera: ganó la primera');
-- Confirmar contra descartar: quien pierde recibe el estado del ganador, no el suyo.
select tprv.dblink_exec('l', 'begin');
select is(tprv.q('l', $q$select public.resolver_por_confirmar('dddddddd-0000-0000-0000-000000000002', 'descartar')$q$), 'descartado', 'carrera: lau descarta primero (sin cerrar)');
select tprv.dblink_send_query('o', $q$select public.resolver_por_confirmar('dddddddd-0000-0000-0000-000000000002', 'confirmar')$q$);
select pg_sleep(0.5);
select tprv.dblink_exec('l', 'commit');
select is(tprv.res('o'), 'descartado', 'carrera: confirmar después de un descarte devuelve «descartado» y no aplica nada');
select is(tprv.n($q$select count(*) from public.hoteles where confirmacion = 'C9B'$q$), 0::bigint, 'carrera: descartar no escribe en la tabla destino');
-- Limpieza de lo confirmado.
select tprv.dblink_exec('o', 'reset role');
select tprv.dblink_exec('l', 'reset role');
select tprv.dblink_exec('a', $q$delete from public.hoteles where confirmacion in ('C9A', 'C9B')$q$);
select tprv.dblink_exec('a', $q$delete from public.por_confirmar where huella like 'carrera9:%'$q$);
select tprv.dblink_exec('a', $q$delete from public.miembros where email like '%9@prueba.invalid'$q$);
select tprv.dblink_exec('a', $q$delete from auth.users where email like '%9@prueba.invalid'$q$);
select tprv.dblink_exec('a', format('delete from public.bitacora where id > %s', (select v from tprv.sec where k = 'bitacora')));
select tprv.dblink_disconnect(c) from unnest(array['a','o','l']) c;

-- ===== Datos de esta transacción =====
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'osv@prueba.invalid', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'lau@prueba.invalid', now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'ajeno@prueba.invalid', now());
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into public.por_confirmar (id, tipo, rol, huella, motivo, propuesta) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'pago', 'osv', 'pago:t9:1', 'gramatica', '{"monto":12.5,"moneda":"EUR","comercio":"Bar"}'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'pago', 'lau', 'pago:t9:2', 'gramatica', '{"monto":8,"moneda":"EUR"}'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'reserva', null, 'reserva:t9:3', 'incompleta',
   '{"tabla":"hoteles","fila":{"nombre":"Hotel T9","ciudad":"Roma","desde":3,"hasta":5,"confirmacion":"T9"}}');

-- ===== 1. RLS y permisos de por_confirmar (11) =====
select is(has_table_privilege('anon', 'public.por_confirmar', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'), false, 'anónimo: ningún permiso sobre por_confirmar');
select is(has_table_privilege('authenticated', 'public.por_confirmar', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'), false, 'la app: solo lectura (ni TRUNCATE, que RLS no frena)');
select is(has_table_privilege('authenticated', 'public.vigia_corridas', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'), false, 'vigia_corridas: nada para la app');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.por_confirmar), 2::bigint, 'osv ve su pago por confirmar y la reserva');
select is((select count(*) from public.por_confirmar where rol = 'lau'), 0::bigint, 'osv no ve el pago por confirmar de lau (texto del banco)');
select tprv.denegado($q$insert into public.por_confirmar (tipo, huella, motivo) values ('reserva', 'x:1', 'm')$q$, 'un miembro no inserta directo');
select tprv.denegado($q$update public.por_confirmar set estado = 'confirmado'$q$, 'un miembro no la cambia directo');
select tprv.denegado($q$delete from public.por_confirmar$q$, 'un miembro no la borra directo');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.por_confirmar), 0::bigint, 'una cuenta ajena no ve nada');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado('select count(*) from public.por_confirmar', 'anónimo no la lee');
select tprv.denegado($q$select public.resolver_por_confirmar('eeeeeeee-0000-0000-0000-000000000003', 'confirmar')$q$, 'anónimo no ejecuta resolver_por_confirmar');
reset role;

-- ===== 2. resolver_por_confirmar (8) =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.resolver_por_confirmar('eeeeeeee-0000-0000-0000-000000000003', 'confirmar')$q$, 'no_miembro', 'un no miembro no resuelve');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.resolver_por_confirmar('eeeeeeee-0000-0000-0000-000000000002', 'confirmar')$q$, 'solo_quien_paga', 'osv no resuelve el pago de lau');
select is(public.resolver_por_confirmar('eeeeeeee-0000-0000-0000-000000000001', 'descartar'), 'descartado', 'osv descarta su pago por confirmar');
select is((select count(*) from public.pagos where huella like 'pc:pago:t9:%'), 0::bigint, 'descartar un pago no escribe en pagos');
select is(public.resolver_por_confirmar('eeeeeeee-0000-0000-0000-000000000001', 'confirmar'), 'descartado', 'un registro ya resuelto no se vuelve a resolver');
select is((select count(*) from public.pagos where huella like 'pc:pago:t9:%'), 0::bigint, 'y confirmar después tampoco escribe');
select is(public.resolver_por_confirmar('eeeeeeee-0000-0000-0000-000000000003', 'descartar'), 'descartado', 'descartar una reserva');
select is((select count(*) from public.hoteles where confirmacion = 'T9'), 0::bigint, 'descartar una reserva no escribe en hoteles');
reset role;

-- ===== 3. Las evidencias solo se agregan (3) =====
select ok(to_regprocedure('public.reemplazar_evidencias(text,text[],jsonb)') is null
      and to_regprocedure('public.reemplazar_evidencias_fuentes(text,text[],jsonb)') is null, 'ya no existen reemplazar_evidencias ni reemplazar_evidencias_fuentes');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('public', 'private') and p.prosrc ~* '(delete\s+from|truncate)\s+(table\s+)?(public\.)?evidencias'),
  0::bigint, 'ninguna función de public o private borra evidencias');
select is(has_table_privilege('authenticated', 'public.evidencias', 'INSERT,UPDATE,DELETE,TRUNCATE')
       or has_table_privilege('anon', 'public.evidencias', 'INSERT,UPDATE,DELETE,TRUNCATE'), false, 'la app y el anónimo no escriben ni borran evidencias');

select * from finish();
rollback;
