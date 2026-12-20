-- pgTAP 20 · v53 FIN-07: resolver_por_confirmar acepta 100 000 y rechaza 100 001 (2026-12-12_v53_dinero_2.sql). Una transacción con rollback; dominio .invalid.
begin;
select plan(7);

-- Quien ocupe el rol osv (si la base ya tiene semilla) se retira dentro de esta transacción; el rollback lo devuelve.
delete from miembros where rol = 'osv';
insert into miembros (email, rol, nombre) values ('v53d2@prueba.invalid', 'osv', 'Prueba v53d2');
insert into auth.users (id, email, email_confirmed_at) values ('cccccccc-0000-0000-0000-0000000000c1', 'v53d2@prueba.invalid', now());
update miembros set user_id = 'cccccccc-0000-0000-0000-0000000000c1' where email = 'v53d2@prueba.invalid';
insert into por_confirmar (id, tipo, rol, huella, motivo, propuesta) values
  ('dddddddd-0000-0000-0000-000000000001', 'pago', 'osv', 'v53d2-a', 'prueba', '{"monto": 100001, "moneda": "EUR"}'),
  ('dddddddd-0000-0000-0000-000000000002', 'pago', 'osv', 'v53d2-b', 'prueba', '{"monto": 100000, "moneda": "EUR"}'),
  ('dddddddd-0000-0000-0000-000000000003', 'pago', 'osv', 'v53d2-c', 'prueba', '{"monto": 1000000, "moneda": "EUR"}');
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select resolver_por_confirmar('dddddddd-0000-0000-0000-000000000001', 'confirmar')$$, 'P0001', 'datos_pago', '100 001 rechazado');
select throws_ok($$select resolver_por_confirmar('dddddddd-0000-0000-0000-000000000003', 'confirmar')$$, 'P0001', 'datos_pago', '1 000 000 (el tope viejo) rechazado');
select is((select estado from por_confirmar where id = 'dddddddd-0000-0000-0000-000000000001'), 'pendiente', 'lo rechazado sigue pendiente');
select is(resolver_por_confirmar('dddddddd-0000-0000-0000-000000000002', 'confirmar'), 'confirmado', '100 000 aceptado');
select is((select count(*)::int from pagos where huella = 'pc:v53d2-b' and monto = 100000), 1, 'el pago de 100 000 quedó asentado');
select is((select count(*)::int from pagos where huella in ('pc:v53d2-a', 'pc:v53d2-c')), 0, 'los rechazados no asentaron nada');
reset role;
select is((select prosecdef from pg_proc where proname = 'resolver_por_confirmar'), true, 'sigue siendo security definer');

select * from finish();
rollback;
