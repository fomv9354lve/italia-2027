-- pgTAP 12 · hoteles en public.lugares (2026-12-09_lugares_hotel.sql): columna jsonb `hotel`, tipo 'hotel' admitido,
-- upsert como el de scripts/cargar_hoteles.mjs, bitácora y sello, y quién lo lee.
-- Datos sintéticos (hotel ficticio, dominio .invalid): los candidatos reales no van en el repo.
begin;
select plan(16);

create schema tprv;
create function tprv.denegado(p_sql text, p_desc text) returns text language plpgsql as $f$
begin return throws_ok(p_sql, '42501'::char(5), null::text, p_desc); end $f$;
grant usage on schema tprv to anon, authenticated, service_role;
grant execute on function tprv.denegado(text, text) to anon, authenticated, service_role;

-- ===== forma (4) =====
select is((select data_type || ':' || is_nullable || ':' || coalesce(column_default, 'sin default')
             from information_schema.columns where table_schema = 'public' and table_name = 'lugares' and column_name = 'hotel'),
  'jsonb:YES:sin default', 'lugares.hotel es jsonb, nullable y sin default');
select lives_ok($q$insert into public.lugares (id, nombre, tipo) values ('tprv-comida', 'Comida de prueba', 'comida')$q$,
  'los tipos de antes siguen valiendo');
select is((select hotel from public.lugares where id = 'tprv-comida'), null::jsonb, 'un lugar que no es hotel queda con hotel = null');
select throws_ok($q$insert into public.lugares (id, nombre, tipo) values ('tprv-mal', 'X', 'castillo')$q$,
  '23514'::char(5), null::text, 'el check de tipo sigue rechazando tipos desconocidos');

-- ===== upsert como el de la carga (5) =====
create function tprv.cargar(p_nota text) returns void language sql as $f$
  insert into public.lugares (id, tipo, nombre, ciudad, lat, lng, web, fuente, nota, hotel, editado_por)
  select e->>'id', 'hotel', e->>'nombre', e->>'ciudad', (e->>'lat')::double precision, (e->>'lng')::double precision,
         e->>'web', 'investigación de prueba', p_nota, e->'hotel', 'osv'
  from jsonb_array_elements($j$[{"id":"hotel-tprv-1","nombre":"Hotel Ficticio","ciudad":"Ciudad A","lat":41.9,"lng":12.47,
    "web":"https://hotel.invalid/","hotel":{"nivel":"€€€","noches":[1,2],"llegada":{"nombre":"Estación","lat":41.9,"lng":12.5},
    "pareja":{"cama_matrimonial":true},"contras":["calle con ruido"],"precio_noche_ref_eur":{"valor":150},"cancelacion":"gratis 48 h",
    "web_oficial":"https://hotel.invalid/"}}]$j$::jsonb) e
  on conflict (id) do update set
    tipo = excluded.tipo, nombre = excluded.nombre, ciudad = excluded.ciudad, lat = excluded.lat, lng = excluded.lng,
    web = excluded.web, fuente = excluded.fuente, nota = excluded.nota, hotel = excluded.hotel, editado_por = excluded.editado_por
$f$;
select lives_ok($q$select tprv.cargar('primera')$q$, 'la carga inserta un hotel');
select lives_ok($q$select tprv.cargar('segunda')$q$, 'la carga corre dos veces (on conflict actualiza)');
select is((select count(*) || ':' || min(nota) from public.lugares where tipo = 'hotel'), '1:segunda', 'una sola fila, actualizada');
select is((select editado_por from public.lugares where id = 'hotel-tprv-1'), 'osv', 'el sello deja el autor de la carga cuando no hay sesión');
select is((select (despues->'hotel'->>'nivel') || ':' || accion from public.bitacora where tabla = 'lugares' and fila = 'hotel-tprv-1' order by id desc limit 1),
  '€€€:UPDATE', 'la bitácora guarda la ficha jsonb del hotel');

-- ===== quién lo lee (7) =====
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'osv@prueba.invalid', now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'ajeno@prueba.invalid', now());
insert into miembros(email, rol, nombre, user_id) values
  ('osv@prueba.invalid', 'osv', 'Prueba osv', 'aaaaaaaa-0000-0000-0000-000000000001');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.lugares where tipo = 'hotel'), 1::bigint, 'un miembro vinculado ve los hoteles');
select is((select hotel->'llegada'->>'nombre' from public.lugares where id = 'hotel-tprv-1'), 'Estación', 'y lee la ficha en la columna hotel');
select lives_ok($q$update public.lugares set hotel = hotel || '{"verificar_antes":"precio"}' where id = 'hotel-tprv-1'$q$,
  'un miembro puede anotar la ficha (lugares ya admitía update)');
reset role;
select is((select editado_por from public.lugares where id = 'hotel-tprv-1'), 'osv', 'y el sello firma con su rol');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
set local role authenticated;
select is((select count(*) from public.lugares where tipo = 'hotel'), 0::bigint, 'un no miembro no ve hoteles');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select tprv.denegado('select count(*) from public.lugares', 'anónimo no lee lugares');
reset role;
select is(has_column_privilege('authenticated', 'public.lugares', 'hotel', 'SELECT'), true, 'la app (authenticated) tiene select sobre la columna hotel');

select * from finish();
rollback;
