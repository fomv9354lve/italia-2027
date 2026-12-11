-- Recomendaciones del día («Picked for you two»): viven en public.lugares con tipo 'actividad' y su ficha en la columna `reco`.
-- La app ya las lee así (web/app.js: lugares con `reco`); en la base real faltaba la columna, por eso la sección no salía.
-- Idempotente y en una sola transacción. No toca RLS, grants, triggers ni otras columnas (mismo criterio que 2026-12-09_lugares_hotel.sql).
begin;

alter table public.lugares add column if not exists reco jsonb;
comment on column public.lugares.reco is
  'Ficha de recomendación del día (para, dur_min, nota, por_que, foto, fuente, ...). Solo en lugares recomendados; null en el resto.';

commit;
