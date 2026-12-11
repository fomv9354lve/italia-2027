# Road to 9.0 · vuelta 5a: utilidades de la prueba de «lo que no se pudo cargar» (servidor simulado con rutas del navegador, sin red real).
# Lo usan prueba_p9_vuelta5a.py y los guiones de descubrimiento. No toca ninguna base ni servidor real.
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8842')
FX_RUTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'p9_vuelta5a_servidor.json')
FX = json.load(open(FX_RUTA))
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
REF = 'iocoxsgjfnqkmfogwadz'
BLOQ = re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*')
TABLAS = ['viaje', 'evidencias', 'por_confirmar', 'miembros', 'hoteles', 'traslados', 'lugares', 'plan', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'pagos', 'presupuesto', 'posiciones', 'tareas', 'sugerencias', 'perfil', 'entorno']
SECUNDARIAS = {'posiciones', 'entorno', 'sugerencias', 'evidencias'}
PERSONAS = {'osv': ('Teo', 'teo@prueba.invalid', 'u-1'), 'lau': ('Mia', 'mia@prueba.invalid', 'u-2')}
ST = {'fail': set(), 'code': 500, 'writes': [], 'sin_red': False, 'vacio': set()}
def sesion(rol):
    n, mail, uid = PERSONAS[rol]
    return {'access_token': 'x.y.z', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': 9999999999, 'refresh_token': 'r', 'user': {'id': uid, 'email': mail, 'aud': 'authenticated', 'role': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
def miembro(rol):
    n, mail, uid = PERSONAS[rol]
    return {'email': mail, 'rol': rol, 'nombre': n, 'user_id': uid, 'creado': '2026-01-01T00:00:00Z'}
def nuevo(b, idi='es', w=390, rol='osv', dia=None):
    c = b.new_context(viewport={'width': w, 'height': 844}, service_workers='block', timezone_id='America/Toronto')
    ini = f"localStorage.setItem('it27-idioma','{idi}');localStorage.setItem('it27-bienvenida-{rol}','1');localStorage.setItem('sb-{REF}-auth-token',{json.dumps(json.dumps(sesion(rol)))});"
    if dia: ini += f"sessionStorage.setItem('it27-dia-{rol}','{dia}');"
    c.add_init_script(ini)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(BLOQ, lambda r: r.abort())
    def srv(r):
        q = r.request; u = q.url
        if q.method == 'OPTIONS': return r.fulfill(status=204, headers=CORS)
        if ST['sin_red']: return r.abort()
        m = re.search(r'/rest/v1/([a-z_]+)', u)
        if '/rpc/' in u: return r.fulfill(status=200, headers=CORS, content_type='application/json', body='null')
        if m:
            t = m.group(1)
            if q.method != 'GET': ST['writes'].append((q.method, t))
            obj = 'pgrst.object' in (q.headers.get('accept') or '')
            if t in ST['fail']: return r.fulfill(status=ST['code'], headers=CORS, content_type='application/json', body='{"message":"boom"}' if ST['code'] != 404 else '{"code":"PGRST205","message":"no table"}')
            if t == 'miembros':
                fila = [miembro(rol)]
                return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(fila[0] if obj else fila))
            if q.method != 'GET': return r.fulfill(status=200, headers=CORS, content_type='application/json', body='[]')
            return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps([] if t in ST['vacio'] else FX.get(t, [])))
        if '/auth/v1/user' in u: return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(sesion(rol)['user']))
        return r.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
    pg.route('https://*.supabase.co/**', srv)
    return c, pg, errs
def ir(pg, espera=2500):
    pg.goto(BASE + '/web/')
    try: pg.wait_for_selector('#app:not([hidden])', timeout=20000)
    except Exception: pass
    pg.wait_for_timeout(espera)
# Pantallas: (pestaña, sección de Trip). La cuenta se abre con #yo.
PANT = [('dia', None), ('falta', None), ('comer', None), ('gastos', None), ('mas', None), ('mas', 'stays'), ('mas', 'transport'), ('mas', 'reservas'), ('mas', 'juntos'), ('mas', 'moverse'), ('mas', 'docs'), ('mas', 'actividad'), ('cuenta', None)]
def ir_a(pg, t, s=None):
    if t == 'cuenta':
        pg.click('#yo'); pg.wait_for_timeout(500); return
    pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(300)
    if t == 'mas':
        if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
        if s: pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]')?.click()"); pg.wait_for_timeout(400)
JS_TEXTO = """(t) => { document.querySelectorAll('#app details').forEach(d => { d.open = true; }); const e = document.querySelector(t === 'cuenta' ? '#t-cuenta' : '#t-' + t); const cab = document.querySelector('header'); const tabs = document.querySelector('#tabs');
  const av = document.querySelector('#r9-carga'); const vis = x => x && !x.hidden && x.getBoundingClientRect().height > 0;
  const partes = []; if (cab) partes.push(cab.innerText); if (tabs) partes.push([...tabs.querySelectorAll('[data-t]')].map(x => x.innerText + '|' + (x.getAttribute('aria-label') || '')).join(' ; '));
  if (e) partes.push([...e.children].filter(vis).map(x => x.innerText).join('\\n')); return partes.join('\\n'); }"""
def lineas(pg, t):
    txt = pg.evaluate(JS_TEXTO, t)
    return [l.strip() for l in txt.split('\n') if l.strip()]
def recorrer(pg, pantallas=PANT):
    out = {}
    for t, s in pantallas:
        ir_a(pg, t, s)
        k = f'{t}:{s}' if s else t
        out[k] = lineas(pg, t)
        if t == 'cuenta': pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    return out
def escenario(b, fallan, copia='no', idi='es', w=390, rol='osv', dia=None, pantallas=PANT, sin_copia_de=(), vacias=()):
    # copia: 'no' (primera visita, sin copia), 'si' (copia completa), 'parcial' (la copia no incluye sin_copia_de)
    ST['fail'] = set(); ST['code'] = 500; ST['sin_red'] = False; ST['vacio'] = set(vacias)
    c, pg, errs = nuevo(b, idi, w, rol, dia)
    if copia in ('si', 'parcial'):
        ST['fail'] = set(sin_copia_de) if copia == 'parcial' else set()
        ir(pg)
    ST['fail'] = set(fallan)
    ir(pg)
    aviso = pg.evaluate("(document.querySelector('#r9-carga')||{}).innerText||''").replace('\n', ' ')
    abrio = pg.evaluate("!document.querySelector('#app').hidden")
    o = recorrer(pg, pantallas) if abrio else {}
    c.close()
    return o, aviso, errs, abrio
