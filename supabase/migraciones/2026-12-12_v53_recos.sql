-- v53 · RECOS (COMER-08): lo que se elige en el buscador de lugares conserva de dónde viene. Aditiva e idempotente.
-- `fuente` = proveedor del resultado ('osm', 'google'...), `fuente_id` = su id en ese proveedor y `consultado` = el día en que se consultó.
-- La app solo escribe estas tres columnas si las filas cargadas ya las traen (planTiene); sin la migración todo sigue igual que antes.
alter table public.plan add column if not exists fuente text;
alter table public.plan add column if not exists fuente_id text;
alter table public.plan add column if not exists consultado date;
comment on column public.plan.fuente is 'Proveedor del lugar elegido en la búsqueda (osm, google...). Null si se escribió a mano.';
comment on column public.plan.fuente_id is 'Id del lugar en ese proveedor (por ejemplo osm-node-123).';
comment on column public.plan.consultado is 'Día en que se consultó el dato del lugar en el proveedor.';
-- Reverso: alter table public.plan drop column if exists fuente, drop column if exists fuente_id, drop column if exists consultado;
