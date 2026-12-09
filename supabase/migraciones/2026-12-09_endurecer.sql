-- Endurecer privacidad del servidor (9-dic-2026). Despliegue solo con OK del organizador en cada caso.
-- Aplica las guías vigentes de docs/investigacion_sota/03_votos_dinero_privacidad.md, "Tema 3. Privacidad en Supabase" (T3) y
-- "Insieme frente al estado del arte / Privacidad" (P1 a P7). No cambia el comportamiento que prueban supabase/tests/database/*.sql.
-- Idempotente: se puede correr dos veces. Va en una sola transacción: si algo falla, no queda a medias.
-- Antes de correr en la base real: correr las pruebas (supabase test db) contra schema.sql + esta migración en local,
-- y correr el advisor de seguridad antes y después (T3.6).
--
-- Qué hace:
--  1. Esquema `private` (no expuesto a la API) con las funciones de apoyo de RLS y de triggers.   [T3.5, P2]
--  2. Todas con `security definer set search_path = ''` y nombres calificados.                    [T3.5, P2]
--  3. Políticas recreadas con `to authenticated` y `(select ...)` alrededor de las funciones.     [T3.5, P3, P4]
--  4. Triggers apuntando a las funciones nuevas; las viejas de `public` se eliminan.              [P2]
--  5. Grants explícitos por tabla; `anon` sin nada; defaults de tablas y funciones nuevas cerrados. [T3.3, T3.5, P6]
--  Se quedan en `public` solo las tres funciones que la app o el servidor llaman por RPC:
--  mi_token, cuota_consumir, reemplazar_evidencias (grep en web/ y supabase/functions/).
begin;

-- ===== 1. Esquema no expuesto [T3.5: "security definer ... nunca en un esquema expuesto"; P2] =====
-- PostgREST solo sirve los esquemas de su configuración (por defecto public y graphql_public); `private` no está.
-- Comprobar en el panel (Settings > API > Exposed schemas) que `private` NO aparece.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;   -- las políticas llaman a las funciones de apoyo con el rol del usuario

-- ===== 2. Funciones de apoyo de RLS [T3.5: search_path = '' y nombres calificados; P2; lint 0011] =====
-- (select auth.jwt()) [P4]: se evalúa una vez por consulta.
create or replace function private.es_miembro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros where email = (select auth.jwt()->>'email'))
$$;

create or replace function private.mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select rol from public.miembros where email = (select auth.jwt()->>'email')
$$;

create or replace function private.voto_enviado(p_slot text, p_rol text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.votos_enviados where slot_id = p_slot and rol = p_rol)
$$;

create or replace function private.slot_abierto(p_slot text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select estado = 'abierto' from public.slots where id = p_slot), false)
$$;

create or replace function private.duelo_visible(p_duelo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.respuestas_duelo where duelo_id = p_duelo) = 2
      or (select mostrar_otro_primero from public.duelos where id = p_duelo)
$$;

-- ===== 2b. Funciones de triggers [T3.5, P2; lints 0011, 0028, 0029] =====
-- Mismo cuerpo que la última versión de schema.sql; solo cambian el search_path y los nombres calificados.
create or replace function private.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q text := coalesce(private.mi_rol(), current_user);
begin
  insert into public.bitacora(tabla, fila, accion, quien, antes, despues)
  values (tg_table_name,
          coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'rol', to_jsonb(new)->>'slot_id'),
          tg_op, q,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create or replace function private.candado_slot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.estado = 'reservado' and (new.elegido is distinct from old.elegido or new.estado = 'abierto')
     and not (coalesce((new.desbloqueo->>'osv')::boolean,false) and coalesce((new.desbloqueo->>'lau')::boolean,false)) then
    raise exception 'Reservado: hace falta que los dos lo desbloqueen';
  end if;
  if new.estado = 'abierto' then new.desbloqueo := '{}'; end if;
  return new;
end $$;

create or replace function private.sello() returns trigger
language plpgsql security definer set search_path = '' as $$
begin new.editado_por := coalesce(private.mi_rol(), new.editado_por, current_user); new.editado := now(); return new; end $$;

create or replace function private.voto_propio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.mi_rol() is not null then
    if tg_op = 'UPDATE' and old.rol <> private.mi_rol() then raise exception 'Solo puedes votar por ti'; end if;
    if new.rol <> private.mi_rol() then raise exception 'Solo puedes votar por ti'; end if;
  end if;
  return new;
end $$;

create or replace function private.fila_propia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.mi_rol() is not null then
    if tg_op in ('UPDATE','DELETE') and old.rol <> private.mi_rol() then raise exception 'Solo puedes cambiar lo tuyo'; end if;
    if tg_op in ('INSERT','UPDATE') and new.rol <> private.mi_rol() then raise exception 'Solo puedes cambiar lo tuyo'; end if;
  end if;
  return coalesce(new, old);
end $$;

create or replace function private.borra_posicion_si_apaga() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce((new.respuestas->'conecta'->>'ubicacion')::boolean, false) = false then delete from public.posiciones where rol = new.rol; end if;
  return new;
end $$;

create or replace function private.posicion_permitida() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce((select (respuestas->'conecta'->>'ubicacion')::boolean from public.perfil where rol = new.rol), false) then return null; end if;
  new.t := least(coalesce(new.t, now()), now());
  return new;
end $$;

create or replace function private.respuesta_duelo_propia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare mostrar boolean;
begin
  if private.mi_rol() is not null and new.rol <> private.mi_rol() then raise exception 'Solo puedes responder por ti'; end if;
  select mostrar_otro_primero into mostrar from public.duelos where id = new.duelo_id;
  new.vio_otro := coalesce(mostrar, false)
    and exists (select 1 from public.respuestas_duelo where duelo_id = new.duelo_id and rol <> new.rol);
  new.t := now();
  return new;
end $$;

create or replace function private.voto_no_tras_enviar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := coalesce(new.rol, old.rol); v_slot text := coalesce(new.slot_id, old.slot_id);
begin
  if private.mi_rol() is not null and private.voto_enviado(v_slot, v_rol) then raise exception 'Tu voto de este lugar ya se envió'; end if;
  return coalesce(new, old);
end $$;

create or replace function private.enviar_exige_voto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.votos where slot_id = new.slot_id and rol = new.rol) then raise exception 'Vota al menos una opción antes de enviar'; end if;
  return new;
end $$;

-- Permisos de ejecución [T3.5; lints 0028/0029]: nadie por defecto; solo las cinco de apoyo de RLS, para `authenticated`
-- (las políticas se evalúan con el rol del usuario). Las de triggers no necesitan grant: se revisa al crear el trigger.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.es_miembro(), private.mi_rol(), private.voto_enviado(text, text),
  private.slot_abierto(text), private.duelo_visible(uuid) to authenticated;
-- Ojo: Postgres da EXECUTE a PUBLIC a toda función nueva y eso no se quita por esquema; cada función nueva lleva su `revoke ... from public, anon`.

-- ===== 2c. Funciones que la app llama por RPC: se quedan en public, endurecidas [T3.5; P2] =====
create or replace function public.mi_token() returns text language sql stable security definer set search_path = '' as
$$ select token_ingesta from public.miembros where user_id = (select auth.uid()) $$;
revoke all on function public.mi_token() from public, anon;
grant execute on function public.mi_token() to authenticated;

create or replace function public.cuota_consumir(p_clave text, p_ventana_s int, p_max int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v timestamptz; c int;
begin
  if p_ventana_s < 1 or p_max < 1 or length(coalesce(p_clave, '')) not between 1 and 80 then raise exception 'cuota: parámetros'; end if;
  v := to_timestamp(floor(extract(epoch from now()) / p_ventana_s) * p_ventana_s);
  insert into public.cuotas as q (clave, ventana, n) values (p_clave, v, 1)
    on conflict (clave, ventana) do update set n = q.n + 1 returning q.n into c;
  if random() < 0.02 then delete from public.cuotas where ventana < now() - interval '2 days'; end if;
  return c <= p_max;
end $$;
revoke all on function public.cuota_consumir(text, int, int) from public, anon, authenticated;
grant execute on function public.cuota_consumir(text, int, int) to service_role;

create or replace function public.reemplazar_evidencias(p_lugar text, p_tipos text[], p_filas jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if coalesce(array_length(p_tipos, 1), 0) = 0 then return 0; end if;
  if not p_tipos <@ array['web_oficial', 'resena'] then raise exception 'tipo de fuente no permitido'; end if;
  perform pg_advisory_xact_lock(hashtext('evidencias:' || p_lugar));
  delete from public.evidencias where lugar_id = p_lugar and tipo_fuente = any(p_tipos);
  insert into public.evidencias (lugar_id, campo, valor, fragmento, fuente_url, tipo_fuente, verificado, caduca)
    select p_lugar, f->>'campo', f->'valor', f->>'fragmento', f->>'fuente_url', f->>'tipo_fuente', (f->>'verificado')::timestamptz, (f->>'caduca')::timestamptz
    from jsonb_array_elements(coalesce(p_filas, '[]'::jsonb)) f
    where f->>'tipo_fuente' = any(p_tipos);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.reemplazar_evidencias(text, text[], jsonb) from public, anon, authenticated;
grant execute on function public.reemplazar_evidencias(text, text[], jsonb) to service_role;

-- ===== 3. Triggers hacia las funciones nuevas [P2] (mismos nombres: el orden alfabético de disparo no cambia) =====
do $$ declare t text; begin
  foreach t in array array['hoteles','traslados','lugares','plan','slots','candidatas','votos','acuerdos','pagos','presupuesto','tareas','sugerencias','perfil'] loop
    execute format('drop trigger if exists t_bit_%1$s on public.%1$s', t);
    execute format('create trigger t_bit_%1$s after insert or update or delete on public.%1$s for each row execute function private.registrar()', t);
  end loop;
  foreach t in array array['hoteles','traslados','lugares','plan','slots','pagos','tareas'] loop
    execute format('drop trigger if exists t_sello_%1$s on public.%1$s', t);
    execute format('create trigger t_sello_%1$s before insert or update on public.%1$s for each row execute function private.sello()', t);
  end loop;
end $$;
drop trigger if exists t_candado on public.slots;
create trigger t_candado before update on public.slots for each row execute function private.candado_slot();
drop trigger if exists t_voto_propio on public.votos;
create trigger t_voto_propio before insert or update on public.votos for each row execute function private.voto_propio();
drop trigger if exists t_voto_no_tras_enviar on public.votos;
create trigger t_voto_no_tras_enviar before insert or update or delete on public.votos for each row execute function private.voto_no_tras_enviar();
drop trigger if exists t_enviar_exige_voto on public.votos_enviados;
create trigger t_enviar_exige_voto before insert on public.votos_enviados for each row execute function private.enviar_exige_voto();
drop trigger if exists t_perfil_propio on public.perfil;
create trigger t_perfil_propio before insert or update or delete on public.perfil for each row execute function private.fila_propia();
drop trigger if exists t_posicion_propia on public.posiciones;
create trigger t_posicion_propia before insert or update or delete on public.posiciones for each row execute function private.fila_propia();
drop trigger if exists t_ubicacion_apagada on public.perfil;
create trigger t_ubicacion_apagada after insert or update on public.perfil for each row execute function private.borra_posicion_si_apaga();
drop trigger if exists t_posicion_permitida on public.posiciones;
create trigger t_posicion_permitida before insert or update on public.posiciones for each row execute function private.posicion_permitida();
drop trigger if exists t_respuesta_duelo_propia on public.respuestas_duelo;
create trigger t_respuesta_duelo_propia before insert on public.respuestas_duelo for each row execute function private.respuesta_duelo_propia();

-- ===== 4. Políticas con `to authenticated` y funciones envueltas en (select ...) [T3.5: nombrar el rol con `to`; P3; P4; lint 0024] =====
-- Sin `to`, una política aplica a `public`, que incluye `anon`. Misma lógica que schema.sql; solo cambian el rol y el envoltorio.
do $$ declare t text; begin
  foreach t in array array['hoteles','traslados','lugares','plan','slots','candidatas','acuerdos','pagos','presupuesto','tareas','sugerencias','perfil'] loop
    execute format('drop policy if exists todo on public.%I', t);
    execute format('create policy todo on public.%I for all to authenticated using ((select private.es_miembro())) with check ((select private.es_miembro()))', t);
  end loop;
end $$;

drop policy if exists leer on public.miembros;
create policy leer on public.miembros for select to authenticated using ((select private.es_miembro()));

drop policy if exists leer on public.bitacora;
create policy leer on public.bitacora for select to authenticated using ((select private.es_miembro()) and tabla <> 'votos');

drop policy if exists leer on public.posiciones;
drop policy if exists escribir on public.posiciones;
drop policy if exists cambiar on public.posiciones;
drop policy if exists borrar on public.posiciones;
create policy leer on public.posiciones for select to authenticated using ((select private.es_miembro()) and t > now() - interval '2 hours');
create policy escribir on public.posiciones for insert to authenticated with check ((select private.es_miembro()));
create policy cambiar on public.posiciones for update to authenticated using ((select private.es_miembro())) with check ((select private.es_miembro()));
create policy borrar on public.posiciones for delete to authenticated using ((select private.es_miembro()));

drop policy if exists leer_sellado on public.votos;
drop policy if exists escribir_voto on public.votos;
drop policy if exists cambiar_voto on public.votos;
drop policy if exists borrar_voto on public.votos;
create policy leer_sellado on public.votos for select to authenticated using (
  (select private.es_miembro()) and (
    rol = (select private.mi_rol())
    or (private.voto_enviado(slot_id, 'osv') and private.voto_enviado(slot_id, 'lau'))
    or not private.slot_abierto(slot_id)));
create policy escribir_voto on public.votos for insert to authenticated with check ((select private.es_miembro()));
create policy cambiar_voto on public.votos for update to authenticated using ((select private.es_miembro())) with check ((select private.es_miembro()));
create policy borrar_voto on public.votos for delete to authenticated using ((select private.es_miembro()) and rol = (select private.mi_rol()));

drop policy if exists leer on public.votos_enviados;
drop policy if exists enviar on public.votos_enviados;
create policy leer on public.votos_enviados for select to authenticated using (
  (select private.es_miembro()) and (rol = (select private.mi_rol()) or private.voto_enviado(slot_id, (select private.mi_rol()))));
create policy enviar on public.votos_enviados for insert to authenticated with check ((select private.es_miembro()) and rol = (select private.mi_rol()));

drop policy if exists leer on public.entorno;
create policy leer on public.entorno for select to authenticated using (
  (select private.es_miembro()) and (para = 'ambos' or (select private.mi_rol()) = 'osv'));
drop policy if exists leer on public.trenes_vigilados;
create policy leer on public.trenes_vigilados for select to authenticated using ((select private.es_miembro()));
drop policy if exists leer on public.evidencias;
create policy leer on public.evidencias for select to authenticated using ((select private.es_miembro()));
drop policy if exists leer on public.duelos;
create policy leer on public.duelos for select to authenticated using ((select private.es_miembro()));
drop policy if exists leer_sellada on public.respuestas_duelo;
drop policy if exists responder on public.respuestas_duelo;
create policy leer_sellada on public.respuestas_duelo for select to authenticated using (
  (select private.es_miembro()) and (rol = (select private.mi_rol()) or private.duelo_visible(duelo_id)));
create policy responder on public.respuestas_duelo for insert to authenticated with check ((select private.es_miembro()) and rol = (select private.mi_rol()));

-- Las funciones viejas de public ya no las usa nadie (políticas y triggers apuntan a private). Sin CASCADE a propósito:
-- si algo todavía depende de ellas, esto falla y la transacción entera se deshace.
-- ya_vote_en_slot quedó sin uso desde que voto_enviado/slot_abierto reemplazaron a leer_sellado.
drop function if exists public.es_miembro();
drop function if exists public.mi_rol();
drop function if exists public.ya_vote_en_slot(text);
drop function if exists public.voto_enviado(text, text);
drop function if exists public.slot_abierto(text);
drop function if exists public.duelo_visible(uuid);
drop function if exists public.registrar();
drop function if exists public.candado_slot();
drop function if exists public.sello();
drop function if exists public.voto_propio();
drop function if exists public.fila_propia();
drop function if exists public.borra_posicion_si_apaga();
drop function if exists public.posicion_permitida();
drop function if exists public.respuesta_duelo_propia();
drop function if exists public.voto_no_tras_enviar();
drop function if exists public.enviar_exige_voto();

-- ===== 5. Grants explícitos [T3.3: tablas nuevas no se exponen solas, hace falta grant además de RLS; T3.5: revocar los de anon/authenticated; P6] =====
-- Parte de cero (revoke) y concede lo mínimo que hoy permiten las políticas. Solo toca las tablas de schema.sql, por nombre.
do $$ declare t text; begin
  foreach t in array array['miembros','hoteles','traslados','lugares','plan','slots','candidatas','votos','votos_enviados','acuerdos','pagos',
    'presupuesto','posiciones','tareas','sugerencias','perfil','bitacora','entorno','trenes_vigilados','evidencias','duelos','respuestas_duelo','cuotas'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);   -- la llave de servicio ignora RLS, pero el grant también debe existir
  end loop;
end $$;
-- Lectura, alta y cambio; sin borrado duro (la app solo hace borrado suave).
grant select, insert, update on public.hoteles, public.traslados, public.lugares, public.plan, public.pagos, public.tareas to authenticated;
-- Con borrado: las políticas lo permiten (votos y posiciones solo lo propio; perfil, por el trigger fila_propia).
grant select, insert, update, delete on public.slots, public.candidatas, public.votos, public.acuerdos, public.presupuesto,
  public.posiciones, public.sugerencias, public.perfil to authenticated;
-- Solo lectura: las escribe el servidor (llave de servicio) o un trigger.
grant select on public.bitacora, public.entorno, public.trenes_vigilados, public.evidencias, public.duelos to authenticated;
-- Contestar un duelo y enviar un voto son definitivos: alta sin cambio ni borrado.
grant select, insert on public.respuestas_duelo, public.votos_enviados to authenticated;
-- miembros: lectura por columnas; el token de ingesta del otro no se lee (se obtiene el propio con mi_token()).
grant select (email, rol, nombre, user_id, creado) on public.miembros to authenticated;
-- cuotas: sin grants a anon ni authenticated; solo cuota_consumir (service_role).
revoke all on all sequences in schema public from anon, authenticated;   -- bitacora_id_seq; la bitácora la escribe el trigger

-- Defaults para tablas y secuencias futuras de este esquema [T3.3, T3.5]: nada para anon ni authenticated hasta un grant explícito.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

commit;

-- ===== Después de correr (a mano, con OK del organizador) =====
--  1. Panel > Advisors > Security (o `supabase db advisors`): esperar que desaparezcan 0011, 0024, 0028 y 0029 de estas funciones y políticas. [T3.6]
--  2. Pruebas: `supabase test db` (supabase/tests/database).
--  3. Realtime: abrir la app con los dos usuarios y confirmar que los cambios de votos y plan siguen llegando.
--  4. Si hay que deshacer: re-correr schema.sql no sirve (usa create sin if not exists); restaurar desde copia, o recrear public.es_miembro/mi_rol
--     y volver a poner las políticas sin `to`. Por eso conviene una copia antes.
