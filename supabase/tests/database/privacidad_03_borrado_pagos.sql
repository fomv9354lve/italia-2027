-- pgTAP privacidad_03 · Borrado suave y recuperación (plan, traslados, pagos, hoteles, tareas), sello de edición,
-- unicidad de pagos por huella y lo que de verdad guarda un aviso de banco.
-- Nota sobre edición simultánea: dentro de UNA transacción now() no cambia, así que el choque real entre dos sesiones se prueba en
-- scripts/prueba_privacidad_servidor.mjs (dos sesiones por la API). Aquí solo se fija qué columnas existen y quién las sella.
-- Correr: docker exec -i supabase_db_insieme_ronda_app psql -U postgres -d postgres -X -At < supabase/tests/database/privacidad_03_borrado_pagos.sql
begin;
select plan(34);

delete from miembros;   -- también corre sobre una base con la semilla de contrato (se deshace al final)
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"pagos":true}}'), ('lau', '{"conecta":{"pagos":true}}')
  on conflict (rol) do update set respuestas = excluded.respuestas;
insert into plan(id, d, h, txt) values ('00000000-0000-0000-0000-00000000f001', 4, '10:00', 'Plan de prueba');
insert into traslados(id, d, de, a) values ('00000000-0000-0000-0000-00000000f002', 4, 'A', 'B');
insert into pagos(id, monto) values ('00000000-0000-0000-0000-00000000f003', 10);
insert into hoteles(id, ciudad, nombre, desde, hasta) values ('00000000-0000-0000-0000-00000000f004', 'Roma', 'Hotel de prueba', 3, 5);
insert into tareas(id, txt) values ('00000000-0000-0000-0000-00000000f005', 'Tarea de prueba');

-- ===== 4. Borrado suave y recuperación como miembro =====
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select lives_ok(format('update public.%I set borrado = now() where id = %L', t, i), 'miembro marca borrado en ' || t)
  from (values ('plan','00000000-0000-0000-0000-00000000f001'),('traslados','00000000-0000-0000-0000-00000000f002'),('pagos','00000000-0000-0000-0000-00000000f003'),('hoteles','00000000-0000-0000-0000-00000000f004'),('tareas','00000000-0000-0000-0000-00000000f005')) v(t, i);   -- 5
select lives_ok(format('update public.%I set borrado = null where id = %L', t, i), 'miembro recupera (borrado = null) en ' || t)
  from (values ('plan','00000000-0000-0000-0000-00000000f001'),('traslados','00000000-0000-0000-0000-00000000f002'),('pagos','00000000-0000-0000-0000-00000000f003'),('hoteles','00000000-0000-0000-0000-00000000f004'),('tareas','00000000-0000-0000-0000-00000000f005')) v(t, i);   -- 5
select is((select count(*) from (select borrado from public.plan union all select borrado from public.traslados union all select borrado from public.pagos union all select borrado from public.hoteles union all select borrado from public.tareas) z where borrado is not null), 0::bigint, 'tras recuperar, ninguna de las 5 filas tiene borrado');
select throws_ok(format('delete from public.%I where id = %L', t, i), '42501', null, 'DELETE real prohibido en ' || t)
  from (values ('plan','00000000-0000-0000-0000-00000000f001'),('traslados','00000000-0000-0000-0000-00000000f002'),('pagos','00000000-0000-0000-0000-00000000f003'),('hoteles','00000000-0000-0000-0000-00000000f004'),('tareas','00000000-0000-0000-0000-00000000f005')) v(t, i);   -- 5
-- Una fila con borrado suave SÍ se puede seguir editando (no hay candado): se documenta.
select lives_ok($q$update public.plan set borrado = now() where id = '00000000-0000-0000-0000-00000000f001'$q$, 'plan: se marca borrado');
-- Expectativa cambiada el 10-dic (Road to 9.0): desde ola1_integridad una fila quitada ya NO acepta cambios de contenido (solo restaurarla).
select throws_ok($q$update public.plan set txt = 'editada estando borrada' where id = '00000000-0000-0000-0000-00000000f001'$q$, 'P0001', 'Esto ya se quitó: restáuralo para cambiarlo', 'plan: una fila con borrado suave rechaza ediciones de contenido (ola 1)');
select isnt((select txt from public.plan where id = '00000000-0000-0000-0000-00000000f001'), 'editada estando borrada', 'plan: la edición sobre fila borrada no se guardó');

-- ===== 3. Sello de edición (base de cualquier detección de choque) =====
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'plan' and column_name ~ '^(version|rev|revision|etag|v)$'), 0::bigint, 'plan NO tiene columna de versión: solo editado (timestamptz) y editado_por');
select is((select data_type from information_schema.columns where table_schema = 'public' and table_name = 'plan' and column_name = 'editado'), 'timestamp with time zone', 'plan.editado es timestamptz (lo pone el trigger sello con now())');
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","email":"lau@prueba.invalid","role":"authenticated"}';
set local role authenticated;
-- (10-dic) la fila sigue quitada: primero se restaura, porque una fila quitada ya no acepta cambios de contenido.
update public.plan set borrado = null where id = '00000000-0000-0000-0000-00000000f001';
update public.plan set nota = 'cambio de lau', editado_por = 'osv' where id = '00000000-0000-0000-0000-00000000f001';
select is((select editado_por from public.plan where id = '00000000-0000-0000-0000-00000000f001'), 'lau', 'el servidor sella editado_por con el rol de quien edita (aunque el cliente mande otro)');
select is((select count(*) from public.plan where id = '00000000-0000-0000-0000-00000000f001' and txt = 'Plan de prueba' and nota = 'cambio de lau'), 1::bigint, 'cada UPDATE solo cambia las columnas que manda: dos personas que tocan campos distintos no se pisan entre sí');
select is((select count(*) from public.plan where id = '00000000-0000-0000-0000-00000000f001' and editado < now() - interval '1 hour'), 0::bigint, 'editado se refresca en cada UPDATE');

-- ===== 5. Pagos: unicidad por huella, manual repetido, y qué guarda un aviso =====
reset role;
select is((select count(*) from pg_constraint where conrelid = 'public.pagos'::regclass and contype = 'u' and pg_get_constraintdef(oid) = 'UNIQUE (huella)'), 1::bigint, 'pagos.huella es UNIQUE');
insert into public.pagos(monto, moneda, comercio, huella) values (5, 'EUR', 'Comercio', 'prueba|h1');
select throws_ok($q$insert into public.pagos(monto, moneda, comercio, huella) values (5, 'EUR', 'Comercio', 'prueba|h1')$q$, '23505', null, 'misma huella dos veces: la segunda se rechaza (no se duplica)');
insert into public.pagos(monto, moneda, comercio) values (7, 'EUR', 'Café');
select lives_ok($q$insert into public.pagos(monto, moneda, comercio) values (7, 'EUR', 'Café')$q$, 'pago manual idéntico y sin huella: SÍ entra de nuevo (NULL no choca)');
select is((select count(*) from public.pagos where comercio = 'Café'), 2::bigint, 'quedan 2 pagos manuales iguales (la app no los fusiona: son gastos reales repetidos)');

-- Aviso de banco por la ruta del servidor (ingresar_pago_verificado con una credencial «pagos» real)
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
create temp table sec as select public.emitir_credencial('pagos', 'prueba') as s;
reset role;
-- La fila es la que arma supabase/functions/ingest/index.ts (línea del pago «cargo»): bruto solo con lo extraído.
select is(public.ingresar_pago_verificado((select s from sec), '{"estado":"cargo","fecha":"2032-09-04T10:00:00Z","monto":25,"moneda":"USD","monto_mxn":null,"comercio":"TIENDA X","fuente":"aviso","pagado_por":"osv","bruto":{"id":"msg-1","fuente":"aviso","monto":25,"moneda":"USD","comercio":"TIENDA X","fecha":null,"tc_fecha":null,"conversion":"pendiente"},"huella":"osv|aviso|id|msg-1","huellas_legadas":["msg-1"]}'::jsonb), 'guardado', 'aviso de banco nuevo: guardado');
select is(public.ingresar_pago_verificado((select s from sec), '{"estado":"cargo","fecha":"2032-09-04T10:00:00Z","monto":25,"moneda":"USD","comercio":"TIENDA X","fuente":"aviso","pagado_por":"osv","bruto":{"id":"msg-1"},"huella":"osv|aviso|id|msg-1","huellas_legadas":["msg-1"]}'::jsonb), 'repetido', 'el mismo aviso reenviado: repetido (no duplica)');
select is((select count(*) from public.pagos where huella = 'osv|aviso|id|msg-1'), 1::bigint, 'solo hay una fila para ese aviso');
select is((select array_agg(k order by k) from jsonb_object_keys((select bruto from public.pagos where huella = 'osv|aviso|id|msg-1')) k), array['comercio','conversion','fecha','fuente','id','moneda','monto','tc_fecha'], 'bruto guarda solo: id del aviso, fuente, monto, moneda, comercio, fecha y datos de conversión (sin cuerpo del aviso)');
select is(public.ingresar_pago_verificado((select s from sec), '{"estado":"por_confirmar","huella":"osv|aviso|c|dudoso","fuente":"aviso","motivo":"sin_verbo","recorte":"Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido Aviso largo repetido","propuesta":null}'::jsonb), 'por_confirmar', 'un aviso dudoso va a por_confirmar, no a pagos');
select is((select length(recorte) from public.por_confirmar where huella = 'pago:osv|aviso|c|dudoso'), 280, 'por_confirmar.recorte guarda hasta 280 caracteres del TEXTO del aviso (enmascarado): es más que «solo monto, moneda y comercio»');

select * from finish();
rollback;
