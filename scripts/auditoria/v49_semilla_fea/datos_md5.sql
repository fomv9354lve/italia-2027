create or replace function pg_temp.huella_datos() returns table(tabla text, filas bigint, md5 text) language plpgsql as $$
declare t text; n bigint; h text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' order by 1 loop
    execute format($f$select count(*), coalesce(md5(string_agg(j, '|' order by j)), '') from (select (to_jsonb(r) - 'base_editado' - 'cancelada' - 'sin_boleto' - 'primer_turno' - 'primer_turno_osv' - 'primer_turno_lau')::text j from public.%I r) q$f$, t) into n, h;
    tabla := t; filas := n; md5 := h; return next;
  end loop;
end $$;
select * from pg_temp.huella_datos();
