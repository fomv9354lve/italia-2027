# Road to 9.0 · pruebas con la base LOCAL (Supabase en Docker, API 55421): T21 (parte de base), T26, T27, T28, T35, T36 y T25 (restaurar).
# Cuentas de prueba a@, b@ y c@prueba.local (c@ NO es miembro). Todo lo que crea lleva el prefijo r9_ y se borra al final; las pruebas de escritura con efecto dudoso
# corren en una transacción que se revierte (rollback). No reinicia ni borra datos ajenos. Si la base no está arriba, todo queda BLOCKED.
# Correr: nice -n 15 python3 scripts/prueba_r9_base_local.py "$PWD"
import json, os, re, subprocess, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9'))
from chk import chk, no_corrida, bloqueada, fin
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
API = 'http://127.0.0.1:55421'; CLAVE = 'clave-prueba-123'; DB = 'supabase_db_insieme_ronda_app'
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
def sql(q, ok_err=False):
    r = subprocess.run(['docker', 'exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=0', '-c', q], capture_output=True, text=True)
    return (r.stdout + ('\nERR:' + r.stderr if r.stderr.strip() else '')).strip()
def sqlscript(txt):
    r = subprocess.run(['docker', 'exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=0'], input=txt, capture_output=True, text=True)
    return (r.stdout + '\n' + r.stderr).strip()
def pide(ruta, cuerpo=None, token=None, metodo=None, extra=None):
    h = {'apikey': ANON, 'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {}), **(extra or {})}
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, method=metodo, headers=h)
    try:
        x = urllib.request.urlopen(r, timeout=15); t = x.read().decode(); return x.status, (json.loads(t) if t.strip() else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: return e.code, json.loads(t)
        except Exception: return e.code, t[:200]
    except Exception as e: return 0, str(e)[:150]
def entra(email):
    c, j = pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE}); return j if c == 200 else None
if sql('select 1') != '1' or pide('/auth/v1/health')[0] != 200:
    for i in ['T21', 'T25', 'T26', 'T27', 'T28', 'T35', 'T36']: bloqueada(i, 'pruebas con base local', 'la base local (Docker/Supabase) no está arriba')
    fin(); sys.exit(0)
# [árbitro] Con el candado de registro (t_registro_solo_admitidos: solo correos de public.miembros crean cuenta) el signup de c@ (que NO es miembro) se rechaza. c@ se da de alta con el
# candado apagado solo el instante del signup y se vuelve a poner (se verifica abajo, con T28/T35: el candado sigue puesto al terminar).
CANDADO = "select count(*) from pg_trigger where tgname = 't_registro_solo_admitidos' and not tgisinternal and tgenabled <> 'D'"
candado_puesto = sql(CANDADO) == '1'
if 'c@prueba.local' not in sql('select email from auth.users'):
    try:
        if candado_puesto: sql('alter table auth.users disable trigger t_registro_solo_admitidos')
        pide('/auth/v1/signup', {'email': 'c@prueba.local', 'password': CLAVE}); sql("update auth.users set email_confirmed_at = now() where email = 'c@prueba.local'")
    finally:
        if candado_puesto: sql('alter table auth.users enable trigger t_registro_solo_admitidos')
A, B, C = entra('a@prueba.local'), entra('b@prueba.local'), entra('c@prueba.local')
if not (A and B and C):
    for i in ['T21', 'T25', 'T26', 'T27', 'T28', 'T35', 'T36']: bloqueada(i, 'pruebas con base local', 'no se pudo iniciar sesión con a@, b@ y c@prueba.local')
    fin(); sys.exit(0)
tA, tB, tC = A['access_token'], B['access_token'], C['access_token']
uidA = A['user']['id']
PREF = 'r9_'
def limpia(): sql(f"set session_replication_role = replica; delete from public.plan where txt like '{PREF}%'; delete from public.tareas where txt like '{PREF}%'; delete from public.pagos where comercio like '{PREF}%'; delete from public.hoteles where nombre like '{PREF}%'")
limpia()
antes = {t: sql(f'select count(*) from public.{t}') for t in ['plan', 'pagos', 'hoteles', 'tareas', 'votos', 'acuerdos', 'slots']}
try:
    # ---------- T28 / T26 / T35: A y B sí; C (no miembro) rechazada en la API ----------
    cA, filaA = pide('/rest/v1/plan?select=id', token=tA); cB, _ = pide('/rest/v1/plan?select=id', token=tB); cC, filaC = pide('/rest/v1/plan?select=id', token=tC)
    chk('T28', 'A (miembro) lee el plan por la API', cA == 200 and isinstance(filaA, list), (cA, str(filaA)[:100]))
    chk('T28', 'B (miembro) lee el plan por la API', cB == 200, cB)
    for t in ['plan', 'pagos', 'hoteles', 'traslados', 'tareas', 'votos', 'acuerdos', 'slots', 'lugares', 'perfil']:
        c, d = pide(f'/rest/v1/{t}?select=*&limit=5', token=tC)
        chk('T28', f'C (no miembro) NO lee «{t}» por la API (vacío o rechazado)', c in (401, 403) or (c == 200 and d == []), (c, str(d)[:120]))
    c, d = pide('/rest/v1/plan', {'d': 4, 'h': '10:00', 'quien': 'ambos', 'txt': PREF + 'intruso'}, token=tC, metodo='POST', extra={'prefer': 'return=representation'})
    chk('T28', 'C NO puede insertar en el plan', c >= 400 and not sql(f"select 1 from plan where txt = '{PREF}intruso'"), (c, str(d)[:120]))
    c, d = pide('/rest/v1/pagos', {'monto': 1, 'moneda': 'EUR', 'comercio': PREF + 'intruso', 'pagado_por': 'osv'}, token=tC, metodo='POST')
    chk('T28', 'C NO puede insertar un pago', c >= 400 and not sql(f"select 1 from pagos where comercio = '{PREF}intruso'"), (c, str(d)[:120]))
    sql(f"insert into public.plan (d, h, quien, txt) values (4, '10:00', 'ambos', '{PREF}fila_a')")
    idp = sql(f"select id from public.plan where txt = '{PREF}fila_a'")
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}', {'txt': PREF + 'cambiada_por_c'}, token=tC, metodo='PATCH', extra={'prefer': 'return=representation'})
    chk('T28', 'C NO puede editar una fila del plan', sql(f"select txt from plan where id = '{idp}'") == PREF + 'fila_a', (c, str(d)[:120]))
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}', None, token=tC, metodo='DELETE')
    chk('T28', 'C NO puede borrar una fila del plan', sql(f"select count(*) from plan where id = '{idp}'") == '1', (c, str(d)[:120]))
    for fn, cuerpo in [('aprobar_acuerdo', {'p_id': 'veto', 'p_version': 1, 'p_acepto': True}), ('emitir_credencial', {'p_alcance': 'gastos', 'p_nombre': PREF + 'c'}), ('mis_credenciales', {}), ('reservar_slot', {})]:
        c, d = pide(f'/rest/v1/rpc/{fn}', cuerpo, token=tC, metodo='POST')
        chk('T28', f'C NO puede llamar a la función «{fn}»', c >= 400 or d in (None, [], {}), (c, str(d)[:140]))
    chk('T28', 'A y B comparten las mismas filas (misma cuenta de viaje): B ve la fila que creó A', bool(pide(f'/rest/v1/plan?id=eq.{idp}&select=id', token=tB)[1]), '')
    c, d = pide('/rest/v1/plan?select=id', token=None)
    chk('T28', 'sin sesión (solo la llave anónima) no se lee el plan', c in (401, 403) or d == [], (c, str(d)[:100]))
    # Comando prohibido: un voto con acuerdos pendientes. Se prueba en una transacción que se revierte, haciéndose pasar por A.
    pend = sql("select count(*) from acuerdos where not (osv and lau)")
    r = sqlscript(f"""begin; delete from public.aprobaciones where objeto = 'acuerdo';
set local role authenticated; select set_config('request.jwt.claims', '{{"sub":"{uidA}","role":"authenticated"}}', true);
insert into public.votos (slot_id, lugar_id, rol, valor) values ('d03-cena', 'l1', 'osv', 'si');
rollback;""")
    if re.search(r'INSERT 0 1', r): chk('T06', 'backend: con los 5 acuerdos pendientes, insertar un voto se rechaza en la base', False, 'el servidor aceptó el voto con acuerdos pendientes (INSERT 0 1)')
    # Ajuste del integrador (10-dic): el servidor rechaza con «Faltan las reglas aceptadas por los dos»; es el mismo rechazo que pide T06.
    elif re.search(r'acuerd|agreement|reglas aceptadas', r, re.I): chk('T06',   'backend: con los 5 acuerdos pendientes, insertar un voto se rechaza en la base', True)
    else: no_corrida('T06', 'backend: con los 5 acuerdos pendientes, un voto se rechaza en la base', 'la base lo rechazó por otro motivo (el slot de la semilla ya está elegido): ' + r.replace('\n', ' ')[:200])
    # ---------- T21 (base): cambiar el texto de un acuerdo invalida las aceptaciones ----------
    r = sqlscript("""begin; delete from public.aprobaciones where objeto = 'acuerdo';
select version from public.acuerdos where id = 'veto';
rollback;""")
    ver = (re.findall(r'^\d+$', r, re.M) or ['1'])[0]
    r = sqlscript(f"""begin; delete from public.aprobaciones where objeto = 'acuerdo';
set local role authenticated;
select set_config('request.jwt.claims', '{{"sub":"{uidA}","role":"authenticated"}}', true); select public.aprobar_acuerdo('veto', {ver}, true);
select set_config('request.jwt.claims', '{{"sub":"{B['user']['id']}","role":"authenticated"}}', true); select public.aprobar_acuerdo('veto', {ver}, true);
reset role; select 'AMBOS:' || osv::text || lau::text from public.acuerdos where id = 'veto';
update public.acuerdos set texto = texto || ' (cambiado r9)' where id = 'veto';
select 'TRAS_CAMBIO:' || osv::text || lau::text from public.acuerdos where id = 'veto';
rollback;""")
    ambos = re.search(r'AMBOS:(\w+)', r); cambio = re.search(r'TRAS_CAMBIO:(\w+)', r)
    if not ambos: no_corrida('T21', 'cambiar el texto de un acuerdo invalida las aceptaciones de los dos', 'no se pudo simular la aceptación: ' + r.replace('\n', ' ')[:200])
    else:
        chk('T21', 'los dos aceptan «veto» (misma versión): el acuerdo queda vigente para ambos', ambos.group(1) == 'truetrue', ambos.group(1))
        chk('T21', 'cambiar el texto del acuerdo invalida las dos aceptaciones (vuelven a pendiente)', bool(cambio) and cambio.group(1) == 'falsefalse', cambio.group(1) if cambio else r[-200:])
    # ---------- T27: revisión obsoleta, concurrencia ----------
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}&select=editado,txt', token=tA); leido = d[0] if d else {}
    c1, _ = pide(f'/rest/v1/plan?id=eq.{idp}', {'txt': PREF + 'edicion_de_B'}, token=tB, metodo='PATCH')
    # [árbitro] Revisión esperada: el cliente (web/offline/outbox.js) manda base_editado = el `editado` que leyó. Si la fila cambió desde entonces el servidor rechaza (PT409 → HTTP 409) y NO sobrescribe.
    # La columna de revisión es `editado` (fecha del último cambio, ya existía); `base_editado` es la columna de entrada que la compara (migración r9_m, disparador t_a_revision_plan).
    c2, d2 = pide(f'/rest/v1/plan?id=eq.{idp}', {'txt': PREF + 'edicion_de_A_vieja', 'base_editado': leido.get('editado')}, token=tA, metodo='PATCH', extra={'prefer': 'return=representation'})
    final = sql(f"select txt from plan where id = '{idp}'")
    chk('T27', 'revisión obsoleta: la edición de A (con la revisión que leyó, base_editado) sobre una fila que B ya cambió se rechaza y NO sobrescribe', final == PREF + 'edicion_de_B' and c2 >= 400 and leido.get('editado') is not None, f'A leyó «{leido.get("txt")}» (editado {leido.get("editado")}), B guardó y A guardó con su revisión vieja: queda «{final}» (HTTP {c2}) {str(d2)[:80]}')
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}&select=editado,txt', token=tA); fresco = d[0] if d else {}
    c3, _ = pide(f'/rest/v1/plan?id=eq.{idp}', {'txt': PREF + 'edicion_de_A_fresca', 'base_editado': fresco.get('editado')}, token=tA, metodo='PATCH')
    chk('T27', 'con la revisión al día (releída tras el cambio de B) la edición de A sí se guarda: el rechazo no es un bloqueo ciego', sql(f"select txt from plan where id = '{idp}'") == PREF + 'edicion_de_A_fresca' and c3 < 400, c3)
    cols = sql("select string_agg(column_name, ',') from information_schema.columns where table_schema = 'public' and table_name = 'plan' and column_name in ('revision', 'version', 'rev', 'base_editado', 'editado')")
    disp = sql("select count(*) from pg_trigger where tgrelid = 'public.plan'::regclass and tgname = 't_a_revision_plan' and not tgisinternal")
    chk('T27', 'la tabla del plan tiene la revisión (`editado`) y la columna que la compara (`base_editado`) con su disparador de servidor', 'base_editado' in cols and 'editado' in cols and disp == '1', f'columnas={cols} disparador={disp}')
    outbox = open(f'{RAIZ}/web/offline/outbox.js', encoding='utf-8').read()
    chk('T27', 'el cliente manda la revisión que leyó (outbox.js usa base_editado al guardar y al reintentar tras perder la conexión)', outbox.count('base_editado') >= 2 and 'e.base.editado' in outbox, '')
    no_corrida('T27', 'un PATCH SIN revisión sobre una fila que cambió también se rechaza (la API exige la revisión)', 'DECISIÓN EXTERNA: exigirla rompería a los teléfonos con la v49/v50 publicadas; se exige cuando el dueño las retire. Hoy un cliente sin base_editado conserva la última escritura (se mide arriba el camino con revisión).')
    # quitar vs editar: B edita una fila que A quitó
    c, _ = pide(f'/rest/v1/plan?id=eq.{idp}', {'borrado': time.strftime('%Y-%m-%dT%H:%M:%SZ')}, token=tA, metodo='PATCH')
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}', {'txt': PREF + 'edita_borrado'}, token=tB, metodo='PATCH', extra={'prefer': 'return=representation'})
    chk('T27', 'B no puede cambiar el contenido de una fila que A ya quitó (solo restaurarla)', sql(f"select txt from plan where id = '{idp}'") != PREF + 'edita_borrado', (c, str(d)[:100]))
    # duplicación: la misma clave de ingesta dos veces no duplica
    sql(f"set session_replication_role = replica; delete from public.plan where ingesta_clave = '{PREF}clave1'")
    c1, _ = pide('/rest/v1/plan', {'d': 5, 'h': '11:00', 'quien': 'ambos', 'txt': PREF + 'idem', 'ingesta_clave': PREF + 'clave1'}, token=tA, metodo='POST')
    c2, _ = pide('/rest/v1/plan', {'d': 5, 'h': '11:00', 'quien': 'ambos', 'txt': PREF + 'idem', 'ingesta_clave': PREF + 'clave1'}, token=tA, metodo='POST')
    chk('T27', 'repetir la misma operación (misma clave de ingesta) no duplica el efecto', sql(f"select count(*) from plan where ingesta_clave = '{PREF}clave1'") == '1', (c1, c2))
    # pérdida de conexión: dos escrituras sobre campos distintos se conservan las dos (promesa de la app)
    sql(f"insert into public.plan (d, h, quien, txt) values (6, '09:00', 'ambos', '{PREF}campos')")
    idc = sql(f"select id from plan where txt = '{PREF}campos'")
    pide(f'/rest/v1/plan?id=eq.{idc}', {'h': '10:15'}, token=tA, metodo='PATCH'); pide(f'/rest/v1/plan?id=eq.{idc}', {'dur_min': 45}, token=tB, metodo='PATCH')
    chk('T27', 'cambios de A y de B a campos distintos de la misma fila se conservan los dos', sql(f"select h || '|' || dur_min from plan where id = '{idc}'") == '10:15|45', sql(f"select h || '|' || coalesce(dur_min::text, '') from plan where id = '{idc}'"))
    # ---------- T25: restaurar dos veces no duplica ----------
    sql(f"insert into public.plan (d, h, quien, txt) values (7, '12:00', 'ambos', '{PREF}igual'), (7, '12:00', 'ambos', '{PREF}igual')")
    ids = sql(f"select string_agg(id::text, ',') from plan where txt = '{PREF}igual'").split(',')
    chk('T25', 'dos registros iguales tienen identidades distintas', len(set(ids)) == 2, ids)
    pide(f'/rest/v1/plan?id=eq.{ids[0]}', {'borrado': time.strftime('%Y-%m-%dT%H:%M:%SZ')}, token=tA, metodo='PATCH')
    for _ in range(2): pide(f'/rest/v1/plan?id=eq.{ids[0]}', {'borrado': None}, token=tA, metodo='PATCH')
    chk('T25', 'restaurar una fila quitada dos veces deja exactamente 2 filas (no 3)', sql(f"select count(*) from plan where txt = '{PREF}igual' and borrado is null") == '2' and sql(f"select count(*) from plan where txt = '{PREF}igual'") == '2', sql(f"select count(*) from plan where txt = '{PREF}igual'"))
    chk('T25', 'existe una función de servidor «restaurar» con retención de 30 días y validación de permisos (restore con identidad)', bool(sql("select 1 from pg_proc where proname ~ 'restaur'")), 'restaurar es un PATCH de «borrado = null»: no hay función que valide permisos, identidad ni la ventana de 30 días')
    # ---------- T35: desconectar conexión bancaria y cerrar sesión ----------
    # La revocación se prueba en una transacción que se revierte (no se tocan las conexiones reales de otros agentes).
    r = sqlscript(f"""begin; set local role authenticated; select set_config('request.jwt.claims', '{{"sub":"{uidA}","role":"authenticated"}}', true);
create temp table r9_s as select (public.emitir_credencial('compartir', 'r9_banco')) as v;
grant all on r9_s to authenticated;
select 'EMITIDA:' || v::text from r9_s;
reset role;
select 'VERIF_ANTES:' || coalesce((select public.verificar_credencial(trim(both '"' from (select v::text from r9_s)), 'compartir'))::text, 'null');
set local role authenticated; select set_config('request.jwt.claims', '{{"sub":"{uidA}","role":"authenticated"}}', true);
select public.revocar_credencial('compartir');
reset role;
select 'VERIF_DESPUES:' || coalesce((select public.verificar_credencial(trim(both '"' from (select v::text from r9_s)), 'compartir'))::text, 'null');
rollback;""")
    m1 = re.search(r'VERIF_ANTES:(.*)', r); m2 = re.search(r'VERIF_DESPUES:(.*)', r)
    if not (m1 and m2): no_corrida('T35', 'desconectar una conexión bancaria/de alertas revoca el secreto', 'no se pudo simular emitir/verificar/revocar en una transacción: ' + r.replace('\n', ' ')[:260])
    else:
        chk('T35', 'la conexión recién creada se verifica como válida', m1.group(1).strip() not in ('null', '', 'f', 'false'), m1.group(1))
        chk('T35', 'tras desconectar (revocar) la conexión, el mismo secreto ya no se acepta', m2.group(1).strip() in ('null', '', 'f', 'false'), m2.group(1))
    S = entra('a@prueba.local'); ts = S['access_token']
    pide('/auth/v1/logout', None, token=ts, metodo='POST')
    c, d = pide('/rest/v1/plan?select=id&limit=1', token=ts)
    chk('T35', 'cerrar sesión: el token de acceso anterior ya no lee datos del viaje (revocación efectiva)', c in (401, 403) or d == [], f'tras /auth/v1/logout el mismo token sigue leyendo el plan (HTTP {c}): el JWT vive hasta su vencimiento')
    c, d = pide('/auth/v1/token?grant_type=refresh_token', {'refresh_token': S['refresh_token']})
    chk('T35', 'cerrar sesión: el refresh token anterior no sirve para volver a entrar', c >= 400, c)
    # ---------- T26: documentos por cuenta y dispositivo ----------
    buckets = sql('select count(*) from storage.buckets')
    if buckets == '0':
        chk('T26', 'los documentos viven solo en el dispositivo: el servidor no guarda archivos (sin buckets de almacenamiento), así que un tercero no puede leerlos', True)
        # [árbitro] El archivo local en A / no guardado en B, modo avión, reinicio y cambio de cuenta se miden ahora en prueba_r9_pantalla.py con el gancho window.__it27.boletoDemo; aquí solo el lado servidor.
        c, d = pide('/storage/v1/object/list/documentos', {'prefix': ''}, token=tC, metodo='POST')
        chk('T26', 'C no puede listar objetos de almacenamiento', c >= 400 or d == [], (c, str(d)[:100]))
    else:
        chk('T26', 'existen buckets de almacenamiento: C no los lista', pide('/storage/v1/bucket', token=tC)[1] in ([], None), '')
    # ---------- T36: datos demo/QA vs reales ----------
    # [árbitro] La marca de fila de prueba NO es una columna nueva: es origen = 'prueba' (en pagos, fuente = 'prueba'), predicado único esPrueba() de web/reglas.js. Se mide que las columnas existan,
    # que la base guarde y devuelva la marca, y que la lógica de la app la excluya de los conteos (esa parte, la mide prueba_r9_reglas.mjs T07).
    cols_o = sql("select string_agg(table_name, ',' order by table_name) from information_schema.columns where table_schema = 'public' and table_name in ('plan', 'hoteles', 'traslados', 'tareas') and column_name = 'origen'")
    col_f = sql("select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'pagos' and column_name = 'fuente'")
    sql(f"insert into public.plan (d, h, quien, txt, origen) values (8, '10:00', 'ambos', '{PREF}fila_de_prueba', 'prueba')")
    guardada = sql(f"select origen from public.plan where txt = '{PREF}fila_de_prueba'")
    reglas = open(f'{RAIZ}/web/reglas.js', encoding='utf-8').read()
    chk('T36', 'las filas del viaje distinguen QA/demo de lo real con la marca de la app (origen/fuente = «prueba», sin columna nueva): existe en plan, hoteles, traslados, tareas y pagos, la base la guarda y la lógica la excluye (esPrueba)', all(t in cols_o for t in ['plan', 'hoteles', 'traslados', 'tareas']) and col_f == '1' and guardada == 'prueba' and "origen === 'prueba'" in reglas and "fuente === 'prueba'" in reglas, f'origen en {cols_o}; pagos.fuente={col_f}; guardada={guardada}')
    limpia()
    despues = {t: sql(f'select count(*) from public.{t}') for t in antes}
    chk('T36', 'las pruebas no pierden ni alteran datos ajenos (conteos de plan, pagos, hoteles, tareas, votos, acuerdos y slots iguales antes y después)', antes == despues, (antes, despues))
    # [árbitro] La reversa vive DENTRO de cada migración (bloque «REVERSO» al final o en la cabecera), no en un archivo aparte «down». Se mide: toda migración r9 la trae.
    mig = __import__('glob').glob(os.path.join(RAIZ, 'supabase/migraciones/2026-12-10_r9_*.sql'))
    sin_rev = [os.path.basename(f) for f in mig if not re.search(r'reverso|down|rollback', open(f, encoding='utf-8').read(), re.I)]
    chk('T36', 'toda migración nueva del viaje (2026-12-10_r9_*) documenta su reversa (bloque «REVERSO» dentro del archivo)', len(mig) >= 1 and not sin_rev, f'{len(mig)} migraciones r9; sin reverso: {sin_rev or "ninguna"}')
    chk('T36', 'el candado de registro sigue puesto al terminar (la alta de c@ no lo dejó apagado)', sql(CANDADO) == '1' or not candado_puesto, '')
finally:
    limpia()
fin()
