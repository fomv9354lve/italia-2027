-- pgTAP 14 · Road to 9.0, paquete k_acuerdos_comer (supabase/migraciones/2026-12-10_r9_k_acuerdos_comer.sql).
-- Q06/S03.5: sin las reglas de voto aceptadas por los dos, el servidor rechaza votar y enviar; revocar o cambiar de versión detiene lo nuevo.
-- S03.1: cero coincidencias es «sin_decision»; el primer turno del empate no lo decide el código (se acuerda entre los dos).
-- Corre dentro de UNA transacción con rollback. Usa las cuentas locales a@prueba.local (osv) y b@prueba.local (lau) ya vinculadas, y datos
-- propios con prefijo k_. Si la migración aún no está aplicada a la base, anteponerla dentro de la misma transacción (ver ENTREGA.md).
begin;
select plan(22);

create schema k_t;
grant usage on schema k_t to authenticated;
create function k_t.como(p_rol text) returns void language plpgsql as $f$
declare v_id uuid;
begin
  reset role;
  -- El id de la cuenta lo da GoTrue al crearla (cambia en cada reconstrucción de la base): se busca por correo, no va fijo.
  select id into v_id from auth.users where email = case p_rol when 'osv' then 'a@prueba.local' else 'b@prueba.local' end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'email', case p_rol when 'osv' then 'a@prueba.local' else 'b@prueba.local' end, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $f$;
grant execute on function k_t.como(text) to authenticated;
create function k_t.servidor() returns void language plpgsql as $f$
begin reset role; perform set_config('request.jwt.claims', '', true); end $f$;

-- Datos propios (como servidor).
insert into lugares(id, nombre) values ('k_l1', 'K uno'), ('k_l2', 'K dos'), ('k_l3', 'K tres');
insert into slots(id, d, momento, ancla, estado) values
  ('k_cena1', 40, 'cena', null, 'abierto'),      -- cena sin marcar: ancla por defecto (la cena)
  ('k_cena2', 41, 'cena', null, 'abierto'),
  ('k_cena3', 42, 'cena', null, 'abierto'),
  ('k_comida', 40, 'comida', false, 'abierto'),  -- no es ancla: no pide reglas
  ('k_elegido', 43, 'cena', true, 'elegido');
update slots set elegido = 'k_l1' where id = 'k_elegido';
insert into candidatas(slot_id, lugar_id) values ('k_cena1','k_l1'),('k_cena1','k_l2'),('k_cena2','k_l1'),('k_cena2','k_l2'),('k_cena3','k_l1'),('k_cena3','k_l2'),('k_comida','k_l1'),('k_elegido','k_l1');
-- Reglas sin aceptar por nadie, en su versión vigente.
delete from aprobaciones where objeto in ('acuerdo', 'primer_turno');
update acuerdos set version = version;
delete from slots where decidido_por is not null;   -- sin historia de empates (se deshace con el rollback)

select ok(private.es_ancla('k_cena1') and not private.es_ancla('k_comida') and private.es_ancla('k_elegido'), 'es_ancla: la cena sin marcar lo es; la comida marcada falsa no');
select ok(not private.reglas_de_voto_vigentes(), 'sin aceptar: las reglas de voto no están vigentes');

-- Q06: votar y enviar con 0 acuerdos.
select k_t.como('osv');
select throws_ok($$insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_cena1', 'k_l1', 'osv', 'si', 1)$$, 'P0001', 'Faltan las reglas aceptadas por los dos', 'T06: con 0 acuerdos el servidor rechaza el voto');
select k_t.servidor();
insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_cena1', 'k_l1', 'osv', 'si', 1);   -- como servidor, para probar el envío
select k_t.como('osv');
select throws_ok($$insert into votos_enviados(slot_id, rol, ronda) values ('k_cena1', 'osv', 1)$$, 'P0001', 'Faltan las reglas aceptadas por los dos', 'T06: con 0 acuerdos el servidor rechaza el envío');
select lives_ok($$insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_comida', 'k_l1', 'osv', 'si', 1)$$, 'una comida que no es ancla se puede votar sin acuerdos (no se decide entre los dos)');
select lives_ok($$delete from votos where slot_id = 'k_cena1' and rol = 'osv'$$, 'quitar un voto propio sigue permitido con las reglas sin aceptar');

-- Los dos aceptan la versión vigente de los tres acuerdos de voto.
select lives_ok($$select aprobar_acuerdo(i, (select version from acuerdos where id = i)) from unnest(array['veto','elige','empate']) i$$, 'osv acepta veto, elige y empate');
select k_t.como('lau');
select lives_ok($$select aprobar_acuerdo(i, (select version from acuerdos where id = i)) from unnest(array['veto','elige','empate']) i$$, 'lau acepta veto, elige y empate');
select k_t.servidor();
select ok(private.reglas_de_voto_vigentes(), 'los dos aceptaron: las reglas de voto están vigentes (candado y anclas no hacen falta)');
select k_t.como('osv');
select lives_ok($$insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_cena1', 'k_l1', 'osv', 'si', 1)$$, 'con las reglas vigentes osv vota');
select lives_ok($$insert into votos_enviados(slot_id, rol, ronda) values ('k_cena1', 'osv', 1)$$, 'con las reglas vigentes osv envía');

-- S03.5: revocar detiene lo nuevo y no toca lo pasado; cambiar el texto invalida la versión.
select lives_ok($$select aprobar_acuerdo('veto', (select version from acuerdos where id = 'veto'), false)$$, 'osv revoca su aceptación de «veto»');
select throws_ok($$insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_cena2', 'k_l1', 'osv', 'si', 1)$$, 'P0001', 'Faltan las reglas aceptadas por los dos', 'tras revocar no se vota');
select k_t.servidor();
select is((select estado from slots where id = 'k_elegido'), 'elegido', 'revocar no toca lo ya decidido');
select is((select count(*)::int from votos where slot_id = 'k_cena1' and rol = 'osv'), 1, 'revocar no borra el voto ya enviado');
update acuerdos set texto = texto || ' (v2)' where id = 'elige';
select is((select version from acuerdos where id = 'elige'), 2, 'cambiar el texto sube la versión');
select ok(not private.reglas_de_voto_vigentes(), 'con otra versión del texto, las aceptaciones anteriores ya no valen');

-- S03.1: cero coincidencias no es empate; sin primer turno acordado, un empate no se decide.
insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_cena3', 'k_l1', 'osv', 'si', 1), ('k_cena3', 'k_l2', 'lau', 'si', 1);
select is(private.resultado_slot('k_cena3', 1) ->> 'tipo', 'sin_decision', 'T20: cero coincidencias es «sin_decision», no empate');
select ok(private.turno_empate() is null, 'sin historia y sin acuerdo, el primer turno no está definido (null)');
-- empate real: los dos dan ♥ a las dos opciones
insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('k_cena2', 'k_l1', 'osv', 'si', 1), ('k_cena2', 'k_l2', 'osv', 'si', 1), ('k_cena2', 'k_l1', 'lau', 'si', 1), ('k_cena2', 'k_l2', 'lau', 'si', 1);
select is(private.resultado_slot('k_cena2', 1) ->> 'tipo', 'empate', 'dos coincidencias: empate');
-- primer turno: firmas distintas no valen; la misma firma de los dos sí
select k_t.como('osv'); select acordar_primer_turno('osv');
select k_t.como('lau'); select acordar_primer_turno('lau');
select k_t.servidor();
select ok((select primer_turno from acuerdos where id = 'empate') is null, 'firmas distintas: no hay primer turno acordado');
select k_t.como('lau'); select acordar_primer_turno('osv');
select k_t.servidor();
select is((select primer_turno from acuerdos where id = 'empate'), 'osv', 'los dos firmaron la misma opción: el primer turno queda acordado');

select * from finish();
rollback;
