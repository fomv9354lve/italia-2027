# Auditoría · prueba del medidor: siembra defectos conocidos y comprueba que barrido_responsivo.py los detecta.
# Sin esto, «330 PASS» solo diría que el medidor no ve nada. Correr SOLO: python3 scripts/auditoria/barrido_siembra.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
src = open(os.path.join(os.path.dirname(__file__), 'barrido_responsivo.py'), encoding='utf-8').read()
MEDIR = re.search(r'MEDIR = r"""(.*?)"""', src, re.S).group(1); TAPADOS = re.search(r'TAPADOS = r"""(.*?)"""', src, re.S).group(1)
SIEMBRAS = [
    ('sin defecto (control)', '', 'falta', lambda m: not m['desborde'] and not m['fuera'] and not m['partidas'] and not m['recortados'] and not m['tapados'], 'limpio'),
    ('desborde horizontal', 'main{width:140vw !important}', 'dia', lambda m: m['desborde'] or m['fuera'], 'desborde o fuera'),
    ('un bloque más ancho que la pantalla', 'main > section:not([hidden]) > *:first-child{width:520px !important;max-width:none !important}', 'falta', lambda m: m['desborde'] or m['fuera'], 'desborde o fuera'),
    ('pestaña partida en dos renglones', '#tabs button{white-space:normal !important;width:34px !important;min-width:0 !important;word-break:break-all !important}', 'dia', lambda m: m['partidas'], 'partidas'),
    ('título recortado', 'header h1{max-width:60px !important;overflow:hidden !important;white-space:nowrap !important;display:block !important}', 'dia', lambda m: m['recortados'], 'recortados'),
    ('control bajo la barra al final', 'main{padding-bottom:0 !important}#tabs{height:320px !important}', 'falta', lambda m: m['tapados'], 'tapados'),
    ('control diminuto', 'main button{min-height:0 !important;height:14px !important;padding:0 !important;font-size:9px !important}', 'falta', lambda m: m['n_chicos24'] > 0, 'chicos24'),
]
ok = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, css, tab, detecta, campo in SIEMBRAS:
        c = b.new_context(timezone_id='America/Monterrey', viewport={'width': 390, 'height': 844}, service_workers='block', has_touch=True, is_mobile=True)
        c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='en'")
        pg = c.new_page(); pg.clock.set_fixed_time('2031-12-10T18:00:00Z')
        pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
        pg.goto(f'{BASE}/web/?demo&asistente', wait_until='load'); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(700)
        pg.evaluate(f"document.querySelector('#tabs [data-t={tab}]').click()"); pg.wait_for_timeout(350)
        if css: pg.add_style_tag(content=css); pg.wait_for_timeout(250)
        if campo == 'tapados': pg.evaluate("document.querySelector('main > section:not([hidden])').insertAdjacentHTML('beforeend', '<p><button type=button>Sembrado</button></p>')")  # un control al final, sin colchón
        m = pg.evaluate(MEDIR, 390); m['tapados'] = pg.evaluate(TAPADOS)
        r = bool(detecta(m)); ok += r
        print(('DETECTA ' if r else 'NO DETECTA ') + nombre + ' → ' + str({k: m[k] for k in ('desborde', 'fuera', 'partidas', 'recortados', 'tapados', 'n_chicos24')})[:230])
        c.close()
    b.close()
print(f'{ok} de {len(SIEMBRAS)}'); sys.exit(0 if ok == len(SIEMBRAS) else 1)
