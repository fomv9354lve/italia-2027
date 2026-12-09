-- pgTAP 01 · Aislamiento: anónimo y ajeno no leen nada; cada miembro lee sus tablas.
-- Deriva de schema.sql: todas las políticas dependen de es_miembro() (correo en tabla miembros).
-- Dos usuarios simulados (osv, lau) y un ajeno, con el correo en request.jwt.claims. Dominio .invalid: sin datos reales.
-- Correr: supabase test db   (todo dentro de una transacción que se deshace)
begin;
select plan(92);   -- 23 + 23 + 23 + 22 + 1

-- Auxiliar: cuenta filas como el rol actual; si el rol no tiene privilegio cuenta 0 (sirve igual con o sin grants).
create schema tprv;
grant usage on schema tprv to anon, authenticated;
create function tprv.filas(t text) returns bigint language plpgsql as $f$
declare n bigint;
begin
  if t = 'miembros' then execute 'select count(email) from public.miembros' into n;
  else execute format('select count(*) from public.%I', t) into n; end if;
  return n;
exception when insufficient_privilege then return 0;
end $f$;
grant execute on function tprv.filas(text) to anon, authenticated;

-- Datos de prueba (como superusuario; los triggers corren sin rol de miembro).
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('lau@prueba.invalid', 'lau', 'Prueba lau', 'aaaaaaaa-0000-0000-0000-000000000002');
insert into lugares(id, nombre) values ('l1', 'Lugar uno'), ('l2', 'Lugar dos');
insert into hoteles(ciudad, nombre, desde, hasta) values ('Roma', 'Hotel de prueba', 3, 5);
insert into traslados(d, de, a) values (4, 'A', 'B');
insert into plan(d, h, txt) values (4, '10:00', 'Plan de prueba');
insert into slots(id, d, momento) values ('s1', 4, 'cena');
insert into candidatas(slot_id, lugar_id) values ('s1', 'l1');
insert into votos(slot_id, lugar_id, rol, valor) values ('s1', 'l1', 'osv', 'si'), ('s1', 'l1', 'lau', 'veto');
insert into votos_enviados(slot_id, rol) values ('s1', 'osv'), ('s1', 'lau');
insert into acuerdos(id, texto) values ('prueba', 'texto') on conflict do nothing;
insert into pagos(monto) values (10);
insert into presupuesto(id) values (1) on conflict do nothing;
insert into perfil(rol, respuestas) values ('osv', '{"conecta":{"ubicacion":true}}'), ('lau', '{"conecta":{"ubicacion":true}}');
insert into posiciones(rol, lat, lng, t) values ('osv', 41.9, 12.5, now());   -- con hora de captura (sin ella no se guarda)
insert into tareas(txt) values ('Tarea de prueba');
insert into sugerencias(txt) values ('Sugerencia de prueba');
insert into entorno(id, tipo, titulo, accion, fuente, revisado)
  values ('e1', 'clima', '{"es":"t"}', '{"es":"a"}', 'https://ejemplo.invalid', now());
insert into trenes_vigilados(traslado_id, d) select id, 4 from traslados limit 1;
insert into evidencias(lugar_id, campo, valor, fragmento, fuente_url, verificado, caduca)
  values ('l1', 'alerta:pecera', 'true'::jsonb, 'cita', 'https://ejemplo.invalid', now(), now() + interval '1 day');
insert into duelos(id, semana, a_lugar, b_lugar) values ('00000000-0000-0000-0000-0000000000d1', date '2026-12-14', 'l1', 'l2');
insert into respuestas_duelo(duelo_id, rol, eleccion) values ('00000000-0000-0000-0000-0000000000d1', 'osv', 'a');
insert into cuotas(clave, ventana) values ('k', now());

-- Premisa: todas las tablas tienen datos (si no, "0 filas" no probaría nada). 23 aserciones.
select ok(tprv.filas(t) >= 1, 'sembrada: ' || t) from unnest(array[
  'miembros','hoteles','traslados','lugares','plan','slots','candidatas','votos','votos_enviados','acuerdos','pagos',
  'presupuesto','posiciones','tareas','sugerencias','perfil','bitacora','entorno','trenes_vigilados','evidencias',
  'duelos','respuestas_duelo','cuotas']) as t;

-- Anónimo: ninguna tabla. 23 aserciones.
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is(tprv.filas(t), 0::bigint, 'anónimo no lee ' || t) from unnest(array[
  'miembros','hoteles','traslados','lugares','plan','slots','candidatas','votos','votos_enviados','acuerdos','pagos',
  'presupuesto','posiciones','tareas','sugerencias','perfil','bitacora','entorno','trenes_vigilados','evidencias',
  'duelos','respuestas_duelo','cuotas']) as t;

-- Autenticado pero fuera de miembros: ninguna tabla. 23 aserciones.
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","email":"ajeno@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select is(tprv.filas(t), 0::bigint, 'ajeno (no miembro) no lee ' || t) from unnest(array[
  'miembros','hoteles','traslados','lugares','plan','slots','candidatas','votos','votos_enviados','acuerdos','pagos',
  'presupuesto','posiciones','tareas','sugerencias','perfil','bitacora','entorno','trenes_vigilados','evidencias',
  'duelos','respuestas_duelo','cuotas']) as t;

-- Miembro osv: lee todas (cuotas es solo del servidor: 0). 22 + 1 aserciones.
reset role;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"osv@prueba.invalid","role":"authenticated"}';
set local role authenticated;
select ok(tprv.filas(t) >= 1, 'miembro osv lee ' || t) from unnest(array[
  'miembros','hoteles','traslados','lugares','plan','slots','candidatas','votos','votos_enviados','acuerdos','pagos',
  'presupuesto','posiciones','tareas','sugerencias','perfil','bitacora','entorno','trenes_vigilados','evidencias',
  'duelos','respuestas_duelo']) as t;
select is(tprv.filas('cuotas'), 0::bigint, 'miembro osv no lee cuotas (solo servidor)');

reset role;
select * from finish();
rollback;
