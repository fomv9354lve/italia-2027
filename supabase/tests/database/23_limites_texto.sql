-- pgTAP 23 · Límites de longitud de los textos (2026-12-23_limites_texto.sql): en el tope entra, un carácter más se rechaza, también al editar.
-- Datos inventados; una transacción con rollback.
begin;
select plan(45);

create function pg_temp.mete(p_tabla text, p_col text, p_n int) returns text language plpgsql as $f$
declare base jsonb := case p_tabla
    when 'plan' then '{"d":3,"h":"10:00","quien":"ambos","txt":"x"}' when 'tareas' then '{"txt":"x"}' when 'hoteles' then '{"nombre":"x","ciudad":"Ciudad Uno","desde":3,"hasta":4}'
    when 'traslados' then '{"d":3,"de":"A","a":"B","quien":"ambos"}' when 'sugerencias' then '{"txt":"x"}' else '{"id":"prueba-largo","texto":"x"}' end::jsonb;
  fila jsonb; cols text;
begin
  fila := base || jsonb_build_object(p_col, case when p_col = 'enlace' then 'https://' || repeat('a', p_n - 8) else repeat('ñ', p_n) end);
  select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(fila) k;
  execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)', p_tabla, cols, cols, p_tabla) using fila;
  if p_tabla = 'acuerdos' then delete from public.acuerdos where id = 'prueba-largo'; end if;
  return 'ok';
exception when check_violation then return 'largo';
end $f$;

create temp table lim (tabla text, col text, n int);
insert into lim values ('plan','txt',2000), ('plan','nota',500), ('plan','lugar',2000), ('plan','alerta',2000), ('plan','reservado',2000), ('plan','enlace',2000),
  ('tareas','txt',200), ('hoteles','nombre',2000), ('hoteles','direccion',2000), ('hoteles','nota',500), ('hoteles','confirmacion',2000), ('hoteles','telefono',40), ('hoteles','enlace',500),
  ('traslados','de',2000), ('traslados','a',2000), ('traslados','medio',2000), ('traslados','boleto',2000), ('traslados','nota',500),
  ('sugerencias','txt',2000), ('acuerdos','texto',2000);

select is(pg_temp.mete(tabla, col, n), 'ok', tabla || '.' || col || ': ' || n || ' caracteres entran') from lim order by tabla, col;
select is(pg_temp.mete(tabla, col, n + 1), 'largo', tabla || '.' || col || ': uno más se rechaza') from lim order by tabla, col;
select is((select count(*)::int from pg_constraint where conname like '%\_largo' and connamespace = 'public'::regnamespace), 20, 'están las 20 restricciones, una sola vez');

insert into plan (id, d, h, quien, txt, nota) values ('dddddddd-0000-0000-0000-000000000023', 3, '10:00', 'ambos', 'x', repeat('a', 500));
select throws_ok($$update plan set nota = repeat('a', 510) where id = 'dddddddd-0000-0000-0000-000000000023'$$, '23514', null, 'editar una nota a 510 caracteres se rechaza');
select lives_ok($$update plan set nota = null, lugar = null where id = 'dddddddd-0000-0000-0000-000000000023'$$, 'los vacíos siguen valiendo');
select is((select convalidated from pg_constraint where conname = 'plan_nota_largo'), false, 'NOT VALID: no revisa lo que ya estaba');
select is((select count(*)::int from plan where id = 'dddddddd-0000-0000-0000-000000000023'), 1, 'la fila sigue');

select * from finish();
rollback;
