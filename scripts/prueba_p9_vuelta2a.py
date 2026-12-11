# Road to 9.0 · s_vuelta2a (pantalla, demo): E1, T1, D1, D2, S1, A3. Cada comprobación lleva el ID del defecto.
# Correr: BASE=http://localhost:8822 nice -n 15 python3 scripts/prueba_p9_vuelta2a.py
import os, re, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9'))
from playwright.sync_api import sync_playwright
from chk import chk, fin
import pw_r9 as P
BASE = os.environ.get('BASE', 'http://localhost:8822')
SOLO = os.environ.get('SOLO')
def abrir(b, ids, idioma='es', yo=None, ancho=390, alto=844, extra=None, asistente=False, reloj=None):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    if reloj: c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    cuerpo = 'export default ' + P.muestra(ids, extra) + ';'
    pg.route(re.compile(r'.*/web/muestra\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=cuerpo))
    pg.goto(f"{BASE}/web/?demo" + ('&asistente=red' if asistente else '') + (f"&yo={yo}" if yo else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def acuerdos(n, quien):
    import subprocess
    return json.loads(subprocess.run(['node', '-e', f"import('./scripts/r9/fixtures.mjs').then(m => console.log(JSON.stringify(m.F06({n}, {json.dumps(quien)}))))"], capture_output=True, text=True, check=True, cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')).stdout)
def desborde(pg): return pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            tag = f'{idioma} {ancho}px'
            V = {'es': 'Votar', 'en': 'Vote'}[idioma]; TV = {'es': 'Te toca votar', 'en': 'Your turn to vote'}[idioma]; EL = {'es': 'Elige tu', 'en': 'Pick your'}[idioma]
            # E1 y T1: con 0 de 5 acuerdos
            c, pg, errs = abrir(b, 'F01+F02', idioma, ancho=ancho)
            P.dia(pg, 9); P.tab(pg, 'comer'); ct = P.texto(pg, '#t-comer')
            chk('E1', f'{tag}: con 0 acuerdos la tarjeta de cena no dice «{TV}» ni «{EL} ♥»', TV not in ct and (EL + ' ♥') not in ct and (EL.lower() + ' ♥') not in ct and 'Elige tus ♥' not in ct and 'Pick your ♥' not in ct, ct[ct.find('Dinner') if 'Dinner' in ct else ct.find('Cena'):][:400])
            chk('E1', f'{tag}: con 0 acuerdos la tarjeta manda a aceptar los acuerdos', ('First accept the agreements' if idioma == 'en' else 'Primero acepten los acuerdos') in ct, '')
            chk('E1', f'{tag}: sin desborde horizontal en Eat', not desborde(pg), '')
            P.tab(pg, 'falta')
            verbos = pg.evaluate("[...document.querySelectorAll('#t-falta button')].map(x => x.innerText.trim())")
            filas_cena = pg.evaluate("[...document.querySelectorAll('#t-falta .hall')].filter(x => /pizza|armando|cena|dinner/i.test(x.innerText)).map(x => x.innerText.replace(/\\s+/g,' ').slice(0,160))")
            chk('T1', f'{tag}: con 0 acuerdos ninguna fila de To do lleva el verbo «{V}»', not any(v == V or v.endswith('\n' + V) for v in verbos) and not pg.evaluate(f"[...document.querySelectorAll('#t-falta .verbo')].some(x => x.innerText.trim() === '{V}')"), (verbos[:12], filas_cena[:3]))
            chk('E1', f'{tag}: sin errores de consola', not errs, errs[:3]); c.close()
    # E1 con uno aceptó y el otro no, y con todos aceptados
    for idioma in ('es', 'en'):
        TV = {'es': 'Te toca votar', 'en': 'Your turn to vote'}[idioma]; ACC = {'es': 'Primero acepten los acuerdos', 'en': 'First accept the agreements'}[idioma]
        c, pg, errs = abrir(b, 'F01+F02', idioma, extra={'acuerdos': acuerdos(5, ['osv'])})
        P.dia(pg, 9); P.tab(pg, 'comer'); ct = P.texto(pg, '#t-comer')
        chk('E1', f'{idioma}: con UN acuerdo de voto aceptado por uno solo, tampoco invita a votar', TV not in ct and 'Elige tus ♥' not in ct and 'Pick your ♥' not in ct, ct[:300])
        c.close()
        c, pg, errs = abrir(b, 'F01+F02', idioma, extra={'acuerdos': acuerdos(5, ['osv', 'lau'])})
        P.dia(pg, 9); P.tab(pg, 'comer'); ct = P.texto(pg, '#t-comer')
        chk('E1', f'{idioma}: con todos los acuerdos aceptados ya no dice «{ACC}» y sí invita a votar', ACC not in ct and (TV in ct or 'Elige tus ♥' in ct or 'Pick your ♥' in ct), ct[:300])
        c.close()
    # D1 / D2: Day
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            tag = f'{idioma} {ancho}px'
            c, pg, errs = abrir(b, 'F01+F03', idioma, ancho=ancho)
            P.tab(pg, 'dia'); P.dia(pg, 10)
            cc = pg.evaluate("document.querySelector('#t-dia .cadena-cambio')?.innerText || ''")
            chk('D1', f'{tag}: día de cambio sin actividades ni traslado muestra el bloque', 'Nápoles' in cc or 'Napoles' in cc or 'Naples' in cc or 'Florencia' in cc or 'Florence' in cc, cc[:200])
            chk('D1', f'{tag}: el bloque dice lo que falta y no inventa hora', ('no comprobado' in cc or 'not checked' in cc) and not re.search(r'\d{1,2}:\d{2}', cc), cc[:300])
            chk('D1', f'{tag}: sin desborde en el día de cambio', not desborde(pg), '')
            c.close()
    # D2: los avisos propios del día (margen al aterrizar, posible repetido) no quedan detrás de «N avisos más»
    import datetime
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            # con el viaje lejos los avisos van plegados en «N más» por diseño (prueba_ola4_dia.py); el orden importa cuando se ven
            for nombre, reloj in (('cerca del viaje', datetime.datetime(2032, 4, 20, 12, 0)),):
                tag = f'{idioma} {ancho}px, {nombre}'
                c, pg, errs = abrir(b, 'F01+F03', idioma, ancho=ancho, reloj=reloj)
                P.tab(pg, 'dia'); P.dia(pg, 3)
                av = pg.evaluate("[...document.querySelectorAll('#cab-dia .avisos .aviso')].map(x => x.innerText.replace(/\\s+/g, ' '))")
                chk('D2', f'{tag}: día 3 muestra el margen corto al aterrizar (40 min), no un recordatorio de votar', any(re.search(r'10:20|11:00', a) for a in av) and not any(re.search(r'(acuerdos de voto|voting rules|voting agreements)', a) for a in av[:1]), av)
                P.dia(pg, 8)
                av = pg.evaluate("[...document.querySelectorAll('#cab-dia .avisos .aviso')].map(x => x.innerText.replace(/\\s+/g, ' '))")
                chk('D2', f'{tag}: día 8 muestra el posible repetido', any(re.search(r'(Posible repetido|Possible duplicate|same place|mismo lugar)', a, re.I) for a in av), av)
                chk('D2', f'{tag}: sin desborde en la cabecera del día', not desborde(pg), '')
                c.close()
    # S1: sobre-liquidar dice el máximo en palabras
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            c, pg, errs = abrir(b, 'F04', idioma, ancho=ancho); P.tab(pg, 'gastos')
            pg.evaluate("[...document.querySelectorAll('#t-gastos button')].find(x => /Liquidar|Settle/.test(x.innerText))?.click()"); pg.wait_for_timeout(500)
            pg.fill('#dlg-f input[name=monto]', '500'); pg.click('#dlg-f button[type=submit], #dlg-f .prim'); pg.wait_for_timeout(500)
            msg = pg.evaluate("document.querySelector('#dlg-f')?.innerText || ''")
            chk('S1', f'{idioma} {ancho}px: sobre-liquidar deja el diálogo con un mensaje que dice el máximo', re.search(r'230', msg) and re.search(r'(entre|between)', msg), msg[:300])
            chk('S1', f'{idioma} {ancho}px: el diálogo sigue abierto y sin desborde', pg.evaluate("document.querySelector('#dlg')?.open === true") and not desborde(pg), '')
            c.close()
    # A3: en una pantalla baja el campo y el botón van antes del bloque informativo
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            c, pg, errs = abrir(b, 'F01+F03', idioma, ancho=ancho, alto=568, asistente=True)
            pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000); pg.wait_for_timeout(300)
            r = pg.evaluate("(() => { const f = document.querySelector('#dlg-f'), q = s => f.querySelector(s); const ir = q('#as-ir').getBoundingClientRect(), pr = q('.as-prefs'); return { irAbajo: Math.round(ir.bottom), alto: innerHeight, prefsDespues: !!(q('#as-ir').compareDocumentPosition(pr) & Node.DOCUMENT_POSITION_FOLLOWING), campoAntes: !!(q('#as-t').compareDocumentPosition(pr) & Node.DOCUMENT_POSITION_FOLLOWING) }; })()")
            chk('A3', f'{idioma} {ancho}x568: el botón de preguntar queda a la vista, sin bajar', r['irAbajo'] <= r['alto'], r)
            chk('A3', f'{idioma} {ancho}x568: «qué toma en cuenta» va después del campo y del botón', r['prefsDespues'] and r['campoAntes'], r)
            chk('A3', f'{idioma} {ancho}x568: sin desborde horizontal en el diálogo', not desborde(pg), '')
            c.close()
    # D3: la frase «sin punto en el mapa» sale una vez por día
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            c, pg, errs = abrir(b, 'F01+F03', idioma, ancho=ancho); P.tab(pg, 'dia'); P.dia(pg, 3)
            r = pg.evaluate("(() => { const t = document.querySelector('#t-dia').innerText; return { frase: (t.match(/(No map point: no travel time|Sin punto en el mapa: no hay tiempo)/g) || []).length, botones: document.querySelectorAll('#t-dia .sin-mapa button').length }; })()")
            chk('D3', f'{idioma} {ancho}px: la frase de «sin punto en el mapa» sale una sola vez en el día 3', r['frase'] == 1, r)
            chk('D3', f'{idioma} {ancho}px: cada actividad sin punto conserva su botón para agregarlo', r['botones'] >= 2, r)
            c.close()
    # T2: el total de To do se reconcilia con un desglose a la vista
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            c, pg, errs = abrir(b, 'F01', idioma, ancho=ancho); P.tab(pg, 'falta')
            d = pg.evaluate("document.querySelector('#t-falta .desglose-falta')?.innerText || ''")
            nums = [int(x) for x in re.findall(r'(\d+) ', d)]
            chk('T2', f'{idioma} {ancho}px: bajo el total hay un desglose que suma el total del itinerario (27)', sum(nums) == 27 and len(nums) >= 3, d)
            chk('T2', f'{idioma} {ancho}px: sin desborde en To do', not desborde(pg), '')
            c.close()
    b.close()
fin()
