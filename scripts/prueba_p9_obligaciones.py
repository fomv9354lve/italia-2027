# R9 · h_obligaciones (Playwright, demo). La portada de Viaje, Hoteles y Pendientes muestran los mismos números con el viaje vacío, con un hotel
# parcial y con todo cubierto (S01.1, C04.1, Q09/T09, C09.1, P05.1); efectos al dar de alta y quitar un hotel (T13); sin doble conteo (S01.3, P02.1);
# fila de prueba aislada (Q07/T07/T36); rótulo de precios de prueba antes del primer importe (Q03/T03, C04.2); es y en; 360 y 390 px sin desbordes.
# Correr: BASE=http://localhost:8809 nice -n 15 python3 scripts/prueba_p9_obligaciones.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8809'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, idioma='en', ancho=390, alto=844):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1500)
    return c, pg, errs
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(350)
def sub(pg, s):
    tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(400)
def poner(pg, hoteles=None, traslados=None, tareas=None, plan=None):
    pg.evaluate("""([h, t, k, p]) => { const E = __it27.E; if (h) E.hoteles.splice(0, E.hoteles.length, ...h); if (t) E.traslados.splice(0, E.traslados.length, ...t); if (k) E.tareas.splice(0, E.tareas.length, ...k); if (p) E.plan.push(...p); __it27.pintar(); }""", [hoteles, traslados, tareas, plan])
    pg.wait_for_timeout(300)
def nums(pg):
    """Lo que ve la persona: tarjeta Hoteles y Traslados de la portada, resumen de Hoteles y el total de Pendientes."""
    tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    st = pg.inner_text('#t-mas [data-sub=stays] .vj-v'); tr = pg.inner_text('#t-mas [data-sub=transport] .vj-v')
    link = pg.inner_text('#t-mas .vj-tareas') if pg.locator('#t-mas .vj-tareas').count() else ''
    m = re.search(r'(\d+) items? to do', link); portada = int(m.group(1)) if m else 0
    sub(pg, 'stays'); resumen = pg.inner_text('#stays-resumen')
    tab(pg, 'falta'); m2 = re.search(r'(\d+) items? to do', pg.inner_text('#t-falta .avance-falta')); falta = int(m2.group(1)) if m2 else 0
    return dict(stays=st, transp=tr, portada=portada, falta=falta, resumen=resumen)
HOT = lambda i, ciudad, d, h, **k: dict(id=f'p9h{i}', ciudad=ciudad, nombre=f'Hotel P9 {i}', desde=d, hasta=h, **k)
with sync_playwright() as p:
    b = p.chromium.launch()
    c, pg, errs = abrir(b)
    # --- viaje vacío
    poner(pg, hoteles=[], traslados=[], tareas=[])
    v = nums(pg)
    ok('S01.1/T09 vacío: la portada dice 0 de 15 noches (no «0 de N ciudades»)', v['stays'] == '0 of 15', v)
    ok('S01.1 vacío: los traslados que exige el itinerario son el denominador aunque no haya registros', re.fullmatch(r'0 of [1-9]\d*', v['transp']) is not None, v)
    ok('C09.1/P05.1 vacío: el total de pendientes de la portada es el mismo de To do', v['portada'] == v['falta'] and v['falta'] > 0, v)
    n_tramos = int(v['transp'].split()[-1])
    sub(pg, 'stays')
    filas = pg.locator('.base-fila')
    ok('C04.1/T09 Hoteles: una fila por base, con sus noches y estado', filas.count() >= 4 and all('0 of' in filas.nth(i).inner_text() for i in range(filas.count())), pg.inner_text('#t-mas')[:300])
    ok('T09 cada base trae sus dos acciones, con ciudad y fecha ya puestas', all(filas.nth(i).locator('[data-a=hotel][data-c][data-d]').count() == 1 and filas.nth(i).locator('[data-a=hotel-ya][data-c][data-d]').count() == 1 for i in range(filas.count())))
    ok('T09 las noches de las bases suman 15', sum(int(re.search(r'0 of (\d+)', filas.nth(i).inner_text()).group(1)) for i in range(filas.count())) == 15)
    # --- hotel parcial
    poner(pg, hoteles=[HOT(1, 'Roma', 3, 5)])
    v = nums(pg)
    ok('C04.1/T13 un hotel de 2 noches: la portada dice 2 de 15, no «listo»', v['stays'] == '2 of 15' and v['resumen'].startswith('2 of 15 nights covered'), v)
    ok('C09.1 parcial: portada y To do siguen dando el mismo número', v['portada'] == v['falta'], v)
    sub(pg, 'stays'); roma = pg.locator('.base-fila[data-base=Roma]')
    ok('C04.1 la base de Roma queda «Partly covered», con 2 de 4 noches', roma.get_attribute('data-estado') == 'parcial' and '2 of 4' in roma.inner_text(), roma.inner_text())
    bt = roma.locator('[data-a=hotel]')
    ok('Q09 «Find hotel» de la base parcial abre en el primer hueco: noche 5 a salida 7', bt.get_attribute('data-d') == '5' and bt.get_attribute('data-h') == '7')
    bt.click(); pg.wait_for_timeout(500)
    ok('Q09/C04.1 el buscador abre con Roma y las fechas del hueco', pg.locator('#bh-c').input_value() == 'Roma' and pg.locator('#bh-a').input_value() == '5' and pg.locator('#bh-b').input_value() == '7')
    pg.select_option('#bh-c', 'Siena'); pg.wait_for_timeout(300)
    a1, b1 = int(pg.locator('#bh-a').input_value()), int(pg.locator('#bh-b').input_value())
    ok('C04.1 cambiar de ciudad precarga las fechas de esa ciudad y la salida es posterior', b1 > a1, (a1, b1))
    opciones = pg.eval_on_selector_all('#bh-b option', 'os => os.map(o => +o.value)')
    ok('C04.1 la salida solo ofrece días posteriores a la primera noche', min(opciones) > a1, opciones)
    pg.select_option('#bh-a', str(b1)); pg.wait_for_timeout(300)
    ok('C04.1 mover la entrada más allá de la salida empuja la salida', int(pg.locator('#bh-b').input_value()) > int(pg.locator('#bh-a').input_value()))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # --- Q03 precios de prueba
    sub(pg, 'stays'); pg.locator('.base-fila [data-a=hotel]').first.click(); pg.wait_for_timeout(500)
    js_fx = "(sandbox) => { __it27.hotelesFixture = async () => ({ sandbox, hoteles: [{ nombre: 'Hotel Uno', total: 300, por_noche: 75, moneda: 'EUR' }, { nombre: 'Hotel Dos', total: 0, disponible: false }] }); }"
    pg.evaluate(js_fx, True); pg.select_option('#bh-h', '3'); pg.wait_for_timeout(1300)
    ok('Q03/T03 con precios de prueba, el rótulo sale en la lista y antes del primer importe',
       pg.locator('#bh-lista .bh-prueba').count() == 1 and pg.evaluate("() => { const a = document.querySelector('#bh-lista .bh-prueba'), p = document.querySelector('#bh-lista li small'); return !!(a.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING); }"), pg.inner_text('#bh-lista'))
    ok('Q03 cada importe de prueba lleva su chip y no se llama «Reservar»', pg.locator('#bh-lista li:not(.no) .chip.prueba').count() == 1 and 'Book' not in pg.inner_text('#bh-lista').replace('Booking', ''), pg.inner_text('#bh-lista'))
    ok('Q03 «sin oferta» en datos de prueba no se dice «no disponible»', 'Not available' not in pg.inner_text('#bh-lista') and 'No offer in the test data' in pg.inner_text('#bh-lista'))
    pg.evaluate(js_fx, False); pg.select_option('#bh-h', '2'); pg.wait_for_timeout(1300)
    ok('Q03 con una respuesta que declara producción, sin rótulo de prueba', pg.locator('#bh-lista .bh-prueba').count() == 0 and pg.locator('#bh-lista .chip.prueba').count() == 0 and pg.locator('#bh-lista li').count() == 2, pg.inner_text('#bh-lista'))
    pg.evaluate("() => { __it27.hotelesFixture = async () => ({ hoteles: [{ nombre: 'Sin dato', total: 90, moneda: 'EUR' }] }); }"); pg.select_option('#bh-h', '1'); pg.wait_for_timeout(1300)
    ok('Q03 si la respuesta no dice el entorno, se trata como de prueba', pg.locator('#bh-lista .bh-prueba').count() == 1)
    pg.evaluate("() => { __it27.hotelesFixture = async () => ({ disponible: false }); }"); pg.select_option('#bh-h', '2'); pg.wait_for_timeout(1300)
    ok('Q03 sin llave: solo enlaces con fechas, sin precio', pg.locator('#bh-lista').inner_text().strip() == '' and pg.locator('#bh-enlaces a[href*="checkin="]').count() == 1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # --- todo cubierto
    poner(pg, hoteles=[])
    sub(pg, 'stays')
    # los hoteles que cubren todo se arman con las bases que muestra la propia pantalla (primera noche y noches de cada una)
    rangos = []
    for i in range(pg.locator('.base-fila').count()):
        f = pg.locator('.base-fila').nth(i); d = int(f.locator('[data-a=hotel]').get_attribute('data-d')); n = int(re.search(r'of (\d+)', f.inner_text()).group(1)); rangos.append((f.get_attribute('data-base'), d, d + n))
    poner(pg, hoteles=[HOT(i, ci, d, h) for i, (ci, d, h) in enumerate(rangos)])
    v = nums(pg)
    ok('C04.1/T13 con hoteles en todas las bases: 15 de 15 noches', v['stays'] == '15 of 15' and v['resumen'].startswith('15 of 15 nights'), (v, rangos))
    ok('C09.1 cubierto: portada y To do coinciden', v['portada'] == v['falta'], v)
    sub(pg, 'stays')
    ok('T13 todas las bases salen «Covered»', pg.locator('.base-fila[data-estado=cubierta]').count() == pg.locator('.base-fila').count())
    # --- efectos de alta y baja
    poner(pg, hoteles=[HOT(1, 'Roma', 3, 5)]); antes = nums(pg)
    pg.evaluate("() => { __it27.E.hoteles.push({ id: 'p9h9', ciudad: 'Roma', nombre: 'Hotel P9 Extra', desde: 5, hasta: 7, confirmacion: 'P9-1' }); __it27.pintar(); }"); pg.wait_for_timeout(300)
    despues = nums(pg)
    ok('Schema 03 alta de hotel: cobertura 4 de 15 en portada, Hoteles y menos pendientes en To do', despues['stays'] == '4 of 15' and despues['falta'] < antes['falta'] and despues['portada'] == despues['falta'], (antes, despues))
    pg.evaluate("() => { __it27.E.hoteles.find(h => h.id === 'p9h9').borrado = new Date().toISOString(); __it27.pintar(); }"); pg.wait_for_timeout(300)
    quitado = nums(pg)
    ok('Schema 03 quitar el hotel: vuelve a 2 de 15 y los pendientes a lo de antes', quitado['stays'] == '2 of 15' and quitado['falta'] == antes['falta'] and quitado['portada'] == antes['portada'], (antes, quitado))
    # --- fila de prueba
    pg.evaluate("() => { __it27.E.hoteles.push({ id: 'p9q', ciudad: 'Roma', nombre: 'Hotel QA', desde: 3, hasta: 18, origen: 'prueba' }); __it27.pintar(); }"); pg.wait_for_timeout(300)
    qa = nums(pg)
    ok('Q07/T07 un hotel de prueba que abarca todo el viaje no cambia la cobertura ni los pendientes', qa['stays'] == antes['stays'] and qa['falta'] == antes['falta'] and qa['portada'] == antes['portada'], (antes, qa))
    sub(pg, 'stays')
    ok('T36 la fila de prueba sigue visible y con rótulo «Test»', pg.locator('.hall.es-prueba .chip.prueba').count() == 1 and 'Hotel QA' in pg.inner_text('#t-mas'))
    # --- C04.3 distancia del hotel al centro de lo planeado (solo con coordenadas; sin coordenadas de estaciones no se mide a la estación)
    pg.evaluate("""() => { const E = __it27.E; E.hoteles.splice(0, E.hoteles.length, { id: 'p9c', ciudad: 'Roma', nombre: 'Hotel Con Coordenadas', desde: 3, hasta: 7, lat: 41.9000, lng: 12.4800 }, { id: 'p9d', ciudad: 'Florencia', nombre: 'Hotel Sin Coordenadas', desde: 7, hasta: 9 });
      window.__planP9 = E.plan.splice(0, E.plan.length); E.plan.push({ id: 'p9pl', d: 4, h: '10:00', quien: 'ambos', txt: 'Parada P9', lat: 41.9100, lng: 12.4800, origen: 'manual' }, { id: 'p9pq', d: 5, h: '10:00', quien: 'ambos', txt: 'Parada QA lejana', lat: 43.0, lng: 11.0, origen: 'prueba' }); __it27.pintar(); }"""); pg.wait_for_timeout(300)
    sub(pg, 'stays'); filas_h = pg.locator('.hall:has(b:text("Hotel Con Coordenadas"))').inner_text(); sin_h = pg.locator('.hall:has(b:text("Hotel Sin Coordenadas"))').inner_text()
    ok('C04.3 con coordenadas: distancia en línea recta al centro de lo planeado (la parada de prueba no cuenta)', 'in a straight line from the middle of your' in filas_h and re.search(r'about 1\.1 km|about 1\.[01] km', filas_h), filas_h)
    ok('C04.3 sin coordenadas no se inventa ninguna distancia', 'straight line' not in sin_h, sin_h)
    pg.evaluate("() => { const E = __it27.E; E.plan.splice(0, E.plan.length, ...window.__planP9); __it27.pintar(); }")
    # --- sin doble conteo
    pg.evaluate("() => { const E = __it27.E; E.hoteles.splice(0); E.tareas.splice(0); __it27.pintar(); }")
    base = nums(pg)
    info = pg.evaluate("""() => { const a = __it27.E.plan.find(p => p.boleto_obligatorio && !p.reservado); return a ? { id: a.id, txt: a.txt, d: a.d } : null; }""")
    ok('S01.3 hay una actividad con entrada obligatoria en la demo para probar el cruce', info is not None, info)
    if info:
        iso = f"2032-05-{info['d']:02d}"
        pg.evaluate("([t, f]) => { __it27.E.tareas.push({ id: 'p9t1', txt: 'Comprar entrada ' + t, dueno: 'ambos', fecha: f }); __it27.pintar(); }", [info['txt'], iso]); pg.wait_for_timeout(300)
        junto = nums(pg)
        ok('S01.3/P02.1 la tarea con la misma actividad y fecha se cuenta una vez (el total no sube)', junto['falta'] == base['falta'] and junto['portada'] == base['falta'], (base, junto))
        tab(pg, 'falta')
        ok('S01.3 se muestra junto al aviso, no como fila suelta, y dice que marcarla no registra la reserva', pg.locator('#t-falta .liga-tarea[data-ligada=p9t1]').count() == 1 and 'does not register the booking' in pg.inner_text('#t-falta'))
        pg.evaluate("([id, f]) => { const t = __it27.E.tareas.find(x => x.id === id); t.fecha = f; __it27.pintar(); }", ['p9t1', '2032-05-17']); pg.wait_for_timeout(300)
        dudoso = nums(pg)
        ok('S01.3 con otra fecha es «posible repetido»: se cuentan las dos y no se fusiona', dudoso['falta'] == base['falta'] + 1 and dudoso['portada'] == dudoso['falta'], (base, dudoso))
        tab(pg, 'falta')
        # w_todo_trip (A2): con la fecha distinta hay UN solo aviso «Possible duplicate» (en la tarea, con las dos salidas para conciliar), no uno en el aviso y otro en la tarea.
        ok('S01.3/A2 la fecha distinta lleva un solo rótulo «Possible duplicate», que dice que las fechas no coinciden', pg.locator('#t-falta .chip.posible').count() == 1 and 'The dates do not match' in pg.inner_text('#t-falta'))
        pg.evaluate("() => { const t = __it27.E.tareas.find(x => x.id === 'p9t1'); t.hecho = true; t.fecha = null; __it27.pintar(); }"); pg.wait_for_timeout(300)
        hecha = nums(pg)
        ok('S01.3 una tarea hecha no confirma la reserva: el pendiente sigue', hecha['falta'] == base['falta'], (base, hecha))
    # --- no requiere boleto
    pg.evaluate("() => { __it27.E.traslados.splice(0); __it27.pintar(); }"); pg.wait_for_timeout(200)
    antes_t = nums(pg); sub(pg, 'transport')
    boton = pg.locator('[data-tras-sinnec]').first
    ok('S01.1 un tramo sin boleto ofrece decir «No ticket needed»', boton.count() == 1)
    boton.click(); pg.wait_for_timeout(700)
    despues_t = nums(pg)
    ok('S01.1 decirlo resuelve el tramo: 1 más resuelto y 1 pendiente menos, igual en portada y To do', int(despues_t['transp'].split()[0]) == int(antes_t['transp'].split()[0]) + 1 and despues_t['falta'] == antes_t['falta'] - 1 and despues_t['portada'] == despues_t['falta'], (antes_t, despues_t))
    ok('S01.1 sin errores de JavaScript hasta aquí', not errs, errs)
    c.close()
    # --- idioma es
    c, pg, errs = abrir(b, 'es')
    poner(pg, hoteles=[HOT(1, 'Roma', 3, 5)], traslados=[], tareas=[])
    tab(pg, 'mas'); txt = pg.inner_text('#t-mas')
    ok('es: portada con noches y traslados en español', '2 de 15' in txt and 'noches con hotel' in txt and 'traslados resueltos' in txt, txt[:300])
    sub(pg, 'stays'); txt = pg.inner_text('#t-mas')
    ok('es: Hoteles dice noches cubiertas y estado en español', '2 de 15 noches cubiertas' in txt and 'Cubierta en parte' in txt and 'Ya reservé' in txt, txt[:400])
    pg.locator('.base-fila [data-a=hotel]').first.click(); pg.wait_for_timeout(500)
    pg.evaluate("() => { __it27.hotelesFixture = async () => ({ sandbox: true, hoteles: [{ nombre: 'Hotel Uno', total: 300, moneda: 'EUR' }] }); }"); pg.select_option('#bh-h', '3'); pg.wait_for_timeout(1300)
    ok('es: rótulo y chip de precios de prueba en español', 'Precios de prueba' in pg.inner_text('#bh-lista') and 'Precio de prueba' in pg.inner_text('#bh-lista'), pg.inner_text('#bh-lista'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    ok('es: sin errores de JavaScript', not errs, errs)
    c.close()
    # --- anchos
    for ancho in (360, 390):
        c, pg, errs = abrir(b, 'en', ancho)
        poner(pg, hoteles=[HOT(1, 'Roma', 3, 5)])
        for nombre, ir in (('Viaje', lambda: (tab(pg, 'mas'), pg.locator('#t-mas [data-volver]').count() and pg.click('#t-mas [data-volver]'))), ('Hoteles', lambda: sub(pg, 'stays')), ('Pendientes', lambda: tab(pg, 'falta'))):
            ir(); pg.wait_for_timeout(250)
            ok(f'{ancho}px {nombre}: sin desborde horizontal', pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"))
        sub(pg, 'stays'); pg.locator('.base-fila [data-a=hotel]').first.click(); pg.wait_for_timeout(500)
        pg.evaluate("() => { __it27.hotelesFixture = async () => ({ sandbox: true, hoteles: [{ nombre: 'Hotel con un nombre bastante largo para probar el ajuste', total: 1234.5, por_noche: 308.6, moneda: 'EUR' }] }); }"); pg.select_option('#bh-h', '3'); pg.wait_for_timeout(1300)
        ok(f'{ancho}px buscador con precios de prueba: sin desborde', pg.evaluate("document.querySelector('#dlg-f').scrollWidth <= document.querySelector('#dlg-f').clientWidth + 1"), pg.evaluate("[document.querySelector('#dlg-f').scrollWidth, document.querySelector('#dlg-f').clientWidth]"))
        ok(f'{ancho}px sin errores de JavaScript', not errs, errs)
        c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas} comprobaciones')
sys.exit(1 if fallas else 0)
