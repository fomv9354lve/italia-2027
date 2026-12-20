-- v53 · el esquema del repositorio alcanza al de producción (ARQ-11).
-- `acuerdos.texto_en` (el texto en inglés de cada acuerdo) existe en la base real desde el 10-dic, pero lo creó un guion de carga de datos
-- que vive fuera del repositorio. El ensayo de restauración del 12-dic lo destapó: una base reconstruida solo con el repositorio no tenía la
-- columna y el texto en inglés de los acuerdos se habría perdido al restaurar. Aditiva e idempotente: en producción no cambia nada.
alter table public.acuerdos add column if not exists texto_en text;
comment on column public.acuerdos.texto_en is 'Texto del acuerdo en inglés. Si falta, la app muestra el español. El disparador de r9_s_vuelta2b lo vacía cuando cambia el español.';
-- Reverso: alter table public.acuerdos drop column if exists texto_en;
