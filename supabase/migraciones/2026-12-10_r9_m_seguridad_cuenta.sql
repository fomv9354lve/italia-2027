-- Road to 9.0 · paquete m_seguridad_cuenta. Aditiva e idempotente; no toca datos existentes.
-- Aplicar DESPUÉS de 2026-12-09_ola1_integridad.sql y de 2026-12-10_registro_solo_admitidos.sql.
-- Ver el reverso al final.
begin;

-- ===== 1. S05.2: revisión esperada exigida por el servidor, y ventana de 30 días para restaurar (S05.4) =====
-- Compatible hacia atrás: la columna es opcional. Un cliente que no la manda (el publicado hoy) se comporta igual que antes.
-- Un cliente que manda base_editado = el `editado` que leyó: si la fila cambió desde entonces, el servidor rechaza con 409
-- (código PT409) en vez de sobrescribir. La columna nunca se guarda (siempre queda nula).
do $$ declare t text; begin
  foreach t in array array['plan', 'traslados', 'hoteles', 'pagos', 'tareas', 'lugares'] loop
    execute format('alter table public.%I add column if not exists base_editado timestamptz', t);
  end loop;
end $$;

-- Se dispara también al INSERTAR: ahí base_editado se limpia (si no, una fila insertada con base_editado puesto guardaba ese valor y cada
-- UPDATE posterior chocaba con `editado` para siempre, ni el servidor podía editarla). Una excepción: si la fila YA existe, el INSERT es
-- la mitad de un upsert (insert … on conflict do update set base_editado = excluded.base_editado), y excluded toma el valor DESPUÉS de este
-- disparador; limpiarlo ahí desarmaría la revisión del upsert (lo comprobó la prueba 14, T27). En ese caso se deja pasar y la parte UPDATE
-- decide. Si no hay conflicto, la fila es nueva y se limpia.
-- LÍMITE CONOCIDO (vuelta6b, P3-N1): la consulta `exists` no ve una fila que otra transacción insertó y aún no confirma. Si A inserta la fila y sostiene la
-- transacción, y B manda a la vez un upsert con un base_editado viejo, B no ve la fila, limpia base_editado y, al confirmar A, pisa sin 409. Pide que alguien tenga
-- una «base» de una fila que todavía no existe; con ids que genera el cliente y borrado suave no ocurre. No vale el costo de cerrarlo (haría falta un bloqueo por id).
create or replace function private.revision_y_ventana() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    declare v_existe boolean;
    begin
      execute format('select exists (select 1 from %I.%I where id = $1)', tg_table_schema, tg_table_name) into v_existe using new.id;
      if not v_existe then new.base_editado := null; end if;
    end;
    return new;
  end if;
  if new.base_editado is not null then
    if old.editado is not null and new.base_editado is distinct from old.editado then
      raise exception 'Alguien más cambió esto mientras lo editabas: revísalo y vuelve a intentar' using errcode = 'PT409';
    end if;
    new.base_editado := null;
  end if;
  -- Restaurar solo dentro de los 30 días que dice la app (los miembros; el servidor de ingesta no pasa por aquí con rol).
  if old.borrado is not null and new.borrado is null and private.mi_rol() is not null
     and old.borrado < now() - interval '30 days' then
    raise exception 'Pasaron más de 30 días: ya no se puede restaurar' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.revision_y_ventana() from public, anon, authenticated;

-- El nombre empieza con t_a_ para que dispare antes que t_no_editar_quitado_* y t_sello_* (orden alfabético).
do $$ declare t text; begin
  foreach t in array array['plan', 'traslados', 'hoteles', 'pagos', 'tareas', 'lugares'] loop
    execute format('drop trigger if exists t_a_revision_%1$s on public.%1$s', t);
    execute format('create trigger t_a_revision_%1$s before insert or update on public.%1$s for each row execute function private.revision_y_ventana()', t);
  end loop;
end $$;

-- ===== 2. B04.5: la propia persona borra su cuenta y sus datos personales =====
-- Borra lo que es solo suyo (perfil y preferencias, ubicación, credenciales, respuestas de duelo, avisos por confirmar,
-- su rastro de perfil en la bitácora) y su acceso (la cuenta de auth). Lo compartido (plan, pagos, acuerdos, votos, hoteles,
-- traslados, tareas) NO se borra: lo que llevaba su rol queda con ese rol y su nombre pasa a «Ex viajero».
create or replace function public.borrar_mi_cuenta(p_confirmar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_uid uuid := (select auth.uid()); n jsonb := '{}'::jsonb; c bigint;
begin
  if v_uid is null or v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  if p_confirmar is null or upper(btrim(p_confirmar)) not in ('BORRAR', 'DELETE') then
    raise exception 'Falta la confirmación' using errcode = 'P0001';
  end if;
  delete from public.posiciones where rol = v_rol; get diagnostics c = row_count; n := n || jsonb_build_object('posiciones', c);
  delete from public.perfil where rol = v_rol; get diagnostics c = row_count; n := n || jsonb_build_object('perfil', c);
  delete from private.credenciales where rol = v_rol; get diagnostics c = row_count; n := n || jsonb_build_object('credenciales', c);
  delete from public.respuestas_duelo where rol = v_rol; get diagnostics c = row_count; n := n || jsonb_build_object('duelos', c);
  delete from public.por_confirmar where rol = v_rol; get diagnostics c = row_count; n := n || jsonb_build_object('por_confirmar', c);
  delete from private.ubicacion_desde where rol = v_rol;
  delete from public.bitacora where tabla in ('perfil', 'posiciones') and (quien = v_rol or fila = v_rol);
  update public.miembros set email = 'ex-' || rol || '-' || substr(md5(email), 1, 8) || '@borrado.invalid', nombre = 'Ex viajero',
    user_id = null, token_ingesta = null where user_id = v_uid;
  delete from auth.users where id = v_uid;
  return n || jsonb_build_object('cuenta', true);
end $$;
revoke all on function public.borrar_mi_cuenta(text) from public, anon;
grant execute on function public.borrar_mi_cuenta(text) to authenticated;

-- ===== 3. T35: cerrar sesión corta el acceso en el servidor =====
-- El token de acceso (JWT) es autónomo y vive hasta caducar (1 hora por omisión) aunque la sesión se cierre. Aquí el servidor
-- además comprueba que la sesión que firmó el token siga existiendo: al cerrar sesión (o revocarla) el token deja de leer y
-- escribir al instante. Un token sin session_id (pruebas, servicio, rol postgres) no se ve afectado.
create or replace function private.sesion_viva() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'session_id', '') = ''
      -- un session_id que no tiene forma de uuid cierra el acceso; sin esta guarda, el cast lanzaba el error 22P02 en toda consulta con RLS
      or ((select auth.jwt()) ->> 'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          -- una sesión con not_after vencido (límite de duración de sesiones de Auth) ya no cuenta como viva, aunque su fila siga ahí
          and exists (select 1 from auth.sessions s where s.id = (((select auth.jwt()) ->> 'session_id'))::uuid
                        and (s.not_after is null or s.not_after > now())))
$$;
revoke all on function private.sesion_viva() from public, anon, authenticated;
create or replace function private.es_miembro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros where user_id = (select auth.uid())) and private.sesion_viva()
$$;
create or replace function private.mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select rol from public.miembros where user_id = (select auth.uid()) and private.sesion_viva()
$$;

-- ===== 4. T25: restaurar con regla de servidor =====
-- Misma regla que el PATCH de borrado = null (RLS de miembro, no_editar_quitado y la ventana de 30 días), en una sola llamada
-- idempotente: restaurar dos veces deja la misma fila vigente. Corre con los permisos de quien llama (no es security definer).
create or replace function public.restaurar_fila(p_tabla text, p_id text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare n bigint; v_borrado timestamptz;
begin
  if p_tabla not in ('plan', 'traslados', 'hoteles', 'pagos', 'tareas', 'lugares') then
    raise exception 'Tabla no restaurable' using errcode = 'P0001';
  end if;
  execute format('select count(*), max(borrado) from public.%I where id::text = $1', p_tabla) into n, v_borrado using p_id;
  if n = 0 then raise exception 'No existe' using errcode = 'P0002'; end if;
  if v_borrado is null then return jsonb_build_object('restaurado', false, 'ya_vigente', true); end if;
  execute format('update public.%I set borrado = null where id::text = $1', p_tabla) using p_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Solo miembros' using errcode = '42501'; end if;
  return jsonb_build_object('restaurado', true, 'ya_vigente', false);
end $$;
revoke all on function public.restaurar_fila(text, text) from public, anon;
grant execute on function public.restaurar_fila(text, text) to authenticated;

commit;

-- REVERSO (los datos borrados por borrar_mi_cuenta NO se pueden recuperar; el reverso solo quita la capacidad):
--   drop function if exists public.borrar_mi_cuenta(text);
--   do $$ declare t text; begin foreach t in array array['plan','traslados','hoteles','pagos','tareas','lugares'] loop
--     execute format('drop trigger if exists t_a_revision_%1$s on public.%1$s', t);
--     execute format('alter table public.%I drop column if exists base_editado', t); end loop; end $$;
--   drop function if exists private.revision_y_ventana();
--   (el disparador t_a_revision_* ya se quita arriba; en la v49 no existía ninguno, así que no hay que recrear nada)
--   drop function if exists public.restaurar_fila(text, text);
--   restaurar es_miembro y mi_rol a su forma anterior (select exists/rol from public.miembros where user_id = (select auth.uid())) y drop function private.sesion_viva();
