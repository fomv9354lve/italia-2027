-- pgTAP 21 · v53 H1/H5: lo que llega por correo queda «por confirmar» PERO con la deduplicación de vuelta (2026-12-12_v53_ingest.sql):
-- (1) la misma identidad de negocio ya viva = repetida, sin pendiente; (2) un pendiente sin resolver con la misma clave no se duplica;
-- (3) sin código y parecida a una viva = pendiente marcado (propuesta.parecido_a); confirmar inserta con la misma identidad y, si la fila ya existía,
-- cierra el pendiente como «ya_existia» sin error. Hotel, traslado y actividad; y el cargo del teléfono + el de Gmail a ±10 min.
-- Una transacción con rollback. Dominio .invalid; sin datos reales.
begin;
select plan(73);

delete from miembros where rol = 'osv';
insert into miembros (email, rol, nombre) values ('v53i@prueba.invalid', 'osv', 'Prueba v53i');
insert into auth.users (id, email, email_confirmed_at) values ('cccccccc-0000-0000-0000-0000000000d1', 'v53i@prueba.invalid', now());
update miembros set user_id = 'cccccccc-0000-0000-0000-0000000000d1' where email = 'v53i@prueba.invalid';
insert into perfil (rol, respuestas) values ('osv', '{"conecta":{"pagos":true}}') on conflict (rol) do update set respuestas = excluded.respuestas;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

-- Ítem tal como lo arma itemReserva() de ingest/logica.js para una reserva de correo: por_confirmar + propuesta + clave (con código) o parecido (sin código).
create function pg_temp.it(p_t text, p_k text, p_cod text, p_v text default '') returns jsonb language sql as $f$
  select jsonb_strip_nulls(case p_t
    when 'hoteles' then jsonb_build_object('por_confirmar', true, 'motivo', 'correo_sin_verificar', 'huella', 'reserva:' || p_k,
      'propuesta', jsonb_build_object('tabla', 'hoteles', 'fila', jsonb_build_object('nombre', 'Hotel Sole' || p_v, 'ciudad', 'Roma', 'desde', 3, 'hasta', 6, 'confirmacion', p_cod, 'ingesta_clave', p_k)),
      'clave', case when p_cod is not null then jsonb_build_object('confirmacion', p_cod, 'desde', 3, 'nombre', 'Hotel Sole' || p_v) end,
      'parecido', case when p_cod is null then jsonb_build_object('nombre', 'Hotel Sole' || p_v, 'desde', 3) end)
    when 'traslados' then jsonb_build_object('por_confirmar', true, 'motivo', 'correo_sin_verificar', 'huella', 'reserva:' || p_k,
      'propuesta', jsonb_build_object('tabla', 'traslados', 'fila', jsonb_build_object('d', 4, 'de', 'Roma' || p_v, 'a', 'Florencia', 'sale', '09:00', 'llega', '10:30', 'medio', 'tren', 'boleto', coalesce(p_cod, 'in the email'), 'ingesta_clave', p_k)),
      'clave', case when p_cod is not null then jsonb_build_object('boleto', p_cod, 'd', 4, 'de', 'Roma' || p_v, 'a', 'Florencia', 'sale', '09:00', 'medio', 'tren') end,
      'parecido', case when p_cod is null then jsonb_build_object('d', 4, 'de', 'Roma' || p_v, 'a', 'Florencia') end)
    else jsonb_build_object('por_confirmar', true, 'motivo', 'correo_sin_verificar', 'huella', 'reserva:' || p_k,
      'propuesta', jsonb_build_object('tabla', 'plan', 'fila', jsonb_build_object('d', 5, 'h', '20:00', 'quien', 'ambos', 'txt', 'Trattoria Luna' || p_v, 'reservado', true, 'nota', case when p_cod is not null then 'Booking ' || p_cod end, 'ingesta_clave', p_k)),
      'clave', case when p_cod is not null then jsonb_build_object('d', 5, 'h', '20:00', 'txt', 'Trattoria Luna' || p_v, 'nota', 'Booking ' || p_cod) end,
      'parecido', case when p_cod is null then jsonb_build_object('d', 5, 'h', '20:00', 'txt', 'Trattoria Luna' || p_v) end)
  end) $f$;
-- Resuelve un pendiente por su huella; un error se devuelve como texto para que cada comprobación diga su propio resultado.
create function pg_temp.res(p_huella text) returns text language plpgsql as $f$
begin return public.resolver_por_confirmar((select id from public.por_confirmar where huella = p_huella), 'confirmar');
exception when others then return 'ERROR: ' || sqlerrm; end $f$;

-- ===== hotel: hoteles =====
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'a-hotel1', 'V53I-HOTEL-1')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar"}'::jsonb, 'hotel: reserva por correo nueva = por confirmar');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'a-hotel1', 'V53I-HOTEL-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'hotel: el mismo correo otra vez = repetida');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'a-hotel2', 'V53I-HOTEL-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'hotel: otro correo con el mismo código y un pendiente sin resolver = repetida');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = 'hoteles' and propuesta->'fila'->>'confirmacion' = 'V53I-HOTEL-1'), 1, 'hotel: sigue UN solo pendiente');
select is(pg_temp.res('reserva:a-hotel1'), 'confirmado', 'hotel: confirmar');
select is((select count(*)::int from hoteles where confirmacion = 'V53I-HOTEL-1' and borrado is null), 1, 'hotel: la fila existe una sola vez');
select is((select estado from por_confirmar where huella = 'reserva:a-hotel1'), 'confirmado', 'hotel: el pendiente queda resuelto');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'a-hotel3', 'V53I-HOTEL-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'hotel: llega otro correo y la fila ya está viva = repetida');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = 'hoteles' and propuesta->'fila'->>'confirmacion' = 'V53I-HOTEL-1'), 0, 'hotel: y no crea pendiente');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'a-hotel4', null)), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar", "posible_duplicado": true}'::jsonb, 'hotel: sin código y parecida a una viva = pendiente marcado como posible duplicado');
select is((select propuesta->>'parecido_a' from por_confirmar where huella = 'reserva:a-hotel4'), (select id::text from hoteles where confirmacion = 'V53I-HOTEL-1' and borrado is null), 'hotel: la marca apunta a la fila viva');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'z-hotel1', 'V53I-HOTEL-2'))->>'por_confirmar', 'true', 'hotel: pendiente para una fila que se creará por otra vía');
select lives_ok($q$select private.insertar_reserva('hoteles', pg_temp.it('hoteles', 'z-hotel9', 'V53I-HOTEL-2')->'propuesta'->'fila', 'osv')$q$, 'hotel: esa fila aparece por otra vía (mismo código)');
select is(pg_temp.res('reserva:z-hotel1'), 'ya_existia', 'hotel: confirmar lo que ya existía = se cierra como «ya existía», sin error');
select is((select count(*)::int from hoteles where confirmacion = 'V53I-HOTEL-2' and borrado is null) || '/' || (select estado from por_confirmar where huella = 'reserva:z-hotel1'), '1/confirmado', 'hotel: una sola fila y el pendiente cerrado');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'b-hotel1', null, ' B')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar"}'::jsonb, 'hotel: dos correos sin código antes de confirmar: el primero sale sin marca');
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'b-hotel2', null, ' B')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar", "posible_duplicado": true}'::jsonb, 'hotel: el segundo sale marcado como posible duplicado');
select is((select propuesta->>'parecido_pendiente' from por_confirmar where huella = 'reserva:b-hotel2'), (select id::text from por_confirmar where huella = 'reserva:b-hotel1'), 'hotel: y apunta al pendiente anterior');
select is(pg_temp.res('reserva:b-hotel1'), 'confirmado', 'hotel: confirmar el primero');
select is(pg_temp.res('reserva:b-hotel2'), 'confirmado', 'hotel: confirmar el segundo');
select is((select count(*)::int from por_confirmar where tipo = 'posible_duplicado' and ref_tabla = 'hoteles' and ref_id = (select id::text from hoteles where ingesta_clave = 'b-hotel2')), 1, 'hotel: al confirmar queda el aviso posible_duplicado');
select is((select count(*)::int from hoteles where ingesta_clave in ('b-hotel1', 'b-hotel2') and borrado is null), 2, 'hotel: no se funde ni se descarta nada solo (las dos siguen vivas)');

-- ===== traslado: traslados =====
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'a-traslado1', 'V53I-TRASLADO-1')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar"}'::jsonb, 'traslado: reserva por correo nueva = por confirmar');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'a-traslado1', 'V53I-TRASLADO-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'traslado: el mismo correo otra vez = repetida');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'a-traslado2', 'V53I-TRASLADO-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'traslado: otro correo con el mismo código y un pendiente sin resolver = repetida');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = 'traslados' and propuesta->'fila'->>'boleto' = 'V53I-TRASLADO-1'), 1, 'traslado: sigue UN solo pendiente');
select is(pg_temp.res('reserva:a-traslado1'), 'confirmado', 'traslado: confirmar');
select is((select count(*)::int from traslados where boleto = 'V53I-TRASLADO-1' and borrado is null), 1, 'traslado: la fila existe una sola vez');
select is((select estado from por_confirmar where huella = 'reserva:a-traslado1'), 'confirmado', 'traslado: el pendiente queda resuelto');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'a-traslado3', 'V53I-TRASLADO-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'traslado: llega otro correo y la fila ya está viva = repetida');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = 'traslados' and propuesta->'fila'->>'boleto' = 'V53I-TRASLADO-1'), 0, 'traslado: y no crea pendiente');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'a-traslado4', null)), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar", "posible_duplicado": true}'::jsonb, 'traslado: sin código y parecida a una viva = pendiente marcado como posible duplicado');
select is((select propuesta->>'parecido_a' from por_confirmar where huella = 'reserva:a-traslado4'), (select id::text from traslados where boleto = 'V53I-TRASLADO-1' and borrado is null), 'traslado: la marca apunta a la fila viva');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'z-traslado1', 'V53I-TRASLADO-2'))->>'por_confirmar', 'true', 'traslado: pendiente para una fila que se creará por otra vía');
select lives_ok($q$select private.insertar_reserva('traslados', pg_temp.it('traslados', 'z-traslado9', 'V53I-TRASLADO-2')->'propuesta'->'fila', 'osv')$q$, 'traslado: esa fila aparece por otra vía (mismo código)');
select is(pg_temp.res('reserva:z-traslado1'), 'ya_existia', 'traslado: confirmar lo que ya existía = se cierra como «ya existía», sin error');
select is((select count(*)::int from traslados where boleto = 'V53I-TRASLADO-2' and borrado is null) || '/' || (select estado from por_confirmar where huella = 'reserva:z-traslado1'), '1/confirmado', 'traslado: una sola fila y el pendiente cerrado');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'b-traslado1', null, ' B')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar"}'::jsonb, 'traslado: dos correos sin código antes de confirmar: el primero sale sin marca');
select is(private.ingresar_reserva('osv', pg_temp.it('traslados', 'b-traslado2', null, ' B')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar", "posible_duplicado": true}'::jsonb, 'traslado: el segundo sale marcado como posible duplicado');
select is((select propuesta->>'parecido_pendiente' from por_confirmar where huella = 'reserva:b-traslado2'), (select id::text from por_confirmar where huella = 'reserva:b-traslado1'), 'traslado: y apunta al pendiente anterior');
select is(pg_temp.res('reserva:b-traslado1'), 'confirmado', 'traslado: confirmar el primero');
select is(pg_temp.res('reserva:b-traslado2'), 'confirmado', 'traslado: confirmar el segundo');
select is((select count(*)::int from por_confirmar where tipo = 'posible_duplicado' and ref_tabla = 'traslados' and ref_id = (select id::text from traslados where ingesta_clave = 'b-traslado2')), 1, 'traslado: al confirmar queda el aviso posible_duplicado');
select is((select count(*)::int from traslados where ingesta_clave in ('b-traslado1', 'b-traslado2') and borrado is null), 2, 'traslado: no se funde ni se descarta nada solo (las dos siguen vivas)');

-- ===== actividad: plan =====
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'a-actividad1', 'V53I-ACTIVIDAD-1')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar"}'::jsonb, 'actividad: reserva por correo nueva = por confirmar');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'a-actividad1', 'V53I-ACTIVIDAD-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'actividad: el mismo correo otra vez = repetida');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'a-actividad2', 'V53I-ACTIVIDAD-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'actividad: otro correo con el mismo código y un pendiente sin resolver = repetida');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = 'plan' and propuesta->'fila'->>'nota' = 'Booking V53I-ACTIVIDAD-1'), 1, 'actividad: sigue UN solo pendiente');
select is(pg_temp.res('reserva:a-actividad1'), 'confirmado', 'actividad: confirmar');
select is((select count(*)::int from plan where nota = 'Booking V53I-ACTIVIDAD-1' and borrado is null), 1, 'actividad: la fila existe una sola vez');
select is((select estado from por_confirmar where huella = 'reserva:a-actividad1'), 'confirmado', 'actividad: el pendiente queda resuelto');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'a-actividad3', 'V53I-ACTIVIDAD-1')), '{"guardada": false, "motivo": "duplicate"}'::jsonb, 'actividad: llega otro correo y la fila ya está viva = repetida');
select is((select count(*)::int from por_confirmar where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = 'plan' and propuesta->'fila'->>'nota' = 'Booking V53I-ACTIVIDAD-1'), 0, 'actividad: y no crea pendiente');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'a-actividad4', null)), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar", "posible_duplicado": true}'::jsonb, 'actividad: sin código y parecida a una viva = pendiente marcado como posible duplicado');
select is((select propuesta->>'parecido_a' from por_confirmar where huella = 'reserva:a-actividad4'), (select id::text from plan where nota = 'Booking V53I-ACTIVIDAD-1' and borrado is null), 'actividad: la marca apunta a la fila viva');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'z-actividad1', 'V53I-ACTIVIDAD-2'))->>'por_confirmar', 'true', 'actividad: pendiente para una fila que se creará por otra vía');
select lives_ok($q$select private.insertar_reserva('plan', pg_temp.it('plan', 'z-actividad9', 'V53I-ACTIVIDAD-2')->'propuesta'->'fila', 'osv')$q$, 'actividad: esa fila aparece por otra vía (mismo código)');
select is(pg_temp.res('reserva:z-actividad1'), 'ya_existia', 'actividad: confirmar lo que ya existía = se cierra como «ya existía», sin error');
select is((select count(*)::int from plan where nota = 'Booking V53I-ACTIVIDAD-2' and borrado is null) || '/' || (select estado from por_confirmar where huella = 'reserva:z-actividad1'), '1/confirmado', 'actividad: una sola fila y el pendiente cerrado');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'b-actividad1', null, ' B')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar"}'::jsonb, 'actividad: dos correos sin código antes de confirmar: el primero sale sin marca');
select is(private.ingresar_reserva('osv', pg_temp.it('plan', 'b-actividad2', null, ' B')), '{"guardada": false, "por_confirmar": true, "motivo": "correo_sin_verificar", "posible_duplicado": true}'::jsonb, 'actividad: el segundo sale marcado como posible duplicado');
select is((select propuesta->>'parecido_pendiente' from por_confirmar where huella = 'reserva:b-actividad2'), (select id::text from por_confirmar where huella = 'reserva:b-actividad1'), 'actividad: y apunta al pendiente anterior');
select is(pg_temp.res('reserva:b-actividad1'), 'confirmado', 'actividad: confirmar el primero');
select is(pg_temp.res('reserva:b-actividad2'), 'confirmado', 'actividad: confirmar el segundo');
select is((select count(*)::int from por_confirmar where tipo = 'posible_duplicado' and ref_tabla = 'plan' and ref_id = (select id::text from plan where ingesta_clave = 'b-actividad2')), 1, 'actividad: al confirmar queda el aviso posible_duplicado');
select is((select count(*)::int from plan where ingesta_clave in ('b-actividad1', 'b-actividad2') and borrado is null), 2, 'actividad: no se funde ni se descarta nada solo (las dos siguen vivas)');

-- ===== Una violación única que NO es de identidad de negocio no se disfraza de «ya existía» =====
create unique index tmp_v53i_nombre on hoteles (nombre) where nombre = 'Hotel Sole Unico';
select is(private.ingresar_reserva('osv', pg_temp.it('hoteles', 'u-1', 'V53I-UNI', ' Unico'))->>'por_confirmar', 'true', 'otra única: pendiente de hotel creado');
insert into hoteles (ciudad, nombre, desde, hasta, confirmacion) values ('Roma', 'Hotel Sole Unico', 3, 6, 'V53I-OTRO');
select matches(pg_temp.res('reserva:u-1'), '^ERROR: .*tmp_v53i_nombre', 'otra única: la función lanza el error (no devuelve ya_existia)');
select is((select estado from por_confirmar where huella = 'reserva:u-1'), 'pendiente', 'otra única: el pendiente queda sin resolver');
drop index tmp_v53i_nombre;

-- ===== Cargos: el aviso del teléfono y el mismo cargo por Gmail dentro de 10 minutos =====
select is(private.ingresar_pago('osv', '{"estado":"cargo","huella":"v53i|macrodroid|id|1","monto":42.5,"moneda":"EUR","comercio":"BAR X","fuente":"macrodroid","fecha":"2032-05-04T12:00:00Z","monto_eur":42.5,"tc_eur":1}'::jsonb), 'guardado', 'cargo del teléfono: guardado');
select is(private.ingresar_pago('osv', '{"estado":"cargo","huella":"v53i|gmail|id|2","monto":42.5,"moneda":"EUR","comercio":"BAR X","fuente":"gmail","fecha":"2032-05-04T12:01:00Z","monto_eur":42.5,"tc_eur":1}'::jsonb), 'posible_duplicado', 'el mismo cargo por Gmail a 1 minuto: se marca posible duplicado');
select is((select count(*)::int from por_confirmar where tipo = 'posible_duplicado' and motivo = 'pago_parecido_a_10_min' and ref_id in (select id::text from pagos where huella like 'v53i|%')), 1, 'queda UN aviso de duplicado (no se funden ni se borran solos)');
select is((select count(*)::int from por_confirmar where tipo = 'pago' and huella like 'pago:v53i|%'), 0, 'el cargo de Gmail entra directo: ninguno quedó en por confirmar');
select * from finish();
rollback;
