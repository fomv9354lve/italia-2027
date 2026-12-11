-- pgTAP 04 · Voto sellado de Comer.
-- Deriva de schema.sql: política leer_sellado de votos (propio, o los dos enviaron, o el slot ya no está abierto),
-- leer de votos_enviados (la marca del otro solo si yo ya envié), triggers voto_no_tras_enviar y enviar_exige_voto,
-- borrar_voto (solo el propio) y revoke update/delete de votos_enviados.
begin;
select plan(29);

create schema tprv;
grant usage on schema tprv to anon, authenticated;
create function tprv.filas(t text) returns bigint language plpgsql as $f$
declare n bigint;
begin execute format('select count(*) from public.%I', t) into n; return n; exception when insufficient_privilege then return 0; end $f$;
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
create function tprv.rechazado(p_sql text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, 'P0001'::char(5), p_msg, p_desc); end $f$;
grant execute on function tprv.filas(text), tprv.denegado(text, text), tprv.rechazado(text, text, text) to anon, authenticated;

insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into lugares(id, nombre) values ('l1', 'Lugar uno'), ('l2', 'Lugar dos');
-- s1: abierto, ambos votaron, nadie envió. s2: abierto, osv ya envió. s3: ya elegido (no abierto), ambos votaron sin enviar.
-- s4: abierto, solo lau votó. s5: abierto, osv no votó.
insert into slots(id, d, momento, estado) values
  ('s1', 4, 'cena', 'abierto'), ('s2', 4, 'comida', 'abierto'), ('s3', 5, 'cena', 'elegido'),
  ('s4', 6, 'cena', 'abierto'), ('s5', 7, 'cena', 'abierto');
insert into candidatas(slot_id, lugar_id) values
  ('s1','l1'), ('s2','l1'), ('s2','l2'), ('s3','l1'), ('s4','l1'), ('s5','l1');
insert into votos(slot_id, lugar_id, rol, valor) values
  ('s1','l1','osv','si'), ('s1','l1','lau','veto'),
  ('s2','l1','osv','si'), ('s2','l1','lau','si'),
  ('s3','l1','osv','si'), ('s3','l1','lau','si'),
  ('s4','l1','lau','veto');
insert into votos_enviados(slot_id, rol) values ('s2', 'osv');

-- r9 (k): caso contrario, sin los tres acuerdos firmados el servidor rechaza votar y enviar en una cena (ancla por omisión); borrar un voto propio sigue permitido.
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s5', 'l1', 'osv', 'si')$q$, 'Faltan las reglas aceptadas por los dos', 'r9: sin los acuerdos firmados no se vota en una cena');
select tprv.rechazado($q$insert into public.votos_enviados(slot_id, rol) values ('s1', 'osv')$q$, 'Faltan las reglas aceptadas por los dos', 'r9: sin los acuerdos firmados no se envía en una cena');
reset role;
-- r9 (k): el servidor solo deja votar una comida ancla (la marcada o la cena) si los dos firmaron veto, elige y empate, y solo decide un empate
-- con el primer turno acordado. Se firman aquí, como servidor, para que el resto de esta prueba mida lo suyo; el caso contrario va justo antes.
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing;
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'primer_turno', 'lau', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing;
update acuerdos set version = version where id in ('veto', 'elige', 'empate');

-- Premisa (1): el voto de lau en s2 existe.
select is((select count(*) from public.votos where slot_id = 's2' and rol = 'lau'), 1::bigint, 'premisa: el voto de lau en s2 existe');

-- ===== osv antes de que lau envíe =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.votos where slot_id = 's1' and rol = 'osv'), 1::bigint, 'osv ve su propio voto en s1');
select is((select count(*) from public.votos where slot_id = 's1' and rol = 'lau'), 0::bigint, 'osv no ve el voto de lau en s1 (nadie envió)');
select is((select count(*) from public.votos where slot_id = 's2' and rol = 'lau'), 0::bigint, 'osv no ve el voto de lau en s2 aunque él ya envió (lau no)');
select is((select count(*) from public.votos where slot_id = 's3' and rol = 'lau'), 0::bigint, 'cerrar el slot no revela el voto de lau en s3 (no constan los dos envíos)');
select is((select count(*) from public.votos_enviados where slot_id = 's2' and rol = 'osv'), 1::bigint, 'osv ve su marca de envío en s2');
select tprv.rechazado($q$insert into public.votos_enviados(slot_id, rol) values ('s5', 'osv')$q$, 'Vota al menos una opción antes de enviar', 'no se envía sin votar');
select tprv.rechazado($q$update public.votos set valor = 'veto' where slot_id = 's2' and rol = 'osv'$q$, 'Tu voto de este lugar ya se envió', 'osv no cambia un voto ya enviado');
select tprv.rechazado($q$delete from public.votos where slot_id = 's2' and rol = 'osv'$q$, 'Tu voto de este lugar ya se envió', 'osv no borra un voto ya enviado');
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s2', 'l2', 'osv', 'si')$q$, 'Tu voto de este lugar ya se envió', 'osv no añade votos tras enviar');
select tprv.denegado($q$update public.votos_enviados set t = now()$q$, 'osv no edita marcas de envío');
select tprv.denegado($q$delete from public.votos_enviados$q$, 'osv no borra marcas de envío');
select tprv.denegado($q$insert into public.votos_enviados(slot_id, rol) values ('s4', 'lau')$q$, 'osv no envía por lau');
select is_empty($q$delete from public.votos where slot_id = 's4' returning 1$q$, 'osv no borra el voto de lau (ni lo ve)');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('s1', 'osv')$q$, 'osv envía su voto en s1');

-- ===== lau: osv ya envió s1 y s2, ella no =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.votos where slot_id = 's1' and rol = 'osv'), 0::bigint, 'lau no ve el voto de osv en s1 aunque osv ya envió');
select is((select count(*) from public.votos_enviados where slot_id = 's1' and rol = 'osv'), 0::bigint, 'lau no sabe que osv envió en s1 (la marca no se ve antes de enviar)');
select is((select count(*) from public.votos_enviados where slot_id = 's2' and rol = 'osv'), 0::bigint, 'lau no ve la marca de osv en s2');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('s1', 'lau')$q$, 'lau envía su voto en s1');
select is((select count(*) from public.votos where slot_id = 's1' and rol = 'osv'), 1::bigint, 'ya enviaron los dos: lau ve el voto de osv en s1');
select is((select count(*) from public.votos_enviados where slot_id = 's1' and rol = 'osv'), 1::bigint, 'ya enviaron los dos: lau ve la marca de osv en s1');
select tprv.rechazado($q$update public.votos set valor = 'si' where slot_id = 's1' and rol = 'lau'$q$, 'Tu voto de este lugar ya se envió', 'lau no cambia su voto tras enviar');

-- ===== osv después de que los dos enviaron =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.votos where slot_id = 's1' and rol = 'lau'), 1::bigint, 'ya enviaron los dos: osv ve el voto de lau en s1');
select is((select count(*) from public.votos_enviados where slot_id = 's1' and rol = 'lau'), 1::bigint, 'ya enviaron los dos: osv ve la marca de lau en s1');

-- ===== anónimo =====
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is(tprv.filas('votos'), 0::bigint, 'anónimo no lee votos');
select is(tprv.filas('votos_enviados'), 0::bigint, 'anónimo no lee marcas de envío');

-- ===== El voto de lau en s4 sobrevivió al intento de osv =====
reset role;
select is((select count(*) from public.votos where slot_id = 's4' and rol = 'lau'), 1::bigint, 'el voto de lau en s4 sigue ahí');

select * from finish();
rollback;
