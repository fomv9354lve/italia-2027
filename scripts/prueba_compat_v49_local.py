# Road to 9.0 · humo de compatibilidad de la base reconstruida (migraciones r9 i, m, k, u, s, w) con lo que el cliente publicado (v49) le MANDA, por la API real (PostgREST local).
# QUÉ PRUEBA: las respuestas del servidor a las PETICIONES que la v49 hace (las simulo a mano, con los mismos verbos, rutas y cuerpos). No corre el cliente v49: no mira su pantalla, su cola
#   sin conexión ni sus textos; lo que dice que «la v49 pinta» sale de leer su código, no de ejecutarlo. Tampoco prueba la v50 contra la base sin migrar (esa ventana solo se vio en la demo).
# QUÉ NO PRUEBA: Realtime, Google/enlace mágico, teléfonos reales ni la caché del navegador.
# Base: SOLO la local de scripts/auditoria/base_local.sh (cuentas a@ osv y b@ lau, API 127.0.0.1:55421, contenedor fijo). Debe estar «como nace»: sin firmas de acuerdos; si las hay, se niega a correr.
# Lo que crea lleva el prefijo c49 y SOLO eso se borra (más las firmas de acuerdos que la propia prueba puso, que se quitan al terminar). No toca nada que no haya creado.
# v49 edita con PATCH ?id=eq.X&editado=eq.<lo leído> y solo los campos que cambian (nunca manda base_editado); vota y envía con POST a votos y votos_enviados;
# decide con la RPC elegir_slot; deshace un borrado con PATCH {borrado: null}. No conoce acordar_primer_turno.
# Correr: nice -n 15 python3 scripts/prueba_compat_v49_local.py "$PWD"
import json, os, re, subprocess, sys, urllib.request, urllib.error
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
API = 'http://127.0.0.1:55421'; CLAVE = 'clave-prueba-123'; DB = 'supabase_db_insieme_ronda_app'
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
def sql(q):
    r = subprocess.run(['docker', 'exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-q', '-c', q], capture_output=True, text=True); return (r.stdout + r.stderr).strip()
def pide(ruta, cuerpo=None, token=None, metodo=None, extra=None):
    h = {'apikey': ANON, 'content-type': 'application/json'}
    if token: h['Authorization'] = 'Bearer ' + token
    if extra: h.update(extra)
    q = urllib.request.Request(API + ruta, data=None if cuerpo is None else json.dumps(cuerpo).encode(), headers=h, method=metodo or ('POST' if cuerpo is not None else 'GET'))
    try:
        with urllib.request.urlopen(q) as r: t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: return e.code, json.loads(t)
        except Exception: return e.code, t
def entra(email):
    return pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE})[1]['access_token']
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n, '|', str(extra)[:230])
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def msg(d): return (d.get('message') if isinstance(d, dict) else str(d)) or ''
tA, tB = entra('a@prueba.local'), entra('b@prueba.local')
RET = {'prefer': 'return=representation'}

# Estado de partida: las firmas de acuerdos que hubiera. La prueba exige base «como nace» (ninguna) para no borrar lo que no puso.
PREVIAS = sql("select count(*) from aprobaciones")
if PREVIAS != '0':
    print(f'La base ya trae {PREVIAS} firmas en aprobaciones: no es la base «como nace» de base_local.sh. No se toca nada.'); sys.exit(2)

def limpia():
    # Solo lo que esta prueba creó: slots, votos, candidatas, lugares y plan con prefijo c49, y las firmas de acuerdos (la base partió sin ninguna).
    sql("set session_replication_role = replica; delete from votos_enviados where slot_id like 'c49%'; delete from votos where slot_id like 'c49%'; delete from candidatas where slot_id like 'c49%';"
        " delete from aprobaciones where objeto in ('acuerdo', 'primer_turno') or (objeto in ('salida', 'reabrir') and objeto_id like 'c49%');"
        " delete from slots where id like 'c49%'; delete from lugares where id like 'c49%'; delete from plan where txt like 'c49%'; delete from bitacora where fila like '%c49%';")
    sql("update acuerdos set version = version where id in ('veto','elige','empate')")
def firmas(reglas, turno):
    sql("set session_replication_role = replica; delete from aprobaciones where objeto in ('acuerdo', 'primer_turno'); set session_replication_role = origin;")
    if reglas: sql("insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id in ('veto','elige','empate')")
    if turno: sql("insert into aprobaciones(objeto, objeto_id, rol, ronda) select 'primer_turno', 'lau', r.rol, a.version from acuerdos a, (values ('osv'), ('lau')) r(rol) where a.id = 'empate'")
    sql("update acuerdos set version = version where id in ('veto','elige','empate')")
limpia()
sql("insert into lugares(id, nombre) values ('c49l1','C uno'),('c49l2','C dos'),('c49l3','C tres')")
for sid, d, mom, anc in [('c49cena', 40, 'cena', 'null'), ('c49cena2', 41, 'cena', 'null'), ('c49cena3', 42, 'cena', 'null'), ('c49comida', 40, 'comida', 'false'), ('c49cena4', 43, 'cena', 'null'), ('c49cena5', 44, 'cena', 'null')]:
    sql(f"insert into slots(id, d, momento, ancla, estado) values ('{sid}', {d}, '{mom}', {anc}, 'abierto'); insert into candidatas(slot_id, lugar_id) values ('{sid}','c49l1'),('{sid}','c49l2')")
try:
    print('1. Edición sin base_editado (PATCH condicionado a editado, solo los campos que cambian)')
    idp = '00000000-0000-4000-8000-0000000c4901'
    sql(f"insert into plan(id, d, h, txt) values ('{idp}', 4, '10:00', 'c49 uno')")
    ed = pide(f'/rest/v1/plan?id=eq.{idp}&select=editado', token=tA)[1][0]['editado']
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}&editado=eq.{ed.replace("+", "%2B")}&borrado=is.null', {'txt': 'c49 editado por A'}, token=tA, metodo='PATCH', extra=RET)
    chk('A edita sin mandar base_editado y con la lectura al día: pasa', c == 200 and len(d) == 1 and d[0]['txt'] == 'c49 editado por A', (c, str(d)[:120]))
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}&editado=eq.{ed.replace("+", "%2B")}', {'txt': 'c49 pisada'}, token=tB, metodo='PATCH', extra=RET)
    chk('B con una lectura vieja: 200 y cero filas (el choque se detecta por editado, como antes)', c == 200 and d == [], (c, d))
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}', {'nota': 'sin condición'}, token=tB, metodo='PATCH', extra=RET)
    chk('PATCH sin condición y sin base_editado sobre una fila cambiada: pasa (la API no lo exige aún)', c == 200 and len(d) == 1, (c, str(d)[:100]))

    print('2. Votar y enviar con y sin acuerdos firmados (cena sin marcar = ancla)')
    firmas(False, False)
    c, d = pide('/rest/v1/votos', {'slot_id': 'c49cena', 'lugar_id': 'c49l1', 'rol': 'osv', 'valor': 'si'}, token=tA, extra=RET)
    chk('voto sin acuerdos firmados: rechazado', c == 400 and 'Faltan las reglas aceptadas por los dos' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))
    sql("set session_replication_role = replica; insert into votos(slot_id, lugar_id, rol, valor) values ('c49cena', 'c49l1', 'osv', 'si');")
    c, d = pide('/rest/v1/votos_enviados', {'slot_id': 'c49cena', 'rol': 'osv', 'ronda': 1}, token=tA, extra=RET)
    chk('envío sin acuerdos firmados: rechazado', c == 400 and 'Faltan las reglas aceptadas por los dos' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))
    c, d = pide('/rest/v1/votos', {'slot_id': 'c49comida', 'lugar_id': 'c49l1', 'rol': 'osv', 'valor': 'si'}, token=tA, extra=RET)
    chk('comida que no es ancla sin acuerdos: pasa', c == 201, (c, str(d)[:100]))
    c, d = pide('/rest/v1/votos?slot_id=eq.c49cena&rol=eq.osv', None, token=tA, metodo='DELETE')
    chk('borrar un voto propio sin acuerdos: pasa', c in (200, 204), (c, d))
    firmas(True, False)
    c, d = pide('/rest/v1/votos', {'slot_id': 'c49cena', 'lugar_id': 'c49l1', 'rol': 'osv', 'valor': 'si'}, token=tA, extra=RET)
    chk('voto con los tres acuerdos firmados: pasa', c == 201, (c, str(d)[:100]))
    c, d = pide('/rest/v1/votos_enviados', {'slot_id': 'c49cena', 'rol': 'osv', 'ronda': 1}, token=tA, extra=RET)
    chk('envío con los tres acuerdos firmados: pasa', c == 201, (c, str(d)[:100]))

    print('3. elegir_slot: un solo voto, cero coincidencias, empate sin primer turno')
    firmas(True, False)
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena', 'p_lugar': 'c49l1'}, token=tA)
    chk('cena sin marcar con un solo voto enviado: rechazada', c == 400 and 'Faltan los dos votos enviados' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))
    sql("set session_replication_role = replica; insert into votos(slot_id, lugar_id, rol, valor) values ('c49cena2','c49l1','osv','si'),('c49cena2','c49l2','lau','si'); insert into votos_enviados(slot_id, rol, ronda) values ('c49cena2','osv',1),('c49cena2','lau',1);")
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena2', 'p_lugar': 'c49l1'}, token=tA)
    chk('cero coincidencias (cada quien con su lugar): rechazada', c == 400 and 'El voto todavía no da un resultado' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))
    sql("set session_replication_role = replica; insert into votos(slot_id, lugar_id, rol, valor) values ('c49cena3','c49l1','osv','si'),('c49cena3','c49l2','osv','si'),('c49cena3','c49l1','lau','si'),('c49cena3','c49l2','lau','si'); insert into votos_enviados(slot_id, rol, ronda) values ('c49cena3','osv',1),('c49cena3','lau',1);")
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena3', 'p_lugar': 'c49l1'}, token=tB)
    chk('empate real sin primer turno acordado: rechazada (v49 mostraba «decide lau»)', c == 400 and 'Falta acordar quién elige primero en un empate' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))
    firmas(False, False)
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena3', 'p_lugar': 'c49l1'}, token=tB)
    chk('elegir_slot sin acuerdos firmados: rechazada', c == 400 and 'Faltan las reglas aceptadas por los dos' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))
    firmas(True, True)
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena3', 'p_lugar': 'c49l1'}, token=tA)
    chk('con el primer turno acordado (lau): osv no decide el empate', c == 400 and 'Este empate lo decide el otro' in msg(d), (c, msg(d)))
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena3', 'p_lugar': 'c49l1'}, token=tB)
    chk('con el primer turno acordado (lau): lau decide', c == 200 and d.get('decidido_por') == 'lau', (c, str(d)[:120]))

    print('4. Restaurar con PATCH {borrado: null}')
    sql(f"update plan set borrado = now() - interval '2 days' where id = '{idp}'")
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}', {'borrado': None}, token=tB, metodo='PATCH', extra=RET)
    chk('restaurar algo quitado hace 2 días: pasa', c == 200 and len(d) == 1 and d[0]['borrado'] is None, (c, str(d)[:100]))
    sql(f"set session_replication_role = replica; update plan set borrado = now() - interval '40 days' where id = '{idp}'")
    c, d = pide(f'/rest/v1/plan?id=eq.{idp}', {'borrado': None}, token=tB, metodo='PATCH', extra=RET)
    chk('restaurar algo quitado hace 40 días: rechazado con mensaje en español', c == 400 and 'Pasaron más de 30 días' in msg(d), (c, d.get('code') if isinstance(d, dict) else '', msg(d)))

    print('5. «Sin coincidencia»: lo que la v49 muestra como «decide X por turno» y lo que hace el servidor (r9_u)')
    # Cada quien con su ♥ en un lugar distinto, los dos envíos hechos. La v49 pinta «Empate, decide lau» y deja a lau pulsar «Decidir» en l1 y en l2
    # (no conoce «sin_decision»). El servidor ya no lo trata como empate: un ♥ DEL OTRO se acepta como salida («uno lo pone, el otro lo acepta»), sin gastar
    # el turno (decidido_por queda nulo; la v49 seguirá pintando «decidido por lau» hasta recargar: es cosmético); el ♥ PROPIO se rechaza.
    # Es aceptable: es el consentimiento de los dos (el ♥ de uno y el «Acepto» del otro) y no cambia a quién le toca el siguiente empate.
    firmas(True, True)
    for sid in ('c49cena4', 'c49cena5'):
        sql(f"set session_replication_role = replica; insert into votos(slot_id, lugar_id, rol, valor) values ('{sid}','c49l1','osv','si'),('{sid}','c49l2','lau','si'); insert into votos_enviados(slot_id, rol, ronda) values ('{sid}','osv',1),('{sid}','lau',1);")
    turno0 = sql("select private.turno_empate()")
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena4', 'p_lugar': 'c49l2'}, token=tB)
    chk('sin coincidencia: lau «decide» su PROPIO ♥ (lo que la v49 le ofrece): rechazado', c == 400 and 'El voto todavía no da un resultado' in msg(d), (c, msg(d)))
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena4', 'p_lugar': 'c49l1'}, token=tB)
    chk('sin coincidencia: lau «decide» el ♥ de osv: el servidor lo acepta como salida, sin turno', c == 200 and d.get('decidido_por') is None and d.get('elegido') == 'c49l1', (c, str(d)[:160]))
    chk('la salida no gastó el turno: turno_empate() igual que antes', sql("select private.turno_empate()") == turno0, (turno0, sql("select private.turno_empate()")))
    chk('la salida quedó registrada (aprobaciones objeto «salida», quien aceptó = lau)', sql("select count(*) from aprobaciones where objeto = 'salida' and objeto_id = 'c49cena4' and rol = 'lau'") == '1')
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena5', 'p_lugar': 'c49l2'}, token=tA)
    chk('simétrico: osv acepta el ♥ de lau: 200 sin turno', c == 200 and d.get('decidido_por') is None, (c, str(d)[:120]))
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena5', 'p_lugar': 'c49l2'}, token=tA)
    chk('repetir la llamada: «ya está decidido» (la cola de la v49 y la v50 lo toman por hecho)', c == 400 and 'ya está decidido' in msg(d), (c, msg(d)))

    print('6. Sesión viva (r9_m): una sesión cerrada no da error, da vacío; la otra sesión de la cuenta sigue')
    t2 = entra('a@prueba.local')
    c, d = pide('/rest/v1/plan?select=id&limit=1', token=t2)
    chk('segunda sesión de A, viva: lee el plan', c == 200 and isinstance(d, list), (c, str(d)[:80]))
    n_vivo = len(pide('/rest/v1/acuerdos?select=id', token=t2)[1])
    c, _ = pide('/auth/v1/logout?scope=local', {}, token=t2)
    chk('cerrar esa sesión (scope local): 204', c == 204, c)
    c, d = pide('/rest/v1/acuerdos?select=id', token=t2)
    chk('con el JWT de la sesión cerrada: 200 y lista VACÍA (no error: así lo vería el teléfono hasta refrescar)', c == 200 and d == [] and n_vivo > 0, (c, str(d)[:80], n_vivo))
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena4', 'p_lugar': 'c49l1'}, token=t2)
    chk('y la RPC dice «Solo miembros»', c in (400, 403) and 'Solo miembros' in msg(d), (c, msg(d)))
    c, d = pide('/rest/v1/acuerdos?select=id', token=tA)
    chk('la OTRA sesión de la misma cuenta (tA) sigue leyendo', c == 200 and len(d) == n_vivo, (c, len(d) if isinstance(d, list) else d))

    print('7. Lugar cerrado (D-R2): la v49 manda elegir_slot sobre un lugar que lugares.horario da por cerrado ese día')
    # La v49 no conoce el rechazo «lugar_cerrado»: recibe 400 con el mensaje en español (lo muestra tal cual) y no se escribe nada. Antes (r9_k y r9_u) se decidía.
    sql("update lugares set horario = '{\"lun\":null,\"mar\":null,\"mie\":null,\"jue\":null,\"vie\":null,\"sab\":null,\"dom\":null}'::jsonb where id = 'c49l3'")
    sql("insert into slots(id, d, momento, ancla, estado) values ('c49cena6', 45, 'cena', null, 'abierto'); insert into candidatas(slot_id, lugar_id) values ('c49cena6','c49l3'),('c49cena6','c49l1')")
    sql("set session_replication_role = replica; insert into votos(slot_id, lugar_id, rol, valor) values ('c49cena6','c49l3','osv','si'),('c49cena6','c49l3','lau','si'); insert into votos_enviados(slot_id, rol, ronda) values ('c49cena6','osv',1),('c49cena6','lau',1);")
    firmas(True, True)
    c, d = pide('/rest/v1/rpc/elegir_slot', {'p_slot': 'c49cena6', 'p_lugar': 'c49l3'}, token=tA)
    chk('v49 decide la coincidencia en un lugar cerrado: 400 con «Ese lugar está cerrado ese día»', c == 400 and 'Ese lugar está cerrado ese día' in msg(d), (c, msg(d)))
    chk('y el slot sigue abierto, sin lugar elegido ni turno gastado', sql("select estado || '|' || coalesce(elegido, '') || '|' || coalesce(decidido_por, '') from slots where id = 'c49cena6'") == 'abierto||')
finally:
    limpia()
print(f'{ok} de {ok + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
