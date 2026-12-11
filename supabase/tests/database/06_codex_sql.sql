-- pgTAP 06 · Hallazgos A1–A4 y M1 de Codex ronda 2 (supabase/migraciones/2026-12-09_codex_sql.sql).
-- Requiere schema.sql + 2026-12-09_endurecer.sql + 2026-12-09_codex_sql.sql. Dominio .invalid: sin datos reales.
-- pgTAP corre en UNA transacción: las carreras se simulan con el orden inverso de los pasos y se prueba que los dos caminos
-- toman el MISMO bloqueo (fila del slot «For Update» vía pgrowlocks; bloqueo por rol vía pg_locks). Receta con dos sesiones al final.
begin;
select plan(161);

create schema tprv;
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
create function tprv.rechazado(p_sql text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, 'P0001'::char(5), p_msg, p_desc); end $f$;
create function tprv.filas(t text) returns bigint language plpgsql as $f$
declare n bigint; begin execute format('select count(*) from public.%I', t) into n; return n;
exception when insufficient_privilege then return 0; end $f$;
create function tprv.rpcs() returns regprocedure[] language sql as $f$
  select array['public.vincular_miembro()', 'public.emitir_credencial(text,text)', 'public.revocar_credencial(text)',
    'public.mis_credenciales()', 'public.verificar_credencial(text,text)', 'public.aprobar_acuerdo(text,integer,boolean)',
    'public.elegir_slot(text,text)', 'public.reabrir_slot(text,boolean)',
    'public.reservar_slot(text,text,integer,text,text)']::regprocedure[]
$f$;
-- ¿Esta sesión tiene el bloqueo de ubicación de ese rol? (advisory lock de 64 bits: classid = alto, objid = bajo)
create function tprv.bloqueo_ubicacion(p_rol text) returns boolean language sql as $f$
  select exists (select 1 from pg_catalog.pg_locks l
    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.objsubid = 1
      and ((l.classid::bigint << 32) | l.objid::bigint) = hashtextextended('insieme:ubicacion:' || p_rol, 0))
$f$;
-- Modos de bloqueo sobre la fila de un slot (pgrowlocks; se instala dentro de la transacción y se deshace al final).
create extension if not exists pgrowlocks with schema tprv;
create function tprv.modos(p_slot text) returns text[] language sql as $f$
  select coalesce((select l.modes from tprv.pgrowlocks('public.slots') l join public.slots s on s.ctid = l.locked_row
                    where s.id = p_slot), '{}')
$f$;
create table tprv.sec (k text primary key, v text not null);
grant usage on schema tprv to anon, authenticated, service_role;
grant execute on all functions in schema tprv to anon, authenticated, service_role;
grant select, insert on tprv.sec to authenticated, service_role;

-- ===== Datos (sin JWT: el servidor) =====
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'osv@prueba.invalid', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'lau@prueba.invalid', null),      -- miembro nuevo, aún sin confirmar
  ('aaaaaaaa-0000-0000-0000-000000000003', 'ajeno@prueba.invalid', now());
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', null);
insert into lugares(id, nombre) values ('l1', 'Lugar uno'), ('l2', 'Lugar dos'), ('l3', 'Lugar tres');
delete from aprobaciones;
insert into acuerdos(id, texto) values ('veto', 'v'), ('elige', 'e'), ('empate', 't'), ('candado', 'c') on conflict (id) do nothing;
update acuerdos set version = version;
insert into slots(id, d, momento, ancla, estado, elegido) values
  ('a1', 4, 'cena', true, 'abierto', null), ('a2', 5, 'cena', true, 'abierto', null),
  ('n1', 6, 'comida', false, 'abierto', null), ('n2', 6, 'aperitivo', false, 'abierto', null),
  ('r1', 7, 'cena', true, 'reservado', 'l1'), ('c1', 8, 'cena', true, 'elegido', 'l1'),
  ('v1', 9, 'cena', true, 'abierto', null), ('v2', 10, 'cena', true, 'abierto', null),
  ('v3', 11, 'cena', true, 'abierto', null);
insert into candidatas(slot_id, lugar_id) values
  ('a1','l1'), ('a1','l2'), ('a1','l3'), ('a2','l1'), ('a2','l2'), ('n1','l1'), ('n2','l1'), ('n2','l2'),
  ('r1','l1'), ('c1','l1'), ('v1','l1'), ('v1','l2'), ('v2','l1'), ('v3','l1');
-- Voto de osv en v3 sin pasar por el trigger (no toca la fila del slot): sirve para probar que ENVIAR toma el bloqueo.
alter table votos disable trigger t_voto_guardia;
insert into votos(slot_id, lugar_id, rol, valor) values ('v3', 'l1', 'osv', 'si');
alter table votos enable trigger t_voto_guardia;
-- Perfiles sin pasar por el trigger de ubicación: así ningún bloqueo por rol está tomado al empezar.
alter table perfil disable trigger t_ubicacion_apagada;
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}'), ('lau', '{"conecta":{"ubicacion":true}}');
alter table perfil enable trigger t_ubicacion_apagada;

-- ===== M1: auxiliares y permisos =====
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where (n.nspname = 'private' or p.oid::regprocedure = any(tprv.rpcs()))
    and not exists (select 1 from unnest(p.proconfig) c where c in ('search_path=""', 'search_path='))),
  0::bigint, 'M1: todas las funciones de private y las RPC nuevas fijan search_path vacío');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
  where (n.nspname = 'private' or p.oid::regprocedure = any(tprv.rpcs())) and a.grantee = 0 and a.privilege_type = 'EXECUTE'),
  0::bigint, 'M1: ninguna función de private ni RPC nueva se ejecuta por PUBLIC');
select is((select count(*) from unnest(tprv.rpcs()) f where has_function_privilege('anon', f, 'execute')),
  0::bigint, 'M1: anónimo no ejecuta ninguna RPC nueva');
select ok(not has_function_privilege('authenticated', 'public.verificar_credencial(text,text)', 'execute'),
  'A1: la app no ejecuta verificar_credencial');
select ok(has_function_privilege('service_role', 'public.verificar_credencial(text,text)', 'execute'),
  'A1: la llave de servicio sí ejecuta verificar_credencial');
select ok(to_regprocedure('public.mi_token()') is null, 'A1: mi_token (token con todos los permisos) ya no existe');
select is((select column_default from information_schema.columns
  where table_schema = 'public' and table_name = 'miembros' and column_name = 'token_ingesta')::text, null::text,
  'A1: un miembro nuevo ya no recibe token heredado');

-- ===== M1: vincular auth.uid() al miembro =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is(tprv.filas('slots'), 0::bigint, 'M1: miembro nuevo sin vincular no lee nada (el correo del JWT no basta)');
select tprv.denegado('select public.vincular_miembro()', 'M1: con el correo sin confirmar no se vincula');
reset role;
update auth.users set email_confirmed_at = now() where id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","email":"ajeno@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.denegado('select public.vincular_miembro()', 'M1: un ajeno (correo fuera de miembros) no se vincula');
select is(private.ronda_slot('a1'), null::integer, 'M1: un ajeno no lee la ronda de un slot por el auxiliar');
select is(private.ronda_revelada('a1', 1), false, 'M1: ni si una ronda está revelada');
select is(private.ubicacion_consentida('osv'), false, 'M1: ni el consentimiento de ubicación de otro');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado('select public.vincular_miembro()', 'M1: anónimo no ejecuta vincular_miembro');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is(public.vincular_miembro(), 'lau', 'M1: miembro nuevo con correo confirmado se vincula');
select ok(tprv.filas('slots') >= 1, 'M1: ya vinculada, lau lee');
select is(public.vincular_miembro(), 'lau', 'M1: vincular otra vez no cambia nada');
reset role;
update miembros set user_id = 'aaaaaaaa-0000-0000-0000-0000000000ff' where rol = 'lau';
set local role authenticated;
select tprv.denegado('select public.vincular_miembro()', 'M1: no se toma un miembro ya vinculado a otra cuenta');
select is(tprv.filas('slots'), 0::bigint, 'M1: con el miembro vinculado a otra cuenta, el JWT de lau no entra');
reset role;
update miembros set user_id = 'aaaaaaaa-0000-0000-0000-000000000002' where rol = 'lau';
set local role authenticated;
select tprv.denegado($q$select private.resultado_slot('a1', 1)$q$, 'M1: los auxiliares internos no se ejecutan desde la app');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado('select private.mi_rol()', 'M1: anónimo no entra al esquema private');

-- ===== A1: credenciales con alcance =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into tprv.sec select 'cal', public.emitir_credencial('calendario', 'Google Calendar')$q$, 'A1: osv emite la credencial del calendario');
select lives_ok($q$insert into tprv.sec select 'pag', public.emitir_credencial('pagos')$q$, 'A1: osv emite la credencial de pagos');
select tprv.rechazado($q$select public.emitir_credencial('todo')$q$, 'Alcance no válido', 'A1: no existe una credencial con todos los permisos');
select tprv.denegado('select count(*) from private.credenciales', 'A1: la app no lee la tabla de credenciales');
select tprv.denegado($q$select public.verificar_credencial('x', 'calendario')$q$, 'A1: la app no verifica credenciales');
select is((select count(*) from public.mis_credenciales() where revocada is null), 2::bigint, 'A1: osv ve sus dos credenciales activas, sin secreto');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.mis_credenciales()), 0::bigint, 'A1: lau no ve las credenciales de osv');
reset role;
select is((select count(*) from private.credenciales c join tprv.sec s on c.hash = sha256(convert_to(s.v, 'UTF8'))), 2::bigint,
  'A1: se guarda el hash sha256 de cada credencial');
select is((select count(*) from private.credenciales c cross join tprv.sec s where strpos(to_jsonb(c)::text, s.v) > 0), 0::bigint,
  'A1: el secreto no se guarda en claro');
set local role service_role;
select is(public.verificar_credencial((select v from tprv.sec where k = 'cal'), 'calendario'), 'osv', 'A1: el calendario abre el calendario');
select is(public.verificar_credencial((select v from tprv.sec where k = 'cal'), 'pagos'), null::text, 'A1: el enlace del calendario no registra pagos');
select is(public.verificar_credencial((select v from tprv.sec where k = 'cal'), 'posicion'), null::text, 'A1: el enlace del calendario no escribe posición');
select is(public.verificar_credencial((select v from tprv.sec where k = 'cal'), 'agente'), null::text, 'A1: el enlace del calendario no usa el agente');
select is(public.verificar_credencial((select v from tprv.sec where k = 'pag'), 'pagos'), 'osv', 'A1: la de pagos registra pagos');
select is(public.verificar_credencial('ins_calendario_inventada_000000000000', 'calendario'), null::text, 'A1: un secreto inventado no vale');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into tprv.sec select 'cal2', public.emitir_credencial('calendario')$q$, 'A1: rotar es emitir otra');
select is(public.revocar_credencial('pagos'), 1, 'A1: osv revoca la de pagos');
reset role;
set local role service_role;
select is(public.verificar_credencial((select v from tprv.sec where k = 'cal'), 'calendario'), null::text, 'A1: la credencial rotada deja de valer');
select is(public.verificar_credencial((select v from tprv.sec where k = 'cal2'), 'calendario'), 'osv', 'A1: la nueva vale');
select is(public.verificar_credencial((select v from tprv.sec where k = 'pag'), 'pagos'), null::text, 'A1: la revocada deja de valer');

-- ===== A2: decisiones de los dos =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.denegado($q$update public.slots set estado = 'elegido', elegido = 'l1' where id = 'a1'$q$, 'A2: osv no decide un slot escribiendo la tabla');
select tprv.denegado($q$update public.slots set desbloqueo = '{"osv":true,"lau":true}' where id = 'r1'$q$, 'A2: osv no firma el desbloqueo de lau');
select tprv.denegado('update public.acuerdos set lau = true', 'A2: osv no acepta reglas por lau');
select tprv.denegado($q$insert into public.aprobaciones(objeto, objeto_id, rol, ronda) values ('acuerdo', 'veto', 'lau', 1)$q$, 'A2: nadie escribe aprobaciones a mano');
select tprv.denegado($q$delete from public.candidatas where slot_id = 'a1'$q$, 'A2: osv no borra candidatas');
select tprv.denegado($q$delete from public.slots where id = 'a1'$q$, 'A2: osv no borra slots');
select tprv.rechazado($q$select public.elegir_slot('a1', 'l1')$q$, 'Faltan las reglas aceptadas por los dos', 'A2: sin reglas aceptadas no se decide un ancla');
select lives_ok($q$select public.aprobar_acuerdo(a.id, a.version) from public.acuerdos a where a.id in ('veto','elige','empate')$q$, 'A2: osv acepta las reglas');
select is((select count(*) from public.acuerdos where id in ('veto','elige','empate') and osv and not lau), 3::bigint, 'A2: aceptar marca solo a quien acepta');
select tprv.rechazado($q$select public.elegir_slot('a1', 'l1')$q$, 'Faltan las reglas aceptadas por los dos', 'A2: una sola aceptación no basta');
-- r9 (k): CAMBIO DE ESPERADO. Antes osv votaba en a1 con solo su propia aceptación; ahora el servidor pide las reglas aceptadas por LOS DOS,
-- así que con una sola aceptación el voto se rechaza (caso nuevo) y el voto de osv se hace después de que lau acepta (la comprobación de siempre).
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('a1', 'l1', 'osv', 'si')$q$, 'Faltan las reglas aceptadas por los dos', 'r9: con una sola aceptación osv no vota en a1');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$select public.aprobar_acuerdo(a.id, a.version) from public.acuerdos a where a.id in ('veto','elige','empate')$q$, 'A2: lau acepta las reglas');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('a1', 'l1', 'osv', 'si')$q$, 'A2: osv vota en a1');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('a1', 'l1', 'lau', 'si'), ('a1', 'l2', 'lau', 'veto')$q$, 'A2: lau vota en a1');
select tprv.rechazado($q$select public.elegir_slot('a1', 'l1')$q$, 'Envía tu voto de esta ronda antes de decidir', 'A2: sin la propia papeleta enviada no se decide');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('a1', 'lau')$q$, 'A2: lau envía');
select tprv.rechazado($q$select public.elegir_slot('a1', 'l1')$q$, 'Faltan los dos votos enviados', 'A2: sin los dos envíos no se decide');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('a1', 'osv')$q$, 'A2: osv envía');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.elegir_slot('a1', 'l2')$q$, 'Ese lugar tiene un veto', 'A2: un lugar vetado no se elige');
select tprv.rechazado($q$select public.elegir_slot('a1', 'l3')$q$, 'El resultado del voto es otro lugar', 'A2: no se elige otro lugar que el que dio el voto');
select lives_ok($q$select public.elegir_slot('a1', 'l1')$q$, 'A2: con todo en regla, lau confirma el lugar acordado');
select is((select estado || ':' || elegido from public.slots where id = 'a1'), 'elegido:l1', 'A2: a1 queda elegido en l1');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.elegir_slot('a1', 'l2')$q$, 'Este slot ya está decidido: hay que reabrirlo entre los dos', 'A2: una sola persona no cambia una decisión de los dos');
select is((select public.reabrir_slot('a1') ->> 'reabierto'), 'false', 'A2: osv solo no reabre un ancla decidido');
select is((select estado || ':' || elegido from public.slots where id = 'a1'), 'elegido:l1', 'A2: la decisión sigue intacta');
select is((select desbloqueo ->> 'osv' from public.slots where id = 'a1'), 'true', 'A2: queda la petición de osv');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select public.reabrir_slot('a1') ->> 'reabierto'), 'true', 'A2: con las dos firmas se reabre');
select is((select estado || ':' || ronda from public.slots where id = 'a1'), 'abierto:2', 'A3: reabrir abre la ronda 2');
select is((select count(*) from public.votos where slot_id = 'a1' and rol = 'osv' and ronda = 1), 1::bigint, 'A2: la ronda 1, enviada por los dos, sigue visible');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor, ronda) values ('a1', 'l2', 'osv', 'si', 1)$q$, 'Ese voto es de una ronda cerrada', 'A3: un voto de la ronda 1 no entra en la 2 (no se reescribe)');
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor, ronda) values ('a1', 'l2', 'osv', 'si', 2)$q$, 'A3: osv vota en la ronda 2 aunque envió en la 1');
select is_empty($q$update public.votos set valor = 'veto' where slot_id = 'a1' and rol = 'osv' and ronda = 1 returning 1$q$, 'A3: la papeleta de la ronda 1 ya no se cambia');
select is_empty($q$delete from public.votos where slot_id = 'a1' and rol = 'osv' and ronda = 1 returning 1$q$, 'A3: la papeleta de la ronda 1 ya no se borra');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.votos where slot_id = 'a1' and rol = 'osv' and ronda = 2), 0::bigint, 'A2: en la ronda 2 el voto de osv vuelve a estar sellado');
select tprv.rechazado($q$select public.elegir_slot('a1', 'l1')$q$, 'Envía tu voto de esta ronda antes de decidir', 'A3: los envíos de la ronda 1 no cuentan en la 2');
-- Reservado: candado con firmas vigentes
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select public.reabrir_slot('r1') ->> 'reabierto'), 'false', 'A2: lo reservado no se reabre con una sola firma');
select lives_ok($q$select public.reabrir_slot('r1', false)$q$, 'A2: osv retira su firma');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select public.reabrir_slot('r1') ->> 'reabierto'), 'false', 'A2: una firma retirada no cuenta');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select public.reabrir_slot('r1') ->> 'reabierto'), 'true', 'A2: con las dos firmas vigentes se reabre lo reservado');
-- Respaldo (no ancla)
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('n1', 'l1', 'osv', 'si')$q$, 'A2: osv vota en un respaldo');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('n1', 'osv')$q$, 'A2: osv envía su papeleta del respaldo');
select lives_ok($q$select public.elegir_slot('n1', 'l1')$q$, 'A2: un respaldo (no ancla) lo decide una persona');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.votos where slot_id = 'n1' and rol = 'osv'), 0::bigint, 'A2: cerrar el slot no revela votos sin los dos envíos');
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('n2', 'l2', 'lau', 'veto')$q$, 'A2: lau veta l2 en n2');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('n2', 'lau')$q$, 'A2: lau envía n2');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('n2', 'l2', 'osv', 'si')$q$, 'A2: osv vota l2 en n2');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('n2', 'osv')$q$, 'A2: osv envía n2');
select tprv.rechazado($q$select public.elegir_slot('n2', 'l2')$q$, 'Ese lugar tiene un veto', 'A2: el veto vale también en un respaldo');
-- Empate y turno
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('a2', 'l1', 'osv', 'si'), ('a2', 'l2', 'osv', 'si')$q$, 'A2: osv vota en a2');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('a2', 'osv')$q$, 'A2: osv envía a2');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('a2', 'l1', 'lau', 'si'), ('a2', 'l2', 'lau', 'si')$q$, 'A2: lau vota en a2');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('a2', 'lau')$q$, 'A2: lau envía a2');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
-- r9 (k): CAMBIO DE ESPERADO. Antes, sin historia, el turno era de lau por omisión; ahora no hay turno hasta que los dos lo acuerden, así que primero
-- se prueba que sin acuerdo el empate queda sin decidir (caso nuevo) y luego los dos acuerdan que lau elige primero (lo que antes era el valor por omisión).
select tprv.rechazado($q$select public.elegir_slot('a2', 'l1')$q$, 'Falta acordar quién elige primero en un empate', 'r9: sin primer turno acordado el empate no se decide');
select lives_ok($q$select public.acordar_primer_turno('lau')$q$, 'r9: osv firma que lau elige primero');
select tprv.rechazado($q$select public.elegir_slot('a2', 'l1')$q$, 'Falta acordar quién elige primero en un empate', 'r9: con una sola firma del primer turno el empate sigue sin decidirse');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$select public.acordar_primer_turno('lau')$q$, 'r9: lau firma lo mismo: el primer turno queda acordado');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.elegir_slot('a2', 'l1')$q$, 'Este empate lo decide el otro', 'A2: el empate lo decide quien tiene el turno (lau)');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$select public.elegir_slot('a2', 'l3')$q$, 'Ese lugar no es candidata de este slot', 'A2: no se elige algo que no es candidata');
select lives_ok($q$select public.elegir_slot('a2', 'l2')$q$, 'A2: lau decide el empate');
select is((select decidido_por from public.slots where id = 'a2'), 'lau', 'A2: queda registrado quién decidió');
reset role;
select is(private.turno_empate(), 'osv', 'A2: el siguiente empate le toca a osv');
update public.acuerdos set texto = 'veto cambiado' where id = 'veto';
select is((select osv or lau from public.acuerdos where id = 'veto'), false, 'A2: cambiar el texto de una regla pide aceptarla de nuevo');
update public.acuerdos set osv = true, lau = true where id = 'veto';
select is((select osv or lau from public.acuerdos where id = 'veto'), false, 'A2: ni el servidor marca aceptaciones a mano');
-- r9 (k): cambiar el texto de «veto» (lo que se probaba arriba) también deja sin vigencia las reglas de voto; A3 vota en anclas, así que los dos firman otra vez.
select is(private.reglas_de_voto_vigentes(), false, 'r9: con «veto» cambiado las reglas de voto ya no están vigentes');
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'veto' on conflict do nothing;
update acuerdos set version = version where id = 'veto';
select is(private.reglas_de_voto_vigentes(), true, 'r9: firmada la nueva versión por los dos, las reglas vuelven a estar vigentes');
-- Candidatas y reserva
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.rechazado($q$insert into public.candidatas(slot_id, lugar_id) values ('c1', 'l2')$q$, 'La votación de este slot está cerrada', 'A2: no se proponen lugares en un slot decidido');
select lives_ok($q$insert into public.candidatas(slot_id, lugar_id, propuesta_por) values ('v1', 'l3', 'lau')$q$, 'A2: osv propone en un slot abierto');
select is((select propuesta_por from public.candidatas where slot_id = 'v1' and lugar_id = 'l3'), 'osv', 'A2: quién propone lo fija el servidor');
select tprv.rechazado($q$select public.reservar_slot('v1', '21:00', 2, 'X1', 'Prueba')$q$, 'Solo se reserva lo elegido', 'A2: no se reserva lo que no está elegido');
select lives_ok($q$select public.reservar_slot('n1', '21:00', 2, 'X1', 'Prueba')$q$, 'A2: se anota la reserva de lo elegido');
select is((select estado from public.slots where id = 'n1'), 'reservado', 'A2: n1 queda reservado');
select tprv.rechazado($q$select public.reservar_slot('n1', '25:99', 2, null, null)$q$, 'Hora no válida', 'A2: la hora de reserva se valida en el servidor');

-- ===== A3: papeleta íntegra =====
select throws_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('v1', 'l1', 'osv', null)$q$, '23502'::char(5), null::text, 'A3: un voto sin valor no existe');
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('v1', 'l1', 'osv', 'si')$q$, 'A3: osv vota en v1');
select tprv.rechazado($q$update public.votos set lugar_id = 'l2' where slot_id = 'v1' and rol = 'osv'$q$, 'La identidad de un voto no cambia', 'A3: no se mueve un voto a otro lugar');
select tprv.rechazado($q$update public.votos set slot_id = 'a1' where slot_id = 'v1' and rol = 'osv'$q$, 'La identidad de un voto no cambia', 'A3: no se mueve un voto a otro slot');
select tprv.rechazado($q$update public.votos set ronda = 2 where slot_id = 'v1' and rol = 'osv'$q$, 'La identidad de un voto no cambia', 'A3: no se mueve un voto a otra ronda');
select lives_ok($q$update public.votos set valor = 'veto' where slot_id = 'v1' and rol = 'osv'$q$, 'A3: antes de enviar se puede cambiar');
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('v1', 'osv')$q$, 'A3: osv envía v1');
select tprv.rechazado($q$update public.votos set valor = 'si' where slot_id = 'v1' and rol = 'osv'$q$, 'Tu voto de este lugar ya se envió', 'A3: carrera perdida por la edición: después del envío no cambia');
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('v1', 'l2', 'osv', 'si')$q$, 'Tu voto de este lugar ya se envió', 'A3: después del envío no se añade');
select tprv.rechazado($q$delete from public.votos where slot_id = 'v1' and rol = 'osv'$q$, 'Tu voto de este lugar ya se envió', 'A3: después del envío no se borra');
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('c1', 'l1', 'osv', 'si')$q$, 'La votación de este slot está cerrada', 'A3: no se vota en un slot decidido');
select tprv.rechazado($q$insert into public.votos_enviados(slot_id, rol) values ('c1', 'osv')$q$, 'La votación de este slot está cerrada', 'A3: no se envía en un slot decidido');
reset role;
select is(tprv.modos('v2'), array['For Key Share'], 'premisa: sobre v2 solo está el bloqueo de llave de sus candidatas');
set local role authenticated;
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('v2', 'l1', 'osv', 'si')$q$, 'A3: osv vota en v2');
reset role;
select ok('For Update' = any(tprv.modos('v2')), 'A3: votar toma for update sobre la fila del slot');
select is(tprv.modos('v3'), array['For Key Share'], 'premisa: sobre v3 solo está el bloqueo de llave de sus candidatas');
set local role authenticated;
select lives_ok($q$insert into public.votos_enviados(slot_id, rol) values ('v3', 'osv')$q$, 'A3: osv envía v3');
reset role;
select ok('For Update' = any(tprv.modos('v3')), 'A3: enviar toma el mismo for update: edición y envío se serializan');
select col_not_null('public', 'votos', 'valor', 'A3: valor es not null');
select col_is_pk('public', 'votos', array['slot_id', 'lugar_id', 'rol', 'ronda'], 'A3: la ronda es parte de la identidad del voto');
select col_is_pk('public', 'votos_enviados', array['slot_id', 'rol', 'ronda'], 'A3: el envío es por ronda');

-- ===== A4: ubicación =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.posiciones(rol, lat, lng, capturada_en) values ('lau', 41.9, 12.5, now() - interval '30 minutes')$q$, 'A4: lau escribe una captura de hace 30 min');
select ok((select capturada_en = now() - interval '30 minutes' and recibida_en = now() and t = capturada_en from public.posiciones where rol = 'lau'),
  'A4: captura y recepción se guardan por separado (t = capturada_en)');
select lives_ok($q$insert into public.posiciones(rol, lat, lng, capturada_en) values ('lau', 1, 1, now() - interval '50 minutes')
  on conflict (rol) do update set lat = excluded.lat, lng = excluded.lng, capturada_en = excluded.capturada_en$q$, 'A4: llega tarde un informe más viejo');
select is((select lat from public.posiciones where rol = 'lau'), 41.9::double precision, 'A4: un informe retrasado no pisa uno más reciente');
select lives_ok($q$update public.posiciones set lat = 43, capturada_en = now() - interval '10 minutes' where rol = 'lau'$q$, 'A4: llega una captura más nueva');
select is((select lat from public.posiciones where rol = 'lau'), 43::double precision, 'A4: la más nueva sí se guarda');
select lives_ok($q$update public.posiciones set lat = 50, capturada_en = now() - interval '3 hours' where rol = 'lau'$q$, 'A4: llega una captura de hace 3 h');
select is((select lat from public.posiciones where rol = 'lau'), 43::double precision, 'A4: una captura caducada se descarta (no recibe la hora actual)');
select lives_ok($q$update public.posiciones set lat = 51, capturada_en = now() + interval '1 hour' where rol = 'lau'$q$, 'A4: llega una captura con hora futura');
select is((select lat from public.posiciones where rol = 'lau'), 43::double precision, 'A4: una captura del futuro se descarta');
select lives_ok($q$update public.posiciones set lat = 44, t = now() - interval '5 minutes' where rol = 'lau'$q$, 'A4: un escritor que aún manda t');
select ok((select lat = 44 and capturada_en = now() - interval '5 minutes' from public.posiciones where rol = 'lau'), 'A4: t se toma como hora de captura');
reset role;
select ok(tprv.bloqueo_ubicacion('lau'), 'A4: escribir la posición toma el bloqueo de ubicación de lau');
select ok(not tprv.bloqueo_ubicacion('osv'), 'premisa: el bloqueo de ubicación de osv aún no se tomó');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$update public.perfil set listo = true where rol = 'osv'$q$, 'A4: osv cambia su perfil');
reset role;
select ok(tprv.bloqueo_ubicacion('osv'), 'A4: cambiar el perfil toma el mismo bloqueo por rol que escribir la posición');
-- Lectura con consentimiento vigente: se apaga sin pasar por el trigger de borrado para dejar la fila ahí.
set local request.jwt.claims to '{}';
alter table public.perfil disable trigger t_ubicacion_apagada;
update public.perfil set respuestas = '{"conecta":{"ubicacion":false}}' where rol = 'lau';
alter table public.perfil enable trigger t_ubicacion_apagada;
select is((select count(*) from public.posiciones where rol = 'lau'), 1::bigint, 'premisa: la fila de lau sigue en la tabla');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'A4: sin consentimiento vigente no se lee aunque la fila exista');
reset role;
set local request.jwt.claims to '{}';
update public.perfil set respuestas = '{"conecta":{"ubicacion":true}}' where rol = 'lau';
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.posiciones where rol = 'lau'), 1::bigint, 'A4: con consentimiento se vuelve a leer');
select tprv.rechazado($q$insert into public.posiciones(rol, lat, lng) values ('lau', 1, 1) on conflict (rol) do nothing$q$, 'Solo puedes cambiar lo tuyo', 'A4: osv no escribe la posición de lau');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$update public.perfil set respuestas = '{"conecta":{"ubicacion":false}}' where rol = 'lau'$q$, 'A4: lau apaga su ubicación');
reset role;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'A4: apagar borra la posición guardada');
set local role authenticated;
select lives_ok($q$insert into public.posiciones(rol, lat, lng, capturada_en) values ('lau', 2, 2, now() - interval '1 minute')$q$, 'A4: carrera perdida por la recepción: llega una posición después de apagar');
reset role;
select is((select count(*) from public.posiciones where rol = 'lau'), 0::bigint, 'A4: con la ubicación apagada no se guarda nada');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok($q$insert into public.posiciones(rol, lat, lng, capturada_en) values ('osv', 3, 3, now() - interval '1 minute')$q$, 'A4: osv escribe su posición');
select lives_ok($q$delete from public.perfil where rol = 'osv'$q$, 'A4: osv borra su perfil');
reset role;
select is((select count(*) from public.posiciones where rol = 'osv'), 0::bigint, 'A4: borrar el perfil borra la posición');

select * from finish();
rollback;

-- ===== Carreras reales con dos sesiones =====
-- Automatizadas en 08_carreras_codex_sql.sql (dblink): credencial frente a revocación, veto y firma a mitad de decidir,
-- voto y envío atrasados frente a reabrir, y escritura sobre una posición existente frente al apagado.
