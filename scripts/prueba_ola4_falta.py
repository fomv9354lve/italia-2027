# Ola 4 · paquete falta: una comprobación por hallazgo, en la demo, dos personas, dos idiomas, 360 y 390 de ancho.
# Correr SOLO: BASE=http://localhost:8788 nice -n 15 python3 scripts/prueba_ola4_falta.py   (FOTOS=carpeta guarda capturas)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8788'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho, idioma, yo):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(400)
def cambio(pg, tabla, fila): pg.evaluate("([t, f]) => window.__it27.cambio({ table: t, eventType: 'INSERT', new: f })", [tabla, fila])
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'), full_page=True)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ancho, idioma, yo in [(390, 'es', 'osv'), (360, 'en', 'osv'), (390, 'en', 'lau'), (360, 'es', 'lau')]:
        es = idioma == 'es'; print(f'--- {ancho}px · {idioma} · {yo}')
        c, pg, errs = abrir(b, ancho, idioma, yo)
        # estado provocado: 14 cenas más por votar (15 con la del 3), tarea vencida cercana, tarea sin fecha, dos entradas del mismo lugar, 5 lugares sin fuente
        for d in range(4, 18): cambio(pg, 'slots', {'id': f'f4-c{d}', 'd': d, 'momento': 'cena', 'h': '20:30', 'ancla': True, 'estado': 'abierto'})
        pg.evaluate("window.__it27.cambio({ table: 'tareas', eventType: 'INSERT', new: { id: 'f4-t1', txt: 'Visa JFK', dueno: 'ambos', fecha: new Date(Date.now() + 10 * 864e5).toLocaleDateString('sv') } })")
        cambio(pg, 'tareas', {'id': 'f4-t2', 'txt': 'Sin fecha aun', 'dueno': 'osv'})
        cambio(pg, 'plan', {'id': 'f4-m1', 'd': 8, 'h': '09:30', 'dur_min': 150, 'quien': 'ambos', 'txt': 'Museo Nacional', 'lat': 40.8, 'lng': 14.25})
        cambio(pg, 'plan', {'id': 'f4-m2', 'd': 8, 'h': '10:00', 'dur_min': 150, 'quien': 'ambos', 'txt': 'Museo Nacional (MANN)', 'lat': 40.80027, 'lng': 14.25})
        for i in range(5):
            cambio(pg, 'lugares', {'id': f'f4-sf{i}', 'nombre': f'Sitio sin fuente {i}', 'tipo': 'comida', 'ciudad': 'Roma'}); cambio(pg, 'plan', {'id': f'f4-ps{i}', 'd': 4, 'h': f'1{i}:00', 'quien': 'ambos', 'txt': f'Plan sf {i}', 'lugar_id': f'f4-sf{i}'})
        tab(pg, 'mas'); tab(pg, 'falta'); foto(pg, f'falta_{ancho}_{idioma}_{yo}')
        # 1 votaciones plegadas en un renglón
        v = pg.evaluate("[...document.querySelectorAll('#t-falta details.grupo-det > summary')].map(s => s.innerText.replace(/\\n/g, ' ')).filter(t => /(Dinners to vote on|Cenas por votar)/.test(t))")
        # R9 (Q06): con los acuerdos de voto sin aceptar (como en la demo) el renglón es UNO solo, «Aceptar los acuerdos», con el conteo y la próxima.
        v = pg.evaluate("[...document.querySelectorAll('#t-falta button.hall[data-a=acuerdos]')].map(s => s.innerText.replace(/\\n/g, ' '))")
        ok('1 · las cenas por votar salen en UN renglón («Aceptar los acuerdos») con su conteo y la próxima', len(v) == 1 and re.search(r'(Dinners to vote on|Cenas por votar): 1[45]', v[0]) and re.search(r'(next, May 3|la próxima, 3 de mayo)', v[0]), v)
        sueltas = pg.evaluate("[...document.querySelectorAll('#t-falta > .hall, #t-falta > button.hall')].filter(e => /(Dinner|Cena)/.test(e.innerText) && !e.closest('details') && e.dataset.a !== 'acuerdos').length")
        ok('1 · ninguna votación de cena queda suelta fuera del renglón', sueltas == 0, sueltas)
        n_en = pg.evaluate("document.querySelector('#t-falta details.grupo-det .grupo-items').parentElement.querySelectorAll('.grupo-items > .hall').length")
        # 2 orden
        orden = pg.evaluate("""(() => { const q = [...document.querySelector('#t-falta').children]; const pos = re => q.findIndex(e => re.test(e.innerText)); return { tarea: pos(/Visa JFK/), voto: pos(/(Dinners to vote on|Cenas por votar)/), seccion: pos(/^(Tasks|Tareas)/i), choque: pos(/(same place|mismo lugar)/), colchon: pos(/(minutes left|quedan solo)/), hotel: pos(/(more cities|ciudades más|Hotels: |Hoteles: )/) }; })()""")
        ok('2 · la tarea con fecha a 10 días sube arriba de todo lo demás (antes que choques y hospedaje)', 0 <= orden['tarea'] < min(x for x in (orden['hotel'], orden['colchon']) if x >= 0), orden)
        ok('2 · la sección «Tareas» queda ANTES del renglón de votaciones', 0 <= orden['seccion'] < orden['voto'], orden)
        ok('2 · el choque de horario va antes que hospedaje', orden['colchon'] >= 0 and (orden['hotel'] < 0 or orden['colchon'] < orden['hotel']), orden)
        # 3 conteo
        cab = pg.inner_text('#t-falta .avance-falta').replace('\n', ' ')
        m = re.search(r'(\d+) .*?(\d+) (?:alerts?|avisos?) · (\d+) (?:tasks?|tareas?)', cab)
        total, it, ta = (int(m.group(i)) for i in (1, 2, 3)) if m else (None,) * 3
        ok('3 · el encabezado es un solo número con su desglose en una línea y sin párrafo', bool(m) and total == it + ta and pg.locator('#t-falta .avance-falta p').count() == 0, cab)
        ok('3 · las tareas abiertas contadas son las del estado', ta == pg.evaluate("window.__it27.E.tareas.filter(t => !t.borrado && !t.hecho).length"), [ta, cab])
        tab(pg, 'mas'); pg.wait_for_timeout(300)
        tj = pg.inner_text('#t-mas .vj-tareas').replace('\n', ' ')
        mj = re.search(r'^(\d+) .*?(\d+) (?:alerts?|avisos?) · (\d+)', tj)
        ok('3 · la tarjeta de Viaje da el MISMO número y el mismo desglose que Falta (los tres coinciden)', bool(mj) and (int(mj.group(1)), int(mj.group(2)), int(mj.group(3))) == (total, it, ta), [tj, cab])
        ok('3 · la tarjeta nombra lo que cuenta (no es un número sin unidad)', bool(re.search(r'(items to do|pendientes)', tj)), tj)
        ok('3 · nada se desborda a los lados en Viaje', pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        foto(pg, f'viaje_{ancho}_{idioma}_{yo}')
        tab(pg, 'falta')
        # «Por revisar» dice el número real y no suma al encabezado
        rv = pg.inner_text('#t-falta details.mas-filas > summary')
        nreal = pg.evaluate("document.querySelectorAll('#t-falta details.mas-filas').length")
        ok('3 · «Por revisar» dice cuántos avisos reales contiene, con unidad', re.search(r'(To check|Por revisar): (\d+) (notes?|avisos?)', rv) and int(re.search(r': (\d+)', rv).group(1)) >= 5, rv)
        # 4 deuda de fuentes
        pg.evaluate("document.querySelectorAll('#t-falta details.mas-filas').forEach(d => d.open = true)")
        # w_todo_trip (A8): la deuda de fuentes es una nota de calidad de datos: un renglón plegado, con los nombres como texto, sin botones ni enlaces por lugar.
        sf = pg.evaluate("(() => { const d = [...document.querySelectorAll('#t-falta details.grupo-det')].find(x => /(no verified source|sin fuente verificada)/.test(x.querySelector('summary').innerText)); if (!d) return null; d.open = true; return { dentroDeRevisar: !!d.closest('details.mas-filas'), revisar: [...d.querySelectorAll('.verbo, button.hall, button, a')].length, lugares: (d.querySelector('.lugares-sin-fuente')?.innerText || '').split(' · ').length, sum: d.querySelector('summary').innerText }; })()")
        ok('4 · los lugares sin fuente: una nota plegada dentro de «Por revisar», con los nombres como texto y ningún botón ni enlace por lugar', bool(sf) and sf['dentroDeRevisar'] and sf['revisar'] == 0 and sf['lugares'] >= 5 and 'Review' not in pg.inner_text('#t-falta details.mas-filas details') and ('Data quality note' in sf['sum'] or 'Nota de calidad' in sf['sum']), sf)
        tab(pg, 'falta')
        # 5 tiempo libre
        tl = pg.inner_text('#t-falta').lower()
        ok('5 · el tiempo libre no sale en Falta (ni como pendiente ni dentro de «Por revisar»)', 'free time' not in tl and 'tiempo libre' not in tl, tl[:100])
        # 6 mismo lugar
        pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)")
        ml = pg.evaluate("[...document.querySelectorAll('#t-falta .hall.fila')].filter(e => /(same place loaded twice|mismo lugar cargado dos veces)/.test(e.innerText)).map(e => ({ t: e.innerText, a: e.dataset.a, id: e.dataset.id }))")
        ok('6 · dos entradas del mismo lugar salen como «mismo lugar cargado dos veces», no como choque', len(ml) == 1 and ml[0]['id'] == 'f4-m2' and 'overlap' not in ml[0]['t'] and 'enciman' not in ml[0]['t'], ml)
        pg.evaluate("[...document.querySelectorAll('#t-falta .hall.fila')].find(e => /(same place loaded twice|mismo lugar cargado dos veces)/.test(e.innerText)).click()"); pg.wait_for_timeout(500)
        ok('6 · el botón abre la segunda entrada para editarla o quitarla (con botón de quitar)', pg.evaluate("document.querySelector('#dlg').open") and 'MANN' in pg.input_value('#dlg-f [name=txt]') and pg.locator('#dlg-f button.peligro').count() == 1)
        ok('6 · no se borró nada solo', pg.evaluate("window.__it27.E.plan.filter(p => /^f4-m/.test(p.id) && !p.borrado).length") == 2)
        pg.evaluate("document.querySelector('#dlg').close('no')")
        # 7 tarea sin fecha: foco en la fecha
        fila = pg.evaluate("(() => { const b = [...document.querySelectorAll('#t-falta [data-tarea]')].find(b => b.getAttribute('aria-label').includes('Sin fecha aun')); return { txt: b.closest('.hall').innerText, foco: b.dataset.foco }; })()")
        ok('7 · la tarea sin fecha dice «sin fecha»', bool(re.search(r'(no date|sin fecha)', fila['txt'])), fila)
        pg.evaluate("[...document.querySelectorAll('#t-falta [data-tarea]')].find(b => b.getAttribute('aria-label').includes('Sin fecha aun')).click()"); pg.wait_for_timeout(500)
        ok('7 · al editarla el foco queda en la fecha', pg.evaluate("document.activeElement && document.activeElement.name") == 'fecha')
        pg.evaluate("document.querySelector('#dlg').close('no')")
        pg.evaluate("[...document.querySelectorAll('#t-falta [data-tarea]')].find(b => b.getAttribute('aria-label').includes('Visa JFK')).click()"); pg.wait_for_timeout(400)
        ok('7 · una tarea que ya tiene fecha no roba el foco a la fecha', pg.evaluate("document.activeElement && document.activeElement.name") != 'fecha')
        pg.evaluate("document.querySelector('#dlg').close('no')")
        # rótulos «más»: la ciudad destacada arriba no se vuelve a nombrar como si fuera el grupo completo
        lt = pg.inner_text('#t-falta')
        # v53 (PEND-05): «Lo primero» sigue el orden de la lista (ordenarFalta); el hotel solo va arriba si es lo más urgente.
        hotel_arriba = pg.evaluate("!!document.querySelector('#t-falta .siguiente.grande [data-a=hotel]')")
        if hotel_arriba:
            ok('rótulo · con una ciudad destacada arriba, el grupo dice «N ciudades más»', not re.search(r'(Hotels|Hoteles): \d', lt) and re.search(r'\d+ (more cities|ciudades más)', lt), lt[:300])
        else:
            ok('rótulo · sin hotel arriba, el grupo nombra todas las ciudades («Hoteles: N ciudades»), no «N más»', re.search(r'(Hotels|Hoteles): \d', lt) and not re.search(r'\d+ (more cities|ciudades más)', lt), lt[:300])
        ok('sin errores', not errs, errs[:3]); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
