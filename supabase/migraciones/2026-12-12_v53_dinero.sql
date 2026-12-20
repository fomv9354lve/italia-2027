-- v53, FIN-04: restricciones de importes en la base. ADITIVA e IDEMPOTENTE: cada restricción se crea solo si no existe
-- (volver a correr este archivo no toca las que ya están, ni las que se hayan validado después). No toca filas ni columnas.
--
-- Todas se crean NOT VALID: la base empieza a exigirlas en cada INSERT y UPDATE nuevos, pero no revisa las filas viejas
-- (una fila de la ola 1 con importe negativo, o un costo sin tope, podría violarlas). Para revisar las viejas y dejar la
-- restricción plena, cuando se quiera:
--   select id, monto, moneda, categoria from public.pagos where not (<la condición de abajo>);   -- ver qué fila viola
--   alter table public.pagos validate constraint pagos_monto_rango;                              -- falla si queda alguna
--
-- Qué guarda la app hoy (web/gastos_logica.js, errorImporte y topes):
--   * pagos.monto: positivo, de 0,01 a 100 000 en la moneda del pago. Un reembolso es un pago POSITIVO con bruto.reembolsa (no negativo).
--     [ronda 2] Se quitó la rama de importe negativo con categoria 'reembolso': pagos_categoria_valida (ya validada desde la ola 1) no admite esa
--     categoría, así que la rama era inalcanzable, y la app nunca escribe importes negativos.
--   * pagos.moneda: EUR, MXN, CAD o USD (lo que ofrece la app y acepta el importador).
--   * pagos.tc_eur: unidades de la moneda por 1 EUR; mayor que 0 (EUR guarda 1).
--   * pagos.monto_eur: euros del pago; hasta 200 000 en valor absoluto (100 000 de importe máximo, con margen por la tasa).
--   * hoteles.costo_eur y traslados.costo_eur: vacío o de 0 a 100 000 (como plan.costo_eur).
--   * presupuesto.total_eur: vacío o de 0,01 a 1 000 000.
-- La app NO depende de esta migración: valida lo mismo antes de guardar y funciona igual contra una base que aún no la tenga.
-- Nota: public.resolver_por_confirmar tenía tope 1 000 000; 2026-12-12_v53_dinero_2.sql lo baja a 100 000 como el resto.

do $$
declare
  r record;
begin
  for r in select * from (values
    ('pagos', 'pagos_monto_rango',
     'monto > 0 and monto <= 100000'),
    ('pagos', 'pagos_moneda_valida',
     'moneda in (''EUR'', ''MXN'', ''CAD'', ''USD'')'),
    ('pagos', 'pagos_tc_eur_positivo',
     'tc_eur is null or tc_eur > 0'),
    ('pagos', 'pagos_monto_eur_rango',
     'monto_eur is null or abs(monto_eur) <= 200000'),
    ('hoteles', 'hoteles_costo_eur_rango',
     'costo_eur is null or (costo_eur >= 0 and costo_eur <= 100000)'),
    ('traslados', 'traslados_costo_eur_rango',
     'costo_eur is null or (costo_eur >= 0 and costo_eur <= 100000)'),
    ('presupuesto', 'presupuesto_total_eur_rango',
     'total_eur is null or (total_eur > 0 and total_eur <= 1000000)')
  ) as v(tabla, nombre, condicion)
  loop
    if to_regclass('public.' || r.tabla) is not null
       and not exists (select 1 from pg_constraint where conname = r.nombre and conrelid = to_regclass('public.' || r.tabla)) then
      execute format('alter table public.%I add constraint %I check (%s) not valid', r.tabla, r.nombre, r.condicion);
    end if;
  end loop;
end $$;
