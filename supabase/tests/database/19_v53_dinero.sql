-- pgTAP 19 · v53 FIN-04: las 7 restricciones de importes de 2026-12-12_v53_dinero.sql existen y rechazan/aceptan lo debido.
-- Supone la migración aplicada. Una transacción con rollback; no deja filas.
begin;
select plan(40);

select is((select count(*)::int from pg_constraint where conname in ('pagos_monto_rango','pagos_moneda_valida','pagos_tc_eur_positivo','pagos_monto_eur_rango','hoteles_costo_eur_rango','traslados_costo_eur_rango','presupuesto_total_eur_rango') and contype = 'c'), 7, 'existen los 7 CHECK');
select is((select count(*)::int from pg_constraint where conname = 'pagos_monto_rango' and contype = 'c'), 1, 'pagos_monto_rango existe');
select is((select count(*)::int from pg_constraint where conname = 'pagos_moneda_valida' and contype = 'c'), 1, 'pagos_moneda_valida existe');
select is((select count(*)::int from pg_constraint where conname = 'pagos_tc_eur_positivo' and contype = 'c'), 1, 'pagos_tc_eur_positivo existe');
select is((select count(*)::int from pg_constraint where conname = 'pagos_monto_eur_rango' and contype = 'c'), 1, 'pagos_monto_eur_rango existe');
select is((select count(*)::int from pg_constraint where conname = 'hoteles_costo_eur_rango' and contype = 'c'), 1, 'hoteles_costo_eur_rango existe');
select is((select count(*)::int from pg_constraint where conname = 'traslados_costo_eur_rango' and contype = 'c'), 1, 'traslados_costo_eur_rango existe');
select is((select count(*)::int from pg_constraint where conname = 'presupuesto_total_eur_rango' and contype = 'c'), 1, 'presupuesto_total_eur_rango existe');

-- Pagos: rechazados (23514 = check_violation)
select throws_ok($$insert into pagos (monto, moneda) values (0, 'EUR')$$, '23514', null, 'pago con monto 0 rechazado');
select throws_ok($$insert into pagos (monto, moneda) values (-5, 'EUR')$$, '23514', null, 'pago negativo (no reembolso) rechazado');
select throws_ok($$insert into pagos (monto, moneda, categoria) values (-5, 'EUR', 'reembolso')$$, '23514', null, 'importe negativo con categoria reembolso rechazado (la app guarda reembolsos positivos con bruto.reembolsa)');
select throws_ok($$insert into pagos (monto, moneda) values (100001, 'EUR')$$, '23514', null, 'pago de 100 001 rechazado (sobre el tope)');
select throws_ok($$insert into pagos (monto, moneda) values (10, 'GBP')$$, '23514', null, 'moneda no admitida rechazada');
select throws_ok($$insert into pagos (monto, moneda, tc_eur) values (10, 'MXN', 0)$$, '23514', null, 'tc_eur 0 rechazado');
select throws_ok($$insert into pagos (monto, moneda, tc_eur) values (10, 'MXN', -20)$$, '23514', null, 'tc_eur negativo rechazado');
select throws_ok($$insert into pagos (monto, moneda, monto_eur) values (10, 'EUR', 200001)$$, '23514', null, 'monto_eur sobre 200 000 rechazado');
select throws_ok($$insert into pagos (monto, moneda, monto_eur) values (10, 'EUR', -200001)$$, '23514', null, 'monto_eur bajo -200 000 rechazado');
-- Pagos: aceptados
select lives_ok($$insert into pagos (monto, moneda, tc_eur, monto_eur, pagado_por) values (12.5, 'EUR', 1, 12.5, 'osv')$$, 'pago normal en EUR aceptado');
select lives_ok($$insert into pagos (monto, moneda, tc_eur, monto_eur) values (100000, 'MXN', 20, 5000)$$, 'pago de exactamente 100 000 aceptado');
select lives_ok($$insert into pagos (monto, moneda) values (0.01, 'USD')$$, 'pago de 0,01 sin conversión aceptado');
select lives_ok($$insert into pagos (monto, moneda, categoria, bruto) values (30, 'EUR', 'hospedaje', '{"reembolsa":"00000000-0000-0000-0000-000000000001"}'::jsonb)$$, 'reembolso (importe positivo con bruto.reembolsa) aceptado');
select lives_ok($$insert into pagos (monto, moneda, monto_eur, tc_eur) values (50, 'CAD', 200000, 0.25)$$, 'monto_eur de exactamente 200 000 aceptado');

-- Hoteles
select throws_ok($$insert into hoteles (ciudad, nombre, desde, hasta, costo_eur) values ('x', 'h-neg', 1, 2, -1)$$, '23514', null, 'hotel con costo negativo rechazado');
select throws_ok($$insert into hoteles (ciudad, nombre, desde, hasta, costo_eur) values ('x', 'h-tope', 1, 2, 100001)$$, '23514', null, 'hotel con costo sobre el tope rechazado');
select lives_ok($$insert into hoteles (ciudad, nombre, desde, hasta, costo_eur) values ('x', 'h-0', 1, 2, 0)$$, 'hotel con costo 0 aceptado');
select lives_ok($$insert into hoteles (ciudad, nombre, desde, hasta, costo_eur) values ('x', 'h-max', 1, 2, 100000)$$, 'hotel con costo 100 000 aceptado');
select lives_ok($$insert into hoteles (ciudad, nombre, desde, hasta, costo_eur) values ('x', 'h-nulo', 1, 2, null)$$, 'hotel sin costo aceptado');

-- Traslados
select throws_ok($$insert into traslados (d, de, a, costo_eur) values (1, 'a', 'b', -0.01)$$, '23514', null, 'traslado con costo negativo rechazado');
select throws_ok($$insert into traslados (d, de, a, costo_eur) values (1, 'a', 'b', 100001)$$, '23514', null, 'traslado con costo sobre el tope rechazado');
select lives_ok($$insert into traslados (d, de, a, costo_eur) values (1, 'a', 'b', 0)$$, 'traslado con costo 0 aceptado');
select lives_ok($$insert into traslados (d, de, a, costo_eur) values (1, 'a', 'b', 100000)$$, 'traslado con costo 100 000 aceptado');
select lives_ok($$insert into traslados (d, de, a, costo_eur) values (1, 'a', 'b', null)$$, 'traslado sin costo aceptado');

-- Presupuesto (fila única id = 1)
insert into presupuesto (id, total_eur) values (1, 100) on conflict (id) do update set total_eur = 100;
select throws_ok($$update presupuesto set total_eur = 0 where id = 1$$, '23514', null, 'presupuesto 0 rechazado');
select throws_ok($$update presupuesto set total_eur = -10 where id = 1$$, '23514', null, 'presupuesto negativo rechazado');
select throws_ok($$update presupuesto set total_eur = 1000001 where id = 1$$, '23514', null, 'presupuesto sobre 1 000 000 rechazado');
select lives_ok($$update presupuesto set total_eur = 0.01 where id = 1$$, 'presupuesto 0,01 aceptado');
select lives_ok($$update presupuesto set total_eur = 1000000 where id = 1$$, 'presupuesto 1 000 000 aceptado');
select lives_ok($$update presupuesto set total_eur = null where id = 1$$, 'presupuesto vacío aceptado');
select is((select count(*)::int from pagos where monto in (0, 100001)), 0, 'ningún pago inválido se coló');
select is((select count(*)::int from hoteles where nombre in ('h-neg', 'h-tope')), 0, 'ningún hotel inválido se coló');

select * from finish();
rollback;
