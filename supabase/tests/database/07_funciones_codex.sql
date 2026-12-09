-- pgTAP 07 · RPC de supabase/migraciones/2026-12-09_funciones_codex.sql: índices de identidad con aborto ante duplicados,
-- ingresar_pago_verificado (credencial + consentimiento estricto, huella legada, carrera con el apagado), reemplazar_evidencias_fuentes,
-- vigia_aplicar (corrida atrasada) y cuota_consumir con peso. Vale con funciones_codex antes o después de codex_sql.
-- Las dos carreras usan DOS SESIONES REALES por dblink (host=db: alias de red del contenedor en Supabase local; contraseña
-- por defecto del CLI). Esas sesiones confirman sus datos (perfil de osv y pagos «carrera|…») y los borran al final.
-- Dominio .invalid: sin datos reales.
begin;
select plan(48);

create schema tprv;
create extension if not exists dblink with schema tprv;
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
create function tprv.pagos_carrera() returns bigint language sql as $f$
  select n from tprv.dblink('b', $q$select count(*) from public.pagos where huella like 'carrera|%'$q$) as t(n bigint)
$f$;
create table tprv.sec (k text primary key, v text not null);
create function tprv.s(p_k text) returns text language sql as $f$ select v from tprv.sec where k = p_k $f$;
grant usage on schema tprv to authenticated;
grant execute on function tprv.denegado(text, text) to authenticated;

-- ===== A6: ingresar_pago contra el apagado, con dos sesiones reales (8) =====
select tprv.dblink_connect('a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select tprv.dblink_connect('b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select tprv.dblink_connect('c', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
-- [cierre A1] El pago entra solo por ingresar_pago_verificado: osv (miembro confirmado) emite su credencial de pagos en una sesión con su JWT.
insert into tprv.sec select 'bitacora', x::text from tprv.dblink('a', 'select coalesce(max(id), 0) from public.bitacora') as t(x bigint);
select tprv.dblink_exec('a', $q$insert into auth.users (id, email, email_confirmed_at) values ('bbbbbbbb-0000-0000-0000-000000000071', 'osv7@prueba.invalid', now())$q$);
select tprv.dblink_exec('a', $q$insert into public.miembros(email, rol, nombre, user_id) values ('osv7@prueba.invalid', 'osv', 'Prueba osv', 'bbbbbbbb-0000-0000-0000-000000000071')$q$);
select x from tprv.dblink('c', $q$select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000071","role":"authenticated"}', false)$q$) as t(x text);
insert into tprv.sec select 'osv', x from tprv.dblink('c', $q$select public.emitir_credencial('pagos')$q$) as t(x text);
select tprv.dblink_disconnect('c');
select tprv.dblink_exec('a', $q$insert into public.perfil(rol, respuestas) values ('osv', '{"conecta":{"pagos":true}}')
  on conflict (rol) do update set respuestas = excluded.respuestas$q$);
-- Orden 1: el apagado empieza primero; el pago llega a mitad del apagado.
select tprv.dblink_exec('a', 'begin');
select tprv.dblink_exec('a', $q$update public.perfil set respuestas = '{"conecta":{"pagos":false}}' where rol = 'osv'$q$);
select tprv.dblink_send_query('b', format('select public.ingresar_pago_verificado(%L, %L)', tprv.s('osv'), '{"estado":"cargo","monto":10,"moneda":"EUR","fuente":"prueba","huella":"carrera|1"}'));
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('b') = 1, 'carrera 1: el pago espera a que termine el apagado');
select tprv.dblink_exec('a', 'commit');
select is((select r from tprv.dblink_get_result('b') as t(r text)), 'connection_off', 'carrera 1: el pago ve el apagado y no entra');
select * from tprv.dblink_get_result('b') as t(r text);
select is(tprv.pagos_carrera(), 0::bigint, 'carrera 1: cero escrituras');
-- Orden 2: el pago empieza primero (con permiso); el apagado llega a mitad del pago.
select tprv.dblink_exec('a', $q$update public.perfil set respuestas = '{"conecta":{"pagos":true}}' where rol = 'osv'$q$);
select tprv.dblink_exec('b', 'begin');
select is((select r from tprv.dblink('b', format('select public.ingresar_pago_verificado(%L, %L)', tprv.s('osv'), '{"estado":"cargo","monto":11,"moneda":"EUR","fuente":"prueba","huella":"carrera|2"}')) as t(r text)),
  'guardado', 'carrera 2: el pago empieza con el permiso encendido');
select tprv.dblink_send_query('a', $q$update public.perfil set respuestas = '{"conecta":{"pagos":false}}' where rol = 'osv'$q$);
select pg_sleep(0.5);
select ok(tprv.dblink_is_busy('a') = 1, 'carrera 2: el apagado espera al pago en curso (for share)');
select tprv.dblink_exec('b', 'commit');
select * from tprv.dblink_get_result('a') as t(r text);
select * from tprv.dblink_get_result('a') as t(r text);
select is((select r from tprv.dblink('b', format('select public.ingresar_pago_verificado(%L, %L)', tprv.s('osv'), '{"estado":"cargo","monto":12,"moneda":"EUR","fuente":"prueba","huella":"carrera|3"}')) as t(r text)),
  'connection_off', 'carrera 2: el pago siguiente ya ve el apagado');
select is(tprv.pagos_carrera(), 1::bigint, 'carrera 2: cero escrituras después del apagado (solo el pago que ya tenía permiso)');
select is((select n from tprv.dblink('b', $q$select count(*) from public.perfil where rol = 'osv' and respuestas->'conecta'->'pagos' = 'false'::jsonb$q$) as t(n bigint)),
  1::bigint, 'carrera 2: el apagado quedó guardado');
-- Limpieza de lo confirmado por las dos sesiones.
select tprv.dblink_exec('a', $q$delete from public.pagos where huella like 'carrera|%'$q$);
select tprv.dblink_exec('a', $q$delete from public.perfil where rol = 'osv'$q$);
select is((select n from tprv.dblink('b', $q$select count(*) from public.bitacora where tabla = 'perfil' and accion = 'DELETE' and fila = 'osv'$q$) as t(n bigint)),
  1::bigint, 'registrar identifica también la fila borrada (fila = rol en un DELETE de perfil)');
select tprv.dblink_exec('a', $q$delete from private.credenciales where rol = 'osv'$q$);
select tprv.dblink_exec('a', $q$delete from public.miembros where email = 'osv7@prueba.invalid'$q$);
select tprv.dblink_exec('a', $q$delete from auth.users where email = 'osv7@prueba.invalid'$q$);
select tprv.dblink_exec('a', format('delete from public.bitacora where id > %s', tprv.s('bitacora')));
select tprv.dblink_disconnect('a');
select tprv.dblink_disconnect('b');

-- ===== A6: ingresar_pago en una sesión (8) =====
insert into auth.users (id, email, email_confirmed_at) values ('aaaaaaaa-0000-0000-0000-000000000002', 'lau@prueba.invalid', now());
insert into miembros(email, rol, nombre, user_id) values ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
insert into tprv.sec select 'lau', public.emitir_credencial('pagos');   -- [cierre A1] credencial de prueba emitida aquí
set local request.jwt.claims to '{}';
insert into perfil(rol, respuestas) values ('lau', '{"conecta":{"pagos":true}}');
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":10,"moneda":"EUR","comercio":"Uno","fuente":"gmail","huella":"lau|id|m1","bruto":{"texto":"aviso"}}'),
  'guardado', 'un pago con permiso entra');
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":10,"moneda":"EUR","comercio":"Uno","fuente":"gmail","huella":"lau|id|m1"}'),
  'repetido', 'el mismo aviso otra vez no duplica');
insert into pagos(monto, moneda, pagado_por, fuente, huella) values (20, 'EUR', 'lau', 'gmail', 'm2');   -- formato viejo: el id del aviso a secas
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":20,"moneda":"EUR","fuente":"gmail","huella":"lau|id|m2","huellas_legadas":["m2"]}'),
  'repetido', 'reintento de un aviso guardado con la huella vieja: no duplica');
select is((select count(*) from public.pagos where huella in ('m2', 'lau|id|m2')), 1::bigint, 'sigue habiendo un solo pago de ese aviso');
-- [ronda 4] huella legada sin id (rol|monto|moneda|minuto): cuenta solo si el emisor (fuente) es el mismo.
insert into pagos(monto, moneda, pagado_por, fuente, huella) values (50, 'EUR', 'lau', 'macrodroid', 'lau|50|EUR|2026-12-09T10:15');
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":50,"moneda":"EUR","fuente":"macrodroid","huella":"lau|c|50|EUR|Bar|2026-12-09T10:15:00Z","huellas_legadas":["lau|50|EUR|2026-12-09T10:15"]}'),
  'repetido', 'huella legada sin id y mismo emisor: es un reintento, no duplica');
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":50,"moneda":"EUR","fuente":"gmail","huella":"lau|c|50|EUR|Bar|2026-12-09T10:15:00Z|gmail","huellas_legadas":["lau|50|EUR|2026-12-09T10:15"]}'),
  'posible_duplicado', '[ronda 5] la misma huella legada desde otro emisor es otro pago: entra, y queda un posible duplicado por confirmar');
select is((select count(*) from public.pagos where pagado_por = 'lau' and monto = 50), 2::bigint, 'quedan dos pagos de 50: el original y el del otro emisor (no se funden)');
insert into pagos(monto, moneda, pagado_por, huella) values (30, 'EUR', 'osv', 'm3');
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":30,"moneda":"EUR","fuente":"gmail","huella":"lau|id|m3","huellas_legadas":["m3"]}'),
  'guardado', 'una huella vieja de la otra persona no bloquea el pago propio');
select is((select count(*) from public.bitacora where tabla = 'pagos' and (despues ? 'bruto' or antes ? 'bruto')), 0::bigint,
  'la bitácora de pagos no copia bruto (registrar vigente es la de lista explícita)');
update perfil set respuestas = '{"conecta":{"pagos":"true"}}' where rol = 'lau';
select is(public.ingresar_pago_verificado(tprv.s('lau'), '{"estado":"cargo","monto":40,"moneda":"EUR","fuente":"gmail","huella":"lau|id|m4"}'),
  'connection_off', 'consentimiento estricto: el texto "true" no enciende la conexión');
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select tprv.denegado($q$select public.ingresar_pago_verificado('x', '{"estado":"cargo","monto":1}')$q$, 'la app no ejecuta ingresar_pago_verificado');
reset role;
set local request.jwt.claims to '{}';

-- ===== M5 [ronda 4]: la reserva de correo en plan se identifica también por la nota =====
select lives_ok($q$insert into public.plan(d, h, txt, origen, nota) values (6, '10:00', 'Museo', 'correo', 'Booking A1'), (6, '10:00', 'museo', 'correo', 'Booking B2')$q$,
  'dos reservas iguales salvo la nota (otra confirmación) no chocan con el índice');
select throws_ok($q$insert into public.plan(d, h, txt, origen, nota) values (6, '10:00', 'MUSEO', 'correo', 'Booking A1')$q$, '23505'::char(5), null::text,
  'la misma reserva con la misma nota sí choca (es repetida)');

-- ===== M5: el bloque DO aborta con duplicados y no deja nada a medias (7) =====
drop index public.hoteles_identidad_negocio, public.traslados_identidad_negocio, public.plan_identidad_correo;
insert into hoteles(ciudad, nombre, desde, hasta, confirmacion) values ('Roma', 'Hotel Dup', 3, 5, 'CONF1'), ('Roma', 'hotel dup', 3, 5, 'CONF1');
insert into traslados(d, de, a, boleto, sale, medio) values (4, 'A', 'B', 'BOL1', '10:00', 'tren'), (4, 'A', 'B', 'BOL1', '10:00', 'Tren');
insert into plan(d, h, txt, origen) values (4, '20:00', 'Cena dup', 'correo'), (4, '20:00', 'cena dup', 'correo');
select throws_like($q$do $x$
declare n int;
begin
  select count(*) into n from (select 1 from public.hoteles where confirmacion is not null and borrado is null group by lower(nombre), confirmacion, desde having count(*) > 1) d;
  if n > 0 then raise exception 'hoteles_identidad_negocio: % grupos de hoteles duplicados (nombre, confirmacion, desde). Revisa y borra o corrige con: select lower(nombre), confirmacion, desde, count(*) from public.hoteles where confirmacion is not null and borrado is null group by 1, 2, 3 having count(*) > 1', n; end if;
end $x$$q$, 'hoteles_identidad_negocio: 1 grupos%', 'hoteles duplicados: el bloque aborta con el conteo');
select throws_like($q$do $x$
declare n int;
begin
  select count(*) into n from (select 1 from public.traslados where boleto is not null and boleto <> 'in the email' and borrado is null group by boleto, d, de, a, coalesce(sale, ''), coalesce(lower(medio), '') having count(*) > 1) d;
  if n > 0 then raise exception 'traslados_identidad_negocio: % grupos de traslados duplicados (boleto, d, de, a, sale, medio). Revisa con: select boleto, d, de, a, sale, medio, count(*) from public.traslados where boleto is not null and boleto <> ''in the email'' and borrado is null group by 1, 2, 3, 4, 5, 6 having count(*) > 1', n; end if;
end $x$$q$, 'traslados_identidad_negocio: 1 grupos%', 'traslados duplicados: el bloque aborta con el conteo');
select throws_like($q$do $x$
declare n int;
begin
  select count(*) into n from (select 1 from public.plan where origen in ('correo', 'correo_llm') and borrado is null group by d, h, lower(txt), coalesce(nota, '') having count(*) > 1) d;
  if n > 0 then raise exception 'plan_identidad_correo: % grupos de reservas de correo duplicadas en plan (d, h, txt, nota). Revisa con: select d, h, lower(txt), coalesce(nota, ''''), count(*) from public.plan where origen in (''correo'', ''correo_llm'') and borrado is null group by 1, 2, 3, 4 having count(*) > 1', n; end if;
end $x$$q$, 'plan_identidad_correo: 1 grupos%', 'reservas de correo duplicadas: el bloque aborta con el conteo');
select is((select count(*) from pg_indexes where schemaname = 'public'
  and indexname in ('hoteles_identidad_negocio', 'traslados_identidad_negocio', 'plan_identidad_correo')), 0::bigint, 'tras el aborto no queda ningún índice a medias');
select is((select count(*) from public.hoteles where confirmacion = 'CONF1'), 2::bigint, 'los duplicados quedan como estaban, para revisarlos');
select lives_ok('select count(*) from public.hoteles', 'la transacción sigue utilizable después del aborto');
select throws_ok($q$create unique index hoteles_identidad_negocio on public.hoteles (lower(nombre), confirmacion, desde) where confirmacion is not null and borrado is null$q$,
  '23505'::char(5), null::text, 'sin el bloque, el índice fallaría con un error genérico (por eso va el bloque antes)');

-- ===== M7 [ronda 5]: las evidencias solo se agregan (6) =====
insert into lugares(id, nombre) values ('l1', 'Lugar uno');
insert into evidencias(lugar_id, campo, valor, fragmento, fuente_url, tipo_fuente, verificado, caduca) values
  ('l1', 'plato_osv', '{"tipo":"cita","verificado":false}', 'portada vieja', 'https://lugar.invalid/', 'web_oficial', now(), now() + interval '30 days');
select is(public.agregar_evidencias('l1', $j$[
  {"lugar_id":"l1","campo":"plato_osv","valor":{"tipo":"cita","verificado":false},"fragmento":"portada nueva","fuente_url":"https://lugar.invalid/","tipo_fuente":"web_oficial","verificado":"2026-12-09T10:00:00Z","caduca":"2027-01-09T10:00:00Z"}]$j$::jsonb),
  1, 'una lectura nueva agrega su cita');
select is((select count(*) from public.evidencias where lugar_id = 'l1'), 2::bigint, 'la cita vieja de la misma fuente sigue (nada se reemplaza)');
select is(public.agregar_evidencias('l1', '[]'::jsonb), 0, 'una lectura vacía no agrega nada');
select is((select count(*) from public.evidencias where lugar_id = 'l1'), 2::bigint, 'y tampoco borra nada');
select throws_ok($q$select public.agregar_evidencias('l1', '[{"lugar_id":"l1","campo":"pago","valor":"Solo efectivo","fragmento":"f","fuente_url":"https://lugar.invalid/","tipo_fuente":"web_oficial"}]'::jsonb)$q$,
  'P0001'::char(5), 'evidencia_no_permitida', 'una afirmación de texto libre (no cita) se rechaza');
select throws_ok($q$select public.agregar_evidencias('l1', '[{"lugar_id":"l2","campo":"x","valor":{"tipo":"cita"},"fragmento":"f","fuente_url":"https://otro.invalid/","tipo_fuente":"resena"}]'::jsonb)$q$,
  'P0001'::char(5), 'evidencia_fuera_de_lugar', 'una fila de otro lugar en el lote se rechaza');

-- ===== M8 [ronda 5]: vigia_aplicar (7) =====
select is(public.vigia_aplicar('roma:', '[{"id":"roma:1","tipo":"transporte","titulo":{"es":"a"},"accion":{"es":"b"},"fuente":"https://fuente.invalid","bruto":{"clave":"k1"}}]', null, now()),
  '{"altas":1,"bajas":0,"canceladas":0,"vencidas":0}'::jsonb, 'una corrida al día da de alta su aviso');
select is(public.vigia_aplicar('roma:', '[{"id":"roma:2","tipo":"transporte","titulo":{"es":"a"},"accion":{"es":"b"},"fuente":"https://fuente.invalid"}]', null, now() - interval '10 minutes'),
  to_jsonb('obsoleto'::text), 'una corrida atrasada responde obsoleto');
select is((select count(*) from public.entorno where id = 'roma:2'), 0::bigint, 'la corrida atrasada no escribe altas');
select is(public.vigia_aplicar('roma:', '[]', null, now() + interval '10 minutes'), '{"altas":0,"bajas":0,"canceladas":0,"vencidas":0}'::jsonb,
  'una lectura vacía (o parcial) no da de baja lo que no aparece');
select is(public.vigia_aplicar('roma:', '[]', array['k1'], now() + interval '20 minutes'), '{"altas":0,"bajas":1,"canceladas":1,"vencidas":0}'::jsonb,
  'la cancelación explícita en la fuente sí da de baja');
select is((select revisado from public.entorno where id = 'roma:1'), now(), 'la baja no toca la marca de revisión del aviso');
select throws_ok($q$select public.vigia_aplicar('Roma', '[]', null, now())$q$, 'P0001'::char(5), 'prefijo', 'un prefijo mal formado se rechaza');

-- ===== M3: cuota_consumir con 3 y 4 argumentos (6) =====
select ok(to_regprocedure('public.cuota_consumir(text,integer,integer)') is null, 'la firma de 3 argumentos ya no existe (sin llamadas ambiguas)');
set local role service_role;
select is(public.cuota_consumir('t07', 60, 5), true, 'con 3 argumentos cuenta peso 1');
select is(public.cuota_consumir('t07', 60, 5, 4), true, 'con peso 4 llega justo al tope (1 + 4 = 5)');
select is(public.cuota_consumir('t07', 60, 5), false, 'la siguiente pasa del tope');
select throws_ok($q$select public.cuota_consumir('t07', 60, 5, 0)$q$, 'P0001'::char(5), 'cuota: parámetros', 'un peso 0 se rechaza');
reset role;
select is((select n from public.cuotas where clave = 't07'), 6, 'el contador suma los pesos');

select * from finish();
rollback;
