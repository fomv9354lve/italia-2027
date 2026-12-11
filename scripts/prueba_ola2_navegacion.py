# Ola 2 · paquete D (navegación y robustez): botón Atrás, insignia de Más, confirmación propia, «Te toca» por rol,
# llaves de la demo aisladas, aviso de copia local, historial al abrir su panel e insignia de Pendientes explicada.
# Correr SOLO: BASE=http://localhost:8784 python3 scripts/prueba_ola2_navegacion.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8784'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, ancho=390, alto=844, previo=True, extra=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', device_scale_factor=2)
    if previo: c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); pg.errs = []; pg.nativos = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
    pg.on('dialog', lambda d: (pg.nativos.append(d.type + ': ' + d.message[:60]), d.accept()))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente{extra}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def toca(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
def atras(pg): pg.go_back(); pg.wait_for_timeout(500)
TABA = "document.body.dataset.tab"; DLG = "document.querySelector('#dlg').open"; HOJA = "!!document.querySelector('#hoja .hj-cerrar')"
ENTRADAS = "history.length"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('B8 · Atrás por pestañas')
    c, pg = abrir(b); h0 = pg.evaluate(ENTRADAS)
    tab(pg, 'falta'); tab(pg, 'mas')
    ok('cada cambio de pestaña añade una entrada de historial', pg.evaluate(ENTRADAS) == h0 + 2, (h0, pg.evaluate(ENTRADAS)))
    ok('la dirección conserva sus parámetros (?demo&asistente)', pg.evaluate("location.search") == '?demo&asistente', pg.evaluate("location.search"))
    atras(pg); ok('Atrás: de Más vuelve a Pendientes', pg.evaluate(TABA) == 'falta', pg.evaluate(TABA))
    atras(pg); ok('Atrás: de Pendientes vuelve a Día', pg.evaluate(TABA) == 'dia', pg.evaluate(TABA))
    ok('la app sigue a la vista, la dirección intacta', pg.evaluate("!document.querySelector('#app').hidden && location.search") == '?demo&asistente')
    pg.go_forward(); pg.wait_for_timeout(500); ok('Adelante vuelve a Pendientes', pg.evaluate(TABA) == 'falta', pg.evaluate(TABA))
    atras(pg)
    ok('sin errores', not pg.errs, pg.errs[:3]); atras(pg)
    ok('desde la pestaña inicial, Atrás sale de la app (no se queda atrapado)', 'localhost' not in pg.url, pg.url); c.close()

    print('B8 · Atrás con un diálogo abierto')
    c, pg = abrir(b); dia(pg, 3); tab(pg, 'gastos'); h1 = pg.evaluate(ENTRADAS)
    pg.evaluate("document.querySelector('#t-gastos [data-edp]').click()"); pg.wait_for_timeout(400)
    ok('abrir un diálogo añade una entrada', pg.evaluate(DLG) and pg.evaluate(ENTRADAS) == h1 + 1, (pg.evaluate(DLG), h1, pg.evaluate(ENTRADAS)))
    atras(pg); ok('Atrás cierra el diálogo y se queda en la misma pestaña', not pg.evaluate(DLG) and pg.evaluate(TABA) == 'gastos', (pg.evaluate(DLG), pg.evaluate(TABA)))
    atras(pg); ok('un segundo Atrás sí vuelve a la pestaña anterior (Día)', pg.evaluate(TABA) == 'dia', pg.evaluate(TABA))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('B8 · cerrar con su botón o con Escape no deja entradas fantasma')
    c, pg = abrir(b); dia(pg, 3); tab(pg, 'gastos')
    pg.evaluate("document.querySelector('#t-gastos [data-edp]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#dlg-f [value=no]').click()"); pg.wait_for_timeout(600)
    atras(pg); ok('Cancelar y un solo Atrás: vuelve a Día (sin pulsar dos veces)', pg.evaluate(TABA) == 'dia', pg.evaluate(TABA))
    tab(pg, 'gastos'); pg.evaluate("document.querySelector('#t-gastos [data-edp]').click()"); pg.wait_for_timeout(400)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    ok('Escape cierra el diálogo', not pg.evaluate(DLG))
    atras(pg); ok('Escape y un solo Atrás: vuelve a Día', pg.evaluate(TABA) == 'dia', pg.evaluate(TABA))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('B8 · Atrás con una hoja abierta')
    c, pg = abrir(b); dv = None
    for d in range(3, 19):
        dia(pg, d)
        if pg.evaluate("!!document.querySelector('#t-dia [data-ficha]')"): dv = d; break
    ok('la demo ofrece una recomendación para abrir su hoja', dv is not None, dv)
    if dv:
        h2 = pg.evaluate(ENTRADAS); toca(pg, '#t-dia [data-ficha]'); pg.wait_for_timeout(400)
        ok('abrir la hoja añade una entrada', pg.evaluate(HOJA) and pg.evaluate(ENTRADAS) == h2 + 1, (pg.evaluate(HOJA), h2, pg.evaluate(ENTRADAS)))
        foto(pg, 'd_hoja'); atras(pg)
        ok('Atrás cierra la hoja y deja el día', not pg.evaluate(HOJA) and pg.evaluate(TABA) == 'dia', (pg.evaluate(HOJA), pg.evaluate(TABA)))
        toca(pg, '#t-dia [data-ficha]'); pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
        ok('Escape cierra la hoja', not pg.evaluate(HOJA)); h3 = pg.evaluate(ENTRADAS)
        ok('sin errores', not pg.errs, pg.errs[:3]); atras(pg)
        ok('y un solo Atrás ya sale del día (sin entrada fantasma de la hoja)', 'localhost' not in pg.url, pg.url)
    c.close()

    print('B8 · alerta y recarga')
    c, pg = abrir(b); tab(pg, 'mas')
    pg.evaluate("window.__it27.E.por_confirmar.push({ id: 'pc-x', tipo: 'pago', estado: 'pendiente', motivo: 'Unclear payment', propuesta: { monto: 10, moneda: 'EUR', comercio: 'Bar' } })"); pg.evaluate("window.__it27.pintar()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('[data-bandeja=\"pc-x\"][data-accion=\"confirmar\"]')?.click()"); pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    ok('tras recargar la app se ve y funciona', pg.evaluate("!document.querySelector('#app').hidden && !!document.body.dataset.tab"), pg.url)
    tab(pg, 'falta'); atras(pg); ok('tras recargar, Atrás sigue en pie (pestaña anterior)', pg.evaluate(TABA) in ('dia', 'mas') and pg.evaluate("!document.querySelector('#app').hidden"), pg.evaluate(TABA))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('B19 · la pestaña Más lleva la insignia de «To confirm»')
    c, pg = abrir(b)
    ins = lambda t: pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"] .n')?.innerText || ''")
    n0 = pg.evaluate("window.__it27.E.por_confirmar.filter(x => x.estado === 'pendiente').length")
    ok('la demo ya trae por confirmar y Más lleva su insignia con ese número', n0 > 0 and ins('mas') == str(n0), (n0, ins('mas')))
    pg.evaluate("window.__it27.E.por_confirmar.push({ id: 'pc-1', tipo: 'pago', estado: 'pendiente', motivo: 'Unclear payment', propuesta: { monto: 10, moneda: 'EUR', comercio: 'Bar' } }, { id: 'pc-2', tipo: 'pago', estado: 'pendiente', motivo: 'Another', propuesta: { monto: 5, moneda: 'EUR', comercio: 'Cafe' } }); window.__it27.pintar()"); pg.wait_for_timeout(300)
    ok('con 2 más por confirmar, la insignia sube en 2', ins('mas') == str(n0 + 2), ins('mas'))
    ok('la insignia tiene nombre accesible', 'to confirm' in pg.evaluate("document.querySelector('#tabs [data-t=mas] .n')?.getAttribute('aria-label') || ''"))
    ok('el nombre de la pestaña es «Trip» (ola 3: Más pasó a Viaje)', pg.evaluate("document.querySelector('#tabs [data-t=mas]').firstChild.textContent.trim()") == 'Trip')
    foto(pg, 'd_insignia_mas'); c.close()

    print('B23 · sin confirm() nativo: la app pregunta con su propio diálogo')
    c, pg = abrir(b); pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(400)  # ola 3: las conexiones viven en la cuenta
    toca(pg, '#t-cuenta [data-cred=emitir]'); pg.wait_for_timeout(400); pg.evaluate("document.querySelector('#dlg-f [value=si]').click()"); pg.wait_for_timeout(700)  # ola 5: Conectar pide confirmar antes de emitir
    ok('hay una conexión que revocar', pg.evaluate("!!document.querySelector('#t-cuenta [data-cred=revocar]')"))
    toca(pg, '#t-cuenta [data-cred=revocar]'); pg.wait_for_timeout(400)
    ok('revocar abre el diálogo propio (no uno nativo)', pg.evaluate(DLG) and not pg.nativos and 'Revoke this connection' in pg.inner_text('#dlg'), (pg.nativos, pg.inner_text('#dlg')[:80]))
    foto(pg, 'd_confirmar')
    pg.evaluate("document.querySelector('#dlg-f [value=no]').click()"); pg.wait_for_timeout(500)
    ok('Cancelar no revoca', pg.evaluate("!!document.querySelector('#t-cuenta [data-cred=revocar]')"))
    toca(pg, '#t-cuenta [data-cred=revocar]'); n = pg.evaluate("document.querySelectorAll('#t-cuenta [data-cred=revocar]').length")
    pg.evaluate("document.querySelector('#dlg-f [value=si]').click()"); pg.wait_for_timeout(700)
    ok('Confirmar revoca esa conexión', pg.evaluate("document.querySelectorAll('#t-cuenta [data-cred=revocar]').length") == n - 1, (n, pg.evaluate("document.querySelectorAll('#t-cuenta [data-cred=revocar]').length")))
    ok('en ningún momento salió un diálogo nativo', not pg.nativos, pg.nativos)
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'app.js'), encoding='utf-8').read()
    ok('el código ya no llama a confirm() nativo', not re.search(r'[^\w.]confirm\(', src))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('B25 · «Te toca» se decide por responsable, no por el nombre dentro del texto')
    c, pg = abrir(b); tab(pg, 'falta')
    pg.evaluate("""(() => { const a = window.__it27, mk = (id, txt, h, quien) => a.cambio({ table: 'plan', eventType: 'INSERT', new: { id, d: 4, h, quien, txt, dur_min: 120 } });
      mk('b25-1', 'Dinner with Teo', '22:00', 'lau'); mk('b25-2', 'Cinema', '23:00', 'lau'); mk('b25-3', 'Opera night', '22:00', 'osv'); mk('b25-4', 'Gelato run', '23:00', 'osv'); a.pintar(); })()""")
    pg.wait_for_timeout(500)
    filas = pg.evaluate("[...document.querySelectorAll('#t-falta .hall.fila')].map(e => ({ t: e.textContent.replace(/\\s+/g, ' '), tuyo: !!e.querySelector('.chip.tuyo') }))")
    ajena = [f for f in filas if 'Dinner with Teo' in f['t'] and 'overlap' in f['t']]; propia = [f for f in filas if 'Opera night' in f['t'] and 'overlap' in f['t']]
    ok('un choque de horario de Mia que nombra a Teo en el texto NO es «Your turn» para Teo', bool(ajena) and not ajena[0]['tuyo'], [f['t'][:90] for f in filas][:8])
    ok('un choque de horario de Teo, sin su nombre en el texto de los puntos, SÍ es «Your turn»', bool(propia) and propia[0]['tuyo'], [f['t'][:90] for f in filas][:8])
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('B27 · la demo guarda con prefijo y no pisa las llaves de la cuenta real')
    c, pg = abrir(b, previo=False)
    tab(pg, 'falta')
    llaves = pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('it27'))")
    ok('la demo no escribió «it27-bienvenida-*» ni «it27-vistos-*»', not [k for k in llaves if k.startswith('it27-bienvenida') or k.startswith('it27-vistos')], llaves)
    ok('sí escribió sus llaves con prefijo («it27d-vistos-…», «it27d-bienvenida-…»)', any(k.startswith('it27d-vistos-') for k in llaves) and any(k.startswith('it27d-bienvenida-') for k in llaves), llaves)
    c.close()
    c, pg = abrir(b)  # compatibilidad: las pruebas antiguas fijan «it27-idioma» y «it27-bienvenida-osv» antes de abrir la demo
    ok('compatibilidad: la demo respeta «it27-idioma» y «it27-bienvenida-osv» fijados de antemano', pg.evaluate("document.documentElement.lang") == 'en' and pg.evaluate("!document.querySelector('.bienv-card')"))
    pg.evaluate("localStorage.setItem('it27-idioma', 'en')")
    pg.evaluate("[...document.querySelectorAll('#t-mas [data-idioma], [data-lang]')].length")
    c.close()

    print('B28 · «Ver el viaje» repinta')
    c, pg = abrir(b, previo=False, extra='&bienvenida')
    ok('la tarjeta de bienvenida aparece', pg.evaluate("!!document.querySelector('.bienv-card')"))
    pg.evaluate("document.querySelector('#dia').insertAdjacentHTML('beforeend', '<i id=\"marca-b28\"></i>')")
    pg.evaluate("document.querySelector('[data-bienv=ver]').click()"); pg.wait_for_timeout(400)
    ok('al pulsar «See the trip» la tarjeta se va y el día se repinta', pg.evaluate("!document.querySelector('.bienv-card') && !document.querySelector('#marca-b28')"), pg.evaluate("[!!document.querySelector('.bienv-card'), !!document.querySelector('#marca-b28')]"))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('B30 · si la copia local no cabe, se avisa una sola vez')
    c, pg = abrir(b)
    pg.evaluate("window.__it27.avisoCacheLlena(); window.__it27.avisoCacheLlena(); window.__it27.avisoCacheLlena()"); pg.wait_for_timeout(300)
    t = pg.inner_text('#toast'); ok('el aviso es veraz y discreto', 'local copy' in t and 'still works' in t, t)
    pg.evaluate("document.querySelector('#toast').textContent = ''"); pg.evaluate("window.__it27.avisoCacheLlena()"); pg.wait_for_timeout(200)
    ok('no se repite en los cambios siguientes', 'local copy' not in pg.inner_text('#toast'), pg.inner_text('#toast'))
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'app.js'), encoding='utf-8').read()
    ok('guardarCache avisa en su catch (ya no es un catch mudo)', 'catch { avisoCacheLlena(); }' in src)
    c.close()

    print('B22 · el historial se pide al abrir su panel, no en cada repintado')
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'app.js'), encoding='utf-8').read()
    i = src.index('async function pMas()'); f = src[i:src.index('\nasync function ', i + 10) if '\nasync function ' in src[i + 10:] else i + 9000]
    ok("pMas ya no consulta «bitacora» directamente", "from('bitacora')" not in src[i:i + src[i:].index('\n}\n')], '')
    # ola 3: el historial tiene su pantalla (Viaje → Actividad); se pide solo al abrirla
    ok('la consulta vive en cargarHistorial y se pide solo al abrir «Actividad»', "if (VSUB === 'actividad') cargarHistorial();" in src and 'async function cargarHistorial' in src and src.count("select('tabla,fila,accion,quien,t,antes,despues')") == 1 and src.count("from('bitacora')") == 2)
    # p_trip_stays: la portada de Trip lee además el último cambio (una consulta aparte con histLista); el historial completo sigue en cargarHistorial
    c, pg = abrir(b); tab(pg, 'mas')
    ok('Viaje no trae el historial en su inicio', not pg.evaluate("!!document.querySelector('#d-hist')"))
    ok('abrir «Actividad» en la demo (sin servidor) no falla', (toca(pg, '#t-mas [data-sub=actividad]'), not pg.errs and pg.evaluate("!!document.querySelector('#d-hist #bit')"))[1], pg.errs[:2]); c.close()

    print('#9 · la insignia de Pendientes dice qué cuenta')
    c, pg = abrir(b)
    n = pg.evaluate("document.querySelector('#tabs [data-t=falta] .n')?.innerText || ''"); et = pg.evaluate("document.querySelector('#tabs [data-t=falta] .n')?.getAttribute('aria-label') || ''")
    ok('la insignia nombra lo que cuenta («urgent, new since your last visit»)', n != '' and 'urgent' in et and 'new since your last visit' in et, (n, et))
    tab(pg, 'falta'); t = pg.inner_text('#t-falta'); m = re.search(r'(\d+) important items? (?:is|are) new since your last visit', t)
    # w_todo_trip A4: se quitó el párrafo que explicaba la insignia; el total se dice en su propio renglón («N items to do») y cuenta todos, no solo los nuevos
    mt = re.search(r'(\d+) items? to do', t)
    ok('Pendientes explica cuántos son nuevos y que el total cuenta todos', bool(m) and m.group(1) == n and bool(mt) and int(mt.group(1)) >= int(n), (n, t[:300]))
    foto(pg, 'd_pendientes'); tab(pg, 'dia'); tab(pg, 'falta')
    ok('al volver sin cambios, ya no hay nuevos', not re.search(r'new since your last visit', pg.inner_text('#t-falta')), pg.inner_text('#t-falta')[:200])
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} mal'); sys.exit(1 if fallas else 0)
