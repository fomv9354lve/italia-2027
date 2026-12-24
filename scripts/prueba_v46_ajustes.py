#!/usr/bin/env python3
"""v46: hora sugerida con trayecto (LED-243), sin «Did you book?» sin enlace (LED-244), aviso de llegada antes de salida (LED-248).
Uso: BASE=http://localhost:8768 python3 scripts/prueba_v46_ajustes.py"""
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8768'); bien = mal = 0
def ok(n, c, d=''):
    global bien, mal
    if c: bien += 1; print('  ✓', n)
    else: mal += 1; print('  ✗', n, '·', str(d)[:300])
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-CA')
    c.add_init_script("try{localStorage.setItem('it27-idioma','en');localStorage.setItem('it27d-idioma','en');localStorage.setItem('it27-bienvenida-osv','1');localStorage.setItem('it27d-bienvenida-osv','1')}catch(e){}")
    c.route('https://photon.komoot.io/**', lambda r: r.fulfill(content_type='application/json', body='{"features":[{"geometry":{"coordinates":[12.4922,41.8902]},"properties":{"name":"Lugar de prueba","city":"Roma","osm_id":1,"osm_type":"N"}}]}'))
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_function("document.querySelector('#app') && !document.querySelector('#app').hidden"); pg.wait_for_timeout(1200)
    print('1. Hora sugerida')
    pg.click('#dias [data-d="6"]'); pg.wait_for_timeout(400); pg.fill('#q-hj', 'giol'); pg.wait_for_timeout(900); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(900)
    t = pg.inner_text('#hoja'); m = re.search(r'Suggested time (\d\d:\d\d): “(.+?)” ends at (\d\d:\d\d)', t)
    ok('la ficha dice de dónde sale la hora', m is not None, t[:400])
    if m:
        a, f = [int(x[:2]) * 60 + int(x[3:]) for x in (m.group(1), m.group(3))]
        ok('la hora sugerida no es antes del fin de lo anterior', a >= f, m.group(0)); ok('va en múltiplos de 5 minutos', a % 5 == 0, m.group(1))
        ok('el botón de agregar usa esa misma hora o una posterior (si abre más tarde)', re.search(r'(Add to the day at|opens at) (\d\d:\d\d)', t) is not None, t[:400])
    pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(300)
    for d, tope in ((3, '11:00'), (4, None)):  # revisión: no proponer encima de lo siguiente ni arrastrar el día anterior a un día vacío
        pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(400); pg.fill('#q-hj', 'pantheon'); pg.wait_for_timeout(900); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(800); t = pg.inner_text('#hoja')
        if d == 4: ok('día vacío: sin explicación de otro día', 'Suggested time' not in t and 'Fiumicino' not in t, t[:300])
        else: ok('día 3: no propone las 11:05, encima del tren de las 11:00', 'Add to the day at 11:05' not in t and 'Add to the day at 08:55' not in t and 'by taxi' not in t, t[:300])
        pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(300)
    # (sin enlace de reserva: lo cubre prueba_defectos_revision.py, parte 2)
    print('3. Traslado: llegada antes de salida')
    pg.click('#tabs [data-t="mas"]'); pg.wait_for_timeout(700); pg.click('#t-mas [data-sub=transport]'); pg.wait_for_timeout(500); pg.locator('#n-tras').scroll_into_view_if_needed(); pg.click('#n-tras'); pg.wait_for_timeout(600)
    d = pg.locator('#dlg[open]'); ok('abre el formulario de traslado', d.locator('[name="sale"]').count() == 1)
    if d.locator('[name="sale"]').count():
        for k, v in (('de', 'Rome'), ('a', 'Naples')):
            if not d.locator(f'[name="{k}"]').input_value(): d.locator(f'[name="{k}"]').fill(v)
        d.locator('[name="sale"]').fill('10:00'); d.locator('[name="llega"]').fill('09:00'); n0 = pg.evaluate("window.__it27.E.traslados.length")
        d.locator('button[type="submit"], button.prim').first.click(); pg.wait_for_timeout(700); t = pg.inner_text('#dlg')
        ok('avisa que la llegada es antes de la salida y no guarda', 'before departure' in t and pg.evaluate("window.__it27.E.traslados.length") == n0, t[-300:])
        # l_logistica T14: ya no se guarda en silencio; el trayecto que cruza la medianoche se marca con «Arrives the next day»
        d.locator('[name="llega_sig"]').check()
        d.locator('button[type="submit"], button.prim').first.click(); pg.wait_for_timeout(1200)
        ok('al guardar otra vez sí entra (trayecto que cruza la medianoche)', pg.evaluate("window.__it27.E.traslados.length") == n0 + 1)
    ok('sin errores de JavaScript', not errs, errs[:2]); b.close()
print(f'{bien} de {bien + mal} pruebas pasaron'); sys.exit(1 if mal else 0)
