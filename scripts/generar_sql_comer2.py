#!/usr/bin/env python3
"""Genera datos/aplicar/5_comer2.sql (solo evidencias + un UPDATE de tanque; idempotente; NO lo aplica) desde datos/tipo_local_osm.json y las franjas de
datos/comida_verificada_*.json. Los ids son los mismos uuid v5 que usa scripts/migrar_portal.mjs. Uso: python3 scripts/generar_sql_comer2.py"""
import json, hashlib, uuid
def uid(clave):
    h = bytearray(hashlib.sha1(('italia2027:' + clave).encode()).digest()[:16]); h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80
    x = bytes(h).hex(); return f'{x[:8]}-{x[8:12]}-{x[12:16]}-{x[16:20]}-{x[20:32]}'
def q(v): return "$q$" + (v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)) + "$q$"
tl = json.load(open('datos/tipo_local_osm.json'))
filas, pec, tanque = [], [], []
for t in tl:
    url = 'https://www.openstreetmap.org/' + t['osm']
    frag = f"OpenStreetMap {t['osm']}: amenity={t['amenity']}" + (f", cuisine={t['cocina']}" if t['cocina'] else '') + (f", diet:vegan={t['vegan']}" if t['vegan'] else '') + (f", diet:vegetarian={t['veg']}" if t['veg'] else '')
    val = {'fuente': 'osm', 'osm': t['osm'], 'amenity': t['amenity'], 'cocina': t['cocina'], 'veg': t['veg'], 'vegan': t['vegan']}
    filas.append((uid(f"ev:{t['id']}:tipo_local:0"), t['id'], 'tipo_local', val, frag, url))
    if t['base']:
        f2 = (f"OpenStreetMap {t['osm']}: cocina 100 % vegetariana o vegana (diet:vegan={t['vegan']}, diet:vegetarian={t['veg']}): no hay mariscos vivos que mantener." if t['base'] == 'tipo_local' else f"OpenStreetMap {t['osm']}: amenity={t['amenity']} (local de paso o mostrador): una pecera no tiene sentido.")
        pec.append((uid(f"ev:{t['id']}:alerta:pecera:0"), t['id'], 'alerta:pecera', {'valor': 'no', 'base': t['base']}, f2, url))
        if t['base'] == 'tipo_local': tanque.append(t['id'])
ids = [f[1] for f in filas]
ver = []
for f in ('norte', 'sur'):
    for r in json.load(open(f'datos/comida_verificada_{f}.json')):
        if (r.get('horario') or {}).get('franjas'): ver.append((r['id'], r['horario']['franjas']))
o = ['-- Ola 4 · comer2 (C4, C7, C9, C3). Solo evidencias nuevas y un UPDATE de lugares.tanque; idempotente; NO aplicado. Generado por scripts/generar_sql_comer2.py.',
     '-- C4: no existe un campo interno para las notas del proceso (p. ej. «no se pudo releer: 403»); la app las oculta al presentar. No se borra nada.',
     'begin;']
vals = lambda rs: ',\n'.join(f"  ('{i}'::uuid, '{l}', '{c}', {q(v)}::jsonb, {q(fr)}, '{u}', 'resena', '2026-12-09T00:00:00Z'::timestamptz, '2027-04-30T00:00:00Z'::timestamptz)" for i, l, c, v, fr, u in rs)
for nombre, rs in (('tipo_local (OSM: bar, café, cocina vegetariana)', filas), ('pecera por tipo de local (OSM)', pec)):
    if not rs: continue
    o.append(f'-- {nombre}\ninsert into public.evidencias (id, lugar_id, campo, valor, fragmento, fuente_url, tipo_fuente, verificado, caduca)\nselect e.* from (values\n{vals(rs)}\n) as e(id, lugar_id, campo, valor, fragmento, fuente_url, tipo_fuente, verificado, caduca)\nwhere exists (select 1 from public.lugares l where l.id = e.lugar_id)\non conflict (id) do update set valor = excluded.valor, fragmento = excluded.fragmento, fuente_url = excluded.fuente_url, verificado = excluded.verificado, caduca = excluded.caduca;')
if tanque: o.append("update public.lugares set tanque = false where id in (" + ', '.join(f"'{t}'" for t in tanque) + ") and tanque is distinct from false;")
o.append('-- horarios estructurados (franjas por día de semana, 0=domingo) de los verificados, desde OpenStreetMap; se suman a la evidencia horario existente')
for i, fr in ver: o.append(f"update public.evidencias set valor = coalesce(valor, '{{}}'::jsonb) || jsonb_build_object('franjas', {q(fr)}::jsonb) where lugar_id = '{i}' and campo = 'horario';")
o.append(f"""do $$ begin
  if (select count(*) from public.evidencias where campo = 'tipo_local' and lugar_id = any (array[{', '.join("'"+i+"'" for i in ids)}])) < (select count(*) from public.lugares where id = any (array[{', '.join("'"+i+"'" for i in ids)}])) then raise exception 'comer2: faltan evidencias tipo_local'; end if;
  if (select count(*) from public.evidencias where campo = 'horario' and valor ? 'franjas' and lugar_id = any (array[{', '.join("'"+i+"'" for i, _ in ver)}])) < {len(ver)} then raise exception 'comer2: faltan franjas de horario'; end if;
end $$;
commit;""")
open('datos/aplicar/5_comer2.sql', 'w').write('\n'.join(o) + '\n')
print(len(filas), len(pec), len(tanque), len(ver))
