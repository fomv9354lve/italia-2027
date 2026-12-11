# Deslizar el dedo de lado sobre el día cambia de día; dentro de un carril horizontal (las recomendaciones) NO, y en diagonal tampoco.
# Reporte del 9-dic-2026: «cuando scrolleo horizontal las recomendaciones me cambia de día».
# Correr SOLO: python3 scripts/prueba_gesto_dia.py   (APP_VIEJA=/ruta/app.js para demostrar que con el código anterior falla)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); VIEJA = os.environ.get('APP_VIEJA')
GESTO = """([sel, dx, dy]) => { const el = document.querySelector(sel); if (!el) return 'sin ' + sel; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const t = (cx, cy) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
  el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x, y)], changedTouches: [t(x, y)] }));
  el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(x + dx, y + dy)] }));
  return +document.querySelector('#dias .on').dataset.d; }"""
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', extra)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', has_touch=True, is_mobile=True)
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='en'")
    pg = c.new_page(); pg.clock.set_fixed_time('2031-12-10T18:00:00Z')
    if VIEJA: pg.route('**/web/app.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=open(VIEJA, encoding='utf-8').read()))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(700)
    pg.evaluate("document.querySelector('#dias [data-d=\"6\"]').click()"); pg.wait_for_timeout(400)  # día 6 de la demo: tiene plan, recomendaciones y días a ambos lados
    d0 = pg.evaluate("+document.querySelector('#dias .on').dataset.d")
    chk('el día tiene recomendaciones', pg.locator('.recos-tira .reco').count() >= 1)
    d = pg.evaluate(GESTO, ['.recos-tira .reco', -160, 4]); chk('deslizar las recomendaciones a la izquierda NO cambia de día', d == d0, f'día {d0} → {d}')
    volver = lambda: (pg.evaluate(f"document.querySelector('#dias [data-d=\"{d0}\"]').click()"), pg.wait_for_timeout(350))
    volver(); d = pg.evaluate(GESTO, ['.recos-tira .reco h3', 160, -3]); chk('deslizarlas a la derecha tampoco', d == d0, f'día {d0} → {d}')
    volver(); d = pg.evaluate(GESTO, ['#dia .paso', -120, 90]); chk('un gesto en diagonal (bajar la página) no cambia de día', d == d0, f'día {d0} → {d}')
    volver(); d = pg.evaluate(GESTO, ['#dia .paso', -160, 6]); chk('deslizar de lado sobre el plan SÍ pasa al día siguiente', d == d0 + 1, f'día {d0} → {d}')
    pg.wait_for_timeout(350); d2 = pg.evaluate(GESTO, ['#dia .hilo', 160, 6]); chk('y de regreso al anterior', d2 == d0, f'día {d} → {d2}')
    b.close()
print(f'{ok} de {ok + fallas}'); sys.exit(1 if fallas else 0)
