# Ajustes de la cuenta: las dos cuentas hacen la MISMA llamada (rpc mis_ajustes) en el mismo momento; solo quien recibe algo ve algo.
# Con {} o con cualquier fallo no se dibuja nada: ni texto, ni hueco, ni aviso, ni rastro en la memoria del teléfono.
# Correr: BASE=http://localhost:8728 python3 scripts/prueba_ajustes.py
import json, os, re, sys, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); RUTA = '/web/'; PRE = 'it27'; ROL2 = 'lau'
REF = 'abcdefghijklmnopqrst'; NOMBRE, DIR = 'Enlace de prueba ZQX', 'https://ejemplo.com/zqx-canario/'; LLENO = {'enlaces': [{'n': NOMBRE, 'u': DIR}], 'bloques': [{'t': 'Bloque ZQX', 't_en': 'Block ZQX', 'nota': 'Nota ZQX', 'nota_en': 'Note ZQX', 'filas': [{'k': 'Renglón ZQX', 'k_en': 'Row ZQX', 'v': '4321 MXN'}]}]}
ok_, mal = 0, []
def ok(q, c, x=''):
    global ok_
    print(('  ✓ ' if c else '  ✗ ') + q + ('' if c else f'   {str(x)[:500]}'))
    if c: ok_ += 1
    else: mal.append(q)
CORREO = {'osv': 'osv@ejemplo.com', ROL2: 'dos@ejemplo.com'}; UID = {'osv': 'u1', ROL2: 'u2'}
def sesion(rol): return {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 36000, 'user': {'id': UID[rol], 'email': CORREO[rol], 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
class Srv:
    def __init__(s, rol, resp): s.rol, s.resp, s.ped = rol, resp, []
    def __call__(s, r):
        q = r.request; h = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
        def da(x, st=200): return r.fulfill(status=st, headers=h, content_type='application/json', body=x if isinstance(x, str) else json.dumps(x))
        if q.method == 'OPTIONS': return r.fulfill(status=204, headers=h)
        u = urlparse(q.url); s.ped.append((q.method, u.path, q.post_data))
        if u.path.endswith('/rpc/mis_ajustes'): return r.abort('connectionfailed') if s.resp == 'CAIDA' else da(*s.resp) if isinstance(s.resp, tuple) else da(s.resp)
        if '/rpc/' in u.path: return da('null')
        m = re.search(r'/rest/v1/([a-z_]+)', u.path)
        if not m: return da({}, 404)
        M = [{'email': CORREO[x], 'rol': x, 'nombre': n, 'user_id': UID[x], 'creado': '2026-12-01'} for x, n in (('osv', 'Teo'), (ROL2, 'Mia'))]
        return da({'miembros': [f for f in M if f['rol'] == s.rol], 'viaje': [{'id': 1, 'inicio': '2032-11-10', 'fin': '2032-11-19', 'tramos': [['Roma', 10]]}], 'plan': [{'id': 'p1', 'd': 10, 'h': '10:00', 'quien': 'ambos', 'txt': 'Paseo', 'dur_min': 60}]}.get(m[1], [])) if q.method == 'GET' else da('', 201)
def contexto(b, rol):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', reduced_motion='reduce')
    c.add_init_script(f"localStorage['{PRE}-bienvenida-osv']='1';localStorage['{PRE}-bienvenida-{ROL2}']='1';localStorage['{PRE}-idioma']??='es';localStorage['sb-{REF}-auth-token']??={json.dumps(json.dumps(sesion(rol)))}")
    c.route(re.compile(r'^https?://(?!localhost|127\.)'), lambda r: r.abort()); c.route(re.compile(r'^wss://'), lambda r: r.abort())
    c.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body=f"export const SUPABASE_URL='https://{REF}.supabase.co'; export const SUPABASE_ANON='x';")); return c
def abre(c, srv):
    c.route(re.compile(rf'https://{REF}\.supabase\.co/.*'), srv); pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    with pg.expect_event('requestfinished' if srv.resp != 'CAIDA' else 'requestfailed', lambda r: '/rpc/mis_ajustes' in r.url and r.method == 'POST', timeout=20000): pg.goto(BASE + RUTA)
    pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_selector('#dias [data-d]'); pg.wait_for_load_state('networkidle'); return pg
MEMORIA = """async () => { const o = [JSON.stringify(localStorage), JSON.stringify(sessionStorage)];
  for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) o.push(r.url);
  for (const { name } of await indexedDB.databases()) { const d = await new Promise(s => { const q = indexedDB.open(name); q.onsuccess = () => s(q.result); }); for (const t of d.objectStoreNames) o.push(JSON.stringify(await new Promise(s => { const q = d.transaction(t).objectStore(t).getAll(); q.onsuccess = () => s(q.result); }))); d.close(); } return o.join('\\n'); }"""
CAB = "document.querySelector('header').outerHTML.replace(/>(Teo|Mia|T|M)</g, '><').replace(/(Teo|Mia|osv|%s)/g, '')" % ROL2
ALTO = "document.querySelector('header').getBoundingClientRect().height"
def recorre(pg):
    t = ''
    for x in ('dia', 'falta', 'comer', 'gastos', 'mas'): pg.evaluate(f"document.querySelector('#tabs [data-t={x}]').click()"); t += pg.evaluate("document.body.outerHTML")
    pg.evaluate("document.querySelector('#yo').click()"); t += pg.evaluate("document.body.outerHTML"); pg.evaluate("document.querySelector('#tabs [data-t=dia]').click()"); return t

with sync_playwright() as pw:
    b = pw.chromium.launch(); ref = {}
    print('Quien recibe enlaces'); s1 = Srv('osv', LLENO); c = contexto(b, 'osv'); pg = abre(c, s1); a = pg.locator('#enlaces a')
    ok('se dibuja el enlace con el rótulo que manda el servidor', a.count() == 1 and a.inner_text() == NOMBRE and a.get_attribute('href') == DIR, pg.evaluate(CAB))
    cj = a.bounding_box(); ok('objetivo de 44 px y dentro de la pantalla', cj and cj['height'] >= 44 and cj['x'] >= 0 and cj['x'] + cj['width'] <= 390, cj)
    todo = recorre(pg)
    ok('la app no añade palabras suyas al enlace', pg.inner_text('#enlaces').strip() == NOMBRE); ok('nada de eso queda guardado en el teléfono', 'zqx' not in pg.evaluate(MEMORIA).lower()); ok('sin errores de página', not pg.errs, pg.errs)
    print('Otra cuenta entra en el mismo teléfono'); pg.evaluate(f"localStorage['sb-{REF}-auth-token'] = {json.dumps(json.dumps(sesion(ROL2)))}"); pg.close(); s2 = Srv(ROL2, {}); pg = abre(c, s2)
    ok('la otra cuenta no ve nada de la anterior', 'zqx' not in recorre(pg).lower() and pg.locator('#enlaces').count() == 0); c.close()
    print('La segunda persona, y los fallos')
    for q, rol, r in (('segunda persona, vacío', ROL2, {}), ('segunda persona, la función no existe', ROL2, ({'code': 'PGRST202', 'message': 'x'}, 404)), ('segunda persona, error del servidor', ROL2, ({'message': 'x'}, 500)), ('segunda persona, sin red en esa llamada', ROL2, 'CAIDA'), ('segunda persona, nulo', ROL2, 'null'),
                      ('segunda persona, respuesta rara', ROL2, [1, 'x']), ('segunda persona, enlaces mal formados', ROL2, {'enlaces': [{'n': '', 'u': DIR}, {'n': 'x', 'u': 'javascript:alert(1)'}, {'n': 'x', 'u': 'http://ejemplo.com'}, None, 7]}), ('organizador, vacío', 'osv', {})):
        s = Srv(rol, r); c = contexto(b, rol); pg = abre(c, s); cab, alto = pg.evaluate(CAB), pg.evaluate(ALTO); toast = pg.locator('#toast').is_visible(); t = recorre(pg).lower(); ref[q] = (cab, alto, s)
        base = ref['segunda persona, vacío']
        ok(f'{q}: ni enlace, ni texto, ni aviso, ni error', 'id="enlaces"' not in t and 'data-bloque' not in t and 'mis_ajustes' not in t and 'ajustes de' not in t and not toast and not pg.errs, (pg.errs, toast)); ok(f'{q}: la cabecera mide lo mismo y es la misma', alto == base[1] and cab == base[0], (alto, base[1], cab[:200])); c.close()
    print('La llamada es idéntica para las dos cuentas')
    def huella(s): k = [p for m, p, d in s.ped if not p.startswith('/auth')]; return [(m, p, d) for m, p, d in s.ped if p.endswith('mis_ajustes')], sorted(set(k[:next(i for i, p in enumerate(k) if p.endswith('mis_ajustes'))]))
    h1, h2 = huella(s1), huella(ref['segunda persona, vacío'][2]); ok('una sola llamada, con el mismo cuerpo', len(h1[0]) == 1 and h1[0] == h2[0], (h1[0], h2[0])); ok('en el mismo momento del arranque (las mismas lecturas antes)', h1[1] == h2[1], set(h1[1]) ^ set(h2[1]))
    dif = {p for _, p, _ in s1.ped} ^ {p for _, p, _ in ref['segunda persona, vacío'][2].ped} - {'/rest/v1/errores_cliente'}; dif.discard('/rest/v1/errores_cliente')
    ok('las dos cuentas piden lo mismo (salvo el registro de errores, que el panel «Estado de la app» solo enseña al organizador)', not dif, dif); b.close()
print(f'{ok_} bien, {len(mal)} fallas'); sys.exit(1 if mal else 0)
