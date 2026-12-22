# Seis defectos de una revisión externa, reproducidos con botones: búsqueda con resultados viejos (principal y de hoteles),
# «Reservar» que abría Maps, avisos de «guardado» sin confirmar, «Agregado al plan» con el servidor rechazando,
# importes inválidos en pagos y «no estás en la lista» ante un fallo del servidor.
# Demo (1, 2, 5) y servidor simulado con page.route (3, 4, 6), sin red. Correr: python3 scripts/prueba_defectos_revision.py
# (BASE=http://127.0.0.1:8728 por omisión; servidor en la raíz del proyecto).
import os, re, sys, json, time, copy
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://127.0.0.1:8728'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
REF = 'iocoxsgjfnqkmfogwadz'
SESION = lambda email: {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 36000, 'user': {'id': 'u1', 'email': email, 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
TABLAS = {
    'miembros': [{'email': 'osv@x.com', 'rol': 'osv', 'nombre': 'Teo', 'user_id': 'u1', 'creado': '2026-12-01'}, {'email': 'lau@x.com', 'rol': 'lau', 'nombre': 'Mia', 'user_id': 'u2', 'creado': '2026-12-01'}],
    'plan': [], 'slots': [], 'candidatas': [], 'lugares': [], 'votos': [], 'votos_enviados': [], 'pagos': [], 'tareas': [], 'perfil': [],
    'viaje': [{'id': 1, 'inicio': '2029-09-03', 'fin': '2029-09-18', 'tramos': [['Roma', 3], ['Nápoles', 3], ['Siena', 1], ['San Gimignano', 1, 'Siena'], ['Venecia', 8]]}],
}
LUG = {'buscar': [{'place_id': 'g1', 'nombre': 'Lugar Uno', 'secundario': 'Calle 1'}],
       'ficha': {'id': 'g:g1', 'nombre': 'Lugar Uno', 'direccion': 'Calle 1, Roma', 'lat': 41.9, 'lng': 12.5, 'web': None, 'maps_url': None, 'horario': {d: [['00:00', '24:00']] for d in ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab']}}}
class Servidor:
    def __init__(s, email='osv@x.com'):
        s.modo = 'ok'; s.email = email; s.datos = copy.deepcopy(TABLAS); s.vincular = (200, 'null'); s.rechaza_plan = False
    def manejar(s, route):
        rq = route.request; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
        if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
        js = lambda st, o: route.fulfill(status=st, headers=cors, content_type='application/json', body=json.dumps(o) if not isinstance(o, str) else o)
        if '/functions/v1/lugares/' in rq.url:  # la búsqueda y la ficha no pasan por la cola: con 'caida' solo cae lo que se escribe
            return js(200, LUG[rq.url.rsplit('/', 1)[1]])
        if '/functions/v1/agente/chat' in rq.url:
            return js(200, {'respuesta': 'Listo.', 'cambios': [{'tabla': 'plan', 'd': 3, 'h': '12:00', 'txt': 'Cena de prueba', 'quien': 'ambos'}]})
        if s.modo == 'caida' and '/rest/v1/' in rq.url and rq.method != 'GET': return route.abort('connectionfailed')
        if '/auth/v1/token' in rq.url: return js(400, {'error': 'invalid_grant'})
        if '/rpc/vincular_miembro' in rq.url: return js(*s.vincular)
        if '/rpc/' in rq.url: return js(200, [])
        m = re.search(r'/rest/v1/([a-z_]+)', rq.url)
        if not m: return js(404, {})
        t = m.group(1)
        if rq.method == 'GET':
            filas = s.datos.get(t, [])
            if t == 'miembros': filas = [f for f in filas if f['email'] == s.email]
            return js(200, filas)
        if t == 'plan' and s.rechaza_plan: return js(400, {'code': '23514', 'message': 'cambio rechazado por el servidor'})
        if rq.post_data:
            filas = json.loads(rq.post_data); filas = filas if isinstance(filas, list) else [filas]
            s.datos.setdefault(t, []).extend(filas)
        return route.fulfill(status=201 if rq.method == 'POST' else 204, headers=cors, body='')
def contexto(b, srv, email='osv@x.com'):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block')
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';"
                      f"if (!localStorage['sb-{REF}-auth-token']) localStorage['sb-{REF}-auth-token'] = JSON.stringify({json.dumps(SESION(email))});")
    c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), srv.manejar)
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    c.route(re.compile(r'wss://.*'), lambda r: r.abort())
    return c
def demo(b):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block')
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1500)
    return c, pg, errs
def abrir(c, esperar=1800):
    pg = c.new_page(); pg.goto(f'{BASE}/web/'); pg.wait_for_timeout(esperar); return pg
def tab(pg, t):
    pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(300)
    # v53 (PEND-05, ENTREGA_V53_MOTOR): «Lo primero» es la cabeza de la lista ordenada (en la demo, ETIAS), así que los hoteles quedan en el grupo plegado «Hotels: N cities»: se abre el grupo como lo haría la persona (un toque) y los botones se exigen igual de visibles
    if t == 'falta': pg.evaluate("document.querySelectorAll('#t-falta details.hotel-grupo').forEach(d => d.open = true)"); pg.wait_for_timeout(150)
def toast(pg): return pg.inner_text('#toast') if pg.locator('#toast').is_visible() else ''

with sync_playwright() as p:
    b = p.chromium.launch()

    print('1. Búsqueda: al cambiar el texto, los resultados viejos dejan de ser tocables')
    c, pg, errs = demo(b)
    pg.fill('#q-hj', 'roscioli'); pg.wait_for_timeout(600)
    ok('«roscioli» muestra su resultado', pg.locator('#res-hj [data-res]').count() == 1 and 'Roscioli' in pg.inner_text('#res-hj'))
    pg.fill('#q-hj', 'giolitti')  # sin esperar el retardo: el resultado de Roscioli ya no debe estar
    ok('al instante de cambiar el texto no queda ningún resultado tocable', pg.locator('#res-hj [data-res]').count() == 0, pg.inner_text('#res-hj'))
    pg.wait_for_timeout(600); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(300)
    ok('tras la consulta nueva el toque abre Giolitti, no Roscioli', 'Giolitti' in pg.inner_text('#hoja') and 'Roscioli' not in pg.inner_text('#hoja'), pg.inner_text('#hoja')[:80])
    ok('sin errores de JavaScript', not errs, errs); c.close()
    # Hoteles (misma forma con retardo): se prueba desde la alerta «Falta hotel»
    c, pg, errs = demo(b); tab(pg, 'falta'); pg.locator('.acc-hotel:visible').first.locator('[data-a=hotel]').click(); pg.wait_for_timeout(500)
    pg.locator('#bh-q').fill('hotel'); pg.wait_for_timeout(700); n1 = pg.locator('#bh-res [data-i]').count()
    pg.fill('#bh-q', 'zzzz'); vivos = pg.locator('#bh-res [data-i]').count()
    ok('hoteles: había resultados y, al cambiar el texto, ya no queda ninguno tocable', n1 >= 1 and vivos == 0, (n1, vivos)); c.close()

    print('2. Ficha sin enlace de reserva: el botón no dice «Book» y el aviso dice la verdad')
    c, pg, errs = demo(b)
    pg.click('.libre-fila.osv .hj-mas') if False else None
    hallado = None
    for d in (3, 4, 5):
        pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(300)
        for i in range(pg.locator('[data-ficha]').count()):
            pg.locator('[data-ficha]').nth(i).click(); pg.wait_for_timeout(250)
            if pg.locator('#hoja [data-hj="reservar"]').count() and 'google.com/maps' in (pg.locator('#hoja [data-hj="reservar"]').get_attribute('href') or ''): hallado = (d, i); break
            pg.click('#hoja [data-hj="cerrar"]'); pg.wait_for_timeout(150)
        if hallado: break
    ok('hay una ficha del plan sin enlace de reserva (destino Maps)', hallado is not None)
    if hallado:
        ok('el botón dice «Open in Maps», no «Book»', pg.locator('#hoja [data-hj="reservar"]').inner_text().strip() == 'Open in Maps', pg.locator('#hoja [data-hj="reservar"]').inner_text())
        pg.locator('#hoja [data-hj="reservar"]').dispatch_event('click'); pg.wait_for_timeout(300)
        ok('sin enlace de reserva no pregunta «Did you book?» (LED-244) y ofrece «I already booked it»', 'Did you book' not in pg.inner_text('#hoja') and pg.locator('#hoja [data-hj="siR"]').count() == 1, pg.inner_text('#hoja')[:300])
    c.close()
    c, pg, errs = demo(b); pg.fill('#q-hj', 'giol'); pg.wait_for_timeout(600); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(300)
    ok('con enlace de reserva (sitio del lugar) el botón sigue diciendo «Book»', pg.locator('#hoja [data-hj="reservar"]').inner_text().strip() == 'Book'); c.close()

    print('3. Proponer sin señal: «Pendiente», no «Lo verá en el hilo»')
    srv = Servidor(); c = contexto(b, srv); pg = abrir(c)
    pg.fill('#q-hj', 'lugar'); pg.wait_for_timeout(700); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(500)
    srv.modo = 'caida'; pg.click('#hoja [data-hj="proponer"]'); pg.wait_for_timeout(5200)
    t = toast(pg); ok('el aviso dice «Pending to send», no «Suggested»', 'Pending to send' in t and 'Suggested' not in t, t)
    ok('la cola dice «Pending (1)»', 'Pending (1)' in pg.inner_text('#pendientes'), pg.inner_text('#pendientes'))
    pg.close(); c.close()
    srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.fill('#q-hj', 'lugar'); pg.wait_for_timeout(700); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(500)
    pg.click('#hoja [data-hj="proponer"]'); pg.wait_for_timeout(1500); t = toast(pg)
    ok('con servidor sano sí dice «Suggested to …»', re.search(r'Suggested to \w', t) is not None, t); pg.close(); c.close()
    srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.fill('#q-hj', 'lugar'); pg.wait_for_timeout(700); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(500)
    srv.modo = 'caida'; pg.click('#hoja [data-hj="siR"]'); pg.wait_for_timeout(5200); t = toast(pg)
    ok('«Marcado como reservado» sin señal dice «Pending to send»', 'Pending to send' in t and 'Marked as booked' not in t, t); pg.close(); c.close()

    print('4. Asistente: «Agregado al plan» solo cuando se guardó')
    srv = Servidor(); srv.rechaza_plan = True; c = contexto(b, srv); pg = abrir(c)
    pg.evaluate("document.querySelector('#h-as').click()"); pg.wait_for_timeout(300)
    pg.fill('#as-t', 'cena'); pg.click('#as-ir'); pg.wait_for_selector('#as-ok'); pg.click('#as-ok'); pg.wait_for_timeout(5000); t = toast(pg) + ' | ' + (pg.inner_text('#dlg') if pg.evaluate("document.querySelector('#dlg').open") else '')  # ola 1 (A03): con rechazos el panel sigue abierto y dice cuáles fallaron
    ok('con el servidor rechazando, el aviso o el panel dicen «Rejected: 1» y nada dice «Added to the plan» ni «Saved to the plan»', 'Rejected: 1' in t and 'Added to the plan' not in t and 'Saved to the plan' not in t, t)
    pg.close(); c.close()
    srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.evaluate("document.querySelector('#h-as').click()"); pg.wait_for_timeout(300)
    pg.fill('#as-t', 'cena'); pg.click('#as-ir'); pg.wait_for_selector('#as-ok'); srv.modo = 'caida'; pg.click('#as-ok'); pg.wait_for_timeout(5200); t = toast(pg)
    ok('sin señal el aviso dice «Pending to send: 1»', 'Pending to send: 1' in t, t); pg.close(); c.close()
    srv = Servidor(); c = contexto(b, srv); pg = abrir(c); pg.evaluate("document.querySelector('#h-as').click()"); pg.wait_for_timeout(300)
    pg.fill('#as-t', 'cena'); pg.click('#as-ir'); pg.wait_for_selector('#as-ok'); pg.click('#as-ok'); pg.wait_for_timeout(2500); t = toast(pg)
    ok('con servidor sano el aviso dice «Saved to the plan: 1»', 'Saved to the plan: 1' in t, t); pg.close(); c.close()

    print('5. Pago manual: el importe se valida al capturar y al guardar')
    c, pg, errs = demo(b); tab(pg, 'gastos'); n0 = pg.locator('#t-gastos .pago').count()
    for valor in ('0', '-25', '1000000000'):
        pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', valor); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(400)
        msg = pg.evaluate("document.querySelector('#dlg-f [name=monto]')?.validationMessage || ''")
        ok(f'importe {valor}: no se guarda, el diálogo sigue abierto y el campo explica por qué', pg.locator('#t-gastos .pago').count() == n0 and pg.evaluate("document.querySelector('#dlg').open") and msg != '', (pg.locator('#t-gastos .pago').count(), msg))
        # j_dinero S02.5: el mensaje ahora manda al botón «Reembolso» del pago en vez de decir que los reembolsos no se registran
        if valor == '-25': ok('un importe negativo dice cómo devolver dinero (botón Reembolso del pago)', 'use Refund on the payment' in msg, msg)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', '100000'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(700)
    ok('el tope (100 000) sí se acepta y 12.5 también', pg.locator('#t-gastos .pago').count() == n0 + 1)
    pg.click('#n-pago'); pg.evaluate("document.querySelector('#dlg-f [name=monto]').value = '-5'; document.querySelector('#dlg-f [name=monto]').setCustomValidity('')")
    pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(500)
    ok('aun sin la validación del campo, al guardar se rechaza (no entra un pago negativo)', pg.locator('#t-gastos .pago').count() == n0 + 1)
    ok('sin errores de JavaScript', not errs, errs); c.close()

    print('6. Acceso: «no estás en la lista» solo si el servidor lo confirma')
    # s_vuelta3b (C5): el texto ahora es «isn't on this trip's list. Ask the person who organizes…»; los tres «isn't on the list» de este bloque se actualizaron
    for nombre, voz, esperado in (
        ('error 400 desconocido', (400, {'code': 'XX000', 'message': 'boom'}), 'check your access'),
        ('error 403 sin motivo', (403, {'message': 'forbidden'}), 'check your access'),
        ('el servidor dice «no es miembro»', (400, {'code': '42501', 'message': 'Este correo no es miembro'}), "isn't on this trip's list")):
        srv = Servidor(); srv.vincular = (voz[0], voz[1]); srv.datos['miembros'] = [] if esperado.startswith('check') else srv.datos['miembros']
        c = contexto(b, srv); pg = abrir(c, 2500); t = pg.inner_text('#entrar')
        ok(f'{nombre}: «{esperado}»', esperado in t and pg.locator('#app').is_hidden() and (esperado.startswith('check') == ("isn't on this trip's list" not in t)), t[-160:]); pg.close(); c.close()
    srv = Servidor(); srv.vincular = (500, {'message': 'caída'}); srv.datos['miembros'] = []
    c = contexto(b, srv); pg = abrir(c, 2500); t = pg.inner_text('#entrar')
    ok('vincular con 500 y lectura vacía (cuenta registrada): no dice «no estás en la lista», dice que el servidor no contesta', "isn't on this trip's list" not in t and 'server is not answering' in t, t[-160:]); pg.close(); c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron')
sys.exit(1 if fallas else 0)
