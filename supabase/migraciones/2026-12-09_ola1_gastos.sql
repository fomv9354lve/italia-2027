-- Ola 1 · paquete 4 (Gastos). Idempotente, sin tocar datos.
-- Categoría del gasto (LED-166). La app solo muestra y manda este campo cuando las filas cargadas ya traen la llave `categoria`
-- (es decir, después de correr esta migración), así que aplicarla es lo único que falta para activarlo.
alter table public.pagos add column if not exists categoria text;
-- Valores que usa la app: comida, hospedaje, transporte, entradas, compras, otro (o null = sin categoría).
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pagos_categoria_valida') then
    alter table public.pagos add constraint pagos_categoria_valida check (categoria is null or categoria in ('comida','hospedaje','transporte','entradas','compras','otro'));
  end if;
end $$;
-- Opcional (no se hace aquí): añadir 'categoria' a la lista `permitidas` de private.registrar() para que la bitácora de pagos la guarde.
