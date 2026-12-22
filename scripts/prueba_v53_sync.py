# v53 · paquete SYNC (Playwright sin interfaz). Servidor Supabase FALSO con page.route y el cliente real de supabase-js; nada sale a internet
# (*.supabase.co se resuelve a un puerto cerrado y todo lo de terceros se corta o se contesta aquí). Sale con 1 si algo falla.
# Uso: BASE=http://localhost:8884 python3 scripts/prueba_v53_sync.py   (sirviendo la raíz del repo con python3 -m http.server)
# Cubre: OFF-01 (nunca «Saved.» si no se aplicó), OFF-08 (aviso de fusión), OFF-03 (petición colgada), OFF-04 (onLine atascado), OFF-02 (SW sin mezcla),
# OFF-05/06 (arranque sin red con copia parcial o dañada), OFF-09 (401), OFF-11 (sesión que ya no vale), SEG-06 (cerrar sesión), UX-05 (mapa perezoso),
# ARQ-05 (versión visible), SEG-03 (CSP aplicada: un servidor local que manda las cabeceras de scripts/despliegue/_headers).
import os, re, sys, json, time, copy, datetime, threading, functools
from urllib.parse import urlparse, parse_qs, unquote
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
ThreadingHTTPServer.request_queue_size = 128  # el navegador pide decenas de archivos a la vez; con 5 en espera, macOS corta conexiones
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI); sys.path.insert(0, AQUI)
from ola3_mock import TABLAS, SESION, REF
BASE = os.environ.get('BASE', 'http://localhost:8884')
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
ahora = lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
def _ts(v):
    try: return datetime.datetime.fromisoformat(str(v).replace('Z', '+00:00')).timestamp()
    except Exception: return str(v)
PNG = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cfc0000003010100c9fe92ef0000000049454e44ae426082')

class Servidor:  # el mismo servidor falso del auditor OFF (pruebas/OFF_lib.py), reducido a lo que se usa aquí
    def __init__(s, email='osv@x.com', yo='osv'):
        s.modo = 'ok'; s.email = email; s.yo = yo; s.pedidos = []; s.aplicadas = []; s.sin_red = False
        s.datos = copy.deepcopy(TABLAS)
        s.datos['plan'] = [
            {'id': 'p1', 'd': 3, 'h': '10:00', 'quien': 'ambos', 'txt': 'Cosa en caché', 'dur_min': 60, 'nota': None, 'editado': '2032-05-01T10:00:00.000000+00:00', 'editado_por': 'lau', 'borrado': None},
            {'id': 'p2', 'd': 3, 'h': '12:00', 'quien': 'ambos', 'txt': 'Segunda cosa', 'dur_min': 30, 'nota': None, 'editado': '2032-05-01T10:00:00.000000+00:00', 'editado_por': 'lau', 'borrado': None}]
        s.datos['tareas'] = []
    def otro_edita(s, tabla, id, cambios, por='lau'):
        for x in s.datos[tabla]:
            if x['id'] == id: x.update(cambios); x['editado'] = ahora(); x['editado_por'] = por; return x
    def filtra(s, filas, q):
        for k, v in q.items():
            if k in ('select', 'order', 'limit', 'on_conflict', 'columns'): continue
            v = v[0]
            if v.startswith('eq.'): filas = [f for f in filas if str(f.get(k)) == v[3:] or (k == 'editado' and f.get(k) and _ts(f.get(k)) == _ts(unquote(v[3:])))]
            elif v == 'is.null': filas = [f for f in filas if f.get(k) is None]
        return filas
    def manejar(s, route):
        rq = route.request; u = urlparse(rq.url); q = parse_qs(u.query)
        if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        if not u.hostname.endswith('.supabase.co'): return route.abort()
        s.pedidos.append((rq.method, rq.url, rq.post_data, time.time()))
        if s.sin_red: return route.abort('internetdisconnected')
        if s.modo == 'caida': return route.abort('connectionfailed')
        if '/auth/v1/logout' in rq.url: return route.fulfill(status=204, headers=CORS, body='')
        if '/auth/v1/token' in rq.url: return route.fulfill(status=400, headers=CORS, content_type='application/json', body=json.dumps({'error': 'invalid_grant', 'error_description': 'Invalid Refresh Token: Refresh Token Not Found', 'code': 'refresh_token_not_found', 'error_code': 'refresh_token_not_found', 'msg': 'Invalid Refresh Token: Refresh Token Not Found'}))
        if s.modo == 's401': return route.fulfill(status=401, headers=CORS, content_type='application/json', body=json.dumps({'code': 'PGRST301', 'message': 'JWT expired'}))
        if '/rpc/vincular_miembro' in rq.url: return route.fulfill(status=200, headers=CORS, content_type='application/json', body='null')
        if '/rpc/' in rq.url: s.aplicadas.append(('RPC', rq.url.split('/rpc/')[1], None, rq.post_data)); return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
        m = re.search(r'/rest/v1/([a-z_]+)', rq.url)
        if not m: return route.fulfill(status=404, headers=CORS, content_type='application/json', body='{}')
        t = m.group(1); tabla = s.datos.setdefault(t, [])
        if rq.method == 'GET':
            filas = s.filtra(tabla, q)
            if t == 'miembros': filas = [f for f in filas if f['email'] == s.email]
            body = json.dumps(filas)
            if 'application/vnd.pgrst.object' in (rq.headers.get('accept') or ''):
                if not filas: return route.fulfill(status=406, headers=CORS, content_type='application/json', body=json.dumps({'code': 'PGRST116', 'message': 'no rows'}))
                body = json.dumps(filas[0])
            return route.fulfill(status=200, headers=CORS, content_type='application/json', body=body)
        if rq.method == 'DELETE':
            for g in s.filtra(tabla, q): tabla.remove(g); s.aplicadas.append(('DELETE', t, g.get('id'), None))
            return route.fulfill(status=204, headers=CORS, body='')
        if rq.method == 'PATCH':
            cuerpo = json.loads(rq.post_data or '{}'); filas = s.filtra(tabla, q)
            if 'base_editado' in cuerpo:
                be = cuerpo.pop('base_editado')
                for f in filas:
                    if be is not None and f.get('editado') and _ts(f['editado']) != _ts(be):
                        return route.fulfill(status=400, headers=CORS, content_type='application/json', body=json.dumps({'code': 'PT409', 'message': 'Alguien la cambió mientras lo editabas'}))
            for f in filas: f.update(cuerpo); f['editado'] = ahora(); f['editado_por'] = s.yo; s.aplicadas.append(('PATCH', t, f.get('id'), cuerpo))
            return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(filas))
        if rq.method == 'POST':
            filas = json.loads(rq.post_data or '[]'); filas = filas if isinstance(filas, list) else [filas]; out = []
            llave = (q.get('on_conflict') or ['id'])[0].split(',')
            for f in filas:
                i = next((i for i, x in enumerate(tabla) if all(x.get(k) == f.get(k) for k in llave)), None)
                if i is None: n = dict(f); n.setdefault('editado', ahora()); tabla.append(n); out.append(n); s.aplicadas.append(('INSERT', t, f.get('id'), f))
                else: tabla[i].update(f); tabla[i]['editado'] = ahora(); out.append(tabla[i]); s.aplicadas.append(('UPSERT-UPD', t, f.get('id'), f))
            return route.fulfill(status=201, headers=CORS, content_type='application/json', body=json.dumps(out))
        return route.fulfill(status=204, headers=CORS, body='')
    def escrituras(s, tabla=None): return [a for a in s.aplicadas if tabla is None or a[1] == tabla]

INIT = "localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';"
def contexto(b, srv, sw='block', extra_init='', sesion=None):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers=sw, locale='en-US')
    ses = sesion or SESION('osv@x.com')
    c.add_init_script(INIT + f"if (!localStorage['sb-{REF}-auth-token']) localStorage['sb-{REF}-auth-token'] = JSON.stringify({json.dumps(ses)});" + extra_init)
    c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), srv.manejar)
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|photon).*'), lambda r: r.abort())
    c.route(re.compile(r'wss://.*'), lambda r: r.abort())
    return c
def abrir(c, url=None, esperar=True):
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200])); pg.on('dialog', lambda d: d.accept())
    pg.goto(url or f'{BASE}/web/')
    if esperar:
        pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1200)
        pg.evaluate("document.querySelector('#dias [data-d=\"3\"]')?.click()"); pg.wait_for_timeout(300)
    return pg
def sin_red(c, srv, v): c.set_offline(v); srv.sin_red = v
def barra(pg): return pg.evaluate("(() => { const o = document.querySelector('#offline'); return o && !o.hidden ? o.innerText.trim() : null; })()")
def pastilla(pg): return pg.evaluate("(() => { const o = document.querySelector('#pendientes'); return o && !o.hidden ? o.textContent.trim() : null; })()")
def cola_idb(pg, nombre='it27-outbox'):
    return pg.evaluate("""n => new Promise(ok => { const r = indexedDB.open(n); r.onerror = () => ok(null); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('cola')) { d.close(); return ok([]); } const q = d.transaction('cola').objectStore('cola').getAll(); q.onsuccess = () => { d.close(); ok(q.result); }; q.onerror = () => ok(null); }; })""", nombre)
def editar(pg, pid, **k):
    pg.evaluate(f"document.querySelector('[data-plan=\"{pid}\"]').click()"); pg.wait_for_timeout(400)
    for a, v in k.items(): pg.fill(f'#dlg-f [name={a}]', v)
    pg.click('#dlg-f button.prim[value=si]')
def esperar_js(pg, expr, ms=20000):  # sin wait_for_function: con la CSP aplicada, Playwright no puede evaluar cadenas dentro de la página
    t = time.time()
    while time.time() - t < ms / 1000:
        if pg.evaluate(expr): return True
        pg.wait_for_timeout(250)
    raise TimeoutError('no se cumplió: ' + expr)
def espera_sw(pg):
    pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller", timeout=30000)
    pg.wait_for_function("caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.keys())))).then(x => x.some(a => a.length > 40))", timeout=30000)
OBS = """() => { window.__tl = []; const t0 = performance.now(); const f = () => { const t = document.querySelector('#toast'); const d = document.querySelector('#dlg'); window.__tl.push([Math.round(performance.now()-t0), t && !t.hidden ? t.innerText.trim() : null, d && d.open ? d.innerText.replace(/\\s+/g,' ').slice(0,160) : null]); }; new MutationObserver(f).observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true}); }"""

N = {'ok': 0, 'mal': 0}
def ok(nombre, cond, extra=''):
    N['ok' if cond else 'mal'] += 1; print(f"  {'✓' if cond else '✗'} {nombre}" + ('' if cond else f"   {str(extra)[:400]}"), flush=True)

# Servidor local que manda las cabeceras de scripts/despliegue/_headers (lo que hace Cloudflare Pages), para probar la CSP aplicada.
def reglas_cabeceras():
    out, cur = [], None
    for l in open(os.path.join(RAIZ, 'scripts/despliegue/_headers')).read().split('\n'):
        if not l.strip() or l.lstrip().startswith('#'): continue
        if not l[0].isspace(): cur = (re.compile('^' + re.escape(l.strip()).replace('\\*', '.*') + '$'), []); out.append(cur)
        elif cur: k, v = l.strip().split(':', 1); cur[1].append((k.strip(), v.strip()))
    return out
class ConCabeceras(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        ruta = urlparse(self.path).path
        for rx, hs in REGLAS:
            if rx.match(ruta):
                for k, v in hs: self.send_header(k, v)
        super().end_headers()
REGLAS = reglas_cabeceras()

def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--host-resolver-rules=MAP *.supabase.co 127.0.0.1:9'])

        print('OFF-01 · la fila ya no existe: nunca «Saved.», y el aviso dice qué no se aplicó')
        srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.evaluate(OBS)
        srv.datos['plan'] = [x for x in srv.datos['plan'] if x['id'] != 'p1']
        editar(pg, 'p1', h='11:00'); pg.wait_for_timeout(4500)
        tl = pg.evaluate('window.__tl'); toasts = [x[1] for x in tl if x[1]]; dlgs = [x[2] for x in tl if x[2]]
        ok('ningún aviso dice «Saved.» (antes salía 5 ms después del «no se aplicó»)', not any(t.startswith('Saved') for t in toasts), toasts[-5:])
        aviso = next((d for d in dlgs if 'no longer exists' in d), '')
        ok('el aviso nombra el campo y el valor («Time: 11:00»), sin «: .»', 'Time: 11:00' in aviso and ': .' not in aviso, aviso)
        ok('nada se escribió en el servidor', len(srv.escrituras('plan')) == 0, srv.escrituras('plan')); c.close()

        print('OFF-08 · el aviso «se conservan los cambios de los dos» no se tapa con otro «Saved.»')
        srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.evaluate(OBS)
        srv.otro_edita('plan', 'p1', {'nota': 'x'}); editar(pg, 'p1', h='11:00'); pg.wait_for_timeout(4000)
        toasts = [x[1] for x in pg.evaluate('window.__tl') if x[1]]
        ok('el último aviso es el de fusión', bool(toasts) and 'both changes are kept' in toasts[-1], toasts[-3:]); c.close()

        print('OFF-03 · una escritura que nunca contesta no detiene la cola para siempre')
        srv = Servidor(); c = contexto(b, srv); pg = abrir(c); colgadas = []; orig = srv.manejar
        def cuelga(route):
            if route.request.method == 'PATCH' and srv.modo == 'cuelga': colgadas.append(route); return  # nunca responde
            return orig(route)
        c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), cuelga)
        # El servidor no contesta ninguna escritura durante 19 s (portal cautivo, red que acepta y no responde); después vuelve.
        srv.modo = 'cuelga'; t0 = time.time(); editar(pg, 'p1', h='10:55'); pg.wait_for_timeout(3000); editar(pg, 'p2', h='13:13'); vistos = set()
        while time.time() - t0 < 50 and len(srv.escrituras('plan')) < 2:
            if srv.modo == 'cuelga' and time.time() - t0 > 19: srv.modo = 'ok'
            p = pastilla(pg); vistos.add(p); pg.wait_for_timeout(400)
        ok('las dos escrituras llegan solas, en orden, tras el corte (antes: 0 en 20 s)', [a[2] for a in srv.escrituras('plan')] == ['p1', 'p2'], (srv.escrituras('plan'), round(time.time() - t0, 1)))
        ok('mientras tanto la pastilla dijo el motivo («server not answering»)', any(v and 'not answering' in v for v in vistos), vistos)
        pg.wait_for_timeout(1500); ok('la pastilla se fue al vaciarse', pastilla(pg) is None, pastilla(pg)); c.close()

        print('OFF-04 · navigator.onLine atascado en false con el servidor alcanzable')
        srv = Servidor(); c = contexto(b, srv, extra_init="try { Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }); } catch (e) {}"); pg = abrir(c)
        editar(pg, 'p1', h='07:07'); pg.wait_for_timeout(6000)
        ok('la escritura sale (antes: 0 en 33 s y «Retrying on its own» falso)', len(srv.escrituras('plan')) == 1, (len(srv.escrituras('plan')), pastilla(pg), barra(pg)))
        ok('sin pastilla de pendiente', pastilla(pg) is None, pastilla(pg)); c.close()

        print('OFF-09 · 401 con la sesión viva: pide entrar de nuevo y no pierde lo pendiente')
        srv = Servidor(); c = contexto(b, srv); pg = abrir(c); srv.modo = 's401'
        editar(pg, 'p1', h='10:10'); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(5000)
        t = barra(pg) or ''
        ok('la barra dice que el servidor no aceptó la sesión (no «servidor no disponible»)', 'did not accept your session' in t, t)
        ok('el botón de la barra es «Sign in again»', pg.evaluate("document.querySelector('#offline button')?.textContent") == 'Sign in again', pg.evaluate("document.querySelector('#offline button')?.textContent"))
        ok('la pastilla dice el motivo', 'sign in again' in (pastilla(pg) or ''), pastilla(pg))
        pg.click('#offline button'); pg.wait_for_timeout(3500)
        ok('al tocarlo (sin poder renovar) se pide entrar', pg.evaluate("!document.querySelector('#entrar').hidden"), pg.evaluate("document.querySelector('#m-entrar')?.innerText"))
        ok('el cambio sigue en la cola, con su dueño', len(cola_idb(pg) or []) == 1 and (cola_idb(pg) or [{}])[0].get('dueno') == 'u1', cola_idb(pg)); c.close()

        print('SEG-06 · cerrar sesión conserva lo no enviado y los boletos de esa cuenta, y lo dice (decisión del dueño, 16-dic-2026)')
        srv = Servidor(); c = contexto(b, srv); pg = abrir(c)
        sin_red(c, srv, True); pg.wait_for_timeout(400); editar(pg, 'p1', h='10:40'); pg.wait_for_timeout(1200); srv.modo = 'caida'; sin_red(c, srv, False); pg.wait_for_timeout(500)
        pg.evaluate("""() => new Promise(ok => { const q = indexedDB.open('insieme-boletos', 1); q.onupgradeneeded = () => { const s = q.result.createObjectStore('boletos', { keyPath: ['usuario_id', 'reserva_id'] }); s.createIndex('usuario', 'usuario_id'); };
          q.onsuccess = () => { const d = q.result, t = d.transaction('boletos', 'readwrite'); t.objectStore('boletos').put({ usuario_id: 'u1', reserva_id: 'r1', d: 3, titulo: 'Boleto', tipo: 'image/png', bytes: 4, guardado: Date.now(), datos: new ArrayBuffer(4) }); t.oncomplete = () => { d.close(); ok(); }; }; })""")
        pg.evaluate("localStorage.setItem('it27-rutas', '[]')")
        ok('precondición: 1 cambio en cola', len(cola_idb(pg) or []) == 1)
        pg.click('#yo'); pg.wait_for_timeout(600); pg.click('#salir'); pg.wait_for_timeout(700)
        dlg = pg.evaluate("(() => { const d = document.querySelector('#dlg'); return d && d.open ? d.innerText.replace(/\\s+/g,' ') : null; })()") or ''
        ok('el aviso dice que el cambio sin enviar y los boletos se quedan en el teléfono', '1 change is not sent yet. It stays on this phone' in dlg and 'Tickets saved on this phone stay' in dlg, dlg)
        pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(4000)
        bol = pg.evaluate("""() => new Promise(ok => { const q = indexedDB.open('insieme-boletos'); q.onsuccess = () => { const d = q.result; if (!d.objectStoreNames.contains('boletos')) { d.close(); return ok(0); } const r = d.transaction('boletos').objectStore('boletos').getAll(); r.onsuccess = () => { d.close(); ok(r.result.filter(x => x.usuario_id === 'u1').length); }; }; })""")
        ok('el boleto de esa cuenta sigue en el teléfono', bol == 1, bol)
        ok('el cambio sin enviar sigue en la cola, con su dueño', len([e for e in (cola_idb(pg) or []) if e.get('dueno') == 'u1']) == 1, cola_idb(pg))
        ok('no quedan la copia del viaje ni los tiempos de ruta', pg.evaluate("!localStorage.getItem('it27cache') && !localStorage.getItem('it27-rutas')"))
        c.close()

        print('N2 · cerrar sesión sin señal: aquí sí sale; «todos los dispositivos» no finge')
        TOKEN = "Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).length"
        srv = Servidor(); c = contexto(b, srv, extra_init=f"addEventListener('pagehide', () => sessionStorage.setItem('tk', String({TOKEN})));"); pg = abrir(c); ok('precondición: hay sesión guardada', pg.evaluate(TOKEN) >= 1); srv.sin_red = True
        pg.click('#yo'); pg.wait_for_timeout(600); pg.click('#salir-todo'); pg.wait_for_timeout(700); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(7000)
        dlg = pg.evaluate("(() => { const d = document.querySelector('#dlg'); return d && d.open ? d.innerText : ''; })()")
        ok('todos los dispositivos sin señal: lo dice y no cierra ninguna', 'nothing was closed' in dlg and pg.evaluate(TOKEN) >= 1, dlg); pg.click('#dlg-f button.prim'); pg.wait_for_timeout(400)
        pg.click('#salir'); pg.wait_for_timeout(700); pg.evaluate("window.__antes = 1"); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(9000)
        ok('solo este teléfono sin señal: la página recargó sin la sesión guardada', pg.evaluate("!window.__antes && sessionStorage.getItem('tk') === '0'"), pg.evaluate("[window.__antes, sessionStorage.getItem('tk')]"))
        c.close()

        print('OFF-11 · sesión que ya no vale con copia en el teléfono: se explica y la copia se va')
        srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.close(); c.close()  # deja la copia… en otro contexto: se arma a mano
        venc = dict(SESION('osv@x.com'), expires_at=int(time.time()) - 100)
        copia = json.dumps({'v': 2, 'email': 'osv@x.com', 'uid': 'u1', 'yo': 'osv', 'hora': None, 'cargadas': ['plan', 'viaje'], 'E': {'plan': TABLAS['plan'], 'viaje': TABLAS['viaje']}})
        srv = Servidor(); c = contexto(b, srv, sesion=venc, extra_init=f"if (!sessionStorage.getItem('x')) {{ sessionStorage.setItem('x', '1'); localStorage.it27cache = {json.dumps(copia)}; }}")
        pg = abrir(c, esperar=False); pg.wait_for_timeout(5000)
        ok('pide entrar y dice por qué', pg.evaluate("!document.querySelector('#entrar').hidden") and 'session ended' in (pg.evaluate("document.querySelector('#m-entrar')?.innerText") or ''), pg.evaluate("document.querySelector('#m-entrar')?.innerText"))
        ok('la copia del viaje ya no está en el teléfono', pg.evaluate("!localStorage.getItem('it27cache')")); c.close()

        print('OFF-05/06 · arranque sin red con copia parcial o con filas dañadas')
        def con_copia(mod_js):
            srv = Servidor(); c = contexto(b, srv, sw='allow'); pg = abrir(c); espera_sw(pg)
            pg.evaluate(mod_js); sin_red(c, srv, True); pg.reload(); pg.wait_for_timeout(5000); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]')?.click()"); pg.wait_for_timeout(400)
            r = (pg.evaluate("!document.querySelector('#app').hidden"), barra(pg) or '', pg.evaluate("document.querySelector('#t-dia')?.innerText.replace(/\\s+/g,' ').slice(0,400)") or '', pg.errs[:2]); c.close(); return r
        vivo, t, dia, errs = con_copia("(() => { const c = JSON.parse(localStorage.it27cache); delete c.E.plan; c.cargadas = c.cargadas.filter(x => x !== 'plan'); localStorage.it27cache = JSON.stringify(c); })()")
        ok('sin «plan» en la copia: la barra no dice «showing what was saved»', vivo and 'showing what was saved' not in t, t)
        ok('sin «plan» en la copia: el Día dice que no se pudo cargar, no «Nothing planned»', "Couldn't load day plans" in dia and 'Nothing planned' not in dia, dia)
        vivo, t, dia, errs = con_copia("(() => { const c = JSON.parse(localStorage.it27cache); c.E.plan = [null, 5, 'x', ...c.E.plan]; localStorage.it27cache = JSON.stringify(c); })()")
        ok('copia con elementos que no son filas: el Día se pinta y sin errores', vivo and 'Cosa en caché' in dia and not errs, (dia[:120], errs))

        print('OFF-02 · el service worker no mezcla versiones · ARQ-05 · la versión se ve en la app')
        srv = Servidor(); c = contexto(b, srv, sw='allow'); pg = abrir(c); espera_sw(pg)
        servidos = []
        def nuevo_app(route):
            r = route.fetch(); servidos.append(1); route.fulfill(response=r, body=r.text() + '\n// MARCADOR_OTRA_VERSION\n')
        c.route(re.compile(r'.*/web/app\.js(\?.*)?$'), nuevo_app)
        for _ in range(2): pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2500)
        V = re.search(r"const V = '([^']+)'", open(os.path.join(RAIZ, 'web/sw.js')).read()).group(1)
        mezcla = pg.evaluate("async v => { const c = await caches.open(v); const r = await c.match('app.js'); return r ? (await r.text()).includes('MARCADOR_OTRA_VERSION') : null; }", V)
        ok(f'la caché {V} sigue sin archivos de otra versión', mezcla is False, (mezcla, len(servidos)))
        pg.click('#yo'); pg.wait_for_timeout(500); pg.evaluate("document.querySelector('#d-telefono')?.setAttribute('open', '')"); pg.wait_for_timeout(2500)
        ok(f'«App version: {V}» en la cuenta', pg.evaluate("document.querySelector('#r9-version')?.textContent") == V, pg.evaluate("document.querySelector('#r9-tel')?.innerText")); c.close()

        print('UX-05 · MapLibre no se baja en el primer pantallazo; sí al llegar al mapa')
        c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US'); c.add_init_script(INIT)
        c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|upload\.wikimedia).*'), lambda r: r.abort())
        pedidos = []; c.on('request', lambda r: pedidos.append(r.url))
        pg = c.new_page(); pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2000)
        ok('al abrir: sin pedir maplibre-gl', not any('maplibre' in u for u in pedidos), [u for u in pedidos if 'maplibre' in u])
        pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(600)  # un día con lugares; el mapa aún no se ha bajado
        pg.evaluate("document.querySelector('#mapa').scrollIntoView()"); pg.wait_for_function("!!window.maplibregl && !!document.querySelector('#mapa canvas.maplibregl-canvas')", timeout=20000)
        ok('al llegar al mapa: MapLibre carga y pinta su lienzo', True)
        pg.wait_for_timeout(1500); ok('con el estilo sin cargar (sin red), los pines del día salen igual que antes', pg.evaluate("document.querySelectorAll('#mapa .pin').length") > 0)
        orden = pg.evaluate("[...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute('href')).slice(0, 2)")
        ok('la hoja de MapLibre queda antes de las de la app (las reglas propias siguen mandando)', orden[0].endswith('maplibre-gl-4.7.1.css'), orden)
        ok('los botones del mapa conservan 44 px (regla de la app sobre la de MapLibre)', pg.evaluate("Math.round(document.querySelector('.maplibregl-ctrl-group button')?.getBoundingClientRect().width || 0)") == 44)
        c.close()

        print('SEG-03 · CSP aplicada (cabeceras de _headers) sin violaciones en la app entera')
        srvh = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(ConCabeceras, directory=RAIZ)); threading.Thread(target=srvh.serve_forever, daemon=True).start()
        BH = f'http://localhost:{srvh.server_address[1]}'
        try:
            for sw in ('block', 'allow'):
                c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers=sw, locale='en-US')
                c.add_init_script(INIT + "window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));")
                c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|photon).*'), lambda r: r.abort())
                c.route(re.compile(r'https://upload\.wikimedia\.org/.*'), lambda r: r.fulfill(status=200, content_type='image/png', body=PNG, headers={'access-control-allow-origin': '*'}))
                consola, perr = [], []; pg = c.new_page(); pg.on('console', lambda m: consola.append(m.text) if 'Content Security Policy' in m.text or 'Refused' in m.text else None); pg.on('pageerror', lambda e: perr.append(str(e)[:160]))
                resp = pg.goto(f'{BH}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=30000)
                csp = resp.headers.get('content-security-policy', '')
                if sw == 'block': ok('la respuesta trae Content-Security-Policy aplicada con script-src \'self\' (no Report-Only)', "script-src 'self'" in csp and 'content-security-policy-report-only' not in resp.headers, csp[:120])
                else:
                    esperar_js(pg, "!!(navigator.serviceWorker && navigator.serviceWorker.controller)", 30000); pg.wait_for_timeout(3000); pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=30000)
                pg.wait_for_timeout(1500); pg.evaluate("document.querySelector('#mapa').scrollIntoView()"); esperar_js(pg, "!!document.querySelector('#mapa canvas.maplibregl-canvas')"); pg.wait_for_timeout(800)
                for t in ['falta', 'comer', 'gastos', 'mas', 'dia']: pg.click(f'#tabs button[data-t="{t}"]'); pg.wait_for_timeout(700)
                pg.click('#nuevo-item'); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.click('#yo'); pg.wait_for_timeout(700)
                foto = pg.evaluate("() => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(-1); i.src = 'https://upload.wikimedia.org/prueba-v53.png'; document.body.append(i); setTimeout(() => ok(-2), 6000); })")
                ok(f'[SW {sw}] una foto de Wikimedia carga con la CSP (con SW la pide el propio SW: connect-src)', foto == 1, foto)
                ok(f'[SW {sw}] cero violaciones de CSP en Día (mapa con su worker blob:), Pendientes, Comer, Gastos, Viaje, cuenta y un diálogo', not pg.evaluate('window.__csp') and not consola, (pg.evaluate('window.__csp'), consola[:3]))
                ok(f'[SW {sw}] sin errores de página', not perr, perr[:3])
                c.close()
        finally: srvh.shutdown()

        print('OFF-10 · dos versiones nuevas seguidas con la pestaña abierta: recarga las dos veces (antes solo la primera)')
        # El navegador pide sw.js para actualizar por su cuenta (page.route no lo ve): un servidor local sirve la copia con otro número de versión.
        version = {'v': None}
        class ConVersion(SimpleHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_GET(self):
                if urlparse(self.path).path == '/web/sw.js' and version['v']:
                    t = re.sub(r"const V = '[^']+'", f"const V = '{version['v']}'", open(os.path.join(RAIZ, 'web/sw.js')).read()).encode()
                    self.send_response(200); self.send_header('content-type', 'text/javascript'); self.send_header('cache-control', 'no-cache'); self.send_header('content-length', str(len(t))); self.end_headers(); self.wfile.write(t); return
                return super().do_GET()
        srvv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(ConVersion, directory=RAIZ)); threading.Thread(target=srvv.serve_forever, daemon=True).start()
        BV = f'http://localhost:{srvv.server_address[1]}'
        try:
            c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='allow', locale='en-US'); c.add_init_script(INIT)
            c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|upload\.wikimedia).*'), lambda r: r.abort())
            pg = c.new_page(); pg.goto(f'{BV}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); espera_sw(pg)
            pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1000)  # ahora la página arranca controlada
            def publicar(v):
                version['v'] = v; pg.evaluate("window.__marca = 1"); pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
                t = time.time()
                while time.time() - t < 30:
                    try:
                        if pg.evaluate("window.__marca === undefined"): pg.wait_for_selector('#app:not([hidden])', timeout=30000); return True
                    except Exception: pass
                    pg.wait_for_timeout(300)
                return False
            ok('primera versión nueva: la pestaña se recarga sola', publicar('it27-v900'), pg.evaluate("caches.keys()"))
            pg.wait_for_timeout(31000)
            ok('segunda versión nueva más tarde: también se recarga (no queda código viejo con caché nueva)', publicar('it27-v901'), pg.evaluate("caches.keys()"))
            c.close()
        finally: srvv.shutdown()
        b.close()
    print(f"\n{N['ok']} de {N['ok'] + N['mal']} pruebas pasaron"); sys.exit(1 if N['mal'] else 0)

if __name__ == '__main__': main()
