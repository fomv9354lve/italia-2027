# Ola 5 · conexiones (demo, es y en): LED-272 (Conectar explica y confirma, carga, fecha), LED-273 (guía en 3 pasos, probar, copiar código)
# y pegar una confirmación (hotel, tren, entrada, texto que no es confirmación).
# Correr: BASE=http://localhost:8806 nice -n 15 python3 scripts/prueba_ola5_conexiones.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8806'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, idioma='es', tz='Europe/Rome', reloj=None):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', timezone_id=tz, permissions=['clipboard-read', 'clipboard-write'])
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def txt(pg, sel): return pg.evaluate("s => document.querySelector(s)?.innerText || ''", sel)
def abrir_conexiones(pg):
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#d-conexiones').open = true"); pg.wait_for_timeout(500)
def dlg_abierto(pg): return pg.evaluate("document.querySelector('#dlg')?.open === true")
def val(pg, nombre): return pg.evaluate("n => document.querySelector('#dlg-f [name=' + n + ']')?.value ?? null", nombre)
def cerrar_dlg(pg): pg.evaluate("document.querySelector('#dlg').open && document.querySelector('#dlg').close()"); pg.wait_for_timeout(200)
HOTEL = "Reserva confirmada\nHotel Aurora Demo\nCheck-in: 3 de mayo de 2032, desde las 15:00\nCheck-out: 7 de mayo de 2032, hasta las 11:00\nNúmero de confirmación: DEMO12345\n2 huéspedes: Teo y Mia"
TREN = "Trenitalia - Biglietto confermato\nCódigo de reserva: ABC123\nRoma Termini → Firenze S.M.N.\nSalida: 7 maggio 2032 10:05\nLlegada: 11:35\nFrecciarossa 9425"
ENTRADA = "Your tickets are confirmed\nActivity: Galleria Demo dell'Arte\nDate: May 5, 2032 at 09:30\nConfirmation number: GDA-778812\n2 tickets"
NADA = "Hola Mia, ¿cenamos el viernes? Te mando las fotos del domingo y luego vemos lo del hotel. Besos, Teo"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ['es', 'en']:
        L = f'[{idioma}]'; es = idioma == 'es'
        c, pg = abrir(b, idioma)
        # ---- LED-272: Conectar explica y pide confirmación antes de emitir
        abrir_conexiones(pg)
        ok(f'{L} la lista de conexiones sale de «Cargando…»', 'Cargando' not in txt(pg, '#conexiones') and 'Loading' not in txt(pg, '#conexiones') and pg.locator('#conexiones .conexion').count() == 6, txt(pg, '#conexiones')[:120])
        pg.click('#conexiones [data-cred="emitir"][data-alcance="reservas"]'); pg.wait_for_timeout(400)
        ok(f'{L} LED-272: Conectar abre un aviso que explica y todavía no hay secreto', dlg_abierto(pg) and ('una sola vez' in txt(pg, '#dlg-f') if es else 'only once' in txt(pg, '#dlg-f')) and pg.locator('#conexiones .secreto').count() == 0, txt(pg, '#dlg-f')[:160])
        pg.click('#dlg-f button[value="no"]'); pg.wait_for_timeout(400)
        ok(f'{L} LED-272: cancelar no crea ninguna credencial', pg.locator('#conexiones .secreto').count() == 0 and ('Sin conectar' in txt(pg, '#conexiones [data-alcance="reservas"]') or 'Not set up' in txt(pg, '#conexiones [data-alcance="reservas"]')))
        # ---- LED-273: antes de conectar, la guía y la prueba dicen qué falta
        pg.evaluate("document.querySelector('#conexiones [data-guia=reservas]').open = true")
        ok(f'{L} LED-273: la guía muestra los tres pasos', all(pg.locator(f'#conexiones [data-paso="{i}"]').count() == 1 for i in '123'))
        pg.click('#conexiones [data-cred="probar"]'); pg.wait_for_timeout(500)
        ok(f'{L} LED-273: probar sin conexión dice que falta conectar', ('Todavía no hay conexión' if es else 'There is no connection') in txt(pg, '#prueba-msg'), txt(pg, '#prueba-msg'))
        pg.click('#conexiones [data-cred="emitir"][data-alcance="reservas"]'); pg.wait_for_timeout(400)
        pg.click('#dlg-f button[value="si"]'); pg.wait_for_timeout(900)
        ok(f'{L} LED-272: al confirmar el secreto se muestra una vez, con botón de copiar', pg.locator('#conexiones [data-alcance="reservas"] .secreto input').count() >= 1 and pg.locator('#conexiones [data-alcance="reservas"] .secreto [data-copiar]').count() >= 1)
        secreto = pg.evaluate("document.querySelectorAll('#conexiones [data-alcance=reservas] .secreto input')[1]?.value || ''")
        ok(f'{L} LED-273: aparece el botón para copiar el código listo', pg.locator('#conexiones [data-copiar-codigo]').count() == 1)
        pg.click('#conexiones [data-copiar-codigo]'); pg.wait_for_timeout(800)
        cp = pg.evaluate("navigator.clipboard.readText()")
        ok(f'{L} LED-273: el código copiado trae configurar, la liga, el secreto y el script', 'function configurar' in cp and 'function reservasNuevas' in cp and secreto and secreto in cp and '/functions/v1/ingest/reserva' in cp and 'everyMinutes(10)' in cp, cp[:200])
        pg.click('#conexiones [data-cred="probar"]'); pg.wait_for_timeout(500)
        ok(f'{L} LED-273: probar con conexión y sin uso dice que todavía no llega nada', ('Todavía no llega nada' if es else 'Nothing has arrived') in txt(pg, '#prueba-msg'), txt(pg, '#prueba-msg'))
        ok(f'{L} sin errores de página', not pg.errs, pg.errs)
        c.close()
        # ---- pegar una confirmación
        c, pg = abrir(b, idioma)
        pg.evaluate("document.querySelector('#tabs [data-t=mas]').click()"); pg.wait_for_timeout(500)
        ok(f'{L} pegar: la entrada existe en Viaje', pg.locator('#t-mas #d-pegar').count() == 1)
        pedidos = []; pg.on('request', lambda r: pedidos.append(r.url))
        def pegar(t):
            pg.evaluate("document.querySelector('#d-pegar').open = true"); pg.fill('#pegar-texto', t); pedidos.clear(); pg.click('#d-pegar [data-pegar="leer"]'); pg.wait_for_timeout(700)
        pegar(HOTEL)
        ok(f'{L} pegar hotel: abre el formulario de hotel ya llenado (sin guardar)', dlg_abierto(pg) and val(pg, 'nombre') == 'Hotel Aurora Demo' and val(pg, 'desde') == '3' and val(pg, 'hasta') == '7' and val(pg, 'checkin') == '15:00' and val(pg, 'confirmacion') == 'DEMO12345', [val(pg, k) for k in ['nombre', 'desde', 'hasta', 'checkin', 'confirmacion']])
        ok(f'{L} pegar hotel: el formulario avisa que sale del texto pegado y nombra lo que falta', pg.locator('#dlg-f .pegar-aviso').count() == 1 and ('No encontré' in txt(pg, '#dlg-f .pegar-aviso') if es else 'Not found' in txt(pg, '#dlg-f .pegar-aviso')), txt(pg, '#dlg-f .pegar-aviso'))
        ok(f'{L} pegar hotel: el texto se borra de la caja y no sale ninguna petición', pg.input_value('#pegar-texto') == '' and not [u for u in pedidos if not u.startswith(BASE)], pedidos)
        cerrar_dlg(pg)
        pegar(TREN)
        # LED-249 (ola 5): el formulario de traslado muestra las ciudades en el idioma de la app («Rome»/«Florence» en inglés); lo que se guarda sigue canónico
        ok(f'{L} pegar tren: abre traslado con ruta, día y horas', dlg_abierto(pg) and val(pg, 'de') == ('Roma' if es else 'Rome') and val(pg, 'a') == ('Florencia' if es else 'Florence') and val(pg, 'd') == '7' and val(pg, 'sale') == '10:05' and val(pg, 'llega') == '11:35', [val(pg, k) for k in ['de', 'a', 'd', 'sale', 'llega']])
        cerrar_dlg(pg)
        pegar(ENTRADA)
        ok(f'{L} pegar entrada: abre el plan con nombre, día y hora', dlg_abierto(pg) and val(pg, 'txt') == "Galleria Demo dell'Arte" and val(pg, 'd') == '5' and val(pg, 'h') == '09:30', [val(pg, k) for k in ['txt', 'd', 'h']])
        cerrar_dlg(pg)
        pegar(NADA)
        ok(f'{L} pegar un texto que no es confirmación: dice que no pudo leerlo y no abre nada', not dlg_abierto(pg) and ('No pude leer' in txt(pg, '#pegar-msg') if es else 'could not read' in txt(pg, '#pegar-msg')) and pg.input_value('#pegar-texto') == NADA, txt(pg, '#pegar-msg'))
        ok(f'{L} sin errores de página (pegar)', not pg.errs, pg.errs)
        c.close()
    # ---- LED-272: la fecha de creación va en la zona de quien mira (México, noche del 3 de mayo UTC-6 = 4 de mayo UTC)
    c, pg = abrir(b, 'es', 'America/Mexico_City', '2032-05-04T02:30:00Z')
    abrir_conexiones(pg); pg.click('#conexiones [data-cred="emitir"][data-alcance="pagos"]'); pg.wait_for_timeout(400); pg.click('#dlg-f button[value="si"]'); pg.wait_for_timeout(900)
    t = txt(pg, '#conexiones [data-alcance="pagos"] .estado-cred')
    ok('LED-272: la fecha de creación sale en la hora local (3 de mayo, no 4)', 'creada 3 de mayo' in t, t)
    c.close(); b.close()
print(f'\n{hechas - len(fallas)}/{hechas} bien'); raise SystemExit(1 if fallas else 0)
