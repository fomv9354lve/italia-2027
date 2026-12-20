-- v53 · OBS: registro propio de errores del teléfono. Aditiva e idempotente; no toca nada existente.
-- La app funciona igual si esta tabla aún no existe (el envío falla en silencio y los errores se quedan en el teléfono).
-- Solo datos técnicos: nada de nombres, correos, texto del plan, importes, coordenadas ni tokens (el filtro está en el cliente).
-- Identidad: private.es_miembro() / private.mi_rol() (auth.uid() vinculado en miembros, con sesión viva).

create table if not exists public.errores_cliente (
  id         uuid primary key default gen_random_uuid(),
  recibido   timestamptz not null default now(),
  ocurrio    timestamptz not null,
  version    text not null check (char_length(version) <= 40),
  superficie text not null check (char_length(superficie) <= 50),
  mensaje    text not null check (char_length(mensaje) <= 200),
  archivo    text check (archivo is null or char_length(archivo) <= 80),
  linea      integer check (linea is null or linea between 0 and 10000000),
  navegador  text not null check (char_length(navegador) <= 30),
  sistema    text not null check (char_length(sistema) <= 30),
  rol        text not null check (rol in ('osv','lau')),
  en_linea   boolean not null
);
create index if not exists errores_cliente_ocurrio_idx on public.errores_cliente (ocurrio desc);

alter table public.errores_cliente enable row level security;

revoke all on public.errores_cliente from public, anon, authenticated;
grant insert, select on public.errores_cliente to authenticated; -- sin update ni delete para nadie desde el cliente

drop policy if exists insertar_propio on public.errores_cliente;
create policy insertar_propio on public.errores_cliente for insert to authenticated
  with check (private.es_miembro() and rol = private.mi_rol());

drop policy if exists leer_osv on public.errores_cliente;
create policy leer_osv on public.errores_cliente for select to authenticated
  using (private.mi_rol() = 'osv');

-- Deshacer (a mano): drop table public.errores_cliente;
