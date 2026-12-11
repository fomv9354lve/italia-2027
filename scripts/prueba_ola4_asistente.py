# Ola 4 · asistente: cada consulta lleva el hilo visible. Demo, con la petición a /agente interceptada (ningún modelo real).
# Correr SOLO: BASE=http://localhost:8784 nice -n 15 python3 scripts/prueba_ola4_asistente.py
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8784')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
PETICIONES = []; RESPUESTA = {'texto': 'OK'}
def servidor(route):
    PETICIONES.append(json.loads(route.request.post_data or '{}'))
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'respuesta': RESPUESTA['texto'], 'cambios': []}))
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
def roles(p): return [(m.get('role'), m.get('content')) for m in p.get('historial', [])]

with sync_playwright() as pw:
    b = pw.chromium.launch()
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script("localStorage['it27-idioma']='es'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
    print('Palabra de control')
    preguntar(pg, 'Recuerda la palabra OLIVO y contesta OK')
    ok('primera consulta llegó al servidor', len(PETICIONES) == 1, PETICIONES)
    ok('la primera no lleva hilo previo', roles(PETICIONES[0]) == [], PETICIONES[0])
    preguntar(pg, '¿Qué palabra te pedí recordar?')
    ok('segunda consulta llegó', len(PETICIONES) == 2)
    ok('la segunda lleva el primer mensaje y la respuesta «OK», en orden y con roles',
       len(PETICIONES) == 2 and roles(PETICIONES[1]) == [('user', 'Recuerda la palabra OLIVO y contesta OK'), ('assistant', 'OK')], PETICIONES[-1])
    ok('el texto nuevo sigue yendo en `texto`', PETICIONES[-1].get('texto') == '¿Qué palabra te pedí recordar?')
    print('Caso de viaje')
    RESPUESTA['texto'] = 'Tres opciones:\n1. Roscioli\n2. Da Enzo\n3. Armando al Pantheon'
    preguntar(pg, 'Dame tres opciones para cenar en Roma')
    preguntar(pg, 'agrega la segunda')
    h = roles(PETICIONES[-1])
    ok('«agrega la segunda» viaja con las tres opciones en el hilo', len(h) >= 2 and h[-1][0] == 'assistant' and all(x in h[-1][1] for x in ('1. Roscioli', '2. Da Enzo', '3. Armando')), PETICIONES[-1])
    ok('el hilo es todo lo anterior, en orden (3 turnos = 6 mensajes)', [r for r, _ in h] == ['user', 'assistant'] * 3, h)
    print('Lo visible = lo que se manda')
    visibles = pg.evaluate("[...document.querySelectorAll('#as-h .as-q')].length")
    ok('el panel muestra los mismos 3 turnos previos', visibles == 3, visibles)
    print('Borrar historial deja de mandar')
    pg.click('#as-hist-borra'); pg.wait_for_timeout(200)
    preguntar(pg, 'hola otra vez')
    ok('tras «Borrar historial» no viaja ningún turno', roles(PETICIONES[-1]) == [], PETICIONES[-1])
    ok('y el siguiente ya lleva solo el turno nuevo', (preguntar(pg, 'y ahora'), roles(PETICIONES[-1]))[1] == [('user', 'hola otra vez'), ('assistant', RESPUESTA['texto'])])
    print('Tope')
    for i in range(10): preguntar(pg, f'turno {i}')
    ult = roles(PETICIONES[-1])
    ok('con muchos turnos manda solo los últimos 6 (12 mensajes) y el más reciente al final', len(ult) == 12 and ult[-2][1] == 'turno 8', ult[-3:])
    ok('sin errores de página', not pg.errs, pg.errs)
    c.close(); b.close()
print(f'\nprueba_ola4_asistente.py: {ok_n} ok, {fallas} fallas'); raise SystemExit(1 if fallas else 0)
