# Capturas para la revisión de otras familias (docs/REVISION_OTRAS_FAMILIAS.md). Solo modo ?demo: sin datos reales.
# Correr: python3 scripts/capturas_revision.py [carpeta]   (BASE=http://localhost:8728 por omisión)
# Sale: el organizador ES y EN, la otra persona EN, las 5 pestañas a 390×844 (pantalla y página completa del Día), más la ficha de un lugar.
import os, re, sys, json, datetime
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8728')
RAIZ = os.path.join(os.path.dirname(__file__), '..')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'docs', 'revisiones', 'capturas', datetime.date.today().isoformat())
os.makedirs(OUT, exist_ok=True)
RATES = json.dumps({'rates': {'CAD': 1.5, 'MXN': 20.5, 'USD': 1.08}})
TABS = ['dia', 'comer', 'gastos', 'falta', 'mas']
hechas, fallas = [], []

def abrir(b, yo, idioma):
    c = b.new_context(timezone_id='Europe/Rome', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body=RATES))
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_timeout(2500)  # deja cargar el mapa
    return c, pg, errs

def foto(pg, nombre, completa=False):
    ruta = os.path.join(OUT, nombre + '.png'); pg.screenshot(path=ruta, full_page=completa); hechas.append(ruta)

with sync_playwright() as p:
    b = p.chromium.launch()
    for yo, idioma in (('osv', 'es'), ('osv', 'en'), ('lau', 'en')):
        c, pg, errs = abrir(b, yo, idioma); pre = f'{yo}_{idioma}'
        for i, t in enumerate(TABS, 1):
            pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(600)
            if t == 'dia':
                pg.click('#dias [data-d="3"]'); pg.wait_for_timeout(600)   # día 3: separación y reencuentro en la demo
                foto(pg, f'{pre}_{i}_{t}'); foto(pg, f'{pre}_{i}_{t}_completa', True)
                f = pg.query_selector('[data-ficha]')
                if f:
                    f.click(); pg.wait_for_timeout(700); foto(pg, f'{pre}_{i}_{t}_ficha'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
                else: fallas.append(f'{pre}: no hay [data-ficha] en el día 3')
            else:
                foto(pg, f'{pre}_{i}_{t}')
        if errs: fallas.append(f'{pre}: errores de página: {errs[:3]}')
        c.close()
    b.close()

print(f'{len(hechas)} capturas en {OUT}')
for f in fallas: print('  ✗', f)
sys.exit(1 if fallas else 0)
