-- DESFASADO (v53, ARQ-11, 12-dic-2026): este archivo NO reproduce la base de producción. Está desfasado desde 2026-12-09_endurecer.sql (la primera migración
-- que cambia lo que él crea: esquema private, funciones y permisos) y de ahí en adelante respecto de las 20 migraciones del orden completo (lista en
-- scripts/desplegar.sh, variable ORDEN, y en scripts/auditoria/base_local.sh). No se regeneró a mano ni con pg_dump: regenerarlo exige levantar una base local
-- (schema.sql + migraciones en orden + pg_dump --schema-only) y compararla con la real, y eso no se hizo en esta ronda. Para una base nueva: schema.sql y luego las migraciones EN ORDEN.
-- ATENCIÓN (r9, 10-dic-2026): este archivo NO es el esquema completo. La fuente de verdad son las migraciones de supabase/migraciones/, aplicadas EN ORDEN
-- (el de scripts/auditoria/base_local.sh): schema.sql, endurecer, funciones_codex, codex_sql, viaje, lugares_hotel, vigia_sin_fecha, lugares_reco, ola1_dia,
-- ola1_gastos, ola1_integridad, ola1_pendientes, ola3_reabrir_ronda, plan_reservado_d, r9_i, r9_m, r9_k, r9_u_votos y, al final, registro_solo_admitidos.
-- Este archivo cubre hasta 2026-12-10_r9_w_todo_trip.sql (plan.cancelada, plan.sin_boleto). NO trae: el esquema private ni lo de endurecer/codex_sql, lo de
-- 2026-12-10_r9_m_seguridad_cuenta.sql (base_editado, borrar_mi_cuenta, restaurar_fila, sesión viva), lo de 2026-12-10_r9_k_acuerdos_comer.sql
-- (acuerdos.primer_turno, acordar_primer_turno, reglas de voto), lo de 2026-12-10_r9_u_votos.sql (salida de una ronda sin decisión en elegir_slot,
-- aprobaciones «salida», private.lugar_cerrado y la reabrir_slot que deja volver a votar si el resultado es un lugar cerrado) ni acuerdos.texto_en (datos/aplicar/7_gastos_cuenta.sql).
-- Orden de aplicación en la base real: r9_i, r9_m, r9_k, r9_u_votos, r9_s_vuelta2b, r9_w. r9_k trae una guarda: si r9_u o r9_s ya están aplicadas, aborta (correrla sola las deshace);
-- para repetir se repite desde el archivo que falló y todos los que siguen (k, u, s), con «set insieme.repetir_bloque = 'si';» antes de r9_k (r9_s_vuelta2b termina con «reset insieme.repetir_bloque;»). Tampoco trae el disparador
-- t_a_revision_* (before insert or update), ni sesion_viva() con not_after, ni el vaciado de acuerdos.texto_en (r9_m y r9_s_vuelta2b).
-- Regenerarlo con pg_dump no se hizo: perdería datos de siembra (acuerdos), el cron y las extensiones, y no se pudo validar contra una base vacía sin riesgo.
-- Verificado: base vacía + este archivo + las migraciones en ese orden da la base de las 18 pruebas pgTAP en verde.
-- Italia 2027 · esquema. Correr una vez en el SQL editor de Supabase.
-- Todo vive detrás de RLS: solo los correos de la tabla miembros pueden leer o escribir.

create extension if not exists pgcrypto;

-- Quién puede entrar. Se llena a mano con los dos correos (ver seed_miembros.sql, local).
create table miembros (
  email text primary key,
  rol text not null check (rol in ('osv','lau')),
  nombre text not null,
  user_id uuid unique,                 -- se llena al primer login
  token_ingesta text unique default encode(gen_random_bytes(18),'hex'), -- para OwnTracks y pagos
  creado timestamptz default now()
);

create or replace function es_miembro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from miembros where email = auth.jwt()->>'email')
$$;

create or replace function mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from miembros where email = auth.jwt()->>'email'
$$;

-- Columnas comunes: borrado suave y quién tocó por última vez.
-- d = día del mes del viaje (las fechas viven en public.viaje, no en el código).

create table hoteles (
  id uuid primary key default gen_random_uuid(),
  ciudad text not null, nombre text not null, direccion text,
  lat double precision, lng double precision,
  desde int not null, hasta int not null,           -- noches: desde <= d < hasta
  checkin text, checkout text, confirmacion text, pagado_por text check (pagado_por in ('osv','lau','ambos')),
  costo_eur numeric, nota text,
  borrado timestamptz, editado_por text, editado timestamptz default now()
);

create table traslados (
  id uuid primary key default gen_random_uuid(),
  d int not null, sale text, llega text, de text not null, a text not null,
  medio text, quien text not null default 'ambos' check (quien in ('osv','lau','ambos')),
  boleto text,                                       -- null = sin boleto
  compra_antes date, costo_eur numeric, nota text,
  borrado timestamptz, editado_por text, editado timestamptz default now()
);

-- Fichas: restaurantes, bares, museos, lugares.
create table lugares (
  id text primary key,
  nombre text not null, tipo text not null default 'comida' check (tipo in ('comida','bar','actividad','cafe','helado','hotel')),
  ciudad text, barrio text, lat double precision, lng double precision,
  para text default 'juntos' check (para in ('juntos','osv','lau')),
  el text, ella text, eur text,
  horario jsonb,               -- {"lun":null,"mar":[["12:30","15:00"],["19:30","23:00"]],...}; null = cerrado
  reserva text check (reserva in ('obligatoria','recomendada','no_acepta','no_hace_falta')),
  antelacion_dias int, canal text,
  google numeric, google_n int, guia text, veredicto text check (veredicto in ('QUEDA','DUDOSO','TRAMPA','CERRADO')),
  tanque boolean, fuente text, verificado date,
  top boolean default false, nota text,
  borrado timestamptz, editado_por text, editado timestamptz default now(),
  hotel jsonb,                 -- ficha del asesor de hoteles; solo en tipo 'hotel' (migración 2026-12-09_lugares_hotel)
  reco jsonb                   -- ficha de recomendación del día; solo en lugares recomendados (migración 2026-12-09_lugares_reco)
);

-- Plan del día: actividades y bloques.
create table plan (
  id uuid primary key default gen_random_uuid(),
  d int not null, h text not null, dur_min int,
  quien text not null default 'ambos' check (quien in ('osv','lau','ambos')),
  txt text not null, lugar_id text references lugares(id), lugar text,
  lat double precision, lng double precision,
  boleto_obligatorio boolean default false, reservado text, compra_antes date,
  alerta text, nota text,
  borrado timestamptz, editado_por text, editado timestamptz default now()
);

-- Comidas: un slot por día y momento. Solo los anclas se votan.
create table slots (
  id text primary key,                               -- ej. 'd03-cena'
  d int not null, momento text not null check (momento in ('desayuno','comida','aperitivo','cena')),
  h text, ancla boolean default false,
  estado text not null default 'abierto' check (estado in ('abierto','elegido','reservado','hecho')),
  elegido text references lugares(id),
  reserva_hora text, reserva_pax int, reserva_conf text, reserva_nombre text,
  decidido_por text, desbloqueo jsonb default '{}',   -- {"osv":true,"lau":true} para reabrir uno reservado
  editado_por text, editado timestamptz default now()
);

create table candidatas (
  slot_id text references slots(id) on delete cascade,
  lugar_id text references lugares(id),
  propuesta_por text, primary key (slot_id, lugar_id)
);

create table votos (
  slot_id text, lugar_id text, rol text check (rol in ('osv','lau')),
  valor text check (valor in ('si','veto')),
  creado timestamptz default now(),
  primary key (slot_id, lugar_id, rol),
  foreign key (slot_id, lugar_id) references candidatas(slot_id, lugar_id) on delete cascade
);

-- Reglas acordadas (propuesta hasta que la otra persona acepte).
create table acuerdos (
  id text primary key, texto text not null,
  osv boolean default false, lau boolean default false
);

-- Pagos: entran sin clasificar; se clasifican con un toque.
create table pagos (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  monto numeric not null, moneda text not null default 'EUR',
  monto_mxn numeric, comercio text, fuente text,     -- 'manual','gmail','macrodroid'
  monto_eur numeric, tc_eur numeric,               -- en euros con el tipo de cambio del día en que se registró (C2)
  pagado_por text check (pagado_por in ('osv','lau')),
  reparto text check (reparto in ('mitad','osv','lau')),   -- null = sin clasificar
  ciudad text, plan_id uuid, slot_id text, previo boolean default false, nota text,
  bruto jsonb, huella text unique,                  -- evita duplicados del mismo aviso
  borrado timestamptz, editado_por text, editado timestamptz default now()
);

create table presupuesto (
  id int primary key default 1, total_eur numeric, moneda_liquidacion text default 'MXN'
);

create table posiciones (
  rol text primary key check (rol in ('osv','lau')),
  lat double precision, lng double precision, precision_m int, bateria int,
  etiqueta text, fuente text, t timestamptz default now()
);

create table tareas (
  id uuid primary key default gen_random_uuid(),
  txt text not null, dueno text check (dueno in ('osv','lau','ambos')),
  fecha date, hecho boolean default false, regla text, origen text default 'manual',
  borrado timestamptz, editado_por text, editado timestamptz default now()
);

create table sugerencias (
  id uuid primary key default gen_random_uuid(),
  txt text not null, origen text default 'asistente',
  estado text default 'nueva' check (estado in ('nueva','tarea','descartada')),
  creado timestamptz default now()
);

create table perfil (
  rol text primary key check (rol in ('osv','lau')),
  respuestas jsonb default '{}', listo boolean default false, editado timestamptz default now()
);

-- Bitácora: quién cambió qué y cuándo.
create table bitacora (
  id bigserial primary key, tabla text, fila text, accion text,
  quien text, antes jsonb, despues jsonb, t timestamptz default now()
);

create or replace function registrar() returns trigger
language plpgsql security definer set search_path = public as $$
declare q text := coalesce(mi_rol(), current_user);
begin
  insert into bitacora(tabla, fila, accion, quien, antes, despues)
  values (tg_table_name,
          coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'rol', to_jsonb(new)->>'slot_id'),
          tg_op, q,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

-- Lo reservado no se mueve salvo que los dos lo desbloqueen.
create or replace function candado_slot() returns trigger language plpgsql as $$
begin
  if old.estado = 'reservado' and (new.elegido is distinct from old.elegido or new.estado = 'abierto')
     and not (coalesce((new.desbloqueo->>'osv')::boolean,false) and coalesce((new.desbloqueo->>'lau')::boolean,false)) then
    raise exception 'Reservado: hace falta que los dos lo desbloqueen';
  end if;
  if new.estado = 'abierto' then new.desbloqueo := '{}'; end if;
  return new;
end $$;
create trigger t_candado before update on slots for each row execute function candado_slot();

do $$ declare t text; begin
  foreach t in array array['hoteles','traslados','lugares','plan','slots','candidatas','votos','acuerdos','pagos','presupuesto','tareas','sugerencias','perfil'] loop
    execute format('create trigger t_bit_%1$s after insert or update or delete on %1$s for each row execute function registrar()', t);
  end loop;
end $$;
-- 'editado' en BEFORE para que quede en la fila.
create or replace function sello() returns trigger language plpgsql security definer set search_path = public as $$
begin new.editado_por := coalesce(mi_rol(), new.editado_por, current_user); new.editado := now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['hoteles','traslados','lugares','plan','slots','pagos','tareas'] loop
    execute format('create trigger t_sello_%1$s before insert or update on %1$s for each row execute function sello()', t);
  end loop;
end $$;

-- Un voto solo puede ser del rol propio.
create or replace function voto_propio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if mi_rol() is not null and new.rol <> mi_rol() then raise exception 'Solo puedes votar por ti'; end if;
  return new;
end $$;
create trigger t_voto_propio before insert or update on votos for each row execute function voto_propio();

-- RLS
do $$ declare t text; begin
  foreach t in array array['miembros','hoteles','traslados','lugares','plan','slots','candidatas','votos','acuerdos','pagos','presupuesto','posiciones','tareas','sugerencias','perfil','bitacora'] loop
    execute format('alter table %I enable row level security', t);
    if t = 'miembros' then
      execute 'create policy leer on miembros for select using (es_miembro())';
    elsif t = 'bitacora' then
      execute 'create policy leer on bitacora for select using (es_miembro())';
    else
      execute format('create policy todo on %I for all using (es_miembro()) with check (es_miembro())', t);
    end if;
  end loop;
end $$;
-- Nada se borra de verdad desde la app: solo borrado suave.
revoke delete on hoteles, traslados, lugares, plan, pagos, tareas from authenticated;

-- Tiempo real
alter publication supabase_realtime add table plan, slots, candidatas, votos, pagos, posiciones, tareas, sugerencias, lugares, hoteles, traslados, acuerdos, perfil;

insert into presupuesto(id) values (1);
insert into acuerdos(id, texto) values
 ('veto','Un ✕ de cualquiera descarta la candidata para esa comida.'),
 ('elige','Si los dos dan ♥ a una sola, queda elegida.'),
 ('empate','Empate: decide por turno quien no decidió el último empate. Queda registrado.'),
 ('candado','Lo reservado solo se reabre si los dos lo desbloquean.'),
 ('anclas','Solo una comida ancla por día se vota y se reserva; las demás son respaldo.');

-- 8-dic: de dónde vino cada fila (correo, ticket, asistente, manual)
alter table hoteles add column if not exists origen text default 'manual';
alter table traslados add column if not exists origen text default 'manual';
alter table plan add column if not exists origen text default 'manual';

-- 9-dic: vigía de entorno (supabase/functions/vigia). Avisos que cruzan el plan: ciudad y día, o una línea, calle o tren que usan.
-- Solo escribe la función con la llave de servicio. Cada fila trae su fuente (URL) y la hora en que se revisó.
create table entorno (
  id text primary key,                                   -- huella estable: lector + id externo (+ día)
  tipo text not null check (tipo in ('transporte','clima','huelga','tren','seguridad','noticia')),
  ciudad text, d int,                                    -- d = día de mayo (3..18) o null
  desde timestamptz, hasta timestamptz,
  titulo jsonb not null, accion jsonb not null,          -- {"en":"…","es":"…"}
  para text not null default 'ambos' check (para in ('ambos','osv')),   -- seguridad siempre 'osv'
  severidad text not null default 'info' check (severidad in ('info','ambar','rojo')),
  fuente text not null,                                  -- URL de donde salió; sin fuente no hay aviso
  revisado timestamptz not null,                         -- última vez que el vigía lo comprobó
  afecta jsonb default '[]',                             -- ids de plan o traslados que cruza
  bruto jsonb,                                           -- dato original; trae {"oficial":false} si la fuente no es oficial
  borrado timestamptz                                    -- ya no aparece en la fuente (se deja la fila para que el cliente la quite)
);
create index entorno_d on entorno (d) where borrado is null;
alter table entorno enable row level security;
-- Solo lectura para miembros; lau no ve lo marcado para osv. Sin políticas de escritura: solo la llave de servicio escribe.
-- Las filas con `borrado` siguen visibles a propósito: así el tiempo real avisa al cliente de que debe quitarlas.
create policy leer on entorno for select using (es_miembro() and (para = 'ambos' or mi_rol() = 'osv'));
revoke insert, update, delete on entorno from authenticated, anon;
alter publication supabase_realtime add table entorno;

-- Trenes de los traslados que el vigía consulta (el día del viaje). Se llena desde traslados con medio de tren.
create table trenes_vigilados (
  traslado_id uuid primary key references traslados(id) on delete cascade,
  numero text,                                           -- número del tren; null = no se pudo leer del boleto
  d int not null, de text, a text,
  operador text not null default 'Trenitalia'            -- 'Trenitalia', 'Italo' o 'EAV'
);
alter table trenes_vigilados enable row level security;
create policy leer on trenes_vigilados for select using (es_miembro());
revoke insert, update, delete on trenes_vigilados from authenticated, anon;

-- Cron (activar a mano en el SQL editor tras desplegar la función y guardar la llave en Vault):
--   create extension if not exists pg_cron; create extension if not exists pg_net;
--   select cron.schedule('vigia-10min', '*/10 * * * *', $$
--     select net.http_post(
--       url := 'https://<PROYECTO>.supabase.co/functions/v1/vigia?lectores=roma,meteoalarm,trenes',
--       headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
--       timeout_milliseconds := 25000) $$);
--   -- Los lectores con agente (noticias y páginas de RFI/Trenitalia) gastan tokens: una vez por hora.
--   select cron.schedule('vigia-agente-hora', '5 * * * *', $$
--     select net.http_post(
--       url := 'https://<PROYECTO>.supabase.co/functions/v1/vigia?lectores=noticias,paginas',
--       headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
--       timeout_milliseconds := 60000) $$);

-- Ficha de Google Places (función lugares, 9-dic): lo que muestra la tarjeta.
alter table lugares add column if not exists precio_nivel text, add column if not exists web text, add column if not exists tel text,
  add column if not exists maps_url text, add column if not exists reservable boolean, add column if not exists foto_url text, add column if not exists foto_credito text;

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

-- ===== Privacidad (9-dic, auditoría de QA) =====
-- 1. Cada quien escribe solo SU perfil y SU posición (como los votos). La llave de servicio (ingest, OwnTracks) no tiene rol y pasa.
create or replace function fila_propia() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if mi_rol() is not null and coalesce(new.rol, old.rol) <> mi_rol() then raise exception 'Solo puedes cambiar lo tuyo'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists t_perfil_propio on perfil;
create trigger t_perfil_propio before insert or update or delete on perfil for each row execute function fila_propia();
drop trigger if exists t_posicion_propia on posiciones;
create trigger t_posicion_propia before insert or update or delete on posiciones for each row execute function fila_propia();

-- 2. Apagar «Mi ubicación» borra de verdad la posición guardada.
create or replace function borra_posicion_si_apaga() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce((new.respuestas->'conecta'->>'ubicacion')::boolean, false) = false then delete from posiciones where rol = new.rol; end if;
  return new;
end $$;
drop trigger if exists t_ubicacion_apagada on perfil;
create trigger t_ubicacion_apagada after insert or update on perfil for each row execute function borra_posicion_si_apaga();

-- 3. «Se borra sola a las 2 horas»: nadie la lee después de 2 h, y un cron la borra cada 5 min.
drop policy if exists todo on posiciones;
create policy leer on posiciones for select using (es_miembro() and t > now() - interval '2 hours');
create policy escribir on posiciones for insert with check (es_miembro());
create policy cambiar on posiciones for update using (es_miembro()) with check (es_miembro());
create policy borrar on posiciones for delete using (es_miembro());
create extension if not exists pg_cron;
select cron.schedule('borrar-posiciones-2h', '*/5 * * * *', $$delete from public.posiciones where t < now() - interval '2 hours'$$);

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

-- ===== Arreglos de privacidad de la revisión de Codex (9-dic) =====
-- 1. El token de ingesta del otro no se puede leer: lectura por columnas, y el propio por función.
revoke select on miembros from anon, authenticated;
grant select (email, rol, nombre, user_id, creado) on miembros to authenticated;
create or replace function mi_token() returns text language sql stable security definer set search_path = public as
$$ select token_ingesta from miembros where user_id = auth.uid() $$;
grant execute on function mi_token() to authenticated;

-- 2. La bitácora no revela votos (rompía el voto ciego).
drop policy if exists leer on bitacora;
create policy leer on bitacora for select using (es_miembro() and tabla <> 'votos');

-- 3. Propiedad en UPDATE: se revisa la fila ORIGINAL y la nueva (no se puede «adueñar» la del otro).
create or replace function fila_propia() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if mi_rol() is not null then
    if tg_op in ('UPDATE','DELETE') and old.rol <> mi_rol() then raise exception 'Solo puedes cambiar lo tuyo'; end if;
    if tg_op in ('INSERT','UPDATE') and new.rol <> mi_rol() then raise exception 'Solo puedes cambiar lo tuyo'; end if;
  end if;
  return coalesce(new, old);
end $$;
create or replace function voto_propio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if mi_rol() is not null then
    if tg_op = 'UPDATE' and old.rol <> mi_rol() then raise exception 'Solo puedes votar por ti'; end if;
    if new.rol <> mi_rol() then raise exception 'Solo puedes votar por ti'; end if;
  end if;
  return new;
end $$;

-- 4. Con «Mi ubicación» apagado no se guarda NINGUNA posición (tampoco desde OwnTracks/ingest),
--    y la hora nunca queda en el futuro (no alarga la visibilidad de 2 h).
create or replace function posicion_permitida() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select (respuestas->'conecta'->>'ubicacion')::boolean from perfil where rol = new.rol), false) then return null; end if;
  new.t := least(coalesce(new.t, now()), now());
  return new;
end $$;
drop trigger if exists t_posicion_permitida on posiciones;
create trigger t_posicion_permitida before insert or update on posiciones for each row execute function posicion_permitida();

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
do $$ begin alter publication supabase_realtime drop table miembros; exception when others then null; end $$;

-- ===== Ola 1 (9-dic-2026): columnas de supabase/migraciones/2026-12-09_ola1_*.sql =====
-- 2026-12-09_ola1_dia.sql
alter table public.plan add column if not exists costo_eur numeric(10,2);
alter table public.plan add column if not exists enlace text;
alter table public.plan add column if not exists llega_h text;
alter table public.plan add column if not exists llega_quien text;
alter table public.plan drop constraint if exists plan_costo_eur_check;
alter table public.plan add constraint plan_costo_eur_check check (costo_eur is null or (costo_eur >= 0 and costo_eur <= 100000));
alter table public.plan drop constraint if exists plan_enlace_check;
alter table public.plan add constraint plan_enlace_check check (enlace is null or (enlace ~ '^https://' and length(enlace) <= 2000));
alter table public.plan drop constraint if exists plan_llega_h_check;
alter table public.plan add constraint plan_llega_h_check check (llega_h is null or llega_h ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.plan drop constraint if exists plan_llega_quien_check;
alter table public.plan add constraint plan_llega_quien_check check (llega_quien is null or llega_quien in ('osv','lau'));
comment on column public.plan.costo_eur is 'Costo estimado en euros (opcional). No es un pago: los pagos viven en public.pagos.';
comment on column public.plan.enlace is 'Enlace oficial de compra o reserva (solo https).';
comment on column public.plan.llega_h is 'Llegada estimada «HH:MM» de quien avisó que va tarde; la hora acordada sigue en h.';
comment on column public.plan.llega_quien is 'Quién avisó el retraso: osv o lau.';
-- 2026-12-10_plan_reservado_d.sql
alter table public.plan add column if not exists reservado_d smallint;
alter table public.plan drop constraint if exists plan_reservado_d_check;
alter table public.plan add constraint plan_reservado_d_check check (reservado_d is null or (reservado_d >= 1 and reservado_d <= 31));
comment on column public.plan.reservado_d is 'Día del viaje para el que se hizo la reserva, solo cuando la actividad se movió de día; null = el mismo día de la actividad.';
-- 2026-12-09_ola1_gastos.sql
alter table public.pagos add column if not exists categoria text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pagos_categoria_valida') then
    alter table public.pagos add constraint pagos_categoria_valida check (categoria is null or categoria in ('comida','hospedaje','transporte','entradas','compras','otro'));
  end if;
end $$;
-- 2026-12-09_ola1_integridad.sql
-- (r9 base) El esquema private lo crea 2026-12-09_endurecer.sql, que va DESPUÉS: sin esta línea schema.sql falla en una base vacía.
create schema if not exists private;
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
-- 2026-12-09_ola1_pendientes.sql
alter table hoteles add column if not exists cancela_hasta date;
alter table hoteles add column if not exists habitaciones int check (habitaciones is null or habitaciones between 1 and 9);
alter table hoteles add column if not exists huespedes int check (huespedes is null or huespedes between 1 and 20);
alter table hoteles add column if not exists telefono text;
alter table hoteles add column if not exists enlace text;
alter table traslados add column if not exists estacion_sale text;
alter table traslados add column if not exists estacion_llega text;
alter table traslados add column if not exists numero_servicio text;
alter table traslados add column if not exists pagado boolean default false;

-- 2026-12-10_r9_i_reservas_docs.sql
alter table public.plan add column if not exists cancelada boolean not null default false;
comment on column public.plan.cancelada is 'La reserva de esta actividad se canceló. El código y el pago registrados no se borran: son datos aparte.';
alter table public.plan add column if not exists sin_boleto boolean not null default false;
comment on column public.plan.sin_boleto is 'La persona dijo que esta actividad no requiere boleto, aunque la sede oficial venda entradas. Saca la actividad de Reservas y de los avisos de boleto.';
