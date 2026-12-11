-- Reverso de las seis migraciones (w, s, u, k, m, i), en una transacción. Requiere el archivo de funciones que dio generar_reverso.sql
-- ANTES de aplicar (se pega donde dice). Lo borrado por borrar_mi_cuenta no vuelve. Las decisiones tomadas con la salida (slots elegidos)
-- se quedan; solo se borra su registro en aprobaciones.
begin;
-- w, i
alter table public.plan drop column if exists sin_boleto;
alter table public.plan drop column if exists cancelada;
-- u
delete from public.aprobaciones where objeto = 'salida';
drop function if exists private.aceptable_tras_voto(text, integer, text, text);
drop function if exists private.lugar_cerrado(text, text);
-- k (+ s)
drop function if exists public.acordar_primer_turno(text, boolean);
drop function if exists private.es_ancla(text);
drop function if exists private.reglas_de_voto_vigentes();
drop function if exists private.primer_turno_acordado();
delete from public.aprobaciones where objeto = 'primer_turno';
alter table public.aprobaciones drop constraint if exists aprobaciones_objeto_check;
alter table public.aprobaciones add constraint aprobaciones_objeto_check check (objeto in ('acuerdo', 'reabrir'));
-- m
drop function if exists public.borrar_mi_cuenta(text);
drop function if exists public.restaurar_fila(text, text);
do $$ declare t text; begin foreach t in array array['plan','traslados','hoteles','pagos','tareas','lugares'] loop
  execute format('drop trigger if exists t_a_revision_%1$s on public.%1$s', t);
  execute format('alter table public.%I drop column if exists base_editado', t); end loop; end $$;
drop function if exists private.revision_y_ventana();
-- >>> PEGAR AQUÍ, completa, la salida de generar_reverso.sql guardada ANTES de aplicar (local: \i /tmp/reverso_funciones.sql) <<<
drop function if exists private.sesion_viva();
alter table public.acuerdos drop column if exists primer_turno_osv, drop column if exists primer_turno_lau, drop column if exists primer_turno;
update public.acuerdos set version = version;
commit;
