-- Road to 9.0 · i_reservas_docs: marca de reserva cancelada en actividades del plan. Aditiva e idempotente.
-- La app solo lee y escribe `cancelada` si las filas cargadas ya traen la columna (planTiene).
alter table public.plan add column if not exists cancelada boolean not null default false;
comment on column public.plan.cancelada is 'La reserva de esta actividad se canceló. El código y el pago registrados no se borran: son datos aparte.';
-- Reverso: alter table public.plan drop column if exists cancelada;
