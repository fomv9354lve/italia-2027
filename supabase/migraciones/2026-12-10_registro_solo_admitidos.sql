-- Candado de registro (LED-019, B04.2): solo los correos que ya están en public.miembros pueden crear cuenta.
-- Mismo efecto que datos/aplicar/4_registro_solo_admitidos.sql (que ya se aplicó a mano en producción el 10-dic): esta copia
-- vive aquí para que reconstruir la base desde supabase/ no deje el registro abierto. Idempotente; no toca cuentas existentes.
-- En producción NO hace falta reaplicarlo (reaplicarlo no cambia nada).
-- Para admitir a alguien: primero su fila en miembros, después entra.
-- Reverso: drop trigger if exists t_registro_solo_admitidos on auth.users; drop function if exists public.registro_solo_admitidos();
begin;

create or replace function public.registro_solo_admitidos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or not exists (select 1 from public.miembros m where lower(m.email) = lower(new.email)) then
    raise exception 'Registro cerrado: este correo no está en la lista del viaje.' using errcode = '42501';
  end if;
  return new;
end $$;

revoke all on function public.registro_solo_admitidos() from public, anon, authenticated;

drop trigger if exists t_registro_solo_admitidos on auth.users;
create trigger t_registro_solo_admitidos before insert on auth.users
  for each row execute function public.registro_solo_admitidos();

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 't_registro_solo_admitidos' and not tgisinternal) then
    raise exception 'el candado no quedó puesto';
  end if;
end $$;

commit;
