# v54: si el mapa no carga (sin WebGL, sin su código o sin teselas) no queda un recuadro vacío: se dice y se ofrece la ruta.
# Correr: BASE=http://localhost:8728 python3 scripts/prueba_mapa_falla.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); mal = 0; hechas = 0
def ok(q, c, x=''):
    global mal, hechas; hechas += 1; mal += not c; print(('  ✓ ' if c else '  ✗ ') + q + ('' if c else f'   {str(x)[:400]}'))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for q, w in (('sin WebGL', 390), ('sin el código del mapa', 390), ('sin teselas', 1280)):
        c = b.new_context(viewport={'width': w, 'height': 844}, service_workers='block'); c.add_init_script("localStorage['it27-idioma']='es'")
        if q == 'sin WebGL': c.add_init_script("const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }")
        c.route(re.compile(r'^https?://(?!localhost|127\.)'), lambda r: r.abort())
        if 'código' in q: c.route('**/vendor/maplibre-gl-4.7.1.js', lambda r: r.abort())
        pg = c.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)[:200])); pg.goto(BASE + '/web/?demo'); pg.wait_for_selector('#dias [data-d="6"]'); pg.evaluate("document.querySelector('#dias [data-d=\"6\"]').click(); document.querySelector('#mapa').scrollIntoView()")
        try: pg.wait_for_selector('#mapa-falla', timeout=20000)
        except Exception: pass
        n = pg.locator('#mapa-falla'); t = n.inner_text() if n.count() else ''
        ok(f'{q}: dice que el mapa no cargó y el recuadro no se ve', 'El mapa no cargó' in t and not pg.locator('#mapa').is_visible(), t)
        ok(f'{q}: ofrece la ruta del día', n.count() and 'google.com/maps/dir' in (n.locator('a').first.get_attribute('href') or ''), t); ok(f'{q}: sin errores de página', not er, er); c.close()
    b.close()
print(f'{hechas - mal} bien, {mal} fallas')
sys.exit(1 if mal else 0)
