-- Ola 4 · v49 (remate «mover de día una actividad con reserva»): una columna nueva y opcional en public.plan.
--   reservado_d  smallint: el día del viaje para el que se hizo la reserva. Solo se llena cuando una actividad con reserva cambia de día
--                (guarda el día original); null = la reserva es para el día en que está la actividad. La app dice «Reserva del {día}: cámbiala»
--                mientras reservado_d sea distinto de d.
-- Aditiva e idempotente (add column if not exists; el check con drop if exists + add). No toca datos, RLS, grants ni triggers: los grants de
-- authenticated sobre plan son de tabla, no por columna; la bitácora copia la fila entera con to_jsonb.
-- La app solo muestra y manda esta columna cuando las filas que lee ya traen la llave: se puede publicar el sitio antes o después de correr esto.
begin;

alter table public.plan add column if not exists reservado_d smallint;
alter table public.plan drop constraint if exists plan_reservado_d_check;
alter table public.plan add constraint plan_reservado_d_check check (reservado_d is null or (reservado_d >= 1 and reservado_d <= 31));
comment on column public.plan.reservado_d is 'Día del viaje para el que se hizo la reserva, solo cuando la actividad se movió de día; null = el mismo día de la actividad.';

commit;
