# Ola 5 · remates, en la demo. Correr SOLO: BASE=http://localhost:8801 nice -n 15 python3 scripts/prueba_ola5_remates.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8801')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho, idioma, yo='osv'):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def cambio(pg, tabla, fila): pg.evaluate("([t, f]) => window.__it27.cambio({ table: t, eventType: 'INSERT', new: f })", [tabla, fila])
def fila(pg, i): return pg.evaluate("id => { const p = window.__it27.E.plan.find(x => x.id === id); return p ? { d: p.d, rd: p.reservado_d ?? null } : null }", i)
def deshacer(pg): pg.evaluate("[...document.querySelectorAll('#toast button')].find(b => /(Undo|Deshacer)/.test(b.innerText)).click()"); pg.wait_for_timeout(700)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # P2 · camino del reencuentro movido desde su tarjeta (moverEncuentro) sin la columna llega_h: escribe d y debe cuidar reservado_d
    print('--- P2 · reservado_d en los demás caminos que escriben d')
    for idioma in ('es', 'en'):
        c, pg, errs = abrir(b, 390, idioma)
        pg.evaluate("window.__it27.sinColumnas.add('llega_h')")
        cambio(pg, 'plan', {'id': 'rv-r', 'd': 4, 'h': '10:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Galería Borghese', 'reservado': 'ABC123'})
        pg.evaluate("window.__it27.moverEncuentro('rv-r', {}, { d: 6, h: '10:15', anterior: { h: '10:00', d: 4 } })"); pg.wait_for_timeout(900)
        f1 = fila(pg, 'rv-r'); ok(f'P2 [{idioma}] el reencuentro movido a otro día con reserva guarda reservado_d = día original', f1 == {'d': 6, 'rd': 4}, f1)
        deshacer(pg); f2 = fila(pg, 'rv-r'); ok(f'P2 [{idioma}] deshacer devuelve día y reservado_d', f2 == {'d': 4, 'rd': None}, f2)
        # sin reserva: no se escribe marca; mismo día: tampoco
        cambio(pg, 'plan', {'id': 'rv-s', 'd': 4, 'h': '11:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Paseo', 'reservado': None})
        pg.evaluate("window.__it27.moverEncuentro('rv-s', {}, { d: 6, h: '11:15', anterior: { h: '11:00', d: 4 } })"); pg.wait_for_timeout(900)
        f3 = fila(pg, 'rv-s'); ok(f'P2 [{idioma}] sin reserva no se marca nada', f3 == {'d': 6, 'rd': None}, f3)
        cambio(pg, 'plan', {'id': 'rv-t', 'd': 4, 'h': '12:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Galería', 'reservado': 'XYZ'})
        pg.evaluate("window.__it27.moverEncuentro('rv-t', {}, { d: 4, h: '12:15', anterior: { h: '12:00', d: 4 } })"); pg.wait_for_timeout(900)
        f4 = fila(pg, 'rv-t'); ok(f'P2 [{idioma}] el mismo día no marca nada', f4 == {'d': 4, 'rd': None}, f4)
        # sin la columna reservado_d no se manda la llave
        pg.evaluate("window.__it27.sinColumnas.add('reservado_d')")
        cambio(pg, 'plan', {'id': 'rv-u', 'd': 4, 'h': '13:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Galería', 'reservado': 'XYZ'})
        pg.evaluate("window.__it27.moverEncuentro('rv-u', {}, { d: 6, h: '13:15', anterior: { h: '13:00', d: 4 } })"); pg.wait_for_timeout(900)
        ok(f'P2 [{idioma}] sin la columna no se manda reservado_d', pg.evaluate("'reservado_d' in window.__it27.E.plan.find(x => x.id === 'rv-u')") is False)
        ok(f'P2 [{idioma}] sin errores de consola', not errs, errs); c.close()
    # P3 y P4 · tarjetas de recomendación en la demo: el nombre en inglés, el cierre de Fallani y lo que se guarda al agregar
    print('--- P3/P4 · recomendaciones en la demo')
    import json, urllib.request
    RJ = {r['id']: r for r in json.load(urllib.request.urlopen(f'{BASE}/datos/recomendaciones.json'))}
    for ancho, idioma in [(360, 'en'), (390, 'es')]:
        et = f'[{idioma} {ancho}px]'; c, pg, errs = abrir(b, ancho, idioma)
        pg.evaluate("rs => rs.forEach(r => window.__it27.E.recomendaciones.push(r))", [RJ['fallani-venezia'], RJ['todo-modo-firenze']])
        for rid, ciudad in [('fallani-venezia', 'Venecia'), ('todo-modo-firenze', 'Florencia')]:
            r = RJ[rid]; hallado = None
            for d in range(1, 20):
                if pg.evaluate(f"!!document.querySelector('#dias [data-d=\"{d}\"]')"):
                    pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(250)
                    if pg.evaluate(f"!!document.querySelector('[data-reco=\"{rid}\"]')"): hallado = d; break
            ok(f'P3/P4 {et} la tarjeta de {rid} aparece en algún día', hallado is not None)
            if hallado is None: continue
            t = pg.evaluate(f"(() => {{ const a = document.querySelector('[data-reco=\"{rid}\"]').closest('article'); return {{ h3: a.querySelector('h3').innerText, txt: a.innerText, desb: a.scrollWidth > a.clientWidth + 1 }}; }})()")
            esperado = r.get('nombre_en') if idioma == 'en' else r['nombre']
            ok(f'P4 {et} {rid}: el título es «{esperado}»', t['h3'] == esperado, t['h3'])
            if rid == 'fallani-venezia':
                bueno = 'Sunday: no hours published' if idioma == 'en' else 'Domingo: sin horario publicado'
                ok(f'P3 {et} Fallani dice «{bueno}»', bueno in t['txt'] and not re.search(r'(closed|cierra:)[^\n]*(not listed|no listado)', t['txt']), t['txt'][:300])
            ok(f'P3/P4 {et} {rid}: la tarjeta no se desborda', not t['desb'])
            # v51: si la recomendación no cabe ese día no se guarda (lo dice el aviso); se prueba el siguiente día con la tarjeta, y la fila se busca por SU origen
            # (antes se tomaba la última recomendación guardada, que podía ser otra). v52.
            FILA = "(n) => { const p = window.__it27.E.plan.filter(x => x.origen === 'recomendacion' && !x.borrado && (x.lugar === n || x.txt === n)).pop(); return p ? { txt: p.txt, lugar: p.lugar, txt_en: p.txt_en ?? null, d: p.d } : null; }"
            fl = None; no_cabe = []
            for d in range(hallado, 20):
                if not pg.evaluate(f"!!document.querySelector('#dias [data-d=\"{d}\"]')"): continue
                pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(250)
                if not pg.evaluate(f"!!document.querySelector('[data-reco=\"{rid}\"]')"): continue
                antes = pg.evaluate(FILA, r['nombre'])
                pg.evaluate(f"document.querySelector('[data-reco=\"{rid}\"]').click()"); pg.wait_for_timeout(900)
                fl = pg.evaluate(FILA, r['nombre'])
                if fl and fl != antes: break
                no_cabe.append((d, pg.inner_text('#toast')[:120] if pg.is_visible('#toast') else '')); fl = None
            ok(f'P4 {et} {rid}: los días en que no cupo no guardaron nada y lo dijeron', all(re.search(r"doesn't fit|no cabe", t) for _, t in no_cabe), no_cabe)
            ok(f'P4 {et} {rid}: agregar al día guarda el nombre en español como clave y el de inglés en txt_en', bool(fl) and fl['txt'] == r['nombre'] and fl['lugar'] == r['nombre'] and (fl['txt_en'] == r.get('nombre_en') if r.get('nombre_en') else True), fl)
        ok(f'P3/P4 {et} sin errores de consola', not errs, errs); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
