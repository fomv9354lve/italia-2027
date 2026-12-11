# Road to 9.0 · m_seguridad_cuenta contra la base LOCAL (Supabase en Docker, API 55421) con las cuentas a@, b@ y c@prueba.local
# (c@ NO es miembro). Cubre T27 (dos sesiones reales editando la misma fila), T25 (restaurar y ventana de 30 días), T28 (C y
# permisos de A sobre cosas de B) y T35 (cerrar sesión y credencial revocada). Todo lo que crea lleva el prefijo m_ y se borra al final.
# Requiere la migración 2026-12-10_r9_m_seguridad_cuenta.sql aplicada. No reinicia ni borra datos ajenos.
# Correr: nice -n 15 python3 scripts/prueba_p9_seguridad_local.py "$PWD"
import json, os, re, subprocess, sys, urllib.request, urllib.error, uuid
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
API = 'http://127.0.0.1:55421'; CLAVE = 'clave-prueba-123'; DB = 'supabase_db_insieme_ronda_app'
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1; print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def sql(q):
    r = subprocess.run(['docker', 'exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True); return (r.stdout + r.stderr).strip()
def pide(ruta, cuerpo=None, token=None, metodo=None, extra=None):
    h = {'apikey': ANON, 'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {}), **(extra or {})}
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, method=metodo, headers=h)
    try:
        x = urllib.request.urlopen(r, timeout=15); t = x.read().decode(); return x.status, (json.loads(t) if t.strip() else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: return e.code, json.loads(t)
        except Exception: return e.code, t[:200]
def entra(e):
    c, j = pide('/auth/v1/token?grant_type=password', {'email': e, 'password': CLAVE}); return j if c == 200 else None
if sql('select 1') != '1': print('BLOCKED: la base local no está arriba'); sys.exit(2)
if sql("select 1 from pg_proc where proname = 'restaurar_fila'") != '1': print('BLOCKED: falta aplicar la migración r9_m_seguridad_cuenta'); sys.exit(2)
A, B, C = entra('a@prueba.local'), entra('b@prueba.local'), entra('c@prueba.local')
if not (A and B and C): print('BLOCKED: no se pudo entrar con a@, b@ y c@'); sys.exit(2)
tA, tB, tC = A['access_token'], B['access_token'], C['access_token']
ID = str(uuid.uuid4()); ID2 = str(uuid.uuid4())
PREF = {'prefer': 'return=representation'}
try:
    # ---------- T27: dos sesiones reales sobre la misma fila ----------
    c, d = pide('/rest/v1/plan', {'id': ID, 'd': 4, 'h': '10:00', 'txt': 'm_fila'}, token=tA, extra=PREF); ok('T27 A crea una fila de prueba', c in (200, 201), (c, d))
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}&select=editado,txt', token=tA); leido = d[0]['editado']
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}', {'txt': 'm_de_B'}, token=tB, metodo='PATCH', extra=PREF); ok('T27 B edita la fila', c == 200 and d and d[0]['txt'] == 'm_de_B', (c, d))
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}', {'txt': 'm_de_A_vieja', 'base_editado': leido}, token=tA, metodo='PATCH', extra=PREF)
    ok('T27 A escribe con la revisión que leyó (ya vieja): el servidor rechaza con 409 y no pisa', c == 409 and (d or {}).get('code') == 'PT409' and sql(f"select txt from plan where id = '{ID}'") == 'm_de_B', (c, d))
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}', {'txt': 'm_cliente_publicado'}, token=tA, metodo='PATCH', extra=PREF)
    ok('T27 compatibilidad: el cliente publicado, que no manda revisión, sigue guardando', c == 200 and sql(f"select txt from plan where id = '{ID}'") == 'm_cliente_publicado', (c, d))
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}&select=editado', token=tA); vigente = d[0]['editado']
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}', {'txt': 'm_con_revision_al_dia', 'base_editado': vigente}, token=tA, metodo='PATCH', extra=PREF)
    ok('T27 con la revisión al día sí guarda, y la revisión enviada no se almacena', c == 200 and sql(f"select base_editado is null from plan where id = '{ID}'") == 't', (c, d))
    c, d = pide('/rest/v1/plan?on_conflict=id', {'id': ID, 'd': 4, 'h': '10:00', 'txt': 'm_upsert_viejo', 'base_editado': leido}, token=tB, metodo='POST', extra={'prefer': 'resolution=merge-duplicates,return=representation'})
    ok('T27 un upsert con revisión vieja también se rechaza', c == 409, (c, d))
    # ---------- T25: quitar, restaurar dos veces, 30 días ----------
    pide(f'/rest/v1/plan?id=eq.{ID}', {'borrado': '2026-12-10T10:00:00Z'}, token=tA, metodo='PATCH')
    r1 = pide('/rest/v1/rpc/restaurar_fila', {'p_tabla': 'plan', 'p_id': ID}, token=tB); r2 = pide('/rest/v1/rpc/restaurar_fila', {'p_tabla': 'plan', 'p_id': ID}, token=tB)
    ok('T25 restaurar_fila dos veces: la primera restaura, la segunda no hace nada', r1[0] == 200 and r1[1]['restaurado'] is True and r2[0] == 200 and r2[1]['ya_vigente'] is True, (r1, r2))
    ok('T25 sigue habiendo una sola fila', sql(f"select count(*) from plan where txt like 'm_%' and id = '{ID}'") == '1')
    sql(f"update plan set borrado = now() - interval '31 days' where id = '{ID}'")
    r = pide('/rest/v1/rpc/restaurar_fila', {'p_tabla': 'plan', 'p_id': ID}, token=tB); ok('T25 a los 31 días la API no deja restaurar', r[0] >= 400 and '30 días' in json.dumps(r[1], ensure_ascii=False), r)
    c, d = pide(f'/rest/v1/plan?id=eq.{ID}', {'borrado': None}, token=tB, metodo='PATCH', extra=PREF); ok('T25 ni por PATCH directo', c >= 400 and sql(f"select borrado is not null from plan where id = '{ID}'") == 't', (c, d))
    r = pide('/rest/v1/rpc/restaurar_fila', {'p_tabla': 'plan', 'p_id': ID}, token=tC); ok('T28 C (no miembro) no restaura nada', r[0] >= 400, r)
    # ---------- T28: A sobre cosas de B, y C ----------
    c, d = pide('/rest/v1/perfil?rol=eq.lau', {'respuestas': {'m_x': 1}}, token=tA, metodo='PATCH', extra=PREF)
    ok('T28 A no cambia por la API el perfil de B', not (c == 200 and d), (c, d))
    c, d = pide('/rest/v1/rpc/borrar_mi_cuenta', {'p_confirmar': ''}, token=tC); ok('T28 C no ejecuta el borrado de cuenta', c >= 400 and 'miembros' in json.dumps(d, ensure_ascii=False).lower(), (c, d))
    c, d = pide('/rest/v1/rpc/borrar_mi_cuenta', {'p_confirmar': ''}, token=tA); ok('B04.5 sin la palabra de confirmación no se borra la cuenta de A (la función existe)', c == 400 and 'confirmaci' in json.dumps(d, ensure_ascii=False), (c, d))
    ok('B04.5 la cuenta de A sigue ahí', sql("select count(*) from auth.users where email = 'a@prueba.local'") == '1')
    # ---------- T35: cerrar sesión ----------
    S = entra('a@prueba.local'); ts = S['access_token']
    c, d = pide('/rest/v1/plan?select=id&limit=1', token=ts); ok('T35 antes de cerrar sesión el token lee', c == 200 and len(d) == 1, (c, d))
    pide('/auth/v1/logout', None, token=ts, metodo='POST'); c, d = pide('/rest/v1/plan?select=id&limit=1', token=ts)
    ok('T35 tras cerrar sesión el mismo token ya no lee datos del viaje', c in (401, 403) or d == [], (c, d))
    c, d = pide('/auth/v1/token?grant_type=refresh_token', {'refresh_token': S['refresh_token']}); ok('T35 el token de renovación tampoco sirve', c >= 400, c)
    # cierre con alcance local: la otra sesión sigue
    S1, S2 = entra('a@prueba.local'), entra('a@prueba.local')
    pide('/auth/v1/logout?scope=local', None, token=S1['access_token'], metodo='POST')
    c1, d1 = pide('/rest/v1/plan?select=id&limit=1', token=S1['access_token']); c2, d2 = pide('/rest/v1/plan?select=id&limit=1', token=S2['access_token'])
    ok('B04.6 cerrar con alcance local corta esta sesión y deja la otra', (c1 in (401, 403) or d1 == []) and c2 == 200 and len(d2) == 1, (c1, c2))
    # ---------- S05.6 / T35: credencial de pagos revocada ----------
    c, sec = pide('/rest/v1/rpc/emitir_credencial', {'p_alcance': 'pagos', 'p_nombre': 'm_prueba'}, token=tB)
    v1 = sql(f"set role service_role; select public.verificar_credencial('{sec}', 'pagos')") if isinstance(sec, str) else 'x'
    pide('/rest/v1/rpc/revocar_credencial', {'p_alcance': 'pagos'}, token=tB)
    v2 = sql(f"set role service_role; select public.verificar_credencial('{sec}', 'pagos')") if isinstance(sec, str) else 'x'
    ok('S05.6/T35 la credencial vale antes y deja de valer tras revocarla (la entrada de datos nuevos se corta)', v1.splitlines()[-1].strip() == 'lau' and v2.splitlines()[-1].strip() in ('', 'SET'), (v1, v2))
finally:
    sql(f"delete from plan where id in ('{ID}', '{ID2}')"); sql("delete from private.credenciales where nombre = 'm_prueba'")
print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron'); sys.exit(1 if fallas else 0)
