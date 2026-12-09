-- Semilla SOLO local (prueba de contrato). La tabla viaje simula la migración que falta en el servidor.
create table if not exists public.viaje (id int primary key default 1, inicio date not null, fin date not null, ciudad_dia jsonb, ciudad_noche jsonb, tramos jsonb);
alter table public.viaje enable row level security;
drop policy if exists leer on public.viaje;
create policy leer on public.viaje for select to authenticated using ((select private.es_miembro()));
grant select on public.viaje to authenticated;
insert into public.viaje (inicio, fin, ciudad_dia, ciudad_noche, tramos) values ('2032-09-03', '2032-09-18',
  (select jsonb_object_agg(d::text, case when d <= 5 then 'Roma' when d <= 8 then 'Nápoles' when d = 9 then 'Siena' when d = 10 then 'San Gimignano' else 'Venecia' end) from generate_series(3, 18) d),
  (select jsonb_object_agg(d::text, case when d <= 5 then 'Roma' when d <= 8 then 'Nápoles' when d = 9 then 'Siena' when d = 10 then 'Siena' else 'Venecia' end) from generate_series(3, 18) d),
  '[["Roma",3],["Nápoles",3],["Siena",1],["San Gimignano",1,"Siena"],["Venecia",8]]') on conflict (id) do nothing;
insert into public.miembros (email, rol, nombre) values ('a@prueba.local', 'osv', 'Ana'), ('b@prueba.local', 'lau', 'Beto') on conflict do nothing;
insert into public.lugares (id, nombre, tipo, ciudad) values ('l1', 'Lugar Uno', 'comida', 'Roma'), ('l2', 'Lugar Dos', 'comida', 'Roma') on conflict do nothing;
insert into public.slots (id, d, momento, ancla, estado) values ('d03-cena', 3, 'cena', true, 'abierto') on conflict do nothing;
insert into public.candidatas (slot_id, lugar_id, propuesta_por) values ('d03-cena', 'l1', 'osv'), ('d03-cena', 'l2', 'lau') on conflict do nothing;
