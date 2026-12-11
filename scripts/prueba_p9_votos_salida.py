# Road to 9.0 · paquete u_votos: salida de una ronda sin decisión, vista por la API real (PostgREST local) como la usa la app publicada (v49).
# Cuentas a@ (osv) y b@ (lau) de scripts/auditoria/base_local.sh. Lo que crea lleva el prefijo pv9 y se borra al final; las firmas de acuerdos
# y de primer turno se dejan como estaban. Cada comprobación dice qué botón muestra la v49 en ese estado y qué le contesta el servidor.
# Correr: nice -n 15 python3 scripts/prueba_p9_votos_salida.py "$PWD"
import json, os, re, subprocess, sys, urllib.request, urllib.error
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
API = 'http://127.0.0.1:55421'; CLAVE = 'clave-prueba-123'; DB = 'supabase_db_insieme_ronda_app'
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
def sql(q):
    r = subprocess.run(['docker', 'exec', '-i', '-e', 'PGOPTIONS=-c lock_timeout=20s -c statement_timeout=60s', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-q', '-c', q], capture_output=True, text=True); return (r.stdout + r.stderr).strip()
def rpc(lugar, slot, token):
    q = urllib.request.Request(API + '/rest/v1/rpc/elegir_slot', data=json.dumps({'p_slot': slot, 'p_lugar': lugar}).encode(),
                               headers={'apikey': ANON, 'content-type': 'application/json', 'Authorization': 'Bearer ' + token})
    try:
        with urllib.request.urlopen(q) as r: return r.status, json.loads(r.read().decode() or 'null')
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: return e.code, json.loads(t)
        except Exception: return e.code, t
def entra(email):
    q = urllib.request.Request(API + '/auth/v1/token?grant_type=password', data=json.dumps({'email': email, 'password': CLAVE}).encode(), headers={'apikey': ANON, 'content-type': 'application/json'})
    return json.load(urllib.request.urlopen(q))['access_token']
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n, '|', str(extra)[:200])
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def msg(d): return (d.get('message') if isinstance(d, dict) else str(d)) or ''
tA, tB = entra('a@prueba.local'), entra('b@prueba.local')
antes = sql("select coalesce(string_agg(objeto || ',' || objeto_id || ',' || rol || ',' || ronda, ';'), '') from aprobaciones where objeto in ('acuerdo', 'primer_turno')")
def limpia():
    sql("set session_replication_role = replica; delete from votos_enviados where slot_id like 'pv9%'; delete from votos where slot_id like 'pv9%';"
        " delete from aprobaciones where objeto_id like 'pv9%'; delete from candidatas where slot_id like 'pv9%'; delete from slots where id like 'pv9%';"
        " delete from lugares where id like 'pv9%'; delete from bitacora where fila like '%pv9%';")
def caso(sid, d, votos, extra=None, ancla='null'):
    q = [f"insert into slots(id, d, momento, ancla, estado) values ('{sid}', {d}, 'cena', {ancla}, 'abierto');",
         f"insert into candidatas(slot_id, lugar_id, propuesta_por) values ('{sid}','pv9l1','osv'),('{sid}','pv9l2','lau');"]
    q += [f"insert into votos(slot_id, lugar_id, rol, valor, ronda) values ('{sid}','pv9{l}','{r}','{v}',1);" for r, l, v in votos]
    q += [f"insert into votos_enviados(slot_id, rol, ronda) values ('{sid}','osv',1),('{sid}','lau',1);"]
    if extra: q.append(f"insert into candidatas(slot_id, lugar_id, propuesta_por) values ('{sid}','pv9{extra[0]}','{extra[1]}');")
    sql('set session_replication_role = replica; ' + ' '.join(q))
limpia()
try:
    sql("set session_replication_role = replica; delete from aprobaciones where objeto in ('acuerdo', 'primer_turno');"
        " insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto','elige','empate');"
        " delete from slots where decidido_por is not null and id like 'pv9%'; set session_replication_role = origin; update acuerdos set version = version;")
    sql("insert into lugares(id, nombre) values ('pv9l1','PV9 uno'),('pv9l2','PV9 dos'),('pv9l3','PV9 tres')")
    turno0 = sql("select coalesce(private.turno_empate(), '-')")
    chk('premisa: acuerdos de voto firmados y sin primer turno acordado', sql("select private.reglas_de_voto_vigentes()") == 't' and turno0 == '-', turno0)

    print('1. Sin coincidencia (osv ♥ l1, lau ♥ l2). La v49 lo pinta como «Empate, decide lau» con «Decidir» en l1 y l2 para lau.')
    caso('pv9a', 90, [('osv', 'l1', 'si'), ('lau', 'l2', 'si')])
    c, d = rpc('pv9l2', 'pv9a', tB)
    chk('S03.1 v49 · lau toca «Decidir» en l2 (su propio ♥): 400, «El voto todavía no da un resultado» (la v49 lo reconoce: sin_resultado)', c == 400 and 'todavía no da un resultado' in msg(d), (c, msg(d)))
    c, d = rpc('pv9l1', 'pv9a', tB)
    chk('S03.1 v49 · lau toca «Decidir» en l1 (el ♥ de osv): 200, queda elegido por los dos', c == 200 and d.get('salida') == {'acepto': 'lau', 'propuso': 'osv'}, (c, d))
    chk('S03.1 sin turno gastado (decidido_por vacío)', sql("select coalesce(decidido_por, '-') from slots where id = 'pv9a'") == '-')

    print('2. Todo vetado y osv sugiere l3 después. La v49 le muestra a lau «Acepto este lugar» en l3 (cena sin marcar).')
    caso('pv9b', 91, [('osv', 'l1', 'si'), ('osv', 'l2', 'veto'), ('lau', 'l2', 'si'), ('lau', 'l1', 'veto')], ('l3', 'osv'))
    c, d = rpc('pv9l2', 'pv9b', tA)
    chk('S03.1 aceptar el ♥ del otro sobre un lugar con ✕: 400 «Ese lugar tiene un veto»', c == 400 and 'tiene un veto' in msg(d), (c, msg(d)))
    c, d = rpc('pv9l3', 'pv9b', tA)
    chk('S03.1 osv no acepta su propia sugerencia: 400', c == 400 and 'puso el otro' in msg(d), (c, msg(d)))
    c, d = rpc('pv9l3', 'pv9b', tB)
    chk('S03.1 v49 · lau acepta l3: 200 (lo que con r9_k fallaba)', c == 200, (c, d))
    c, d = rpc('pv9l3', 'pv9b', tB)
    chk('S03.1 repetir: 400 «ya está decidido» (la cola de la v49 lo da por hecho: hechoSi)', c == 400 and 'ya está decidido' in msg(d), (c, msg(d)))
    chk('S03.1 registro: una fila «salida» de lau', sql("select string_agg(rol, ',') from aprobaciones where objeto = 'salida' and objeto_id = 'pv9b'") == 'lau')

    print('3. Empate de verdad sin primer turno. La v49 le pinta a lau «Empate, decide lau».')
    caso('pv9c', 92, [('osv', 'l1', 'si'), ('osv', 'l2', 'si'), ('lau', 'l1', 'si'), ('lau', 'l2', 'si')], ('l3', 'lau'))
    c, d = rpc('pv9l1', 'pv9c', tB)
    chk('S03.1 v49 · lau toca «Decidir» en un empatado: 400 «Falta acordar quién elige primero»', c == 400 and 'elige primero' in msg(d), (c, msg(d)))
    c, d = rpc('pv9l3', 'pv9c', tA)
    chk('S03.1 salida: lo que sugirió lau (desde la v49) lo acepta osv desde la app nueva: 200', c == 200 and d.get('decidido_por') is None, (c, d))
    chk('S03.1 el primer turno sigue sin acordar', sql("select coalesce(private.turno_empate(), '-')") == '-')

    print('4. Comida marcada como principal (no existe en los datos de hoy): la misma salida en el servidor.')
    caso('pv9d', 93, [('osv', 'l1', 'si'), ('lau', 'l2', 'si')], None, 'true')
    c, d = rpc('pv9l2', 'pv9d', tA)
    chk('S03.1 comida marcada: osv acepta el ♥ de lau: 200', c == 200, (c, d))
finally:
    limpia()
    filas = [f.split(',') for f in antes.split(';') if f]
    sql("set session_replication_role = replica; delete from aprobaciones where objeto in ('acuerdo', 'primer_turno');"
        + ''.join(f" insert into aprobaciones(objeto, objeto_id, rol, ronda) values ('{o}', '{i}', '{r}', {n});" for o, i, r, n in filas)
        + " set session_replication_role = origin; update acuerdos set version = version;")
    print('firmas restauradas:', len(filas))
print(f'{ok} de {ok + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
