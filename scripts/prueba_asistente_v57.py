# [v57] Asistente en pantalla (modelo simulado): la petición lleva la fecha y zona del teléfono y los avisos de la app; el markdown se ve con formato y el HTML como texto.
# Correr: BASE=http://localhost:8472 nice -n 15 python3 scripts/prueba_asistente_v57.py
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8472')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ok', n)
    else: fallas += 1; print('  FALLA', n, '|', str(extra)[:400])
MALO = '**<img src=x onerror="window.__pwn=1">**'
RESP = {'respuesta': '**Hoy** hay *un aviso*:\n- uno\n- ' + MALO, 'cambios': []}
pedidos = []
def servidor(route):
    if route.request.method == 'POST': pedidos.append(json.loads(route.request.post_data))
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
with sync_playwright() as p:
    b = p.chromium.launch()
    # 21:00 en Ciudad de México: en UTC ya es el día siguiente
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', timezone_id='America/Mexico_City')
    c.add_init_script("localStorage['it27-idioma']='es'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.clock.set_fixed_time('2031-12-24T03:00:00Z')
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800)
    sub = pg.inner_text('#sub')
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
    pg.fill('#as-t', '¿Qué hay hoy?'); pg.click('#as-ir'); pg.wait_for_selector('#as-r .as-resp', timeout=15000)
    q = pedidos[-1]
    ok('la petición lleva la fecha local, no la UTC', q.get('fecha_local') == '2031-12-23', q.get('fecha_local'))
    ok('y la zona del teléfono', q.get('zona') == 'America/Mexico_City', q.get('zona'))
    dias = re.search(r'\d+', sub)
    ok('la app cuenta los días desde esa misma fecha', dias and int(dias.group()) == (__import__('datetime').date.fromisoformat(q['foto']['viaje']['inicio']) - __import__('datetime').date(2031, 12, 23)).days, sub)
    av = q['foto'].get('avisos') or {}
    ok('la foto lleva los avisos de la app y el margen 75-90', av.get('margen_aterrizaje') == {'min': 75, 'max': 90} and isinstance(av.get('lista'), list), av)
    def revisa(sel, donde):
        h = pg.inner_html(sel); t = pg.inner_text(sel)
        ok(f'{donde}: negritas, cursivas y lista sin asteriscos', '<strong>Hoy</strong>' in h and '<em>un aviso</em>' in h and '• uno' in t and '**' not in t, h)
        ok(f'{donde}: el HTML malicioso sale como texto', '<img' in t and pg.locator(f'{sel} img').count() == 0 and not pg.evaluate('window.__pwn'), h)
    revisa('#as-r .as-resp', 'respuesta')
    pg.click('#dlg-f button[value=no]'); pg.click('#h-as'); pg.wait_for_selector('#as-h .as-a')
    revisa('#as-h .as-a', 'historial')
    ok('sin errores de página', not errs, errs)
    b.close()
print(f'{ok_n} bien, {fallas} fallas'); raise SystemExit(1 if fallas else 0)
