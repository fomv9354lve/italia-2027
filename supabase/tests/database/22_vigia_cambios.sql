-- pgTAP 22 · Vigía de cambios (2026-12-22_vigia_cambios.sql): un vuelo que llega por correo y ya está en el plan o en traslados
-- (mismo número, día ±1) con otra hora deja un pendiente «cambio» (antes / ahora); nada se escribe solo. Misma hora = repetido.
-- Un aviso más nuevo descarta el anterior. Confirmar pone la hora nueva en esa fila; descartar no toca nada. Una transacción con rollback.
-- Números de vuelo inventados (ZZ), dominio .invalid; sin datos reales.
begin;
select plan(38);

delete from miembros where rol = 'osv';
insert into miembros (email, rol, nombre) values ('vig@prueba.invalid', 'osv', 'Prueba vigía');
insert into auth.users (id, email, email_confirmed_at) values ('cccccccc-0000-0000-0000-0000000000e1', 'vig@prueba.invalid', now());
update miembros set user_id = 'cccccccc-0000-0000-0000-0000000000e1' where email = 'vig@prueba.invalid';
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-0000000000e1","role":"authenticated"}', true);

insert into plan (id, d, h, quien, txt) values
  ('eeeeeeee-0000-0000-0000-000000000001', 18, '12:45', 'osv', 'Vuelo ZZ123 a Ciudad Uno y luego a Ciudad Dos'),
  ('eeeeeeee-0000-0000-0000-000000000002', 17, '10:00', 'osv', 'Vuelo ZZ200 a Ciudad Tres'),
  ('eeeeeeee-0000-0000-0000-000000000003', 3, '07:55', 'osv', 'Aterrizas en Ciudad Cuatro (ZZ300)'),
  ('eeeeeeee-0000-0000-0000-000000000005', 12, '08:00', 'osv', 'Vuelo ZZ500 a Ciudad Cinco');
insert into traslados (id, d, de, a, sale, llega, medio, numero_servicio, boleto) values
  ('eeeeeeee-0000-0000-0000-000000000004', 10, 'Ciudad A', 'Ciudad B', '09:00', '10:10', 'vuelo', 'ZZ 0400', 'in the email');

-- Ítem como lo arma itemReserva() (ingest/logica.js) para un vuelo leído del correo.
create function pg_temp.v(p_k text, p_num text, p_d int, p_sale text, p_llega text default null, p_dl int default null) returns jsonb language sql as $f$
  select jsonb_strip_nulls(jsonb_build_object('por_confirmar', true, 'motivo', 'extraida_por_modelo', 'huella', 'reserva:' || p_k,
    'propuesta', jsonb_build_object('tabla', 'traslados', 'fila', jsonb_build_object('d', p_d, 'de', 'XXX', 'a', 'YYY', 'sale', p_sale, 'llega', p_llega, 'medio', 'vuelo ' || p_num, 'boleto', 'in the email', 'ingesta_clave', p_k)),
    'parecido', jsonb_build_object('d', p_d, 'de', 'XXX', 'a', 'YYY'),
    'vuelo', jsonb_build_object('numero', p_num, 'd', p_d, 'd_llega', coalesce(p_dl, p_d), 'sale', p_sale, 'llega', p_llega))) $f$;
create function pg_temp.res(p_ref text, p_dec text default 'confirmar') returns text language plpgsql as $f$
begin return public.resolver_por_confirmar((select id from public.por_confirmar where tipo = 'cambio' and estado = 'pendiente' and ref_id = p_ref order by creado desc limit 1), p_dec);
exception when others then return 'ERROR: ' || sqlerrm; end $f$;
create function pg_temp.pend(p_ref text) returns int language sql as $f$ select count(*)::int from public.por_confirmar where tipo = 'cambio' and estado = 'pendiente' and ref_id = p_ref $f$;

-- ===== Plan: el vuelo cambió de hora =====
select is(private.ingresar_reserva('osv', pg_temp.v('k1', 'ZZ123', 18, '14:10', '16:35')), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'plan: el mismo vuelo con otra hora = cambio por confirmar');
select is(pg_temp.pend('eeeeeeee-0000-0000-0000-000000000001'), 1, 'plan: un pendiente de cambio');
select is((select propuesta->'antes' from por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-000000000001' and estado = 'pendiente'), '{"d": 18, "h": "12:45"}'::jsonb, 'plan: antes = lo que estaba');
select is((select propuesta->'despues'->>'h' from por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-000000000001' and estado = 'pendiente'), '14:10', 'plan: ahora = la hora nueva');
select is((select h from plan where id = 'eeeeeeee-0000-0000-0000-000000000001'), '12:45', 'plan: nada se escribe solo');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and huella = 'reserva:k1'), 0, 'plan: no se propone un traslado nuevo para un vuelo que ya está');
select is(private.ingresar_reserva('osv', pg_temp.v('k1b', 'ZZ123', 18, '14:10', '16:35')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'plan: el mismo aviso otra vez = repetido');
select is(pg_temp.pend('eeeeeeee-0000-0000-0000-000000000001'), 1, 'plan: sigue un solo pendiente');
-- Llega un aviso más nuevo antes de resolver: sustituye al anterior.
select is(private.ingresar_reserva('osv', pg_temp.v('k2', 'AF0123', 18, '15:00'))->>'motivo', 'extraida_por_modelo', 'otra aerolínea con el mismo número NO es el mismo vuelo');
select is(private.ingresar_reserva('osv', pg_temp.v('k3', 'ZZ123', 18, '15:00')), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'plan: un aviso más nuevo = otro cambio');
select is(pg_temp.pend('eeeeeeee-0000-0000-0000-000000000001'), 1, 'plan: el aviso viejo se descarta, queda uno');
select is((select propuesta->'despues'->>'h' from por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-000000000001' and estado = 'pendiente'), '15:00', 'plan: el que queda es el más nuevo');
select is(pg_temp.res('eeeeeeee-0000-0000-0000-000000000001'), 'confirmado', 'plan: confirmar el cambio');
select is((select d || ' ' || h from plan where id = 'eeeeeeee-0000-0000-0000-000000000001'), '18 15:00', 'plan: la fila queda con la hora nueva');
select is((select editado_por from plan where id = 'eeeeeeee-0000-0000-0000-000000000001'), 'osv', 'plan: queda quién lo aplicó');

-- ===== Misma hora, número parecido, sin hora =====
select is(private.ingresar_reserva('osv', pg_temp.v('k4', 'ZZ200', 17, '10:00')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'misma hora = repetido, sin pendiente');
select is(pg_temp.pend('eeeeeeee-0000-0000-0000-000000000002'), 0, 'misma hora: ningún pendiente');
select is(private.ingresar_reserva('osv', pg_temp.v('k5', 'ZZ12', 18, '09:00'))->>'motivo', 'extraida_por_modelo', 'ZZ12 no es ZZ123: reserva nueva por confirmar');
select is(private.ingresar_reserva('osv', pg_temp.v('k6', 'ZZ200', 17, null)), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'sin hora en el correo = no hay cambio que proponer');
select is(private.ingresar_reserva('osv', pg_temp.v('k7', 'ZZ200', 25, '11:00'))->>'motivo', 'extraida_por_modelo', 'el mismo número a más de un día = otro vuelo');

-- ===== Llegada: «Aterrizas…» se compara con la hora de llegada =====
select is(private.ingresar_reserva('osv', pg_temp.v('k8', 'ZZ300', 2, '21:00', '07:55', 3)), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'llegada: misma hora de llegada = repetido (aunque salga la víspera)');
select is(private.ingresar_reserva('osv', pg_temp.v('k9', 'ZZ300', 2, '21:00', '08:40', 3)), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'llegada: otra hora de llegada = cambio');
select is((select propuesta->'despues' from por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-000000000003' and estado = 'pendiente'), '{"d": 3, "h": "08:40", "llega": null}'::jsonb, 'llegada: ahora = día y hora de llegada');

-- ===== Traslados: número en numero_servicio con cero a la izquierda =====
select is(private.ingresar_reserva('osv', pg_temp.v('k10', 'ZZ400', 10, '09:30', '10:40')), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'traslados: «ZZ 0400» es ZZ400 = cambio');
select is(pg_temp.res('eeeeeeee-0000-0000-0000-000000000004'), 'confirmado', 'traslados: confirmar');
select is((select sale || '-' || llega from traslados where id = 'eeeeeeee-0000-0000-0000-000000000004'), '09:30-10:40', 'traslados: salida y llegada nuevas');

-- ===== Descartar y fila quitada =====
select is(private.ingresar_reserva('osv', pg_temp.v('k11', 'ZZ500', 12, '09:15')), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'ZZ500: cambio');
select is(pg_temp.res('eeeeeeee-0000-0000-0000-000000000005', 'descartar') || ' ' || (select h from plan where id = 'eeeeeeee-0000-0000-0000-000000000005'), 'descartado 08:00', 'descartar no toca la fila');
select is(private.ingresar_reserva('osv', pg_temp.v('k12', 'ZZ500', 12, '09:45')), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'ZZ500: otro aviso');
update plan set borrado = now() where id = 'eeeeeeee-0000-0000-0000-000000000005';
select matches(pg_temp.res('eeeeeeee-0000-0000-0000-000000000005'), '^ERROR: registro_quitado', 'confirmar sobre una fila quitada = error claro, no se revive');

-- ===== Código compartido: el correo trae otro número del mismo vuelo =====
insert into plan (id, d, h, quien, txt) values
  ('eeeeeeee-0000-0000-0000-000000000006', 6, '07:55', 'osv', 'Aterrizas en Ciudad Seis (YY182)'),
  ('eeeeeeee-0000-0000-0000-000000000007', 6, '10:20', 'osv', 'Aterriza en Ciudad Seis (otra aerolínea, sin escalas)'),
  ('eeeeeeee-0000-0000-0000-000000000008', 7, '09:00', 'osv', 'Aterrizas en Ciudad Siete (YY701)'),
  ('eeeeeeee-0000-0000-0000-000000000009', 7, '10:00', 'osv', 'Aterriza en Ciudad Siete (YY702)'),
  ('eeeeeeee-0000-0000-0000-000000000010', 8, '08:00', 'osv', 'Aterrizas en Ciudad Ocho (YY800)');
select is(private.ingresar_reserva('osv', pg_temp.v('k20', 'ZZ3626', 5, '16:00', '06:35', 6)), '{"guardada": false, "por_confirmar": true, "motivo": "cambio_de_horario"}'::jsonb, 'código compartido: la única llegada en avión de ese día = cambio');
select is((select propuesta->>'vuelo' from por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-000000000006' and estado = 'pendiente'), 'ZZ3626 (YY182)', 'código compartido: se ven los dos números');
select is((select propuesta->'despues' from por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-000000000006' and estado = 'pendiente'), '{"d": 6, "h": "06:35", "llega": null}'::jsonb, 'código compartido: ahora = la llegada nueva');
select is(pg_temp.res('eeeeeeee-0000-0000-0000-000000000006'), 'confirmado', 'código compartido: confirmar');
select is((select h from plan where id = 'eeeeeeee-0000-0000-0000-000000000006') || ' ' || (select h from plan where id = 'eeeeeeee-0000-0000-0000-000000000007'), '06:35 10:20', 'código compartido: cambia solo esa llegada');
select isnt(private.ingresar_reserva('osv', pg_temp.v('k21', 'ZZ7000', 7, '01:00', '09:30', 7))->>'motivo', 'cambio_de_horario', 'dos llegadas en avión ese día: no se adivina cuál');
select isnt(private.ingresar_reserva('osv', pg_temp.v('k22', 'ZZ8000', 8, '07:00', '14:00', 8))->>'motivo', 'cambio_de_horario', 'llegada a más de 3 h: no se toma como la misma');
select is((select count(*)::int from por_confirmar where tipo = 'cambio' and ref_id in ('eeeeeeee-0000-0000-0000-000000000008', 'eeeeeeee-0000-0000-0000-000000000009', 'eeeeeeee-0000-0000-0000-000000000010')), 0, 'sin cambios propuestos sobre esas llegadas');

select * from finish();
rollback;
