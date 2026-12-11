-- Road to 9.0 · w_todo_trip: «no requiere boleto» en actividades del plan. Aditiva e idempotente.
-- Una actividad que empareja con una sede oficial de venta de entradas cuenta como requisito con boleto aunque nadie la marcó; esta columna es la salida
-- («esta no pide boleto»). La app solo lee y escribe `sin_boleto` si las filas cargadas ya traen la columna (planTiene); sin ella no detecta nada.
alter table public.plan add column if not exists sin_boleto boolean not null default false;
comment on column public.plan.sin_boleto is 'La persona dijo que esta actividad no requiere boleto, aunque la sede oficial venda entradas. Saca la actividad de Reservas y de los avisos de boleto.';
-- Reverso: alter table public.plan drop column if exists sin_boleto;
