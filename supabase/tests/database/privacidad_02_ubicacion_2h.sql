-- pgTAP privacidad_02 · «La ubicación se borra sola a las 2 horas»: se prueban las DOS mitades por separado.
--   (a) OCULTAR: la política de lectura de posiciones deja de devolver la fila a las 2 h (al otro Y al dueño), al instante.
--   (b) BORRAR de verdad: el trabajo programado de pg_cron «borrar-posiciones-2h» (cada 5 min) elimina la fila del disco.
-- Entre (a) y (b) pasan hasta 5 minutos en que la fila existe físicamente pero ya no es legible: se mide aquí.
-- Correr: docker exec -i supabase_db_insieme_ronda_app psql -U postgres -d postgres -X -At < supabase/tests/database/privacidad_02_ubicacion_2h.sql
begin;
select plan(14);

delete from miembros;   -- también corre sobre una base con la semilla de contrato (se deshace al final)
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}'), ('lau', '{"conecta":{"ubicacion":true}}')
  on conflict (rol) do update set respuestas = excluded.respuestas;
do $$ begin if to_regclass('private.ubicacion_desde') is not null then delete from private.ubicacion_desde; insert into private.ubicacion_desde select r, now() - interval '5 hours' from unnest(array['osv','lau']) r; end if; end $$;
delete from public.posiciones;
-- Se escribe sin el filtro de entrada (que descarta capturas viejas) solo para simular el paso del tiempo.
alter table posiciones disable trigger t_posicion_permitida;
insert into posiciones(rol, lat, lng, t, capturada_en, recibida_en) values
  ('osv', 41.9, 12.5, now() - interval '1 hour 59 minutes', now() - interval '1 hour 59 minutes', now() - interval '1 hour 59 minutes'),
  ('lau', 41.8, 12.4, now() - interval '2 hours 1 minute',  now() - interval '2 hours 1 minute',  now() - interval '2 hours 1 minute');
alter table posiciones enable trigger t_posicion_permitida;

select is((select count(*) from public.posiciones), 2::bigint, 'premisa: hay dos filas en disco (1 h 59 min y 2 h 1 min)');

-- (a) OCULTAR
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.posiciones where rol = 'osv'), 1::bigint, '(a) a 1 h 59 min la fila de osv sigue legible');
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, '(a) a 2 h 1 min la fila de lau YA NO es legible para osv (la política la oculta)');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, '(a) ni siquiera su dueña (lau) la lee a las 2 h 1 min');
select is((select count(*) from public.posiciones where rol = 'osv'), 1::bigint, '(a) lau lee la de osv a 1 h 59 min');
reset role;
select is((select count(*) from public.posiciones where rol = 'lau'), 1::bigint, '(a) pero la fila de lau SIGUE FÍSICAMENTE en la tabla (solo está oculta) hasta que corra el trabajo programado');

-- (b) BORRAR: el trabajo programado existe, está activo y corre cada 5 min
select is((select count(*) from cron.job where jobname = 'borrar-posiciones-2h' and active and schedule = '*/5 * * * *'), 1::bigint, '(b) existe el trabajo pg_cron borrar-posiciones-2h, activo, cada 5 minutos');
select ok((select command from cron.job where jobname = 'borrar-posiciones-2h') like '%delete from public.posiciones where t < now() - interval ''2 hours''%', '(b) su orden es un DELETE real (no un UPDATE ni un borrado suave) con corte a las 2 h');
-- Se ejecuta tal cual la orden que guarda cron.job (lo que haría pg_cron en su siguiente tic).
do $$ begin execute (select command from cron.job where jobname = 'borrar-posiciones-2h'); end $$;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, '(b) tras el trabajo, la fila de 2 h 1 min ya no existe en disco');
select is((select count(*) from public.posiciones where rol = 'osv'), 1::bigint, '(b) y la de 1 h 59 min NO se tocó');

-- Un aviso nuevo con captura de hace 3 h no se guarda siquiera (filtro de entrada)
insert into public.posiciones(rol, lat, lng, t) values ('lau', 1, 1, now() - interval '3 hours');
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'una captura de hace 3 h que llega ahora se descarta en la entrada');

-- Consentimiento: apagar «Mi ubicación» borra al instante (sin esperar a las 2 h)
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$update public.perfil set respuestas = '{"conecta":{"ubicacion":false}}' where rol = 'osv'$q$, 'osv apaga su ubicación');
reset role;
select is((select count(*) from public.posiciones where rol = 'osv'), 0::bigint, 'al apagarla, la fila de osv se borra físicamente al instante');
select is((select count(*) from public.posiciones), 0::bigint, 'queda la tabla sin posiciones');

select * from finish();
rollback;
