# Ola 4 · logística (demo): (1) el buscador de hoteles lleva la estancia de CADA ciudad (resumen, formulario y enlace de Booking coinciden con el itinerario);
# (2) Viaje → Traslados lista los trayectos previstos sin boleto, con el formulario precargado, sin duplicar los ya capturados.
# Correr: BASE=http://localhost:8781 nice -n 15 python3 scripts/prueba_ola4_logistica.py
import os, re
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8781'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='es'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1500)
    return c, pg, errs
def sub(pg, s):
    pg.click('#tabs [data-t=mas]'); pg.wait_for_timeout(300); pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(400)
with sync_playwright() as p:
    b = p.chromium.launch()
    # El itinerario de la demo: ciudad donde se duerme cada noche (de web/muestra.js, la misma fuente que usa la app).
    c, pg, errs = abrir(b)
    noche = pg.evaluate("""async () => { const m = (await import('/web/muestra.js')).default.viaje[0], o = {}; let d = +m.inicio.slice(8, 10);
      for (const [c, n, cn] of m.tramos) for (let i = 0; i < n; i++, d++) o[d] = i === n - 1 && cn ? cn : c; const df = +m.fin.slice(8, 10); for (; d <= df; d++) o[d] = o[d - 1]; return o; }""")
    ult = max(int(k) for k in noche)
    estancias = {}
    for d in sorted(int(k) for k in noche):
        if d < ult and noche[str(d)] not in estancias:
            h = d
            while h < ult and noche[str(h)] == noche[str(d)]: h += 1
            estancias[noche[str(d)]] = (d, h)
    print('estancias del itinerario:', estancias)
    ok('la demo trae al menos tres ciudades con estancia', len(estancias) >= 3, estancias)
    sub(pg, 'stays'); pg.click('#n-hotel'); pg.wait_for_timeout(500)
    orden = list(estancias) + [list(estancias)[0]]   # recorre todas y vuelve a la primera
    for ciudad in orden:
        a, h = estancias[ciudad]
        pg.select_option('#bh-c', ciudad); pg.wait_for_timeout(250)
        va, vb = int(pg.locator('#bh-a').input_value()), int(pg.locator('#bh-b').input_value())
        q = parse_qs(urlparse(pg.locator('#bh-enlaces a', has_text='Booking').get_attribute('href')).query)
        info = pg.inner_text('#bh-info'); n = h - a
        ok(f'{ciudad}: formulario, resumen y Booking salen del itinerario ({a} a {h})',
           (va, vb) == (a, h) and q.get('checkin') == [f'2032-05-{a:02d}'] and q.get('checkout') == [f'2032-05-{h:02d}']
           and re.search(rf'\b{n} noche', info) and f'{a} de mayo' in info and f'{h} de mayo' in info, (va, vb, q.get('checkin'), q.get('checkout'), info))
    # El cambio a mano se respeta hasta que cambie de ciudad.
    ciudad = list(estancias)[0]; a, h = estancias[ciudad]
    pg.select_option('#bh-b', str(h + 1)); pg.wait_for_timeout(200)
    q = parse_qs(urlparse(pg.locator('#bh-enlaces a', has_text='Booking').get_attribute('href')).query)
    ok('si la persona cambia la salida a mano, el enlace y el resumen la respetan', q.get('checkout') == [f'2032-05-{h + 1:02d}'] and f'{h + 1} de mayo' in pg.inner_text('#bh-info'), q)
    pg.select_option('#bh-h', '3'); pg.wait_for_timeout(200)
    ok('cambiar huéspedes no toca las fechas', int(pg.locator('#bh-b').input_value()) == h + 1)
    otra = list(estancias)[1]; a2, h2 = estancias[otra]
    pg.select_option('#bh-c', otra); pg.wait_for_timeout(250)
    ok('al cambiar de ciudad se vuelve a la estancia de esa ciudad', (int(pg.locator('#bh-a').input_value()), int(pg.locator('#bh-b').input_value())) == (a2, h2))
    ok('sin errores de JavaScript (hoteles)', not errs, errs); c.close()

    # Traslados previstos
    c, pg, errs = abrir(b)
    previstos = pg.evaluate("""async () => { const m = (await import('/web/muestra.js')).default, o = {}; let d = +m.viaje[0].inicio.slice(8, 10);
      for (const [c, n, cn] of m.viaje[0].tramos) for (let i = 0; i < n; i++, d++) o[d] = i === n - 1 && cn ? cn : c; const df = +m.viaje[0].fin.slice(8, 10); for (; d <= df; d++) o[d] = o[d - 1];
      return Object.keys(o).map(Number).filter(k => o[k - 1] && o[k] !== o[k - 1]).map(k => ({ d: k, de: o[k - 1], a: o[k], captura: m.traslados.some(t => t.d === k) })); }""")
    print('trayectos previstos:', previstos)
    sub(pg, 'transport'); txt = pg.inner_text('#t-mas')
    ok('el detalle no dice «Todavía no hay traslados» si hay trayectos previstos', 'Todavía no hay traslados' not in txt and len(previstos) > 0, txt[:200])
    ok('hay una fila por trayecto del itinerario, sin duplicar el ya capturado', pg.locator('#t-mas .hall').count() == len(previstos), (pg.locator('#t-mas .hall').count(), len(previstos)))
    sin = [x for x in previstos if not x['captura']]
    ok('cada trayecto sin traslado muestra «Sin registrar» (y «Sin boleto todavía») y un botón para agregarlo', pg.locator('#t-mas [data-prevista]').count() == len(sin) and pg.locator('#t-mas [data-prevista] .chip', has_text='Sin registrar').count() == len(sin) and pg.locator('#t-mas [data-prevista]', has_text='Sin boleto todavía').count() == len(sin) and pg.locator('#t-mas [data-tras-nuevo]').count() == len(sin), (len(sin), pg.locator('#t-mas [data-prevista]').count()))
    ok('el trayecto ya capturado sigue con «Editar» y no tiene fila prevista', pg.locator('#t-mas [data-tras]').count() == len(previstos) - len(sin) and pg.locator('#t-mas [data-prevista="7"]').count() == 0)
    x = sin[0]
    pg.locator(f'#t-mas [data-prevista="{x["d"]}"] [data-tras-nuevo]').click(); pg.wait_for_timeout(500)
    ok('el botón abre el formulario con día, origen y destino precargados', pg.locator('#dlg[open]').count() == 1 and int(pg.locator('#dlg-f [name=d]').input_value()) == x['d'] and pg.locator('#dlg-f [name=de]').input_value() == x['de'] and pg.locator('#dlg-f [name=a]').input_value() == x['a'],
       (pg.locator('#dlg-f [name=d]').input_value(), pg.locator('#dlg-f [name=de]').input_value(), pg.locator('#dlg-f [name=a]').input_value()))
    pg.fill('#dlg-f [name=boleto]', 'ABC123'); pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(700)
    sub(pg, 'transport')
    ok('al capturar el traslado, la fila prevista se sustituye (no se duplica)', pg.locator('#t-mas [data-prevista]').count() == len(sin) - 1 and pg.locator('#t-mas .hall').count() == len(previstos), (pg.locator('#t-mas [data-prevista]').count(), pg.locator('#t-mas .hall').count()))
    ok('sin errores de JavaScript (traslados)', not errs, errs); c.close(); b.close()
print(f'\n{hechas - len(fallas)} de {hechas} comprobaciones pasan' + (f'; fallan: {fallas}' if fallas else '')); raise SystemExit(1 if fallas else 0)
