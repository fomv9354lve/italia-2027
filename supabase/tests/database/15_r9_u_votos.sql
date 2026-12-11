-- pgTAP 15 · Road to 9.0, paquete u_votos (supabase/migraciones/2026-12-10_r9_u_votos.sql): salida de una ronda sin decisión.
-- Tabla de verdad de elegir_slot en la comida que se decide entre los dos (cena sin marcar y comida marcada), con los intentos de abuso:
-- aceptar sobre una ronda con resultado, aceptar un lugar vetado, aceptar lo propio, falsear quién propuso, aceptar sin acuerdos vigentes,
-- aceptar dos veces y aceptar antes de que los dos enviaran. La salida no gasta el turno del empate y queda registrada.
-- Autónoma: cuentas ficticias propias (dominio .invalid) y datos con prefijo u_; UNA transacción con rollback. Sin dblink.
begin;
select plan(51);

create schema u_t;
grant usage on schema u_t to authenticated;
-- Primero la lista de miembros y después las cuentas: así pasa también con el candado de registro ya puesto (solo admite correos de miembros).
insert into miembros(email, rol, nombre) values
  ('u-osv@prueba.invalid', 'osv', 'Prueba u osv'),
  ('u-lau@prueba.invalid', 'lau', 'Prueba u lau');
insert into auth.users (id, email, email_confirmed_at) values
  ('bbbbbbbb-0000-0000-0000-0000000000a1', 'u-osv@prueba.invalid', now()),
  ('bbbbbbbb-0000-0000-0000-0000000000b2', 'u-lau@prueba.invalid', now());
update miembros set user_id = case rol when 'osv' then 'bbbbbbbb-0000-0000-0000-0000000000a1'::uuid else 'bbbbbbbb-0000-0000-0000-0000000000b2'::uuid end
 where email in ('u-osv@prueba.invalid', 'u-lau@prueba.invalid');
create function u_t.como(p_rol text) returns void language plpgsql as $f$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', case p_rol when 'osv' then 'bbbbbbbb-0000-0000-0000-0000000000a1'
    else 'bbbbbbbb-0000-0000-0000-0000000000b2' end, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $f$;
grant execute on function u_t.como(text) to authenticated;
create function u_t.servidor() returns void language plpgsql as $f$
begin reset role; perform set_config('request.jwt.claims', '', true); end $f$;
grant execute on function u_t.servidor() to authenticated;
-- Vota y envía como cada quien (pasa por las guardias). p_votos: 'lugar:si|veto,...'
create function u_t.vota_envia(p_rol text, p_slot text, p_votos text) returns void language plpgsql as $f$
declare x text;
begin
  perform u_t.como(p_rol);
  foreach x in array string_to_array(p_votos, ',') loop
    insert into public.votos(slot_id, lugar_id, rol, valor, ronda)
    values (p_slot, split_part(x, ':', 1), p_rol, split_part(x, ':', 2), (select ronda from public.slots where id = p_slot));
  end loop;
  insert into public.votos_enviados(slot_id, rol, ronda) values (p_slot, p_rol, (select ronda from public.slots where id = p_slot));
  perform u_t.servidor();
end $f$;
grant execute on function u_t.vota_envia(text, text, text) to authenticated;

-- Datos propios (como servidor). Días 60 a 70 (ficticios, sin otro slot ese día).
insert into lugares(id, nombre) values ('u_l1', 'U uno'), ('u_l2', 'U dos'), ('u_l3', 'U tres'), ('u_l4', 'U cuatro');
insert into slots(id, d, momento, ancla, estado) values
  ('u_sinc', 60, 'cena', null, 'abierto'),    -- sin coincidencia
  ('u_vet', 61, 'cena', null, 'abierto'),     -- todo vetado
  ('u_coin', 62, 'cena', null, 'abierto'),    -- coincidencia
  ('u_emp0', 63, 'cena', null, 'abierto'),    -- empate sin primer turno
  ('u_emp1', 64, 'cena', null, 'abierto'),    -- empate con primer turno
  ('u_esp', 65, 'cena', null, 'abierto'),     -- esperando al otro / uno solo envió
  ('u_marc', 66, 'cena', true, 'abierto'),    -- comida marcada como principal
  ('u_reglas', 67, 'cena', null, 'abierto'),  -- acuerdos revocados después de enviar
  ('u_resp', 68, 'comida', false, 'abierto'), -- de respaldo (no se decide entre los dos)
  ('u_sinv', 69, 'cena', null, 'abierto');    -- sin votos
insert into candidatas(slot_id, lugar_id, propuesta_por)
select s, l, p from (values ('u_sinc'), ('u_vet'), ('u_coin'), ('u_emp0'), ('u_emp1'), ('u_esp'), ('u_marc'), ('u_reglas'), ('u_resp'), ('u_sinv')) a(s),
                    (values ('u_l1', 'osv'), ('u_l2', 'lau')) b(l, p);
insert into candidatas(slot_id, lugar_id, propuesta_por) values ('u_emp0', 'u_l3', 'osv'), ('u_emp1', 'u_l3', 'osv'), ('u_coin', 'u_l3', 'osv');
delete from aprobaciones where objeto in ('acuerdo', 'primer_turno');
update acuerdos set version = version;
delete from slots where decidido_por is not null;   -- sin historia de empates (se deshace con el rollback)
-- Los dos aceptan los tres acuerdos de voto (su versión vigente).
select u_t.como('osv'); select aprobar_acuerdo(i, (select version from acuerdos where id = i)) from unnest(array['veto','elige','empate']) i;
select u_t.como('lau'); select aprobar_acuerdo(i, (select version from acuerdos where id = i)) from unnest(array['veto','elige','empate']) i;
select u_t.servidor();

-- ===== Forma y permisos (4) =====
select ok(private.reglas_de_voto_vigentes() and private.turno_empate() is null, 'premisa: acuerdos de voto vigentes y sin primer turno acordado');
select ok(not has_function_privilege('authenticated', 'private.aceptable_tras_voto(text, integer, text, text)', 'EXECUTE')
      and not has_function_privilege('anon', 'private.aceptable_tras_voto(text, integer, text, text)', 'EXECUTE')
      and not has_function_privilege('public', 'private.aceptable_tras_voto(text, integer, text, text)', 'EXECUTE'),
  'private.aceptable_tras_voto: nadie de public, anon ni authenticated la ejecuta');
select ok(not has_function_privilege('anon', 'public.elegir_slot(text, text)', 'EXECUTE') and has_function_privilege('authenticated', 'public.elegir_slot(text, text)', 'EXECUTE'),
  'elegir_slot: la app sí, anónimo no');
select ok((select pg_get_constraintdef(oid) from pg_constraint where conname = 'aprobaciones_objeto_check') ~ 'salida'
      and (select pg_get_constraintdef(oid) from pg_constraint where conname = 'aprobaciones_objeto_check') ~ 'primer_turno',
  'aprobaciones admite «salida» sin perder «primer_turno»');

-- ===== Sin votos (2) =====
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_sinv', 'u_l1')$$, 'P0001', 'Envía tu voto de esta ronda antes de decidir', 'sin votos: nadie acepta (ni lo que propuso el otro)');
select u_t.servidor();
select is((select estado from slots where id = 'u_sinv'), 'abierto', 'sin votos: sigue abierto');

-- ===== Esperando al otro: solo osv envió (3) =====
select u_t.vota_envia('osv', 'u_esp', 'u_l1:si');
select u_t.como('osv');
select throws_ok($$select elegir_slot('u_esp', 'u_l2')$$, 'P0001', 'Faltan los dos votos enviados', 'abuso: aceptar lo que propuso el otro antes de que él envíe');
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_esp', 'u_l1')$$, 'P0001', 'Envía tu voto de esta ronda antes de decidir', 'abuso: aceptar el ♥ del otro sin haber enviado el propio');
select u_t.servidor();
select is((select estado from slots where id = 'u_esp'), 'abierto', 'esperando: sigue abierto');

-- ===== Sin coincidencia: osv ♥ l1, lau ♥ l2 (9) =====
select u_t.vota_envia('osv', 'u_sinc', 'u_l1:si');
select u_t.vota_envia('lau', 'u_sinc', 'u_l2:si');
select is(private.resultado_slot('u_sinc', 1) ->> 'tipo', 'sin_decision', 'sin coincidencia: el servidor dice «sin_decision»');
select u_t.como('osv');
select throws_ok($$select elegir_slot('u_sinc', 'u_l1')$$, 'P0001', 'El voto todavía no da un resultado: solo se acepta un lugar que puso el otro', 'abuso: osv no «acepta» su propio ♥');
select is((select elegir_slot('u_sinc', 'u_l2') -> 'salida'), '{"acepto": "osv", "propuso": "lau"}'::jsonb, 'osv acepta el ♥ de lau: queda elegido y dice quién propuso y quién aceptó');
select throws_ok($$select elegir_slot('u_sinc', 'u_l2')$$, 'P0001', 'Este slot ya está decidido: hay que reabrirlo entre los dos', 'repetir la aceptación no la aplica dos veces');
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_sinc', 'u_l1')$$, 'P0001', 'Este slot ya está decidido: hay que reabrirlo entre los dos', 'el otro ya no puede aceptar otro lugar encima');
select u_t.servidor();
select is((select estado || ':' || elegido from slots where id = 'u_sinc'), 'elegido:u_l2', 'sin coincidencia: elegido el lugar aceptado');
select ok((select decidido_por is null from slots where id = 'u_sinc'), 'la salida no gasta turno: decidido_por queda vacío');
select is((select array_agg(rol || ':' || ronda) from aprobaciones where objeto = 'salida' and objeto_id = 'u_sinc'), array['osv:1'], 'registro: una sola fila «salida», de quien aceptó, en su ronda');
select ok(private.turno_empate() is null, 'tras la salida el primer turno sigue sin definir (no lo decidió el código)');

-- ===== Todo vetado, y una sugerencia tardía (8) =====
select u_t.vota_envia('osv', 'u_vet', 'u_l1:si,u_l2:veto');
select u_t.vota_envia('lau', 'u_vet', 'u_l2:si,u_l1:veto');
select is(private.resultado_slot('u_vet', 1) ->> 'tipo', 'ninguna', 'todo vetado: «ninguna»');
select u_t.como('osv');
select throws_ok($$select elegir_slot('u_vet', 'u_l2')$$, 'P0001', 'Ese lugar tiene un veto', 'abuso: aceptar el ♥ del otro sobre un lugar con ✕');
select u_t.como('lau');
select lives_ok($$insert into candidatas(slot_id, lugar_id, propuesta_por) values ('u_vet', 'u_l3', 'osv')$$, 'lau sugiere otro lugar después del voto (intenta firmarlo como de osv)');
select u_t.servidor();
select is((select propuesta_por from candidatas where slot_id = 'u_vet' and lugar_id = 'u_l3'), 'lau', 'quién propuso lo fija el servidor, no el cliente');
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_vet', 'u_l3')$$, 'P0001', 'El voto todavía no da un resultado: solo se acepta un lugar que puso el otro', 'abuso: lau no acepta su propia sugerencia');
select u_t.como('osv');
select throws_ok($$select elegir_slot('u_vet', 'u_l1')$$, 'P0001', 'Ese lugar tiene un veto', 'abuso: osv no acepta su propio ♥ vetado');
select lives_ok($$select elegir_slot('u_vet', 'u_l3')$$, 'osv acepta lo que sugirió lau');
select u_t.servidor();
select is((select estado || ':' || elegido || ':' || coalesce(decidido_por, '-') from slots where id = 'u_vet'), 'elegido:u_l3:-', 'todo vetado: sale por la sugerencia aceptada, sin turno gastado');

-- ===== Empate sin primer turno: los dos ♥ l1 y l2; osv además ♥ l3 (6) =====
select u_t.vota_envia('osv', 'u_emp0', 'u_l1:si,u_l2:si,u_l3:si');
select u_t.vota_envia('lau', 'u_emp0', 'u_l1:si,u_l2:si');
select is(private.resultado_slot('u_emp0', 1) ->> 'tipo', 'empate', 'dos coincidencias: empate (en el servidor)');
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_emp0', 'u_l1')$$, 'P0001', 'Falta acordar quién elige primero en un empate', 'empate sin primer turno: lau no decide uno de los empatados');
select u_t.como('osv');
select throws_ok($$select elegir_slot('u_emp0', 'u_l2')$$, 'P0001', 'Falta acordar quién elige primero en un empate', 'empate sin primer turno: osv tampoco');
select throws_ok($$select elegir_slot('u_emp0', 'u_l3')$$, 'P0001', 'Falta acordar quién elige primero en un empate', 'abuso: osv no acepta su propio ♥ (l3)');
select u_t.como('lau');
select lives_ok($$select elegir_slot('u_emp0', 'u_l3')$$, 'salida del empate sin turno: lau acepta l3, que puso osv');
select u_t.servidor();
select ok((select estado = 'elegido' and elegido = 'u_l3' and decidido_por is null from slots where id = 'u_emp0') and private.turno_empate() is null,
  'empate sin turno: elegido por consentimiento de los dos, sin gastar ni fijar turno');

-- ===== Coincidencia: ronda con resultado (4) =====
select u_t.vota_envia('osv', 'u_coin', 'u_l1:si,u_l3:si');
select u_t.vota_envia('lau', 'u_coin', 'u_l1:si');
select u_t.como('osv');
select lives_ok($$insert into candidatas(slot_id, lugar_id) values ('u_coin', 'u_l4')$$, 'osv sugiere un lugar nuevo sobre una ronda que ya coincide');
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_coin', 'u_l4')$$, 'P0001', 'El resultado del voto es otro lugar', 'abuso: aceptar una sugerencia sobre una ronda con coincidencia');
select throws_ok($$select elegir_slot('u_coin', 'u_l3')$$, 'P0001', 'El resultado del voto es otro lugar', 'abuso: aceptar el ♥ suelto del otro cuando sí hay coincidencia');
select lives_ok($$select elegir_slot('u_coin', 'u_l1')$$, 'la coincidencia se decide como siempre');
select u_t.servidor();

-- ===== Empate con primer turno acordado (lau): el turno manda (6) =====
select u_t.como('osv'); select acordar_primer_turno('lau');
select u_t.como('lau'); select acordar_primer_turno('lau');
select u_t.servidor();
select is(private.turno_empate(), 'lau', 'premisa: los dos acordaron que lau elige primero');
select u_t.vota_envia('osv', 'u_emp1', 'u_l1:si,u_l2:si,u_l3:si');
select u_t.vota_envia('lau', 'u_emp1', 'u_l1:si,u_l2:si');
select u_t.como('osv');
select throws_ok($$select elegir_slot('u_emp1', 'u_l1')$$, 'P0001', 'Este empate lo decide el otro', 'empate con turno: osv no decide');
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_emp1', 'u_l3')$$, 'P0001', 'Ese lugar no está entre los empatados', 'abuso: con turno, el ♥ suelto del otro no se acepta (la ronda tiene resultado)');
select is((select elegir_slot('u_emp1', 'u_l2') ->> 'decidido_por'), 'lau', 'lau decide el empate con su turno');
select u_t.servidor();
select is(private.turno_empate(), 'osv', 'decidir un empate sí gasta el turno: ahora osv');
select is((select count(*)::int from aprobaciones where objeto = 'salida' and objeto_id = 'u_emp1'), 0, 'decidir por turno no se registra como salida');

-- ===== Comida marcada como principal: la misma salida (3) =====
select u_t.vota_envia('osv', 'u_marc', 'u_l1:si,u_l2:veto');
select u_t.vota_envia('lau', 'u_marc', 'u_l2:si,u_l1:veto');
select u_t.como('osv');
select lives_ok($$insert into candidatas(slot_id, lugar_id) values ('u_marc', 'u_l3')$$, 'comida marcada: osv sugiere después del voto');
select u_t.como('lau');
select lives_ok($$select elegir_slot('u_marc', 'u_l3')$$, 'comida marcada: lau acepta lo que sugirió osv');
select u_t.servidor();
select ok((select estado = 'elegido' and decidido_por is null from slots where id = 'u_marc') and private.turno_empate() = 'osv',
  'comida marcada: elegida sin tocar el turno (sigue osv)');

-- ===== Acuerdos revocados después de enviar (3) =====
select u_t.vota_envia('osv', 'u_reglas', 'u_l1:si');
select u_t.vota_envia('lau', 'u_reglas', 'u_l2:si');
select u_t.como('osv');
select aprobar_acuerdo('veto', (select version from acuerdos where id = 'veto'), false);
select u_t.como('lau');
select throws_ok($$select elegir_slot('u_reglas', 'u_l1')$$, 'P0001', 'Faltan las reglas aceptadas por los dos', 'abuso: aceptar sin los acuerdos de voto vigentes');
select u_t.como('osv');
select aprobar_acuerdo('veto', (select version from acuerdos where id = 'veto'), true);
-- osv pide «reabrir» la ronda sin resultado (ola3): esa firma no debe valer para reabrir lo que se decida después.
select is((select reabrir_slot('u_reglas') ->> 'reabierto'), 'false', 'osv pide volver a votar (una sola firma: no reabre)');
select u_t.como('lau');
select lives_ok($$select elegir_slot('u_reglas', 'u_l1')$$, 'con los acuerdos otra vez vigentes, lau acepta el ♥ de osv');
select u_t.servidor();
select is((select count(*)::int from aprobaciones where objeto = 'reabrir' and objeto_id = 'u_reglas'), 0, 'decidir borra las firmas de reabrir de esa ronda');

-- ===== Respaldo (no se decide entre los dos): sin cambio (2) =====
select u_t.como('osv');
insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('u_resp', 'u_l1', 'osv', 'si', 1);
insert into votos_enviados(slot_id, rol, ronda) values ('u_resp', 'osv', 1);
select lives_ok($$select elegir_slot('u_resp', 'u_l2')$$, 'respaldo: una persona decide sola, como antes');
select u_t.servidor();
select is((select count(*)::int from aprobaciones where objeto = 'salida' and objeto_id = 'u_resp'), 0, 'respaldo: no es salida de un voto entre los dos');

select * from finish();
rollback;
