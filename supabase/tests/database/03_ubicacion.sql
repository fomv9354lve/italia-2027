-- pgTAP 03 · Ubicación: solo la propia se escribe, se lee 2 h, no se guarda con «Mi ubicación» apagado,
-- y apagarla borra la posición guardada.
-- Deriva de schema.sql: políticas de posiciones (leer con t > now() - 2 h), triggers fila_propia,
-- posicion_permitida (no guarda si perfil.respuestas.conecta.ubicacion es falso; recorta t al futuro) y borra_posicion_si_apaga.
begin;
select plan(17);

create schema tprv;
grant usage on schema tprv to anon, authenticated;
create function tprv.filas(t text) returns bigint language plpgsql as $f$
begin return (select count(*) from public.posiciones); exception when insufficient_privilege then return 0; end $f$;
create function tprv.rechazado(p_sql text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, 'P0001'::char(5), p_msg, p_desc); end $f$;
grant execute on function tprv.filas(text), tprv.rechazado(text, text, text) to anon, authenticated;

insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}'), ('lau', '{"conecta":{"ubicacion":true}}');
-- La ubicación se encendió hace 1 h (con codex_sql, una captura anterior a encenderla no entra; aquí todo pasa en un instante).
do $$ begin
  if to_regclass('private.ubicacion_desde') is not null then update private.ubicacion_desde set desde = now() - interval '1 hour'; end if;
end $$;
-- Posición de osv que se guardó hace 3 h y ya envejeció. Se escribe sin el filtro de entrada (2026-12-09_codex_sql.sql),
-- que hoy descartaría una captura así: aquí solo se simula el paso del tiempo para probar la lectura de 2 h.
alter table posiciones disable trigger t_posicion_permitida;
insert into posiciones(rol, lat, lng, t, capturada_en, recibida_en)
  values ('osv', 41.9, 12.5, now() - interval '3 hours', now() - interval '3 hours', now() - interval '3 hours');
alter table posiciones enable trigger t_posicion_permitida;

-- Premisa (1): la posición vieja existe en la tabla.
select is((select count(*) from public.posiciones where rol = 'osv'), 1::bigint, 'premisa: la posición vieja de osv existe');

-- ===== lau =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.posiciones(rol, lat, lng, t) values ('lau', 41.9, 12.5, now() - interval '1 minute')$q$, 'lau escribe su posición');
select is((select count(*) from public.posiciones where rol = 'lau'), 1::bigint, 'lau lee su posición');
select is((select count(*) from public.posiciones where rol = 'osv'), 0::bigint, 'la posición de osv con más de 2 h ya no se lee');
select lives_ok($q$update public.posiciones set lat = 42, t = now() where rol = 'lau'$q$, 'lau actualiza su posición');

-- ===== osv =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.posiciones where rol = 'lau'), 1::bigint, 'osv lee la posición reciente de lau (se comparte a propósito)');
select tprv.rechazado($q$update public.posiciones set lat = 0 where rol = 'lau'$q$, 'Solo puedes cambiar lo tuyo', 'osv no mueve la posición de lau');
select tprv.rechazado($q$delete from public.posiciones where rol = 'lau'$q$, 'Solo puedes cambiar lo tuyo', 'osv no borra la posición de lau');
select tprv.rechazado($q$insert into public.posiciones(rol, lat, lng) values ('lau', 1, 1) on conflict (rol) do nothing$q$, 'Solo puedes cambiar lo tuyo', 'osv no inserta la posición de lau');

-- ===== anónimo =====
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is(tprv.filas('posiciones'), 0::bigint, 'anónimo no lee posiciones');

-- ===== El servidor (OwnTracks/ingest): capturas futuras y caducadas se descartan =====
reset role;
update public.posiciones set lat = 7, t = now() + interval '10 hours' where rol = 'lau';
select ok((select t <= now() and lat <> 7 from public.posiciones where rol = 'lau'), 'una captura con hora futura se descarta (no alarga las 2 h)');
delete from public.posiciones where rol = 'osv';
insert into public.posiciones(rol, lat, lng, t) values ('osv', 41.9, 12.5, now() - interval '3 hours');
select is((select count(*) from public.posiciones where rol = 'osv'), 0::bigint, 'una captura de hace 3 h que llega ahora se descarta (no recibe la hora actual)');

-- ===== Apagar «Mi ubicación» borra de verdad y bloquea nuevas =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$update public.perfil set respuestas = '{"conecta":{"ubicacion":false}}' where rol = 'lau'$q$, 'lau apaga su ubicación');
reset role;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'al apagar, la posición guardada de lau se borró');
insert into public.posiciones(rol, lat, lng) values ('lau', 1, 1);
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'con ubicación apagada el servidor no guarda ninguna posición (OwnTracks/ingest)');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.posiciones(rol, lat, lng) values ('lau', 2, 2)$q$, 'lau intenta escribir con la ubicación apagada (sin error, no se guarda)');
reset role;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'y tampoco se guardó lo que escribió ella');

select * from finish();
rollback;
