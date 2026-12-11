# Road to 9.0 · vuelta 2c (Trip hub, Stays, Trip activity, Cuenta): pantalla en demo, es y en, 360 y 390 px.
# Correr: BASE=http://localhost:8825 nice -n 15 python3 scripts/prueba_p9_vuelta2c.py
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8825'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
def abrir(b, idioma, ancho, extra=''):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='{idioma}'; localStorage['it27d-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo{extra}'); pg.wait_for_selector('#app:not([hidden])', timeout=15000); pg.wait_for_timeout(1200)
    return c, pg, errs
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(350)
def sub(pg, s):
    tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    pg.evaluate("__it27.pintar()"); pg.wait_for_timeout(300)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(450)
def estado(pg, **k):
    pg.evaluate("""(k) => { const E = __it27.E; for (const t of ['hoteles', 'traslados', 'plan', 'acuerdos', 'pagos']) if (k[t]) E[t].splice(0, E[t].length, ...k[t]); __it27.pintar(); }""", k); pg.wait_for_timeout(300)
def desborda(pg): return pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1')
PAGO = lambda i, monto, **k: dict(id=i, monto=monto, moneda='EUR', monto_eur=monto, pagado_por='osv', reparto='mitad', fuente='manual', comercio=k.pop('comercio', 'Booking'), fecha=k.pop('fecha', '2032-05-04T10:00:00Z'), **k)
def fila_hotel(pg): return pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].map(n => n.innerText).filter(t => t.includes('Hotel Duomo')).join('|')")
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma, ancho in (('es', 360), ('en', 390), ('es', 390), ('en', 360)):
        L = f'[{idioma} {ancho}]'; en = idioma == 'en'
        c, pg, errs = abrir(b, idioma, ancho)
        # ---------- S1, S2, S3 (Stays) ----------
        h = dict(id='v2h1', ciudad='Florencia', nombre='Hotel Duomo', desde=7, hasta=9, costo_eur=300, pagado_por='osv', confirmacion='ABC1')
        estado(pg, hoteles=[h], pagos=[]); sub(pg, 'stays'); t = fila_hotel(pg)
        ok(f'{L} S1 sin pago real, Stays no dice «pagado por»; dice pago pendiente y quién lo pagará', not re.search(r'Paid by|Pagado por|paid, |pagado, ', t) and re.search(r'payment pending|pago pendiente', t) and re.search(r'(?i)teo will pay|lo pagará teo', t), t)
        estado(pg, hoteles=[h], pagos=[PAGO('v2p1', 100, bruto=dict(hotel_id='v2h1'))]); sub(pg, 'stays'); t = fila_hotel(pg)
        ok(f'{L} S1 con pago parcial dice «pagado en parte, 100 de 300»', re.search(r'partly paid|pagado en parte', t) and '100' in t and '300' in t, t)
        estado(pg, hoteles=[h], pagos=[PAGO('v2p1', 300, bruto=dict(hotel_id='v2h1'))]); sub(pg, 'stays'); t = fila_hotel(pg)
        ok(f'{L} S1 con pago completo dice «pagado»', re.search(r'paid, |pagado, ', t) and not re.search(r'payment pending|pago pendiente', t), t)
        estado(pg, hoteles=[dict(h, lat=41.9, lng=12.5)], pagos=[]); sub(pg, 'stays'); t = fila_hotel(pg)
        ok(f'{L} S2 coordenadas de otra ciudad: se señala y no se da la distancia', re.search(r"don't match this city|no corresponden a esta ciudad", t) and not re.search(r'\d\s?km|en línea recta|straight line', t), t)
        ok(f'{L} S2 sin desborde', not desborda(pg))
        estado(pg, hoteles=[], pagos=[]); sub(pg, 'stays')
        etq = pg.evaluate("[...document.querySelectorAll('#t-mas .acc-hotel button')].map(x => x.getAttribute('aria-label'))")
        ok(f'{L} S3 los botones de cada base llevan nombre accesible distinto, con la ciudad', len(etq) >= 6 and all(etq) and len(set(etq)) == len(etq), etq)
        pg.click('#t-mas .acc-hotel button'); pg.wait_for_selector('#bh-a', timeout=5000)
        mx = pg.evaluate("[Math.max(...[...document.querySelectorAll('#bh-a option')].map(o => +o.value)), Math.max(...[...document.querySelectorAll('#bh-b option')].map(o => +o.value))]")
        ok(f'{L} S5 «Primera noche» no ofrece el día de salida del viaje', mx[0] == mx[1] - 1, mx)
        c.close()
        # ---------- H2 (portada) ----------
        c, pg, errs = abrir(b, idioma, ancho)
        tab(pg, 'mas')
        if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
        j = pg.evaluate("(() => { const t = document.querySelector('[data-sub=juntos]'); return { pares: t.querySelectorAll('.vj-p').length, v: t.querySelector('.vj-v').innerText.trim(), t: t.innerText }; })()")
        ok(f'{L} H2 Together da una sola cifra («N de M»), sin «Tú / otra persona» además', j['pares'] == 0 and re.fullmatch(r'\d+ (of|de) \d+', j['v']), j)
        # ---------- A1, A2, A3 (Trip activity) ----------
        ahora = pg.evaluate("new Date().toISOString()")
        qp = lambda i, **k: PAGO(i, 5, comercio='Café', fecha='2032-05-03T10:00:00Z', borrado=ahora, **k)
        estado(pg, pagos=[PAGO('v2v', 5, comercio='Café', fecha='2032-05-03T10:00:00Z'), qp('v2a'), qp('v2b')]); sub(pg, 'actividad')
        q = pg.evaluate("[...document.querySelectorAll('#d-quitados [data-rest]')].map(x => x.dataset.rest)")
        ok(f'{L} A1 dos pagos quitados a mano con otro igual vivo se ven y se pueden restaurar', sorted(q) == ['pagos|v2a', 'pagos|v2b'], q)
        t = pg.inner_text('#d-quitados') if q else ''
        ok(f'{L} A1 los dos iguales se distinguen con un número', re.search(r'no\. 1 of 2|n\.º 1 de 2', t) and re.search(r'no\. 2 of 2|n\.º 2 de 2', t), t)
        ok(f'{L} A2 la fecha del pago sale en el idioma, no en ISO', not re.search(r'\d{4}-\d{2}-\d{2}', t) and re.search(r'May 3|3 may', t), t)
        if q:
            pg.click('#d-quitados [data-rest="pagos|v2a"]'); pg.wait_for_timeout(500)
            q2 = pg.evaluate("[...document.querySelectorAll('#d-quitados [data-rest]')].map(x => x.dataset.rest)")
            ok(f'{L} A1 restaurar uno lo saca de la lista y deja el otro', q2 == ['pagos|v2b'], q2)
        filas = [dict(tabla='tareas', fila=f't{i}', accion='INSERT', quien='osv', t=f'2026-12-01T{(i // 60):02d}:{(i % 60):02d}:00Z', antes=None, despues=dict(txt=f'Tarea {i}')) for i in range(60)][::-1]
        pg.evaluate("(f) => __it27.histPrueba(f)", filas); pg.wait_for_timeout(300)
        cuenta = lambda: pg.evaluate("document.querySelectorAll('#bit .r9-h').length")
        ok(f'{L} A3 el historial muestra 25 y ofrece «Ver más»', cuenta() == 25 and pg.locator('#hist-mas').count() == 1, cuenta())
        pg.click('#hist-mas'); pg.wait_for_timeout(250)
        primero = pg.inner_text('#bit .r9-h')
        ok(f'{L} A3 «Ver más» agrega otros 25 sin perder lo ya visto', cuenta() == 50 and pg.locator('#hist-mas').count() == 1 and 'Tarea 59' in primero, (cuenta(), primero))
        pg.click('#hist-mas'); pg.wait_for_timeout(250)
        ok(f'{L} A3 al llegar al final se dice y el botón desaparece', cuenta() == 60 and pg.locator('#hist-mas').count() == 0, cuenta())
        ok(f'{L} A3 sin desborde', not desborda(pg))
        # ---------- C3 y secreto (Cuenta) ----------
        pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos', timeout=8000); pg.wait_for_timeout(500)
        s = pg.inner_text('#cta-sesion') if pg.locator('#cta-sesion').count() else ''
        ok(f'{L} C3 la cuenta dice con qué sesión se entró (en la demo: sesión de demostración, sin correo; con cuenta real, «Sesión: correo», cubierto en el .mjs)', s == ('Demo session (no real account)' if en else 'Sesión de demostración (sin cuenta real)'), s)  # integrador: la guarda de publicación no admite direcciones en web/
        pg.evaluate("document.querySelector('#d-conexiones').open = true"); pg.wait_for_timeout(500)
        pg.click('[data-cred="emitir"]'); pg.wait_for_selector('#dlg-f button[value="si"]', timeout=5000); pg.click('#dlg-f button[value="si"]'); pg.wait_for_timeout(600)
        ok(f'{L} X-secreto el secreto nuevo se muestra una vez', pg.locator('#conexiones .secreto').count() == 1)
        pg.click('#tabs [data-t=dia]'); pg.wait_for_timeout(400)
        ok(f'{L} X-secreto al salir de la cuenta el secreto ya no está en el DOM (ni oculto)', pg.evaluate("document.querySelectorAll('#conexiones .secreto').length") == 0 and 'demo-' not in pg.evaluate("document.querySelector('#t-cuenta').innerHTML"))
        pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos', timeout=8000); pg.evaluate("document.querySelector('#d-conexiones').open = true"); pg.wait_for_timeout(500)
        pg.click('[data-cred="emitir"]'); pg.wait_for_selector('#dlg-f button[value="si"]', timeout=5000); pg.click('#dlg-f button[value="si"]'); pg.wait_for_timeout(600)
        pg.click('#conexiones [data-cred="cerrar"]'); pg.wait_for_timeout(300)
        ok(f'{L} X-secreto «Listo, ya lo copié» quita el secreto del DOM', pg.evaluate("document.querySelectorAll('#conexiones .secreto').length") == 0)
        c.close()
        # ---------- C1, C2 (entrada, servidor simulado) ----------
        def entrada(modo, ctx_off=False):
            c = b.new_context(viewport={'width': ancho, 'height': 800}, service_workers='block'); c.add_init_script(f"localStorage.setItem('it27-idioma','{idioma}')")
            pg = c.new_page(); llamadas = []
            def srv(route):
                rq = route.request
                if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
                if '/auth/v1/otp' in rq.url:
                    llamadas.append('otp')
                    if modo == 'red': return route.abort()
                    if modo == 'limite': return route.fulfill(status=429, headers=CORS, content_type='application/json', body=json.dumps({'code': 429, 'error_code': 'over_email_send_rate_limit', 'msg': 'email rate limit exceeded'}))
                    if modo == 'boom': return route.fulfill(status=500, headers=CORS, content_type='application/json', body=json.dumps({'msg': 'boom'}))
                    return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
                if '/auth/v1/verify' in rq.url: return route.fulfill(status=403, headers=CORS, content_type='application/json', body=json.dumps({'code': 403, 'error_code': 'otp_expired', 'msg': 'Token has expired or is invalid'}))
                return route.fulfill(status=200, headers=CORS, content_type='application/json', body='[]')
            pg.route('https://*.supabase.co/**', srv)
            pg.goto(BASE + '/web/'); pg.wait_for_selector('#entrar:not([hidden])', timeout=15000); pg.wait_for_timeout(400)
            if ctx_off: c.set_offline(True); pg.wait_for_timeout(200)
            pg.fill('#correo', 'alguien@prueba.invalid'); pg.press('#correo', 'Enter'); pg.wait_for_timeout(900)
            return c, pg, pg.inner_text('#m-entrar'), llamadas
        CRUDO = r'Failed to fetch|rate limit|boom|exceeded|Token|fetch'
        c2, pg2, m, ll = entrada('red')
        ok(f'{L} C1 sin red: mensaje claro con acción, sin «Failed to fetch»', not re.search(CRUDO, m, re.I) and re.search(r'signal|señal', m), m); c2.close()
        c2, pg2, m, ll = entrada('limite')
        ok(f'{L} C1 límite de códigos: «espera unos minutos», sin texto crudo', not re.search(CRUDO, m, re.I) and re.search(r'minutes|minutos', m), m); c2.close()
        c2, pg2, m, ll = entrada('boom')
        ok(f'{L} C1 error del servidor: nunca se pega «boom»', 'boom' not in m and len(m) > 10, m); c2.close()
        c2, pg2, m, ll = entrada('ok')
        pg2.fill('#codigo input', '123456'); pg2.press('#codigo input', 'Enter'); pg2.wait_for_timeout(900); m = pg2.inner_text('#m-entrar')
        ok(f'{L} C1 código vencido o incorrecto: lo dice y manda a reenviar', re.search(r'expired|venció', m) and re.search(r'Resend|Reenviar', m) and 'Token' not in m, m); c2.close()
        c2, pg2, m, ll = entrada('ok', ctx_off=True)
        ok(f'{L} C2 sin conexión avisa antes de intentar (no se manda nada)', re.search(r'signal|señal|connection|conexión', m) and ll == [], (m, ll)); c2.close()
        ok(f'{L} sin errores de página', not errs, errs)
    # ---------- X1: la app abre sin conexión ----------
    c = b.new_context(viewport={'width': 390, 'height': 800}); c.add_init_script("localStorage['it27-idioma']='es'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(BASE + '/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=15000)
    pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => false)", timeout=15000); pg.wait_for_timeout(3500)
    pg.reload(); pg.wait_for_timeout(1500)
    c.set_offline(True)
    try:
        pg.goto(BASE + '/web/?demo', timeout=15000); pg.wait_for_timeout(2000)
        vis = pg.evaluate("!!document.querySelector('#tabs') && document.body.innerText.length > 50")
    except Exception as e: vis = str(e)
    ok('X1 con el service worker tomado, sin conexión y recargando, la app abre', vis is True, vis); c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas} comprobaciones')
if fallas: print('FALLAN:', *fallas, sep='\n - '); raise SystemExit(1)
