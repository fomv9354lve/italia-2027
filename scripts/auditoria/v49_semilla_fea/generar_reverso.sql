-- Correr en la base ANTES de aplicar las seis migraciones (en la real, en el editor SQL). Devuelve el texto del reverso de las
-- funciones que se reemplazan, tal como están hoy en ESA base (no como dicen los archivos). Guardar la salida completa.
select string_agg(pg_get_functiondef(p.oid) || ';', E'\n\n' order by n.nspname, p.proname)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where (n.nspname, p.proname) in (('private','es_miembro'), ('private','mi_rol'), ('private','turno_empate'), ('private','resultado_slot'),
       ('private','voto_guardia'), ('private','envio_guardia'), ('private','acuerdo_derivado'), ('public','elegir_slot'), ('public','reabrir_slot'));
