-- H3 (10-dic-2026). PROPUESTA: no está aplicada en producción y la app v47 no depende de ella.
-- Salida de una ronda que ya no puede dar lugar en una comida marcada como principal (slots.ancla).
--
-- Hoy: con los dos votos enviados la papeleta ya no cambia (voto_guardia), elegir_slot exige en un ancla que el voto dé un
-- resultado (coincidencia o empate) y reabrir_slot solo reabre lo elegido o reservado. Si el voto no da lugar (todo descartado,
-- o ningún ♥ de los dos y sin empate) no queda nada que hacer dentro de la votación. En una cena sin ancla (como todas en los
-- datos de hoy) la app ya da salida sin servidor: uno propone y el otro acepta con elegir_slot (ver web/reglas.js,
-- aceptablesTrasVoto). En un ancla eso lo rechaza elegir_slot, y la app solo puede mandar a planearla desde Día.
--
-- Con esto: si los dos ya enviaron en la ronda vigente y el resultado NO es coincidencia ni empate, reabrir_slot también acepta
-- un slot abierto y, con las dos firmas de esa ronda, abre la ronda siguiente (la papeleta anterior queda cerrada, como al
-- reabrir lo elegido). Coincidencia y empate no se reabren así: se deciden con elegir_slot, de modo que nadie esquiva la
-- coincidencia, el turno ni el veto. Lo demás de la función no cambia.
-- Para usarla, la app tendría que ofrecer «Volver a votar» (reabrir_slot) en ese estado; la v47 no lo hace.
create or replace function public.reabrir_slot(p_slot text, p_quiero boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); s public.slots%rowtype; v_osv boolean; v_lau boolean;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if s.estado = 'abierto' then
    if (select count(distinct rol) from public.votos_enviados where slot_id = p_slot and ronda = s.ronda) < 2 then
      raise exception 'Solo se vuelve a votar con los dos votos enviados';
    end if;
    if private.resultado_slot(p_slot, s.ronda) ->> 'tipo' in ('elegida', 'empate') then
      raise exception 'El voto ya da un resultado: hay que decidirlo';
    end if;
  elsif s.estado not in ('elegido', 'reservado') then
    raise exception 'Solo se reabre lo elegido o reservado';
  end if;
  if coalesce(p_quiero, false) then
    insert into public.aprobaciones (objeto, objeto_id, rol, ronda) values ('reabrir', p_slot, v_rol, s.ronda) on conflict do nothing;
  else
    delete from public.aprobaciones where objeto = 'reabrir' and objeto_id = p_slot and rol = v_rol and ronda = s.ronda;
  end if;
  select coalesce(bool_or(rol = 'osv'), false), coalesce(bool_or(rol = 'lau'), false) into v_osv, v_lau
    from public.aprobaciones where objeto = 'reabrir' and objeto_id = p_slot and ronda = s.ronda;
  if coalesce(p_quiero, false) and v_osv and v_lau then
    update public.slots set estado = 'abierto', elegido = null, decidido_por = null, decidido_en = null, desbloqueo = '{}'::jsonb, ronda = s.ronda + 1
     where id = p_slot;
    return jsonb_build_object('reabierto', true, 'ronda', s.ronda + 1);
  end if;
  update public.slots set desbloqueo = jsonb_build_object('osv', v_osv, 'lau', v_lau) where id = p_slot;  -- reflejo para la app
  return jsonb_build_object('reabierto', false, 'ronda', s.ronda, 'desbloqueo', jsonb_build_object('osv', v_osv, 'lau', v_lau));
end $$;
revoke all on function public.reabrir_slot(text, boolean) from public, anon;
grant execute on function public.reabrir_slot(text, boolean) to authenticated, service_role;
