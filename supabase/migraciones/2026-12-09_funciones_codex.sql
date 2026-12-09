-- Funciones y cambios de esquema que piden los arreglos de la ronda 2 de Codex (parte A) en supabase/functions/. NO APLICADO.
-- Va DESPUÉS de 2026-12-09_endurecer.sql (usa private.registrar y los nombres calificados). Idempotente. Una sola transacción.
-- Mientras no se aplique: cuota con peso 1 sigue funcionando; las rutas con peso (rutas/matriz), ingest/pago (ingresar_pago), ingest/reserva (por_confirmar), concierge (agregar_evidencias) y el vigía (vigia_aplicar) fallan CERRADO (503/502/500).
-- [ronda 5] Principio: el servidor escribe solo lo que entiende con certeza; lo demás va a public.por_confirmar, visible, y una persona lo resuelve con un toque
-- (resolver_por_confirmar). Nunca adivina, nunca borra por una lectura parcial y nunca publica una afirmación derivada de texto libre.
-- Compatibilidad con 2026-12-09_codex_sql.sql: no redefine es_miembro, mi_rol, credenciales ni posiciones; solo reutiliza private.registrar() y private.mi_rol() (mismas firmas). Puede ir antes o después.
begin;

-- ===== M3: cuota ponderada (p_peso). Firma nueva con valor por defecto: se retira la de 3 argumentos para que no haya llamadas ambiguas. =====
drop function if exists public.cuota_consumir(text, int, int);
create or replace function public.cuota_consumir(p_clave text, p_ventana_s int, p_max int, p_peso int default 1) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v timestamptz; c int;
begin
  if p_ventana_s < 1 or p_max < 1 or p_peso < 1 or p_peso > 100000 or length(coalesce(p_clave, '')) not between 1 and 80 then raise exception 'cuota: parámetros'; end if;
  v := to_timestamp(floor(extract(epoch from now()) / p_ventana_s) * p_ventana_s);
  insert into public.cuotas as q (clave, ventana, n) values (p_clave, v, p_peso)
    on conflict (clave, ventana) do update set n = q.n + p_peso returning q.n into c;
  if random() < 0.02 then delete from public.cuotas where ventana < now() - interval '2 days'; end if;
  return c <= p_max;
end $$;
revoke all on function public.cuota_consumir(text, int, int, int) from public, anon, authenticated;
grant execute on function public.cuota_consumir(text, int, int, int) to service_role;

-- ===== [ronda 5] Bandeja «por confirmar»: lo que el servidor no entiende con certeza, visible, resuelto por una persona =====
-- tipo: 'pago' (aviso que no cumple la gramática estricta de cargo), 'reserva' (leída por un modelo, incompleta o cancelación),
--       'posible_duplicado' (pago o reserva parecida sin identificador común: se guardaron LOS DOS), 'reingreso' (llegó de nuevo una reserva que alguien borró).
-- recorte: texto original recortado (≤ 280) y enmascarado (sin tarjeta, cuenta, IBAN ni importes de saldo). Los pagos solo los ve quien paga.
create table if not exists public.por_confirmar (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('pago', 'reserva', 'posible_duplicado', 'reingreso')),
  rol text check (rol in ('osv', 'lau')),
  huella text not null unique,
  motivo text not null,
  recorte text check (recorte is null or length(recorte) <= 280),
  propuesta jsonb,
  ref_tabla text check (ref_tabla is null or ref_tabla in ('pagos', 'hoteles', 'traslados', 'plan')),
  ref_id text,
  creado timestamptz not null default now(),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'confirmado', 'descartado')),
  resuelto_por text, resuelto_en timestamptz
);
create index if not exists por_confirmar_pendientes on public.por_confirmar (creado desc) where estado = 'pendiente';
alter table public.por_confirmar enable row level security;
drop policy if exists leer on public.por_confirmar;
create policy leer on public.por_confirmar for select to authenticated
  using ((select private.es_miembro()) and (tipo <> 'pago' or rol = (select private.mi_rol())));
-- arreglo validación Docker [ronda 5]: endurecer quita los permisos por defecto de las tablas nuevas, así que sin este grant la app no leía
-- la bandeja (permission denied); y sin el revoke completo, donde sí hay permisos por defecto, quedaba TRUNCATE (RLS no lo frena).
revoke all on public.por_confirmar from public, anon, authenticated;
grant select on public.por_confirmar to authenticated;
grant all on public.por_confirmar to service_role;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'por_confirmar') then
    alter publication supabase_realtime add table public.por_confirmar;
  end if;
end $$;

-- ===== A6 + [ronda 5]: el pago entra solo si el consentimiento está encendido, comprobado EN LA MISMA TRANSACCIÓN que la escritura =====
-- `for share` sobre la fila de perfil: apagar la conexión (UPDATE de perfil) espera a que termine este INSERT, y un INSERT que llega
-- después ve el consentimiento ya apagado. El consentimiento es ESTRICTO: solo el booleano JSON true (como `=== true` en ingest/logica.js conexionActiva).
-- p_fila->>'estado': 'cargo' (cumple la gramática estricta) → pagos; 'por_confirmar' → public.por_confirmar (tipo pago), nunca a pagos.
-- Devuelve 'guardado' | 'repetido' | 'posible_duplicado' | 'por_confirmar' | 'connection_off'.
-- [ronda 5] Huella legada: solo el id EXACTO del aviso, del MISMO emisor, es un reintento cierto. Nunca se funden dos movimientos: si ya hay uno de la
-- misma persona, importe y moneda a ±10 minutos, el nuevo SE GUARDA y queda un «posible_duplicado» por confirmar, sin borrar ninguno.
-- [cierre A1] La escritura con rol vive en `private` y NADIE la ejecuta directamente: la única entrada es public.ingresar_pago_verificado(p_secreto, p_fila)
-- (2026-12-09_codex_sql.sql, bloque «[cierre A1]»), que verifica la credencial y escribe en la MISMA transacción. Se retira la firma pública vieja
-- (que escribía con un rol ya verificado en otra llamada: una revocación entre las dos no lo impedía), en cualquier orden de migraciones.
drop function if exists public.ingresar_pago(text, jsonb);
create or replace function private.ingresar_pago(p_rol text, p_fila jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare activo boolean; n int; legadas text[]; v_id uuid; v_otro uuid; v_fecha timestamptz;
begin
  if p_rol not in ('osv', 'lau') then raise exception 'rol'; end if;
  select coalesce((respuestas->'conecta'->'pagos') = 'true'::jsonb, false) into activo from public.perfil where rol = p_rol for share;
  if not coalesce(activo, false) then return 'connection_off'; end if;
  if coalesce(p_fila->>'huella', '') = '' then raise exception 'huella'; end if;
  if p_fila->>'estado' = 'por_confirmar' then
    insert into public.por_confirmar (tipo, rol, huella, motivo, recorte, propuesta)
    values ('pago', p_rol, 'pago:' || (p_fila->>'huella'), coalesce(nullif(p_fila->>'motivo', ''), 'sin_motivo'), left(p_fila->>'recorte', 280), p_fila->'propuesta')
    on conflict (huella) do nothing;
    get diagnostics n = row_count;
    return case when n = 1 then 'por_confirmar' else 'repetido' end;
  end if;
  if p_fila->>'estado' is distinct from 'cargo' then raise exception 'estado'; end if;
  select coalesce(array(select jsonb_array_elements_text(coalesce(p_fila->'huellas_legadas', '[]'::jsonb))), '{}'::text[]) into legadas;
  if coalesce(array_length(legadas, 1), 0) > 0 and exists (select 1 from public.pagos where pagado_por = p_rol and huella = any(legadas) and fuente is not distinct from p_fila->>'fuente') then return 'repetido'; end if;
  v_fecha := coalesce((p_fila->>'fecha')::timestamptz, now());
  insert into public.pagos (fecha, monto, moneda, monto_mxn, comercio, fuente, monto_eur, tc_eur, pagado_por, bruto, huella)
  values (v_fecha, (p_fila->>'monto')::numeric, coalesce(p_fila->>'moneda', 'EUR'), (p_fila->>'monto_mxn')::numeric,
          p_fila->>'comercio', p_fila->>'fuente', (p_fila->>'monto_eur')::numeric, (p_fila->>'tc_eur')::numeric, p_rol, p_fila->'bruto', p_fila->>'huella')
  on conflict (huella) do nothing
  returning id into v_id;
  if v_id is null then return 'repetido'; end if;
  select p.id into v_otro from public.pagos p
   where p.pagado_por = p_rol and p.id <> v_id and p.borrado is null and p.monto = (p_fila->>'monto')::numeric and p.moneda = coalesce(p_fila->>'moneda', 'EUR')
     and p.fecha between v_fecha - interval '10 minutes' and v_fecha + interval '10 minutes'
   order by abs(extract(epoch from (p.fecha - v_fecha))) limit 1;
  if v_otro is not null then
    insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
    values ('posible_duplicado', p_rol, 'dup:pagos:' || v_id::text, 'pago_parecido_a_10_min', 'pagos', v_id::text, jsonb_build_object('otro', v_otro::text))
    on conflict (huella) do nothing;
    return 'posible_duplicado';
  end if;
  return 'guardado';
end $$;
revoke all on function private.ingresar_pago(text, jsonb) from public, anon, authenticated, service_role; -- [cierre A1] solo por ingresar_pago_verificado

-- [ronda 5] Resolución con un toque (la app). 'confirmar' aplica la propuesta (o p_datos, si la persona la corrigió); 'descartar' solo la cierra.
--   pago: confirmar = registrar el cargo (solo quien paga).          reserva: confirmar = insertar la reserva propuesta.
--   reingreso: confirmar = revivir la reserva borrada.               posible_duplicado: confirmar = «sí es duplicado» → borrado lógico del NUEVO; descartar = «son distintos».
create or replace function private.cambiar_borrado(p_tabla text, p_id text, p_valor timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_tabla not in ('pagos', 'hoteles', 'traslados', 'plan') then raise exception 'tabla'; end if;
  execute format('update public.%I set borrado = $1, editado_por = $2 where id = $3::uuid', p_tabla) using p_valor, private.mi_rol(), p_id;
end $$;
-- [cierre A1] Devuelve el id insertado, o null si la misma ingesta_clave ya existía (carrera de reintento). Un choque con la identidad de negocio
-- (índices únicos con código) sigue lanzando unique_violation: quien llama decide (private.ingresar_reserva lo cuenta como repetida).
drop function if exists private.insertar_reserva(text, jsonb, text);
create or replace function private.insertar_reserva(p_tabla text, p_fila jsonb, p_quien text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_tabla = 'hoteles' then
    insert into public.hoteles (nombre, ciudad, direccion, desde, hasta, checkin, checkout, confirmacion, costo_eur, origen, editado_por, ingesta_clave)
    select r.nombre, coalesce(r.ciudad, ''), r.direccion, r.desde, r.hasta, r.checkin, r.checkout, r.confirmacion, r.costo_eur, 'correo', p_quien, r.ingesta_clave
    from jsonb_populate_record(null::public.hoteles, p_fila) r
    on conflict (ingesta_clave) do nothing returning id into v_id;
  elsif p_tabla = 'traslados' then
    insert into public.traslados (d, de, a, sale, llega, medio, boleto, origen, editado_por, ingesta_clave)
    select r.d, r.de, r.a, r.sale, r.llega, r.medio, r.boleto, 'correo', p_quien, r.ingesta_clave
    from jsonb_populate_record(null::public.traslados, p_fila) r
    on conflict (ingesta_clave) do nothing returning id into v_id;
  elsif p_tabla = 'plan' then
    insert into public.plan (d, h, quien, txt, lugar, reservado, nota, origen, editado_por, ingesta_clave)
    select r.d, r.h, coalesce(r.quien, 'ambos'), r.txt, r.lugar, r.reservado, r.nota, 'correo', p_quien, r.ingesta_clave
    from jsonb_populate_record(null::public.plan, p_fila) r
    on conflict (ingesta_clave) do nothing returning id into v_id;
  else raise exception 'tabla';
  end if;
  return v_id;
end $$;

-- [cierre A1] Ingesta de UNA reserva (la misma lógica que tenía guardarReserva en ingest/logica.js, ahora dentro de la transacción verificada).
-- p_item lo arma itemReserva() en ingest/logica.js:
--   {descartar: motivo}                                   → descarte cierto (fecha legible fuera del viaje); no escribe nada.
--   {por_confirmar: true, motivo, huella, propuesta}      → bandeja (modelo, incompleta, cancelación, sin fecha legible).
--   {tabla, fila, clave?, parecido?}                      → plan, hoteles o traslados:
--      misma ingesta_clave viva = repetida; borrada = «reingreso» por confirmar (no revive sola);
--      identidad con código (clave) viva = repetida; solo borrada = «reingreso»;
--      se inserta; 23505 (identidad con código) = repetida; sin código y parecida a otra viva = se guardan LAS DOS + «posible_duplicado».
-- Solo la llama public.ingresar_reservas_verificado (codex_sql.sql, «[cierre A1]»). Un candado único serializa la ingesta de reservas (volumen mínimo).
create or replace function private.condicion_jsonb(p_obj jsonb) returns text
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; c text := '';
begin
  for k, v in select e.key, e.value from jsonb_each(coalesce(p_obj, '{}'::jsonb)) e loop
    c := c || case when jsonb_typeof(v) = 'null' then format(' and %I is null', k) else format(' and to_jsonb(%I) = %L::jsonb', k, v::text) end;
  end loop;
  return c;
end $$;
create or replace function private.ingresar_reserva(p_rol text, p_item jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tabla text := p_item->>'tabla'; v_fila jsonb := p_item->'fila'; v_clave text;
  v_id text; v_borrado timestamptz; v_vivo boolean; v_borrada text; v_nuevo uuid; v_otro text;
begin
  if p_rol is null or p_rol not in ('osv', 'lau') then raise exception 'rol'; end if;
  perform private.bloquear('insieme:reservas');
  if p_item ? 'descartar' then
    return jsonb_build_object('guardada', false, 'motivo', p_item->>'descartar');
  end if;
  if (p_item->>'por_confirmar') = 'true' then
    if coalesce(p_item->>'huella', '') = '' then raise exception 'huella'; end if;
    -- [modo sin llaves] recorte: texto del correo ya enmascarado por ingest (motivo 'sin_modelo'); se recorta otra vez aquí por si acaso.
    insert into public.por_confirmar (tipo, rol, huella, motivo, recorte, propuesta)
    values ('reserva', p_rol, p_item->>'huella', coalesce(nullif(p_item->>'motivo', ''), 'sin_motivo'), left(p_item->>'recorte', 280), p_item->'propuesta')
    on conflict (huella) do nothing;
    return jsonb_build_object('guardada', false, 'por_confirmar', true, 'motivo', coalesce(nullif(p_item->>'motivo', ''), 'sin_motivo'));
  end if;
  if v_tabla is null or v_tabla not in ('hoteles', 'traslados', 'plan') or jsonb_typeof(v_fila) is distinct from 'object' then raise exception 'tabla'; end if;
  v_clave := v_fila->>'ingesta_clave';
  if coalesce(v_clave, '') = '' then raise exception 'ingesta_clave'; end if;
  -- 1. El mismo mensaje y posición.
  execute format('select id::text, borrado from public.%I where ingesta_clave = $1 limit 1', v_tabla) into v_id, v_borrado using v_clave;
  if v_id is not null and v_borrado is null then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
  if v_id is not null then v_borrada := v_id; end if;
  -- 2. La identidad con código (solo si la reserva trae código).
  if v_borrada is null and jsonb_typeof(p_item->'clave') = 'object' then
    execute format('select bool_or(borrado is null), min(id::text) filter (where borrado is not null) from (select id, borrado from public.%I where true%s limit 5) t',
                   v_tabla, private.condicion_jsonb(p_item->'clave')) into v_vivo, v_borrada;
    if coalesce(v_vivo, false) then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
  end if;
  -- Llegó de nuevo una reserva que alguien borró: no revive sola, se pregunta.
  if v_borrada is not null then
    insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
    values ('reingreso', p_rol, 'reingreso:' || v_tabla || ':' || v_borrada || ':' || v_clave, 'reingreso_de_reserva_borrada', v_tabla, v_borrada, jsonb_build_object('fila', v_fila))
    on conflict (huella) do nothing;
    return jsonb_build_object('guardada', false, 'por_confirmar', true, 'motivo', 'reingreso_de_reserva_borrada');
  end if;
  -- 3. Se inserta.
  begin
    v_nuevo := private.insertar_reserva(v_tabla, v_fila, p_rol);
  exception when unique_violation then
    return jsonb_build_object('guardada', false, 'motivo', 'duplicate');   -- solo hay índice único de negocio CON código: duplicado cierto
  end;
  if v_nuevo is null then return jsonb_build_object('guardada', false, 'motivo', 'duplicate'); end if;
  -- 4. Sin código: si se parece a otra viva, se guardan las dos y se pregunta.
  if jsonb_typeof(p_item->'parecido') = 'object' then
    execute format('select id::text from public.%I where borrado is null and id <> $1%s limit 1', v_tabla, private.condicion_jsonb(p_item->'parecido'))
      into v_otro using v_nuevo;
    if v_otro is not null then
      insert into public.por_confirmar (tipo, rol, huella, motivo, ref_tabla, ref_id, propuesta)
      values ('posible_duplicado', p_rol, 'dup:' || v_tabla || ':' || v_nuevo::text, 'reserva_parecida_sin_codigo', v_tabla, v_nuevo::text, jsonb_build_object('otro', v_otro))
      on conflict (huella) do nothing;
      return jsonb_build_object('guardada', true, 'tabla', v_tabla, 'posible_duplicado', true);
    end if;
  end if;
  return jsonb_build_object('guardada', true, 'tabla', v_tabla);
end $$;
revoke all on function private.condicion_jsonb(jsonb) from public, anon, authenticated, service_role;
revoke all on function private.ingresar_reserva(text, jsonb) from public, anon, authenticated, service_role; -- [cierre A1] solo por ingresar_reservas_verificado
revoke all on function private.cambiar_borrado(text, text, timestamptz) from public, anon, authenticated;
revoke all on function private.insertar_reserva(text, jsonb, text) from public, anon, authenticated;
create or replace function public.resolver_por_confirmar(p_id uuid, p_decision text, p_datos jsonb default null) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.por_confirmar; yo text := private.mi_rol(); f jsonb;
begin
  if yo is null then raise exception 'no_miembro'; end if;
  if p_decision not in ('confirmar', 'descartar') then raise exception 'decision'; end if;
  select * into r from public.por_confirmar where id = p_id for update;
  if not found then raise exception 'no_existe'; end if;
  if r.estado <> 'pendiente' then return r.estado; end if;
  if r.tipo = 'pago' and r.rol is distinct from yo then raise exception 'solo_quien_paga'; end if;
  if p_decision = 'confirmar' then
    if r.tipo = 'pago' then
      f := coalesce(p_datos, r.propuesta, '{}'::jsonb);
      if not (jsonb_typeof(f->'monto') = 'number' and (f->>'monto')::numeric > 0 and (f->>'monto')::numeric <= 1000000 and coalesce(f->>'moneda', '') in ('EUR', 'USD', 'MXN', 'CAD')) then raise exception 'datos_pago'; end if;
      insert into public.pagos (fecha, monto, moneda, comercio, fuente, monto_eur, tc_eur, pagado_por, huella, bruto, editado_por)
      values (coalesce((f->>'fecha')::timestamptz, r.creado), (f->>'monto')::numeric, f->>'moneda', left(f->>'comercio', 80), 'por_confirmar',
              case when f->>'moneda' = 'EUR' then (f->>'monto')::numeric end, case when f->>'moneda' = 'EUR' then 1 end,
              r.rol, 'pc:' || r.huella, jsonb_build_object('por_confirmar', r.id, 'motivo', r.motivo), yo)
      on conflict (huella) do nothing;
    elsif r.tipo = 'reserva' then
      f := coalesce(p_datos, r.propuesta);
      if f is null or coalesce(f->>'tabla', '') = '' or jsonb_typeof(f->'fila') is distinct from 'object' then raise exception 'datos_reserva'; end if;
      perform private.insertar_reserva(f->>'tabla', f->'fila', yo);
    elsif r.tipo = 'reingreso' then
      perform private.cambiar_borrado(r.ref_tabla, r.ref_id, null);
    elsif r.tipo = 'posible_duplicado' then
      perform private.cambiar_borrado(r.ref_tabla, r.ref_id, now());
    end if;
  end if;
  update public.por_confirmar set estado = case when p_decision = 'confirmar' then 'confirmado' else 'descartado' end, resuelto_por = yo, resuelto_en = now() where id = p_id;
  return case when p_decision = 'confirmar' then 'confirmado' else 'descartado' end;
end $$;
revoke all on function public.resolver_por_confirmar(uuid, text, jsonb) from public, anon;
grant execute on function public.resolver_por_confirmar(uuid, text, jsonb) to authenticated;

-- ===== A6: la bitácora de pagos copia SOLO una lista explícita de columnas (nunca `bruto`, ni las que se añadan en el futuro sin revisarlas) =====
create or replace function private.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q text := coalesce(private.mi_rol(), current_user);
        permitidas text[] := array['id','fecha','monto','moneda','monto_mxn','comercio','fuente','monto_eur','tc_eur','pagado_por','reparto','ciudad','plan_id','slot_id','previo','nota','huella','borrado','editado_por','editado'];
        v_antes jsonb; v_despues jsonb;
begin
  v_antes := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_despues := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  if tg_table_name = 'pagos' then
    v_antes := (select jsonb_object_agg(k, v) from jsonb_each(v_antes) e(k, v) where k = any(permitidas));
    v_despues := (select jsonb_object_agg(k, v) from jsonb_each(v_despues) e(k, v) where k = any(permitidas));
  end if;
  insert into public.bitacora(tabla, fila, accion, quien, antes, despues)
  values (tg_table_name,
          -- arreglo validación Docker: en un DELETE de perfil/posiciones/votos `new` es null y la fila quedaba sin identificar; se mira también `old`.
          coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'rol', to_jsonb(old)->>'rol', to_jsonb(new)->>'slot_id', to_jsonb(old)->>'slot_id'),
          tg_op, q, v_antes, v_despues);
  return coalesce(new, old);
end $$;
-- Imágenes históricas: PRIMERO verificar si existen (no se limpia sin mirar). Correr a mano y decidir:
--   select count(*) from public.bitacora where tabla = 'pagos' and (antes ? 'bruto' or despues ? 'bruto');
--   select id, left(coalesce(despues->'bruto', antes->'bruto')::text, 200) from public.bitacora where tabla = 'pagos' and (antes ? 'bruto' or despues ? 'bruto') limit 20;
-- Solo si traen texto del aviso del banco (formato anterior):
--   update public.bitacora set antes = antes - 'bruto', despues = despues - 'bruto' where tabla = 'pagos';
-- [ronda 5] A6: conteo de imágenes históricas de bitácora con `bruto` (correr a mano ANTES de abrir el acceso; la carrera se prueba en Docker):
--   select count(*) as imagenes_con_bruto, count(*) filter (where coalesce(antes->'bruto', despues->'bruto') ?| array['texto', 'text', 'titulo', 'title']) as con_texto_del_aviso
--     from public.bitacora where tabla = 'pagos' and (antes ? 'bruto' or despues ? 'bruto');

-- [ronda 4] plan: la identidad incluye la nota («Booking <código>»): dos entradas al mismo museo y hora con confirmaciones distintas son dos reservas.
-- ===== M5: identidad de negocio única (cierra la carrera entre mensajes distintos) =====
-- La identidad incluye PROVEEDOR y HORA: el mismo código lo pueden repetir dos hoteles distintos, y un mismo boleto cubre trayectos a otra hora.
--   hoteles:   (nombre, confirmación, entrada)               traslados: (boleto, día, origen, destino, hora de salida, medio/proveedor)
--   plan:      (día, hora, texto) solo de reservas leídas del correo
-- Antes de CADA índice único, un bloque cuenta los grupos duplicados y ABORTA con un mensaje claro (si no, el índice haría fallar toda la transacción sin explicar).
-- ingest/index.ts y agente/index.ts tratan el 23505 como «repetida» (guardarReserva).
do $$
declare n int;
begin
  select count(*) into n from (select 1 from public.hoteles where confirmacion is not null and borrado is null group by lower(nombre), confirmacion, desde having count(*) > 1) d;
  if n > 0 then raise exception 'hoteles_identidad_negocio: % grupos de hoteles duplicados (nombre, confirmacion, desde). Revisa y borra o corrige con: select lower(nombre), confirmacion, desde, count(*) from public.hoteles where confirmacion is not null and borrado is null group by 1, 2, 3 having count(*) > 1', n; end if;
end $$;
create unique index if not exists hoteles_identidad_negocio on public.hoteles (lower(nombre), confirmacion, desde) where confirmacion is not null and borrado is null;

do $$
declare n int;
begin
  select count(*) into n from (select 1 from public.traslados where boleto is not null and boleto <> 'in the email' and borrado is null group by boleto, d, de, a, coalesce(sale, ''), coalesce(lower(medio), '') having count(*) > 1) d;
  if n > 0 then raise exception 'traslados_identidad_negocio: % grupos de traslados duplicados (boleto, d, de, a, sale, medio). Revisa con: select boleto, d, de, a, sale, medio, count(*) from public.traslados where boleto is not null and boleto <> ''in the email'' and borrado is null group by 1, 2, 3, 4, 5, 6 having count(*) > 1', n; end if;
end $$;
create unique index if not exists traslados_identidad_negocio on public.traslados (boleto, d, de, a, coalesce(sale, ''), coalesce(lower(medio), '')) where boleto is not null and boleto <> 'in the email' and borrado is null;

-- [ronda 5] plan: identidad SOLO con código («Booking <código>» en nota). Dos entradas sin código al mismo nombre y hora son dos reservas posibles:
-- se guardan las dos y la repetición posible queda «por confirmar» (ingest/logica.js guardarReserva). Se rehace el índice por si existía sin esa condición.
drop index if exists public.plan_identidad_correo;
do $$
declare n int;
begin
  select count(*) into n from (select 1 from public.plan where origen in ('correo', 'correo_llm') and borrado is null and nota is not null group by d, h, lower(txt), nota having count(*) > 1) d;
  if n > 0 then raise exception 'plan_identidad_correo: % grupos de reservas de correo duplicadas en plan (d, h, txt, nota con código). Revisa con: select d, h, lower(txt), nota, count(*) from public.plan where origen in (''correo'', ''correo_llm'') and borrado is null and nota is not null group by 1, 2, 3, 4 having count(*) > 1', n; end if;
end $$;
create unique index if not exists plan_identidad_correo on public.plan (d, h, lower(txt), nota) where origen in ('correo', 'correo_llm') and borrado is null and nota is not null;

-- ===== A7: el place_id de una sugerencia en un campo propio (hoy viaja dentro del texto «… [place_id]») =====
alter table public.sugerencias add column if not exists place_id text;

-- ===== [ronda 5] M7/A10: las evidencias SOLO SE AGREGAN. Nada se borra ni se reemplaza por una lectura nueva (206, truncada, vacía o con extracción
-- incompleta ya no pueden borrar nada); lo viejo vence solo (caduca). De texto libre solo entran CITAS (valor.tipo = 'cita', «no verificado»);
-- las afirmaciones solo como dato estructurado del proveedor (tipo_fuente 'places', valor.tipo = 'dato_proveedor'). Una cita igual se refresca.
drop function if exists public.reemplazar_evidencias_fuentes(text, text[], jsonb);
drop function if exists public.reemplazar_evidencias(text, text[], jsonb);
create or replace function public.agregar_evidencias(p_lugar text, p_filas jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int := 0; f jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('evidencias:' || p_lugar));
  for f in select value from jsonb_array_elements(coalesce(p_filas, '[]'::jsonb)) loop
    if f->>'lugar_id' is distinct from p_lugar or coalesce(f->>'tipo_fuente', '') not in ('web_oficial', 'resena', 'places') then raise exception 'evidencia_fuera_de_lugar'; end if;
    if (f->>'tipo_fuente' in ('web_oficial', 'resena') and f->'valor'->>'tipo' is distinct from 'cita')
       or (f->>'tipo_fuente' = 'places' and f->'valor'->>'tipo' is distinct from 'dato_proveedor') then raise exception 'evidencia_no_permitida'; end if;
    update public.evidencias set valor = f->'valor', verificado = (f->>'verificado')::timestamptz, caduca = (f->>'caduca')::timestamptz
     where lugar_id = p_lugar and campo = f->>'campo' and fuente_url = f->>'fuente_url' and fragmento = f->>'fragmento';
    if not found then
      insert into public.evidencias (lugar_id, campo, valor, fragmento, fuente_url, tipo_fuente, verificado, caduca)
      values (p_lugar, f->>'campo', f->'valor', f->>'fragmento', f->>'fuente_url', f->>'tipo_fuente', (f->>'verificado')::timestamptz, (f->>'caduca')::timestamptz);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.agregar_evidencias(text, jsonb) from public, anon, authenticated;
grant execute on function public.agregar_evidencias(text, jsonb) to service_role;
-- Lo que versiones anteriores guardaron como HECHO derivado de texto libre («Solo efectivo», «La reserva abre N días antes»…) pasa a cita no verificada.
update public.evidencias set valor = jsonb_build_object('tipo', 'cita', 'verificado', false, 'tema', campo, 'formato_anterior', valor)
 where tipo_fuente in ('web_oficial', 'resena') and coalesce(valor->>'tipo', '') <> 'cita';

-- ===== M8 + [ronda 5]: el vigía. Una alerta SOLO se da de baja por (a) su cancelación explícita en la fuente (p_cancelar: claves de origen, bruto->>'clave')
-- o (b) porque venció su propia hora de fin (la menor entre `hasta` y el fin de su día del viaje). Que una alerta no aparezca en una lectura (vacía,
-- parcial, otro prefijo XML) NO da de baja nada. Cada corrida aplicada queda en vigia_corridas, haya altas, solo bajas o nada: una corrida más vieja
-- que la última aplicada devuelve 'obsoleto' y no pisa nada (cierra la resurrección por `max(revisado)` que dejaba una baja sin marca).
drop function if exists public.vigia_aplicar(text, jsonb, text[], timestamptz, integer);
create table if not exists public.vigia_corridas (
  prefijo text primary key, revisado timestamptz not null, altas int not null default 0, bajas int not null default 0, aplicado timestamptz not null default now()
);
alter table public.vigia_corridas enable row level security;
revoke all on public.vigia_corridas from anon, authenticated;
create or replace function public.vigia_aplicar(p_prefijo text, p_filas jsonb, p_cancelar text[], p_revisado timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare altas int := 0; canceladas int := 0; vencidas int := 0; ultimo timestamptz; v_inicio date;
begin
  if p_prefijo !~ '^[a-z]+:$' then raise exception 'prefijo'; end if;
  if p_revisado is null then raise exception 'revisado'; end if;
  perform pg_advisory_xact_lock(hashtext('vigia:' || p_prefijo));
  select revisado into ultimo from public.vigia_corridas where prefijo = p_prefijo;
  if ultimo is null then select max(revisado) into ultimo from public.entorno where id like p_prefijo || '%'; end if; -- antes de la primera corrida registrada
  if ultimo is not null and ultimo > p_revisado then return to_jsonb('obsoleto'::text); end if;
  insert into public.entorno (id, tipo, ciudad, d, desde, hasta, titulo, accion, para, severidad, fuente, revisado, afecta, bruto, borrado)
    select f.id, f.tipo, f.ciudad, f.d, f.desde, f.hasta, f.titulo, f.accion, coalesce(f.para, 'ambos'), coalesce(f.severidad, 'info'), f.fuente, p_revisado, coalesce(f.afecta, '[]'::jsonb), f.bruto, null
    from jsonb_populate_recordset(null::public.entorno, coalesce(p_filas, '[]'::jsonb)) f
    where f.id like p_prefijo || '%'
  on conflict (id) do update set tipo = excluded.tipo, ciudad = excluded.ciudad, d = excluded.d, desde = excluded.desde, hasta = excluded.hasta, titulo = excluded.titulo,
    accion = excluded.accion, para = excluded.para, severidad = excluded.severidad, fuente = excluded.fuente, revisado = excluded.revisado, afecta = excluded.afecta, bruto = excluded.bruto, borrado = null;
  get diagnostics altas = row_count;
  update public.entorno set borrado = p_revisado
   where borrado is null and id like p_prefijo || '%' and bruto->>'clave' = any (coalesce(p_cancelar, '{}'::text[]));
  get diagnostics canceladas = row_count;
  -- Fin del día d del viaje: año y mes salen de public.viaje (id = 1, inicio), nunca del código (el repo es público).
  -- Sin la tabla o sin la fila, ese criterio no aplica (null): solo cuenta `hasta`, y no se da de baja nada por el día.
  if to_regclass('public.viaje') is not null then
    execute 'select inicio from public.viaje where id = 1' into v_inicio;
  end if;
  update public.entorno set borrado = p_revisado
   where borrado is null and id like p_prefijo || '%'
     and least(hasta, case when v_inicio is not null and d between 1 and 31
                           then ((date_trunc('month', v_inicio)::date + (d - 1))::timestamp at time zone 'Europe/Rome') + interval '1 day' end) < p_revisado;
  get diagnostics vencidas = row_count;
  insert into public.vigia_corridas (prefijo, revisado, altas, bajas, aplicado) values (p_prefijo, p_revisado, altas, canceladas + vencidas, now())
  on conflict (prefijo) do update set revisado = excluded.revisado, altas = excluded.altas, bajas = excluded.bajas, aplicado = excluded.aplicado;
  return jsonb_build_object('altas', altas, 'bajas', canceladas + vencidas, 'canceladas', canceladas, 'vencidas', vencidas);
end $$;
revoke all on function public.vigia_aplicar(text, jsonb, text[], timestamptz) from public, anon, authenticated;
grant execute on function public.vigia_aplicar(text, jsonb, text[], timestamptz) to service_role;

commit;
