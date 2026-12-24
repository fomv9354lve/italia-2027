-- Longitud máxima de los textos que escribe la persona: el formulario ya la limita, el servidor no (se guardó una nota de 510 caracteres).
-- N = maxlength del formulario de web/; donde no hay, un tope holgado de 2000.
-- NOT VALID: las filas viejas no se revisan al aplicar. Ojo: una fila vieja que ya pase del tope se rechaza en cuanto se vuelva a escribir
-- (también al borrarla o restaurarla) hasta que se recorte ese texto.
-- Idempotente: cada restricción se quita si existe y se vuelve a poner.
do $$
declare r record;
begin
  for r in select * from (values
    ('plan','txt',2000), ('plan','nota',500), ('plan','lugar',2000), ('plan','alerta',2000), ('plan','reservado',2000), ('plan','enlace',2000),
    ('tareas','txt',200),
    ('hoteles','nombre',2000), ('hoteles','direccion',2000), ('hoteles','nota',500), ('hoteles','confirmacion',2000), ('hoteles','telefono',40), ('hoteles','enlace',500),
    ('traslados','de',2000), ('traslados','a',2000), ('traslados','medio',2000), ('traslados','boleto',2000), ('traslados','nota',500),
    ('sugerencias','txt',2000),
    ('acuerdos','texto',2000)
  ) as v(tabla, col, n)
  loop
    -- v57: lo que ya pasa del tope se recorta antes, para que esas filas se puedan seguir editando, quitando o restaurando.
    execute format('update public.%I set %I = left(%I, %s) where char_length(%I) > %s', r.tabla, r.col, r.col, r.n, r.col, r.n);
    execute format('alter table public.%I drop constraint if exists %I', r.tabla, r.tabla || '_' || r.col || '_largo');
    execute format('alter table public.%I add constraint %I check (char_length(%I) <= %s) not valid', r.tabla, r.tabla || '_' || r.col || '_largo', r.col, r.n);
  end loop;
end $$;
