-- pgTAP privacidad_01 · Tercero sin autorización (autenticado que NO es miembro) y visitante anónimo:
-- no leen ni escriben NINGUNA tabla de public y no ejecutan ninguna función RPC de escritura.
-- Las tablas y funciones se descubren en el catálogo (pg_class, pg_proc): si mañana se agrega una sin sembrar o sin probar, la suite falla.
-- Dominio .invalid y ids sintéticos: sin datos reales. Todo corre en una transacción que se deshace.
-- Correr: docker exec -i supabase_db_insieme_ronda_app psql -U postgres -d postgres -X -At < supabase/tests/database/privacidad_01_tercero_anonimo.sql
begin;
select plan(106); -- v53: +2 por la tabla errores_cliente (sembrada y huella intacta)

create schema tprv;
grant usage on schema tprv to anon, authenticated;
-- Muestra (una fila por tabla, como JSON) y huella del contenido de cada tabla, tomadas como superusuario.
create table tprv.muestra (t text primary key, j jsonb, n bigint, huella text);
grant select on tprv.muestra to anon, authenticated;
create function tprv.huella(t text) returns text language plpgsql as $f$
declare h text; begin execute format('select coalesce(md5(string_agg(x::text, ''|'' order by x::text)), ''vacia'') from public.%I x', t) into h; return h; end $f$;
-- Cuenta lo que el rol actual ve; sin privilegio cuenta 0.
create function tprv.filas(t text) returns bigint language plpgsql as $f$
declare n bigint; begin
  if t = 'miembros' then execute 'select count(email) from public.miembros' into n;
  else execute format('select count(*) from public.%I', t) into n; end if;
  return n;
exception when insufficient_privilege then return 0; end $f$;
-- Intenta una escritura: 'rechazada' si lanza error, 'sin_efecto' o 'aceptada(n)' según filas tocadas.
create function tprv.intenta(p_sql text) returns text language plpgsql as $f$
declare n bigint; begin execute p_sql; get diagnostics n = row_count; return case when n = 0 then 'sin_efecto' else 'aceptada(' || n || ')' end;
exception when others then return 'rechazada'; end $f$;
grant execute on function tprv.huella(text), tprv.filas(text), tprv.intenta(text) to anon, authenticated;

-- ===== Datos de prueba (superusuario) =====
delete from miembros;   -- también corre sobre una base con la semilla de contrato (se deshace al final)
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into lugares(id, nombre) values ('pv1', 'Lugar uno'), ('pv2', 'Lugar dos');
insert into hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'Hotel de prueba', 3, 5);
insert into traslados(d, de, a) values (4, 'A', 'B');
insert into plan(d, h, txt) values (4, '10:00', 'Plan de prueba');
insert into errores_cliente(ocurrio, version, superficie, mensaje, navegador, sistema, rol, en_linea) values (now(), 'it27-prueba', 'dia', 'Error de prueba', 'Chrome', 'Android', 'osv', true); -- v53 (OBS)
insert into slots(id, d, momento) values ('s1', 4, 'cena');
insert into candidatas(slot_id, lugar_id) values ('s1', 'pv1');
insert into votos(slot_id, lugar_id, rol, valor) values ('s1', 'pv1', 'osv', 'si'), ('s1', 'pv1', 'lau', 'veto');
insert into votos_enviados(slot_id, rol) values ('s1', 'osv'), ('s1', 'lau');
insert into acuerdos(id, texto) values ('prueba', 'texto') on conflict do nothing;
insert into pagos(monto) values (10);
insert into presupuesto(id) values (1) on conflict do nothing;
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}'), ('lau', '{"conecta":{"ubicacion":true}}') on conflict (rol) do update set respuestas = excluded.respuestas;
insert into posiciones(rol, lat, lng, t) values ('osv', 41.9, 12.5, now()) on conflict (rol) do nothing;
insert into tareas(txt) values ('Tarea de prueba');
insert into sugerencias(txt) values ('Sugerencia de prueba');
insert into entorno(id, tipo, titulo, accion, fuente, revisado) values ('e1', 'clima', '{"es":"t"}', '{"es":"a"}', 'https://ejemplo.invalid', now());
insert into trenes_vigilados(traslado_id, d) select id, 4 from traslados limit 1;
insert into evidencias(lugar_id, campo, valor, fragmento, fuente_url, verificado, caduca) values ('pv1', 'alerta:pecera', 'true'::jsonb, 'cita', 'https://ejemplo.invalid', now(), now() + interval '1 day');
insert into duelos(id, semana, a_lugar, b_lugar) values ('00000000-0000-0000-0000-0000000000d1', date '2026-12-14', 'pv1', 'pv2');
insert into respuestas_duelo(duelo_id, rol, eleccion) values ('00000000-0000-0000-0000-0000000000d1', 'osv', 'a');
insert into cuotas(clave, ventana) values ('k', now());
insert into aprobaciones(objeto, objeto_id, rol, ronda) values ('acuerdo', 'prueba', 'osv', 1);
insert into por_confirmar(tipo, rol, huella, motivo) values ('pago', 'osv', 'h-prueba', 'prueba');
insert into vigia_corridas(prefijo, revisado) values ('prueba', now());
insert into viaje(id, inicio, fin, ciudad_dia, ciudad_noche) values (1, '2032-09-03', '2032-09-18', '{}', '{}') on conflict (id) do nothing;
-- bitacora ya recibe filas de los triggers; se asegura una.
insert into bitacora(tabla, fila, accion, quien) values ('prueba', 'x', 'x', 'osv');

create table tprv.cred0 as select count(*) as n from private.credenciales;   -- credenciales que ya había antes de los intentos
-- Muestra y huella por tabla (todas las de public, descubiertas en el catálogo).
do $$ declare t text; j jsonb; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 1 loop
    execute format('select to_jsonb(x) from public.%I x limit 1', t) into j;
    insert into tprv.muestra(t, j, n, huella) values (t, j, (select 0), tprv.huella(t));
    execute format('update tprv.muestra set n = (select count(*) from public.%I) where t = %L', t, t);
  end loop;
end $$;

-- (1) Premisa: cada tabla del catálogo trae al menos una fila (si no, «0 filas» no prueba nada). Una aserción por tabla.
select ok(n >= 1, 'sembrada: ' || t) from tprv.muestra order by t;                                             -- 28 (nº de tablas de public con la v53)
-- (2) Estructura: RLS activo en toda tabla de public.
select ok((select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), 'RLS activo: ' || t) from tprv.muestra order by t;   -- 27

-- ===== Anónimo =====
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is(count(*) filter (where tprv.filas(t) > 0), 0::bigint, 'anónimo: ninguna tabla devuelve filas') from tprv.muestra;           -- 1
select is(count(*) filter (where tprv.intenta(format('insert into public.%I select * from jsonb_populate_record(null::public.%I, (select j from tprv.muestra where t = %L))', t, t, t)) like 'aceptada%'), 0::bigint, 'anónimo: ningún insert entra') from tprv.muestra;  -- 1
select is(count(*) filter (where tprv.intenta(format('delete from public.%I', t)) like 'aceptada%'), 0::bigint, 'anónimo: ningún delete borra') from tprv.muestra;   -- 1
select is(count(*) filter (where tprv.intenta(format('update public.%I x set %I = x.%I', t, (select a.attname from pg_attribute a where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1), (select a.attname from pg_attribute a where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1))) like 'aceptada%'), 0::bigint, 'anónimo: ningún update toca filas') from tprv.muestra;  -- 1
select is((select count(*) from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'), 0::bigint, 'anónimo no tiene ningún permiso de tabla en public');   -- 1
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute')), 0::bigint, 'anónimo no ejecuta ninguna función de public ni private');   -- 1
select throws_ok($q$select public.emitir_credencial('agente', 'x')$q$, '42501', null, 'anónimo no emite credenciales');
select throws_ok($q$select public.vincular_miembro()$q$, '42501', null, 'anónimo no vincula miembro');
select throws_ok($q$select public.aprobar_acuerdo('prueba', 1, true)$q$, '42501', null, 'anónimo no aprueba acuerdos');
select throws_ok($q$select public.elegir_slot('s1', 'pv1')$q$, '42501', null, 'anónimo no elige slot');
select throws_ok($q$select public.acordar_primer_turno('lau', true)$q$, '42501', null, 'anónimo no acuerda el primer turno');
select throws_ok($q$select public.reabrir_slot('s1', true)$q$, '42501', null, 'anónimo no reabre slot');
select throws_ok($q$select public.reservar_slot('s1', 'pv1', 1, 'x', 'x')$q$, '42501', null, 'anónimo no reserva slot');
select throws_ok($q$select public.resolver_por_confirmar('00000000-0000-0000-0000-000000000001'::uuid, 'descartar', '{}'::jsonb)$q$, '42501', null, 'anónimo no resuelve por confirmar');
select throws_ok($q$select public.cuota_consumir('k', 60, 1)$q$, '42501', null, 'anónimo no consume cuota');
select throws_ok($q$select public.ingresar_pago_verificado('x', '{}'::jsonb)$q$, '42501', null, 'anónimo no ingresa pagos');
select throws_ok($q$select public.ingresar_posicion('x', 1, 1, now(), 1, 1, null, 'x')$q$, '42501', null, 'anónimo no ingresa posición');
select throws_ok($q$select public.ingresar_reservas_verificado('x', 'reservas', '[]'::jsonb)$q$, '42501', null, 'anónimo no ingresa reservas');
select throws_ok($q$select public.agregar_evidencias('pv1', '[]'::jsonb)$q$, '42501', null, 'anónimo no agrega evidencias');
select throws_ok($q$select public.vigia_aplicar('x', '{}'::jsonb, array[]::text[], now())$q$, '42501', null, 'anónimo no aplica el vigía');
select throws_ok($q$select public.verificar_credencial('x', 'agente')$q$, '42501', null, 'anónimo no verifica credenciales');
select throws_ok($q$select count(*) from private.credenciales$q$, '42501', null, 'anónimo no lee las credenciales (private)');

-- ===== Ajeno: autenticado, correo confirmado, NO está en miembros =====
reset role;
-- Cuenta ficticia c en auth.users (la RPC vincular_miembro la lee de ahí).
insert into auth.users(id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('aaaaaaaa-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@prueba.invalid', now(), '{}', '{}', now(), now());
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","email":"c@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is(count(*) filter (where tprv.filas(t) > 0), 0::bigint, 'ajeno: ninguna tabla devuelve filas') from tprv.muestra;                       -- 1
select is(count(*) filter (where tprv.intenta(format('insert into public.%I select * from jsonb_populate_record(null::public.%I, (select j from tprv.muestra where t = %L))', t, t, t)) like 'aceptada%'), 0::bigint, 'ajeno: ningún insert entra') from tprv.muestra;   -- 1
select is(count(*) filter (where tprv.intenta(format('delete from public.%I', t)) like 'aceptada%'), 0::bigint, 'ajeno: ningún delete borra') from tprv.muestra;   -- 1
select is(count(*) filter (where tprv.intenta(format('update public.%I x set %I = x.%I', t, (select a.attname from pg_attribute a where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1), (select a.attname from pg_attribute a where a.attrelid = ('public.' || t)::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1))) like 'aceptada%'), 0::bigint, 'ajeno: ningún update toca filas') from tprv.muestra;   -- 1
select throws_ok($q$select public.vincular_miembro()$q$, '42501', 'Este correo no es miembro', 'ajeno: no se vincula como miembro');
select throws_ok($q$select public.emitir_credencial('agente', 'x')$q$, '42501', 'Solo miembros', 'ajeno: no emite credenciales');
select throws_ok($q$select public.revocar_credencial('agente')$q$, '42501', null, 'ajeno: no revoca credenciales');
select is((select count(*) from public.mis_credenciales()), 0::bigint, 'ajeno: mis_credenciales no le devuelve ninguna');
select throws_ok($q$select public.aprobar_acuerdo('prueba', 1, true)$q$, '42501', null, 'ajeno: no aprueba acuerdos');
select throws_ok($q$select public.elegir_slot('s1', 'pv1')$q$, '42501', null, 'ajeno: no elige slot');
select throws_ok($q$select public.acordar_primer_turno('lau', true)$q$, '42501', 'Solo miembros', 'ajeno: no acuerda el primer turno');
select throws_ok($q$select public.reabrir_slot('s1', true)$q$, '42501', null, 'ajeno: no reabre slot');
select throws_ok($q$select public.reservar_slot('s1', 'pv1', 1, 'x', 'x')$q$, '42501', null, 'ajeno: no reserva slot');
select throws_ok($q$select public.resolver_por_confirmar('00000000-0000-0000-0000-000000000001'::uuid, 'descartar', '{}'::jsonb)$q$, 'P0001', 'no_miembro', 'ajeno: no resuelve por confirmar');
-- Funciones solo de servidor: ni el ajeno ni un miembro autenticado las ejecutan.
select throws_ok($q$select public.cuota_consumir('k', 60, 1)$q$, '42501', null, 'ajeno: no consume cuota');
select throws_ok($q$select public.ingresar_pago_verificado('x', '{}'::jsonb)$q$, '42501', null, 'ajeno: no ingresa pagos');
select throws_ok($q$select public.ingresar_posicion('x', 1, 1, now(), 1, 1, null, 'x')$q$, '42501', null, 'ajeno: no ingresa posición');
select throws_ok($q$select public.ingresar_reservas_verificado('x', 'reservas', '[]'::jsonb)$q$, '42501', null, 'ajeno: no ingresa reservas');
select throws_ok($q$select public.agregar_evidencias('pv1', '[]'::jsonb)$q$, '42501', null, 'ajeno: no agrega evidencias');
select throws_ok($q$select public.vigia_aplicar('x', '{}'::jsonb, array[]::text[], now())$q$, '42501', null, 'ajeno: no aplica el vigía');
select throws_ok($q$select public.verificar_credencial('x', 'agente')$q$, '42501', null, 'ajeno: no verifica credenciales');
select throws_ok($q$select count(*) from private.credenciales$q$, '42501', null, 'ajeno no lee las credenciales (private)');

-- r9 (k): las tres auxiliares nuevas de private solo las usan las guardias (security definer); ni la app ni el anónimo las ejecutan.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('es_ancla', 'reglas_de_voto_vigentes', 'primer_turno_acordado')
     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 0::bigint,
  'r9 k: es_ancla, reglas_de_voto_vigentes y primer_turno_acordado no son ejecutables por la app ni por anónimos');

-- Guardia de cobertura: el conjunto de funciones de public que un autenticado puede ejecutar es exactamente el probado arriba.
select is((select array_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute')),
  array['acordar_primer_turno','aprobar_acuerdo','borrar_mi_cuenta','elegir_slot','emitir_credencial','mis_credenciales','reabrir_slot','reservar_slot','resolver_por_confirmar','restaurar_fila','revocar_credencial','vincular_miembro']::name[],
  'cobertura: las únicas funciones de public ejecutables por un autenticado son las 12 probadas (acordar_primer_turno, r9 k, se prueba arriba y en 14_r9_acuerdos_comer.sql; restaurar_fila, T25, se prueba en 14_r9_seguridad_cuenta.sql) (borrar_mi_cuenta, B04.5, la prueba está en 14_r9_seguridad_cuenta.sql)');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from unnest(array['acordar_primer_turno','aprobar_acuerdo','elegir_slot','emitir_credencial','mis_credenciales','restaurar_fila','reabrir_slot','reservar_slot','resolver_por_confirmar','revocar_credencial','vincular_miembro','borrar_mi_cuenta','restaurar_fila','registro_solo_admitidos','cuota_consumir','ingresar_pago_verificado','ingresar_posicion','ingresar_reservas_verificado','agregar_evidencias','vigia_aplicar','verificar_credencial']) x where x = p.proname)),
  0::bigint, 'cobertura: no hay funciones nuevas en public fuera de las 20 probadas (registro_solo_admitidos es el disparador del candado: nadie la ejecuta)');

-- ===== Nada cambió: la huella de cada tabla es la misma que antes de los ataques =====
reset role;
select is(count(*) filter (where tprv.huella(t) <> huella), 0::bigint, 'ninguna tabla cambió tras los intentos del anónimo y del ajeno') from tprv.muestra;
select is((select count(*) from public.miembros where user_id = 'aaaaaaaa-0000-0000-0000-000000000003'), 0::bigint, 'el ajeno no quedó vinculado a ningún miembro');
select is((select count(*) from private.credenciales), (select n from tprv.cred0), 'no se emitió ninguna credencial nueva');

select * from finish();
rollback;
