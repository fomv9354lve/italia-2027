-- vigia_aplicar sin la fecha del viaje en el código: el vencimiento por día toma año y mes de public.viaje (id = 1, inicio).
-- Sin la fila de viaje, ese criterio no aplica (null) y no se da de baja nada por él. Mismo cuerpo que 2026-12-09_funciones_codex.sql.
-- Despliegue solo con OK del organizador. Va después de 2026-12-09_viaje.sql. Una transacción e idempotente (create or replace
-- conserva los permisos: ejecuta solo service_role).
begin;

create or replace function public.vigia_aplicar(p_prefijo text, p_filas jsonb, p_cancelar text[], p_revisado timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare altas int := 0; canceladas int := 0; vencidas int := 0; ultimo timestamptz; v_inicio date;
begin
  if p_prefijo !~ '^[a-z]+:$' then raise exception 'prefijo'; end if;
  if p_revisado is null then raise exception 'revisado'; end if;
  perform pg_advisory_xact_lock(hashtext('vigia:' || p_prefijo));
  select revisado into ultimo from public.vigia_corridas where prefijo = p_prefijo;
  if ultimo is null then select max(revisado) into ultimo from public.entorno where id like p_prefijo || '%'; end if; -- antes de la primera corrida registrada
  if ultimo is not null and ultimo > p_revisado then return to_jsonb('obsoleto'::text); end if;
  insert into public.entorno (id, tipo, ciudad, d, desde, hasta, titulo, accion, para, severidad, fuente, revisado, afecta, bruto, borrado)
    select f.id, f.tipo, f.ciudad, f.d, f.desde, f.hasta, f.titulo, f.accion, coalesce(f.para, 'ambos'), coalesce(f.severidad, 'info'), f.fuente, p_revisado, coalesce(f.afecta, '[]'::jsonb), f.bruto, null
    from jsonb_populate_recordset(null::public.entorno, coalesce(p_filas, '[]'::jsonb)) f
    where f.id like p_prefijo || '%'
  on conflict (id) do update set tipo = excluded.tipo, ciudad = excluded.ciudad, d = excluded.d, desde = excluded.desde, hasta = excluded.hasta, titulo = excluded.titulo,
    accion = excluded.accion, para = excluded.para, severidad = excluded.severidad, fuente = excluded.fuente, revisado = excluded.revisado, afecta = excluded.afecta, bruto = excluded.bruto, borrado = null;
  get diagnostics altas = row_count;
  update public.entorno set borrado = p_revisado
   where borrado is null and id like p_prefijo || '%' and bruto->>'clave' = any (coalesce(p_cancelar, '{}'::text[]));
  get diagnostics canceladas = row_count;
  -- Fin del día d del viaje: año y mes salen de public.viaje (id = 1, inicio), nunca del código (el repo es público).
  -- Sin la tabla o sin la fila, ese criterio no aplica (null): solo cuenta `hasta`, y no se da de baja nada por el día.
  if to_regclass('public.viaje') is not null then
    execute 'select inicio from public.viaje where id = 1' into v_inicio;
  end if;
  update public.entorno set borrado = p_revisado
   where borrado is null and id like p_prefijo || '%'
     and least(hasta, case when v_inicio is not null and d between 1 and 31
                           then ((date_trunc('month', v_inicio)::date + (d - 1))::timestamp at time zone 'Europe/Rome') + interval '1 day' end) < p_revisado;
  get diagnostics vencidas = row_count;
  insert into public.vigia_corridas (prefijo, revisado, altas, bajas, aplicado) values (p_prefijo, p_revisado, altas, canceladas + vencidas, now())
  on conflict (prefijo) do update set revisado = excluded.revisado, altas = excluded.altas, bajas = excluded.bajas, aplicado = excluded.aplicado;
  return jsonb_build_object('altas', altas, 'bajas', canceladas + vencidas, 'canceladas', canceladas, 'vencidas', vencidas);
end $$;

commit;
