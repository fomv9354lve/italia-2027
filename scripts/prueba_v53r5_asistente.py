# v53 · «que conteste siempre»: una falla del asistente no esconde su botón y enseña el plan del día, dicho como plan. Correr SOLO: BASE=http://localhost:8461 python3 scripts/prueba_v53r5_asistente.py
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from r9.chk import chk, fin
BASE = os.environ.get('BASE', 'http://localhost:8461')
CASOS = {'apagado': (200, '{"disponible":false,"motivo":"sin_credito"}'), '502': (502, '{"error":"modelo 529"}'), '429': (429, '{"error":"Too many requests"}'), 'vacía': (200, '{}'), 'no JSON': (200, 'xx'), 'sin red': (0, '')}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for k, (nombre, (estado, cuerpo)) in enumerate(CASOS.items()):
            D = 4 if nombre == 'vacía' else 3 # el 3 tiene actividades en la demo; el 4 está vacío
            c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
            c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-asistente']=JSON.stringify({{t:Date.now()}})")
            pg = c.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
            CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
            def srv(r):
                if 'agente/chat' not in r.request.url: return r.abort()
                if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers=CORS)
                return r.abort() if not estado else r.fulfill(status=estado, headers=CORS, content_type='application/json', body=cuerpo)
            pg.route(re.compile(r'https://(?!localhost).*'), srv)
            pg.goto(f'{BASE}/web/?demo&asistente=red'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
            pg.evaluate("document.querySelector('#dias [data-d=\"%d\"]').click()" % D); pg.wait_for_timeout(300)
            vis = "[...document.querySelectorAll('#asistente, #h-as')].some(e => e.offsetParent)"
            chk('AS1', f'{idioma} {nombre}: el botón está aunque antes haya fallado', pg.evaluate(vis))
            pg.evaluate("[...document.querySelectorAll('#asistente, #h-as')].find(e => e.offsetParent).click()"); pg.fill('#as-t', 'hola'); pg.click('#as-ir'); pg.wait_for_selector('.as-local', timeout=8000)
            t = pg.inner_text('.as-local'); plan = pg.evaluate("window.__it27.E.plan.filter(p => p.d === %d && !p.borrado && !p.cancelada).length" % D)
            chk('AS2', f'{idioma} {nombre}: dice que no contestó y enseña el plan de ese día', re.search('no contestó|didn.t answer', t) and (pg.locator('.as-local li').count() >= plan > 0 if D == 3 else plan == 0 and re.search('No hay nada|Nothing written', t)), t[:200])
            chk('AS3', f'{idioma} {nombre}: la pregunta vuelve al campo, el diálogo sigue y no hay errores', pg.input_value('#as-t') == 'hola' and not er, er[:1])
            chk('AS4', f'{idioma} {nombre}: sin desborde y el botón sigue al cerrar', not pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); chk('AS4', f'{idioma} {nombre}: botón a la vista', pg.evaluate(vis))
            if idioma == 'es' and nombre == '502': pg.evaluate("[...document.querySelectorAll('#asistente, #h-as')].find(e => e.offsetParent).click()"); pg.fill('#as-t', 'hola'); pg.click('#as-ir'); pg.wait_for_selector('.as-local'); pg.screenshot(path='/tmp/as.png')
            if nombre == '502': # R6-1: lo que es de una sola persona lleva su nombre
                solo = pg.evaluate("window.__it27.E.plan.filter(p => p.d === 3 && !p.borrado && !p.cancelada && p.quien && p.quien !== 'ambos').length")
                pg.evaluate("[...document.querySelectorAll('#asistente, #h-as')].find(e => e.offsetParent)?.click()"); pg.fill('#as-t', 'x'); pg.click('#as-ir'); pg.wait_for_selector('.as-local')
                n = pg.evaluate("[...document.querySelectorAll('.as-local li')].filter(l => /\\((Teo|Mia)\\)$/.test(l.textContent.trim())).length")
                chk('AS5', f'{idioma}: cada cosa de una sola persona dice de quién es', solo > 0 and n == solo, f'{n} de {solo}')
            c.close()
    b.close()
fin()
