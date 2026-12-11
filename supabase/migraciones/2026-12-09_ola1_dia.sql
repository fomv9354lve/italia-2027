-- Ola 1 · paquete Día (LED-034, LED-137, LED-139, LED-142): cuatro columnas nuevas en public.plan, todas opcionales.
--   costo_eur    costo estimado de la actividad, en euros (lo escribe la pareja; no es un gasto pagado).
--   enlace       enlace oficial de compra o reserva; solo https.
--   llega_h      «llega ~HH:MM»: la llegada estimada cuando alguien avisa que va tarde. La hora acordada (h) NO se toca.
--   llega_quien  quién avisó el retraso ('osv' o 'lau').
-- Idempotente y en una sola transacción: add column if not exists, y los checks con drop if exists + add (se puede correr dos veces).
-- No toca datos, RLS, grants ni triggers: la bitácora copia la fila entera con to_jsonb y el sello solo pone editado_por/editado,
-- y los grants de authenticated sobre plan son de tabla, no por columna.
-- La app solo muestra y manda estas columnas cuando las filas que lee ya traen la llave: antes de correr esto, sigue igual que hoy.
begin;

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

commit;
