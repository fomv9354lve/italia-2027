# v53 · OBS: errores del teléfono en la demo. Provoca errores, comprueba que se capturan sin romper la app, que el renglón
# «Estado de la app» sale solo para la persona 1 (osv) y que nada sale por red en la demo.
# Correr: BASE=http://localhost:8887 nice -n 15 python3 scripts/prueba_v53_obs.py   (servidor en la raíz de la copia)
import os, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8887'); fallas = []; total = [0]
def ok(nombre, cond, extra=''):
    total[0] += 1
    print(('  ✓ ' if cond else '  ✗ ') + nombre + ('' if cond else f'   {extra}'))
    if not cond: fallas.append(nombre)
LS = 'it27d-errores'
def lista(pg): return json.loads(pg.evaluate(f"localStorage.getItem('{LS}') || '[]'"))
def abre(br, yo):
    ctx = br.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); red = []; pg.on('request', lambda r: red.append((r.method, r.url)))
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(800)
    return ctx, pg, red
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx, pg, red = abre(br, 'osv')
    # 1. error no atrapado: se captura
    pg.evaluate("setTimeout(() => { throw new Error('Falló con \"Mia Rossi\" y teo@ejemplo.com 41.9028') }, 0)"); pg.wait_for_timeout(400)
    l = lista(pg); ok('un error no atrapado queda registrado', len(l) == 1, l)
    r = l[0] if l else {}
    ok('el mensaje va filtrado', 'Mia' not in r.get('mensaje', 'Mia') and '@' not in r.get('mensaje', '@') and '41.9' not in r.get('mensaje', '41.9'), r)
    ok('solo los campos pedidos', set(k for k in r if k != '_i') == {'ocurrio','version','superficie','mensaje','archivo','linea','navegador','sistema','rol','en_linea'}, r)
    ok('rol osv, navegador y sistema por familia', r.get('rol') == 'osv' and r.get('navegador') in ('Chrome', 'otro') and 'Mozilla' not in json.dumps(r), r)
    ok('versión conocida', str(r.get('version', '')).startswith('it27-v') or r.get('version') == 'desconocida', r.get('version'))
    # 2. promesa rechazada y registro manual
    pg.evaluate("setTimeout(() => { Promise.reject(new Error('promesa suelta')) }, 0)"); pg.wait_for_timeout(300)
    pg.evaluate("import(new URL('errores.js', document.baseURI)).then(m => m.registrarError(new Error('guardado fallido'), 'guardar'))"); pg.wait_for_timeout(300)
    ms = [x['mensaje'] for x in lista(pg)]
    ok('promesa rechazada y llamada a mano registradas', any('promesa suelta' in m for m in ms) and any(m.startswith('guardar: guardado fallido') for m in ms), ms)
    # 3. sin repetir la misma firma
    for _ in range(5): pg.evaluate("import(new URL('errores.js', document.baseURI)).then(m => m.registrarError(new Error('guardado fallido'), 'guardar'))")
    pg.wait_for_timeout(300); ok('la misma firma no se repite', sum('guardado fallido' in x['mensaje'] for x in lista(pg)) == 1)
    # 4. la app sigue viva
    pg.click('#tabs button[data-t=dia]'); pg.wait_for_timeout(200)
    ok('la app sigue funcionando tras los errores', pg.is_visible('#t-dia') and pg.locator('#app').is_visible())
    # 5. el renglón en la cuenta (persona 1)
    pg.click('#yo'); pg.wait_for_selector('#t-cuenta:not([hidden])', timeout=8000); pg.wait_for_timeout(500)
    txt = pg.inner_text('#cta-estado') if pg.locator('#cta-estado').count() else ''
    ok('persona 1: aparece «Estado de la app» con la cuenta de errores', 'Estado de la app' in txt or 'App status' in txt, txt)
    ok('persona 1: lista el mensaje y no hay gráficas ni insignias', 'promesa suelta' in txt and pg.locator('#cta-estado canvas, #cta-estado svg, #cta-estado .chip, #cta-estado .badge').count() == 0, txt)
    # 6. nada sale por red en la demo
    malas = [x for x in red if '.supabase.co' in x[1] or 'errores_cliente' in x[1] or x[0] != 'GET']
    ok('nada sale hacia supabase ni se envía nada en la demo', not malas, malas)
    ctx.close()
    # 7. persona 2: no ve nada
    ctx, pg, red = abre(br, 'lau')
    pg.evaluate("setTimeout(() => { throw new Error('error de lau') }, 0)"); pg.wait_for_timeout(300)
    pg.click('#yo'); pg.wait_for_selector('#t-cuenta:not([hidden])', timeout=8000); pg.wait_for_timeout(500)
    cuenta = pg.inner_text('#t-cuenta')
    ok('persona 2: no existe el renglón ni el texto', pg.locator('#cta-estado').count() == 0 and 'Estado de la app' not in cuenta and 'App status' not in cuenta)
    ok('persona 2: su error se registra con rol lau', any(x['rol'] == 'lau' for x in lista(pg)), lista(pg))
    ctx.close()
    # 8. demo sin errores: una línea
    ctx, pg, red = abre(br, 'osv'); pg.click('#yo'); pg.wait_for_selector('#t-cuenta:not([hidden])', timeout=8000); pg.wait_for_timeout(500)
    t = pg.inner_text('#cta-estado') if pg.locator('#cta-estado').count() else ''
    ok('sin errores lo dice en una línea', ('Sin errores en los últimos 7 días' in t or 'No errors in the last 7 days' in t) and 'promesa' not in t, t)
    ctx.close(); br.close()
print('\nFALLAS:', fallas if fallas else 'ninguna'); print(f'{total[0] - len(fallas)} bien, {len(fallas)} fallas'); sys.exit(1 if fallas else 0)
