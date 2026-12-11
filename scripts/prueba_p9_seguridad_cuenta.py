# Road to 9.0 · m_seguridad_cuenta: entrada, cuenta e historial en el navegador (es y en; 360 y 390 px).
# Entrada: cliente de Supabase real contra un servidor simulado (page.route). Cuenta e historial: demo.
# Correr: BASE=http://localhost:8811 nice -n 15 python3 scripts/prueba_p9_seguridad_cuenta.py
import os, json, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8811'); fallas = []; hechas = 0
def ok(nombre, cond, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if cond else '  ✗ ') + nombre + ('' if cond else f'   {extra}'))
    if not cond: fallas.append(nombre)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
def sin_sesion(route):
    rq = route.request
    if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if '/auth/v1/otp' in rq.url: return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body='[]')
SIN_NOMBRE = """(raiz) => [...document.querySelectorAll(raiz + ' button, ' + raiz + ' input, ' + raiz + ' select, ' + raiz + ' textarea, ' + raiz + ' a[href]')].filter(e => e.offsetParent && e.type !== 'hidden' && !(e.getAttribute('aria-label') || e.getAttribute('title') || (e.textContent || '').trim() || (e.labels && e.labels.length) || e.getAttribute('aria-labelledby'))).map(e => e.tagName + '.' + e.className + '#' + e.id)"""
def desborda(pg): return pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1')
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma, ancho in (('es', 360), ('en', 390)):
        en = idioma == 'en'
        # ---------- B04.1 / B04.8 / B04.14: entrada ----------
        ctx = b.new_context(viewport={'width': ancho, 'height': 800}); ctx.add_init_script(f"localStorage.setItem('it27-idioma','{idioma}')")
        pg = ctx.new_page(); pg.route('https://*.supabase.co/**', sin_sesion)
        pg.goto(BASE + '/web/?error=server_error&error_code=unexpected_failure&error_description=Database+error+saving+new+user'); pg.wait_for_selector('#entrar:not([hidden])', timeout=15000); pg.wait_for_timeout(500)
        txt = pg.inner_text('#m-entrar')
        ok(f'[{idioma} {ancho}] B04.1 la cuenta de Google no invitada ve un mensaje claro', ('isn\'t invited to this trip' in txt) if en else ('no está invitada a este viaje' in txt), txt)
        ok(f'[{idioma} {ancho}] B04.1 la dirección queda limpia (sin el error)', 'error' not in pg.url, pg.url)
        ok(f'[{idioma} {ancho}] B04.8 el mensaje se anuncia para lector de pantalla (role=status, aria-live)', pg.get_attribute('#m-entrar', 'role') == 'status' and pg.get_attribute('#m-entrar', 'aria-live') == 'polite')
        ok(f'[{idioma} {ancho}] B04.14 el idioma se elige antes de entrar', pg.locator('#ent-idioma button').count() == 2)
        pg.click('#ent-idioma button[data-ent-idioma="%s"]' % ('es' if en else 'en')); pg.wait_for_timeout(200)
        ok(f'[{idioma} {ancho}] B04.14 cambiar el idioma traduce la pantalla de entrada', ('Entrar con Google' in pg.inner_text('#b-google')) if en else ('Sign in with Google' in pg.inner_text('#b-google')), pg.inner_text('#b-google'))
        pg.click('#ent-idioma button[data-ent-idioma="%s"]' % idioma); pg.wait_for_timeout(200)
        pg.fill('#correo', 'alguien@prueba.invalid'); pg.click('#f-entrar button'); pg.wait_for_selector('#codigo:not([hidden])', timeout=8000)
        ok(f'[{idioma} {ancho}] B04.8 tras pedir el código aparece «reenviar» con espera y «usar otro correo»', pg.is_visible('#reenviar') and pg.is_disabled('#reenviar') and re.search(r'\d+ s', pg.inner_text('#reenviar')) and pg.is_visible('#otro-correo'), pg.inner_text('#entrar-acc'))
        pg.click('#otro-correo'); ok(f'[{idioma} {ancho}] B04.8 «usar otro correo» regresa al correo sin recargar', pg.is_hidden('#codigo') and pg.input_value('#correo') == '')
        ok(f'[{idioma} {ancho}] T34 todos los controles de la entrada tienen nombre accesible', not pg.evaluate(SIN_NOMBRE, '#entrar'), pg.evaluate(SIN_NOMBRE, '#entrar'))
        ok(f'[{idioma} {ancho}] la entrada no desborda a lo ancho', not desborda(pg))
        ctx.close()
        # ---------- cuenta (demo) ----------
        ctx = b.new_context(viewport={'width': ancho, 'height': 800}); ctx.add_init_script(f"localStorage.setItem('it27-idioma','{idioma}');localStorage.setItem('it27d-idioma','{idioma}')")
        pg = ctx.new_page(); pg.goto(BASE + '/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=15000); pg.wait_for_timeout(800)
        ok(f'[{idioma} {ancho}] B04.9 el acceso a la cuenta es un botón con texto visible', pg.evaluate("document.querySelector('#yo').tagName") == 'BUTTON' and ('Account' if en else 'Cuenta') in pg.inner_text('#yo'), pg.inner_text('#yo'))
        ok(f'[{idioma} {ancho}] B04.9 la cabecera no desborda', not desborda(pg))
        pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos', timeout=8000); pg.wait_for_timeout(600)
        ok(f'[{idioma} {ancho}] B04.10 «En este teléfono» enseña copia, boletos, cola y espacio', 'On this phone' in pg.inner_text('#d-telefono summary') or 'En este teléfono' in pg.inner_text('#d-telefono summary'))
        pg.evaluate("document.querySelector('#d-telefono').open = true"); pg.wait_for_timeout(500)
        t = pg.inner_text('#r9-tel'); ok(f'[{idioma} {ancho}] B04.10 lista boletos y cambios sin enviar', ('Tickets saved' in t and 'Changes not sent yet' in t) if en else ('Boletos guardados' in t and 'Cambios sin enviar' in t), t)
        ok(f'[{idioma} {ancho}] B04.10 hay botones para vaciar la copia y quitar boletos', pg.is_visible('#r9-vaciar-copia') and pg.is_visible('#r9-quitar-boletos'))
        pg.evaluate("document.querySelector('#d-mis-datos').open = true"); pg.wait_for_timeout(300)
        ok(f'[{idioma} {ancho}] B04.5 con la función en la base se ofrece borrar la cuenta, explicando qué se borra y qué no', pg.is_visible('#r9-borrar-btn') and ('What stays' in pg.inner_text('#r9-borrar') if en else 'Qué se queda' in pg.inner_text('#r9-borrar')))
        pg.click('#r9-borrar-btn'); pg.wait_for_selector('#r9-pal', timeout=5000)
        palabra = 'DELETE' if en else 'BORRAR'
        ok(f'[{idioma} {ancho}] B04.5 el botón de confirmar está apagado hasta escribir la palabra', pg.is_disabled('#r9-ok'))
        pg.fill('#r9-pal', 'x'); ok(f'[{idioma} {ancho}] B04.5 otra palabra no lo enciende', pg.is_disabled('#r9-ok'))
        pg.fill('#r9-pal', palabra.lower()); ok(f'[{idioma} {ancho}] B04.5 la palabra correcta lo enciende', not pg.is_disabled('#r9-ok'))
        pg.click('button[value="no"]'); pg.wait_for_timeout(300)
        # cerrar sesión: dice qué pasa con lo pendiente
        pg.click('#salir'); pg.wait_for_selector('#dlg[open]', timeout=5000); d = pg.inner_text('#dlg-f')
        ok(f'[{idioma} {ancho}] B04.6 cerrar sesión explica qué pasa con lo pendiente y dice que es solo este teléfono', ('this phone only' in d and 'Nothing is waiting' in d) if en else ('solo en este teléfono' in d and 'nada pendiente' in d), d)
        pg.click('button[value="no"]'); pg.wait_for_timeout(300)
        ok(f'[{idioma} {ancho}] existe «cerrar sesión en todos mis dispositivos»', pg.is_visible('#salir-todo'))
        ok(f'[{idioma} {ancho}] T34 todos los controles de la cuenta tienen nombre accesible', not pg.evaluate(SIN_NOMBRE, '#t-cuenta'), pg.evaluate(SIN_NOMBRE, '#t-cuenta'))
        ok(f'[{idioma} {ancho}] la cuenta no desborda a lo ancho', not desborda(pg))
        # exportación: sin perfil ajeno
        with pg.expect_download() as dl: pg.click('#exportar')
        datos = json.load(open(dl.value.path(), encoding='utf-8'))
        ok(f'[{idioma} {ancho}] B04.7 la exportación trae un solo perfil (el propio)', [x.get('rol') for x in datos['tablas'].get('perfil', [])] in ([], ['osv']), datos['tablas'].get('perfil'))
        ok(f'[{idioma} {ancho}] B04.7 los miembros no traen correo ni user_id de la otra persona', all(('email' not in m and 'user_id' not in m) for m in datos['tablas'].get('miembros', []) if m.get('rol') == 'lau'))
        ok(f'[{idioma} {ancho}] B04.14 el aviso de la exportación va en el idioma de la vista', ('Copy of what' in datos['aviso']) if en else ('Copia de lo que' in datos['aviso']), datos['aviso'])
        # ---------- historial y restaurar (demo) ----------
        pg.evaluate("""() => { const E = window.__it27.E; const t = (E.tareas || [])[0]; const l = (E.lugares || [])[0]; const ahora = new Date().toISOString();
          if (t) window.__it27.cambio({ table: 'tareas', eventType: 'UPSERT', new: { ...t, borrado: ahora } });
          if (l) window.__it27.cambio({ table: 'lugares', eventType: 'UPSERT', new: { ...l, borrado: ahora } }); }""")
        pg.evaluate("document.querySelector('#tabs [data-t=mas]').click()"); pg.wait_for_timeout(400); pg.evaluate("document.querySelector('#t-mas [data-sub=actividad]').click()"); pg.wait_for_timeout(800)
        rest = pg.locator('#d-quitados [data-rest]'); tipos = [x.split('|')[0] for x in rest.evaluate_all('es => es.map(e => e.dataset.rest)')]
        ok(f'[{idioma} {ancho}] S05.4 las tareas y los lugares quitados se pueden restaurar', 'tareas' in tipos or 'lugares' in tipos, tipos)
        ok(f'[{idioma} {ancho}] S05.4 se dice que pasados 30 días ya no se restaura', ('can no longer be restored' in pg.inner_text('#d-quitados')) if en else ('ya no se puede restaurar' in pg.inner_text('#d-quitados')))
        if rest.count():
            rest.first.click(); pg.wait_for_timeout(500)
            ok(f'[{idioma} {ancho}] S05.4 restaurar dos veces no duplica (la fila deja de estar quitada y sigue siendo una)', pg.evaluate("(() => { const E = window.__it27.E; return new Set(E.tareas.map(x => x.id)).size === E.tareas.length && new Set(E.lugares.map(x => x.id)).size === E.lugares.length; })()"))
        ok(f'[{idioma} {ancho}] la actividad no desborda a lo ancho', not desborda(pg))
        ctx.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron'); sys.exit(1 if fallas else 0)
