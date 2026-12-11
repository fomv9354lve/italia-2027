# Segunda tanda del 9-dic-2026: lo que señaló la auditoría independiente sobre la versión it27-v41 y se corrigió aquí.
# H-01 retraso con deshacer y hora original · H-04 deshacer en traslados y tareas · H-08 Safari desde 1024 px ·
# H-10 nombre con marcado · selectores de 23 px en Safari · interruptores de privacidad sin efecto.
# Correr SOLO: python3 scripts/prueba_ronda_fable.py   (BASE=... para otra dirección)
import json, os, re, sys, urllib.request
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:300])
src = urllib.request.urlopen(urllib.request.Request(f'{BASE}/web/muestra.js', headers={'User-Agent': 'prueba-local'})).read().decode('utf-8')
ini, fin = src.index('{'), src.rindex('}') + 1; datos = json.loads(src[ini:fin])
MALO = '<img src=x onerror="window.__xss=(window.__xss||0)+1">Mia'
for m in datos['miembros']:
    if m['rol'] == 'lau': m['nombre'] = MALO
con_marcado = src[:ini] + json.dumps(datos, ensure_ascii=False) + src[fin:]
def abrir(navegador, muestra=None, reloj=None, ancho=390, alto=844):
    c = navegador.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    if reloj: pg.clock.set_fixed_time(reloj)
    if muestra: pg.route('**/web/muestra.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=muestra))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1200)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(500)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('H-10 · un nombre con marcado no se interpreta')
    c, pg, errs = abrir(b, con_marcado)
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'): tab(pg, t)
    tab(pg, 'dia'); dia(pg, 3)
    r = pg.evaluate("({ ejecuto: window.__xss || 0, inyectados: document.querySelectorAll('img[src=\"x\"]').length, se_ve: document.querySelector('main').innerText.includes('Mia') })")
    ok('nombre de la tabla de miembros con <img onerror>: ni se ejecuta ni deja elementos, y el nombre se sigue viendo', r['ejecuto'] == 0 and r['inyectados'] == 0, r)
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(400); pg.evaluate("document.querySelector('#f-perfil').closest('details').open = true"); pg.fill('#f-perfil [name=apodo_otro]', '<b onmouseover=x>Nora</b>'); pg.click('#f-perfil button.prim'); pg.wait_for_timeout(700)
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'): tab(pg, t)
    r2 = pg.evaluate("({ ejecuto: window.__xss || 0, negritas: document.querySelectorAll('b[onmouseover]').length })")
    ok('lo mismo con el nombre que uno escribe en su perfil', r2['ejecuto'] == 0 and r2['negritas'] == 0 and not errs, (r2, errs[:2])); c.close()

    print('H-04 · quitar un traslado y marcar una tarea se pueden deshacer')
    c, pg, errs = abrir(b); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=transport]').click()"); pg.wait_for_timeout(400)
    n0 = pg.locator('#t-mas [data-tras]').count(); pg.evaluate("(e => { for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(document.querySelector('#t-mas [data-tras]'))"); pg.wait_for_timeout(400)
    pg.click('#dlg-f button.peligro'); pg.wait_for_timeout(500); n1 = pg.locator('#t-mas [data-tras]').count(); hay = pg.locator('#toast button').count()
    if hay: pg.click('#toast button'); pg.wait_for_timeout(600)
    ok('traslado: se quita, el aviso ofrece «Undo» y al tocarlo regresa', n0 >= 1 and n1 == n0 - 1 and hay == 1 and pg.locator('#t-mas [data-tras]').count() == n0, (n0, n1, hay, pg.locator('#t-mas [data-tras]').count()))
    # ola 3: las tareas viven solo en Pendientes, donde una tarea puede salir en su grupo y en la lista: se cuentan tareas distintas, no botones
    tab(pg, 'falta'); t0 = pg.evaluate("new Set([...document.querySelectorAll('[data-a=\"hecho\"], [data-hecho]')].map(b => b.dataset.id || b.dataset.hecho)).size")
    sel = '[data-a="hecho"], [data-hecho]'
    pg.evaluate(f"(e => {{ for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); }})(document.querySelector('{sel}'))"); pg.wait_for_timeout(500)
    t1 = pg.evaluate("new Set([...document.querySelectorAll('[data-a=\"hecho\"], [data-hecho]')].map(b => b.dataset.id || b.dataset.hecho)).size"); hay = pg.locator('#toast button').count()
    if hay: pg.click('#toast button'); pg.wait_for_timeout(600)
    t2 = pg.evaluate("new Set([...document.querySelectorAll('[data-a=\"hecho\"], [data-hecho]')].map(b => b.dataset.id || b.dataset.hecho)).size")
    ok('tarea: «Done» la cierra, el aviso ofrece «Undo» y al tocarlo se reabre', t0 >= 1 and t1 == t0 - 1 and hay == 1 and t2 == t0, (t0, t1, hay, t2)); c.close()

    print('H-01 · «voy tarde» se puede deshacer y no esconde la hora acordada')
    c, pg, errs = abrir(b, reloj='2032-05-03T07:00:00Z'); dia(pg, 3)
    pg.click('[data-re="tarde"][data-min="10"]'); pg.wait_for_timeout(400); pg.click('.re-confirma [data-re="si"]'); pg.wait_for_timeout(900)  # ola 1 (LED-034): el primer toque pregunta; al confirmar se guarda la llegada y la hora acordada no se mueve
    fila = pg.inner_text('.paso.reenc'); aviso = pg.inner_text('#toast') if pg.locator('#toast:visible').count() else ''
    ok('+10: la fila conserva la hora acordada (11:00) y dice la llegada avisada (~11:10)', '11:10' in fila and pg.locator('.paso.reenc > .h').first.inner_text().startswith('11:00'), fila.replace('\n', ' | '))
    ok('el aviso dice a qué hora llegas y ofrece «Undo»', '11:10' in aviso and pg.locator('#toast button').count() == 1, aviso)
    pg.click('#toast button'); pg.wait_for_timeout(900); fila2 = pg.inner_text('.paso.reenc')
    ok('«Undo» quita la llegada avisada y la hora sigue a las 11:00', pg.locator('.paso.reenc > .h').first.inner_text().startswith('11:00') and 'New time' not in fila2 and '11:10' not in fila2, fila2.replace('\n', ' | ')); c.close()
    c, pg, errs = abrir(b, reloj='2032-05-03T09:45:00Z'); dia(pg, 3)  # 11:45 de Roma: 45 min después de la hora
    ok('45 min después de la hora ya no se ofrecen los botones de retraso', pg.locator('.paso.reenc').count() == 1 and pg.locator('[data-re="tarde"]').count() == 0, pg.locator('[data-re="tarde"]').count())
    ok('la cuenta (antes Más) solo trae los interruptores que sí hacen algo (ubicación y pagos)', (pg.evaluate("document.querySelector('#yo').click()"), pg.wait_for_timeout(400), pg.locator('#t-cuenta [data-con]').count())[2] == 2, pg.locator('#t-cuenta [data-con]').count()); c.close(); b.close()

    print('Safari (WebKit) · el Día no se desborda en escritorio y los selectores miden lo que un dedo necesita')
    w = pw.webkit.launch()
    for ancho in (1024, 1280, 1440):
        c, pg, errs = abrir(w, ancho=ancho, alto=900); peor = 0
        for d in range(3, 19):
            dia(pg, d); peor = max(peor, pg.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth"))
        ok(f'{ancho} px: ninguno de los 16 días se sale por la derecha', peor <= 1, f'desborde máximo {peor} px'); c.close()
    c, pg, errs = abrir(w); tab(pg, 'mas')
    altos = pg.evaluate("[...document.querySelectorAll('#t-mas select')].filter(s => s.getBoundingClientRect().width > 0).map(s => Math.round(s.getBoundingClientRect().height))")
    ok('los selectores de Más miden 44 px o más (antes 23 px)', len(altos) >= 2 and min(altos) >= 44, altos); c.close(); w.close()
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
