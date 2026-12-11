-- Asesor de hoteles: los candidatos viven en public.lugares con tipo 'hotel' y su ficha de evaluación en la columna `hotel`.
-- Idempotente y en una sola transacción. No toca RLS, grants, triggers ni otras columnas:
--   la bitácora (private.registrar) copia la fila entera con to_jsonb y el sello solo pone editado_por/editado, así que aceptan la columna nueva;
--   los grants de authenticated sobre lugares son de tabla, no por columna, así que la lectura de miembros la incluye sin más.
begin;

alter table public.lugares add column if not exists hotel jsonb;
comment on column public.lugares.hotel is
  'Ficha del asesor de hoteles (llegada, pareja, contras, precio_noche_ref_eur, noches, nivel, cancelacion, ...). Solo en tipo hotel; null en el resto.';

-- El check de tipo no admitía 'hotel'. Se rehace con el mismo nombre (drop if exists + add: se puede correr dos veces).
alter table public.lugares drop constraint if exists lugares_tipo_check;
alter table public.lugares add constraint lugares_tipo_check
  check (tipo in ('comida','bar','actividad','cafe','helado','hotel'));

commit;
