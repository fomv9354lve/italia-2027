-- Road to 9.0 · paquete k_acuerdos_comer (10-dic-2026). Aditiva e idempotente. Aplicada en la base de producción (comprobado el 12-dic-2026).
-- Requiere schema.sql + 2026-12-09_codex_sql.sql (y, si se usa, 2026-12-10_ola3_reabrir_ronda.sql).
--
--  Q06 / S03.5  Con las reglas de voto sin aceptar por los dos (acuerdos veto, elige y empate en su versión vigente) el servidor
--               rechaza votar y enviar el voto de una comida que se decide entre los dos (la «ancla»: la marcada o, si ninguna
--               lo está ese día, la cena, igual que esAncla() de web/reglas.js). Borrar un voto propio sigue permitido. Revocar o
--               cambiar la versión detiene decisiones nuevas; no toca slots ya decididos ni reservados.
--  S03.1        Cero coincidencias (cada quien con ♥ en lugares distintos) NO es empate: resultado_slot devuelve «sin_decision».
--  S03.1        El primer turno del empate no lo decide el código: se registra cuando los dos lo aceptan
--               (aprobaciones objeto «primer_turno», atado a la versión del acuerdo «empate»; se refleja en acuerdos.primer_turno).
--               Sin eso y sin historia de empates, turno_empate() es null y elegir_slot rechaza decidir un empate.
--  Compatibilidad: el cliente publicado (v49) no usa la columna ni la RPC nueva; lo único que ve distinto es que un voto sin
--               acuerdos aceptados, o un empate sin primer turno acordado, o un «sin coincidencia», lo rechaza el servidor.
--
-- REGLA DE REPETICIÓN (r9_k, r9_u_votos y r9_s_vuelta2b redefinen las mismas funciones: elegir_slot y acuerdo_derivado):
--   si hay que repetir, se repite DESDE EL ARCHIVO QUE FALLÓ Y TODOS LOS QUE SIGUEN, en el orden k, u, s. Correr k sola después de u o s
--   deshacería en silencio la salida de la votación y las columnas primer_turno_osv/lau. Por eso esta migración trae una guarda (abajo): si
--   detecta u o s ya aplicadas, aborta sin cambiar nada. Para repetir todo el bloque a propósito, en la MISMA corrida y antes de este archivo:
--   `set insieme.repetir_bloque = 'si';` y a continuación k, u y s en ese orden (la guarda lo deja pasar).
--   vuelta6b (P3-N2): `set local` no sirve aquí (cada archivo trae su propio begin/commit y la variable moriría al primer commit), así que es `set` de sesión y
--   dura hasta que se quita: r9_s_vuelta2b, el último del bloque, termina con `reset insieme.repetir_bloque;`. Si el bloque se corta antes de s, o se pone la variable por
--   la conexión (PGOPTIONS, que `reset` no quita), hay que quitarla a mano o cerrar la sesión.
--
-- REVERSO (anotado, no se corre solo; NO se quita ningún permiso de elegir_slot: la v49 ya lo daba a service_role y a authenticated): restaurar voto_guardia, envio_guardia, turno_empate, resultado_slot y elegir_slot de
-- 2026-12-09_codex_sql.sql y acuerdo_derivado también; luego
--   drop function if exists public.acordar_primer_turno(text, boolean); drop function if exists private.es_ancla(text);
--   drop function if exists private.reglas_de_voto_vigentes(); drop function if exists private.primer_turno_acordado();
--   alter table public.acuerdos drop column if exists primer_turno;
--   delete from public.aprobaciones where objeto = 'primer_turno';
--   alter table public.aprobaciones drop constraint aprobaciones_objeto_check;
--   alter table public.aprobaciones add constraint aprobaciones_objeto_check check (objeto in ('acuerdo','reabrir'));
begin;

-- Guarda de repetición: si u (private.aceptable_tras_voto) o s (acuerdos.primer_turno_osv) ya están aplicadas, correr k sola las deshace.
-- En la primera aplicación y en la base local de cero no existe ni lo uno ni lo otro, así que no estorba.
do $$ begin
  if coalesce(current_setting('insieme.repetir_bloque', true), '') <> 'si' and (
       to_regprocedure('private.aceptable_tras_voto(text,integer,text,text)') is not null
       or exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = 'acuerdos' and column_name in ('primer_turno_osv', 'primer_turno_lau'))) then
    raise exception 'r9_k: ya están aplicadas r9_u_votos o r9_s_vuelta2b; correr r9_k sola las deshace en silencio. Repite desde r9_k y TODAS las que siguen (k, u, s) en la misma corrida, con «set insieme.repetir_bloque = ''si'';» antes. Nada se cambió.'
      using errcode = 'P0001';
  end if;
end $$;

alter table public.aprobaciones drop constraint if exists aprobaciones_objeto_check;
alter table public.aprobaciones add constraint aprobaciones_objeto_check check (objeto in ('acuerdo', 'reabrir', 'primer_turno'));
alter table public.acuerdos add column if not exists primer_turno text;
alter table public.acuerdos drop constraint if exists acuerdos_primer_turno_check;
alter table public.acuerdos add constraint acuerdos_primer_turno_check check (primer_turno is null or primer_turno in ('osv', 'lau'));

-- Comida que se decide entre los dos: la marcada (slots.ancla) o, si ninguna del día lo está, la cena. Lo mismo que esAncla() de web/reglas.js.
create or replace function private.es_ancla(p_slot text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(s.ancla, false)
                       or (s.momento = 'cena' and not exists (select 1 from public.slots o where o.d = s.d and coalesce(o.ancla, false)))
                     from public.slots s where s.id = p_slot), false)
$$;
-- Los acuerdos que rigen el voto, aceptados por los dos en su versión vigente. La misma lista que REGLAS_DE_VOTO de web/reglas.js.
create or replace function private.reglas_de_voto_vigentes() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.acuerdos_vigentes(array['veto', 'elige', 'empate'])
$$;
-- Quién elige primero en un empate, si los dos lo aceptaron para la versión vigente del acuerdo «empate»; null si no.
create or replace function private.primer_turno_acordado() returns text
language sql stable security definer set search_path = '' as $$
  select x.id from (values ('osv'), ('lau')) as x(id)
   where (select count(distinct ap.rol) from public.aprobaciones ap join public.acuerdos a on a.id = 'empate'
           where ap.objeto = 'primer_turno' and ap.objeto_id = x.id and ap.ronda = a.version) = 2
   limit 1
$$;

-- Turno de empate: decide quien NO decidió el último empate; sin historia, quien los dos acordaron (o null: sin turno).
create or replace function private.turno_empate() returns text
language sql stable security definer set search_path = '' as $$
  select case coalesce((select s.decidido_por from public.slots s
                where coalesce(s.decidido_por, '') <> ''
                order by date_trunc('milliseconds', s.decidido_en) desc nulls last, s.d desc,
                         array_position(array['desayuno','comida','aperitivo','cena'], s.momento) desc nulls last,
                         s.id collate "C" desc
                limit 1), '')
           when 'osv' then 'lau' when 'lau' then 'osv' else private.primer_turno_acordado() end
$$;

-- Resultado de una ronda: mismas reglas que resultado() de web/reglas.js. Cero coincidencias: «sin_decision», no empate.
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
    return jsonb_build_object('tipo', 'sin_decision', 'motivo', 'sin_coincidencia',
      'opciones', to_jsonb(array(select x from unnest(vivas) as x where x = any(lo) or x = any(ll) order by x)));
  end if;
  if cardinality(lo) > 0 or cardinality(ll) > 0 then return jsonb_build_object('tipo', 'esperando'); end if;
  return jsonb_build_object('tipo', 'sin_votos');
end $$;

-- Votos: igual que antes, y con las reglas de voto sin aceptar por los dos no se vota en una comida que se decide entre los dos.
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
    if new.ronda is distinct from v_ronda then raise exception 'Ese voto es de una ronda cerrada'; end if;
    new.creado := now();
  end if;
  if v_rol is null then return coalesce(new, old); end if;   -- servidor o administrador (p. ej. borrado en cascada)
  if not v_existe then raise exception 'No existe ese slot'; end if;
  if tg_op <> 'INSERT' and old.ronda <> v_ronda then raise exception 'Ese voto es de una ronda cerrada'; end if;
  if v_estado <> 'abierto' then raise exception 'La votación de este slot está cerrada'; end if;
  if tg_op <> 'DELETE' and private.es_ancla(v_slot) then
    perform 1 from public.acuerdos where id in ('veto', 'elige', 'empate') for share;  -- nadie retira su firma a la vez
    if not private.reglas_de_voto_vigentes() then raise exception 'Faltan las reglas aceptadas por los dos'; end if;
  end if;
  if exists (select 1 from public.votos_enviados e where e.slot_id = v_slot and e.rol = v_quien and e.ronda = v_ronda) then
    raise exception 'Tu voto de este lugar ya se envió';
  end if;
  return coalesce(new, old);
end $$;

-- Enviar: igual que antes, y exige las reglas de voto aceptadas por los dos en una comida que se decide entre los dos.
create or replace function private.envio_guardia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_estado text; v_ronda integer;
begin
  select estado, ronda into v_estado, v_ronda from public.slots where id = new.slot_id for update;
  if not found then raise exception 'No existe ese slot'; end if;
  if new.ronda is distinct from v_ronda then raise exception 'Ese envío es de una ronda cerrada'; end if;
  new.t := now();
  if v_rol is not null and v_estado <> 'abierto' then raise exception 'La votación de este slot está cerrada'; end if;
  if v_rol is not null and private.es_ancla(new.slot_id) then
    perform 1 from public.acuerdos where id in ('veto', 'elige', 'empate') for share;
    if not private.reglas_de_voto_vigentes() then raise exception 'Faltan las reglas aceptadas por los dos'; end if;
  end if;
  if not exists (select 1 from public.votos where slot_id = new.slot_id and rol = new.rol and ronda = v_ronda) then
    raise exception 'Vota al menos una opción antes de enviar';
  end if;
  return new;
end $$;

-- Acuerdos: osv y lau reflejan las aprobaciones de la versión vigente; primer_turno refleja lo que los dos aceptaron para el empate.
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
  new.primer_turno := case when new.id <> 'empate' then null else
    (select x.id from (values ('osv'), ('lau')) as x(id)
      where (select count(distinct ap.rol) from public.aprobaciones ap
              where ap.objeto = 'primer_turno' and ap.objeto_id = x.id and ap.ronda = new.version) = 2 limit 1) end;
  return new;
end $$;

-- Acordar quién elige primero en el primer empate: cada quien firma una opción (la propia firma, sobre la versión leída del acuerdo
-- «empate»); solo vale cuando los dos firmaron la MISMA. Cambiar de opción reemplaza la firma propia. Cambiar el texto del acuerdo la invalida.
create or replace function public.acordar_primer_turno(p_quien text, p_acepto boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); v_version integer; v_turno text;
begin
  if v_rol is null then raise exception 'Solo miembros' using errcode = '42501'; end if;
  if p_quien not in ('osv', 'lau') then raise exception 'Elige quién empieza: osv o lau'; end if;
  select version into v_version from public.acuerdos where id = 'empate' for update;
  if not found then raise exception 'No existe ese acuerdo'; end if;
  if coalesce(p_acepto, false) then
    delete from public.aprobaciones where objeto = 'primer_turno' and rol = v_rol and ronda = v_version and objeto_id <> p_quien;
    insert into public.aprobaciones (objeto, objeto_id, rol, ronda) values ('primer_turno', p_quien, v_rol, v_version) on conflict do nothing;
  else
    delete from public.aprobaciones where objeto = 'primer_turno' and objeto_id = p_quien and rol = v_rol and ronda = v_version;
  end if;
  update public.acuerdos set version = version where id = 'empate' returning primer_turno into v_turno;  -- el trigger recalcula
  return jsonb_build_object('version', v_version, 'primer_turno', v_turno);
end $$;
revoke all on function public.acordar_primer_turno(text, boolean) from public, anon;
grant execute on function public.acordar_primer_turno(text, boolean) to authenticated, service_role;

-- Decidir un slot: igual que antes, con la comida «ancla» entendida como en la app (la marcada o la cena) y sin turno si no está acordado.
create or replace function public.elegir_slot(p_slot text, p_lugar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rol text := private.mi_rol(); s public.slots%rowtype; r jsonb; v_decide text; v_ancla boolean;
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
  if v_ancla then
    if (select count(distinct rol) from public.votos_enviados where slot_id = p_slot and ronda = s.ronda) < 2 then
      raise exception 'Faltan los dos votos enviados';
    end if;
    r := private.resultado_slot(p_slot, s.ronda);
    if r ->> 'tipo' = 'elegida' then
      if r ->> 'lugar_id' <> p_lugar then raise exception 'El resultado del voto es otro lugar'; end if;
    elsif r ->> 'tipo' = 'empate' then
      perform private.bloquear('insieme:turno');   -- dos empates a la vez no le dan dos turnos a la misma persona
      if private.turno_empate() is null then raise exception 'Falta acordar quién elige primero en un empate'; end if;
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
revoke all on function public.elegir_slot(text, text) from public, anon;
grant execute on function public.elegir_slot(text, text) to authenticated, service_role;

-- Verificación en base limpia (10-dic): las funciones nuevas de private nacían ejecutables por cualquiera. Solo las usan las guardias y
-- funciones con security definer; nadie más debe poder llamarlas.
revoke all on function private.es_ancla(text), private.reglas_de_voto_vigentes(), private.primer_turno_acordado()
  from public, anon, authenticated;

-- Recalcular acuerdos.primer_turno (nadie lo escribe a mano).
update public.acuerdos set version = version where id = 'empate';

commit;
