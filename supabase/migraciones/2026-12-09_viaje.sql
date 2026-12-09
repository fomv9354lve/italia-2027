-- Tabla public.viaje: fechas y ciudades del viaje que app.js lee tras el login (web/reglas.js configurarFechas). 9-dic-2026.
-- Despliegue solo con OK del organizador. Orden de despliegue: schema → endurecer → funciones_codex → codex_sql → ESTE archivo.
-- La migración crea la tabla VACÍA: la fila real (fechas y ciudades) no va en el repo, que es público. La carga el servidor
-- (llave de servicio o SQL a mano) después de desplegar. Una fila sola (id = 1).
-- Columnas como scripts/fixtures/semilla_contrato_local.sql (ciudad_dia, ciudad_noche y tramos en jsonb), aquí not null.
-- Permisos al estilo de endurecer: los miembros vinculados la leen; nadie la escribe desde el cliente; solo service_role.
-- Una sola transacción e idempotente.
begin;

do $$ begin
  if to_regprocedure('private.es_miembro()') is null then
    raise exception 'Primero hay que correr 2026-12-09_endurecer.sql y 2026-12-09_codex_sql.sql';
  end if;
end $$;

create table if not exists public.viaje (
  id int primary key default 1 check (id = 1),
  inicio date not null,
  fin date not null,
  ciudad_dia jsonb not null,
  ciudad_noche jsonb not null,
  tramos jsonb not null default '[]'
);
alter table public.viaje enable row level security;
revoke all on public.viaje from public, anon, authenticated;
grant select on public.viaje to authenticated;
grant all on public.viaje to service_role;
drop policy if exists leer on public.viaje;
create policy leer on public.viaje for select to authenticated using ((select private.es_miembro()));

commit;
