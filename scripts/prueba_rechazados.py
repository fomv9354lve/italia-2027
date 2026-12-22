# Un cambio hecho sin señal que la base rechaza al volver no se pierde: se dice cuál fue y por qué, y se corrige, se reintenta o se descarta.
# Correr: BASE=http://localhost:8728 python3 scripts/prueba_rechazados.py   (base simulada, datos inventados)
import json, os, re, sys, time, uuid
from urllib.parse import urlparse, parse_qsl
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); REF = 'abcdefghijklmnopqrst'; LLAVE = f'sb-{REF}-auth-token'
CORREO = {'osv': 'osv@ejemplo.com', 'lau': 'dos@ejemplo.com'}; UID = {'osv': 'u1', 'lau': 'u2'}; n, mal = 0, []
RECHAZO = ('23514', 'new row for relation "plan" violates check constraint "algo_raro"')
def ok(q, c, x=''):
    global n
    if c: n += 1
    else: mal.append(q)
    print(('  ✓ ' if c else '  ✗ ') + q + ('' if c else f'   {str(x)[:500]}'), flush=True)
def sesion(rol): return {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 36000, 'user': {'id': UID[rol], 'email': CORREO[rol], 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
class Base:
    def __init__(s, rol='osv'):
        s.rol, s.caida, s.rechaza = rol, False, None
        s.T = {'miembros': [{'email': CORREO[r], 'rol': r, 'nombre': m, 'user_id': UID[r], 'creado': '2026-12-01'} for r, m in (('osv', 'Teo'), ('lau', 'Mia'))],
               'viaje': [{'id': 1, 'inicio': '2032-11-10', 'fin': '2032-11-19', 'tramos': [['Roma', 10]]}],
               'plan': [{'id': 'p1', 'd': 10, 'h': '10:00', 'txt': 'Paseo', 'quien': 'ambos', 'dur_min': 60, 'nota': None}]}
    def __call__(s, r):
        q = r.request; h = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
        def da(x, st=200): return r.fulfill(status=st, headers=h, content_type='application/json', body=json.dumps(x))
        if s.caida: return r.abort('connectionfailed')
        if q.method == 'OPTIONS': return r.fulfill(status=204, headers=h)
        u = urlparse(q.url); m = re.search(r'/rest/v1/([a-z_]+)$', u.path)
        if '/rpc/' in u.path: return da({} if 'mis_ajustes' in u.path else None)
        if '/auth/' in u.path: return da(sesion(s.rol) if 'token' in u.path else {})
        if not m: return da({}, 404)
        t = s.T.setdefault(m[1], []); F = [(k, v[3:]) for k, v in parse_qsl(u.query) if v.startswith('eq.')]; es = lambda f: all(str(f.get(k)) == v for k, v in F)
        if q.method in ('GET', 'HEAD'): return da([f for f in t if es(f)])
        if m[1] == 'errores_cliente': return da([], 201)
        if s.rechaza and m[1] == 'plan': return da({'code': s.rechaza[0], 'message': s.rechaza[1], 'details': None, 'hint': None}, 400)
        d = json.loads(q.post_data) if q.post_data else {}; out = []
        for f in (d if isinstance(d, list) else [d]):
            viejo = next((x for x in t if (es(x) if q.method == 'PATCH' else f.get('id') is not None and x.get('id') == f['id'])), None)
            fin = {**(viejo or {'id': str(uuid.uuid4())}), **f, 'editado': time.strftime('%Y-%m-%dT%H:%M:%S+00:00', time.gmtime())}
            if viejo is not None: viejo.clear(); viejo.update(fin)
            elif q.method != 'PATCH': t.append(fin)
            out.append(fin)
        return da(out, 200 if q.method == 'PATCH' else 201)
def contexto(b, s, w=390, idi='es'):
    c = b.new_context(viewport={'width': w, 'height': 844}, service_workers='block', reduced_motion='reduce')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1';localStorage['it27-bienvenida-lau']='1';localStorage['it27-idioma']??='{idi}';localStorage['{LLAVE}']??={json.dumps(json.dumps(sesion(s.rol)))}")
    c.route(re.compile(r'^https?://(?!localhost|127\.)'), lambda r: r.abort()); c.route(re.compile(r'^wss://'), lambda r: r.abort())
    c.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body=f"export const SUPABASE_URL='https://{REF}.supabase.co'; export const SUPABASE_ANON='x';"))
    c.route(re.compile(rf'https://{REF}\.supabase\.co/.*'), lambda r: s(r)); return c
def lista(pg): pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_selector('#dias [data-d]')
def abre(c): pg = c.new_page(); pg.set_default_timeout(15000); pg.er = []; pg.on('pageerror', lambda e: pg.er.append(str(e)[:300])); pg.goto(BASE + '/web/'); lista(pg); return pg
def quieta(pg): pg.wait_for_load_state('networkidle')
def recarga(pg): pg.wait_for_function("document.querySelector('#dlg[open]') || !history.state?.dlg"); pg.reload(); lista(pg)
def aviso(pg): return pg.inner_text('#dlg') if pg.locator('#dlg[open]').count() else ''
def cierra(pg): pg.keyboard.press('Escape'); pg.wait_for_selector('#dlg', state='hidden')
def boton(pg, t): pg.get_by_role('button', name=t, exact=True).click()
def abre_nota(pg):  # la nota va en una sección plegada
    d = pg.locator('#dlg details:not([open])', has=pg.locator('[name=nota]'))
    if d.count(): d.last.locator('summary').first.click()
def sin_red(pg, s, txt):
    s.caida = True; pg.click('#nuevo-item'); pg.fill('#dlg [name=txt]', txt); pg.fill('#dlg [name=h]', '17:00'); abre_nota(pg); pg.fill('#dlg [name=nota]', 'pedir mesa afuera')
    pg.click('#dlg button.prim'); pg.wait_for_selector('#dlg', state='hidden', timeout=15000)
def rechazado(b, w=390, idi='es', textos=('Café en la esquina',)):
    s = Base(); c = contexto(b, s, w, idi); pg = abre(c); quieta(pg)
    for t in textos: sin_red(pg, s, t)
    s.caida = False; s.rechaza = RECHAZO; recarga(pg); pg.wait_for_selector('#dlg[open]', timeout=15000); return s, c, pg
def corregir(b):
    s, c, pg = rechazado(b); t = aviso(pg); f = pg.locator('#pendientes')
    ok('dice cuál cambio fue, qué llevaba y por qué', all(x in t for x in ('Café en la esquina', 'pedir mesa afuera', '17:00')) and 'Motivo' in t, t); ok('ofrece corregir o descartar', 'Corregir' in t and 'Descartar' in t, t)
    cierra(pg); ok('sin decidir, queda a la vista', f.is_visible() and 'sin guardar' in f.inner_text(), f.text_content())
    recarga(pg); pg.wait_for_selector('#dlg[open]', timeout=15000); ok('sigue ahí después de recargar', 'Café en la esquina' in aviso(pg), aviso(pg))
    boton(pg, 'Corregir'); pg.wait_for_selector('#dlg [name=txt]'); v = [pg.input_value(f'#dlg [name={k}]') for k in ('txt', 'h', 'nota')]; ok('corregir abre el formulario con lo escrito', v == ['Café en la esquina', '17:00', 'pedir mesa afuera'], v)
    s.rechaza = None; pg.fill('#dlg [name=txt]', 'Café corregido'); pg.click('#dlg button.prim'); pg.wait_for_selector('#dlg', state='hidden'); quieta(pg)
    xs = [p for p in s.T['plan'] if 'Café' in p['txt']]; ok('corregido, llega una vez y completo', len(xs) == 1 and xs[0]['txt'] == 'Café corregido' and xs[0]['nota'] == 'pedir mesa afuera', xs)
    recarga(pg); quieta(pg); ok('ya no queda nada sin guardar', not aviso(pg) and 'sin guardar' not in (f.text_content() or ''), aviso(pg)); ok('sin errores de página', not pg.er, pg.er); c.close()
def descartar(b):
    s, c, pg = rechazado(b); boton(pg, 'Descartar'); pg.wait_for_selector('#dlg', state='hidden'); quieta(pg); recarga(pg); quieta(pg)
    ok('descartado, no vuelve ni llega a la base', not aviso(pg) and 'sin guardar' not in (pg.locator('#pendientes').text_content() or '') and not any('Café' in p['txt'] for p in s.T['plan'])); c.close()
def varios(b):
    s, c, pg = rechazado(b, textos=('Café uno', 'Café dos')); cierra(pg); t = pg.locator('#pendientes').inner_text(); ok('dos rechazados a la vez: la franja cuenta los dos', '2' in t and 'sin guardar' in t, t)
    recarga(pg); pg.wait_for_selector('#dlg[open]', timeout=15000); boton(pg, 'Descartar'); pg.wait_for_selector('#dlg', state='hidden'); quieta(pg); recarga(pg); pg.wait_for_selector('#dlg[open]', timeout=15000)
    ok('descartar uno deja el otro', len([x for x in ('Café uno', 'Café dos') if x in aviso(pg)]) == 1, aviso(pg)); c.close()
def otra_cuenta(b):
    s, c, pg = rechazado(b); cierra(pg); s.rol = 'lau'; s.rechaza = None; pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [LLAVE, json.dumps(sesion('lau'))]); pg.close(); pg = abre(c); quieta(pg); pg.wait_for_timeout(1500)
    ok('otra cuenta en el mismo teléfono no ve lo rechazado de la primera', 'Café en la esquina' not in pg.evaluate('document.body.innerText') and not aviso(pg), aviso(pg)); ok('ni se manda a su nombre', not any('Café' in p['txt'] for p in s.T['plan']), s.T['plan']); c.close()
CABEN = """() => [document.documentElement.scrollWidth <= innerWidth, ...[...document.querySelectorAll('#dlg button, #pendientes, #yo, #h-as')].filter(b => b.checkVisibility()).map(b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1; })]"""
def medidas(b):
    for w, i in ((320, 'en'), (320, 'es'), (390, 'es')):
        s, c, pg = rechazado(b, w, i); t = aviso(pg)
        if i == 'en': ok('en inglés no queda español', 'Fix it' in t and 'Discard' in t and not re.search('Corregir|Descartar|Motivo', t), t)
        x = pg.evaluate(CABEN); ok(f'aviso y cabecera completos, {w} px, {i}', len(x) > 5 and all(x), x); cierra(pg)
        s.rechaza = None; sin_red(pg, s, 'Otra sin señal'); pg.wait_for_function("/enviar|to send/.test(document.querySelector('#pendientes').textContent)"); x = pg.evaluate(CABEN); ok(f'con uno sin guardar y otro por enviar, {w} px, {i}', len(x) > 3 and all(x), (x, pg.inner_text('#pendientes'))); pg.screenshot(path=os.path.join(os.environ.get('SALIDA', '/tmp'), f'rechazados_{w}_{i}.png')) if os.environ.get('SALIDA') else None; c.close()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for f in [x for x in (corregir, descartar, varios, otra_cuenta, medidas) if not sys.argv[1:] or x.__name__ in sys.argv[1:]]:
        print(f.__name__, flush=True)
        try: f(b)
        except Exception as e: ok(f'{f.__name__} termina', False, repr(e))
    b.close()
print(f'{n} bien, {len(mal)} fallas'); sys.exit(1 if mal else 0)
