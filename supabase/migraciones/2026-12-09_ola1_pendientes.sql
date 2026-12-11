-- Ola 1 · paquete 3 (Pendientes, hoteles y traslados). Idempotente, sin tocar datos.
alter table hoteles add column if not exists cancela_hasta date;
alter table hoteles add column if not exists habitaciones int check (habitaciones is null or habitaciones between 1 and 9);
alter table hoteles add column if not exists huespedes int check (huespedes is null or huespedes between 1 and 20);
alter table hoteles add column if not exists telefono text;
alter table hoteles add column if not exists enlace text;
alter table traslados add column if not exists estacion_sale text;
alter table traslados add column if not exists estacion_llega text;
alter table traslados add column if not exists numero_servicio text;
alter table traslados add column if not exists pagado boolean default false;
