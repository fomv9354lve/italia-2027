# v53 ronda 4b · tarjetas de MOVER y QUITAR del asistente en pantalla. La petición a /agente/chat se intercepta (ningún modelo).
# Parte 1: demo (?demo&asistente=red). Parte 2: app con sesión contra el Supabase FALSO de prueba_v53_sync.py (cola sin conexión y protección de versión).
# Correr SOLO: BASE=http://localhost:8462 nice -n 15 python3 scripts/prueba_v53r4_mover.py
import os, re, json, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from r9.chk import chk, fin
BASE = os.environ.get('BASE', 'http://localhost:8462')
os.environ['BASE'] = BASE
from prueba_v53_sync import Servidor, contexto, abrir, sin_red, cola_idb, esperar_js

RESP = {'cuerpo': json.dumps({'respuesta': 'OK', 'cambios': []})}; PEDIDOS = []
def servidor(route):
    PEDIDOS.append(route.request.post_data or '')
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body=RESP['cuerpo'])
def mov(id, d, h, ad, ah, txt, quien='ambos', dur=90, editado=None, accion='mover'):
    q = accion == 'quitar'
    return {'accion': accion, 'tabla': 'plan', 'id': id, 'ref': 'A1', 'd': None if q else d, 'h': None if q else h, 'quien': quien, 'txt': txt,
            'antes': {'d': ad, 'h': ah, 'quien': quien, 'txt': txt, 'dur_min': dur, 'editado': editado}}
def responde(respuesta, cambios): RESP['cuerpo'] = json.dumps({'respuesta': respuesta, 'cambios': cambios})
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(500)
def nuevo(b, idioma='es'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
    return c, pg
fila = lambda pg, id: pg.evaluate(f"(() => {{ const p = window.__it27.E.plan.find(x => x.id === '{id}'); return p ? {{ d: p.d, h: p.h, borrado: p.borrado || null }} : null; }})()")
tarjetas = lambda pg: pg.locator('#as-r [data-mov]')
def toque(pg, i):
    pg.click(f'#as-r [data-mov="{i}"] [data-mov-ok]'); pg.wait_for_timeout(700)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ================= Parte 1: demo =================
    # v54: el mercado (90 min) a las 11:30 termina a las 13:00, justo cuando empieza Centrale Montemartini: con el camino no se llega y no se deja aplicar.
    c, pg = nuevo(b, 'es'); responde('Te propongo moverlo.', [mov('p7', 6, '11:30', 6, '10:00', 'Mercado de Testaccio')]); preguntar(pg, 'Mueve el mercado a las 11:30'); t0 = pg.inner_text('#as-r [data-mov="0"]')
    chk('R4B-UI', 'si con el camino no se llega a lo siguiente, «Mover» sale apagado y dice por qué', pg.locator('#as-r [data-mov="0"] [data-mov-ok][disabled]').count() == 1 and 'de camino no se llega a Centrale Montemartini' in t0 and fila(pg, 'p7')['h'] == '10:00', t0); c.close()
    c, pg = nuevo(b, 'es')
    responde('Te propongo mover el mercado y quitar el café. Toca cada tarjeta.', [mov('p7', 6, '11:00', 6, '10:00', 'Mercado de Testaccio'), mov('p10', None, None, 6, '16:30', 'Café en Piazza Navona', dur=60, accion='quitar')])
    preguntar(pg, 'Mueve el mercado a las 11:00 y quita el café del día 6')
    cuerpo = json.loads(PEDIDOS[-1] or '{}')
    chk('R4B-UI', 'la app declara que sabe mostrar mover y quitar (capacidades)', cuerpo.get('capacidades') == ['mover_quitar_v1'], cuerpo.get('capacidades'))
    chk('R4B-UI', 'salen dos tarjetas, una por actividad, y ningún botón de aplicar todo', tarjetas(pg).count() == 2 and pg.locator('#as-ok').count() == 0, pg.inner_text('#as-r')[:400])
    t0, t1 = pg.inner_text('#as-r [data-mov="0"]'), pg.inner_text('#as-r [data-mov="1"]')
    chk('R4B-UI', 'la tarjeta de mover dice antes → después con día y hora, y quién va', 'Mover: Mercado de Testaccio' in t0 and re.search(r'Antes: .*6.* · 10:00 → Después: .*6.* · 11:00', t0) is not None and 'Quién: Los dos' in t0 and 'Lo pide:' in t0, t0)
    chk('R4B-UI', 'la tarjeta de quitar dice que sale del plan y se puede regresar desde «Quitados»', 'Quitar del plan: Café en Piazza Navona' in t1 and 'fuera del plan (se puede regresar desde «Quitados»)' in t1, t1)
    chk('R4B-UI', 'botones en español: «Mover» y «Quitar del plan» (el de quitar marcado como peligro)', pg.inner_text('#as-r [data-mov="0"] [data-mov-ok]') == 'Mover' and pg.inner_text('#as-r [data-mov="1"] [data-mov-ok]') == 'Quitar del plan' and pg.locator('#as-r [data-mov="1"] [data-mov-ok].peligro').count() == 1)
    chk('R4B-UI', 'la respuesta no afirma que ya se movió nada', not re.search(r'\b(mov[ií]|quit[eé]|listo)\b', pg.inner_text('#as-r p.as-resp').lower()), pg.inner_text('#as-r p.as-resp'))
    chk('R4B-UI', 'nada se aplica solo: las filas siguen igual antes de tocar', fila(pg, 'p7') == {'d': 6, 'h': '10:00', 'borrado': None} and fila(pg, 'p10')['borrado'] is None)
    toque(pg, 0)
    chk('R4B-UI', '«Mover» cambia solo esa actividad y deja la otra tarjeta pendiente', fila(pg, 'p7')['h'] == '11:00' and fila(pg, 'p10')['borrado'] is None and pg.locator('#as-r [data-mov="1"] [data-mov-ok]').count() == 1 and pg.locator('#dlg[open]').count() == 1, fila(pg, 'p7'))
    tt = pg.inner_text('#toast')
    chk('R4B-UI', 'el aviso dice a dónde pasó y trae «Deshacer»', 'Pasó al' in tt and '11:00' in tt and pg.locator('#toast [data-t="deshacer"]').count() == 1, tt)
    chk('R4B-UI', 'la tarjeta resuelta trae su propio «Deshacer» (el aviso queda debajo del panel abierto)', pg.locator('#as-r [data-mov="0"] [data-mov-deshacer]').count() == 1)
    pg.click('#as-r [data-mov="0"] [data-mov-deshacer]'); pg.wait_for_timeout(500)
    chk('R4B-UI', '«Deshacer» devuelve la fila exacta (día y hora de antes) y lo dice', fila(pg, 'p7') == {'d': 6, 'h': '10:00', 'borrado': None} and 'Deshecho' in pg.inner_text('#as-r [data-mov="0"]'), fila(pg, 'p7'))
    pg.evaluate("document.querySelector('#toast [data-t=\"deshacer\"]')?.click()"); pg.wait_for_timeout(300)
    chk('R4B-UI', 'el «Deshacer» del aviso ya no hace nada después (una sola vez)', fila(pg, 'p7') == {'d': 6, 'h': '10:00', 'borrado': None})
    toque(pg, 1)
    chk('R4B-UI', '«Quitar del plan» es borrado suave (la fila sigue, con fecha de borrado)', fila(pg, 'p10') is not None and fila(pg, 'p10')['borrado'] is not None, fila(pg, 'p10'))
    chk('R4B-UI', 'la tarjeta queda resuelta («Quitado del plan.»)', 'Quitado del plan.' in pg.inner_text('#as-r [data-mov="1"]'))
    pg.evaluate("document.querySelector('#dlg').close()"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('#tabs [data-t=mas]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#t-mas [data-sub=actividad]').click()"); pg.wait_for_timeout(700)
    q = pg.evaluate("document.querySelector('#d-quitados')?.innerText || ''")
    chk('R4B-UI', 'lo quitado aparece en «Quitados» para regresarlo', 'Café en Piazza Navona' in q, q[:300])
    c.close()
    # ---- revalidación al pintar: propuesta vieja, actividad cambiada, reserva/entrada, no cabe ----
    c, pg = nuevo(b, 'es')
    responde('Te propongo estas.', [mov('p7', 6, '11:00', 6, '09:00', 'Mercado de Testaccio'), mov('p6', None, None, 5, '17:00', 'Galleria Borghese', dur=None, accion='quitar'), mov('p4', 3, '22:00', 3, '15:00', 'Panteón, Navona y Trevi', dur=120)])
    preguntar(pg, 'Mueve el mercado, quita la Borghese y pasa el Panteón a las 22:00')
    t0, t1, t2 = (pg.inner_text(f'#as-r [data-mov="{i}"]') for i in range(3))
    chk('R4B-REVAL', 'propuesta vieja (la hora ya no es la de la propuesta): botón apagado y dice que cambió', pg.locator('#as-r [data-mov="0"] [data-mov-ok][disabled]').count() == 1 and re.search(r'cambi', t0, re.I) is not None, t0)
    chk('R4B-REVAL', 'con entrada obligatoria la tarjeta avisa que quitarla no cancela nada con el lugar', 'una entrada obligatoria' in t1 and 'no cancela nada con el lugar' in t1, t1)
    chk('R4B-REVAL', 'mover a una hora que se encima con lo que ya hay (Drink Kong 22:30 de Teo): no cabe, botón apagado', pg.locator('#as-r [data-mov="2"] [data-mov-ok][disabled]').count() == 1 and re.search(r'encima|cabe|choca|empalma', t2, re.I) is not None, t2)
    pg.click('#as-r [data-mov="0"] [data-mov-ok]', force=True); pg.wait_for_timeout(300)
    chk('R4B-REVAL', 'un toque al botón apagado no cambia nada', fila(pg, 'p7') == {'d': 6, 'h': '10:00', 'borrado': None})
    c.close()
    c, pg = nuevo(b, 'es')
    responde('Te propongo moverlo.', [mov('p7', 6, '11:00', 6, '10:00', 'Mercado de Testaccio')])
    preguntar(pg, 'Mueve el mercado a las 11:00')
    pg.evaluate("window.__it27.cambio({ table: 'plan', eventType: 'UPDATE', new: { ...window.__it27.E.plan.find(x => x.id === 'p7'), h: '10:15' } })"); pg.wait_for_timeout(300)
    toque(pg, 0)
    chk('R4B-REVAL', 'si la otra persona la cambia entre pintar y aceptar, no se aplica y dice por qué', fila(pg, 'p7')['h'] == '10:15' and re.search(r'cambi', pg.inner_text('#as-r [data-mov="0"] [data-mov-err]'), re.I) is not None, pg.inner_text('#as-r [data-mov="0"]'))
    c.close()
    # ---- «No modifiques nada» y la app en inglés ----
    c, pg = nuevo(b, 'es')
    responde('El mercado es a las 10:00.', [mov('p7', 6, '11:00', 6, '10:00', 'Mercado de Testaccio')])
    preguntar(pg, 'No modifiques nada, ¿a qué hora es el mercado?')
    chk('R4B-UI', '«No modifiques nada»: ninguna tarjeta aunque llegue una propuesta', tarjetas(pg).count() == 0 and fila(pg, 'p7')['h'] == '10:00', pg.inner_text('#as-r')[:300])
    c.close()
    c, pg = nuevo(b, 'en')
    responde('I suggest these. Tap each card.', [mov('p7', 6, '11:00', 6, '10:00', 'Mercado de Testaccio'), mov('p10', None, None, 6, '16:30', 'Café en Piazza Navona', dur=60, accion='quitar')])
    preguntar(pg, 'Move the market to 11:00 and remove the coffee')
    t0 = pg.inner_text('#as-r [data-mov="0"]')
    chk('R4B-UI', 'en inglés: «Move» y «Remove from plan», antes → después y quién', pg.inner_text('#as-r [data-mov="0"] [data-mov-ok]') == 'Move' and pg.inner_text('#as-r [data-mov="1"] [data-mov-ok]') == 'Remove from plan' and 'Before:' in t0 and 'After:' in t0 and 'Who: Both of you' in t0, t0)
    chk('R4B-UI', 'sin errores de JavaScript en la demo', not pg.errs, pg.errs)
    c.close()

    # ================= Parte 2: app con sesión, cola sin conexión y protección de versión =================
    ED = '2032-05-01T10:00:00.000000+00:00'
    def con_sesion(srv):
        cx = contexto(b, srv)
        cx.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
        p = abrir(cx); p.click('#h-as'); p.wait_for_selector('#as-t', timeout=8000)
        return cx, p
    srv = Servidor(); c, pg = con_sesion(srv)
    responde('I suggest moving it.', [mov('p1', 3, '16:00', 3, '10:00', 'Cosa en caché', dur=60, editado=ED)])
    preguntar(pg, 'Move the thing to 16:00')
    chk('R4B-COLA', 'con sesión sale la tarjeta y su botón activo', pg.locator('#as-r [data-mov="0"] [data-mov-ok]:not([disabled])').count() == 1, pg.inner_text('#as-r')[:300])
    sin_red(c, srv, True); toque(pg, 0)
    cola = cola_idb(pg) or []
    item = next((x for x in cola if 'p1' in json.dumps(x)), None)
    chk('R4B-COLA', 'sin señal el mover queda en la cola con su versión base (editado)', item is not None and ED[:19] in json.dumps(item) and item.get('base', {}).get('editado') == ED, json.dumps(cola)[:400])
    pg.wait_for_selector('#as-r [data-mov="0"][data-hecho]', timeout=8000)  # sin señal la app espera hasta 3.5 s el envío antes de decir «pendiente»
    chk('R4B-COLA', 'la tarjeta dice que quedó pendiente de enviar (app en inglés: «Pending to send.»)', 'Pending to send.' in pg.inner_text('#as-r [data-mov="0"]') and 'Saved' not in pg.inner_text('#as-r [data-mov="0"]'), pg.evaluate("[...document.querySelectorAll('#as-r [data-mov=\"0\"] [role]')].map(x => x.getAttribute('role') + ':' + x.textContent).join(' | ')"))
    sin_red(c, srv, False); pg.evaluate("window.dispatchEvent(new Event('online'))")
    try: esperar_js(pg, "!document.querySelector('#pendientes') || document.querySelector('#pendientes').hidden", 15000)
    except TimeoutError: pass
    pat = [a for a in srv.escrituras('plan') if a[0] == 'PATCH' and a[2] == 'p1']
    chk('R4B-COLA', 'al volver la señal se manda con la protección de versión y se aplica', bool(pat) and pat[-1][3].get('h') == '16:00' and next(x for x in srv.datos['plan'] if x['id'] == 'p1')['h'] == '16:00', srv.aplicadas[-3:])
    c.close()
    srv = Servidor(); c, pg = con_sesion(srv)
    responde('I suggest moving it.', [mov('p1', 3, '16:00', 3, '10:00', 'Cosa en caché', dur=60, editado=ED)])
    preguntar(pg, 'Move the thing to 16:00')
    sin_red(c, srv, True); toque(pg, 0)
    srv.otro_edita('plan', 'p1', {'h': '11:00'})
    sin_red(c, srv, False); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(5000)
    chk('R4B-COLA', 'si la otra persona la cambió mientras estaba en la cola, el servidor rechaza la versión vieja y no se pisa', next(x for x in srv.datos['plan'] if x['id'] == 'p1')['h'] == '11:00' and not [a for a in srv.escrituras('plan') if a[0] == 'PATCH' and a[2] == 'p1' and a[3].get('h') == '16:00'], srv.aplicadas[-3:])
    chk('R4B-COLA', 'sin errores de JavaScript con sesión', not pg.errs, pg.errs)
    c.close()
    b.close()
fin()
