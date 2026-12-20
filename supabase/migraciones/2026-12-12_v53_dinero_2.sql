-- v53, FIN-07 (resto): public.resolver_por_confirmar aceptaba importes hasta 1 000 000; el tope del resto de la app y de pagos_monto_rango es 100 000.
-- Es la definición VIGENTE (2026-12-09_funciones_codex.sql, comprobada igual a la de la base local) con TRES cambios: el tope y, [v53 ronda 3A, H1], la rama
-- «reserva»: al confirmar, si la fila ya existía (misma ingesta_clave, o la identidad de negocio con código: unique_violation) NO se truena ni se deja el
-- pendiente: se cierra como confirmado y la función devuelve 'ya_existia' (SOLO si la violación es de una identidad de negocio: hoteles_identidad_negocio, traslados_identidad_negocio,
-- plan_identidad_correo; cualquier otra se vuelve a lanzar y el pendiente queda sin resolver). Después de insertar, si el pendiente trae `parecido` y hay otra fila viva parecida,
-- se crea el aviso posible_duplicado (nada se funde ni se descarta solo). Misma firma, security definer, search_path vacío y mismos permisos.
-- Idempotente (create or replace + revoke/grant).

create or replace function public.resolver_por_confirmar(p_id uuid, p_decision text, p_datos jsonb default null) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.por_confirmar; yo text := private.mi_rol(); f jsonb; v_nuevo uuid; v_ya boolean := false; v_c text; v_otro text;
begin
  if yo is null then raise exception 'no_miembro'; end if;
  if p_decision not in ('confirmar', 'descartar') then raise exception 'decision'; end if;
  select * into r from public.por_confirmar where id = p_id for update;
  if not found then raise exception 'no_existe'; end if;
  if r.estado <> 'pendiente' then return r.estado; end if;
  if r.tipo = 'pago' and r.rol is distinct from yo then raise exception 'solo_quien_paga'; end if;
  if p_decision = 'confirmar' then
    if r.tipo = 'pago' then
      f := coalesce(p_datos, r.propuesta, '{}'::jsonb);
      if not (jsonb_typeof(f->'monto') = 'number' and (f->>'monto')::numeric > 0 and (f->>'monto')::numeric <= 100000 and coalesce(f->>'moneda', '') in ('EUR', 'USD', 'MXN', 'CAD')) then raise exception 'datos_pago'; end if;
      insert into public.pagos (fecha, monto, moneda, comercio, fuente, monto_eur, tc_eur, pagado_por, huella, bruto, editado_por)
      values (coalesce((f->>'fecha')::timestamptz, r.creado), (f->>'monto')::numeric, f->>'moneda', left(f->>'comercio', 80), 'por_confirmar',
              case when f->>'moneda' = 'EUR' then (f->>'monto')::numeric end, case when f->>'moneda' = 'EUR' then 1 end,
              r.rol, 'pc:' || r.huella, jsonb_build_object('por_confirmar', r.id, 'motivo', r.motivo), yo)
      on conflict (huella) do nothing;
    elsif r.tipo = 'reserva' then
      f := coalesce(p_datos, r.propuesta);
      if f is null or coalesce(f->>'tabla', '') = '' or jsonb_typeof(f->'fila') is distinct from 'object' then raise exception 'datos_reserva'; end if;
      begin
        v_nuevo := private.insertar_reserva(f->>'tabla', f->'fila', yo);
      exception when unique_violation then
        get stacked diagnostics v_c = constraint_name;
        if v_c is null or v_c not in ('hoteles_identidad_negocio', 'traslados_identidad_negocio', 'plan_identidad_correo') then raise; end if;   -- otra violación única NO es «ya existía»
        v_nuevo := null;   -- la identidad de negocio (con código) ya estaba viva
      end;
      v_ya := v_nuevo is null;   -- null también = misma ingesta_clave ya existente
      -- Sin código: si lo insertado se parece a otra fila viva, se marca (mismo paso 4 de private.ingresar_reserva); no se funde ni se descarta nada solo.
      if v_nuevo is not null and jsonb_typeof(r.propuesta->'parecido') = 'object' and f->>'tabla' = r.propuesta->>'tabla' then
        execute format('select id::text from public.%I where borrado is null and id <> $1%s limit 1', f->>'tabla', private.condicion_jsonb(r.propuesta->'parecido')) into v_otro using v_nuevo;
        if v_otro is not null then
          insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
          values ('posible_duplicado', yo, 'dup:' || (f->>'tabla') || ':' || v_nuevo::text, 'reserva_parecida_sin_codigo', f->>'tabla', v_nuevo::text, jsonb_build_object('otro', v_otro))
          on conflict (huella) do nothing;
        end if;
      end if;
    elsif r.tipo = 'reingreso' then
      perform private.cambiar_borrado(r.ref_tabla, r.ref_id, null);
    elsif r.tipo = 'posible_duplicado' then
      perform private.cambiar_borrado(r.ref_tabla, r.ref_id, now());
    end if;
  end if;
  update public.por_confirmar set estado = case when p_decision = 'confirmar' then 'confirmado' else 'descartado' end, resuelto_por = yo, resuelto_en = now() where id = p_id;
  return case when v_ya then 'ya_existia' when p_decision = 'confirmar' then 'confirmado' else 'descartado' end;
end $$;
revoke all on function public.resolver_por_confirmar(uuid, text, jsonb) from public, anon;
grant execute on function public.resolver_por_confirmar(uuid, text, jsonb) to authenticated;
