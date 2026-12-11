-- pgTAP 02 · Escrituras: borrado duro vedado, tablas solo-servidor, RPC de servidor, y "solo lo tuyo".
-- Deriva de schema.sql: revoke delete (6 tablas), revoke insert/update/delete (entorno, trenes_vigilados, evidencias, duelos),
-- revoke update/delete respuestas_duelo, revoke all cuotas, revoke execute de cuota_consumir y agregar_evidencias (antes reemplazar_evidencias),
-- triggers fila_propia (perfil, posiciones) y voto_propio (votos).
begin;
select plan(47);

create schema tprv;
grant usage on schema tprv to anon, authenticated;
-- Falla de permisos o de RLS (SQLSTATE 42501), se cumpla por grant o por política.
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
-- Excepción de los triggers de propiedad (RAISE EXCEPTION = P0001) con su mensaje.
create function tprv.rechazado(p_sql text, p_msg text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, 'P0001'::char(5), p_msg, p_desc); end $f$;
grant execute on function tprv.denegado(text, text), tprv.rechazado(text, text, text) to anon, authenticated;

insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into lugares(id, nombre) values ('l1', 'Lugar uno');
insert into hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'Hotel de prueba', 3, 5);
insert into traslados(d, de, a) values (4, 'A', 'B');
insert into plan(d, h, txt) values (4, '10:00', 'Plan de prueba');
insert into pagos(monto) values (10);
insert into tareas(txt) values ('Tarea de prueba');
insert into slots(id, d, momento) values ('s1', 4, 'cena');
insert into candidatas(slot_id, lugar_id) values ('s1', 'l1');
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}'), ('lau', '{"conecta":{"ubicacion":true}}');
insert into posiciones(rol, lat, lng, t) values ('lau', 41.9, 12.5, now());   -- con hora de captura (sin ella no se guarda)

-- ===== osv (miembro) =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;

-- Lo permitido (4)
select lives_ok($q$insert into public.hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'Otro', 5, 6)$q$, 'osv inserta en hoteles');
select lives_ok($q$update public.hoteles set nota = 'x' where nombre = 'Hotel de prueba'$q$, 'osv actualiza en hoteles');
select lives_ok($q$insert into public.tareas(txt) values ('Nueva')$q$, 'osv inserta en tareas');
select lives_ok($q$insert into public.sugerencias(txt) values ('Nueva')$q$, 'osv inserta en sugerencias');

-- Nada se borra de verdad (6)
select tprv.denegado(format('delete from public.%I', t), 'osv no borra de verdad en ' || t)
  from unnest(array['hoteles','traslados','lugares','plan','pagos','tareas']) as t;

-- Tablas solo-servidor: ni insert, ni update, ni delete (12)
select tprv.denegado(format('insert into public.%I default values', t), 'osv no inserta en ' || t)
  from unnest(array['entorno','trenes_vigilados','evidencias','duelos']) as t;
select tprv.denegado(format('update public.%I set %I = %I', t, c, c), 'osv no actualiza ' || t)
  from unnest(array['entorno','trenes_vigilados','evidencias','duelos'], array['id','numero','campo','semana']) as u(t, c);
select tprv.denegado(format('delete from public.%I', t), 'osv no borra en ' || t)
  from unnest(array['entorno','trenes_vigilados','evidencias','duelos']) as t;

-- Contestar un duelo es definitivo (2), la bitácora y las cuotas no se escriben desde la app (2)
select tprv.denegado('update public.respuestas_duelo set ms = 1', 'osv no cambia una respuesta de duelo');
select tprv.denegado('delete from public.respuestas_duelo', 'osv no borra una respuesta de duelo');
select tprv.denegado($q$insert into public.bitacora(tabla, accion) values ('x', 'INSERT')$q$, 'osv no escribe en la bitácora');
select tprv.denegado($q$insert into public.cuotas(clave, ventana) values ('k', now())$q$, 'osv no escribe en cuotas');

-- RPC de servidor: ni miembro ni anónimo (4, dos aquí y dos abajo)
select tprv.denegado($q$select public.cuota_consumir('k', 60, 5)$q$, 'osv no ejecuta cuota_consumir');
select tprv.denegado($q$select public.agregar_evidencias('l1', '[]'::jsonb)$q$, 'osv no ejecuta agregar_evidencias (reemplazar_evidencias ya no existe: ronda 5)');

-- Propiedad (8): perfil, posiciones
select tprv.rechazado($q$insert into public.perfil(rol) values ('lau')$q$, 'Solo puedes cambiar lo tuyo', 'osv no inserta el perfil de lau');
select tprv.rechazado($q$update public.perfil set listo = true where rol = 'lau'$q$, 'Solo puedes cambiar lo tuyo', 'osv no actualiza el perfil de lau');
select tprv.rechazado($q$delete from public.perfil where rol = 'lau'$q$, 'Solo puedes cambiar lo tuyo', 'osv no borra el perfil de lau');
select lives_ok($q$update public.perfil set listo = true where rol = 'osv'$q$, 'osv actualiza su propio perfil');
select tprv.rechazado($q$insert into public.posiciones(rol, lat, lng) values ('lau', 1, 1) on conflict (rol) do nothing$q$, 'Solo puedes cambiar lo tuyo', 'osv no inserta la posición de lau');
select tprv.rechazado($q$update public.posiciones set lat = 0 where rol = 'lau'$q$, 'Solo puedes cambiar lo tuyo', 'osv no mueve la posición de lau');
select tprv.rechazado($q$delete from public.posiciones where rol = 'lau'$q$, 'Solo puedes cambiar lo tuyo', 'osv no borra la posición de lau');
select lives_ok($q$insert into public.posiciones(rol, lat, lng, t) values ('osv', 41.9, 12.5, now())$q$, 'osv escribe su propia posición');

-- Propiedad (2): votos
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s1', 'l1', 'lau', 'si')$q$, 'Solo puedes votar por ti', 'osv no vota por lau');
-- r9 (k): caso contrario, sin los tres acuerdos firmados por los dos el servidor rechaza el voto en una cena (ancla por omisión).
select tprv.rechazado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s1', 'l1', 'osv', 'si')$q$, 'Faltan las reglas aceptadas por los dos', 'r9: sin los acuerdos de voto firmados, osv no vota');
reset role;
-- r9 (k): el servidor solo deja votar una comida ancla (la marcada o la cena) si los dos firmaron veto, elige y empate, y solo decide un empate
-- con el primer turno acordado. Se firman aquí, como servidor, para que el resto de esta prueba mida lo suyo; el caso contrario va justo antes.
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto', 'elige', 'empate') on conflict do nothing;
insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'primer_turno', 'lau', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate' on conflict do nothing;
update acuerdos set version = version where id in ('veto', 'elige', 'empate');
set local role authenticated;
-- r9 (k): con los acuerdos firmados, el voto propio sigue pasando (esta comprobación ya existía; antes no pedía firmas).
select lives_ok($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s1', 'l1', 'osv', 'si')$q$, 'osv vota por sí mismo');

-- ===== Anónimo (3 + 2 RPC) =====
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado($q$insert into public.hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'X', 1, 2)$q$, 'anónimo no inserta en hoteles');
select tprv.denegado($q$insert into public.votos(slot_id, lugar_id, rol, valor) values ('s1', 'l1', 'osv', 'si')$q$, 'anónimo no vota');
select tprv.denegado($q$insert into public.posiciones(rol, lat, lng) values ('osv', 1, 1)$q$, 'anónimo no escribe posiciones');
select tprv.denegado($q$select public.cuota_consumir('k', 60, 5)$q$, 'anónimo no ejecuta cuota_consumir');
select tprv.denegado($q$select public.agregar_evidencias('l1', '[]'::jsonb)$q$, 'anónimo no ejecuta agregar_evidencias');

-- ===== Ajeno autenticado (2 + 1) =====
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","email":"ajeno@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select tprv.denegado($q$insert into public.hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'X', 1, 2)$q$, 'ajeno no inserta en hoteles');
select tprv.denegado($q$insert into public.perfil(rol) values ('osv')$q$, 'ajeno no inserta perfil');
select is_empty($q$update public.hoteles set nota = 'x' returning id$q$, 'ajeno no actualiza ninguna fila de hoteles');

reset role;
select * from finish();
rollback;
