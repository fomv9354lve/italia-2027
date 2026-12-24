# Pruebas de interfaz de la auditoría del 9-dic (modo demo, sin backend). Requiere: python3 con playwright y un servidor en la raíz del proyecto.
# Correr: python3 scripts/prueba_auditoria_app.py   (BASE=http://localhost:8728 por omisión)
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); fallas = []; hechas = 0
def ok(nombre, cond, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if cond else '  ✗ ') + nombre + ('' if cond else f'   {extra}'))
    if not cond: fallas.append(nombre)
RATES = json.dumps({'rates': {'CAD': 1.5, 'MXN': 20.5, 'USD': 1.08}})
def _cotiza(r):
    # v53 (ARQ-03): el cliente exige respuesta como la real (base EUR, fecha del día pedido, una moneda); una sin fecha o base queda sin convertir a propósito
    m = re.search(r'/v1/(\d{4}-\d{2}-\d{2})\?from=EUR&symbols=([A-Z]{3})', r.request.url)
    if not m: return r.fulfill(status=200, content_type='application/json', body=RATES)
    r.fulfill(status=200, content_type='application/json', body=json.dumps({'amount': 1, 'base': 'EUR', 'date': m.group(1), 'rates': {m.group(2): json.loads(RATES)['rates'][m.group(2)]}}))
def abrir(b, yo='osv', offline=False, pre=None, reloj=None):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block')
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
    pg = c.new_page(); errs = []
    if reloj: pg.clock.set_fixed_time(reloj)  # los controles en vivo (voy tarde, ubicación) solo existen el día en curso
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
    if pre: pre(pg)
    pg.route('https://api.frankfurter.dev/**', _cotiza)
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort())
    pg.set_default_timeout(8000)
    pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else ''))
    # v52: esperar a que la app arranque; con la máquina cargada 1.2 s fijos no alcanzaban y #tabs seguía oculto (falla en tab(pg,'comer'), línea 80 en v51)
    pg.wait_for_selector('#app:not([hidden])', state='visible', timeout=45000); pg.wait_for_timeout(600)
    return c, pg, errs
RAIZ = os.path.join(os.path.dirname(__file__), '..')
def muestra_js(): return open(os.path.join(RAIZ, 'web', 'muestra.js'), encoding='utf-8').read()
def con_extra(pg, plan=None, entorno=None):
    # la demo ya no es datos/demo.json sino web/muestra.js (módulo): se sirve con pasos extra en el plan y avisos del vigía
    def servir(r):
        js = muestra_js()
        if plan: js = js.replace('"plan": [', '"plan": [' + ','.join(json.dumps(x) for x in plan) + ',', 1)
        if entorno: js = js.replace('export default {', 'export default {\n "entorno": ' + json.dumps(entorno) + ',', 1)
        r.fulfill(status=200, content_type='application/javascript', body=js)
    pg.route('**/web/muestra.js', servir)
def muestra(pg): return pg.evaluate("import('/web/muestra.js').then(m => m.default)")
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(250)
def dia(pg, d): pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(250)
def sin_errores(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e and 'maplibre' not in e.lower()]
# Ola 3: «Más» pasó a «Viaje» (pantallas por tarjeta), Pendientes (tareas) y la cuenta (avatar); este ayudante junta sus textos como la vieja página única.
def todo_viaje(pg):
    partes = []
    for sub in ('stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'):
        pg.evaluate("document.querySelector('#tabs [data-t=mas]').click()"); pg.wait_for_timeout(250)
        pg.evaluate(f"document.querySelector('#t-mas [data-sub={sub}]').click()"); pg.wait_for_timeout(250)
        partes.append(pg.evaluate("(() => { document.querySelectorAll('#t-mas details').forEach(d => d.open = true); return document.querySelector('#t-mas').innerText; })()"))
    pg.evaluate("document.querySelector('#tabs [data-t=falta]').click()"); pg.wait_for_timeout(300); partes.append(pg.evaluate("document.querySelector('#t-falta').innerText"))
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300)
    partes.append(pg.evaluate("(() => { document.querySelectorAll('#t-cuenta details').forEach(d => d.open = true); return document.querySelector('#t-cuenta').innerText; })()"))
    pg.evaluate("document.querySelector('#tabs [data-t=mas]').click()"); pg.wait_for_timeout(250)
    return '\n'.join(partes)
with sync_playwright() as p:
    b = p.chromium.launch()
    print('Consola sin errores (un error en pintar() deja la pestaña en blanco)')
    for yo in ('osv', 'lau'):
        c, pg, errs = abrir(b, yo)
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'): tab(pg, t)
        ok(f'?demo yo={yo}: sin errores de consola en las 5 pestañas', not sin_errores(errs), sin_errores(errs)); c.close()

    print('A8 aTi no toca contenido')
    c, pg, errs = abrir(b, 'lau'); dia(pg, 3); txt = pg.inner_text('#dia')
    ok('Mia (rol lau) ve «Mia lands at Fiumicino» intacto (campo txt_en), no «you lands»', 'Mia lands at Fiumicino' in txt and 'you lands' not in txt, txt[:300]); c.close()

    print('A7 recomendaciones')
    c, pg, errs = abrir(b, 'osv'); dia(pg, 3); pg.wait_for_selector('.reco', timeout=8000); r = pg.inner_text('#dia')
    ok('Teo (rol osv) no ve la frase con el nombre abreviado de los datos viejos (los nombres salen de miembros)', not re.search(r"Os" r"v(aldo)?'s pick", r), r[-900:])
    # un lugar de recomendaciones de la muestra que cierre un día fijo: Peggy Guggenheim cierra los martes (Venecia; el 11 y el 18 de mayo de 2032 son martes, el 17 es lunes)
    recos = muestra(pg)['recomendaciones']
    cl = next(r for r in recos if r['ciudad'] == 'Venecia' and r.get('cierra') == 'Tuesdays')
    dia(pg, 18); pg.wait_for_selector('.reco', timeout=8000); tarj = pg.locator('.reco', has_text=cl['nombre'])
    ok(f"{cl['nombre']} el martes 18: «Closed that day» y sin «Add to the day»", 'Closed that day' in tarj.inner_text() and tarj.locator('[data-reco]').count() == 0)
    dia(pg, 17); ok(f"{cl['nombre']} el lunes 17: sí se puede agregar", pg.locator('.reco', has_text=cl['nombre']).locator('[data-reco]').count() == 1)
    con_nota = next((r for r in recos if r['ciudad'] == 'Florencia' and r.get('nota')), None)
    if con_nota:
        dia(pg, 8); ok(f"la nota de dudas de {con_nota['nombre']} se muestra en letra chica", pg.locator('.reco', has_text=con_nota['nombre']).locator('.reco-nota').count() == 1)
    c.close()

    print('A4 fechas')
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'mas'); mas = todo_viaje(pg)
    ok('ETIAS 2032-03-15 sale «March 15» (Toronto), no «March 14»', 'March 15' in mas and 'March 14' not in mas, mas[mas.find('Tasks'):][:200]); c.close()

    print('A6 chip Verificado')
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'comer'); t = pg.locator('#t-comer').text_content()
    ok('Colline Emiliane (QUEDA sin fuente) sale «Place not checked» (ola 1: el bloque «qué se verificó» sustituye al chip suelto)', pg.locator('.verif', has_text='Place not checked').count() >= 1)
    ok('ola 4: un lugar con platos con fuente y fecha sale «Menu checked (fecha)» y ya no «Place checked» genérico', pg.locator('.verif', has_text='Menu checked (').count() >= 1 and pg.locator('.verif', has_text='Place checked').count() == 0); c.close()

    print('A5 votos en la interfaz')
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'comer'); dia(pg, 3)
    pg.evaluate("window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); window.__it27.pintar()"); pg.wait_for_timeout(300)  # ola 4 (C1): votar exige reglas aceptadas
    for lug in ('arm', 'col'):  # en la demo Teo ya había descartado 'tav'
        pg.click(f'button.voto.veto[data-lugar="{lug}"]'); pg.wait_for_timeout(150)
    est = pg.inner_text('.slot .estado')
    ok('todas descartadas: «None left, add another place», no «Tie» ni «No votes yet»', 'None left' in est, est); c.close()

    print('C1 sin señal: el cambio queda en la cola del teléfono, no se pierde y la pantalla no dice «guardado» antes de tiempo')
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'gastos'); n0 = pg.locator('#t-gastos .pago').count()
    pg.context.set_offline(True); pg.evaluate("dispatchEvent(new Event('offline'))")
    pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', '5'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(700)
    ok('sin señal: el formulario se cierra porque el pago ya está a salvo en el teléfono, y se ve en la lista', not pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#t-gastos .pago').count() == n0 + 1)
    ok('sin señal: la pastilla dice «Pending (1)» (title «Pending to send (1)») y NO «Payment saved»', pg.is_visible('#pendientes') and 'Pending (1)' in pg.inner_text('#pendientes') and 'Pending to send (1)' in (pg.get_attribute('#pendientes', 'title') or '') and 'Payment saved' not in pg.inner_text('#toast'), pg.inner_text('#toast'))
    ok('sin señal: la barra avisa «Offline»', pg.is_visible('#offline'))
    pg.click('#yo'); pg.wait_for_timeout(300); pg.click('#t-cuenta [data-con=ubicacion]', force=True); pg.wait_for_timeout(500)
    ok('sin señal: el interruptor se queda en la cola (2 pendientes), sin alerta que borre lo que se hacía (P13 nuevo)', pg.is_checked('#t-cuenta [data-con=ubicacion]') and 'Pending (2)' in pg.inner_text('#pendientes') and 'Pending to send (2)' in (pg.get_attribute('#pendientes', 'title') or '') and not pg.evaluate("document.querySelector('#dlg').open"))
    pg.context.set_offline(False); pg.evaluate("dispatchEvent(new Event('online'))"); pg.wait_for_timeout(1500)
    tab(pg, 'gastos')
    ok('al volver la señal la cola se vacía sola: el chip y el aviso desaparecen y el pago está una sola vez', not pg.is_visible('#pendientes') and not pg.is_visible('#offline') and pg.locator('#t-gastos .pago').count() == n0 + 1, pg.locator('#t-gastos .pago').count())
    ok('sin errores de consola en todo el recorrido sin señal', not sin_errores(errs), sin_errores(errs))
    tab(pg, 'dia'); pg.click('#nuevo-item'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(400)
    ok('formulario vacío: no se guarda ni se cierra', pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#dia .paso').count() == 5)
    pg.click('#dlg-f button[value=no]'); pg.wait_for_timeout(300)
    pg.click('#h-as'); pg.wait_for_timeout(200); pg.click('#dlg-f button[value=no]'); pg.wait_for_timeout(400)
    ok('cerrar el asistente tras un formulario no dispara un guardado viejo', not pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#dia .paso').count() == 5); c.close()

    print('C2 saldo con tipo de cambio real')
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'gastos')
    pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', '150'); pg.select_option('#dlg-f [name=moneda]', 'CAD'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(500)
    g = pg.inner_text('#t-gastos .saldo')
    ok('150 CAD pagados por Teo a mitades: Mia le debe €50 (no €75, ni 150 tomados como EUR)', 'owes you €50' in g, g)
    pg.evaluate("localStorage.removeItem('it27-tc')"); c.close()

    print('C3 editar, borrar, marcar reservado y anotar boleto')
    c, pg, errs = abrir(b, 'osv'); dia(pg, 3)
    pg.click('[data-plan="p5"]'); pg.fill('#dlg-f [name=txt]', 'Drink Kong tarde'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(300)
    ok('editar un renglón del día', 'Drink Kong tarde' in pg.inner_text('#dia'))
    pg.click('[data-plan="p5"]'); pg.click('#dlg-f button[value=borrar]'); pg.wait_for_timeout(300)
    ok('borrar un renglón del día (borrado suave)', 'Drink Kong' not in pg.inner_text('#dia'))
    dia(pg, 5); pg.click('[data-plan="p6"]'); pg.fill('#dlg-f [name=reservado]', 'ABC123'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(300)
    ok('marcar reservado quita «Ticket needed» y muestra «Booked»', 'Booked' in pg.inner_text('#dia') and 'Ticket needed' not in pg.inner_text('#dia'))
    tab(pg, 'falta'); fila = pg.locator('#t-falta .hall', has_text='Rome → Florence').first
    ok('el pendiente de boleto existe', fila.count() == 1)
    fila.click(); pg.wait_for_timeout(250)
    ok('«Add ticket» abre el traslado existente (Rome → Florence ya escrito), no uno nuevo', pg.input_value('#dlg-f [name=de]') == 'Rome' and pg.input_value('#dlg-f [name=a]') == 'Florence')  # ola 5 (LED-249): con la app en inglés el formulario muestra el nombre en inglés; se guarda «Roma»/«Florencia»
    pg.fill('#dlg-f [name=boleto]', 'FR9625'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(300)
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=transport]').click()"); pg.wait_for_timeout(300); tr_ = pg.evaluate("document.querySelector('#t-mas').innerText")  # ola 3: la lista de traslados es Viaje → Transport
    ok('sigue habiendo 1 solo traslado y ya tiene boleto', tr_.count('Rome to Florence') == 1 and 'Ticket confirmed' in tr_ and 'no ticket yet' not in tr_, tr_[:600]); c.close()

    print('Transporte (Más) y tiempos entre puntos del día')
    for idioma in ('en', 'es'):
        c, pg, errs = abrir(b, 'osv')
        if idioma == 'es': pg.evaluate("localStorage['it27-idioma']='es'"); pg.reload(); pg.wait_for_timeout(1200)
        tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=moverse]').click()"); pg.wait_for_selector('details.transp', timeout=8000)
        n = pg.locator('details.transp').count(); mas = pg.evaluate("document.querySelector('#t-mas').innerText")
        ok(f'[{idioma}] Transporte: 7 ciudades con guía y el bloque «entre ciudades» (ola 5)', n == 8, n)
        pg.evaluate("document.querySelectorAll('details.mv-ciudad, details.transp').forEach(d => d.open = true)"); t = pg.inner_text('details.transp >> nth=0') + pg.inner_text('details.transp >> nth=3')
        ok(f'[{idioma}] Roma y Venecia muestran su tarifa oficial de taxi y lo no oficial marcado', ('Starts at' in t or 'Arranca en' in t) and ('Unofficial' in t or 'No oficial' in t), t[:300])
        ok(f'[{idioma}] la ciudad del día abre sola', pg.locator('details.mv-ciudad[open]').count() >= 1)
        if idioma == 'en':
            ok('[en] Transporte sin prosa en español', not re.search(r'\b(Tap&Go: se|Leonardo Express a|Preguntar en)', t), t[:300])
        c.close()
    c, pg, errs = abrir(b, 'osv'); dia(pg, 3)
    ok('día 3: «~N min walk» entre Panteón y Drink Kong, una sola aproximación (sin «approx.» ni «estimate»), con «Directions»', re.search(r'~\d+ min walk', pg.inner_text('#dia')) and 'approx' not in pg.locator('.tramo').first.inner_text() and 'estimate' not in pg.locator('.tramo').first.inner_text() and pg.locator('.tramo a').first.inner_text() == 'Directions' and pg.locator('.tramo a').first.get_attribute('href').startswith('https://www.google.com/maps/dir/'), pg.inner_text('#dia')[:500]); c.close()
    # plan con dos puntos lejanos el mismo día: taxi con la tarifa oficial de Roma
    PLAN_TX = [{'id': 'tx1', 'd': 4, 'h': '09:00', 'quien': 'ambos', 'txt': 'Galleria Borghese', 'lat': 41.9142, 'lng': 12.4921}, {'id': 'tx2', 'd': 4, 'h': '12:00', 'quien': 'ambos', 'txt': 'EUR lunch', 'lat': 41.83, 'lng': 12.47}]
    c, pg, errs = abrir(b, 'osv', pre=lambda pg: con_extra(pg, plan=PLAN_TX))
    dia(pg, 4); tr_t = pg.locator('.tramo').first.inner_text()
    ok('más de 2 km: «~N min by taxi, about €X» con tarifa oficial', re.search(r'~\d+ min by taxi, about €\d+', tr_t) is not None, tr_t)
    ok('sin errores de consola', not sin_errores(errs), sin_errores(errs)); c.close()

    print('Hilo v2: separarse, reencontrarse, firme y flexible, tramos libres, Ahora, vigía, búsqueda y tarjeta')
    c, pg, errs = abrir(b, 'osv'); dia(pg, 3); d3 = pg.inner_text('#dia')
    ok('día 3: aparece «Time on your own» y «Meet up» (el rombo de reencuentro con su hora)', 'time on your own' in d3.lower() and pg.locator('.paso.reenc').count() == 1 and re.search(r'\d\d:\d\d', pg.locator('.paso.reenc > .h').first.inner_text()) and pg.evaluate("""(() => { const p = document.querySelector('.paso.reenc').cloneNode(true); p.querySelectorAll('.llegada-tras-aterrizaje').forEach(x => x.remove()); return p.textContent.split(document.querySelector('.paso.reenc > .h').textContent).length - 1; })()""") == 1, d3[:400])  # v52: el aviso de aterrizaje de v51 («…not at 11:00») repite la hora a propósito; se cuenta la hora fuera de ese aviso
    ok('tramo libre punteado con «+ add something of your own» (solo en el carril propio de Teo; ola 4: tras el aterrizaje hay además la fila de margen, también punteada, y el tiempo libre empieza al terminarla)', pg.locator('.libre-fila.osv .hj-mas').count() == 1 and pg.locator('.libre-fila.lau .hj-mas').count() == 0 and pg.locator('.libre-fila.osv:not(.margen-aterrizaje) .riel i.pun').count() == 1 and pg.locator('.libre-fila.osv.margen-aterrizaje .riel i.pun').count() == 1, d3[:300])
    ok('sin reserva: ya no se rotula «Flexible» (no informaba nada); sigue «Edit»; sin errores', pg.locator('.paso .chip', has_text='Flexible').count() == 0 and 'Edit' in d3 and not sin_errores(errs), sin_errores(errs))
    pg.click('.libre-fila.osv .hj-mas'); pg.wait_for_timeout(500)
    ok('«+ agregar algo tuyo» abre la búsqueda (enfoque y 6 resultados de ejemplo de Roma: los 3 de siempre y 3 de la ola 1)', pg.evaluate("document.activeElement.id") == 'q-hj' and pg.locator('#res-hj [data-res]').count() == 6)
    pg.fill('#q-hj', 'giol'); pg.wait_for_timeout(600)
    ok('la búsqueda filtra', pg.locator('#res-hj [data-res]').count() == 1)
    pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(300); hoja = pg.inner_text('#hoja')
    ok('la tarjeta trae calificación, precio, horario de ese día y los 4 botones', all(x in hoja for x in ('4.3', '€', 'Hours', 'Add to the day at 09:25', 'Suggest to Mia', 'Book', 'Open in Maps')), hoja)
    pg.click('#hoja [data-hj="reservar"]'); pg.wait_for_timeout(200)
    ok('«Book» pregunta «Did you book?»', 'Did you book?' in pg.inner_text('#hoja'))
    pg.click('#hoja [data-hj="noR"]'); pg.click('#hoja [data-hj="agregar"]'); pg.wait_for_timeout(400)
    ok('Agregar al día: cierra la tarjeta, queda en el carril de Teo a las 09:25 (tras el margen de aterrizaje; ola 4) y puede deshacerse', pg.locator('#hoja').is_hidden() and 'Giolitti' in pg.inner_text('#dia') and pg.locator('#toast button').count() == 1)
    pg.click('#toast button'); pg.wait_for_timeout(300)
    ok('Deshacer lo quita', 'Giolitti' not in pg.inner_text('#dia'))
    # lugar cerrado a la hora propuesta: ofrece la siguiente hora abierta, no lo agrega cerrado
    pg.fill('#q-hj', 'roscioli'); pg.wait_for_timeout(600); pg.click('#res-hj [data-res="0"]'); pg.wait_for_timeout(300); hoja = pg.inner_text('#hoja')
    ok('Roscioli cerrado a la hora propuesta (v57: con el Leonardo Express de 32 min cabe en el hueco de la mañana; LED-243): «opens at 12:30» y el botón ofrece 12:30', re.search(r'Closed at \d\d:\d\d, opens at 12:30', hoja) and 'opens at 12:30' in pg.inner_text('#hoja [data-hj=agregar]'), hoja)
    pg.click('#hoja [data-hj="agregar"]'); pg.wait_for_timeout(400)
    ok('se agrega a las 12:30, no cerrado', pg.locator('.paso .h', has_text='12:30').count() == 1)
    pg.click('#hoja .hj-cerrar') if pg.locator('#hoja').is_visible() else None
    pg.click('.hj-nombre >> nth=0'); pg.wait_for_timeout(300)
    ok('picar un nodo abre la misma tarjeta y Escape la cierra', pg.locator('#hoja .hj-panel').count() == 1 and pg.locator('#hoja').is_visible())
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    ok('Escape cierra la tarjeta', pg.locator('#hoja').is_hidden()); c.close()

    c, pg, errs = abrir(b, 'osv', reloj='2032-05-03T07:00:00Z'); dia(pg, 3)
    # Ola 1 (LED-034): el +10 pide confirmación primero, y con la columna llega_h la hora acordada no se mueve: la llegada (~11:10) va aparte
    pg.click('[data-re="tarde"][data-min="10"]'); pg.wait_for_timeout(300); pg.click('.paso.reenc [data-re="si"]'); pg.wait_for_timeout(600)
    ok('«Running late +10» (confirmado) avisa la llegada ~11:10 en el bloque (estado visible, hora de Italia 11:10)', re.search(r'11:10', pg.inner_text('.paso.reenc')) and pg.locator('.paso.reenc .re-estado:not([hidden])').count() == 1 and re.search(r'Sent to the shared plan|Pending to send', pg.inner_text('.paso.reenc .re-estado')), pg.inner_text('.paso.reenc'))
    pg.click('[data-re="tarde"][data-min="5"]'); pg.wait_for_timeout(300); pg.click('.paso.reenc [data-re="si"]'); pg.wait_for_timeout(600)
    ok('los minutos se acumulan sobre la hora ORIGINAL (+10 y luego +5 = 11:15, no 11:20 ni 11:05)', '11:15' in pg.inner_text('.paso.reenc') and '11:20' not in pg.inner_text('.paso.reenc'), pg.inner_text('.paso.reenc')); c.close()

    # reencuentro con coordenadas: «te faltan N min» con la estimación de tiempos
    DIA_R = 4  # día de la muestra sin plan propio (el 6 ya trae p7-p10): aquí solo van los pasos de la prueba
    PLAN_R = [{'id': 'h1', 'd': DIA_R, 'h': '09:00', 'quien': 'ambos', 'txt': 'Colazione', 'lat': 41.8986, 'lng': 12.4769}, {'id': 'h2', 'd': DIA_R, 'h': '11:00', 'quien': 'osv', 'txt': 'Solo uno', 'lat': 41.8902, 'lng': 12.4922, 'reservado': 'ABC'},
                     {'id': 'h3', 'd': DIA_R, 'h': '11:30', 'quien': 'lau', 'txt': 'Solo otra', 'lat': 41.9029, 'lng': 12.4534}, {'id': 'h4', 'd': DIA_R, 'h': '16:00', 'quien': 'ambos', 'txt': 'Reencuentro en Campo', 'lat': 41.8957, 'lng': 12.4722}]
    ENTORNO_R = [{'id': 'e1', 'tipo': 'huelga', 'ciudad': 'Roma', 'd': DIA_R, 'titulo': {'en': 'Bus strike 9 am to 5 pm', 'es': 'Huelga de bus de 9 a 17 h'}, 'accion': {'en': 'Walk or take the metro', 'es': 'Ve a pie o en metro'}, 'para': 'ambos', 'severidad': 'rojo', 'fuente': 'https://www.atac.roma.it/avvisi', 'revisado': '2032-05-04T16:05:00Z', 'afecta': ['h2']},
                       {'id': 'e2', 'tipo': 'seguridad', 'ciudad': 'Roma', 'd': DIA_R, 'titulo': {'en': 'Pickpockets on bus 64', 'es': 'Carteristas en el bus 64'}, 'accion': {'en': 'Backpack in front', 'es': 'Mochila al frente'}, 'para': 'osv', 'severidad': 'ambar', 'fuente': 'https://example.org/x', 'revisado': '2032-05-04T16:05:00Z'}]
    ruta = lambda pg: con_extra(pg, plan=PLAN_R, entorno=ENTORNO_R)
    for yo in ('osv', 'lau'):
        c, pg, errs = abrir(b, yo, pre=ruta); dia(pg, DIA_R); t6 = pg.inner_text('#dia')
        # Ola 1 (REENCUENTRO-FUTURO): en un día que no es hoy no hay posición: el tiempo es desde el lugar planeado de cada quien, y lo dice
        ok(f'[{yo}] reencuentro con coordenadas: «from «lugar»: ~N min» para los dos, entre lugares planeados', len(re.findall(r'from «[^»]+»: ~\d+ min', pg.locator('.paso.reenc').inner_text())) == 2 and 'planned places' in pg.locator('.paso.reenc').inner_text(), pg.locator('.paso.reenc').inner_text())
        ok(f'[{yo}] firme: chip «Booked» con candado y nodo sólido; sin reserva, nodo hueco y sin rótulo «Flexible»', pg.locator('.paso', has=pg.locator('h3', has_text='Solo uno')).locator('.chip.res svg').count() == 1 and pg.locator('.paso', has=pg.locator('h3', has_text='Solo otra')).locator('.chip', has_text='Flexible').count() == 0 and 'var(--papel)' in pg.locator('.paso', has=pg.locator('h3', has_text='Solo otra')).locator('.riel').inner_html() and 'var(--papel)' not in pg.locator('.paso', has=pg.locator('h3', has_text='Solo uno')).locator('.riel').inner_html())
        ok(f'[{yo}] vigía: el aviso de huelga cuelga del tramo; lo de seguridad (para Teo) solo lo ve Teo', 'Bus strike' in pg.locator('.paso', has=pg.locator('h3', has_text='Solo uno')).inner_text() and (('Pickpockets' in t6) == (yo == 'osv')), t6[:500])
        ok(f'[{yo}] sin errores', not sin_errores(errs), sin_errores(errs)); c.close()
    # «Ahora» con la hora real, sin encimarse con las tarjetas
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block')
    c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='en'")
    pg = c.new_page(); pg.clock.set_fixed_time('2032-05-04T17:20:00Z'); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort()); con_extra(pg, plan=PLAN_R, entorno=ENTORNO_R)
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_timeout(1200)
    m = pg.locator('.hj-ahora'); ok('Ahora: aparece con la hora real de Roma (19:20)', m.count() == 1 and '19:20' in m.inner_text(), pg.inner_text('#dia')[:300])
    cajas = pg.evaluate("""() => { const a = document.querySelector('.hj-ahora').getBoundingClientRect(); return [...document.querySelectorAll('#dia .paso h3, #dia .paso .meta, #dia .paso .chip, #dia .paso .tramo, .pasox .cuerpo > *:not(.hj-ahora)')].filter(e => !e.closest('.hj-ahora')).some(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.top < a.bottom && r.bottom > a.top && r.left < a.right && r.right > a.left; }); }""")
    ok('Ahora no se encima con ninguna tarjeta', cajas is False); c.close()

    print('Sin códigos internos (osv, lau, Teo) visibles en ninguna vista')
    for yo in ('osv', 'lau'):
        for idioma in ('en', 'es'):
            c, pg, errs = abrir(b, yo)
            if idioma == 'es': pg.evaluate("localStorage['it27-idioma']='es'"); pg.reload(); pg.wait_for_timeout(1200)
            malos = []
            for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
                tab(pg, t)
                for d in ((3, 7, 10, 16) if pg.locator('#dias').is_visible() else (None,)):
                    if d: dia(pg, d)
                    txt = pg.inner_text('#t-' + t)
                    malos += [f'{t}/{d}: {m.group(0)}' for m in re.finditer(r'\b(osv|lau)\b', txt, re.I)]
            ok(f'yo={yo} [{idioma}]: ningún «osv», «lau» ni «Teo» visible', not malos, malos[:5]); c.close()

    print('Ronda 9-dic (app.js): idioma por campo _en, piel, flotante único, bienvenida, pendientes, login, aria-current')
    ES = re.compile(r"[áéíóúñ¿¡]|\b(Falta|Faltan|Hoy|Ahora|Pendientes|Juntos|Agregar|Listo|Votar|noche|noches|mayo|Boleto|Reservado|Tareas|Hoteles|Traslados|Acuerdos|Gastos|Comer|Editar|Cancelar|Guardar|Sigue|Tú|Mío|Estoy|acuerdo|pendiente|sí)\b")
    for yo in ('osv', 'lau'):
        c, pg, errs = abrir(b, yo); malos = []
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
            tab(pg, t)
            for d in ((3, 7, 10, 16) if pg.locator('#dias').is_visible() else (None,)):
                if d: dia(pg, d)
                malos += [f'{t}/{d}: {m.group(0)}' for m in ES.finditer(re.sub(r'Aterriza|Hotel de prueba|Roma → Florencia|Día de Muertos|Harangozó|Dalí|Español|Language / Idioma|Guía de ejemplo|Confirmación de tren sin hora|Tren de ejemplo', '', pg.inner_text('#t-' + t)))]
        ok(f'[{yo}] EN: ni una palabra en español visible en las 5 pestañas', not malos, sorted(set(malos))[:12]); c.close()
    c, pg, errs = abrir(b, 'osv'); dia(pg, 7); tab(pg, 'mas'); mas = todo_viaje(pg)
    ok('EN: Hoteles/Traslados/Tareas/Acuerdos salen de los campos _en (Rome, Florence, Frecciarossa high-speed train, Check ETIAS)', 'Rome to Florence' in mas and 'Frecciarossa high-speed train' in mas and 'Check ETIAS' in mas and 'An ✕ from either of you' in mas, mas[:500]); c.close()
    c, pg, errs = abrir(b, 'osv'); dia(pg, 7); pg.click('#yo'); pg.wait_for_timeout(300); pg.click('#t-cuenta [data-idioma=es]'); pg.wait_for_timeout(400); mas = todo_viaje(pg)
    ok('ES: los mismos campos salen en español', 'Roma a Florencia' in mas and 'Revisar ETIAS' in mas and 'Rome' not in mas, mas[:400]); c.close()

    print('Piel por omisión y selector')
    for yo in ('osv', 'lau'):
        c, pg, errs = abrir(b, yo)
        ok(f'[{yo}] sin perfil elegido la piel es Memphis (la aprobada el 9-dic)', pg.evaluate("document.body.classList.contains('piel-memphis') && !document.body.classList.contains('olivetti')"))
        pg.click('#yo'); pg.wait_for_timeout(300)  # ola 3: el estilo vive en la cuenta, en «Idioma y apariencia», fuera del formulario del perfil
        bt = pg.locator('#t-cuenta [data-op=piel]'); et = [bt.nth(i).inner_text() for i in range(bt.count())]
        ok(f'[{yo}] selector: Olivetti y Memphis; Italia no se enseña mientras no tenga valores propios (M03, ola 1)', et == ['Olivetti', 'Memphis'], et)
        pg.click('#t-cuenta [data-op=piel][data-v=Memphis]'); ok(f'[{yo}] elegir Memphis quita la piel Olivetti', pg.evaluate("!document.body.classList.contains('olivetti')")); c.close()

    print('Asistente: un solo acceso (decisión del dueño, ola 1: sin bolita flotante)')
    for yo in ('osv', 'lau'):
        c, pg, errs = abrir(b, yo)
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
            tab(pg, t)
            ok(f'[{yo}] {t}: la bolita flotante no se ve y el asistente tiene un solo acceso, el de la cabecera', not pg.locator('#fab-btn').is_visible() and not pg.locator('#fab-foto').is_visible() and pg.locator('#h-as').is_visible() and not pg.locator('#asistente').count(), t)
        pg.click('#h-as'); pg.wait_for_timeout(300); ok(f'[{yo}] el botón de la cabecera abre el asistente', pg.evaluate("document.querySelector('#dlg').open")); c.close()

    print('Bienvenida: tarjeta de una línea dentro del Día')
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block'); c.add_init_script("localStorage['it27-idioma']='en'")
    pg = c.new_page(); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort()); pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_timeout(1200)
    ok('la bienvenida no es diálogo: el Día queda visible y tocable', not pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#cab-dia .bienv-card').count() == 1)
    bt = pg.locator('#cab-dia .bienv-card button'); ok('dos botones: «See the trip» (principal) y «My profile» (secundario)', bt.count() == 2 and bt.nth(0).inner_text() == 'See the trip' and 'prim' in bt.nth(0).get_attribute('class') and bt.nth(1).inner_text() == 'My profile' and 'prim' not in (bt.nth(1).get_attribute('class') or ''))
    ok('la tarjeta es corta (una línea de texto + botones, menos de 130 px)', pg.evaluate("document.querySelector('.bienv-card').getBoundingClientRect().height") < 130)
    pg.click('#cab-dia [data-bienv=ver]'); pg.wait_for_timeout(300); ok('«See the trip» la cierra', pg.locator('.bienv-card').count() == 0)
    pg.reload(); pg.wait_for_timeout(1200); ok('no reaparece después de cerrarla', pg.locator('.bienv-card').count() == 0)
    pg.evaluate("localStorage.removeItem('it27-bienvenida-osv'); localStorage.removeItem('it27d-bienvenida-osv')"); pg.reload(); pg.wait_for_timeout(1200); visto = pg.locator('.bienv-card').count(); pg.reload(); pg.wait_for_timeout(1200)
    ok('sale una sola vez: se ve en la primera visita y al volver a abrir ya no, aunque nadie la haya cerrado', visto == 1 and pg.locator('.bienv-card').count() == 0)
    pg.evaluate("localStorage.removeItem('it27-bienvenida-osv'); localStorage.removeItem('it27d-bienvenida-osv')"); pg.reload(); pg.wait_for_timeout(1200); pg.click('#cab-dia [data-bienv=perfil]'); pg.wait_for_timeout(400)
    ok('«My profile» lleva a la cuenta con el perfil abierto y cierra la tarjeta', pg.evaluate("document.querySelector('#t-cuenta').hidden") is False and pg.evaluate("document.querySelector('#f-perfil').closest('details').open") and pg.locator('#f-perfil').is_visible() and pg.locator('.bienv-card').count() == 0); c.close()

    print('Pendientes agrupados por tipo')
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'falta'); g = pg.locator('#t-falta > details.grupo-det'); et = [g.nth(i).locator('summary').inner_text() for i in range(g.count())]
    # ola 4 (h_falta): los grupos del flujo son hijos directos de #t-falta; la línea plegada de «fuentes sin verificar» vive dentro de «Por revisar» y trae enlaces, no botones de verbo
    # ola 1 (LED-106, LED-107): el grupo se abre y deja un botón por traslado, con sus rutas
    ok('Teo: «Transfers: N» en un renglón por grupo, que se abre y deja un botón por traslado', any(re.search(r'Transfers: \d+', e) for e in et) and all(g.nth(i).locator('.grupo-items .verbo').count() >= 1 for i in range(g.count()) if 'hotel-grupo' not in (g.nth(i).get_attribute('class') or '')), et)  # ola 2 C: «Hotels: N cities» es otro grupo, con pares de botones
    g.filter(has_text='Transfers').first.locator('summary').click(); pg.wait_for_timeout(200); g.filter(has_text='Transfers').first.locator('.grupo-items .fila').first.click(); pg.wait_for_timeout(300); ok('el botón de traslados abre el formulario de traslado', pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#dlg-f [name=de]').count() >= 1); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # 9-dic («dice que me faltan 4 hoteles, pero solo veo 1»): cada hotel que falta sale en su renglón, con su ciudad, sus fechas y sus dos botones.
    pg.evaluate("document.querySelectorAll('#t-falta .hotel-grupo').forEach(d => d.open = true)")  # ola 2 C: las ciudades sin hotel van en una fila «Hotels: N cities»; abierta, una por ciudad
    hf = pg.locator('#t-falta .hotel-fila'); ht = [hf.nth(i).inner_text() for i in range(hf.count())]; cab = pg.inner_text('#t-falta .siguiente.grande')
    falt = pg.evaluate("[...new Set([...document.querySelectorAll('#t-falta [data-a=hotel]')].map(b => b.dataset.c))].length")
    ok('hoteles que faltan: un renglón por ciudad, cada uno con «Find hotel» y «I already booked», sin «Hotels missing: N»', hf.count() >= 1 and all(re.search(r'No hotel in .+, \w+ \d+ to \d+', t) for t in ht) and all(hf.nth(i).locator('.acc-hotel button').count() == 2 for i in range(hf.count())) and 'Hotels missing' not in pg.inner_text('#t-falta') and falt == hf.count() + (1 if 'No hotel in' in cab else 0), [ht, falt])
    hf.first.locator('[data-a=hotel]').click(); pg.wait_for_timeout(300); ok('el botón de hoteles abre «Buscar hotel» (ya no el formulario)', pg.evaluate("document.querySelector('#dlg').open") and pg.locator('#dlg-f #bh-c').count() == 1 and pg.locator('#dlg-f [name=nombre]').count() == 0); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # Un aviso, una vez: en el Día, el hotel que falta no se repite (antes salía 4 veces en la misma pantalla).
    tab(pg, 'dia'); cd = pg.inner_text('#cab-dia') + ' ' + pg.inner_text('#dia'); n_h = len(re.findall(r'[Nn]o hotel', cd))
    ok('Día: el aviso de hotel sale una sola vez y la cuenta de días no se repite bajo el encabezado', n_h <= 1 and 'days left' not in cd, [n_h, cd[:200]]); c.close()
    c, pg, errs = abrir(b, 'lau'); tab(pg, 'falta'); f = pg.inner_text('#t-falta')
    ok('Mia: un solo flujo con su cuenta («N items to do»; ola 4 quitó los rótulos «To plan»/«Urgent»), sin «Urgent» ni triángulo rojo', re.search(r'\d+ items? to do', f) is not None and 'to plan' not in f.lower() and 'urgent' not in f.lower() and pg.locator('#t-falta .s.rojo').count() == 0, f[:300]); c.close()

    print('Login con Google (módulo de Supabase simulado)')
    STUB = """export const createClient = () => { const q = d => { const o = { select: () => o, eq: () => o, update: () => o, maybeSingle: async () => ({ data: d }), then: r => r({ data: [], error: null }) }; return o; };
      const ch = { on: () => ch, subscribe: () => ch };
      return { auth: { signInWithOAuth: async a => { window.__oauth = a; return { error: null }; }, signInWithOtp: async () => ({ error: null }), verifyOtp: async () => ({ error: null }), getSession: async () => ({ data: { session: window.__sess || null } }), onAuthStateChange: cb => { window.__cb = cb; }, signOut: async () => ({}) }, rpc: async () => ({ data: null, error: null }),
        from: t => q(t === 'miembros' ? { rol: 'osv', user_id: 'u1', nombre: 'Teo' } : null), channel: () => ch }; };"""
    def conStub(sess):
        c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='block'); c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'" + (";window.__sess={user:{email:'o@x.com',id:'u1'}}" if sess else ''))
        pg = c.new_page(); errs = []; pedidos = []; pg.pedidos = pedidos; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/web/vendor/supabase-js.mjs', lambda r: r.fulfill(status=200, content_type='application/javascript', body=STUB)); pg.on('request', lambda rq: pedidos.append(rq.url))
        pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort()); pg.goto(f'{BASE}/web/'); pg.wait_for_timeout(1200); return c, pg, errs
    c, pg, errs = conStub(False)
    ok('entrada: «Sign in with Google» es el botón principal y el código por correo queda abajo, con la nota de qué hacer si no llega', pg.locator('#b-google.prim').is_visible() and 'Sign in with Google' in pg.inner_text('#b-google') and 'spam' in pg.evaluate("document.querySelector('#entrar').textContent") and 'prim' not in (pg.get_attribute('#f-entrar button', 'class') or '') and pg.evaluate("document.querySelector('#b-google').compareDocumentPosition(document.querySelector('#f-entrar')) & 4") > 0)
    pg.click('#b-google'); pg.wait_for_timeout(300); o = pg.evaluate("window.__oauth")
    ok('Google: signInWithOAuth con provider google y redirectTo = origin + pathname', o and o['provider'] == 'google' and o['options']['redirectTo'] == f'{BASE}/web/', o); c.close()
    c, pg, errs = conStub(True)
    ok('la sesión que regresa de Google entra a la app (mostrarApp)', pg.locator('#app').is_visible() and pg.locator('#entrar').is_hidden() and pg.locator('#tabs button').count() == 5 and not errs, errs); c.close()

    ok('el módulo de Supabase sale de web/vendor/ (nada de esm.sh) y se pidió', any(u.endswith('/web/vendor/supabase-js.mjs') for u in pg.pedidos) and not any('esm.sh' in u or 'unpkg' in u for u in pg.pedidos), [u for u in pg.pedidos if 'esm.sh' in u or 'unpkg' in u])

    print('Sin CDN: la app (y el mapa) cargan solo archivos propios')
    PEDIDOS = []
    c, pg, errs = abrir(b, 'osv', pre=lambda pg: pg.on('request', lambda rq: PEDIDOS.append(rq.url)))
    ok('ninguna petición a esm.sh, unpkg, jsdelivr ni cdnjs', not [u for u in PEDIDOS if re.search(r'esm\.sh|unpkg|jsdelivr|cdnjs', u)], [u for u in PEDIDOS if re.search(r'esm\.sh|unpkg|jsdelivr|cdnjs', u)]); c.close()

    print('Voto sellado en Comer: el del otro se ve solo cuando los dos ENVIARON')
    c, pg, errs = abrir(b, 'lau'); tab(pg, 'comer'); dia(pg, 3)
    pg.evaluate("window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); window.__it27.pintar()"); pg.wait_for_timeout(300)  # ola 4 (C1): votar exige reglas aceptadas
    t0 = pg.inner_text('#t-comer')
    ok('Mia, antes de votar: no ve ningún voto de Teo (aunque ya los haya puesto) y «Send my vote» está apagado', 'Teo ♥' not in t0 and 'Teo ✕' not in t0 and pg.is_disabled('[data-acc=enviar]'), t0[:400])
    ok('Mia, antes de votar: el letrero dice que le toca votar, sin nombrar lo de Teo', 'Your turn to vote' in pg.inner_text('.slot .estado') and 'already voted' not in t0.lower(), pg.inner_text('.slot .estado'))
    pg.click('button.voto.si[data-lugar="arm"]'); pg.wait_for_timeout(300)
    ok('Mia vota ♥ y puede enviar; Teo sigue sin verse', not pg.is_disabled('[data-acc=enviar]') and 'Teo ♥' not in pg.inner_text('#t-comer'))
    pg.click('button.voto.si[data-lugar="arm"]'); pg.wait_for_timeout(300)
    ok('antes de enviar, el voto se puede quitar (y «Send my vote» vuelve a apagarse)', pg.is_disabled('[data-acc=enviar]') and pg.locator('button.voto.on').count() == 0)
    pg.click('button.voto.si[data-lugar="arm"]'); pg.wait_for_timeout(200); pg.click('[data-acc=enviar]'); pg.wait_for_timeout(1200)
    ok('después de enviar: ya no hay botones ♥ ✕ (el voto no se cambia) y dice que falta el de Teo, no «sin votos»', pg.locator('button.voto').count() == 0 and 'Waiting for Teo' in pg.inner_text('.slot .estado') and 'No votes' not in pg.inner_text('#t-comer') and 'You sent your vote' in pg.inner_text('.aviso-voto'), pg.inner_text('.slot .estado'))
    ok('con uno solo enviado todavía no se ve el voto de Teo', 'Teo ♥' not in pg.inner_text('#t-comer') and 'Teo ✕' not in pg.inner_text('#t-comer'))
    pg.evaluate("window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; })")  # las reglas de voto ya están aceptadas por los dos
    pg.evaluate("window.__it27.cambio({table:'votos_enviados', eventType:'INSERT', new:{slot_id:'d03-cena', rol:'osv'}})"); pg.wait_for_timeout(300)
    t1 = pg.inner_text('#t-comer')
    ok('cuando el otro también envió: se ven sus votos y el resultado («Agreed», «Choose» para Armando)', 'Teo ♥' in t1 and 'Teo ✕' in t1 and 'Agreed' in pg.inner_text('.slot .estado') and pg.locator('[data-acc=elegir]').count() == 1 and 'Both votes are in' in t1, pg.inner_text('.slot .estado'))
    c.close()
    c, pg, errs = abrir(b, 'osv'); tab(pg, 'comer'); dia(pg, 3)
    pg.evaluate("window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); window.__it27.pintar()"); pg.wait_for_timeout(300)  # ola 4 (C1): sin reglas aceptadas «Send my vote» está apagado
    ok('Teo (sin enviar): ve lo suyo, «Send my vote» listo, y el letrero pide enviar (no «esperando»)', not pg.is_disabled('[data-acc=enviar]') and 'Send your vote' in pg.inner_text('.slot .estado'), pg.inner_text('.slot .estado'))
    tab(pg, 'falta'); ok('Pendientes: «waiting for your vote to be sent», sin «sin votos» ni «esperando a Mia» falso', 'your vote' in pg.inner_text('#t-falta').lower() and 'no votes yet' not in pg.inner_text('#t-falta').lower(), pg.inner_text('#t-falta')[:300]); c.close()

    print('Llaves compuestas: dos votos de la misma persona en el mismo slot no se pisan (cambio de tiempo real)')
    c, pg, errs = abrir(b, 'osv')
    pg.evaluate("""() => { const c = window.__it27.cambio; c({table:'votos', eventType:'INSERT', new:{slot_id:'d03-cena', lugar_id:'arm', rol:'lau', valor:'si'}}); c({table:'votos', eventType:'INSERT', new:{slot_id:'d03-cena', lugar_id:'col', rol:'lau', valor:'veto'}}); }""")
    lau = pg.evaluate("window.__it27.E.votos.filter(v => v.rol === 'lau').map(v => v.lugar_id).sort()")
    ok('dos votos de Mia (arm ♥, col ✕) quedan los dos', lau == ['arm', 'col'], lau)
    pg.evaluate("window.__it27.cambio({table:'votos', eventType:'DELETE', old:{slot_id:'d03-cena', lugar_id:'arm', rol:'lau'}})")
    lau = pg.evaluate("window.__it27.E.votos.filter(v => v.rol === 'lau').map(v => v.lugar_id)"); osv = pg.evaluate("window.__it27.E.votos.filter(v => v.rol === 'osv').length")
    ok('borrar un voto de Mia solo quita ese (no el de col ni los de Teo)', lau == ['col'] and osv == 2, (lau, osv))
    pg.evaluate("window.__it27.cambio({table:'votos', eventType:'UPDATE', new:{slot_id:'d03-cena', lugar_id:'col', rol:'lau', valor:'si'}})")
    ok('actualizar reemplaza solo esa fila', pg.evaluate("window.__it27.E.votos.filter(v => v.rol === 'lau').length") == 1 and pg.evaluate("window.__it27.E.votos.find(v => v.rol === 'lau').valor") == 'si')
    c.close()

    print('Seguridad: XSS y token')
    c, pg, errs = abrir(b, 'osv'); dia(pg, 3)
    pg.evaluate("window.__pwn = 0")
    carga = '<img src=x onerror="window.__pwn++">'
    pg.evaluate("""(x) => { const E = window.__it27.E;
      E.plan.push({ id: 'x1', d: 3, h: x, quien: 'ambos', txt: 'Prueba', dur_min: 30 });
      E.plan.push({ id: 'x2" onmouseover="window.__pwn++', d: 3, h: '21:00', quien: 'ambos', txt: 'Otra' });
      E.slots.push({ id: 's"><img src=x onerror="window.__pwn++">', d: 3, momento: 'desayuno', h: x, ancla: false, estado: 'reservado', reserva_hora: x, reserva_conf: x });
      E.tareas.push({ id: 't"><img src=x onerror="window.__pwn++">', txt: 'x', dueno: 'ambos', hecho: false });
      E.acuerdos.push({ id: 'a"><img src=x onerror="window.__pwn++">', texto: 'x', osv: false, lau: false });
      E.pagos.push({ id: 'p"><img src=x onerror="window.__pwn++">', fecha: '2029-09-03', monto: 3, moneda: 'EUR', pagado_por: 'osv', reparto: null });
      E.lugares.push({ id: 'l1', nombre: 'Sitio', fuente: 'javascript:window.__pwn++', ciudad: 'Roma', veredicto: 'QUEDA' });
      window.__it27.pintar(); }""", carga)
    pg.wait_for_timeout(300)
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'): tab(pg, t); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelectorAll('a[href^=\"javascript:\"]').forEach(a => a.click())")
    ok('h, reserva_hora, ids en atributos y enlaces javascript: no ejecutan nada en ninguna pestaña', pg.evaluate("window.__pwn") == 0 and pg.locator('a[href^="javascript:"]').count() == 0, pg.evaluate("window.__pwn"))
    ok('el HTML inyectado no creó elementos (se ve como texto)', pg.locator('img[src="x"]').count() == 0)
    pg.evaluate("window.__it27.cambio({table:'miembros', eventType:'UPDATE', new:{email:'lau@demo', rol:'lau', nombre:'Mia', token_ingesta:'SECRETO-LAU-123'}})")
    ok('un cambio de miembros que traiga token_ingesta no lo guarda en memoria', 'SECRETO' not in pg.evaluate("JSON.stringify(window.__it27.E.miembros)"))
    tab(pg, 'mas'); pg.evaluate("document.querySelectorAll('#t-mas details').forEach(d => d.open = true)")
    cal = todo_viaje(pg); lig = pg.evaluate("[...document.querySelectorAll('#t-mas .copiar input')].map(i => i.value).join('\\n')")
    ok('Más → Conexiones: sin credenciales emitidas no hay ligas ni secretos (ni «?t=» vacío) y cada alcance dice «Not set up» con su botón Connect', not lig and not re.search(r'\?t=\s*$', lig) and cal.count('Not set up') == 6 and pg.locator('#conexiones [data-cred=emitir]').count() == 6, cal[-500:])
    ok('nada de token en localStorage', 'token' not in pg.evaluate("JSON.stringify(localStorage)").lower().replace('sb-', ''))
    c.close()

    print('Sin señal de verdad: escribir un gasto, recargar sin red y volver la señal (el service worker abre la app; la demo simula el vaciado de la cola)')
    try:
        c = b.new_context(timezone_id='America/Toronto', viewport={'width': 420, 'height': 900}, service_workers='allow')
        c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='en'")
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
        pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_timeout(1500)
        pg.evaluate("navigator.serviceWorker.ready.then(() => 1)"); pg.wait_for_timeout(2500); pg.reload(); pg.wait_for_timeout(1500)
        c.set_offline(True); pg.reload(); pg.wait_for_timeout(2000)
        ok('con el módulo de Supabase y la cola en caché, la app abre sin red (service worker)', pg.locator('#app').is_visible() and pg.locator('#dias button').count() == 16 and not sin_errores(errs), sin_errores(errs))
        tab(pg, 'gastos'); n0 = pg.locator('#t-gastos .pago').count()
        pg.click('#n-pago'); pg.fill('#dlg-f [name=monto]', '7.5'); pg.fill('#dlg-f [name=comercio]', 'Bar sin red'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(800)
        ok('sin red: el gasto se ve y queda «Pending to send (1)», sin decir «Payment saved»', pg.locator('#t-gastos .pago').count() == n0 + 1 and 'Pending (1)' in pg.inner_text('#pendientes') and 'Pending to send (1)' in (pg.get_attribute('#pendientes', 'title') or '') and 'Payment saved' not in pg.inner_text('#toast'))
        pg.reload(); pg.wait_for_timeout(2000); tab(pg, 'gastos')
        ok('RECARGAR sin red: el gasto sigue ahí (viene de la cola, no de la memoria) y sigue pendiente', 'Bar sin red' in pg.inner_text('#t-gastos') and 'Pending (1)' in pg.inner_text('#pendientes') and 'Pending to send (1)' in (pg.get_attribute('#pendientes', 'title') or ''), pg.inner_text('#t-gastos')[:200])
        c.set_offline(False); pg.wait_for_timeout(2500)
        g = pg.inner_text('#t-gastos')
        ok('al volver la señal la cola llega (la demo lo simula), no se duplica y no queda nada pendiente', g.count('Bar sin red') == 1 and not pg.is_visible('#pendientes') and not pg.is_visible('#offline'), (g.count('Bar sin red'), pg.is_visible('#pendientes')))
        pg.reload(); pg.wait_for_timeout(1800); tab(pg, 'gastos')
        ok('sin errores de consola en todo el recorrido', not sin_errores(errs), sin_errores(errs)); c.close()
    except Exception as e:  # un fallo del arranque sin red no debe tapar el resto de la suite: se anota como fallo y se sigue
        ok('sin señal de verdad: el recorrido completo terminó sin excepción', False, str(e).splitlines()[0][:200])
        try: c.close()
        except Exception: pass

    print('aria-current en la pestaña activa')
    c, pg, errs = abrir(b, 'osv')
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
        tab(pg, t); ok(f'aria-current=page solo en «{t}»', pg.evaluate("[...document.querySelectorAll('#tabs button[aria-current]')].map(b => b.dataset.t)") == [t])
    c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron')
sys.exit(1 if fallas else 0)
