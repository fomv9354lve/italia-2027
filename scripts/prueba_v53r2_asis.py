# v53 ronda 2 · ASIS en pantalla: aviso de cifras sin comprobar (ASI-05) y respuesta vacía o no JSON como error (ASI-10). La petición a /agente se intercepta (ningún modelo).
# Correr SOLO: BASE=http://localhost:8895 nice -n 15 python3 scripts/prueba_v53r2_asis.py
import os, re, json, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from r9.chk import chk, fin
BASE = os.environ.get('BASE', 'http://localhost:8895')
RESP = {'estado': 200, 'tipo': 'application/json', 'cuerpo': json.dumps({'respuesta': 'OK', 'cambios': []})}
def servidor(route):
    route.fulfill(status=RESP['estado'], content_type=RESP['tipo'], headers={'access-control-allow-origin': '*'}, body=RESP['cuerpo'])
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(400)
def nuevo(b, idioma='es', url='?demo&asistente=red'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page()
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/{url}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
    return c, pg
def guardado(pg): return pg.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k])=>/it27-as|asist|hist/i.test(k)))")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---- ASI-05 con servidor interceptado ----
    c, pg = nuevo(b, 'es')
    RESP.update(estado=200, tipo='application/json', cuerpo=json.dumps({'respuesta': 'Cena a las 12:30 por 45 EUR.', 'cambios': [], 'correcciones': ['hora_fuera_del_contexto:12:30', 'monto_fuera_del_contexto:45']}))
    preguntar(pg, 'Cuanto cuesta la cena?')
    t = pg.inner_text('#as-r')
    chk('ASI-05', 'bajo la respuesta sale el aviso sobrio en español', 'No pude comprobar en tus datos: 12:30, 45 (importe). Confírmalo antes de usarlo.' in t, t)
    chk('ASI-05', 'el aviso es una nota (role=note) separada de la respuesta', pg.locator('#as-r p.as-resp').count() == 1 and pg.locator('#as-r .as-sin-comprobar[role=note]').count() == 1)
    chk('ASI-05', 'el aviso NO se guarda en el historial (ni en lo guardado ni en el visible)', 'No pude comprobar' not in guardado(pg) and 'Cena a las 12:30' in guardado(pg))
    RESP.update(cuerpo=json.dumps({'respuesta': 'Todo bien.', 'cambios': []}))
    preguntar(pg, 'Y ahora?')
    chk('ASI-05', 'sin correcciones no hay aviso (no queda el del turno anterior)', pg.locator('#as-r .as-sin-comprobar').count() == 0)
    pg.evaluate("document.querySelector('#dlg').close()"); pg.click('#h-as'); pg.wait_for_selector('#as-t')
    chk('ASI-05', 'al reabrir el panel el historial no trae el aviso', 'No pude comprobar' not in pg.inner_text('#dlg'))
    c.close()
    c, pg = nuevo(b, 'en')
    RESP.update(cuerpo=json.dumps({'respuesta': 'Dinner at 12:30, 45 EUR.', 'cambios': [], 'correcciones': ['hora_fuera_del_contexto:12:30', 'monto_fuera_del_contexto:45']}))
    preguntar(pg, 'How much is dinner?')
    t = pg.inner_text('#as-r')
    chk('ASI-05', 'en inglés', 'I could not check this in your data: 12:30, 45 (amount). Confirm it before using it.' in t, t)
    c.close()
    # ---- ASI-05 en la demo (sin servidor): la pregunta con «12:30» lo prueba ----
    c, pg = nuevo(b, 'es', '?demo&asistente=1')
    preguntar(pg, 'Prueba el aviso: cena a las 12:30')
    t = pg.inner_text('#as-r')
    chk('ASI-05', 'la demo muestra el aviso cuando la pregunta lleva 12:30', 'No pude comprobar en tus datos: 12:30, 45 (importe)' in t, t)
    preguntar(pg, 'Una pregunta normal')
    chk('ASI-05', 'la demo sin 12:30 no lo muestra', pg.locator('#as-r .as-sin-comprobar').count() == 0)
    c.close()
    # ---- ASI-10: vacía o no JSON = error con Reintentar, la pregunta vuelve al campo y nada entra al historial ----
    for nombre, estado, tipo, cuerpo in [('cuerpo vacío', 200, 'application/json', ''), ('no es JSON', 200, 'text/html', '<html>gateway</html>'), ('JSON sin texto', 200, 'application/json', json.dumps({'respuesta': '', 'cambios': []})), ('JSON sin campo respuesta', 200, 'application/json', json.dumps({'cambios': []}))]:
        c, pg = nuevo(b, 'es'); antes = guardado(pg)
        RESP.update(estado=estado, tipo=tipo, cuerpo=cuerpo)
        preguntar(pg, 'Pregunta que falla')
        chk('ASI-10', f'{nombre}: sale «Reintentar» y el mensaje de error', pg.locator('#as-reint').count() == 1 and 'Ahorita no puedo responder' in pg.inner_text('#as-r'), pg.inner_text('#as-r'))
        chk('ASI-10', f'{nombre}: la pregunta vuelve al campo', pg.input_value('#as-t') == 'Pregunta que falla', pg.input_value('#as-t'))
        chk('ASI-10', f'{nombre}: no se guarda en el historial', guardado(pg) == antes and 'Pregunta que falla' not in guardado(pg), guardado(pg)[:200])
        RESP.update(estado=200, tipo='application/json', cuerpo=json.dumps({'respuesta': 'Ahora sí.', 'cambios': []}))
        pg.click('#as-reint'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(400)
        chk('ASI-10', f'{nombre}: «Reintentar» manda la misma pregunta y ahora sí contesta', 'Ahora sí.' in pg.inner_text('#as-r') and 'Pregunta que falla' in guardado(pg))
        c.close()
    b.close()
fin()
