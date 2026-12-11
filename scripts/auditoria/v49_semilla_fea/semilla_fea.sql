-- Semilla «fea» sobre el esquema v49 (como administrador: mi_rol() es null). Cuentas ficticias.
\set ON_ERROR_STOP 1
begin;
insert into public.miembros (email, rol, nombre) values ('osv@prueba.invalid','osv','O'),('lau@prueba.invalid','lau','L'),('c@prueba.invalid','osv','tmp') on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at) values
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111111','authenticated','authenticated','OSV@prueba.invalid', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000000','22222222-2222-2222-2222-222222222222','authenticated','authenticated','lau@prueba.invalid', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000000','33333333-3333-3333-3333-333333333333','authenticated','authenticated','c@prueba.invalid', now(), now(), now());
delete from public.miembros where email = 'c@prueba.invalid';
update public.miembros set user_id = '11111111-1111-1111-1111-111111111111' where rol = 'osv';
update public.miembros set user_id = '22222222-2222-2222-2222-222222222222' where rol = 'lau';
insert into auth.sessions (id, user_id, created_at, updated_at) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111', now(), now()),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','22222222-2222-2222-2222-222222222222', now(), now()),
 ('cccccccc-cccc-cccc-cccc-cccccccccccc','33333333-3333-3333-3333-333333333333', now(), now());
-- Acuerdos: veto y elige firmados por los dos; empate solo por osv (la base real puede estar así).
insert into public.aprobaciones (objeto, objeto_id, rol, ronda) values ('acuerdo','veto','osv',1),('acuerdo','veto','lau',1),('acuerdo','elige','osv',1),('acuerdo','elige','lau',1),('acuerdo','empate','osv',1);
update public.acuerdos set version = version;
-- Slots
insert into public.slots (id, d, momento, ancla, estado) values
 ('d03-cena',3,'cena',false,'abierto'), ('d04-cena',4,'cena',null,'abierto'), ('d05-comida',5,'comida',true,'abierto'), ('d05-cena',5,'cena',false,'abierto'),
 ('d06-cena',6,'cena',false,'abierto'), ('d07-cena',7,'cena',false,'abierto'), ('d08-cena',8,'cena',false,'abierto'), ('d09-cena',9,'cena',false,'abierto');
insert into public.candidatas (slot_id, lugar_id, propuesta_por) select s, l, p from (values
 ('d03-cena','50kalo-napoli','osv'),('d03-cena','adriatico-mar','lau'),('d03-cena','ae-bricoe',null),
 ('d04-cena','50kalo-napoli','osv'),('d04-cena','adriatico-mar','lau'),
 ('d05-cena','50kalo-napoli','osv'),('d05-comida','adriatico-mar','lau'),
 ('d06-cena','50kalo-napoli','osv'),('d06-cena','adriatico-mar','lau'),
 ('d07-cena','50kalo-napoli','osv'),('d08-cena','adriatico-mar','lau'),
 ('d09-cena','50kalo-napoli','osv'),('d09-cena','adriatico-mar','lau')) x(s,l,p);
insert into public.votos (slot_id, lugar_id, rol, valor, ronda) values
 ('d03-cena','50kalo-napoli','osv','si',1), ('d03-cena','adriatico-mar','lau','si',1),
 ('d04-cena','50kalo-napoli','osv','si',1),('d04-cena','adriatico-mar','osv','si',1),('d04-cena','50kalo-napoli','lau','si',1),('d04-cena','adriatico-mar','lau','si',1),
 ('d06-cena','50kalo-napoli','osv','si',1),('d06-cena','adriatico-mar','osv','si',1),('d06-cena','50kalo-napoli','lau','si',1),('d06-cena','adriatico-mar','lau','si',1),
 ('d09-cena','50kalo-napoli','osv','si',1),('d09-cena','50kalo-napoli','lau','si',1);
insert into public.votos_enviados (slot_id, rol, ronda) values ('d03-cena','osv',1),
 ('d04-cena','osv',1),('d04-cena','lau',1),('d06-cena','osv',1),('d06-cena','lau',1),('d09-cena','osv',1),('d09-cena','lau',1);
-- d06: empate decidido por lau ayer. d07 reservado. d08 elegido con una firma de reabrir. d09 reabierto a ronda 2 con votos nuevos.
update public.slots set estado='elegido', elegido='adriatico-mar', decidido_por='lau', decidido_en=now()-interval '1 day' where id='d06-cena';
update public.slots set estado='elegido', elegido='50kalo-napoli' where id='d07-cena';
update public.slots set estado='reservado', reserva_hora='20:00' where id='d07-cena';
update public.slots set estado='elegido', elegido='adriatico-mar' where id='d08-cena';
insert into public.aprobaciones (objeto, objeto_id, rol, ronda) values ('reabrir','d08-cena','osv',1);
update public.slots set desbloqueo='{"osv":true,"lau":false}' where id='d08-cena';
update public.slots set estado='elegido', elegido='50kalo-napoli' where id='d09-cena';
update public.slots set estado='abierto', elegido=null, ronda=2 where id='d09-cena';
insert into public.votos (slot_id, lugar_id, rol, valor, ronda) values ('d09-cena','adriatico-mar','osv','si',2),('d09-cena','adriatico-mar','lau','veto',2),('d09-cena','50kalo-napoli','lau','si',2);
insert into public.votos_enviados (slot_id, rol, ronda) values ('d09-cena','osv',2),('d09-cena','lau',2);
-- Plan: viva, quitada hace 40 días, sin editado.
insert into public.plan (id, d, h, quien, txt, editado) values ('0000000a-0000-0000-0000-000000000001',3,'10:00','ambos','Viva', now()), ('0000000a-0000-0000-0000-000000000002',4,'10:00','osv','Quitada hace 40 días', now()), ('0000000a-0000-0000-0000-000000000003',5,'10:00','lau','Sin editado', now());
update public.plan set borrado = now() - interval '40 days' where id = '0000000a-0000-0000-0000-000000000002';
alter table public.plan disable trigger t_sello_plan; update public.plan set editado = null where id = '0000000a-0000-0000-0000-000000000003'; alter table public.plan enable trigger t_sello_plan;
commit;
