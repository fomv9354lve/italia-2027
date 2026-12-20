# «Buscar hotel» sustituye al formulario (9-dic): la alerta «Falta hotel» lleva [Buscar hotel] y [Ya reservé]; la hoja trae enlaces con fechas
# prellenadas, elige el hotel desde la búsqueda de lugares (sin teclear), «Agregar a mano» sin textos cortados ni «Nápoles» en inglés,
# y los traslados llevan botones a Trenitalia e Italo con fecha. Modo demo. Correr: python3 scripts/prueba_buscar_hotel.py (servidor en la raíz).
import os, re, sys, json
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, yo='osv', idioma='en', ancho=390, alto=844):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_timeout(1500)
    return c, pg, errs
def tab(pg, t):
    pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(300)
    # v53 (PEND-05, ENTREGA_V53_MOTOR): «Lo primero» es la cabeza de la lista ordenada (en la demo, ETIAS), así que los hoteles quedan en el grupo plegado «Hotels: N cities»: se abre el grupo como lo haría la persona (un toque) y los botones se exigen igual de visibles
    if t == 'falta': pg.evaluate("document.querySelectorAll('#t-falta details.hotel-grupo').forEach(d => d.open = true)"); pg.wait_for_timeout(150)
with sync_playwright() as p:
    b = p.chromium.launch()
    c, pg, errs = abrir(b); tab(pg, 'falta')
    fila = pg.locator('.acc-hotel:visible').first
    ok('la alerta «Falta hotel» lleva [Find hotel] y [I already booked]', fila.count() == 1 and fila.locator('[data-a=hotel]').count() == 1 and fila.locator('[data-a=hotel-ya]').count() == 1 and 'Find hotel' in fila.inner_text() and 'I already booked' in fila.inner_text(), pg.inner_text('#t-falta')[:300])
    ok('los botones de la alerta miden al menos 44 px', all(x['height'] >= 44 for x in (fila.locator('button').nth(i).bounding_box() for i in range(2))))
    ciudad = fila.locator('[data-a=hotel]').get_attribute('data-c'); dia0 = int(fila.locator('[data-a=hotel]').get_attribute('data-d'))
    fila.locator('[data-a=hotel]').click(); pg.wait_for_timeout(500)
    ok('«Find hotel» abre la hoja con la ciudad y las fechas de la alerta ya puestas', pg.locator('#dlg[open] #bh-c').count() == 1 and pg.locator('#bh-c').input_value() == ciudad and int(pg.locator('#bh-a').input_value()) == dia0, (ciudad, dia0))
    a, bb = int(pg.locator('#bh-a').input_value()), int(pg.locator('#bh-b').input_value())
    ok('la salida es posterior a la entrada', bb > a, (a, bb))
    bk = pg.locator('#bh-enlaces a', has_text='Booking'); q = parse_qs(urlparse(bk.get_attribute('href')).query)
    ok('Booking abre con las fechas prellenadas (checkin/checkout) y dos adultos', q.get('checkin') == [f'2032-05-{a:02d}'] and q.get('checkout') == [f'2032-05-{bb:02d}'] and q.get('group_adults') == ['2'], q)
    ok('Google Maps de hoteles, y avisa que no lleva fechas', pg.locator('#bh-enlaces a', has_text='Google Maps').count() == 1 and "Maps doesn't take dates" in pg.inner_text('#bh-enlaces'))
    ok('todos los enlaces abren en pestaña nueva con noopener', pg.locator('#bh-enlaces a:not([target=_blank][rel~=noopener])').count() == 0)
    pg.select_option('#bh-b', str(bb + 1)); pg.wait_for_timeout(200)
    q2 = parse_qs(urlparse(pg.locator('#bh-enlaces a', has_text='Booking').get_attribute('href')).query)
    ok('al cambiar la salida, el enlace de Booking cambia', q2.get('checkout') == [f'2032-05-{bb + 1:02d}'], q2)
    ok('el nombre de la ciudad sale en inglés en la vista EN (sin «Nápoles»)', 'Nápoles' not in pg.inner_text('#dlg-f'), pg.inner_text('#dlg-f')[:200])
    ok('sin errores de JavaScript', not errs, errs)
    # «Ya reservé»: elegir desde la búsqueda de lugares
    pg.fill('#bh-q', 'Demo'); pg.wait_for_timeout(600)
    ok('la búsqueda de lugares trae resultados para elegir', pg.locator('#bh-res button').count() >= 1, pg.inner_text('#bh-res'))
    pg.locator('#bh-res button').first.click(); pg.wait_for_timeout(400)
    nombre = pg.locator('.bh-card b').inner_text()
    ok('elegir muestra la tarjeta con nombre, dirección y «Yes, this is my hotel»', nombre.startswith('Hotel Demo') and pg.locator('#bh-ok').count() == 1, pg.inner_text('#bh-card'))
    ok('con el hotel elegido aparece su web oficial entre los enlaces', pg.locator('#bh-enlaces a', has_text='Hotel website').count() == 1)
    pg.click('#bh-ok'); pg.wait_for_timeout(700)
    ok('«Yes, this is my hotel» guarda y cierra la hoja', pg.locator('#dlg[open]').count() == 0, pg.inner_text('#toast') if pg.locator('#toast').count() else '')
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(400); ok('el hotel aparece en Viaje → Hoteles sin haber tecleado nada', nombre in pg.inner_text('#t-mas'), pg.inner_text('#t-mas')[:300]); c.close()

    # «Ya reservé» enfoca la búsqueda
    c, pg, errs = abrir(b); tab(pg, 'falta'); pg.locator('.acc-hotel:visible [data-a=hotel-ya]').first.click(); pg.wait_for_timeout(500)
    ok('«I already booked» abre la hoja con el cursor en la búsqueda', pg.evaluate("document.activeElement && document.activeElement.id") == 'bh-q')
    # «Agregar a mano»
    pg.click('#bh-mano'); pg.wait_for_timeout(500)
    f = pg.inner_text('#dlg-f')
    ok('«Agregar a mano»: etiquetas visibles, sin placeholders, ciudad en inglés', pg.locator('#dlg-f [placeholder]').count() == 0 and 'Nápoles' not in f and 'First night' in f and 'Check-out day' in f, f[:300])
    ok('los días se ven como «Monday, May 3», no como un número suelto', re.search(r'\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), May \d+', pg.locator('#fh-a option').first.inner_text()) is not None, pg.locator('#fh-a option').first.inner_text())
    ok('ningún campo de «a mano» queda cortado (cada uno cabe en el ancho del teléfono)', pg.evaluate("[...document.querySelectorAll('#dlg-f input,#dlg-f select')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth })"))
    pg.fill('#dlg-f [name=nombre]', 'Hotel Manual'); pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(600)
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(400); ok('guardar a mano sigue funcionando', 'Hotel Manual' in pg.inner_text('#t-mas')); c.close()

    # Traslados
    c, pg, errs = abrir(b); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=transport]').click()"); pg.wait_for_timeout(400); pg.click('#n-tras'); pg.wait_for_timeout(400)
    t = pg.locator('#tren-links a'); hrefs = [t.nth(i).get_attribute('href') for i in range(t.count())]
    # ola 1 (LED-155): el traslado nuevo arranca el día en que se cambia de ciudad (7), no el 3
    # ola 1 (LED-114): la fecha va en el texto de arriba y cada botón dice que abre la página de inicio
    ok('Traslado: botones a Trenitalia e Italo con la fecha del día', t.count() == 2 and 'Trenitalia' in t.nth(0).inner_text() and 'Italo' in t.nth(1).inner_text() and 'May 7' in pg.inner_text('#tren-links') and 'home page' in t.nth(0).inner_text() and all(h.startswith('https://') for h in hrefs), (hrefs, pg.inner_text('#tren-links')))
    pg.fill('#dlg-f [name=d]', '8'); pg.wait_for_timeout(200)
    ok('al cambiar el día del traslado cambia la fecha del botón', 'May 8' in pg.inner_text('#tren-links'), pg.inner_text('#tren-links')); c.close()

    # Español
    c, pg, errs = abrir(b, 'lau', idioma='es'); tab(pg, 'falta'); pg.locator('.acc-hotel:visible [data-a=hotel]').first.click(); pg.wait_for_timeout(500)
    f = pg.inner_text('#dlg-f')
    ok('en español: «Buscar hotel», «Primera noche», «¿Ya reservaste?» y nada en inglés suelto', all(x in f for x in ('Buscar hotel', 'Primera noche', '¿Ya reservaste?', 'Escribir los datos a mano')) and 'Check-out' not in f.replace('Salida', ''), f[:300]); c.close()
    # la otra persona también (mismo flujo)
    c, pg, errs = abrir(b, 'lau'); tab(pg, 'falta'); ok('Mia ve los mismos dos botones', pg.locator('.acc-hotel:visible [data-a=hotel-ya]').count() >= 1); c.close()
    b.close()
print(f'{hechas - len(fallas)} de {hechas} pruebas pasaron'); sys.exit(1 if fallas else 0)
