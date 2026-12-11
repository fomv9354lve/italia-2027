# Utilidades de Playwright para la suite «Road to 9.0»: abre la demo con un fixture aplicado a web/muestra.js (se intercepta la carga del módulo,
# web/ no se toca). Un navegador a la vez; el corredor lo lanza con nice -n 15.
import json, os, re, subprocess, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(__file__))
def muestra(ids, extra=None):
    a = ['node', os.path.join(RAIZ, 'scripts/r9/fixtures.mjs'), 'muestra', ids] + ([json.dumps(extra)] if extra else [])
    return subprocess.run(a, capture_output=True, text=True, check=True).stdout.strip()
def abrir(b, base, ids=None, idioma='es', yo=None, ancho=390, alto=844, extra=None):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    if ids:
        cuerpo = 'export default ' + muestra(ids, extra) + ';'
        pg.route(re.compile(r'.*/web/muestra\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=cuerpo))
    pg.goto(f"{base}/web/?demo" + (f"&yo={yo}" if yo else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(350)
def sub(pg, s):
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(250)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub=\"{s}\"]')?.click()"); pg.wait_for_timeout(500)
def texto(pg, sel): return pg.inner_text(sel).replace('\xa0', ' ')
