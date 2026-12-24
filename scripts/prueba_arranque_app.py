# Arranque y cola con el cliente de Supabase REAL (el de web/vendor) contra un servidor simulado (page.route), sin backend.
# Cubre lo que la demo no puede: error de red frente a «no estás en la lista», copia por identidad, tablas que no se vacían,
# miembros por columnas, token solo en memoria, envío con fetch caído (wifi sin internet) y relectura del slot tras votar.
# Correr: python3 scripts/prueba_arranque_app.py   (BASE=http://localhost:8728 por omisión; servidor en la raíz del proyecto)
import os, re, sys, json, time, copy
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); fallas = []; hechas = 0
def ok(nombre, cond, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if cond else '  ✗ ') + nombre + ('' if cond else f'   {extra}'))
    if not cond: fallas.append(nombre)
REF = 'iocoxsgjfnqkmfogwadz'; URL = f'https://{REF}.supabase.co'; TOKEN = 'TOKEN-SECRETO-ABC123'
SESION = lambda email: {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 36000, 'user': {'id': 'u1', 'email': email, 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
TABLAS = {
    'miembros': [{'email': 'osv@x.com', 'rol': 'osv', 'nombre': 'Teo', 'user_id': 'u1', 'creado': '2026-12-01'}, {'email': 'lau@x.com', 'rol': 'lau', 'nombre': 'Mia', 'user_id': 'u2', 'creado': '2026-12-01'}],
    'plan': [{'id': 'p1', 'd': 3, 'h': '10:00', 'quien': 'ambos', 'txt': 'Cosa en caché', 'dur_min': 60}],
    'slots': [{'id': 'd03-cena', 'd': 3, 'momento': 'cena', 'h': '20:15', 'ancla': True, 'estado': 'abierto'}],
    'candidatas': [{'slot_id': 'd03-cena', 'lugar_id': 'arm'}, {'slot_id': 'd03-cena', 'lugar_id': 'col'}],
    'lugares': [{'id': 'arm', 'nombre': 'Armando'}, {'id': 'col', 'nombre': 'Colline'}],
    'viaje': [{'id': 1, 'inicio': '2029-09-03', 'fin': '2029-09-18', 'tramos': [['Roma', 3], ['Nápoles', 3], ['Siena', 1], ['San Gimignano', 1, 'Siena'], ['Venecia', 8]]}],  # el itinerario sale de la tabla viaje (fechas 2027 solo aquí: scripts/ no se publica)
    'votos': [], 'votos_enviados': [], 'pagos': [], 'perfil': [], 'hoteles': [], 'traslados': [], 'acuerdos': [], 'presupuesto': [], 'posiciones': [{'rol': 'lau', 'lat': 41.9, 'lng': 12.5, 'etiqueta': 'Secreta', 't': '2099-01-01T00:00:00Z'}], 'tareas': [], 'sugerencias': [], 'entorno': [],
}
class Servidor:
    def __init__(s, email='osv@x.com'): s.modo = 'ok'; s.email = email; s.pedidos = []; s.miembro = True; s.sin_tablas = set(); s.datos = copy.deepcopy(TABLAS); s.refresh_malo = False; s.creds = []; s.retenidos = []
    def manejar(s, route):
        rq = route.request; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
        if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
        s.pedidos.append((rq.method, rq.url, rq.post_data))
        if s.modo == 'caida': return route.abort('connectionfailed')
        if s.modo == 'colgado': s.retenidos.append(route); return  # red muy lenta: la petición queda sin contestar hasta soltar()
        m = re.search(r'/rest/v1/([a-z_]+)', rq.url)
        if '/auth/v1/token' in rq.url: return route.fulfill(status=400, headers=cors, content_type='application/json', body=json.dumps({'error': 'invalid_grant', 'error_description': 'Invalid Refresh Token'}))
        if '/rpc/vincular_miembro' in rq.url: return route.fulfill(status=200, headers=cors, content_type='application/json', body='null')  # la app liga la cuenta con su fila de miembros; ya no escribe user_id
        if '/rpc/mis_credenciales' in rq.url: return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps([c for c in s.creds if not c.get('revocada')]))
        if '/rpc/emitir_credencial' in rq.url:
            al = json.loads(rq.post_data or '{}').get('p_alcance'); s.creds = [dict(c, revocada='x') if c['alcance'] == al else c for c in s.creds]; s.creds.append({'alcance': al, 'pista': TOKEN[-4:], 'creada': '2029-09-04T10:00:00Z', 'usada': None})
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(TOKEN))  # el secreto solo viaja en esta respuesta
        if not m: return route.fulfill(status=404, headers=cors, content_type='application/json', body='{}')
        t = m.group(1)
        if rq.method == 'GET':
            if t in s.sin_tablas: return route.fulfill(status=404, headers=cors, content_type='application/json', body=json.dumps({'code': 'PGRST205', 'message': 'no existe'}))
            filas = s.datos.get(t, [])
            for k, v in parse_qs(urlparse(rq.url).query).items():
                if v[0].startswith('eq.') and k not in ('select',): filas = [f for f in filas if str(f.get(k)) == v[0][3:]]
            if t == 'miembros': filas = [f for f in filas if f['email'] == s.email] if s.miembro else []
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(filas))
        if rq.method == 'POST' and rq.post_data:  # el «servidor» guarda lo que le llega (llave compuesta o id), como haría Postgres
            filas = json.loads(rq.post_data); filas = filas if isinstance(filas, list) else [filas]
            llave = {'votos': ['slot_id', 'lugar_id', 'rol', 'ronda'], 'votos_enviados': ['slot_id', 'rol', 'ronda']}.get(t, ['id'])
            for f in filas:
                i = next((i for i, x in enumerate(s.datos.setdefault(t, [])) if all(x.get(k) == f.get(k) for k in llave)), None)
                if i is None: s.datos[t].append(f)
                else: s.datos[t][i].update(f)
        return route.fulfill(status=201 if rq.method == 'POST' else 204, headers=cors, body='')
def soltar(srv):
    srv.modo = 'ok'; xs, srv.retenidos = srv.retenidos, []
    for rt in xs:
        try: srv.manejar(rt)
        except Exception: pass  # la app ya la había cortado
def contexto(b, srv, sesion_email='osv@x.com', vencida=False):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block')
    init = "localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';"
    if sesion_email: init += f"if (!localStorage['sb-{REF}-auth-token']) localStorage['sb-{REF}-auth-token'] = JSON.stringify({json.dumps(dict(SESION(sesion_email), expires_at=int(time.time()) - 100) if vencida else SESION(sesion_email))});"
    c.add_init_script(init)
    c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), srv.manejar)
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    c.route(re.compile(r'wss://.*'), lambda r: r.abort())
    return c
def abrir(c, esperar=1800):
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{BASE}/web/'); pg.wait_for_timeout(esperar); return pg, errs
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(300)
def cache(pg): return pg.evaluate("JSON.parse(localStorage.it27cache || 'null')")

with sync_playwright() as p:
    b = p.chromium.launch()

    print('Arranque con señal')
    srv = Servidor(); c = contexto(b, srv); pg, errs = abrir(c)
    ok('con sesión y servidor: entra a la app', pg.locator('#app').is_visible() and pg.locator('#entrar').is_hidden(), pg.inner_text('body')[:200])
    sel = [u for (m, u, _) in srv.pedidos if m == 'GET' and '/rest/v1/miembros' in u]
    ok('miembros se lee por columnas (email, rol, nombre, user_id, creado), nunca select=*', sel and all('select=email%2Crol%2Cnombre%2Cuser_id%2Ccreado' in u or 'select=email,rol,nombre,user_id,creado' in u for u in sel), sel)
    ch = cache(pg)
    ok('la copia queda ligada a la identidad (correo y rol) con las tablas leídas, sin posiciones del otro', ch and ch['email'] == 'osv@x.com' and ch['yo'] == 'osv' and 'plan' in ch['E'] and 'posiciones' not in ch['E'], list((ch or {}).get('E', {}).keys()))
    ok('en la copia no hay ningún token de ingesta', 'token_ingesta' not in json.dumps(ch))
    ok('tras entrar la app llama a rpc(vincular_miembro) y nunca escribe user_id en miembros', any(m == 'POST' and '/rpc/vincular_miembro' in u for (m, u, _) in srv.pedidos) and not any(m in ('PATCH', 'POST', 'PUT') and '/rest/v1/miembros' in u for (m, u, _) in srv.pedidos), [(m, u) for (m, u, _) in srv.pedidos if 'miembros' in u or 'vincular' in u])
    ok('el itinerario sale de la tabla viaje (hay días en la tira)', any(m == 'GET' and '/rest/v1/viaje' in u for (m, u, _) in srv.pedidos) and pg.locator('#dias [data-d]').count() > 10, pg.locator('#dias [data-d]').count())
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('#t-cuenta details.avanzado').forEach(d => d.open = true)"); pg.wait_for_timeout(600)
    ok('Conexiones: sin credenciales emitidas no se muestra ningún secreto ni link con «?t=»', TOKEN not in pg.inner_text('#t-cuenta') and not pg.evaluate("[...document.querySelectorAll('#t-cuenta .copiar input')].some(i => /[?&]t=/.test(i.value))"), pg.inner_text('#conexiones')[:300])
    for al in ('pagos', 'calendario'):
        pg.click(f'#conexiones [data-cred=emitir][data-alcance={al}]'); pg.wait_for_timeout(400); pg.click('#dlg-f [value=si]'); pg.wait_for_timeout(700)  # ola 5: Conectar pide confirmar
    links = pg.evaluate("[...document.querySelectorAll('#t-cuenta .copiar input')].map(i => i.value)")
    ok('el secreto llega por rpc(emitir_credencial) y se ve al emitirlo; solo el calendario (solo lectura) lo lleva en la liga (?t=)', any('/rpc/emitir_credencial' in u for (_, u, _) in srv.pedidos) and TOKEN in pg.inner_text('#t-cuenta') + ' '.join(links) and any(v.endswith('/ingest/calendario?t=' + TOKEN) for v in links) and not any('?t=' in v for v in links if 'ingest/pago' in v), links)
    ok('el calendario no recibe el token de escritura', not any('ingest/ubicacion?t=' in v or 'ingest/pago?t=' in v for v in links))
    tab(pg, 'dia'); pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('#t-cuenta details.avanzado').forEach(d => d.open = true)"); pg.wait_for_timeout(500)
    ok('el secreto se ve una sola vez: al salir de la cuenta y volver ya no está (queda «Active ····pista»)', TOKEN not in pg.inner_text('#t-cuenta') and not any(TOKEN in v for v in pg.evaluate("[...document.querySelectorAll('#t-cuenta input')].map(i => i.value)")) and 'Active' in pg.inner_text('#conexiones'), pg.inner_text('#conexiones')[:300])
    ok('NADA de token en localStorage ni sessionStorage', TOKEN not in pg.evaluate("JSON.stringify(localStorage) + JSON.stringify(sessionStorage)"))
    for k in ('it27', 'it27yo'): ok(f'no existe la clave vieja «{k}»', pg.evaluate(f"localStorage.getItem('{k}')") is None)
    pg.close()

    print('Arranque sin señal con la copia de ESA identidad')
    srv.modo = 'caida'; n_plan = len(ch['E']['plan']); pg, errs = abrir(c, 2200)
    ok('con sesión pero sin red: la app abre con lo último guardado (no «no estás en la lista»)', pg.locator('#app').is_visible() and "isn't on the list" not in pg.inner_text('#entrar'), pg.inner_text('body')[:200])
    ok('muestra el aviso de sin señal y lo de la copia (Cosa en caché)', pg.is_visible('#offline')); tab(pg, 'dia'); pg.wait_for_timeout(300)
    ok('la copia no se vacía por el fallo: sigue con las mismas tablas y filas', cache(pg)['E']['plan'] == ch['E']['plan'] and len(cache(pg)['E']['plan']) == n_plan and 'Cosa en caché' in pg.inner_text('#dia'), cache(pg)['E']['plan'])
    pg.close()
    srv.modo = 'ok'; pg, errs = abrir(c, 2000)
    ok('al volver el servidor se arranca normal y se relee', pg.locator('#app').is_visible() and not pg.is_visible('#offline')); pg.close()

    print('Sesión vencida: sin señal se abre la copia; con la sesión revocada se pide entrar otra vez')
    srvv = Servidor(); cv = contexto(b, srvv); pgv, _ = abrir(cv, 1800); pgv.close()  # una vez con señal para dejar la copia
    cv.close(); srvx = Servidor(); srvx.modo = 'caida'
    cx = contexto(b, srvx, vencida=True); cx.add_init_script("localStorage.it27cache = localStorage.it27cache || " + json.dumps(json.dumps({'v': 2, 'email': 'osv@x.com', 'yo': 'osv', 'hora': None, 'cargadas': ['plan', 'viaje'], 'E': {'plan': TABLAS['plan'], 'viaje': TABLAS['viaje']}})))
    pg, errs = abrir(cx, 5500)
    ok('sesión vencida y sin red (fallo de red al renovar): abre la copia de esa identidad', pg.locator('#app').is_visible() and 'Cosa en caché' in pg.inner_text('#dia'), pg.inner_text('body')[:200]); pg.close(); cx.close()
    srvy = Servidor(); cy = contexto(b, srvy, vencida=True); cy.add_init_script("localStorage.it27cache = localStorage.it27cache || " + json.dumps(json.dumps({'v': 2, 'email': 'osv@x.com', 'yo': 'osv', 'hora': None, 'cargadas': ['plan', 'viaje'], 'E': {'plan': TABLAS['plan'], 'viaje': TABLAS['viaje']}})))
    pg, errs = abrir(cy, 2500)
    ok('sesión vencida con el servidor sano que la rechaza: pide entrar, no abre ninguna copia', pg.locator('#app').is_hidden() and pg.locator('#entrar').is_visible() and 'Cosa en caché' not in pg.inner_text('body')); pg.close(); cy.close()

    print('«No estás en la lista» solo cuando el servidor responde que no')
    srv2 = Servidor(); srv2.miembro = False; c2 = contexto(b, srv2); pg, errs = abrir(c2)
    ok('miembros vacío con servidor sano: «isn\'t on this trip\'s list. Ask the person who organizes…» (C5)', "isn't on this trip's list. Ask the person who organizes" in pg.inner_text('#entrar') and pg.locator('#app').is_hidden(), pg.inner_text('#entrar')); pg.close(); c2.close()

    print('La copia de otra persona no se abre')
    srv3 = Servidor('lau@x.com'); c3 = contexto(b, srv3, 'lau@x.com')
    c3.add_init_script("if (!localStorage.it27cache) localStorage.it27cache = JSON.stringify({v: 2, email: 'osv@x.com', yo: 'osv', hora: null, cargadas: ['plan'], E: {plan: [{id: 'z', d: 3, h: '09:00', quien: 'ambos', txt: 'DE TEO'}]}});")
    srv3.modo = 'caida'; pg, errs = abrir(c3, 2000)
    ok('sesión de Mia sin red y copia de Teo: no se abre la copia ajena (queda en la entrada)', pg.locator('#app').is_hidden() and 'DE TEO' not in pg.inner_text('body'), pg.inner_text('body')[:200]); pg.close(); c3.close()
    c4 = contexto(b, Servidor(), None); c4.add_init_script("localStorage.it27cache = JSON.stringify({v: 2, email: 'osv@x.com', yo: 'osv', cargadas: ['plan'], E: {plan: [{id: 'z', d: 3, h: '09:00', quien: 'ambos', txt: 'DE TEO'}]}}); localStorage.it27yo = 'osv'")
    pg, errs = abrir(c4, 1500)
    ok('sin sesión no se abre ninguna copia ni se usa «it27yo» como identidad', pg.locator('#app').is_hidden() and pg.locator('#entrar').is_visible() and 'DE TEO' not in pg.inner_text('body')); pg.close(); c4.close()

    print('Escribir con wifi pero sin internet (fetch cae; navigator.onLine sigue en true)')
    srv5 = Servidor(); c5 = contexto(b, srv5); pg, errs = abrir(c5); tab(pg, 'gastos'); n0 = pg.locator('#t-gastos .pago').count()
    srv5.modo = 'caida'; srv5.pedidos.clear()
    pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', '12'); pg.fill('#dlg-f [name=comercio]', 'Trattoria'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(1500)
    ok('el diálogo se cierra, el pago se ve y el chip dice «Pending (1)» y el aviso «Pending to send (1)» (sin «Payment saved»)', not pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#t-gastos .pago').count() == n0 + 1 and 'Pending (1)' in pg.inner_text('#pendientes') and 'Pending to send (1)' in (pg.get_attribute('#pendientes', 'title') or '') and 'Pending to send (1)' in pg.inner_text('#toast') and 'Payment saved' not in pg.inner_text('#toast'), pg.inner_text('#toast'))
    ok('el aviso «Offline» aparece aunque navigator.onLine sea true (un fetch caído también cuenta)', pg.evaluate("navigator.onLine") and pg.is_visible('#offline'))
    srv5.modo = 'ok'; pg.evaluate("dispatchEvent(new Event('online'))"); pg.wait_for_timeout(2500)
    post = [(u, d) for (m, u, d) in srv5.pedidos if m == 'POST' and '/rest/v1/pagos' in u]
    cuerpo = json.loads(post[-1][1]) if post else {}
    ok('al volver el servidor el pago se envía una vez con su id (reintento idempotente)', len(post) >= 1 and cuerpo.get('comercio') == 'Trattoria' and re.match(r'[0-9a-f-]{36}', str(cuerpo.get('id', ''))), post)
    ok('el chip y el aviso desaparecen', not pg.is_visible('#pendientes') and not pg.is_visible('#offline')); pg.close()

    print('Votos: se relee el slot tras votar y enviar (RLS decide qué se ve)')
    # ola 4 (C1): sin las reglas de voto aceptadas por los dos, ♥ y ✕ están apagados y un toque no escribe nada
    srv5.pedidos.clear(); pg, errs = abrir(c5); tab(pg, 'comer')
    apagado = pg.locator('button.voto.si[data-lugar="arm"]').is_disabled()
    pg.evaluate("document.querySelector('button.voto.si[data-lugar=arm]').click()"); pg.wait_for_timeout(800)
    ok('sin reglas de voto aceptadas, ♥ está apagado y un toque forzado no escribe votos', apagado and not any(m == 'POST' and '/rest/v1/votos' in u for (m, u, _) in srv5.pedidos), [(m, u) for (m, u, _) in srv5.pedidos if m == 'POST']); pg.close()
    srv5.datos['acuerdos'] = [{'id': i, 'texto': i, 'osv': True, 'lau': True} for i in ('veto', 'elige', 'empate')]  # con las reglas aceptadas por los dos, votar funciona como siempre
    srv5.pedidos.clear(); pg, errs = abrir(c5); tab(pg, 'comer'); pg.click('button.voto.si[data-lugar="arm"]'); pg.wait_for_timeout(1800)
    ok('después del voto propio se vuelve a leer ese slot (votos y votos_enviados filtrados por slot_id)', any(m == 'GET' and '/rest/v1/votos?' in u and 'slot_id=eq.d03-cena' in u for (m, u, _) in srv5.pedidos) and any(m == 'GET' and '/rest/v1/votos_enviados?' in u and 'slot_id=eq.d03-cena' in u for (m, u, _) in srv5.pedidos), [u for (m, u, _) in srv5.pedidos][:12])
    ok('el voto se envió con la llave compuesta (on_conflict=slot_id,lugar_id,rol,ronda)', any(m == 'POST' and '/rest/v1/votos?' in u and 'on_conflict=slot_id%2Clugar_id%2Crol%2Cronda' in u.replace(',', '%2C') for (m, u, _) in srv5.pedidos), [u for (m, u, _) in srv5.pedidos if m == 'POST'])
    srv5.pedidos.clear(); pg.click('[data-acc=enviar]'); pg.wait_for_timeout(1800)
    ok('«Send my vote» escribe en votos_enviados y relee el slot', any(m == 'POST' and '/rest/v1/votos_enviados' in u for (m, u, _) in srv5.pedidos) and any(m == 'GET' and '/rest/v1/votos?' in u for (m, u, _) in srv5.pedidos), [(m, u) for (m, u, _) in srv5.pedidos])
    pg.close()
    srv6 = Servidor(); srv6.sin_tablas.add('votos_enviados'); c6 = contexto(b, srv6); pg, errs = abrir(c6); tab(pg, 'comer')
    ok('si el servidor aún no tiene votos_enviados, queda la regla vieja: sin botón «Send my vote», con ♥ ✕, y nada se rompe', pg.locator('[data-acc=enviar]').count() == 0 and pg.locator('button.voto').count() > 0 and not errs, (pg.locator('[data-acc=enviar]').count(), pg.locator('button.voto').count(), errs)); pg.close(); c6.close()
    print('Red muy lenta: la copia se pinta ya, el servidor refresca después y a los 8 s se avisa')
    srvl = Servidor(); cl = contexto(b, srvl); pg, _ = abrir(cl, 1800); pg.close()  # una vez con señal para dejar la copia
    srvl.modo = 'colgado'; srvl.datos['plan'][0]['txt'] = 'Cosa nueva del servidor'
    pg, errs = abrir(cl, 100)
    pg.wait_for_selector('#dia .hj-nombre', timeout=4000); tab(pg, 'dia')
    ok('con copia se pinta el plan sin que el servidor haya contestado nada', pg.locator('#app').is_visible() and 'Cosa en caché' in pg.inner_text('#dia') and len(srvl.retenidos) > 0, pg.inner_text('body')[:300])
    ok('antes del límite no se muestra ningún aviso', not pg.is_visible('#offline') and not pg.locator('#r9-carga').count(), pg.inner_text('body')[:300])
    pg.wait_for_timeout(8500)
    ok('pasado el límite se queda con la copia y lo dice en el aviso de siempre', pg.is_visible('#offline') and 'what was saved' in pg.inner_text('#offline') and 'Cosa en caché' in pg.inner_text('#dia'), pg.inner_text('body')[:300])
    soltar(srvl); pg.wait_for_timeout(2500)
    ok('cuando el servidor contesta se refresca y el aviso se quita', 'Cosa nueva del servidor' in pg.inner_text('#dia') and not pg.is_visible('#offline') and not errs, (pg.inner_text('body')[:300], errs)); pg.close()

    print('Escribir mientras la carga sigue pendiente no se pierde')
    srvl.modo = 'colgado'; pg, errs = abrir(cl, 1500); tab(pg, 'gastos'); n0 = pg.locator('#t-gastos .pago').count()
    pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', '12'); pg.fill('#dlg-f [name=comercio]', 'Trattoria lenta'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(600)
    soltar(srvl); pg.wait_for_timeout(3500)
    ok('el pago escrito durante la carga sigue a la vista y llegó al servidor', 'Trattoria lenta' in pg.inner_text('#t-gastos') and pg.locator('#t-gastos .pago').count() == n0 + 1 and any(x.get('comercio') == 'Trattoria lenta' for x in srvl.datos['pagos']), (pg.inner_text('#t-gastos')[:300], srvl.datos['pagos'], errs)); pg.close()

    print('El servidor nunca contesta: se corta, queda la copia y «Retry» vuelve a leer')
    srvl.modo = 'colgado'; srvl.retenidos = []; pg, errs = abrir(cl, 32500); tab(pg, 'dia')
    ok('tras el corte sigue la copia con su aviso, sin errores', 'Cosa nueva del servidor' in pg.inner_text('#dia') and pg.is_visible('#offline') and not errs, (pg.inner_text('body')[:300], errs))
    srvl.modo = 'ok'; srvl.datos['plan'][0]['txt'] = 'Cosa tras reintentar'; pg.click('#offline .r9-reintentar-barra'); pg.wait_for_timeout(3000)
    ok('al reintentar se lee del servidor y el aviso se quita', 'Cosa tras reintentar' in pg.inner_text('#dia') and not pg.is_visible('#offline'), pg.inner_text('body')[:300]); pg.close(); cl.close()

    print('Sin copia y con red muy lenta: no queda en blanco')
    srvn = Servidor(); srvn.modo = 'colgado'; cn = contexto(b, srvn); pg, errs = abrir(cn, 9000)
    ok('a los 8 s dice que el servidor tarda', pg.locator('#entrar').is_visible() and 'taking a long time' in pg.inner_text('#m-entrar'), pg.inner_text('body')[:300])
    soltar(srvn); pg.wait_for_timeout(2500)
    ok('cuando contesta, entra a la app', pg.locator('#app').is_visible() and pg.locator('#entrar').is_hidden(), (pg.inner_text('body')[:300], errs)); pg.close(); cn.close()
    c5.close(); c.close(); b.close()
print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron')
sys.exit(1 if fallas else 0)
