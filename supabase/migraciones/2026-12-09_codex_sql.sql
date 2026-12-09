-- Hallazgos A1, A2, A3, A4 y M1 de Codex, ronda 2 parte A (docs/revisiones/2026-12-09_codex_codigo_ronda2_parteA.md).
-- 9-dic-2026. Despliegue solo con OK del organizador. Validado en Supabase local (Docker) con supabase/tests/database 01–11.
--
-- Orden: schema.sql  →  2026-12-09_endurecer.sql  →  ESTE archivo.  Usa su esquema `private` y sus políticas `to authenticated`.
-- 2026-12-09_funciones_codex.sql puede ir antes o después de este.
-- Una sola transacción (un begin, un commit; el bloque «[cierre A1]» va dentro) e idempotente: se puede correr dos veces;
-- si algo falla, no queda nada a medias.
--
-- Qué hace, por hallazgo:
--  M1  es_miembro y mi_rol pasan a depender de auth.uid() vinculado (no del correo del JWT). El vínculo se hace con
--      public.vincular_miembro(): exige correo confirmado en auth.users y no pisa un vínculo ya hecho. Auxiliares nuevos en
--      `private` con search_path = '' y sin EXECUTE para PUBLIC; los de políticas ya no reciben el rol a consultar.
--  A1  Credenciales por persona y por integración (calendario, posicion, pagos, reservas, compartir, agente) en
--      private.credenciales, solo su hash sha256, revocables. emitir (rota la anterior), revocar, listar y verificar.
--      El token único heredado (miembros.token_ingesta) se anula y mi_token() desaparece: falla cerrado hasta que
--      ingest y agente usen verificar_credencial (ver la sección final).
--  A2  El cliente ya no escribe slots, acuerdos ni aprobaciones; tampoco borra candidatas. Aprobaciones por
--      (objeto, rol, ronda) en public.aprobaciones. elegir_slot / reabrir_slot / reservar_slot / aprobar_acuerdo
--      bloquean la fila (select … for update) y comprueban reglas aceptadas por los dos, los dos envíos, veto y turno.
--      Los votos del otro se leen solo si constan los dos envíos de ESA ronda (ya no basta con que el slot se cierre).
--  A3  Votos y envíos llevan ronda (parte de la clave). Identidad del voto inmutable, valor not null. Votar, cambiar,
--      borrar y enviar toman el mismo bloqueo (la fila del slot, que cubre slot, rol y ronda). Reabrir abre ronda nueva.
--      Marcas de envío sin voto que las respalde, o de slots abiertos anteriores a esta migración, se quitan.
--  A4  Apagar ubicación, borrar el perfil y escribir posición toman el mismo bloqueo por rol (advisory lock).
--      Leer exige consentimiento vigente. capturada_en ≠ recibida_en; se descartan capturas caducadas (> 2 h),
--      del futuro (> 5 min) y las que no son posteriores a la guardada. `t` queda como alias de capturada_en.
--
-- Revisión de Codex (docs/revisiones/2026-12-09_codex_verifica_sql_modulos.md §1, A1–A4 en PARCIAL). Regla aplicada:
-- toda operación toma el candado PRIMERO y lee el estado (revocación, veto, ronda, consentimiento) DESPUÉS, bajo ese
-- candado; todo INSERT de voto o envío valida la ronda vigente bajo el candado (no la reescribe). Carreras reales con dos
-- sesiones en supabase/tests/database/08_carreras_codex_sql.sql.
--  A1  verificar_credencial bloquea la fila de la credencial (revocar espera a la operación verificada y viceversa);
--      ingresar_posicion verifica y escribe en una sola transacción.
--  A2  Decidir exige la propia papeleta enviada; el veto cuenta solo desde papeletas enviadas (un borrador ni cuenta ni
--      se revela). Reabrir siempre pide las dos firmas. aprobar_acuerdo firma la versión que se leyó (p_version).
--  A3  Voto o envío de otra ronda: se rechaza. Las marcas de envío previas en slots abiertos no se pueden acreditar: fuera.
--  A4  Sobre una posición existente, la escritura no espera el bloqueo por rol con la fila tomada (cede y pide reintento).
--      Sin hora de captura no se guarda; tampoco una captura anterior a (re)activar la ubicación.
--  M1  Los auxiliares de políticas devuelven falso/nulo a quien no es miembro.
--  A2 (P2 de Codex, turno)  slots.decidido_en lo pone elegir_slot (y reabrir lo borra); turno_empate decide quien NO decidió el
--      último empate por decidido_en, igual que turnoEmpate() de web/reglas.js (supabase/tests/turno_empate_js_sql/).
--  [cierre A1] /pago y /reserva también verifican y escriben en una transacción: ingresar_pago_verificado e
--      ingresar_reservas_verificado (al final, antes del commit); la firma vieja public.ingresar_pago(text, jsonb) se retira.
begin;

-- ===== 0. Requisito: endurecer ya corrió =====
do $$ begin
  if to_regnamespace('private') is null or to_regprocedure('private.mi_rol()') is null
     or to_regprocedure('private.registrar()') is null then
    raise exception 'Primero hay que correr 2026-12-09_endurecer.sql';
  end if;
end $$;

-- ===== M1. Identidad: auth.uid() vinculado =====
-- Bloqueo transaccional por clave de texto (todas las serializaciones de abajo pasan por aquí o por una fila).
create or replace function private.bloquear(p_clave text) returns void
language sql volatile set search_path = '' as $$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_clave, 0))
$$;

-- Miembro = su user_id coincide con el del JWT. El correo del JWT ya no basta (una cuenta sin confirmar con ese correo no entra).
create or replace function private.es_miembro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros where user_id = (select auth.uid()))
$$;
create or replace function private.mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select rol from public.miembros where user_id = (select auth.uid())
$$;

-- Quien ya entró con su correo confirmado queda vinculado ahora (lo hace el administrador al correr esto).
update public.miembros m set user_id = u.id
  from auth.users u
 where m.user_id is null and lower(u.email) = lower(m.email) and u.email_confirmed_at is not null
   and not exists (select 1 from public.miembros x where x.user_id = u.id);

-- Primer login: la app llama a esto una vez. Correo confirmado, miembro existente y sin vínculo a otra cuenta.
create or replace function public.vincular_miembro() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; v_conf timestamptz; v_rol text; v_actual uuid;
begin
  if v_uid is null then raise exception 'Hace falta iniciar sesión' using errcode = '42501'; end if;
  select u.email, u.email_confirmed_at into v_email, v_conf from auth.users u where u.id = v_uid;
  if v_email is null or v_conf is null then raise exception 'Correo sin confirmar' using errcode = '42501'; end if;
  select m.rol, m.user_id into v_rol, v_actual from public.miembros m where lower(m.email) = lower(v_email) for update;
  if not found then raise exception 'Este correo no es miembro' using errcode = '42501'; end if;
  if v_actual is null then
    update public.miembros set user_id = v_uid where lower(email) = lower(v_email);
  elsif v_actual <> v_uid then
    raise exception 'Este miembro ya está vinculado a otra cuenta' using errcode = '42501';
  end if;
  return v_rol;
end $$;

-- ===== A1. Credenciales con alcance =====
create table if not exists private.credenciales (
  id uuid primary key default gen_random_uuid(),
  rol text not null check (rol in ('osv','lau')),
  alcance text not null check (alcance in ('calendario','posicion','pagos','reservas','compartir','agente')),
  nombre text check (length(nombre) <= 60),          -- etiqueta para la pantalla («Google Calendar», «OwnTracks»)
  hash bytea not null unique check (length(hash) = 32), -- sha256 del secreto; el secreto no se guarda
  pista text,                                         -- últimos 4 caracteres, para reconocerla
  creada timestamptz not null default now(),
  usada timestamptz, caduca timestamptz, revocada timestamptz
);
create unique index if not exists credenciales_una_activa on private.credenciales (rol, alcance) where revocada is null;
alter table private.credenciales enable row level security;   -- sin políticas: solo las funciones de abajo la tocan
revoke all on private.credenciales from public, anon, authenticated;

-- El token heredado autorizaba todo con un solo secreto (calendario incluido). Se anula: falla cerrado.
update public.miembros set token_ingesta = null where token_ingesta is not null;
alter table public.miembros alter column token_ingesta drop default;
comment on column public.miembros.token_ingesta is
  'Obsoleto desde 2026-12-09 (hallazgo A1). Siempre null. Se borra cuando ingest y agente usen verificar_credencial.';
drop function if exists public.mi_token();

-- Emite (y rota) la credencial de una integración. Devuelve el secreto UNA vez; después solo se ve la pista.
create or replace function public.emitir_credencial(p_alcance text, p_nombre text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_sec text;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  if p_alcance is null or p_alcance not in ('calendario','posicion','pagos','reservas','compartir','agente') then
    raise exception 'Alcance no válido';
  end if;
  perform private.bloquear('insieme:credencial:' || v_rol || ':' || p_alcance);
  update private.credenciales set revocada = now() where rol = v_rol and alcance = p_alcance and revocada is null;
  v_sec := 'ins_' || p_alcance || '_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into private.credenciales (rol, alcance, nombre, hash, pista)
    values (v_rol, p_alcance, left(nullif(btrim(p_nombre), ''), 60), sha256(convert_to(v_sec, 'UTF8')), right(v_sec, 4));
  return v_sec;
end $$;

create or replace function public.revocar_credencial(p_alcance text default null) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); n integer;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  update private.credenciales set revocada = now()
   where rol = v_rol and revocada is null and (p_alcance is null or alcance = p_alcance);
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.mis_credenciales()
returns table (alcance text, nombre text, pista text, creada timestamptz, usada timestamptz, revocada timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.alcance, c.nombre, c.pista, c.creada, c.usada, c.revocada
    from private.credenciales c where c.rol = private.mi_rol() order by c.creada desc
$$;

-- Solo el servidor (llave de servicio). Devuelve el rol si el secreto vale PARA ESE alcance; null en cualquier otro caso.
create or replace function public.verificar_credencial(p_secreto text, p_alcance text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_rol text; v_usada timestamptz;
begin
  if p_secreto is null or p_alcance is null or length(p_secreto) not between 20 and 200 then return null; end if;
  -- La fila queda bloqueada hasta el fin de la transacción: una revocación en curso se espera y se relee (no se devuelve
  -- el rol leído antes), y revocar espera a que termine la operación ya verificada (ver ingresar_posicion).
  select c.id, c.rol, c.usada into v_id, v_rol, v_usada
    from private.credenciales c
   where c.hash = sha256(convert_to(p_secreto, 'UTF8')) and c.alcance = p_alcance and c.revocada is null
     and (c.caduca is null or c.caduca > now())
     and exists (select 1 from public.miembros m where m.rol = c.rol)
     for no key update of c;
  if v_id is null then return null; end if;
  if v_usada is null or v_usada < now() - interval '10 minutes' then
    update private.credenciales set usada = now() where id = v_id;
  end if;
  return v_rol;
end $$;

-- ===== A2/A3. Rondas, aprobaciones y votos =====
alter table public.slots add column if not exists ronda integer not null default 1;
alter table public.slots add column if not exists decidido_en timestamptz;   -- cuándo se decidió (lo pone elegir_slot; turno de empate)
alter table public.acuerdos add column if not exists version integer not null default 1;
alter table public.votos add column if not exists ronda integer not null default 1;
alter table public.votos_enviados add column if not exists ronda integer not null default 1;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'slots_ronda_positiva' and conrelid = 'public.slots'::regclass) then
    alter table public.slots add constraint slots_ronda_positiva check (ronda >= 1);
  end if;
end $$;

-- A3: un voto sin valor no es un voto (antes contaba para «haber votado»).
delete from public.votos where valor is null;
alter table public.votos alter column valor set not null;

-- A3: marcas de envío no acreditadas. schema.sql:520 marcó como enviado a todo el que ya votaba, y la bitácora no registra
-- votos_enviados: una marca real y una sintética no se distinguen (ni por `t`, si el lote fue de una sola fila). Las
-- de slots abiertos anteriores a esta migración se quitan todas, una sola vez (la clave aún no tiene ronda); los votos
-- quedan y se reenvían. En lo ya decidido se conservan: ahí ya no congelan nada y antes todo era visible al cerrar.
do $$ begin
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.votos_enviados'::regclass and contype = 'p')
     is distinct from 'PRIMARY KEY (slot_id, rol, ronda)' then
    delete from public.votos_enviados e
     where not exists (select 1 from public.slots s where s.id = e.slot_id and s.estado <> 'abierto');
  end if;
end $$;
delete from public.votos_enviados e
 where not exists (select 1 from public.votos v where v.slot_id = e.slot_id and v.rol = e.rol and v.ronda = e.ronda);

-- La ronda entra en la clave: reabrir no borra la papeleta anterior, la deja cerrada.
do $$ begin
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.votos'::regclass and contype = 'p')
     is distinct from 'PRIMARY KEY (slot_id, lugar_id, rol, ronda)' then
    alter table public.votos drop constraint if exists votos_pkey;
    alter table public.votos add constraint votos_pkey primary key (slot_id, lugar_id, rol, ronda);
  end if;
  if (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.votos_enviados'::regclass and contype = 'p')
     is distinct from 'PRIMARY KEY (slot_id, rol, ronda)' then
    alter table public.votos_enviados drop constraint if exists votos_enviados_pkey;
    alter table public.votos_enviados add constraint votos_enviados_pkey primary key (slot_id, rol, ronda);
  end if;
end $$;

-- Aprobaciones bilaterales: (objeto, objeto_id, rol, ronda). 'acuerdo' → ronda = acuerdos.version; 'reabrir' → slots.ronda.
create table if not exists public.aprobaciones (
  objeto text not null check (objeto in ('acuerdo','reabrir')),
  objeto_id text not null,
  rol text not null check (rol in ('osv','lau')),
  ronda integer not null check (ronda >= 1),
  creado timestamptz not null default now(),
  primary key (objeto, objeto_id, rol, ronda)
);
alter table public.aprobaciones enable row level security;
revoke all on public.aprobaciones from public, anon, authenticated;
grant select on public.aprobaciones to authenticated;
grant all on public.aprobaciones to service_role;
drop policy if exists leer on public.aprobaciones;
create policy leer on public.aprobaciones for select to authenticated using ((select private.es_miembro()));

-- Aceptaciones previas: solo cuentan si la bitácora dice que la última vez que cambió esa columna lo hizo la persona dueña
-- (antes cualquiera de los dos podía marcar la del otro). Las demás vuelven a «sin aceptar».
insert into public.aprobaciones (objeto, objeto_id, rol, ronda)
select 'acuerdo', a.id, r.rol, a.version
  from public.acuerdos a cross join (values ('osv'), ('lau')) as r(rol)
 where (to_jsonb(a) ->> r.rol) = 'true'
   and (select b.quien from public.bitacora b
         where b.tabla = 'acuerdos' and b.fila = a.id and b.accion in ('INSERT', 'UPDATE')
           and (b.despues ->> r.rol) is distinct from (b.antes ->> r.rol)
         order by b.id desc limit 1) = r.rol
on conflict do nothing;

-- Las peticiones de reabrir escritas por el cliente no se pueden atribuir: se vuelven a pedir.
update public.slots set desbloqueo = '{}'::jsonb where desbloqueo is distinct from '{}'::jsonb;

-- ----- Auxiliares (private). Los de políticas no reciben el rol a consultar. -----
-- M1: cada auxiliar comprueba la membresía por su cuenta (tienen EXECUTE para authenticated y son security definer).
create or replace function private.ronda_slot(p_slot text) returns integer
language sql stable security definer set search_path = '' as $$
  select ronda from public.slots where id = p_slot and private.es_miembro()
$$;
-- Los dos enviaron en esa ronda (si yo no envié, es falso: no revela si el otro envió).
create or replace function private.ronda_revelada(p_slot text, p_ronda integer) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.es_miembro()
     and (select count(distinct rol) from public.votos_enviados where slot_id = p_slot and ronda = p_ronda) = 2
$$;
create or replace function private.yo_envie(p_slot text, p_ronda integer) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.votos_enviados
                  where slot_id = p_slot and ronda = p_ronda and rol = (select private.mi_rol()))
$$;
create or replace function private.ubicacion_consentida(p_rol text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.es_miembro()
     and coalesce((select p.respuestas -> 'conecta' ->> 'ubicacion' from public.perfil p where p.rol = p_rol), 'false') = 'true'
$$;
-- Cada acuerdo pedido, aceptado por los dos en su versión vigente.
create or replace function private.acuerdos_vigentes(p_ids text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from unnest(p_ids) as i(id)
     where (select count(distinct ap.rol) from public.acuerdos a
              join public.aprobaciones ap on ap.objeto = 'acuerdo' and ap.objeto_id = a.id and ap.ronda = a.version
             where a.id = i.id) < 2)
$$;
-- Turno de empate: decide quien NO decidió el último empate EN EL TIEMPO; sin historia, lau. Idéntico a turnoEmpate() de
-- web/reglas.js: el último es el de decidido_en más reciente (en milisegundos, como Date.parse); los que no tienen fecha
-- (anteriores a la columna) cuentan como más viejos y entre ellos se ordenan por el viaje (día, momento, id; id por unidad
-- de código, collate "C"). Comparación JS↔SQL sobre los mismos casos: supabase/tests/turno_empate_js_sql/.
create or replace function private.turno_empate() returns text
language sql stable security definer set search_path = '' as $$
  select case coalesce((select s.decidido_por from public.slots s
                where coalesce(s.decidido_por, '') <> ''
                order by date_trunc('milliseconds', s.decidido_en) desc nulls last, s.d desc,
                         array_position(array['desayuno','comida','aperitivo','cena'], s.momento) desc nulls last,
                         s.id collate "C" desc
                limit 1), '')
           when 'osv' then 'lau' when '' then 'lau' else 'osv' end
$$;
-- Resultado de una ronda: mismas reglas que resultado() de web/reglas.js.
create or replace function private.resultado_slot(p_slot text, p_ronda integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c text[]; vet text[]; vivas text[]; lo text[]; ll text[]; dob text[];
begin
  c := array(select lugar_id from public.candidatas where slot_id = p_slot);
  vet := array(select distinct lugar_id from public.votos
                where slot_id = p_slot and ronda = p_ronda and valor = 'veto' and lugar_id = any(c));
  vivas := array(select x from unnest(c) as x where not (x = any(vet)));
  lo := array(select distinct lugar_id from public.votos
               where slot_id = p_slot and ronda = p_ronda and rol = 'osv' and valor = 'si' and lugar_id = any(vivas));
  ll := array(select distinct lugar_id from public.votos
               where slot_id = p_slot and ronda = p_ronda and rol = 'lau' and valor = 'si' and lugar_id = any(vivas));
  dob := array(select x from unnest(lo) as x where x = any(ll) order by x);
  if cardinality(c) > 0 and cardinality(vivas) = 0 then return jsonb_build_object('tipo', 'ninguna'); end if;
  if cardinality(dob) = 1 then return jsonb_build_object('tipo', 'elegida', 'lugar_id', dob[1]); end if;
  if cardinality(dob) > 1 then return jsonb_build_object('tipo', 'empate', 'opciones', to_jsonb(dob)); end if;
  if cardinality(lo) > 0 and cardinality(ll) > 0 then
    return jsonb_build_object('tipo', 'empate', 'opciones',
      to_jsonb(array(select x from unnest(vivas) as x where x = any(lo) or x = any(ll) order by x)));
  end if;
  if cardinality(lo) > 0 or cardinality(ll) > 0 then return jsonb_build_object('tipo', 'esperando'); end if;
  return jsonb_build_object('tipo', 'sin_votos');
end $$;

-- ----- Triggers -----
-- Votos: identidad inmutable, ronda validada contra la vigente, y todo cambio de un miembro bajo el bloqueo de la fila del slot.
create or replace function private.voto_guardia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_slot text; v_quien text; v_estado text; v_ronda integer; v_existe boolean;
begin
  if tg_op = 'UPDATE' and (new.slot_id, new.lugar_id, new.rol, new.ronda)
                           is distinct from (old.slot_id, old.lugar_id, old.rol, old.ronda) then
    raise exception 'La identidad de un voto no cambia';
  end if;
  if tg_op = 'DELETE' then v_slot := old.slot_id; v_quien := old.rol; else v_slot := new.slot_id; v_quien := new.rol; end if;
  if v_rol is not null and v_quien is distinct from v_rol then raise exception 'Solo puedes votar por ti'; end if;
  select estado, ronda into v_estado, v_ronda from public.slots where id = v_slot for update;
  v_existe := found;
  if tg_op = 'INSERT' then
    if not v_existe then raise exception 'No existe ese slot'; end if;
    -- La ronda la manda el cliente (la que leyó) y se valida bajo el bloqueo: un voto atrasado no cae en la ronda nueva.
    if new.ronda is distinct from v_ronda then raise exception 'Ese voto es de una ronda cerrada'; end if;
    new.creado := now();
  end if;
  if v_rol is null then return coalesce(new, old); end if;   -- servidor o administrador (p. ej. borrado en cascada)
  if not v_existe then raise exception 'No existe ese slot'; end if;
  if tg_op <> 'INSERT' and old.ronda <> v_ronda then raise exception 'Ese voto es de una ronda cerrada'; end if;
  if v_estado <> 'abierto' then raise exception 'La votación de este slot está cerrada'; end if;
  if exists (select 1 from public.votos_enviados e where e.slot_id = v_slot and e.rol = v_quien and e.ronda = v_ronda) then
    raise exception 'Tu voto de este lugar ya se envió';
  end if;
  return coalesce(new, old);
end $$;

-- Enviar: mismo bloqueo; la ronda del envío debe ser la vigente; exige voto propio en ESA ronda.
create or replace function private.envio_guardia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_estado text; v_ronda integer;
begin
  select estado, ronda into v_estado, v_ronda from public.slots where id = new.slot_id for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if new.ronda is distinct from v_ronda then raise exception 'Ese envío es de una ronda cerrada'; end if;
  new.t := now();
  if v_rol is not null and v_estado <> 'abierto' then raise exception 'La votación de este slot está cerrada'; end if;
  if not exists (select 1 from public.votos where slot_id = new.slot_id and rol = new.rol and ronda = v_ronda) then
    raise exception 'Vota al menos una opción antes de enviar';
  end if;
  return new;
end $$;

-- Proponer candidata: solo en un slot abierto; quien propone lo fija el servidor.
create or replace function private.candidata_guardia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_estado text;
begin
  if v_rol is null then return new; end if;
  select estado into v_estado from public.slots where id = new.slot_id for update;
  if v_estado is distinct from 'abierto' then raise exception 'La votación de este slot está cerrada'; end if;
  new.propuesta_por := v_rol;
  return new;
end $$;

-- Candado a nivel de tabla (vale también para la llave de servicio): la ronda no retrocede, reabrir abre ronda nueva,
-- y lo reservado no cambia de lugar sin reabrir.
create or replace function private.slot_guardia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.aprobaciones where objeto = 'reabrir' and objeto_id = old.id;
    return old;
  end if;
  if new.ronda < old.ronda then raise exception 'La ronda de un slot no retrocede'; end if;
  if old.estado <> 'abierto' and new.estado = 'abierto' and new.ronda <= old.ronda then
    raise exception 'Para reabrir hace falta reabrir_slot (los dos)';
  end if;
  if old.estado = 'reservado' and new.estado <> 'abierto' and new.elegido is distinct from old.elegido then
    raise exception 'Reservado: hace falta que los dos lo desbloqueen';
  end if;
  return new;
end $$;

-- Acuerdos: osv y lau son un reflejo de las aprobaciones de la versión vigente; nadie los escribe a mano.
-- Cambiar el texto abre versión nueva (hay que volver a aceptar).
create or replace function private.acuerdo_derivado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := coalesce((select max(ronda) from public.aprobaciones where objeto = 'acuerdo' and objeto_id = new.id), 0) + 1;
  elsif new.texto is distinct from old.texto then
    new.version := old.version + 1;
  else
    new.version := old.version;
  end if;
  new.osv := exists (select 1 from public.aprobaciones
                      where objeto = 'acuerdo' and objeto_id = new.id and rol = 'osv' and ronda = new.version);
  new.lau := exists (select 1 from public.aprobaciones
                      where objeto = 'acuerdo' and objeto_id = new.id and rol = 'lau' and ronda = new.version);
  return new;
end $$;

drop trigger if exists t_voto_no_tras_enviar on public.votos;
drop trigger if exists t_voto_guardia on public.votos;
create trigger t_voto_guardia before insert or update or delete on public.votos
  for each row execute function private.voto_guardia();
drop trigger if exists t_enviar_exige_voto on public.votos_enviados;
drop trigger if exists t_envio_guardia on public.votos_enviados;
create trigger t_envio_guardia before insert on public.votos_enviados
  for each row execute function private.envio_guardia();
drop trigger if exists t_candidata_guardia on public.candidatas;
create trigger t_candidata_guardia before insert on public.candidatas
  for each row execute function private.candidata_guardia();
drop trigger if exists t_candado on public.slots;
create trigger t_candado before update or delete on public.slots
  for each row execute function private.slot_guardia();
drop trigger if exists t_acuerdo_derivado on public.acuerdos;
create trigger t_acuerdo_derivado before insert or update on public.acuerdos
  for each row execute function private.acuerdo_derivado();
-- Recalcular osv/lau desde las aprobaciones (solo donde difieren, para no llenar la bitácora).
update public.acuerdos a set version = a.version
 where a.osv is distinct from exists (select 1 from public.aprobaciones p
                                       where p.objeto = 'acuerdo' and p.objeto_id = a.id and p.rol = 'osv' and p.ronda = a.version)
    or a.lau is distinct from exists (select 1 from public.aprobaciones p
                                       where p.objeto = 'acuerdo' and p.objeto_id = a.id and p.rol = 'lau' and p.ronda = a.version);

-- ----- Operaciones bilaterales (RPC para la app) -----
-- Aceptar (o retirar) una regla. Solo la propia firma, y sobre la versión que se leyó (p_version): si el texto cambió
-- entre leer y firmar, no se firma lo que no se vio.
drop function if exists public.aprobar_acuerdo(text, boolean);
create or replace function public.aprobar_acuerdo(p_id text, p_version integer, p_acepto boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_version integer; v_osv boolean; v_lau boolean;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  select version into v_version from public.acuerdos where id = p_id for update;
  if not found then raise exception 'No existe ese acuerdo'; end if;
  if p_version is distinct from v_version then
    raise exception 'El acuerdo cambió: vuelve a leerlo (versión vigente %)', v_version using errcode = '40001';
  end if;
  if coalesce(p_acepto, false) then
    insert into public.aprobaciones (objeto, objeto_id, rol, ronda) values ('acuerdo', p_id, v_rol, v_version) on conflict do nothing;
  else
    delete from public.aprobaciones where objeto = 'acuerdo' and objeto_id = p_id and rol = v_rol and ronda = v_version;
  end if;
  update public.acuerdos set version = version where id = p_id returning osv, lau into v_osv, v_lau;  -- el trigger recalcula
  return jsonb_build_object('id', p_id, 'version', v_version, 'osv', v_osv, 'lau', v_lau);
end $$;

-- Decidir un slot. Todo se lee después del bloqueo de la fila. Siempre: la propia papeleta de la ronda enviada (así nada
-- del otro se ve antes de votar) y ningún veto en una papeleta ENVIADA de la ronda (un borrador no cuenta ni se revela).
-- Ancla, además: reglas aceptadas por los dos, los dos envíos y el lugar que da el voto (en empate, quien tiene el turno).
-- Respaldo (no ancla): basta una persona.
create or replace function public.elegir_slot(p_slot text, p_lugar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); s public.slots%rowtype; r jsonb; v_decide text;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if s.estado <> 'abierto' then raise exception 'Este slot ya está decidido: hay que reabrirlo entre los dos'; end if;
  if not exists (select 1 from public.candidatas where slot_id = p_slot and lugar_id = p_lugar) then
    raise exception 'Ese lugar no es candidata de este slot';
  end if;
  if coalesce(s.ancla, false) then
    perform 1 from public.acuerdos where id in ('veto', 'elige', 'empate') for share;  -- nadie retira su firma a la vez
    if not private.acuerdos_vigentes(array['veto', 'elige', 'empate']) then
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
  if coalesce(s.ancla, false) then
    if (select count(distinct rol) from public.votos_enviados where slot_id = p_slot and ronda = s.ronda) < 2 then
      raise exception 'Faltan los dos votos enviados';
    end if;
    r := private.resultado_slot(p_slot, s.ronda);
    if r ->> 'tipo' = 'elegida' then
      if r ->> 'lugar_id' <> p_lugar then raise exception 'El resultado del voto es otro lugar'; end if;
    elsif r ->> 'tipo' = 'empate' then
      perform private.bloquear('insieme:turno');   -- dos empates a la vez no le dan dos turnos a la misma persona
      if private.turno_empate() <> v_rol then raise exception 'Este empate lo decide el otro'; end if;
      if not ((r -> 'opciones') ? p_lugar) then raise exception 'Ese lugar no está entre los empatados'; end if;
      v_decide := v_rol;
    else
      raise exception 'El voto todavía no da un resultado';
    end if;
  end if;
  update public.slots set estado = 'elegido', elegido = p_lugar, decidido_por = v_decide, decidido_en = now(), desbloqueo = '{}'::jsonb
   where id = p_slot;
  return jsonb_build_object('slot', p_slot, 'elegido', p_lugar, 'decidido_por', v_decide, 'ronda', s.ronda);
end $$;

-- Pedir (o retirar) reabrir. Siempre hacen falta las dos firmas de la ronda vigente (también en un respaldo: si no, una
-- persona sola esquivaría el veto del otro abriendo ronda nueva).
-- Reabrir abre ronda nueva: la papeleta y los envíos anteriores quedan cerrados.
create or replace function public.reabrir_slot(p_slot text, p_quiero boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); s public.slots%rowtype; v_osv boolean; v_lau boolean;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if s.estado not in ('elegido', 'reservado') then raise exception 'Solo se reabre lo elegido o reservado'; end if;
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

-- Anotar la reserva de lo ya elegido (ejecuta la decisión, no la cambia): basta una persona.
create or replace function public.reservar_slot(p_slot text, p_hora text default null, p_pax integer default 2,
                                                p_conf text default null, p_nombre text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_estado text;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  if p_hora is not null and p_hora !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Hora no válida'; end if;
  if p_pax is not null and (p_pax < 1 or p_pax > 20) then raise exception 'Número de personas no válido'; end if;
  if length(p_conf) > 120 or length(p_nombre) > 120 then raise exception 'Texto demasiado largo'; end if;
  select estado into v_estado from public.slots where id = p_slot for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if v_estado not in ('elegido', 'reservado') then raise exception 'Solo se reserva lo elegido'; end if;
  update public.slots set estado = 'reservado', reserva_hora = p_hora, reserva_pax = coalesce(p_pax, 2),
         reserva_conf = nullif(btrim(p_conf), ''), reserva_nombre = nullif(btrim(p_nombre), '')
   where id = p_slot;
  return jsonb_build_object('slot', p_slot, 'estado', 'reservado');
end $$;

-- ----- Políticas y permisos (convención de endurecer: to authenticated y (select …)) -----
-- Slots y acuerdos: solo lectura para la app; se cambian con las RPC de arriba.
drop policy if exists todo on public.slots;
drop policy if exists leer on public.slots;
create policy leer on public.slots for select to authenticated using ((select private.es_miembro()));
revoke insert, update, delete on public.slots from authenticated;

drop policy if exists todo on public.acuerdos;
drop policy if exists leer on public.acuerdos;
create policy leer on public.acuerdos for select to authenticated using ((select private.es_miembro()));
revoke insert, update, delete on public.acuerdos from authenticated;

-- Candidatas: leer y proponer; ni cambiar ni borrar.
drop policy if exists todo on public.candidatas;
drop policy if exists leer on public.candidatas;
drop policy if exists proponer on public.candidatas;
create policy leer on public.candidatas for select to authenticated using ((select private.es_miembro()));
create policy proponer on public.candidatas for insert to authenticated with check ((select private.es_miembro()));
revoke update, delete on public.candidatas from authenticated;

-- Votos: lo propio siempre; lo del otro solo si los dos enviaron en esa ronda. Solo se toca la ronda vigente.
drop policy if exists leer_sellado on public.votos;
drop policy if exists escribir_voto on public.votos;
drop policy if exists cambiar_voto on public.votos;
drop policy if exists borrar_voto on public.votos;
create policy leer_sellado on public.votos for select to authenticated using (
  (select private.es_miembro()) and (rol = (select private.mi_rol()) or private.ronda_revelada(slot_id, ronda)));
create policy escribir_voto on public.votos for insert to authenticated with check (
  (select private.es_miembro()) and rol = (select private.mi_rol()));
create policy cambiar_voto on public.votos for update to authenticated
  using ((select private.es_miembro()) and rol = (select private.mi_rol()) and ronda = private.ronda_slot(slot_id))
  with check ((select private.es_miembro()) and rol = (select private.mi_rol()));
create policy borrar_voto on public.votos for delete to authenticated using (
  (select private.es_miembro()) and rol = (select private.mi_rol()) and ronda = private.ronda_slot(slot_id));

-- Marca de envío del otro: solo si yo ya envié en esa ronda.
drop policy if exists leer on public.votos_enviados;
drop policy if exists enviar on public.votos_enviados;
create policy leer on public.votos_enviados for select to authenticated using (
  (select private.es_miembro()) and (rol = (select private.mi_rol()) or private.yo_envie(slot_id, ronda)));
create policy enviar on public.votos_enviados for insert to authenticated with check (
  (select private.es_miembro()) and rol = (select private.mi_rol()));

-- Las funciones de endurecer que estos cambios dejan sin uso (sin CASCADE: si algo aún depende, falla todo).
drop function if exists private.voto_no_tras_enviar();
drop function if exists private.enviar_exige_voto();
drop function if exists private.candado_slot();
drop function if exists private.voto_enviado(text, text);
drop function if exists private.slot_abierto(text);

-- ===== A4. Ubicación =====
alter table public.posiciones add column if not exists capturada_en timestamptz;
alter table public.posiciones add column if not exists recibida_en timestamptz;
alter table public.posiciones disable trigger t_posicion_permitida;   -- el relleno no debe pasar por el filtro
update public.posiciones set capturada_en = coalesce(capturada_en, t, now()), recibida_en = coalesce(recibida_en, t, now())
 where capturada_en is null or recibida_en is null;
alter table public.posiciones enable trigger t_posicion_permitida;
alter table public.posiciones alter column capturada_en set not null;
alter table public.posiciones alter column recibida_en set not null;
alter table public.posiciones alter column recibida_en set default now();
alter table public.posiciones alter column t drop default;   -- sin hora de captura no hay posición (antes valía now())
comment on column public.posiciones.t is 'Alias de capturada_en (la app y el cron la usan). La pone el trigger.';

-- Desde cuándo está encendida la ubicación de cada rol: una captura anterior a (re)activar no entra.
create table if not exists private.ubicacion_desde (rol text primary key check (rol in ('osv','lau')), desde timestamptz not null);
alter table private.ubicacion_desde enable row level security;
revoke all on private.ubicacion_desde from public, anon, authenticated;
insert into private.ubicacion_desde (rol, desde)                       -- ya encendida: no se sabe desde cuándo
select p.rol, '-infinity' from public.perfil p where p.respuestas -> 'conecta' ->> 'ubicacion' = 'true'
on conflict (rol) do nothing;

-- Escribir posición: bloqueo por rol, consentimiento leído DESPUÉS del bloqueo, y solo capturas vigentes y más nuevas.
-- Orden de bloqueos: el apagado toma el bloqueo por rol y luego la fila; un INSERT (también con ON CONFLICT) toma el
-- bloqueo antes de tocar la fila. Un UPDATE ya tiene la fila cuando corre el trigger: si espera el bloqueo se forma un
-- ciclo con el apagado, así que lo intenta sin esperar y, si está tomado, cede con 55P03 (el cliente reintenta).
create or replace function private.posicion_permitida() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_cap timestamptz; v_ok text; v_desde timestamptz;
begin
  if v_rol is not null and (new.rol is distinct from v_rol or (tg_op = 'UPDATE' and old.rol is distinct from v_rol)) then
    raise exception 'Solo puedes cambiar lo tuyo';
  end if;
  if tg_op = 'UPDATE' and new.rol is distinct from old.rol then raise exception 'El rol de una posición no cambia'; end if;
  if tg_op = 'UPDATE' then
    if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('insieme:ubicacion:' || new.rol, 0)) then
      raise exception 'La ubicación se está actualizando; reintenta' using errcode = '55P03';
    end if;
  else
    perform private.bloquear('insieme:ubicacion:' || new.rol);
  end if;
  select p.respuestas -> 'conecta' ->> 'ubicacion' into v_ok from public.perfil p where p.rol = new.rol;
  if v_ok is distinct from 'true' then return null; end if;                 -- sin consentimiento vigente: no se guarda
  select d.desde into v_desde from private.ubicacion_desde d where d.rol = new.rol;
  if tg_op = 'INSERT' then
    v_cap := coalesce(new.capturada_en, new.t);
  elsif new.capturada_en is distinct from old.capturada_en then
    v_cap := new.capturada_en;
  elsif new.t is distinct from old.t then
    v_cap := new.t;                                                         -- escritores que aún mandan `t`
  else
    return null;                                                            -- sin hora nueva: ni rejuvenece ni es «recién tomada»
  end if;
  if v_cap is null then return null; end if;                                -- sin hora de captura no se sabe cuándo se tomó
  if v_cap < v_desde then return null; end if;                              -- anterior a (re)activar la ubicación
  if v_cap > now() + interval '5 minutes' then return null; end if;         -- reloj adelantado: no se sabe cuándo se tomó
  v_cap := least(v_cap, now());
  if v_cap <= now() - interval '2 hours' then return null; end if;          -- caducada: nadie la podría ver
  if tg_op = 'UPDATE' and v_cap <= old.capturada_en then return null; end if; -- un informe retrasado no pisa uno más nuevo
  new.capturada_en := v_cap; new.t := v_cap; new.recibida_en := now();
  return new;
end $$;

-- Apagar la ubicación o borrar el perfil: mismo bloqueo por rol, y se borra la posición guardada. Encender: se anota desde cuándo.
create or replace function private.borra_posicion_si_apaga() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := coalesce(new.rol, old.rol);
begin
  perform private.bloquear('insieme:ubicacion:' || v_rol);
  if tg_op <> 'DELETE' and coalesce(new.respuestas -> 'conecta' ->> 'ubicacion', 'false') = 'true'
     and (tg_op = 'INSERT' or old.rol is distinct from new.rol
          or coalesce(old.respuestas -> 'conecta' ->> 'ubicacion', 'false') <> 'true') then
    insert into private.ubicacion_desde (rol, desde) values (v_rol, now())
    on conflict (rol) do update set desde = excluded.desde;
  end if;
  if tg_op = 'DELETE' or coalesce(new.respuestas -> 'conecta' ->> 'ubicacion', 'false') <> 'true' then
    delete from public.posiciones where rol = v_rol;
  end if;
  if tg_op = 'UPDATE' and old.rol is distinct from new.rol then
    perform private.bloquear('insieme:ubicacion:' || old.rol);
    delete from public.posiciones where rol = old.rol;
  end if;
  return coalesce(new, old);
end $$;
-- Ingest de ubicación (OwnTracks): verificar la credencial y escribir en UNA transacción. La fila de la credencial queda
-- bloqueada hasta el final, así que una revocación a mitad se espera y la escritura no entra. Solo la llave de servicio.
-- Devuelve 'guardado', 'descartado' (sin consentimiento, caducada, vieja, sin hora) o 'credencial_invalida'.
create or replace function public.ingresar_posicion(p_secreto text, p_lat double precision, p_lng double precision,
  p_capturada_en timestamptz, p_precision_m integer default null, p_bateria integer default null,
  p_etiqueta text default null, p_fuente text default 'owntracks') returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text; v_n integer;
begin
  v_rol := public.verificar_credencial(p_secreto, 'posicion');
  if v_rol is null then return 'credencial_invalida'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return 'descartado';
  end if;
  insert into public.posiciones as p (rol, lat, lng, precision_m, bateria, etiqueta, fuente, capturada_en, t)
  values (v_rol, p_lat, p_lng, p_precision_m, p_bateria, left(p_etiqueta, 120), left(coalesce(p_fuente, 'owntracks'), 40),
          p_capturada_en, p_capturada_en)
  on conflict (rol) do update set lat = excluded.lat, lng = excluded.lng, precision_m = excluded.precision_m,
     bateria = excluded.bateria, etiqueta = excluded.etiqueta, fuente = excluded.fuente,
     capturada_en = excluded.capturada_en, t = excluded.t;
  get diagnostics v_n = row_count;
  return case when v_n > 0 then 'guardado' else 'descartado' end;
end $$;

drop trigger if exists t_ubicacion_apagada on public.perfil;
create trigger t_ubicacion_apagada after insert or update or delete on public.perfil
  for each row execute function private.borra_posicion_si_apaga();

-- Leer exige consentimiento vigente y captura de menos de 2 h.
drop policy if exists leer on public.posiciones;
create policy leer on public.posiciones for select to authenticated using (
  (select private.es_miembro()) and capturada_en > now() - interval '2 hours' and private.ubicacion_consentida(rol));

-- Lo que hoy esté guardado sin consentimiento, fuera.
delete from public.posiciones p
 where coalesce((select f.respuestas -> 'conecta' ->> 'ubicacion' from public.perfil f where f.rol = p.rol), 'false') <> 'true';

-- ===== M1. Permisos de ejecución =====
-- private: nadie por defecto; solo los auxiliares que usan las políticas, para authenticated.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.es_miembro(), private.mi_rol(), private.duelo_visible(uuid),
  private.ronda_slot(text), private.ronda_revelada(text, integer), private.yo_envie(text, integer),
  private.ubicacion_consentida(text) to authenticated;
-- RPC de la app: solo authenticated (Supabase da EXECUTE a anon por defecto en public; se quita).
revoke all on function public.vincular_miembro(), public.emitir_credencial(text, text), public.revocar_credencial(text),
  public.mis_credenciales(), public.aprobar_acuerdo(text, integer, boolean), public.elegir_slot(text, text),
  public.reabrir_slot(text, boolean), public.reservar_slot(text, text, integer, text, text) from public, anon;
grant execute on function public.vincular_miembro(), public.emitir_credencial(text, text), public.revocar_credencial(text),
  public.mis_credenciales(), public.aprobar_acuerdo(text, integer, boolean), public.elegir_slot(text, text),
  public.reabrir_slot(text, boolean), public.reservar_slot(text, text, integer, text, text) to authenticated;
-- RPC del servidor: solo la llave de servicio.
revoke all on function public.verificar_credencial(text, text),
  public.ingresar_posicion(text, double precision, double precision, timestamptz, integer, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.verificar_credencial(text, text),
  public.ingresar_posicion(text, double precision, double precision, timestamptz, integer, integer, text, text)
  to service_role;

-- ===== [cierre A1] Verificar y escribir en UNA transacción también en /pago y /reserva (y agente/correo) =====
-- Antes: ingest llamaba a verificar_credencial y DESPUÉS, en otra llamada, a ingresar_pago(p_rol, …) o a tablas sueltas: una credencial revocada
-- entre las dos todavía escribía. Ahora, como ingresar_posicion, cada escritura recibe el SECRETO, verifica con su alcance (verificar_credencial
-- bloquea la fila de la credencial con for no key update: revocar espera, y una revocación ya hecha se ve) y escribe en la misma transacción.
-- Los trabajadores viven en `private` (2026-12-09_funciones_codex.sql: private.ingresar_pago, private.ingresar_reserva) y nadie los ejecuta
-- directamente; la firma pública vieja public.ingresar_pago(text, jsonb) se retira aquí y allí, así que no importa el orden de las dos migraciones.
-- Falla cerrado: si funciones_codex.sql no se ha aplicado, el trabajador no existe y la RPC da error (el emisor reintenta; nada se escribe).
-- API para supabase/functions (ya adaptadas):
--   rpc('ingresar_pago_verificado', {p_secreto, p_fila})                 → 'guardado' | 'repetido' | 'posible_duplicado' | 'por_confirmar' | 'connection_off' | 'credencial_invalida'
--   rpc('ingresar_reservas_verificado', {p_secreto, p_alcance, p_items}) → {resultado: [{guardada, motivo?, tabla?, por_confirmar?, posible_duplicado?}, …]} | {error: 'credencial_invalida'}
--        p_alcance: 'reservas' (ingest/reserva) o 'agente' (agente/correo); p_items: 1 a 20, los arma itemReserva() de ingest/logica.js.
--   rpc('ingresar_posicion', {p_secreto, p_lat, p_lng, p_capturada_en, …})  (bloque A4, arriba): sin hora de captura no se llama.

drop function if exists public.ingresar_pago(text, jsonb);

create or replace function public.ingresar_pago_verificado(p_secreto text, p_fila jsonb) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text;
begin
  v_rol := public.verificar_credencial(p_secreto, 'pagos');
  if v_rol is null then return 'credencial_invalida'; end if;
  return private.ingresar_pago(v_rol, p_fila);       -- consentimiento (for share), bandeja y posible duplicado: en la misma transacción
end $$;

create or replace function public.ingresar_reservas_verificado(p_secreto text, p_alcance text, p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text; v_item jsonb; v_res jsonb := '[]'::jsonb;
begin
  if p_alcance is null or p_alcance not in ('reservas', 'agente') then return jsonb_build_object('error', 'credencial_invalida'); end if;
  v_rol := public.verificar_credencial(p_secreto, p_alcance);
  if v_rol is null then return jsonb_build_object('error', 'credencial_invalida'); end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'items'; end if;
  for v_item in select e.value from jsonb_array_elements(p_items) with ordinality e(value, n) order by e.n loop
    v_res := v_res || jsonb_build_array(private.ingresar_reserva(v_rol, v_item));
  end loop;
  return jsonb_build_object('resultado', v_res);       -- todo el lote o nada: un error deshace el lote entero y el emisor lo reintenta
end $$;

-- Ninguna vía escribe sin verificar: los trabajadores privados no los ejecuta nadie (si ya existen; si no, los revoca funciones_codex.sql).
do $$
begin
  if to_regprocedure('private.ingresar_pago(text, jsonb)') is not null then
    execute 'revoke all on function private.ingresar_pago(text, jsonb) from public, anon, authenticated, service_role';
  end if;
  if to_regprocedure('private.ingresar_reserva(text, jsonb)') is not null then
    execute 'revoke all on function private.ingresar_reserva(text, jsonb) from public, anon, authenticated, service_role';
  end if;
  if to_regprocedure('private.insertar_reserva(text, jsonb, text)') is not null then
    execute 'revoke all on function private.insertar_reserva(text, jsonb, text) from public, anon, authenticated, service_role';
  end if;
end $$;
revoke all on function public.ingresar_pago_verificado(text, jsonb) from public, anon, authenticated;
revoke all on function public.ingresar_reservas_verificado(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingresar_pago_verificado(text, jsonb) to service_role;
grant execute on function public.ingresar_reservas_verificado(text, text, jsonb) to service_role;


commit;

-- ===== Después de correr (a mano, con OK del organizador) =====
--  1. supabase test db  (01–05, 06_codex_sql.sql y 08_carreras_codex_sql.sql, este con dos sesiones reales). Asserts de 03, 04 y 05 que dejan de valer A PROPÓSITO:
--     03 «premisa: la posición vieja de osv existe» y «una hora futura se recorta» (una captura de hace 3 h se descarta);
--     04 «osv ve el voto de lau en s3 (slot ya no abierto)» (cerrar ya no revela votos sin los dos envíos);
--     05 los de mi_token (la función ya no existe; la sustituyen emitir_credencial / verificar_credencial).
--  2. Advisors de seguridad: no deben aparecer funciones nuevas con search_path mutable ni ejecutables por anon.
--  3. Cada uno entra en la app (llama a vincular_miembro) y emite de nuevo sus credenciales: las URL viejas ya no valen.
--  4. Concurrencia real (dos sesiones psql): ver el final de supabase/tests/database/06_codex_sql.sql.
--
-- ===== Qué deben cambiar supabase/functions (NO editado aquí: lo lleva otro agente) =====
-- ingest/index.ts
--  · Quitar toda consulta a miembros.token_ingesta. Autenticar con
--      const { data: rol } = await sb.rpc('verificar_credencial', { p_secreto, p_alcance })
--    y 401 si rol es null (misma respuesta para secreto inválido y alcance equivocado). Hacerlo antes de leer el cuerpo.
--  · Alcance por ruta: GET /calendario → 'calendario' (única ruta que acepta ?t= en la URL);
--    POST /ubicacion → 'posicion', /pago → 'pagos', /reserva → 'reservas', /compartir → 'compartir'.
--    En los POST, secreto solo por cabecera: `Authorization: Bearer <secreto>` o `x-insieme-credencial`; para OwnTracks,
--    Basic auth con la credencial como contraseña. Rechazar ?t= en POST (400) para que no quede en registros de URL.
--  · /ubicacion: rpc('ingresar_posicion', { p_secreto, p_lat, p_lng, p_capturada_en, p_precision_m, p_bateria,
--    p_etiqueta, p_fuente }) en lugar de verificar + upsert (así la verificación y la escritura van en una transacción y
--    una revocación a mitad no deja escribir). p_capturada_en = new Date(tst*1000).toISOString(); NUNCA la hora del
--    servidor (logica.js validarUbicacion, líneas 105–109). Sin tst no se guarda. 'descartado' → 200 [] (OwnTracks no
--    reintenta); 'credencial_invalida' → 401.
--  · /pago y /reserva: la ventana entre verificar_credencial y la escritura sigue abierta mientras sean dos llamadas;
--    para cerrarla, ingresar_pago (2026-12-09_funciones_codex.sql) debe llamar a verificar_credencial dentro.
--  · La cuota sigue por rol ('ingest:' + rol), ya autenticado por alcance.
-- agente/index.ts
--  · /correo (script de Gmail): credencial con alcance 'agente', por cabecera, vía verificar_credencial. Nada de ?t=.
--  · Rutas de chat y ticket: solo sesión. Tras sb.auth.getUser(jwt), identificar por miembros.user_id = user.id
--    (no por email) y devolver 401 si el miembro no está vinculado. Ignorar ?t= en estas rutas.
-- Después de desplegar ambas: una migración aparte hace `alter table public.miembros drop column token_ingesta`.
--
-- ===== Qué debe cambiar web/app.js (resumen) =====
--  · Tras el login: await sb.rpc('vincular_miembro') una vez; si falla, pantalla de «correo no autorizado».
--  · Votar: upsert en votos con onConflict 'slot_id,lugar_id,rol,ronda' y ronda = slot.ronda (la que se ve en pantalla:
--    si el slot ya está en otra ronda, el servidor rechaza «Ese voto es de una ronda cerrada»); quitar voto con filtro de
--    ronda. Filtrar E.votos y E.votos_enviados por la ronda vigente del slot.
--  · Enviar: insert simple en votos_enviados {slot_id, rol, ronda} (sin upsert: no hay permiso de UPDATE).
--  · Decidir pide antes enviar la propia papeleta de la ronda (también en un respaldo). Reabrir pide siempre las dos firmas.
--  · Candidata: insert con ignoreDuplicates (sin upsert DO UPDATE).
--  · Elegir → rpc('elegir_slot', {p_slot, p_lugar}); Pedir/retirar reabrir → rpc('reabrir_slot', {p_slot, p_quiero});
--    Reserva → rpc('reservar_slot', {p_slot, p_hora, p_pax, p_conf, p_nombre}); Reglas → rpc('aprobar_acuerdo', {p_id, p_version, p_acepto})
--    con la versión que se mostró; si responde «El acuerdo cambió», recargar y volver a pedir la firma.
--    En la cola sin señal, un error «ya está decidido» cuenta como hecho, no como reintento.
--  · Enlace del calendario: rpc('emitir_credencial', {p_alcance: 'calendario'}) muestra el secreto una vez; la lista sale de
--    rpc('mis_credenciales'). Quitar rpc('mi_token').
--  · Posición: mandar capturada_en = new Date(pos.timestamp).toISOString() (no la hora de envío; sin hora no se guarda).
--    Un error 55P03 «La ubicación se está actualizando» se reintenta.
-- Verificado en Docker (cadenas A y B): supabase/tests/database/07_funciones_codex.sql usa ingresar_pago_verificado con credencial emitida en el test;
-- 10_cierre_a1.sql cubre revocación en otra sesión, alcance equivocado, lote con ítem malo, la vía de reservas y los trabajadores privados.
