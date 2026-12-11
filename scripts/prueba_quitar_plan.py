# Quitar del plan lo que ya se metió (reporte de el usuario, 9-dic: «no puedo quitar del plan, si ya lo metí»).
# La acción existía, pero escondida: enlace «Edit» chico y «Delete» al final de un formulario más alto que la pantalla.
# Modo demo, sin backend, a tamaño de teléfono chico (360 × 640). Correr: python3 scripts/prueba_quitar_plan.py
# (BASE=http://localhost:8728 por omisión; servidor en la raíz del proyecto).
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); fallas = []; hechas = 0
def ok(nombre, cond, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if cond else '  ✗ ') + nombre + ('' if cond else f'   {extra}'))
    if not cond: fallas.append(nombre)
RATES = json.dumps({'rates': {'CAD': 1.5, 'MXN': 20.5, 'USD': 1.08}})
def abrir(b):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 360, 'height': 640}, service_workers='block', has_touch=True, is_mobile=True)
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
    pg = c.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body=RATES))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort())
    pg.set_default_timeout(8000)
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_timeout(1200)
    return c, pg, errs
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(250)
CAJA = "(() => { const b = document.querySelector('#dlg-f [value=borrar]'); if (!b) return null; const r = b.getBoundingClientRect(); return { txt: b.textContent.trim(), tipo: b.type, top: r.top, bottom: r.bottom, alto: innerHeight }; })()"

with sync_playwright() as p:
    b = p.chromium.launch()

    print('Q1 quitar está a la vista al abrir un punto del plan')
    c, pg, errs = abrir(b); dia(pg, 3)
    pg.evaluate("document.querySelector('[data-plan=\"p5\"]').click()"); pg.wait_for_timeout(300)
    q = pg.evaluate(CAJA)
    ok('el formulario trae el botón de quitar', q is not None)
    ok('dice «Remove from plan», no «Delete»', bool(q) and q['txt'] == 'Remove from plan', q)
    ok('se ve sin desplazar el formulario (360 × 640)', bool(q) and q['top'] >= 0 and q['bottom'] <= q['alto'], q)
    ok('no es el botón por omisión del formulario (Enter en un campo no borra)', bool(q) and q['tipo'] == 'button', q)
    ok('al abrir, el foco no cae en el botón de quitar', pg.evaluate("document.activeElement?.value !== 'borrar'"))
    pg.focus('#dlg-f [name=txt]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    ok('Enter dentro de un campo no quita el punto', 'Drink Kong' in pg.inner_text('#dia'))
    if pg.evaluate("document.querySelector('#dlg').open"): pg.evaluate("document.querySelector('#dlg').close('no')")
    pg.evaluate("document.querySelector('[data-plan=\"p5\"]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#dlg-f [value=borrar]').click()"); pg.wait_for_timeout(400)
    ok('al tocarlo, el punto sale del día', 'Drink Kong' not in pg.inner_text('#dia'))
    t = pg.inner_text('#toast')
    ok('el aviso lo confirma y ofrece deshacer', 'Removed from the plan' in t and 'Undo' in t, t)
    pg.evaluate("document.querySelector('#toast button').click()"); pg.wait_for_timeout(400)
    ok('deshacer lo regresa al día', 'Drink Kong' in pg.inner_text('#dia'))
    ok('sin errores de consola', not [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e and 'maplibre' not in e.lower()], errs[:3])
    c.close()

    print('Q2 una recomendación recién agregada se puede deshacer ahí mismo')
    c, pg, errs = abrir(b); dia(pg, 3)
    antes = pg.evaluate("document.querySelectorAll('#dia button.editar[data-plan]').length")
    ok('el día 3 tiene recomendaciones para agregar', pg.evaluate("document.querySelectorAll('#dia [data-reco]').length") > 0)
    # ola 4 (g_dia): una actividad sin punto en el mapa lleva además «Add a map point» (también con data-plan); los pasos se cuentan por su botón «Edit»
    pg.evaluate("document.querySelector('#dia [data-reco]').click()"); pg.wait_for_timeout(500)
    ok('se agregó al día', pg.evaluate("document.querySelectorAll('#dia button.editar[data-plan]').length") == antes + 1)
    t = pg.inner_text('#toast')
    ok('el aviso de «Added» ofrece deshacer', 'Added' in t and 'Undo' in t, t)
    pg.evaluate("document.querySelector('#toast button')?.click()"); pg.wait_for_timeout(500)
    ok('deshacer la saca del día', pg.evaluate("document.querySelectorAll('#dia button.editar[data-plan]').length") == antes)
    ok('y la recomendación vuelve a estar disponible', pg.evaluate("document.querySelectorAll('#dia [data-reco]').length") > 0)
    c.close()
    b.close()

print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron')
sys.exit(1 if fallas else 0)
