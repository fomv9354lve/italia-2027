-- pgTAP 18 · Road to 9.0, paquete s_vuelta10a (D-S6): retirar la firma propia de «volver a votar» se puede hacer SIEMPRE (reabrir_slot con p_quiero false),
-- también cuando el resultado del voto ya se puede decidir; pedir volver a votar (p_quiero true) con resultado decidible sigue rechazado.
-- Autónoma: cuentas ficticias propias (.invalid), UNA transacción con rollback. Sin dblink.
begin;
select plan(20);

insert into miembros(email, rol, nombre) values
  ('v10-osv@prueba.invalid', 'osv', 'Prueba v10 osv'),
  ('v10-lau@prueba.invalid', 'lau', 'Prueba v10 lau');
insert into auth.users (id, email, email_confirmed_at) values
  ('cccccccc-0000-0000-0000-0000000000a1', 'v10-osv@prueba.invalid', now()),
  ('cccccccc-0000-0000-0000-0000000000b2', 'v10-lau@prueba.invalid', now());
update miembros set user_id = case rol when 'osv' then 'cccccccc-0000-0000-0000-0000000000a1'::uuid else 'cccccccc-0000-0000-0000-0000000000b2'::uuid end
 where email in ('v10-osv@prueba.invalid', 'v10-lau@prueba.invalid');
create schema v10_t;
grant usage on schema v10_t to authenticated;
create function v10_t.como(p_rol text) returns void language plpgsql as $f$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', case p_rol when 'osv' then 'cccccccc-0000-0000-0000-0000000000a1'
    else 'cccccccc-0000-0000-0000-0000000000b2' end, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $f$;
grant execute on function v10_t.como(text) to authenticated;

select set_config('request.jwt.claims', '', true);
-- Viaje ficticio que empieza el lunes 3 (slots.d es el día del mes; 143, 150... son lunes).
insert into viaje (id, inicio, fin, ciudad_dia, ciudad_noche) values (1, '2032-05-03', '2032-05-18', '{}', '{}')
  on conflict (id) do update set inicio = excluded.inicio, fin = excluded.fin;
insert into aprobaciones (objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing;
insert into aprobaciones (objeto, objeto_id, rol, ronda) select 'primer_turno', 'osv', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing;
update acuerdos set version = version where id in ('veto', 'elige', 'empate');
insert into lugares (id, nombre, horario) values
  ('v10_cerrado', 'V6 cerrado todos los días', '{"lun":null,"mar":null,"mie":null,"jue":null,"vie":null,"sab":null,"dom":null}'::jsonb),
  ('v10_cerrado2', 'V6 otro cerrado', '{"lun":null,"mar":null,"mie":null,"jue":null,"vie":null,"sab":null,"dom":null}'::jsonb),
  ('v10_abierto', 'V6 abierto', '{"lun":[["10:00","23:59"]],"mar":[["10:00","23:59"]],"mie":[["10:00","23:59"]],"jue":[["10:00","23:59"]],"vie":[["10:00","23:59"]],"sab":[["10:00","23:59"]],"dom":[["10:00","23:59"]]}'::jsonb),
  ('v10_sinhorario', 'V6 sin horario', null);
-- Cada slot: id, día, lugares candidatos, votos de cada quien (todos 'si'); p_env dice quién envió.
create function v10_t.slot(p_id text, p_d int, p_lugares text[], p_osv text[], p_lau text[], p_env text[] default array['osv', 'lau']) returns void language plpgsql as $f$
declare l text; r text;
begin
  perform set_config('request.jwt.claims', '', true);
  insert into slots (id, d, momento, ancla, estado, h) values (p_id, p_d, 'cena', null, 'abierto', null);
  foreach l in array p_lugares loop insert into candidatas (slot_id, lugar_id, propuesta_por) values (p_id, l, 'osv'); end loop;
  foreach l in array p_osv loop insert into votos (slot_id, lugar_id, rol, valor, ronda) values (p_id, l, 'osv', 'si', 1); end loop;
  foreach l in array p_lau loop insert into votos (slot_id, lugar_id, rol, valor, ronda) values (p_id, l, 'lau', 'si', 1); end loop;
  foreach r in array p_env loop insert into votos_enviados (slot_id, rol, ronda) values (p_id, r, 1); end loop;
end $f$;
-- cuenta ajena: una sesión válida cuyo usuario NO es miembro (no hace falta crearla en auth: el servidor solo mira si su id está en miembros)
create function v10_t.como_ajena() returns void language plpgsql as $f$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', 'cccccccc-0000-0000-0000-0000000000c3', 'role', 'authenticated')::text, true);
  set local role authenticated;
end $f$;
grant execute on function v10_t.como_ajena() to authenticated;
-- a: coincidencia en abierto con firma suelta de Teo; b: igual pero sin firma; c: voto de Mia sin enviar con firma suelta de Teo; d: elegido con firma de Teo
select v10_t.slot('v10_a', 143, array['v10_abierto'], array['v10_abierto'], array['v10_abierto']);
select v10_t.slot('v10_b', 150, array['v10_abierto'], array['v10_abierto'], array['v10_abierto']);
select v10_t.slot('v10_c', 157, array['v10_abierto'], array['v10_abierto'], array['v10_abierto'], array['osv']);
select v10_t.slot('v10_d', 164, array['v10_abierto'], array['v10_abierto'], array['v10_abierto']);
update slots set estado = 'elegido', elegido = 'v10_abierto' where id = 'v10_d';
insert into aprobaciones (objeto, objeto_id, rol, ronda) values ('reabrir', 'v10_a', 'osv', 1), ('reabrir', 'v10_c', 'osv', 1), ('reabrir', 'v10_d', 'osv', 1);

-- ===== retirar con resultado decidible =====
select v10_t.como('osv');
select is((public.reabrir_slot('v10_a', false) -> 'desbloqueo')::jsonb, '{"osv": false, "lau": false}'::jsonb, 'D-S6: con resultado decidible, retirar mi firma funciona y devuelve las firmas');
reset role;
select is((select count(*)::int from aprobaciones where objeto = 'reabrir' and objeto_id = 'v10_a'), 0, 'D-S6: la firma suelta ya no está');
select is((select desbloqueo from slots where id = 'v10_a'), '{"osv": false, "lau": false}'::jsonb, 'D-S6: slots.desbloqueo lo refleja para las dos personas');
select is((select ronda from slots where id = 'v10_a'), 1, 'D-S6: la ronda sigue en 1');
select is((select estado from slots where id = 'v10_a'), 'abierto', 'D-S6: y el slot sigue abierto');

-- ===== pedir con resultado decidible sigue rechazado =====
select v10_t.como('osv');
select throws_ok($q$select public.reabrir_slot('v10_a', true)$q$, 'P0001'::char(5), 'El voto ya da un resultado: hay que decidirlo', 'D-S6: pedir volver a votar con resultado decidible sigue rechazado');
select throws_ok($q$select public.reabrir_slot('v10_b')$q$, 'P0001'::char(5), 'El voto ya da un resultado: hay que decidirlo', 'D-S6: y con el valor por omisión (p_quiero true) también');
reset role;
select is((select count(*)::int from aprobaciones where objeto = 'reabrir' and objeto_id in ('v10_a', 'v10_b')), 0, 'D-S6: los rechazos no dejan firma');

-- ===== retirar sin firma propia: no hace nada ni truena =====
select v10_t.como('lau');
select is((public.reabrir_slot('v10_b', false) ->> 'reabierto')::boolean, false, 'D-S6: retirar sin tener firma no truena y no reabre');
select is((public.reabrir_slot('v10_c', false) ->> 'reabierto')::boolean, false, 'D-S6: Mia retira sin firma propia, con la de Teo suelta: no truena');
reset role;
select is((select count(*)::int from aprobaciones where objeto = 'reabrir' and objeto_id = 'v10_c' and rol = 'osv'), 1, 'D-S6: y la firma de Teo sigue intacta (nadie retira la de otro)');
select is((select ronda from slots where id = 'v10_c'), 1, 'D-S6: ni se movió la ronda');

-- ===== retirar con un voto sin enviar y con el slot elegido =====
select v10_t.como('osv');
select is((public.reabrir_slot('v10_c', false) -> 'desbloqueo')::jsonb, '{"osv": false, "lau": false}'::jsonb, 'D-S6: retirar la propia firma funciona aunque falte un voto por enviar');
select throws_ok($q$select public.reabrir_slot('v10_c', true)$q$, 'P0001'::char(5), 'Solo se vuelve a votar con los dos votos enviados', 'D-S6: pedir con un voto sin enviar sigue rechazado');
select is((public.reabrir_slot('v10_d', false) -> 'desbloqueo')::jsonb, '{"osv": false, "lau": false}'::jsonb, 'D-S6: retirar la firma de un slot elegido funciona como siempre');

-- ===== cuenta ajena =====
select v10_t.como_ajena();
select throws_ok($q$select public.reabrir_slot('v10_a', false)$q$, '42501'::char(5), 'Solo miembros', 'D-S6: una cuenta ajena no puede retirar');
select throws_ok($q$select public.reabrir_slot('v10_a', true)$q$, '42501'::char(5), 'Solo miembros', 'D-S6: ni pedir');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($q$select public.reabrir_slot('v10_a', false)$q$, '42501'::char(5), null, 'D-S6: sin sesión (anon) no se ejecuta');
reset role;
select ok(has_function_privilege('authenticated', 'public.reabrir_slot(text, boolean)', 'execute') and not has_function_privilege('anon', 'public.reabrir_slot(text, boolean)', 'execute'), 'D-S6: los permisos de reabrir_slot no cambiaron');
select ok((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'reabrir_slot' and p.prosecdef and p.provolatile = 'v') = 1, 'D-S6: sigue siendo una sola función, security definer y volátil');

select * from finish();
rollback;
