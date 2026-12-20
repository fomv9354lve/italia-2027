-- Road to 9.0 · vuelta 2 · paquete s_vuelta2b (10-dic-2026). Aditiva e idempotente. Aplicada en la base de producción (comprobado el 12-dic-2026).
-- Requiere 2026-12-10_r9_k_acuerdos_comer.sql (acuerdos.primer_turno, acordar_primer_turno, aprobaciones objeto «primer_turno»).
--
--  D-G1  Together: la pantalla debe mostrar qué eligió cada persona para «quién elige primero» y decir «falta que X confirme» mientras no
--        coincidan. El servidor ya guarda cada firma en aprobaciones (objeto 'primer_turno'), pero el cliente no las lee. Se reflejan en dos
--        columnas de acuerdos, rellenadas por el mismo trigger que ya rellena osv, lau y primer_turno (nadie las escribe a mano):
--        primer_turno_osv y primer_turno_lau = a quién firmó cada quien para la versión vigente del acuerdo «empate».
--        primer_turno sigue siendo lo ÚNICO que vale como acordado (los dos firmaron lo mismo). La app muestra las columnas solo si la base las trae.
--
--  P3  texto_en: si el texto en español de un acuerdo cambia y texto_en no cambia en la misma escritura, texto_en pasa a null (la app ya cae
--        al español cuando falta); así el inglés nunca muestra una regla distinta de la que se firma. texto_en lo añade datos/aplicar/7_gastos_cuenta.sql
--        y puede no existir todavía: el disparador lo toca solo si la columna está (por jsonb), así que no depende del orden.
--
-- REGLA DE REPETICIÓN: r9_k, r9_u_votos y r9_s_vuelta2b redefinen las mismas funciones. Si hay que repetir, se repite desde el archivo que
-- falló y todos los que siguen (k, u, s). Repetir ESTE archivo solo es siempre inocuo (es el último del bloque).
-- vuelta6b (P3-N2): este archivo cierra el bloque y su última línea es `reset insieme.repetir_bloque;` (quita la variable que se puso para repetir k, u y s;
-- si no estaba puesta, no hace nada), para que una k corrida después en la misma sesión vuelva a estar protegida por su guarda.
--
-- REVERSO (anotado, no se corre solo): restaurar acuerdo_derivado de 2026-12-10_r9_k_acuerdos_comer.sql; luego
--   alter table public.acuerdos drop column if exists primer_turno_osv, drop column if exists primer_turno_lau;
begin;

alter table public.acuerdos add column if not exists primer_turno_osv text;
alter table public.acuerdos add column if not exists primer_turno_lau text;
alter table public.acuerdos drop constraint if exists acuerdos_primer_turno_osv_check;
alter table public.acuerdos add constraint acuerdos_primer_turno_osv_check check (primer_turno_osv is null or primer_turno_osv in ('osv', 'lau'));
alter table public.acuerdos drop constraint if exists acuerdos_primer_turno_lau_check;
alter table public.acuerdos add constraint acuerdos_primer_turno_lau_check check (primer_turno_lau is null or primer_turno_lau in ('osv', 'lau'));

-- Igual que la versión de r9_k_acuerdos_comer, más las dos firmas individuales.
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
  new.primer_turno_osv := case when new.id <> 'empate' then null else
    (select ap.objeto_id from public.aprobaciones ap where ap.objeto = 'primer_turno' and ap.rol = 'osv' and ap.ronda = new.version limit 1) end;
  new.primer_turno_lau := case when new.id <> 'empate' then null else
    (select ap.objeto_id from public.aprobaciones ap where ap.objeto = 'primer_turno' and ap.rol = 'lau' and ap.ronda = new.version limit 1) end;
  -- texto_en queda viejo si cambió texto y no cambió texto_en en esta misma escritura: se vacía (la app muestra entonces el español).
  if tg_op = 'UPDATE' and new.texto is distinct from old.texto
     and (to_jsonb(new) -> 'texto_en') is not distinct from (to_jsonb(old) -> 'texto_en')
     and (to_jsonb(new) -> 'texto_en') is not null and (to_jsonb(new) -> 'texto_en') <> 'null'::jsonb then
    new := jsonb_populate_record(new, jsonb_build_object('texto_en', null));
  end if;
  return new;
end $$;
revoke all on function private.acuerdo_derivado() from public, anon, authenticated;

-- Recalcular las columnas derivadas.
update public.acuerdos set version = version where id = 'empate';

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'acuerdos' and column_name = 'primer_turno_lau') then
    raise exception 'r9_s_vuelta2b: faltan las columnas de primer turno';
  end if;
end $$;
commit;

reset insieme.repetir_bloque;
