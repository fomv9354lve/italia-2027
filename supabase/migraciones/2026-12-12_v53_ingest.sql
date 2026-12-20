-- v53, ronda 3A (H1): private.ingresar_reserva con la deduplicación de vuelta para lo que llega por correo y queda «por confirmar» (SEG-04).
-- Definición VIGENTE: 2026-12-09_funciones_codex.sql (comprobada igual a la de la base local). Misma firma, security definer, search_path vacío y mismos permisos.
-- Cambia SOLO la rama «por confirmar» cuando el ítem trae propuesta {tabla, fila} (reserva de correo): antes de crear el pendiente,
--   (1) la misma ingesta_clave viva, o la misma identidad con código (clave) viva = repetida ('duplicate'), sin pendiente;
--       borrada = «reingreso» por confirmar (como en la ruta directa);
--   (2) ya hay un pendiente sin resolver con la misma clave = repetida, sin segundo pendiente (la misma huella también);
--   (3) sin código y parecida a una fila viva (parecido) = el pendiente se crea marcado: propuesta.parecido_a = id de la fila viva
--       y la respuesta lleva posible_duplicado: true. Si no hay viva pero sí OTRO pendiente sin resolver parecido (mismo parecido en la misma tabla),
--       propuesta.parecido_pendiente = id de ese pendiente. El `parecido` se guarda en la propuesta para que resolver_por_confirmar avise al confirmar.
-- La clave del ítem se guarda en propuesta.clave para el paso (2). Los ítems por_confirmar sin tabla/fila (cancelación, sin fecha, sin modelo) siguen igual.
-- Idempotente (create or replace + revoke).
create or replace function private.ingresar_reserva(p_rol text, p_item jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tabla text := p_item->>'tabla'; v_fila jsonb := p_item->'fila'; v_clave text;
  v_id text; v_borrado timestamptz; v_vivo boolean; v_borrada text; v_nuevo uuid; v_otro text;
  v_pc boolean := (p_item->>'por_confirmar') = 'true'; v_prop jsonb; n int; v_pend text;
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
revoke all on function private.ingresar_reserva(text, jsonb) from public, anon, authenticated, service_role; -- [cierre A1] solo por ingresar_reservas_verificado
