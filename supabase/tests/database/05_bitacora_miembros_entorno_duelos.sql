-- pgTAP 05 · Bitácora sin votos, credenciales con alcance, entorno para osv y duelos sellados.
-- Deriva de schema.sql: política leer de bitacora (tabla <> 'votos'), grant select por columnas en miembros,
-- credenciales con alcance de 2026-12-09_codex_sql.sql (emitir_credencial / verificar_credencial; mi_token ya no existe), política leer de entorno (para = 'ambos' o rol osv), leer_sellada/responder de respuestas_duelo
-- y trigger respuesta_duelo_propia (vio_otro lo fija el servidor).
begin;
select plan(29);

create schema tprv;
grant usage on schema tprv to anon, authenticated, service_role;
create table tprv.sec (k text primary key, v text not null);
grant select, insert on tprv.sec to authenticated, service_role;
create function tprv.rechazado(p_sql text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, 'P0001'::char(5), p_msg, p_desc); end $f$;
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
grant execute on function tprv.rechazado(text, text, text), tprv.denegado(text, text) to anon, authenticated;

insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into lugares(id, nombre) values ('l1', 'Lugar uno'), ('l2', 'Lugar dos');
insert into slots(id, d, momento) values ('s1', 4, 'cena');
insert into candidatas(slot_id, lugar_id) values ('s1', 'l1'), ('s1', 'l2');
insert into votos(slot_id, lugar_id, rol, valor) values ('s1', 'l1', 'osv', 'si'), ('s1', 'l1', 'lau', 'veto');
insert into entorno(id, tipo, titulo, accion, fuente, revisado, para) values
  ('e1', 'clima', '{"es":"t"}', '{"es":"a"}', 'https://ejemplo.invalid', now(), 'ambos'),
  ('e2', 'seguridad', '{"es":"t"}', '{"es":"a"}', 'https://ejemplo.invalid', now(), 'osv');
insert into duelos(id, semana, a_lugar, b_lugar, mostrar_otro_primero) values
  ('00000000-0000-0000-0000-0000000000d1', date '2026-12-14', 'l1', 'l2', false),
  ('00000000-0000-0000-0000-0000000000d2', date '2026-12-21', 'l1', 'l2', true);
insert into respuestas_duelo(duelo_id, rol, eleccion) values
  ('00000000-0000-0000-0000-0000000000d1', 'osv', 'a'), ('00000000-0000-0000-0000-0000000000d2', 'osv', 'a');

-- Premisa (1): la bitácora guarda votos (la registra un trigger security definer); si no, "0 votos" no probaría nada.
select ok((select count(*) from public.bitacora where tabla = 'votos') >= 1, 'premisa: la bitácora tiene filas de votos');

-- ===== osv =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.bitacora where tabla = 'votos'), 0::bigint, 'osv no ve votos en la bitácora');
select ok((select count(*) from public.bitacora where tabla = 'slots') >= 1, 'osv sí ve otros cambios en la bitácora');
-- r9 (k): caso contrario, sin los tres acuerdos firmados no vota; ya firmados (como servidor), vota (la comprobación de siempre).
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s1', 'l2', 'osv', 'si')$q$, 'Faltan las reglas aceptadas por los dos', 'r9: sin los acuerdos firmados osv no vota otra candidata');
reset role;
-- r9 (k): el servidor solo deja votar una comida ancla (la marcada o la cena) si los dos firmaron veto, elige y empate, y solo decide un empate
-- con el primer turno acordado. Se firman aquí, como servidor, para que el resto de esta prueba mida lo suyo; el caso contrario va justo antes.
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing;
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'primer_turno', 'lau', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing;
update acuerdos set version = version where id in ('veto', 'elige', 'empate');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s1', 'l2', 'osv', 'si')$q$, 'osv vota otra candidata');
select is((select count(*) from public.bitacora where tabla = 'votos'), 0::bigint, 'el voto nuevo tampoco aparece en la bitácora');
select lives_ok($q$insert into public.hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'Hotel de prueba', 3, 5)$q$, 'osv inserta un hotel');
select is((select quien from public.bitacora where tabla = 'hoteles' and accion = 'INSERT' order by id desc limit 1), 'osv', 'la bitácora anota quién lo hizo');
select is((select count(email) from public.miembros), 2::bigint, 'osv lee los dos miembros (columnas permitidas)');
select tprv.denegado('select token_ingesta from public.miembros', 'osv no lee token_ingesta');
select tprv.denegado('select * from public.miembros', 'osv no lee miembros con select *');
do $d$ begin begin execute $q$update public.miembros set token_ingesta = 'robado' where rol = 'lau'$q$; exception when others then null; end; end $d$;
do $d$ begin begin execute $q$update public.miembros set token_ingesta = 'robado' where rol = 'osv'$q$; exception when others then null; end; end $d$;
do $d$ begin begin execute $q$delete from public.miembros$q$; exception when others then null; end; end $d$;
do $d$ begin begin execute $q$insert into public.miembros(email, rol, nombre) values ('ajeno@prueba.invalid', 'lau', 'X')$q$; exception when others then null; end; end $d$;
select lives_ok($q$insert into tprv.sec select 'osv', public.emitir_credencial('calendario')$q$, 'osv emite su credencial del calendario (sustituye a mi_token)');
select is((select count(*) from public.entorno), 2::bigint, 'osv ve los avisos para ambos y los suyos');

-- ===== lau =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into tprv.sec select 'lau', public.emitir_credencial('pagos')$q$, 'lau emite su credencial de pagos');
select is((select count(*) from public.entorno), 1::bigint, 'lau no ve los avisos marcados para osv');
select is((select count(*) from public.respuestas_duelo where duelo_id = '00000000-0000-0000-0000-0000000000d1'), 0::bigint, 'lau no ve la respuesta de osv en un duelo sellado');
select is((select count(*) from public.respuestas_duelo where duelo_id = '00000000-0000-0000-0000-0000000000d2'), 1::bigint, 'lau ve la respuesta de osv en un duelo que muestra al otro primero');
select lives_ok($q$insert into public.respuestas_duelo(duelo_id, rol, eleccion, vio_otro) values ('00000000-0000-0000-0000-0000000000d1', 'lau', 'b', true)$q$, 'lau responde el duelo 1 (intenta fijar vio_otro = true)');
select lives_ok($q$insert into public.respuestas_duelo(duelo_id, rol, eleccion, vio_otro) values ('00000000-0000-0000-0000-0000000000d2', 'lau', 'b', false)$q$, 'lau responde el duelo 2 (intenta fijar vio_otro = false)');
select is((select count(*) from public.respuestas_duelo where duelo_id = '00000000-0000-0000-0000-0000000000d1'), 2::bigint, 'ya respondieron los dos: lau ve ambas del duelo 1');
select tprv.rechazado($q$insert into public.respuestas_duelo(duelo_id, rol, eleccion) values ('00000000-0000-0000-0000-0000000000d1', 'osv', 'b')$q$, 'Solo puedes responder por ti', 'lau no responde por osv');

-- ===== Superusuario: lo que dejaron los intentos (con o sin error) y lo que fijó el servidor =====
reset role;
select is((select count(*) from public.miembros where token_ingesta is not null), 0::bigint, 'nadie pudo poner un token heredado desde la app');
select is((select count(*) from public.miembros), 2::bigint, 'miembros sigue con 2 filas (ni borrado ni alta desde la app)');
select is((select vio_otro from public.respuestas_duelo where rol = 'lau' and duelo_id = '00000000-0000-0000-0000-0000000000d2'), true, 'el servidor fijó vio_otro = true (el cliente mandó false)');
select is((select vio_otro from public.respuestas_duelo where rol = 'lau' and duelo_id = '00000000-0000-0000-0000-0000000000d1'), false, 'el servidor fijó vio_otro = false (el cliente mandó true)');
set local role service_role;
select is(public.verificar_credencial((select v from tprv.sec where k = 'osv'), 'calendario'), 'osv', 'la credencial de osv abre su calendario');
select is(public.verificar_credencial((select v from tprv.sec where k = 'osv'), 'pagos'), null::text, 'la credencial del calendario no registra pagos (alcance)');
select is(public.verificar_credencial((select v from tprv.sec where k = 'lau'), 'pagos'), 'lau', 'la credencial de pagos identifica a lau');
select is(public.verificar_credencial((select v from tprv.sec where k = 'lau'), 'calendario'), null::text, 'la credencial de pagos no abre el calendario (alcance)');
reset role;

select * from finish();
rollback;
