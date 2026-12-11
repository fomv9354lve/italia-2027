# Datos honestos y vista (9-dic): P9 textos cruzados, P17 duraciones «aprox.», P11 «N pendientes, M con plan», P3 pestañas sobre la tira de días,
# P4 enlaces de al menos 24 px, P8 el número del pin en la lista. Modo demo. Correr: python3 scripts/prueba_datos_honestos.py (servidor en la raíz).
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); fallas = []; hechas = 0
RAIZ = os.path.join(os.path.dirname(__file__), '..')
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, yo='osv', ancho=420, alto=900, hora=None, demo=None, idioma='en'):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if hora: pg.clock.set_fixed_time(hora)
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    if demo:  # la demo ya no es datos/demo.json: es web/muestra.js (módulo); se le añaden pasos al plan al servirlo
        def servir(r):
            js = open(os.path.join(RAIZ, 'web', 'muestra.js'), encoding='utf-8').read()
            r.fulfill(status=200, content_type='application/javascript', body=js.replace('"plan": [', '"plan": [' + ','.join(json.dumps(x) for x in demo) + ',', 1))
        pg.route('**/web/muestra.js', servir)
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_timeout(1500)
    return c, pg, errs
def dia(pg, d): pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(300)
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(300)
DIA_P = 4  # día de la demo (Roma, 4 de mayo de 2032) sin plan propio: aquí solo están los pasos de la prueba
def demo_dia6(extra=None):  # nombre histórico: devuelve los pasos extra del día de la prueba (ahora el 4)
    return [{'id': 'h1', 'd': DIA_P, 'h': '09:00', 'quien': 'ambos', 'txt': 'Colazione', 'lat': 41.8986, 'lng': 12.4769},                      # sin duración: se estima
            {'id': 'h2', 'd': DIA_P, 'h': '11:00', 'quien': 'osv', 'txt': 'Solo uno', 'lat': 41.8902, 'lng': 12.4922, 'dur_min': 90},
            {'id': 'h3', 'd': DIA_P, 'h': '11:30', 'quien': 'lau', 'txt': 'Sin coordenadas'},
            {'id': 'h4', 'd': DIA_P, 'h': '12:30', 'quien': 'lau', 'txt': 'Solo otra', 'lat': 41.9029, 'lng': 12.4534, 'dur_min': 60},
            {'id': 'h5', 'd': DIA_P, 'h': '16:00', 'quien': 'ambos', 'txt': 'Reencuentro en Campo', 'lat': 41.8957, 'lng': 12.4722}]
with sync_playwright() as p:
    b = p.chromium.launch()
    print('P9 la ficha no cruza los textos')
    # en la muestra la línea de cada quien difiere: Teo (osv, perfil en inglés) ve «white arches» y no «Teo's pick»; Mia (lau, en español) ve «plan de Teo» y no «arcos blancos»
    for yo, quiere, no_quiere, idi in (('osv', 'white arches', "Os" "v's pick", 'en'), ('lau', 'Ícono racionalista; plan de Teo', 'arcos blancos', 'es')):
        c, pg, errs = abrir(b, yo, idioma=idi); dia(pg, 3); pg.wait_for_selector('.reco', timeout=8000)
        f = pg.locator('.reco', has_text='Palazzo della'); t = f.inner_text() if f.count() else ''
        ok(f'[{yo}] Palazzo della Civiltà: su línea es la suya', f.count() == 1 and quiere in t and (no_quiere is None or no_quiere not in t), t[:300]); c.close()

    print('P17 duraciones: lo estimado dice «aprox.»')
    c, pg, errs = abrir(b, 'osv', demo=demo_dia6()); dia(pg, DIA_P)
    sep = pg.locator('.pasox.sep .h'); libre = pg.locator('.libre-fila .h')
    ok('la hora en que se separan, calculada con un paso sin duración, lleva «~»', sep.count() >= 1 and sep.first.inner_text().startswith('~'), pg.inner_text('#dia')[:400])
    ok('el paso sin duración lleva «~» y no presenta 1 h como dato', '~1 h' in pg.locator('.paso', has_text='Colazione').inner_text())
    ok('el paso con duración propia (1 h 30 min) la muestra tal cual, sin «~»', '1 h 30 min' in pg.locator('.paso:not(.reenc)', has_text='Solo uno').inner_text() and '~' not in pg.locator('.paso:not(.reenc)', has_text='Solo uno').locator('.meta').first.inner_text())
    ok('ninguna hora sin «~» sale de una duración inventada (el tramo libre de Teo se calcula con 90 min reales)', libre.count() == 0 or not libre.first.inner_text().startswith('~'))
    c.close()
    c, pg, errs = abrir(b, 'osv', demo=demo_dia6()); dia(pg, 3)
    pg.click('[data-ficha] >> nth=0') if False else None
    c.close()

    print('P8 el número del pin está en la lista')
    c, pg, errs = abrir(b, 'osv', demo=demo_dia6()); dia(pg, DIA_P); pg.wait_for_timeout(500)
    en_lista = [x.strip() for x in pg.locator('#dia .pin-n').all_inner_texts()]
    ok('la lista numera solo los pasos con coordenadas: 1, 2, 3, 4 (sin saltar el que no tiene)', en_lista == ['1', '2', '3', '4'], en_lista)
    ok('el paso sin coordenadas no lleva número', pg.locator('.paso', has_text='Sin coordenadas').locator('.pin-n').count() == 0)
    en_mapa = [x.strip() for x in pg.locator('#mapa .pin:not(.me)').all_inner_texts()]
    ok('los mismos números que los pines del mapa (si el mapa cargó)', not en_mapa or en_mapa == en_lista, (en_mapa, en_lista)); c.close()

    print('P11 «N pendientes, M con plan»')
    c, pg, errs = abrir(b, 'osv', hora='2032-03-10T12:00:00Z'); tab(pg, 'falta')
    # ola 4 (h_falta): el resumen «N pending, M with a plan» y su desplegable se reemplazaron por un total («N items to do») con su desglose
    # («N from the itinerary · M tasks») y cada tarea con su dueño y fecha a la vista; sigue sin haber porcentaje.
    s = pg.locator('.avance-falta').inner_text(); tx = pg.inner_text('#t-falta')
    ok('el resumen es «N items to do» con «N from the itinerary · M tasks» y no hay porcentaje', re.fullmatch(r'(\d+) items? to do\n(\d+) from the itinerary · (\d+) tasks?', s) is not None and '%' not in tx, s)
    m = re.fullmatch(r'(\d+) items? to do\n(\d+) from the itinerary · (\d+) tasks?', s)
    ok('el total es la suma del desglose', m is not None and int(m.group(1)) == int(m.group(2)) + int(m.group(3)), s)
    ok('sin desplegar nada dice quién y cuándo (Check ETIAS · both of you · March 15)', 'Check ETIAS' in tx and 'both of you, due March 15' in tx, tx[:600]); c.close()
    c, pg, errs = abrir(b, 'lau', hora='2032-03-10T12:00:00Z', idioma='es'); tab(pg, 'falta')
    es = pg.locator('.avance-falta').inner_text()
    ok('en español: «N pendientes» con «N del itinerario · M tareas»', re.fullmatch(r'\d+ pendientes?\n\d+ del itinerario · \d+ tareas?', es) is not None, es); c.close()

    print('P3 en escritorio las pestañas no tapan la tira de días')
    c, pg, errs = abrir(b, 'osv', ancho=1280, alto=800); pg.evaluate('window.scrollTo(0, 600)'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => { const a = document.querySelector('#tabs').getBoundingClientRect(), d = document.querySelector('#dias').getBoundingClientRect(); return [a.top, a.bottom, d.top, d.bottom] }")
    ok('la tira de días queda debajo de las pestañas, sin encimarse', r[2] >= r[1] - 1 and r[0] <= 1, r); c.close()

    print('P4 enlaces de al menos 24 px')
    c, pg, errs = abrir(b, 'osv'); dia(pg, 3); pg.wait_for_selector('.reco', timeout=8000)
    for d in pg.locator('.reco details').all(): d.evaluate('e => e.open = true')
    for t in ('dia', 'comer', 'mas'):
        tab(pg, t)
        if t == 'dia':
            for d in pg.locator('.reco details').all(): d.evaluate('e => e.open = true')
        chicos = pg.evaluate("""() => [...document.querySelectorAll('main a[href]')].filter(e => { const q = e.getBoundingClientRect(); const s = getComputedStyle(e); return q.width && q.height && s.visibility !== 'hidden' && e.checkVisibility() && (q.height < 24 || q.width < 24); }).map(e => (e.textContent || '').trim().slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().height))""")
        ok(f'pestaña {t}: todos los enlaces visibles miden 24 px o más', not chicos, chicos[:6])
    c.close()
    b.close()
print(f'{hechas - len(fallas)} de {hechas} pruebas pasaron'); sys.exit(1 if fallas else 0)
