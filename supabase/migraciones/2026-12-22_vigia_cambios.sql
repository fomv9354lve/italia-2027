-- 22-dic-2026 · Vigía de cambios de reservas por correo.
-- Un vuelo que llega por correo (JSON-LD o leído por modelo) y ya está en el plan o en traslados con el mismo número (día ±1) y otra hora
-- deja un pendiente tipo «cambio» (antes / ahora) en la bandeja. Nada se escribe solo: al confirmar, resolver_por_confirmar pone la hora nueva
-- en ESA fila. Misma hora = repetido. Un aviso más nuevo del mismo vuelo descarta el pendiente anterior.
-- Cambia: por_confirmar.tipo admite 'cambio'; private.ingresar_reserva (base: 2026-12-12_v53_ingest.sql) y public.resolver_por_confirmar
-- (base: 2026-12-12_v53_dinero_2.sql) con una rama nueva cada una; el resto, igual. Idempotente.
-- Reverso: volver a aplicar esos dos archivos y la restricción sin 'cambio' (antes, descartar los pendientes tipo 'cambio').
begin;
alter table public.por_confirmar drop constraint if exists por_confirmar_tipo_check;
alter table public.por_confirmar add constraint por_confirmar_tipo_check check (tipo in ('pago', 'reserva', 'posible_duplicado', 'reingreso', 'cambio'));
create or replace function private.ingresar_reserva(p_rol text, p_item jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tabla text := p_item->>'tabla'; v_fila jsonb := p_item->'fila'; v_clave text;
  v_id text; v_borrado timestamptz; v_vivo boolean; v_borrada text; v_nuevo uuid; v_otro text;
  v_pc boolean := (p_item->>'por_confirmar') = 'true'; v_prop jsonb; n int; v_pend text;
  v_num text; v_lin text; v_dig text; v_d int; v_dl int; v_sale text; v_llega text; v_rt text; v_rid text; v_ad int; v_ah text; v_llegada boolean; v_nd int; v_nh text; v_hc text;
begin
  if p_rol is null or p_rol not in ('osv', 'lau') then raise exception 'rol'; end if;
  perform private.bloquear('insieme:reservas');
  if p_item ? 'descartar' then
    return jsonb_build_object('guardada', false, 'motivo', p_item->>'descartar');
  end if;
  if v_pc then
    if coalesce(p_item->>'huella', '') = '' then raise exception 'huella'; end if;
    v_tabla := p_item#>>'{propuesta,tabla}'; v_fila := p_item#>'{propuesta,fila}';
    if v_tabla is null or v_tabla not in ('hoteles', 'traslados', 'plan') or jsonb_typeof(v_fila) is distinct from 'object' or coalesce(v_fila->>'ingesta_clave', '') = '' then
      -- [modo sin llaves] recorte: texto del correo ya enmascarado por ingest (motivo 'sin_modelo'); se recorta otra vez aquí por si acaso.
      insert into public.por_confirmar (tipo, rol, huella, motivo, recorte, propuesta)
      values ('reserva', p_rol, p_item->>'huella', coalesce(nullif(p_item->>'motivo', ''), 'sin_motivo'), left(p_item->>'recorte', 280), p_item->'propuesta')
      on conflict (huella) do nothing;
      return jsonb_build_object('guardada', false, 'por_confirmar', true, 'motivo', coalesce(nullif(p_item->>'motivo', ''), 'sin_motivo'));
    end if;
  end if;
  if v_tabla is null or v_tabla not in ('hoteles', 'traslados', 'plan') or jsonb_typeof(v_fila) is distinct from 'object' then raise exception 'tabla'; end if;
  v_clave := v_fila->>'ingesta_clave';
  if coalesce(v_clave, '') = '' then raise exception 'ingesta_clave'; end if;
  -- 1. El mismo mensaje y posición.
  execute format('select id::text, borrado from public.%I where ingesta_clave = $1 limit 1', v_tabla) into v_id, v_borrado using v_clave;
  if v_id is not null and v_borrado is null then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
  if v_id is not null then v_borrada := v_id; end if;
  -- 2. La identidad con código (solo si la reserva trae código).
  if v_borrada is null and jsonb_typeof(p_item->'clave') = 'object' then
    execute format('select bool_or(borrado is null), min(id::text) filter (where borrado is not null) from (select id, borrado from public.%I where true%s limit 5) t',
                   v_tabla, private.condicion_jsonb(p_item->'clave')) into v_vivo, v_borrada;
    if coalesce(v_vivo, false) then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
  end if;
  -- Llegó de nuevo una reserva que alguien borró: no revive sola, se pregunta.
  if v_borrada is not null then
    insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
    values ('reingreso', p_rol, 'reingreso:' || v_tabla || ':' || v_borrada || ':' || v_clave, 'reingreso_de_reserva_borrada', v_tabla, v_borrada, jsonb_build_object('fila', v_fila))
    on conflict (huella) do nothing;
    return jsonb_build_object('guardada', false, 'por_confirmar', true, 'motivo', 'reingreso_de_reserva_borrada');
  end if;
  -- [vigía 22-dic-2026] Un vuelo que ya está (mismo número, día ±1) en el plan o en traslados: si la hora cambió, «cambio» por confirmar
  -- (antes / ahora, nada se escribe solo); con la misma hora, o sin hora en el correo, es repetido. Una fila de llegada («aterriza…») se compara con la llegada.
  if v_tabla = 'traslados' and jsonb_typeof(p_item->'vuelo') = 'object' and coalesce(p_item#>>'{vuelo,numero}', '') ~ '^[A-Z0-9]{2}[0-9]{1,4}$'
     and coalesce(p_item#>>'{vuelo,d}', '') ~ '^[0-9]{1,2}$' then
    v_num := p_item#>>'{vuelo,numero}'; v_lin := left(v_num, 2); v_dig := substr(v_num, 3);
    v_d := (p_item#>>'{vuelo,d}')::int; v_dl := coalesce(nullif(p_item#>>'{vuelo,d_llega}', '')::int, v_d);
    v_sale := nullif(p_item#>>'{vuelo,sale}', ''); v_llega := nullif(p_item#>>'{vuelo,llega}', '');
    v_hc := '(^|[^A-Z0-9])' || v_lin || '\s?0*' || v_dig || '([^0-9]|$)';
    select x.t, x.id, x.d, x.h, x.llegada into v_rt, v_rid, v_ad, v_ah, v_llegada from (
      select 'plan' t, p.id::text id, p.d, p.h, upper(p.txt) ~ '(ATERRIZ|LLEGA|LANDING|LAND |ARRIV|ARRIVO|ATTERR)' llegada, 1 orden
        from public.plan p where p.borrado is null and p.d between v_d - 1 and v_dl + 1 and upper(coalesce(p.txt, '') || ' ' || coalesce(p.nota, '')) ~ v_hc
      union all
      select 'traslados', tr.id::text, tr.d, tr.sale, false, 2
        from public.traslados tr where tr.borrado is null and tr.d between v_d - 1 and v_dl + 1
         and upper(coalesce(tr.numero_servicio, '') || ' ' || coalesce(tr.medio, '') || ' ' || coalesce(tr.nota, '')) ~ v_hc
    ) x order by abs(x.d - v_d), x.orden limit 1;
    -- Código compartido: el mismo vuelo con otro número (el correo dice AF…, el plan dice DL…). Si no hubo coincidencia por número,
    -- se toma la ÚNICA llegada en avión del plan ese día (texto de llegada con un número de vuelo) a menos de 3 h de la llegada nueva.
    if v_rid is null and v_llega ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      select min(c.id), min(c.d), min(c.h), min(c.cod) into v_rid, v_ad, v_ah, v_rt from (
        select p.id::text id, p.d, p.h, m[1] || m[2] cod
          from public.plan p, lateral (select regexp_match(upper(coalesce(p.txt, '') || ' ' || coalesce(p.nota, '')), '(?:^|[^A-Z0-9])([A-Z]{2}|[A-Z][0-9]|[0-9][A-Z])\s?0*([0-9]{1,4})(?:[^0-9]|$)') m) x
         where p.borrado is null and p.d = v_dl and p.h ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and x.m is not null
           and upper(p.txt) ~ '(ATERRIZ|LLEGA|LANDING|LAND |ARRIV|ARRIVO|ATTERR)'
           and abs(extract(epoch from (p.h::time - v_llega::time))) <= 3 * 3600
      ) c having count(*) = 1;
      if v_rid is not null then v_num := v_num || ' (' || v_rt || ')'; v_rt := 'plan'; v_llegada := true; end if;
    end if;
    if v_rid is not null then
      v_nd := case when v_llegada then v_dl else v_d end;
      v_nh := case when v_llegada then v_llega else v_sale end;
      if v_nh is null or v_nh !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or (v_nd = v_ad and v_nh = v_ah) then
        return jsonb_build_object('guardada', false, 'motivo', 'duplicate');
      end if;
      insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
      values ('cambio', p_rol, 'cambio:' || v_rt || ':' || v_rid || ':' || v_nd || ':' || v_nh, 'cambio_de_horario', v_rt, v_rid,
              jsonb_build_object('vuelo', v_num, 'antes', jsonb_build_object('d', v_ad, 'h', v_ah),
                                 'despues', jsonb_build_object('d', v_nd, 'h', v_nh, 'llega', case when v_llegada then null else v_llega end), 'llegada', v_llegada))
      on conflict (huella) do nothing;
      get diagnostics n = row_count;
      if n = 0 then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
      -- Un aviso más nuevo sustituye al anterior sin resolver del mismo vuelo: confirmar el viejo pondría una hora vencida.
      update public.por_confirmar set estado = 'descartado', resuelto_en = now()
       where tipo = 'cambio' and estado = 'pendiente' and ref_tabla = v_rt and ref_id = v_rid
         and huella <> 'cambio:' || v_rt || ':' || v_rid || ':' || v_nd || ':' || v_nh;
      return jsonb_build_object('guardada', false, 'por_confirmar', true, 'motivo', 'cambio_de_horario');
    end if;
  end if;
  -- [v53 ronda 3A] Reserva de correo «por confirmar»: no se crea un segundo pendiente para la misma clave, y un parecido se marca.
  if v_pc then
    if jsonb_typeof(p_item->'clave') = 'object' and exists (select 1 from public.por_confirmar
        where tipo = 'reserva' and estado = 'pendiente' and propuesta->>'tabla' = v_tabla and propuesta->'clave' = p_item->'clave') then
      return jsonb_build_object('guardada', false, 'motivo', 'duplicate');
    end if;
    v_prop := p_item->'propuesta';
    if jsonb_typeof(p_item->'clave') = 'object' then v_prop := v_prop || jsonb_build_object('clave', p_item->'clave'); end if;
    if jsonb_typeof(p_item->'parecido') = 'object' then
      v_prop := v_prop || jsonb_build_object('parecido', p_item->'parecido');   -- resolver_por_confirmar lo usa al confirmar (aviso si ya hay otra viva parecida)
      execute format('select id::text from public.%I where borrado is null%s limit 1', v_tabla, private.condicion_jsonb(p_item->'parecido')) into v_otro;
      if v_otro is not null then v_prop := v_prop || jsonb_build_object('parecido_a', v_otro);
      else -- [ronda 3A, 2.ª vuelta] dos correos sin código de la misma reserva antes de confirmar ninguno: el nuevo apunta al pendiente anterior
        select pc.id::text into v_pend from public.por_confirmar pc where pc.tipo = 'reserva' and pc.estado = 'pendiente' and pc.huella <> p_item->>'huella'
          and pc.propuesta->>'tabla' = v_tabla and pc.propuesta->'parecido' = p_item->'parecido' order by pc.creado limit 1;
        if v_pend is not null then v_prop := v_prop || jsonb_build_object('parecido_pendiente', v_pend); v_otro := v_pend; end if;
      end if;
    end if;
    insert into public.por_confirmar (tipo, rol, huella, motivo, recorte, propuesta)
    values ('reserva', p_rol, p_item->>'huella', coalesce(nullif(p_item->>'motivo', ''), 'sin_motivo'), left(p_item->>'recorte', 280), v_prop)
    on conflict (huella) do nothing;
    get diagnostics n = row_count;
    if n = 0 then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;   -- el mismo correo otra vez
    return jsonb_build_object('guardada', false, 'por_confirmar', true, 'motivo', coalesce(nullif(p_item->>'motivo', ''), 'sin_motivo'))
           || case when v_otro is not null then jsonb_build_object('posible_duplicado', true) else '{}'::jsonb end;
  end if;
  -- 3. Se inserta.
  begin
    v_nuevo := private.insertar_reserva(v_tabla, v_fila, p_rol);
  exception when unique_violation then
    return jsonb_build_object('guardada', false, 'motivo', 'duplicate');   -- solo hay índice único de negocio CON código: duplicado cierto
  end;
  if v_nuevo is null then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
  -- 4. Sin código: si se parece a otra viva, se guardan las dos y se pregunta.
  if jsonb_typeof(p_item->'parecido') = 'object' then
    execute format('select id::text from public.%I where borrado is null and id <> $1%s limit 1', v_tabla, private.condicion_jsonb(p_item->'parecido'))
      into v_otro using v_nuevo;
    if v_otro is not null then
      insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
      values ('posible_duplicado', p_rol, 'dup:' || v_tabla || ':' || v_nuevo::text, 'reserva_parecida_sin_codigo', v_tabla, v_nuevo::text, jsonb_build_object('otro', v_otro))
      on conflict (huella) do nothing;
      return jsonb_build_object('guardada', true, 'tabla', v_tabla, 'posible_duplicado', true);
    end if;
  end if;
  return jsonb_build_object('guardada', true, 'tabla', v_tabla);
end $$;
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
    elsif r.tipo = 'cambio' then   -- [vigía 22-dic-2026] el aviso de cambio pone la hora nueva en la misma fila (si sigue viva)
      if not (coalesce(r.propuesta#>>'{despues,h}', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and coalesce(r.propuesta#>>'{despues,d}', '') ~ '^[0-9]{1,2}$') then raise exception 'datos_cambio'; end if;
      if r.ref_tabla = 'plan' then
        update public.plan set d = (r.propuesta#>>'{despues,d}')::int, h = r.propuesta#>>'{despues,h}' where id = r.ref_id::uuid and borrado is null;
      elsif r.ref_tabla = 'traslados' then
        update public.traslados set d = (r.propuesta#>>'{despues,d}')::int, sale = r.propuesta#>>'{despues,h}', llega = coalesce(r.propuesta#>>'{despues,llega}', llega)
         where id = r.ref_id::uuid and borrado is null;
      else raise exception 'datos_cambio'; end if;
      if not found then raise exception 'registro_quitado' using errcode = 'P0001', hint = 'La fila ya no está: no hay a qué aplicar el cambio.'; end if;
    end if;
  end if;
  update public.por_confirmar set estado = case when p_decision = 'confirmar' then 'confirmado' else 'descartado' end, resuelto_por = yo, resuelto_en = now() where id = p_id;
  return case when v_ya then 'ya_existia' when p_decision = 'confirmar' then 'confirmado' else 'descartado' end;
end $$;
revoke all on function private.ingresar_reserva(text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.resolver_por_confirmar(uuid, text, jsonb) from public, anon;
grant execute on function public.resolver_por_confirmar(uuid, text, jsonb) to authenticated;
commit;
