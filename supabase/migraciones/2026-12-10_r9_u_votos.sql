-- Road to 9.0 · paquete u_votos (10-dic-2026). Salida de una votación sin decisión. Aditiva e idempotente. Aplicada en la base de producción (comprobado el 12-dic-2026).
-- Va DESPUÉS de 2026-12-10_r9_k_acuerdos_comer.sql (redefine su elegir_slot; no toca nada más de esa migración).
--
-- Problema: r9_k hizo que la cena sin marcar cuente como comida que se decide entre los dos (private.es_ancla), y elegir_slot en esa comida
-- solo acepta lo que el voto da (coincidencia o turno de empate). Con eso tapó la salida que existía desde la v47 para una ronda sin lugar:
-- uno pone un lugar (le dio ♥ en su voto enviado, o lo sugirió y nadie lo votó en la ronda) y el OTRO lo acepta. La app la sigue ofreciendo
-- y el servidor respondía «El voto todavía no da un resultado».
--
-- Con esto, en una comida que se decide entre los dos y con los dos votos enviados, si la ronda no da lugar (sin coincidencia, todo
-- descartado, ♥ de uno solo, sin ♥, o empate sin primer turno acordado), elegir_slot acepta un lugar cuando quien llama lo ACEPTA y lo puso el
-- otro (private.aceptable_tras_voto: la misma regla que aceptablesTrasVoto de web/reglas.js). Sigue exigiendo los acuerdos de voto vigentes,
-- un lugar con ✕ en la ronda nunca entra, nadie acepta lo propio y una ronda CON resultado (coincidencia, o empate con turno) se decide solo
-- como antes. La salida no gasta el turno del empate (decidido_por queda vacío, como en la v47) y queda registrada: aprobaciones
-- ('salida', slot, quien aceptó, ronda); quien lo puso es el otro (su ♥ en la ronda o candidatas.propuesta_por, que fija el servidor).
-- Repetir la llamada no aplica nada dos veces: el slot ya está elegido y se rechaza con «ya está decidido» (la cola de la app lo da por hecho).
-- Además, decidir borra las firmas de «reabrir» de esa ronda (pedidas sobre la ronda abierta): no valen para reabrir lo que se decidió después.
--
-- vuelta5b (D-R2): elegir_slot rechaza con «Ese lugar está cerrado ese día» (hint lugar_cerrado) el lugar que lugares.horario da por cerrado el día del slot
-- (private.lugar_cerrado, más abajo). Reverso: al volver a correr el elegir_slot de r9_k desaparece; además `drop function if exists private.lugar_cerrado(text, text);`.
-- vuelta6b (P2-N1): sin salida, una coincidencia (o unos empatados) en un lugar cerrado ese día dejaba el slot abierto para siempre: elegir_slot lo rechaza (lugar_cerrado)
-- y reabrir_slot decía «El voto ya da un resultado». Ahora reabrir_slot (al final de este archivo) deja volver a votar, con las dos firmas de siempre, cuando el resultado
-- es un lugar cerrado ese día: elegida cerrada, o empate en el que TODAS las opciones están cerradas. Con un resultado abierto se rechaza igual que antes.
-- REGLA DE REPETICIÓN: r9_k, r9_u_votos y r9_s_vuelta2b redefinen las mismas funciones. Si hay que repetir, se repite desde el archivo que falló
-- y todos los que siguen (k, u, s). Repetir ESTE archivo solo es inocuo si r9_k no se corrió después (r9_k tiene una guarda que lo impide).
--
-- REVERSO (anotado, no se corre solo):
--   1) volver a correr el bloque «elegir_slot» de 2026-12-10_r9_k_acuerdos_comer.sql (líneas de create or replace function public.elegir_slot
--      hasta su grant), que es la versión anterior;
--   2) drop function if exists private.aceptable_tras_voto(text, integer, text, text); drop function if exists private.lugar_cerrado(text, text);
--      Antes de ese drop (vuelta6b), restaurar public.reabrir_slot EXACTAMENTE como estaba en la base real antes de aplicar: se pega el pg_get_functiondef que
--      scripts/auditoria/v49_semilla_fea/generar_reverso.sql guardó ese día (lo incluye). NUNCA `drop function public.reabrir_slot` (existe desde codex_sql y la v49
--      la usa para «Pedir reabrir») y NUNCA correr 2026-12-10_ola3_reabrir_ronda.sql como reverso: si ola3 no estaba aplicada en la base real, eso no la devuelve
--      a como estaba. (Revisión de servidor, tercera pasada, P2-N5.)
--      NOTA (P3-N6): este archivo trae consigo la regla de ola3 aunque ola3 no esté aplicada: con dos firmas se puede reabrir por RPC directa un slot abierto
--      sin resultado. Ningún cliente lo ofrece fuera del callejón del lugar cerrado. Saberlo el día de aplicar: `select pg_get_functiondef(
--      'public.reabrir_slot(text,boolean)'::regprocedure) like '%El voto ya da un resultado%';` dice si ola3 ya estaba.
--   3) delete from public.aprobaciones where objeto = 'salida';
--      alter table public.aprobaciones drop constraint aprobaciones_objeto_check;
--      alter table public.aprobaciones add constraint aprobaciones_objeto_check check (objeto in ('acuerdo', 'reabrir', 'primer_turno'));
begin;

alter table public.aprobaciones drop constraint if exists aprobaciones_objeto_check;
alter table public.aprobaciones add constraint aprobaciones_objeto_check check (objeto in ('acuerdo', 'reabrir', 'primer_turno', 'salida'));

-- ¿Puede `p_rol` aceptar `p_lugar` para salir de la ronda `p_ronda`? Lo puso el otro (♥ en su voto, o lo sugirió y nadie lo votó en la
-- ronda), nadie le puso ✕ y quien acepta no lo votó. Igual que aceptablesTrasVoto() de web/reglas.js (una sola regla).
create or replace function private.aceptable_tras_voto(p_slot text, p_ronda integer, p_lugar text, p_rol text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_rol in ('osv', 'lau')
     and exists (select 1 from public.candidatas c where c.slot_id = p_slot and c.lugar_id = p_lugar)
     and not exists (select 1 from public.votos v where v.slot_id = p_slot and v.ronda = p_ronda and v.lugar_id = p_lugar
                        and (v.valor = 'veto' or v.rol = p_rol))
     and (exists (select 1 from public.votos v where v.slot_id = p_slot and v.ronda = p_ronda and v.lugar_id = p_lugar
                     and v.rol <> p_rol and v.valor = 'si')
          or (not exists (select 1 from public.votos v where v.slot_id = p_slot and v.ronda = p_ronda and v.lugar_id = p_lugar)
              and exists (select 1 from public.candidatas c where c.slot_id = p_slot and c.lugar_id = p_lugar
                             and c.propuesta_por is not null and c.propuesta_por <> p_rol)))
$$;
revoke all on function private.aceptable_tras_voto(text, integer, text, text) from public, anon, authenticated;

-- Decidir un slot: igual que en r9_k, más la salida de una ronda sin decisión (uno lo pone, el otro lo acepta).
-- vuelta6b (P3-N4): la fecha supone que slots.d es el día del mes de inicio del viaje (como fecha(d) del cliente); un viaje que cruce de mes
-- (d menor que el día de inicio, o d mayor que los días del mes) daría una fecha y un día de la semana equivocados. Con un viaje dentro de un mismo mes
-- (3 al 18 de mayo) no afecta. Se calcula inicio + (d - día del mes de inicio): es la misma cuenta que el cliente, así que no se cambia sola.
-- vuelta5b (D-R2): ¿el lugar está cerrado el día (y la hora) del slot, según lugares.horario? Es la misma regla que abre(l, d, h) de web/reglas.js:
-- la fecha es inicio del viaje + (slots.d - día del mes de inicio) (slots.d es el día del mes, como fecha(d) del cliente); sin la llave del día en el horario, o sin
-- horario, NO está cerrado (no saber no es estar cerrado); la llave del día en null o vacía = cerrado; con hora (slots.h o la de omisión del momento) está cerrado si ninguna franja
-- la cubre (una franja que termina antes de empezar cruza la medianoche). DIFERENCIA con el cliente: el cliente además lee `cierra` (texto libre de la ficha: «cierra los lunes», «primer domingo»),
-- que no es una columna de lugares y por eso el servidor no lo ve; ahí manda solo la guarda del cliente.
create or replace function private.lugar_cerrado(p_lugar text, p_slot text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_h jsonb; v_d int; v_hora text; v_ini date; v_dia text; v_rangos jsonb; v_m int; v_r jsonb; v_a int; v_b int;
begin
  select l.horario into v_h from public.lugares l where l.id = p_lugar;
  if v_h is null or jsonb_typeof(v_h) <> 'object' then return false; end if;
  select s.d, coalesce(nullif(btrim(s.h), ''), case s.momento when 'desayuno' then '08:30' when 'comida' then '13:45' when 'aperitivo' then '18:30' when 'cena' then '20:15' end)
    into v_d, v_hora from public.slots s where s.id = p_slot;
  select v.inicio into v_ini from public.viaje v where v.id = 1;
  if v_d is null or v_ini is null then return false; end if;
  v_dia := (array['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'])[extract(dow from (v_ini + (v_d - extract(day from v_ini)::int)))::int + 1];
  if not (v_h ? v_dia) then return false; end if;
  v_rangos := v_h -> v_dia;
  if jsonb_typeof(v_rangos) = 'null' then return true; end if;
  if jsonb_typeof(v_rangos) <> 'array' then return false; end if;
  if jsonb_array_length(v_rangos) = 0 then return true; end if;
  if v_hora is null or v_hora !~ '^\d{1,2}:\d{2}$' then return false; end if;
  v_m := split_part(v_hora, ':', 1)::int * 60 + split_part(v_hora, ':', 2)::int;
  for v_r in select * from jsonb_array_elements(v_rangos) loop
    if jsonb_typeof(v_r) <> 'array' or jsonb_array_length(v_r) < 2 or (v_r ->> 0) !~ '^\d{1,2}:\d{2}$' or (v_r ->> 1) !~ '^\d{1,2}:\d{2}$' then return false; end if;
    v_a := split_part(v_r ->> 0, ':', 1)::int * 60 + split_part(v_r ->> 0, ':', 2)::int;
    v_b := split_part(v_r ->> 1, ':', 1)::int * 60 + split_part(v_r ->> 1, ':', 2)::int;
    if v_b <= v_a then v_b := v_b + 1440; end if;
    if v_m >= v_a and v_m <= v_b then return false; end if;
  end loop;
  return true;
end $$;
revoke all on function private.lugar_cerrado(text, text) from public, anon, authenticated;

create or replace function public.elegir_slot(p_slot text, p_lugar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); s public.slots%rowtype; r jsonb; v_decide text; v_ancla boolean; v_salida boolean := false;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if s.estado <> 'abierto' then raise exception 'Este slot ya está decidido: hay que reabrirlo entre los dos'; end if;
  if not exists (select 1 from public.candidatas where slot_id = p_slot and lugar_id = p_lugar) then
    raise exception 'Ese lugar no es candidata de este slot';
  end if;
  v_ancla := private.es_ancla(p_slot);
  if v_ancla then
    perform 1 from public.acuerdos where id in ('veto', 'elige', 'empate') for share;  -- nadie retira su firma a la vez
    if not private.reglas_de_voto_vigentes() then
      raise exception 'Faltan las reglas aceptadas por los dos';
    end if;
  end if;
  if not exists (select 1 from public.votos_enviados where slot_id = p_slot and ronda = s.ronda and rol = v_rol) then
    raise exception 'Envía tu voto de esta ronda antes de decidir';
  end if;
  if exists (select 1 from public.votos v
               join public.votos_enviados e on e.slot_id = v.slot_id and e.rol = v.rol and e.ronda = v.ronda
              where v.slot_id = p_slot and v.ronda = s.ronda and v.lugar_id = p_lugar and v.valor = 'veto') then
    raise exception 'Ese lugar tiene un veto';
  end if;
  -- vuelta5b (D-R2): un lugar cerrado ese día no se decide ni se acepta (código lugar_cerrado), antes de mirar el resultado: no gasta turno ni escribe nada.
  if private.lugar_cerrado(p_lugar, p_slot) then
    raise exception 'Ese lugar está cerrado ese día: no se puede decidir' using errcode = 'P0001', hint = 'lugar_cerrado';
  end if;
  if v_ancla then
    if (select count(distinct rol) from public.votos_enviados where slot_id = p_slot and ronda = s.ronda) < 2 then
      raise exception 'Faltan los dos votos enviados';
    end if;
    r := private.resultado_slot(p_slot, s.ronda);
    if r ->> 'tipo' = 'empate' then
      perform private.bloquear('insieme:turno');   -- dos empates a la vez no le dan dos turnos a la misma persona
    end if;
    if r ->> 'tipo' = 'elegida' then
      if r ->> 'lugar_id' <> p_lugar then raise exception 'El resultado del voto es otro lugar'; end if;
    elsif r ->> 'tipo' = 'empate' and private.turno_empate() is not null then
      if private.turno_empate() <> v_rol then raise exception 'Este empate lo decide el otro'; end if;
      if not ((r -> 'opciones') ? p_lugar) then raise exception 'Ese lugar no está entre los empatados'; end if;
      v_decide := v_rol;
    elsif private.aceptable_tras_voto(p_slot, s.ronda, p_lugar, v_rol) then
      -- Salida de una ronda sin decisión: lo puso el otro y quien llama lo acepta. No gasta el turno del empate.
      v_salida := true;
    elsif r ->> 'tipo' = 'empate' then
      raise exception 'Falta acordar quién elige primero en un empate';
    else
      raise exception 'El voto todavía no da un resultado: solo se acepta un lugar que puso el otro';
    end if;
  end if;
  update public.slots set estado = 'elegido', elegido = p_lugar, decidido_por = v_decide, decidido_en = now(), desbloqueo = '{}'::jsonb
   where id = p_slot;
  delete from public.aprobaciones where objeto = 'reabrir' and objeto_id = p_slot and ronda = s.ronda;
  if v_salida then
    insert into public.aprobaciones (objeto, objeto_id, rol, ronda) values ('salida', p_slot, v_rol, s.ronda) on conflict do nothing;
  end if;
  return jsonb_build_object('slot', p_slot, 'elegido', p_lugar, 'decidido_por', v_decide, 'ronda', s.ronda)
         || case when v_salida then jsonb_build_object('salida', jsonb_build_object('acepto', v_rol,
              'propuso', case v_rol when 'osv' then 'lau' else 'osv' end)) else '{}'::jsonb end;
end $$;
revoke all on function public.elegir_slot(text, text) from public, anon;
grant execute on function public.elegir_slot(text, text) to authenticated, service_role;

-- vuelta6b (P2-N1): volver a votar cuando lo que da el voto es un lugar cerrado ese día. Igual que la versión de 2026-12-10_ola3_reabrir_ronda.sql, salvo que en un slot abierto
-- con resultado, solo se rechaza si el resultado se puede decidir: coincidencia en un lugar abierto, o empate con al menos una opción abierta.
-- vuelta10a (D-S6): las dos comprobaciones de un slot abierto (votos enviados y resultado decidible) solo valen al pedir volver a votar (p_quiero true); retirar la firma propia (p_quiero false) se puede hacer siempre.
create or replace function public.reabrir_slot(p_slot text, p_quiero boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); s public.slots%rowtype; v_osv boolean; v_lau boolean; r jsonb;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if s.estado = 'abierto' then
    if coalesce(p_quiero, false) and (select count(distinct rol) from public.votos_enviados where slot_id = p_slot and ronda = s.ronda) < 2 then
      raise exception 'Solo se vuelve a votar con los dos votos enviados';
    end if;
    r := private.resultado_slot(p_slot, s.ronda);
    if coalesce(p_quiero, false) and ((r ->> 'tipo' = 'elegida' and not private.lugar_cerrado(r ->> 'lugar_id', p_slot))
       or (r ->> 'tipo' = 'empate' and exists (select 1 from jsonb_array_elements_text(r -> 'opciones') o(id) where not private.lugar_cerrado(o.id, p_slot)))) then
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

commit;
