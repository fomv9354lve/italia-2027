# v53 · paquete MOTOR, en pantalla, sobre la demo (Teo y Mia, viaje del 3 al 18 de mayo de 2032), como Teo y como Mia.
#   BASE=http://localhost:8881 nice -n 15 python3 scripts/prueba_v53_motor.py        (SOLO=a|b|c|d|e para una parte)
#  A  ASI-01: una propuesta del asistente que no cabe (día 7 a las 11:00 con el tren de las 10:00; día 3 a las 08:30 tras aterrizar a las 07:55)
#     dice «no cabe» en su tarjeta y no se guarda; una que cabe (día 8, 11:00) sí. Servidor del asistente simulado (?asistente=red).
#  B  PEND-02: hotel de Florencia solo la noche del 8: Pendientes pide dos huecos (7→8 y 9→11) y «Buscar hotel» precarga solo el hueco.
#  C  DIA-01: «Qué» con solo espacios no se guarda; el diálogo sigue abierto con el aviso.
#  D  DIA-04/05/06: con «Visita extra» de Teo en Montemartini (15:00-16:00) y el café de las 16:30, ni el aviso ni el tramo dicen «62 min a pie»;
#     el tramo dice taxi y su «Cómo llegar» va en coche. Una actividad en Florencia el día 6 en Roma: «Otra ciudad», sin minutos a pie ni en taxi.
#  E  COMER-04: Armando cierra los martes en su horario estructurado: la lista de Cena del martes 4 no lo ofrece.
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8881')
SOLO = os.environ.get('SOLO', '')
RELOJ = '2032-04-20T12:00:00'
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
RESP = {'x': None}
CAB = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
def agente(route):
    if route.request.method == 'OPTIONS': return route.fulfill(status=204, headers=CAB)
    route.fulfill(status=200, content_type='application/json', headers=CAB, body=json.dumps(RESP['x']))
def abrir(b, idioma='es', yo='osv', extra=''):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.clock.set_fixed_time(RELOJ)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), agente)  # la última registrada manda
    pg.goto(f"{BASE}/web/?demo&yo={yo}{extra}"); pg.wait_for_selector('#app:not([hidden])', timeout=60000); pg.wait_for_timeout(900)
    return c, pg
def ir_dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(400)
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]').click()"); pg.wait_for_timeout(450)
def en_plan(pg, txt): return pg.evaluate(f"__it27.E.plan.some(p => !p.borrado && p.txt === {json.dumps(txt)})")

def parte_a(b):
    print('A · ASI-01: la propuesta del asistente respeta «no cabe»')
    for yo in ('osv', 'lau'):
        c, pg = abrir(b, 'es', yo, '&asistente=red')
        for (d, h, q, txt, cabe) in [(7, '11:00', 'ambos', 'Visita de prueba tren', False), (3, '08:30', 'osv', 'Visita de prueba aterrizaje', False), (8, '11:00', 'ambos', 'Visita de prueba que cabe', True)]:
            RESP['x'] = {'respuesta': 'Propuesta.', 'cambios': [{'tabla': 'plan', 'd': d, 'h': h, 'quien': q, 'txt': txt, 'lugar': None, 'dur_min': 60}]}
            pg.evaluate("document.querySelector('#h-as').click()"); pg.wait_for_selector('#as-t'); pg.fill('#as-t', f'agrega algo el día {d} a las {h}')
            pg.click('#as-ir'); pg.wait_for_selector('#as-ok', timeout=15000); pg.wait_for_timeout(300)
            afecta = pg.inner_text('#as-r [data-cambio] .as-afecta').replace('\n', ' ')
            pg.click('#as-ok'); pg.wait_for_timeout(1500)
            guardado = en_plan(pg, txt)
            if cabe:
                ok(f'{yo} · día {d} {h} ({q}) cabe: la tarjeta no dice «no cabe» y se guarda', 'no cabe' not in afecta and guardado, (afecta, guardado))
            else:
                ok(f'{yo} · día {d} {h} ({q}) no cabe: la tarjeta lo dice y por qué', 'no cabe el' in afecta and (('10:00' in afecta) if d == 7 else ('07:55' in afecta)), afecta)
                ok(f'{yo} · día {d} {h} ({q}): no se guardó', not guardado, guardado)
                estado = pg.inner_text('#as-r').replace('\n', ' ')
                ok(f'{yo} · día {d} {h}: tras «Agregar esto» se dice que no se guardó', 'No se guardó' in estado or 'no se guardó' in estado, estado[-400:])
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        ok(f'{yo} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

def parte_b(b):
    print('B · PEND-02: Pendientes pide solo los huecos sin hotel')
    for yo in ('osv', 'lau'):
        c, pg = abrir(b, 'es', yo)
        pg.evaluate("__it27.E.hoteles.push({ id: 'hf', ciudad: 'Florencia', nombre: 'Hotel de prueba Florencia', direccion: 'Via di prova 2', desde: 8, hasta: 9 }); __it27.pintar()")
        tab(pg, 'falta'); pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)"); pg.wait_for_timeout(200)
        pares = pg.evaluate("[...document.querySelectorAll('#t-falta button[data-a=\"hotel\"][data-c=\"Florencia\"]')].map(x => [x.dataset.d, x.dataset.h])")
        pares = sorted({tuple(p) for p in pares})
        ok(f'{yo} · los «Buscar hotel» de Florencia precargan solo los huecos 7→8 y 9→11', pares == [('7', '8'), ('9', '11')], pares)
        t = pg.inner_text('#t-falta')
        ok(f'{yo} · el texto ya no dice «del 7 al 11» (3 noches) para Florencia', not re.search(r'Florencia, del 7 al 11', t) and re.search(r'Florencia, del 9 al 11 de mayo \(2 noches\)', t) and re.search(r'Florencia, del 7 al 8 de mayo \(1 noche\)', t), [l for l in t.split('\n') if 'Florencia' in l][:4])
        pg.evaluate("document.querySelector('#t-falta button[data-a=\"hotel\"][data-c=\"Florencia\"][data-d=\"9\"]').click()"); pg.wait_for_timeout(500)
        a, bb = pg.evaluate("[document.querySelector('#bh-a')?.value, document.querySelector('#bh-b')?.value]")
        ok(f'{yo} · «Buscar hotel» del hueco 9→11 abre con primera noche 9 y salida 11', (a, bb) == ('9', '11'), (a, bb))
        ok(f'{yo} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

def parte_c(b):
    print('C · DIA-01: «Qué» con solo espacios')
    for idioma in ('es', 'en'):
        c, pg = abrir(b, idioma, 'osv')
        ir_dia(pg, 8); antes = pg.evaluate("__it27.E.plan.length")
        pg.evaluate("document.querySelector('#nuevo-item').click()"); pg.wait_for_selector('#dlg[open] input[name=txt]')
        pg.fill('#dlg input[name=txt]', '    '); pg.fill('#dlg input[name=h]', '10:00')
        pg.evaluate("document.querySelector('#dlg .dos .prim').click()"); pg.wait_for_timeout(700)
        abierto = pg.evaluate("document.querySelector('#dlg').open"); aviso = pg.evaluate("document.querySelector('#dlg [role=alert]')?.textContent || ''")
        ok(f'{idioma} · con solo espacios el diálogo sigue abierto y avisa', abierto and re.search(r'Escribe qué es|Write what it is', aviso), (abierto, aviso))
        ok(f'{idioma} · no se agregó ninguna fila', pg.evaluate("__it27.E.plan.length") == antes)
        pg.fill('#dlg input[name=txt]', 'Paseo de prueba'); pg.evaluate("document.querySelector('#dlg .dos .prim').click()"); pg.wait_for_timeout(900)
        ok(f'{idioma} · con un nombre de verdad sí se guarda', en_plan(pg, 'Paseo de prueba'))
        ok(f'{idioma} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

def parte_d(b):
    print('D · DIA-04/05/06: una sola regla de modo y minutos')
    for yo in ('osv', 'lau'):
        c, pg = abrir(b, 'es', yo)
        pg.evaluate("__it27.E.plan.push({ id: 'vx', d: 6, h: '15:00', quien: 'osv', txt: 'Visita extra', dur_min: 60, lat: 41.8676, lng: 12.4778 }); __it27.pintar()")
        tab(pg, 'dia'); ir_dia(pg, 6); pg.wait_for_timeout(500)
        t = pg.inner_text('#t-dia')
        ok(f'{yo} · día 6: ningún «62 min» ni «a pie» para Montemartini → café', '62 min' not in t, [l for l in t.split('\n') if 'min' in l][:6])
        if yo == 'osv':
            tramos = pg.evaluate("[...document.querySelectorAll('#dia .tramo')].map(x => [x.innerText.replace(/\\n/g,' '), x.querySelector('a')?.href || ''])")
            mt = [x for x in tramos if '41.8676,12.4778' in x[1] and '41.8992,12.4731' in x[1]]
            ok(f'{yo} · el tramo Montemartini → café dice taxi y su «Cómo llegar» va en coche', mt and 'taxi' in mt[0][0] and 'travelmode=driving' in mt[0][1], tramos)
            ok(f'{yo} · ningún «Cómo llegar» del hilo va a pie si su tramo no es a pie', all(('travelmode=walking' in h) == ('a pie' in tx) for tx, h in tramos), tramos)
        pg.evaluate("__it27.E.plan.push({ id: 'fx', d: 6, h: '08:00', quien: 'ambos', txt: 'Uffizi de prueba', dur_min: 60, lat: 43.7678, lng: 11.2553 }); __it27.pintar()")
        ir_dia(pg, 6); pg.wait_for_timeout(400)
        tramos = pg.evaluate("[...document.querySelectorAll('#dia .tramo')].map(x => [x.innerText.replace(/\\n/g,' '), x.querySelector('a')?.href || ''])")
        fl = [x for x in tramos if '43.7678,11.2553' in x[1]]
        ok(f'{yo} · Florencia → Roma el mismo día: «Otra ciudad», sin minutos a pie ni en taxi, enlace en transporte público', fl and 'Otra ciudad' in fl[0][0] and not re.search(r'min (a pie|en taxi)', fl[0][0]) and 'travelmode=transit' in fl[0][1], tramos)
        ok(f'{yo} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

def parte_e(b):
    print('E · COMER-04: lo que cierra según su horario no se ofrece')
    for yo in ('osv', 'lau'):
        c, pg = abrir(b, 'es', yo)
        pg.evaluate("""() => { const E = __it27.E, a = E.lugares.find(l => l.id === 'arm'); a.horario = { ...a.horario, mar: null };
          E.slots.push({ id: 'd04-cena', d: 4, momento: 'cena', h: '20:30', ancla: true, estado: 'abierto' }); E.candidatas.push({ slot_id: 'd04-cena', lugar_id: 'arm' }, { slot_id: 'd04-cena', lugar_id: 'col' }); __it27.pintar(); }""")
        ir_dia(pg, 4); tab(pg, 'comer'); pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)"); pg.wait_for_timeout(300)
        listas = pg.evaluate("[...document.querySelectorAll('#t-comer .comer-bloque')].map(s => [s.querySelector('h3')?.textContent.trim() || '', [...s.querySelectorAll('.op-comida h4')].map(h => h.textContent.trim())])")
        en_lista = any('Armando' in n for _, ns in listas for n in ns)
        t = pg.inner_text('#t-comer')
        ok(f'{yo} · martes 4: Armando no está en la lista de opciones', not en_lista, listas)
        ok(f'{yo} · la tarjeta de voto sigue diciendo «Cerrado ese día» (la misma regla)', 'Cerrado ese día' in t, t[:300])
        ok(f'{yo} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for k, fn in (('a', parte_a), ('b', parte_b), ('c', parte_c), ('d', parte_d), ('e', parte_e)):
        if not SOLO or SOLO == k: fn(b)
    b.close()
print(f'\n{ok_n} bien, {fallas} mal')
raise SystemExit(1 if fallas else 0)
