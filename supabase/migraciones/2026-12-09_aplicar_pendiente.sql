-- Bloques de schema.sql que faltaban en la base real (comparado contra information_schema el 9-dic-2026 10:45). Todo o nada.
begin;
-- Concierge (9-dic): evidencias. Cada dato que el concierge muestra (plato, ventana de reserva, alerta de veto) trae
-- su cita literal, su fuente y su caducidad. Sin fragmento no se inserta (restricción abajo).
-- Lectura para miembros; sin políticas de escritura: solo la llave de servicio escribe (la función concierge).
create table evidencias (
  id uuid primary key default gen_random_uuid(),
  lugar_id text references lugares(id) on delete cascade,
  campo text not null,          -- 'reserva_ventana','plato_osv','plato_lau','plato_recurrente','alerta:pecera','alerta:solo_efectivo','alerta:sin_vegetariano',…
  valor jsonb not null,
  fragmento text not null,      -- cita literal (corta) que lo sostiene; sin esto no se inserta
  fuente_url text not null, tipo_fuente text check (tipo_fuente in ('places','web_oficial','resena','foto_menu','correo')),
  verificado timestamptz not null, caduca timestamptz not null,
  constraint evidencias_fragmento_no_vacio check (length(btrim(fragmento)) > 0),
  constraint evidencias_caduca_posterior check (caduca > verificado)
);
create index evidencias_lugar_idx on evidencias (lugar_id, campo);
alter table evidencias enable row level security;
create policy leer on evidencias for select using (es_miembro());
revoke insert, update, delete on evidencias from authenticated, anon;
alter publication supabase_realtime add table evidencias;
-- 9-dic: propuestas en el hilo. Una fila del plan con propuesta_por queda pendiente hasta que el otro la acepta (quien pasa a 'ambos') o la descarta (borrado suave).
-- No desplegado: hasta correr esto en Supabase, «Proponer a …» en la app responde con error de columna.
alter table plan add column if not exists propuesta_por text check (propuesta_por in ('osv','lau'));
-- ===== 9-dic: voto sellado en Comer =====
-- El voto del otro no se puede leer en un slot hasta que existe el propio en ese slot. Sin cambiar cómo se escribe.
-- No desplegado. Función security definer para no caer en recursión de RLS al consultar votos dentro de su propia política.
create or replace function ya_vote_en_slot(p_slot text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from votos where slot_id = p_slot and rol = mi_rol())
$$;
drop policy if exists todo on votos;
create policy leer_sellado on votos for select using (es_miembro() and (rol = mi_rol() or ya_vote_en_slot(slot_id)));
create policy escribir_voto on votos for insert with check (es_miembro());
create policy cambiar_voto on votos for update using (es_miembro()) with check (es_miembro());
create policy borrar_voto on votos for delete using (es_miembro() and rol = mi_rol());
-- Ojo: el realtime respeta esta política; el voto del otro llega por suscripción solo después de votar (hay que re-consultar al votar).
-- La bitácora (registrar()) es security definer y guarda el voto: si 'bitacora' se muestra en la app, no debe exponer votos de slots abiertos.
-- ===== 9-dic: duelos semanales (dic a abr), aprobados por el organizador =====
-- Se activan para la otra persona solo cuando el organizador la dé de alta. No desplegado.
create table duelos (
  id uuid primary key default gen_random_uuid(),
  semana date not null,                 -- lunes de la semana
  a_lugar text not null, b_lugar text not null check (b_lugar <> a_lugar),
  orden_aleatorio boolean not null default false,       -- true: se muestra B arriba
  mostrar_otro_primero boolean not null default false,  -- true: quien responde segundo ve la respuesta del otro antes de elegir
  creado timestamptz not null default now()
);
create index duelos_semana_idx on duelos (semana);
create table respuestas_duelo (
  duelo_id uuid references duelos(id) on delete cascade,
  rol text check (rol in ('osv','lau')),
  eleccion text not null check (eleccion in ('a','b')),
  ms int check (ms >= 0),               -- tiempo hasta elegir
  vio_otro boolean not null default false,  -- lo fija el servidor, no el cliente
  t timestamptz not null default now(),
  primary key (duelo_id, rol)
);
create or replace function respuesta_duelo_propia() returns trigger language plpgsql security definer set search_path = public as $$
declare mostrar boolean;
begin
  if mi_rol() is not null and new.rol <> mi_rol() then raise exception 'Solo puedes responder por ti'; end if;
  select mostrar_otro_primero into mostrar from duelos where id = new.duelo_id;
  new.vio_otro := coalesce(mostrar, false)
    and exists (select 1 from respuestas_duelo where duelo_id = new.duelo_id and rol <> new.rol);
  new.t := now();
  return new;
end $$;
create trigger t_respuesta_duelo_propia before insert on respuestas_duelo for each row execute function respuesta_duelo_propia();
-- Una respuesta no se cambia: contestar es definitivo (si no, el estimador de complacencia se contamina).
revoke update, delete on respuestas_duelo from authenticated, anon;
create or replace function duelo_visible(p_duelo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from respuestas_duelo where duelo_id = p_duelo) = 2
      or (select mostrar_otro_primero from duelos where id = p_duelo)
$$;
alter table duelos enable row level security;
alter table respuestas_duelo enable row level security;
create policy leer on duelos for select using (es_miembro());
revoke insert, update, delete on duelos from authenticated, anon;  -- los crea la llave de servicio (o el organizador desde el panel)
-- La del otro se ve si ya respondieron los dos, o si el duelo es de los que muestran al otro primero (el segundo la ve antes de elegir).
create policy leer_sellada on respuestas_duelo for select using (
  es_miembro() and (rol = mi_rol() or duelo_visible(duelo_id)));
create policy responder on respuestas_duelo for insert with check (es_miembro() and rol = mi_rol());
alter publication supabase_realtime add table duelos, respuestas_duelo;
-- ===== Servidor (9-dic, revisión de Codex ronda 1): idempotencia, cuota compartida y evidencias transaccionales =====
-- 1. Clave única por mensaje y reserva (ingest/reserva y agente/correo insertan con ON CONFLICT (ingesta_clave) DO NOTHING).
alter table hoteles   add column if not exists ingesta_clave text unique;
alter table traslados add column if not exists ingesta_clave text unique;
alter table plan      add column if not exists ingesta_clave text unique;

-- 2. Cuota atómica compartida por identidad autenticada (rol) y ventana; sustituye al Map por instancia.
create table if not exists cuotas (
  clave text not null, ventana timestamptz not null, n int not null default 0,
  primary key (clave, ventana)
);
alter table cuotas enable row level security;
revoke all on cuotas from anon, authenticated;
create or replace function cuota_consumir(p_clave text, p_ventana_s int, p_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare v timestamptz; c int;
begin
  if p_ventana_s < 1 or p_max < 1 or length(coalesce(p_clave, '')) not between 1 and 80 then raise exception 'cuota: parámetros'; end if;
  v := to_timestamp(floor(extract(epoch from now()) / p_ventana_s) * p_ventana_s);
  insert into cuotas as q (clave, ventana, n) values (p_clave, v, 1)
    on conflict (clave, ventana) do update set n = q.n + 1 returning q.n into c;
  if random() < 0.02 then delete from cuotas where ventana < now() - interval '2 days'; end if;
  return c <= p_max;
end $$;
revoke all on function cuota_consumir(text, int, int) from public, anon, authenticated;
grant execute on function cuota_consumir(text, int, int) to service_role;

-- 3. Concierge: reemplazo de evidencias en UNA transacción, con bloqueo por lugar y solo de las fuentes recuperadas.
--    Si algo falla, se deshace todo y la versión anterior sigue ahí. Solo la llave de servicio la ejecuta.
create or replace function reemplazar_evidencias(p_lugar text, p_tipos text[], p_filas jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if coalesce(array_length(p_tipos, 1), 0) = 0 then return 0; end if;
  if not p_tipos <@ array['web_oficial', 'resena'] then raise exception 'tipo de fuente no permitido'; end if;
  perform pg_advisory_xact_lock(hashtext('evidencias:' || p_lugar));
  delete from evidencias where lugar_id = p_lugar and tipo_fuente = any(p_tipos);
  insert into evidencias (lugar_id, campo, valor, fragmento, fuente_url, tipo_fuente, verificado, caduca)
    select p_lugar, f->>'campo', f->'valor', f->>'fragmento', f->>'fuente_url', f->>'tipo_fuente', (f->>'verificado')::timestamptz, (f->>'caduca')::timestamptz
    from jsonb_array_elements(coalesce(p_filas, '[]'::jsonb)) f
    where f->>'tipo_fuente' = any(p_tipos);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function reemplazar_evidencias(text, text[], jsonb) from public, anon, authenticated;
grant execute on function reemplazar_evidencias(text, text[], jsonb) to service_role;
-- ===== 9-dic (integración): voto sellado con «Enviar mi voto» =====
-- Cada quien arma su voto en privado y lo ENVÍA. El voto del otro se lee solo cuando los dos enviaron
-- (o cuando el slot ya no está abierto). Antes de enviar se puede cambiar; después, no. No desplegado.
-- Reemplaza leer_sellado de arriba (que abría los votos del otro apenas uno votaba, aunque fuera una sola ✕).
create table if not exists votos_enviados (
  slot_id text references slots(id) on delete cascade,
  rol text check (rol in ('osv','lau')),
  t timestamptz not null default now(),
  primary key (slot_id, rol)
);
alter table votos_enviados enable row level security;
create or replace function voto_enviado(p_slot text, p_rol text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from votos_enviados where slot_id = p_slot and rol = p_rol)
$$;
create or replace function slot_abierto(p_slot text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select estado = 'abierto' from slots where id = p_slot), false)
$$;
-- La marca del otro solo se ve si yo ya envié (antes ni siquiera se sabe si votó).
drop policy if exists leer on votos_enviados;
drop policy if exists enviar on votos_enviados;
create policy leer on votos_enviados for select using (es_miembro() and (rol = mi_rol() or voto_enviado(slot_id, mi_rol())));
create policy enviar on votos_enviados for insert with check (es_miembro() and rol = mi_rol());
revoke update, delete on votos_enviados from authenticated, anon;
-- Quien ya votaba antes de esta versión (todo era visible para los dos) queda como enviado: no cambia lo que ya se veía.
insert into votos_enviados (slot_id, rol) select distinct slot_id, rol from votos on conflict do nothing;
drop policy if exists leer_sellado on votos;
create policy leer_sellado on votos for select using (
  es_miembro() and (
    rol = mi_rol()
    or (voto_enviado(slot_id, 'osv') and voto_enviado(slot_id, 'lau'))
    or not slot_abierto(slot_id)));
-- Después de enviar, los votos propios de ese slot ya no se escriben ni se borran (el servidor lo hace cumplir, no solo la pantalla).
create or replace function voto_no_tras_enviar() returns trigger language plpgsql security definer set search_path = public as $$
declare v_rol text := coalesce(new.rol, old.rol); v_slot text := coalesce(new.slot_id, old.slot_id);
begin
  if mi_rol() is not null and voto_enviado(v_slot, v_rol) then raise exception 'Tu voto de este lugar ya se envió'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists t_voto_no_tras_enviar on votos;
create trigger t_voto_no_tras_enviar before insert or update or delete on votos for each row execute function voto_no_tras_enviar();
-- Enviar exige haber votado algo en ese slot.
create or replace function enviar_exige_voto() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from votos where slot_id = new.slot_id and rol = new.rol) then raise exception 'Vota al menos una opción antes de enviar'; end if;
  return new;
end $$;
drop trigger if exists t_enviar_exige_voto on votos_enviados;
create trigger t_enviar_exige_voto before insert on votos_enviados for each row execute function enviar_exige_voto();
alter publication supabase_realtime add table votos_enviados;
-- Ojo: el realtime respeta RLS. El voto del otro no llega por suscripción aunque se haya escrito antes de que los dos enviaran:
-- al enviar (o al ver que el otro envió) la app vuelve a consultar los votos de ese slot.
-- El tiempo real no aplica los permisos por columna: si miembros estuviera publicada, el token de ingesta del otro viajaría en cada cambio.
commit;
