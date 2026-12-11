# Servidor simulado (page.route) para las pruebas de la ola 3: Supabase real del cliente, sin backend. Perfil por rol, escrituras que se guardan.
import os, re, json, time, copy
from urllib.parse import urlparse, parse_qs
REF = 'iocoxsgjfnqkmfogwadz'
SESION = lambda email: {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 10**9, 'user': {'id': 'u1', 'email': email, 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
TABLAS = {
    'miembros': [{'email': 'osv@x.com', 'rol': 'osv', 'nombre': 'Teo', 'user_id': 'u1', 'creado': '2026-12-01T03:00:00Z'}, {'email': 'lau@x.com', 'rol': 'lau', 'nombre': 'Mia', 'user_id': 'u2', 'creado': '2026-12-01T03:00:00Z'}],
    'plan': [{'id': 'p1', 'd': 3, 'h': '10:00', 'quien': 'ambos', 'txt': 'Cosa en caché', 'dur_min': 60}],
    'viaje': [{'id': 1, 'inicio': '2032-05-03', 'fin': '2032-05-18', 'tramos': [['Roma', 3], ['Nápoles', 3], ['Siena', 1], ['San Gimignano', 1, 'Siena'], ['Venecia', 8]]}],
    'slots': [], 'candidatas': [], 'lugares': [], 'votos': [], 'votos_enviados': [], 'pagos': [], 'perfil': [], 'hoteles': [], 'traslados': [], 'acuerdos': [], 'presupuesto': [], 'posiciones': [], 'tareas': [], 'sugerencias': [], 'entorno': [],
}
class Servidor:
    def __init__(s, email='osv@x.com'):
        s.modo = 'ok'; s.email = email; s.pedidos = []; s.datos = copy.deepcopy(TABLAS); s.creds = []; s.fallan = set(); s.rechaza = {}; s.creds_error = False
    def manejar(s, route):
        rq = route.request; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
        if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
        s.pedidos.append((rq.method, rq.url, rq.post_data))
        if s.modo == 'caida': return route.abort('connectionfailed')
        m = re.search(r'/rest/v1/([a-z_]+)', rq.url)
        if '/auth/v1/token' in rq.url: return route.fulfill(status=400, headers=cors, content_type='application/json', body=json.dumps({'error': 'invalid_grant'}))
        if '/rpc/vincular_miembro' in rq.url: return route.fulfill(status=200, headers=cors, content_type='application/json', body='null')
        if '/rpc/mis_credenciales' in rq.url:
            if s.creds_error: return route.fulfill(status=400, headers=cors, content_type='application/json', body=json.dumps({'code': '42883', 'message': 'function mis_credenciales does not exist'}))
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps([c for c in s.creds if not c.get('revocada')]))
        if '/rpc/emitir_credencial' in rq.url:
            al = json.loads(rq.post_data or '{}').get('p_alcance'); s.creds.append({'alcance': al, 'pista': 'abcd', 'creada': '2026-12-10T03:30:00Z', 'usada': None})
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps('TOKEN-SECRETO-ABC123'))
        if not m: return route.fulfill(status=404, headers=cors, content_type='application/json', body='{}')
        t = m.group(1)
        if rq.method == 'GET':
            if t in s.fallan: return route.abort('connectionfailed')
            filas = s.datos.get(t, [])
            for k, v in parse_qs(urlparse(rq.url).query).items():
                if v[0].startswith('eq.') and k not in ('select',): filas = [f for f in filas if str(f.get(k)) == v[0][3:]]
            if t == 'miembros': filas = [f for f in filas if f['email'] == s.email]
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(filas))
        if rq.method in ('POST', 'PATCH') and t in s.rechaza: return route.fulfill(status=s.rechaza[t], headers=cors, content_type='application/json', body=json.dumps({'message': 'boom'}))
        if rq.method in ('POST', 'PATCH') and rq.post_data:
            filas = json.loads(rq.post_data); filas = filas if isinstance(filas, list) else [filas]
            llave = {'perfil': ['rol'], 'votos': ['slot_id', 'lugar_id', 'rol', 'ronda'], 'votos_enviados': ['slot_id', 'rol', 'ronda']}.get(t, ['id'])
            out = []
            if rq.method == 'PATCH':
                q = parse_qs(urlparse(rq.url).query); idv = (q.get('id') or [''])[0][3:]
                for x in s.datos.setdefault(t, []):
                    if str(x.get('id')) == idv: x.update(filas[0]); out.append(x)
            else:
                for f in filas:
                    i = next((i for i, x in enumerate(s.datos.setdefault(t, [])) if all(x.get(k) == f.get(k) for k in llave)), None)
                    if i is None: s.datos[t].append(dict(f)); out.append(s.datos[t][-1])
                    else: s.datos[t][i].update(f); out.append(s.datos[t][i])
            return route.fulfill(status=201 if rq.method == 'POST' else 200, headers=cors, content_type='application/json', body=json.dumps(out))
        return route.fulfill(status=204, headers=cors, body='')
def contexto(b, srv, extra_init='', tz='America/Monterrey', ancho=390, sesion_email='osv@x.com'):
    c = b.new_context(timezone_id=tz, viewport={'width': ancho, 'height': 844}, service_workers='block', locale='en-US')
    init = "localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';"
    init += f"if (!localStorage['sb-{REF}-auth-token']) localStorage['sb-{REF}-auth-token'] = JSON.stringify({json.dumps(SESION(sesion_email))});" + extra_init
    c.add_init_script(init)
    c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), srv.manejar)
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    c.route(re.compile(r'wss://.*'), lambda r: r.abort())
    return c
