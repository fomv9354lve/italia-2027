-- pgTAP 17 · Road to 9.0, paquete s_vuelta6b (P2-N1): reabrir_slot deja volver a votar cuando lo que da el voto es un lugar cerrado ese día (r9_u_votos).
--  coincidencia en cerrado: una firma no reabre, dos sí, ronda +1, votos de la ronda nueva limpios; empate con todas cerradas: igual;
--  empate con una abierta, coincidencia abierta, lugar sin horario y votos sin enviar: se rechaza como antes; retirar la firma; lo elegido se reabre como siempre.
-- Autónoma: cuentas ficticias propias (.invalid), UNA transacción con rollback. Sin dblink.
begin;
select plan(31);

insert into miembros(email, rol, nombre) values
  ('v6-osv@prueba.invalid', 'osv', 'Prueba v6 osv'),
  ('v6-lau@prueba.invalid', 'lau', 'Prueba v6 lau');
insert into auth.users (id, email, email_confirmed_at) values
  ('cccccccc-0000-0000-0000-0000000000e1', 'v6-osv@prueba.invalid', now()),
  ('cccccccc-0000-0000-0000-0000000000f2', 'v6-lau@prueba.invalid', now());
update miembros set user_id = case rol when 'osv' then 'cccccccc-0000-0000-0000-0000000000e1'::uuid else 'cccccccc-0000-0000-0000-0000000000f2'::uuid end
 where email in ('v6-osv@prueba.invalid', 'v6-lau@prueba.invalid');
create schema v6_t;
grant usage on schema v6_t to authenticated;
create function v6_t.como(p_rol text) returns void language plpgsql as $f$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', case p_rol when 'osv' then 'cccccccc-0000-0000-0000-0000000000e1'
    else 'cccccccc-0000-0000-0000-0000000000f2' end, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $f$;
grant execute on function v6_t.como(text) to authenticated;

select set_config('request.jwt.claims', '', true);
-- Viaje ficticio que empieza el lunes 3 (slots.d es el día del mes; 143, 150... son lunes).
insert into viaje (id, inicio, fin, ciudad_dia, ciudad_noche) values (1, '2032-05-03', '2032-05-18', '{}', '{}')
  on conflict (id) do update set inicio = excluded.inicio, fin = excluded.fin;
insert into aprobaciones (objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing;
insert into aprobaciones (objeto, objeto_id, rol, ronda) select 'primer_turno', 'osv', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing;
update acuerdos set version = version where id in ('veto', 'elige', 'empate');
insert into lugares (id, nombre, horario) values
  ('v6_cerrado', 'V6 cerrado todos los días', '{"lun":null,"mar":null,"mie":null,"jue":null,"vie":null,"sab":null,"dom":null}'::jsonb),
  ('v6_cerrado2', 'V6 otro cerrado', '{"lun":null,"mar":null,"mie":null,"jue":null,"vie":null,"sab":null,"dom":null}'::jsonb),
  ('v6_abierto', 'V6 abierto', '{"lun":[["10:00","23:59"]],"mar":[["10:00","23:59"]],"mie":[["10:00","23:59"]],"jue":[["10:00","23:59"]],"vie":[["10:00","23:59"]],"sab":[["10:00","23:59"]],"dom":[["10:00","23:59"]]}'::jsonb),
  ('v6_sinhorario', 'V6 sin horario', null);
-- Cada slot: id, día, lugares candidatos, votos de cada quien (todos 'si'); p_env dice quién envió.
create function v6_t.slot(p_id text, p_d int, p_lugares text[], p_osv text[], p_lau text[], p_env text[] default array['osv', 'lau']) returns void language plpgsql as $f$
declare l text; r text;
begin
  perform set_config('request.jwt.claims', '', true);
  insert into slots (id, d, momento, ancla, estado, h) values (p_id, p_d, 'cena', null, 'abierto', null);
  foreach l in array p_lugares loop insert into candidatas (slot_id, lugar_id, propuesta_por) values (p_id, l, 'osv'); end loop;
  foreach l in array p_osv loop insert into votos (slot_id, lugar_id, rol, valor, ronda) values (p_id, l, 'osv', 'si', 1); end loop;
  foreach l in array p_lau loop insert into votos (slot_id, lugar_id, rol, valor, ronda) values (p_id, l, 'lau', 'si', 1); end loop;
  foreach r in array p_env loop insert into votos_enviados (slot_id, rol, ronda) values (p_id, r, 1); end loop;
end $f$;
select v6_t.slot('v6_a', 143, array['v6_cerrado', 'v6_abierto'], array['v6_cerrado'], array['v6_cerrado']);                       -- coincidencia en cerrado
select v6_t.slot('v6_b', 150, array['v6_cerrado', 'v6_cerrado2'], array['v6_cerrado', 'v6_cerrado2'], array['v6_cerrado', 'v6_cerrado2']); -- empate, todas cerradas
select v6_t.slot('v6_c', 157, array['v6_cerrado', 'v6_abierto'], array['v6_cerrado', 'v6_abierto'], array['v6_cerrado', 'v6_abierto']);   -- empate con una abierta
select v6_t.slot('v6_d', 164, array['v6_abierto'], array['v6_abierto'], array['v6_abierto']);                                      -- coincidencia en abierto
select v6_t.slot('v6_e', 171, array['v6_sinhorario'], array['v6_sinhorario'], array['v6_sinhorario']);                             -- coincidencia, lugar sin horario
select v6_t.slot('v6_f', 178, array['v6_cerrado'], array['v6_cerrado'], array['v6_cerrado'], array['osv']);                        -- cerrado pero falta el voto de lau
select v6_t.slot('v6_g', 185, array['v6_cerrado'], array['v6_cerrado'], array['v6_cerrado']);                                      -- para retirar la firma
select v6_t.slot('v6_h', 192, array['v6_cerrado'], array['v6_cerrado'], array['v6_cerrado']);                                      -- firma primero lau
select v6_t.slot('v6_i', 199, array['v6_abierto'], array['v6_abierto'], array['v6_abierto']);                                      -- elegido: se reabre como siempre
update slots set estado = 'elegido', elegido = 'v6_abierto' where id = 'v6_i';

-- ===== coincidencia en un lugar cerrado =====
select v6_t.como('osv');
select throws_ok($q$select public.elegir_slot('v6_a', 'v6_cerrado')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'P2-N1: de partida, elegir el cerrado se rechaza (lugar_cerrado)');
select is((public.reabrir_slot('v6_a') ->> 'reabierto')::boolean, false, 'P2-N1: coincidencia en cerrado: la firma de Teo sola NO reabre');
select is((select ronda from slots where id = 'v6_a'), 1, 'P2-N1: y la ronda sigue en 1');
select is((select desbloqueo from slots where id = 'v6_a'), '{"osv": true, "lau": false}'::jsonb, 'P2-N1: el estado de las dos firmas queda en slots.desbloqueo para las dos personas');
select is((public.reabrir_slot('v6_a') ->> 'reabierto')::boolean, false, 'P2-N1: repetir mi firma no cuenta doble');
select v6_t.como('lau');
select is((select desbloqueo from slots where id = 'v6_a'), '{"osv": true, "lau": false}'::jsonb, 'P2-N1: Mia ve la firma de Teo');
select is((public.reabrir_slot('v6_a') ->> 'ronda')::int, 2, 'P2-N1: con la firma de Mia reabre y devuelve ronda 2');
reset role;
select is((select estado from slots where id = 'v6_a'), 'abierto', 'P2-N1: el slot sigue abierto');
select is((select ronda from slots where id = 'v6_a'), 2, 'P2-N1: la ronda subió a 2');
select is((select desbloqueo from slots where id = 'v6_a'), '{}'::jsonb, 'P2-N1: las firmas se limpian');
select is((select count(*)::int from votos where slot_id = 'v6_a' and ronda = 2) + (select count(*)::int from votos_enviados where slot_id = 'v6_a' and ronda = 2), 0, 'P2-N1: la ronda nueva empieza sin votos ni envíos');
select is(private.resultado_slot('v6_a', 2) ->> 'tipo', 'sin_votos', 'P2-N1: y su resultado es «sin votos»');

-- ===== empate con todos los lugares cerrados =====
select v6_t.como('osv');
select throws_ok($q$select public.elegir_slot('v6_b', 'v6_cerrado')$q$, 'P0001'::char(5), 'Ese lugar está cerrado ese día: no se puede decidir', 'P2-N1: empate con todas cerradas: elegir se rechaza');
select is((public.reabrir_slot('v6_b') ->> 'reabierto')::boolean, false, 'P2-N1: empate con todas cerradas: una firma no reabre');
select v6_t.como('lau');
select is((public.reabrir_slot('v6_b') ->> 'reabierto')::boolean, true, 'P2-N1: empate con todas cerradas: dos firmas reabren');
reset role;
select is((select ronda from slots where id = 'v6_b'), 2, 'P2-N1: empate cerrado: ronda 2');

-- ===== lo que sigue rechazándose como antes =====
select v6_t.como('osv');
select throws_ok($q$select public.reabrir_slot('v6_c')$q$, 'P0001'::char(5), 'El voto ya da un resultado: hay que decidirlo', 'P2-N1: empate con una opción abierta: se rechaza');
select throws_ok($q$select public.reabrir_slot('v6_d')$q$, 'P0001'::char(5), 'El voto ya da un resultado: hay que decidirlo', 'P2-N1: coincidencia en un lugar abierto: se rechaza');
select throws_ok($q$select public.reabrir_slot('v6_e')$q$, 'P0001'::char(5), 'El voto ya da un resultado: hay que decidirlo', 'P2-N1: coincidencia en un lugar sin horario: se rechaza (no saber no es estar cerrado)');
select throws_ok($q$select public.reabrir_slot('v6_f')$q$, 'P0001'::char(5), 'Solo se vuelve a votar con los dos votos enviados', 'P2-N1: cerrado pero con un voto sin enviar: se rechaza');
reset role;
select is((select count(*)::int from aprobaciones where objeto = 'reabrir' and objeto_id in ('v6_c', 'v6_d', 'v6_e', 'v6_f')), 0, 'P2-N1: los rechazos no dejan ninguna firma');
select is((select count(*)::int from slots where id in ('v6_c', 'v6_d', 'v6_e', 'v6_f') and (ronda <> 1 or estado <> 'abierto' or desbloqueo <> '{}'::jsonb)), 0, 'P2-N1: ni cambian el slot');

-- ===== retirar la firma =====
select v6_t.como('osv');
select public.reabrir_slot('v6_g');
select is((public.reabrir_slot('v6_g', false) -> 'desbloqueo')::jsonb, '{"osv": false, "lau": false}'::jsonb, 'P2-N1: retirar mi firma (p_quiero false) la quita');
select v6_t.como('lau');
select is((public.reabrir_slot('v6_g') ->> 'reabierto')::boolean, false, 'P2-N1: con la firma retirada, la de Mia sola no reabre');
select is((select ronda from slots where id = 'v6_g'), 1, 'P2-N1: la ronda sigue en 1 tras retirar');

-- ===== la firma puede empezar Mia =====
select public.reabrir_slot('v6_h');
select v6_t.como('osv');
select is((public.reabrir_slot('v6_h') ->> 'reabierto')::boolean, true, 'P2-N1: si firma primero Mia y luego Teo, también reabre');

-- ===== lo elegido se reabre como siempre =====
select public.reabrir_slot('v6_i');
select v6_t.como('lau');
select is((public.reabrir_slot('v6_i') ->> 'ronda')::int, 2, 'P2-N1: un slot elegido sigue reabriéndose con las dos firmas (regresión)');
reset role;
select is((select estado from slots where id = 'v6_i'), 'abierto', 'P2-N1: y queda abierto');

-- ===== permisos =====
select ok(has_function_privilege('authenticated', 'public.reabrir_slot(text, boolean)', 'execute') and has_function_privilege('service_role', 'public.reabrir_slot(text, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.reabrir_slot(text, boolean)', 'execute'), 'P2-N1: reabrir_slot conserva sus permisos (authenticated y service_role sí, anon no)');
select set_config('request.jwt.claims', '', true);
select throws_ok($q$select public.reabrir_slot('v6_a')$q$, '42501'::char(5), null, 'P2-N1: sin sesión de miembro (rol de base) no se reabre nada');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'reabrir_slot' and p.prosecdef and p.provolatile = 'v'), 1, 'P2-N1: sigue siendo security definer y volátil');

select * from finish();
rollback;
