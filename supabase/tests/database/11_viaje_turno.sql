-- pgTAP 11 · public.viaje (2026-12-09_viaje.sql), turno de empate por decidido_en (2026-12-09_codex_sql.sql) y vencimiento del vigía
-- por el mes de public.viaje (2026-12-09_vigia_sin_fecha.sql).
-- viaje: llega vacía, una sola fila, la leen solo los miembros vinculados y nadie la escribe desde el cliente.
-- turno_empate: sin historia decide el primer turno que los dos acordaron (r9: sin acuerdo no hay turno; antes decidía lau por omisión); con historia, quien NO decidió el último por decidido_en (los sin fecha, más viejos).
-- La comparación con turnoEmpate() de web/reglas.js sobre los mismos casos vive en supabase/tests/turno_empate_js_sql/.
-- Fechas ficticias (2032) y dominio .invalid: sin datos reales.
begin;
select plan(29);

create schema tprv;
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
grant usage on schema tprv to anon, authenticated, service_role;
grant execute on function tprv.denegado(text, text) to anon, authenticated, service_role;

-- ===== viaje: forma y permisos (7) =====
select is((select count(*) from public.viaje), 0::bigint, 'la migración deja viaje vacía (la fila real no va en el repo)');
select is((select array_agg(column_name || ':' || data_type || ':' || is_nullable order by ordinal_position)
             from information_schema.columns where table_schema = 'public' and table_name = 'viaje'),
  array['id:integer:NO', 'inicio:date:NO', 'fin:date:NO', 'ciudad_dia:jsonb:NO', 'ciudad_noche:jsonb:NO', 'tramos:jsonb:NO'],
  'columnas de viaje: id, inicio, fin, ciudad_dia, ciudad_noche, tramos');
select ok((select relrowsecurity from pg_class where oid = 'public.viaje'::regclass), 'viaje tiene RLS');
select is(has_table_privilege('anon', 'public.viaje', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'), false, 'anónimo: ningún permiso sobre viaje');
select is(has_table_privilege('authenticated', 'public.viaje', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'), false, 'la app: solo lectura');
insert into public.viaje (inicio, fin, ciudad_dia, ciudad_noche, tramos)
values ('2032-05-03', '2032-05-18', '{"3":"Ciudad A"}', '{"3":"Ciudad A"}', '[["Ciudad A",4],["Ciudad B",11]]');
select throws_ok($q$insert into public.viaje (id, inicio, fin, ciudad_dia, ciudad_noche) values (2, '2032-01-01', '2032-01-02', '{}', '{}')$q$,
  '23514'::char(5), null::text, 'una sola fila: id = 1');
select is((select tramos from public.viaje), '[["Ciudad A",4],["Ciudad B",11]]'::jsonb, 'tramos guarda el jsonb tal cual');

-- ===== viaje: quién lee y quién escribe (9) =====
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'osv@prueba.invalid', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'lau@prueba.invalid', now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'ajeno@prueba.invalid', now());
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', null);                       -- lau aún sin vincular
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.viaje), 1::bigint, 'un miembro vinculado lee el viaje');
select tprv.denegado($q$insert into public.viaje (inicio, fin, ciudad_dia, ciudad_noche) values ('2032-01-01', '2032-01-02', '{}', '{}')$q$, 'un miembro no inserta en viaje');
select tprv.denegado($q$update public.viaje set fin = '2032-05-30'$q$, 'un miembro no cambia el viaje');
select tprv.denegado($q$delete from public.viaje$q$, 'un miembro no borra el viaje');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.viaje), 0::bigint, 'un miembro sin vincular no lee el viaje');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.viaje), 0::bigint, 'un no miembro no lee el viaje');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado('select count(*) from public.viaje', 'anónimo no lee el viaje');
reset role;
set local role service_role;
select lives_ok($q$update public.viaje set fin = '2032-05-19'$q$, 'la llave de servicio sí lo escribe');
reset role;
select is((select fin from public.viaje), '2032-05-19'::date, 'el cambio del servidor quedó');

-- ===== turno de empate (9) =====
update miembros set user_id = 'aaaaaaaa-0000-0000-0000-000000000002' where rol = 'lau';
delete from public.slots;
-- r9 (k): CAMBIO DE ESPERADO. Antes, sin historia, decidía lau por omisión; ahora el código no decide el primer turno: sin acuerdo de los dos es null
-- (y elegir_slot rechaza decidir un empate). Se agrega el caso con acuerdo: cuando los dos firman que lau elige primero, sin historia decide lau.
select is(private.turno_empate(), null::text, 'sin historia y sin primer turno acordado no hay turno de empate (null)');
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'primer_turno', 'lau', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate';
select is(private.turno_empate(), 'lau', 'sin historia, con el primer turno acordado (lau), decide lau');
insert into lugares(id, nombre) values ('l1', 'Lugar uno');
insert into slots(id, d, momento, ancla, estado) values ('n1', 6, 'comida', false, 'abierto');
insert into candidatas(slot_id, lugar_id) values ('n1', 'l1');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
set local role authenticated;
insert into public.votos(slot_id, lugar_id, rol, valor) values ('n1', 'l1', 'osv', 'si');
insert into public.votos_enviados(slot_id, rol) values ('n1', 'osv');
select public.elegir_slot('n1', 'l1');
select is((select decidido_en from public.slots where id = 'n1'), now(), 'elegir_slot anota decidido_en al decidir');
reset role;
select is(private.turno_empate(), 'lau', 'una decisión sin empate (decidido_por vacío) no mueve el turno');
set local role authenticated;
select public.reabrir_slot('n1');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
set local role authenticated;
select is((select public.reabrir_slot('n1') ->> 'reabierto'), 'true', 'con las dos firmas se reabre');
reset role;
select is((select decidido_en from public.slots where id = 'n1'), null::timestamptz, 'reabrir borra decidido_en');
-- Historia: el último en el tiempo manda, aunque sea antes en el viaje.
insert into slots(id, d, momento, estado, elegido, decidido_por, decidido_en) values
  ('e10', 10, 'cena', 'elegido', 'l1', 'osv', '2032-05-10 20:00+00'),
  ('e04', 4, 'comida', 'elegido', 'l1', 'lau', '2032-05-11 09:00+00');
select is(private.turno_empate(), 'osv', 'decidió lau el último (por decidido_en, no por día): le toca a osv');
insert into slots(id, d, momento, estado, elegido, decidido_por) values ('e20', 20, 'cena', 'elegido', 'l1', 'osv');
select is(private.turno_empate(), 'osv', 'una decisión sin fecha cuenta como más vieja que cualquiera con fecha');
delete from slots where id in ('e10', 'e04');
select is(private.turno_empate(), 'lau', 'solo sin fecha: el último por el orden del viaje (osv el día 20) → lau');
insert into slots(id, d, momento, estado, elegido, decidido_por) values ('e20b', 20, 'cena', 'elegido', 'l1', 'lau');
select is(private.turno_empate(), 'osv', 'sin fecha, mismo día y momento: desempata el id (e20b después de e20) → osv');

-- ===== vigía: el día d vence según el mes de public.viaje, no uno escrito en el código (3) =====
update public.viaje set inicio = '2026-09-02', fin = '2026-09-17';   -- otro mes (y antes de cualquier fecha fija vieja)
select is(public.vigia_aplicar('tonce:', '[{"id":"tonce:1","tipo":"transporte","d":5,"titulo":{"es":"a"},"accion":{"es":"b"},"fuente":"https://fuente.invalid"}]', null,
  '2026-09-01 10:00+02') ->> 'altas', '1', 'alta de un aviso del día 5');
select is(public.vigia_aplicar('tonce:', '[]', null, '2026-09-06 12:00+02') ->> 'vencidas', '1',
  'el día 5 de septiembre (mes de viaje.inicio) ya terminó: el aviso vence');
delete from public.viaje;
select is(public.vigia_aplicar('tdoce:', '[{"id":"tdoce:1","tipo":"transporte","d":5,"titulo":{"es":"a"},"accion":{"es":"b"},"fuente":"https://fuente.invalid"}]', null,
  '2099-01-01 00:00+00') ->> 'vencidas', '0', 'sin fila de viaje el criterio por día no aplica: nada vence por eso');

select * from finish();
rollback;
