-- Ola 1 · paquete 6 (integridad), LED-004. Idempotente; no toca datos.
-- La app ya evita pisar cambios ajenos SIN esta migración: cada edición de una fila que existe se manda como
-- PATCH ...?id=eq.X&editado=eq.<lo leído>&borrado=is.null (editado lo sella private.sello en cada UPDATE de plan, traslados,
-- hoteles, pagos, tareas, lugares y slots). Esta migración añade la red del servidor para clientes viejos (la v44 guardada en
-- un teléfono): un miembro no puede cambiar el contenido de una fila ya quitada (borrado no nulo) salvo para restaurarla.
-- Quitarla otra vez o restaurarla (con o sin cambios) sigue permitido. El servidor (service_role, ingest, sin rol de miembro) no cambia.
create or replace function private.no_editar_quitado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.borrado is not null and new.borrado is not null and private.mi_rol() is not null
     and (to_jsonb(new) - 'editado' - 'editado_por' - 'borrado') is distinct from (to_jsonb(old) - 'editado' - 'editado_por' - 'borrado') then
    raise exception 'Esto ya se quitó: restáuralo para cambiarlo' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.no_editar_quitado() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['plan', 'traslados', 'hoteles', 'pagos', 'tareas', 'lugares'] loop
    execute format('drop trigger if exists t_no_editar_quitado_%1$s on public.%1$s', t);
    execute format('create trigger t_no_editar_quitado_%1$s before update on public.%1$s for each row execute function private.no_editar_quitado()', t);
  end loop;
end $$;
