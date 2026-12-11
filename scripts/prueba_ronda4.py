# Auditoría integral del 9-dic-2026 y pendientes P1 de la auditoría independiente: lo corregido que se comprueba en la demo.
# Aviso de hotel por noche · tarifa de taxi por trayecto · corregir y quitar pagos, aviso de pago repetido · editar y quitar hoteles,
# noches dentro del viaje, aviso de ciudad equivocada · «¿dónde comemos?» dice desde dónde mide · aviso de aterrizaje con poco margen.
# Correr SOLO: python3 scripts/prueba_ronda4.py   (BASE=... para otra dirección)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, ancho=390, alto=844):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', device_scale_factor=2)
    c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def toca(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('Día · «Antes del viaje» habla de la noche que se está viendo')
    c, pg, errs = abrir(b); vistos = {}; malos = []
    for d in range(3, 19):
        dia(pg, d); t = pg.evaluate("[...document.querySelectorAll('#cab-dia .siguiente.grande b, #cab-dia .antes-hotel summary .x, #cab-dia .avisos .aviso')].map(e => e.innerText).join(' | ')")
        for m in re.finditer(r'No hotel in ([^,|]+), May (\d+) to (\d+)', t):
            vistos[m.group(1)] = vistos.get(m.group(1), 0) + 1
            if not (int(m.group(2)) <= d < int(m.group(3))): malos.append((d, m.group(0)))
    ok('en los 16 días, el aviso de hotel que sale arriba cubre siempre esa noche (antes: el de la primera ciudad en todos)', len(vistos) >= 2 and not malos, {'ciudades': vistos, 'fuera_de_rango': malos[:4]})
    dia(pg, 18); t18 = pg.inner_text('#cab-dia')
    ok('el último día (no se duerme ahí) no pide hotel', 'No hotel' not in t18, t18[:160]); c.close()

    print('Más · taxi del aeropuerto')
    c, pg, errs = abrir(b); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=moverse]').click()"); pg.wait_for_timeout(400); t = pg.evaluate("document.querySelector('#t-mas').textContent")
    ok('la tarifa fija dice «per ride, in either direction» y ya no «round trip»', 'per ride, in either direction' in t and 'round trip' not in t, re.findall(r'.{40}Aurelian Walls.{60}', t)[:2])

    print('Más · hoteles se pueden corregir y quitar')
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(400)  # ola 3: los hoteles viven en Viaje → Hoteles
    n0 = pg.locator('#t-mas [data-hot]').count(); toca(pg, '#t-mas [data-hot]')
    f = pg.evaluate("({ titulo: document.querySelector('#dlg-f h3')?.innerText, nombre: document.querySelector('#dlg-f [name=nombre]')?.value, noches: [...document.querySelectorAll('#fh-a option')].map(o => +o.value), salidas: [...document.querySelectorAll('#fh-b option')].map(o => +o.value), quitar: !!document.querySelector('#dlg-f button.peligro') })")
    ok('«Edit» abre el hotel con sus datos y botón de quitar', n0 >= 1 and f['titulo'] == 'Edit hotel' and f['nombre'] and f['quitar'], f)
    ok('las noches van del primer día a la víspera del último y la salida no pasa del último día (antes ofrecía el 19)', f['noches'] and min(f['noches']) == 3 and max(f['noches']) == 17 and max(f['salidas']) == 18, {'noches': f['noches'][:2] + f['noches'][-2:], 'salidas': f['salidas'][-2:]})
    foto(pg, 'hotel_editar')
    pg.select_option('#fh-b', '9'); pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(400)
    av = pg.evaluate("document.querySelector('#dlg-f [role=alert]')?.innerText || ''"); abierto = pg.evaluate("document.querySelector('#dlg').open")
    ok('si las noches caen en otra ciudad, avisa y espera un segundo toque', abierto and 'is in' in av and 'Tap Save again' in av, av)
    pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(700); lista = pg.evaluate("document.querySelector('#t-mas [data-hot]').closest('.hall').innerText")
    ok('el segundo toque guarda el cambio', not pg.evaluate("document.querySelector('#dlg').open") and '6 nights' in lista, lista)
    toca(pg, '#t-mas [data-hot]'); pg.click('#dlg-f button.peligro'); pg.wait_for_timeout(500)
    sin = pg.locator('#t-mas [data-hot]').count(); hay = pg.locator('#toast button').count()
    if hay: pg.click('#toast button'); pg.wait_for_timeout(600)
    ok('quitar un hotel ofrece «Undo» y al tocarlo regresa', sin == n0 - 1 and hay == 1 and pg.locator('#t-mas [data-hot]').count() == n0, (n0, sin, hay)); ok('sin errores de JavaScript en Más', not errs, errs[:2]); c.close()

    print('Gastos · un pago se puede corregir y quitar')
    c, pg, errs = abrir(b); tab(pg, 'gastos'); n0 = pg.locator('#t-gastos .pago').count(); foto(pg, 'gastos_lista')
    toca(pg, '#t-gastos [data-edp]')
    f = pg.evaluate("({ titulo: document.querySelector('#dlg-f h3')?.innerText, monto: document.querySelector('#dlg-f [name=monto]')?.value, quitar: !!document.querySelector('#dlg-f button.peligro') })")
    ok('«Edit» abre el pago con su monto y botón de quitar', n0 >= 1 and f['titulo'] == 'Edit payment' and float(f['monto'] or 0) > 0 and f['quitar'], f)
    pg.fill('#dlg-f [name=monto]', '77.25'); pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(800)
    ok('el monto corregido queda en la lista', '77.25' in pg.inner_text('#t-gastos'), pg.inner_text('#t-gastos')[:200].replace('\n', ' | '))
    pg.evaluate("document.querySelector('#toast').hidden = true"); toca(pg, '#t-gastos [data-edp]'); pg.click('#dlg-f button.peligro'); pg.wait_for_timeout(500)
    n1 = pg.locator('#t-gastos .pago').count(); hay = pg.locator('#toast button').count()
    if hay: pg.click('#toast button'); pg.wait_for_timeout(700)
    ok('quitar un pago ofrece «Undo» y al tocarlo regresa', n1 == n0 - 1 and hay == 1 and pg.locator('#t-gastos .pago').count() == n0, (n0, n1, hay, pg.locator('#t-gastos .pago').count()))
    for vuelta in (1, 2):
        pg.click('#n-pago'); pg.wait_for_timeout(350); pg.fill('#dlg-f [name=monto]', '12.34'); pg.fill('#dlg-f [name=comercio]', 'Bar de prueba'); pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(700)
        if vuelta == 2:
            # ola 3 (LED-276): el aviso de texto pasó a un diálogo con los dos pagos y dos botones; «Save anyway» guarda
            av = pg.evaluate("document.querySelector('#dlg-f .gt-dupvista')?.innerText || ''"); abierto = pg.evaluate("document.querySelector('#dlg').open")
            ok('un pago igual el mismo día avisa antes de guardarse', abierto and 'may already be saved' in av, av)
            pg.click('#dlg-f [data-dup-d=registrar]'); pg.wait_for_timeout(800)
    ok('«Save anyway» sí lo guarda (pueden ser dos pagos de verdad)', pg.locator('#t-gastos .pago').count() == n0 + 2 and not pg.evaluate("document.querySelector('#dlg').open"), pg.locator('#t-gastos .pago').count()); ok('sin errores de JavaScript en Gastos', not errs, errs[:2]); c.close()

    print('Comer y Pendientes')
    c, pg, errs = abrir(b); tab(pg, 'comer')
    ok('ola 1 (E02): en un día futuro no hay «Where do we eat now?»', pg.locator('#b-ahora').count() == 0)
    c.close(); c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160])); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort()); pg.clock.set_fixed_time('2032-05-04T12:00:00+02:00')
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000); tab(pg, 'comer'); pg.click('#b-ahora'); pg.wait_for_timeout(400); t = pg.inner_text('#ahora')
    ok('«Where do we eat now?» (hoy) dice desde dónde mide la caminata, o que no hay origen', 'from the center of' not in t and ('from where you are' in t or 'from your hotel' in t or 'distance not shown' in t or 'min' not in t), t[:200].replace('\n', ' | '))
    tab(pg, 'falta'); t = pg.inner_text('#t-falta')
    ok('Pendientes avisa del aterrizaje a 40 minutos de la cita y lleva al día', 'only 40 minutes' in t, [l for l in t.split('\n') if 'lands' in l][:2]); ok('sin errores de JavaScript', not errs, errs[:2]); c.close(); b.close()
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
