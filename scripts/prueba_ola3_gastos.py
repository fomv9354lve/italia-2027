# Ola 3 · paquete Gastos en la demo: duplicados en tres niveles con diálogo (LED-276), fecha fuera del viaje (G45-02), tipo de cambio visible (G45-03),
# porqué del pagador y reparto (G45-04), total sin doble conteo y actividades (LED-251/252), euros «9 €» / «€9» (I45-02), fecha corrida del recibo (G45-01, propio del lector).
# Correr SOLO: BASE=http://localhost:8773 python3 scripts/prueba_ola3_gastos.py   (FOTOS=carpeta guarda capturas)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8773'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, ancho=390, alto=844, idioma='en', **kw):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', device_scale_factor=1, **kw)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    return c, pg, errs
def ir(pg):
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
def pon(pg, tabla, filas):
    pg.evaluate("([t, fs]) => { const E = window.__it27.E; E[t].splice(0, E[t].length, ...fs); window.__it27.pintar(); }", [tabla, filas]); pg.wait_for_timeout(300)
def P(**k): return {'id': k.pop('id'), 'fecha': k.pop('fecha', '2032-05-04T10:00:00Z'), 'moneda': 'EUR', 'pagado_por': 'osv', **k}
def texto(pg): return pg.inner_text('#t-gastos').replace('\n', ' | ')
def vivos(pg): return pg.evaluate("window.__it27.E.pagos.filter(p => !p.borrado).length")
def subir(pg, contenido=b'recibo-uno'):
    pg.set_input_files('#ticket', {'name': 'r.jpg', 'mimeType': 'image/jpeg', 'buffer': contenido}); pg.wait_for_timeout(700)
def guardar(pg): pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(700)
def clic(pg, sel):
    try: pg.click(sel, timeout=3000)
    except Exception: pass
def abierto(pg): return pg.evaluate("document.querySelector('#dlg').open")
def cerrar(pg):
    if abierto(pg): pg.evaluate("document.querySelector('#dlg').close()"); pg.wait_for_timeout(250)

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('LED-276 · el mismo recibo cinco veces deja un solo gasto')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos'); pon(pg, 'pagos', [])
    for i in range(5):
        subir(pg); guardar(pg)
        if i == 0:
            ok('la primera vez se guarda sin diálogo de duplicado', vivos(pg) == 1 and not abierto(pg), (vivos(pg), abierto(pg)))
        else:
            vista = pg.evaluate("document.querySelector('#dlg-f .gt-dupvista')?.innerText || ''")
            if i == 1:
                ok('la segunda vez no guarda: enseña el pago que ya existe y el nuevo lado a lado, con los dos botones', abierto(pg) and 'already saved' in vista.lower() and 'new' in vista.lower() and 'Keep the existing one' in vista and 'Save anyway' in vista and pg.locator('.gt-dupcol').count() == 2, vista)
                ok('el aviso dice que es la misma foto (nivel imagen)', 'same photo' in vista, vista)
                foto(pg, 'gastos_duplicado_dialogo')
            clic(pg, '#dlg-f [data-dup-d=conservar]'); pg.wait_for_timeout(500)
            if i == 1: ok('«Keep the existing one» cierra, avisa y no guarda nada', not abierto(pg) and 'Nothing new was saved' in pg.inner_text('#toast') and vivos(pg) == 1, (abierto(pg), pg.inner_text('#toast')))
    ok('cinco subidas del mismo recibo = un solo gasto', vivos(pg) == 1, vivos(pg))
    subir(pg); guardar(pg); clic(pg, '#dlg-f [data-dup-d=registrar]'); pg.wait_for_timeout(700)
    hs = pg.evaluate("window.__it27.E.pagos.filter(p => !p.borrado).map(p => p.huella)")
    ok('«Save anyway» sí guarda (dos gastos) y la huella única lleva sufijo', vivos(pg) == 2 and len(set(hs)) == 2 and any('#2' in (h or '') for h in hs), hs)
    ok('sin errores de JavaScript', not errs, errs[:2]); c.close()

    print('LED-276 · quien toca Guardar dos veces por costumbre tampoco genera cinco gastos')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos'); pon(pg, 'pagos', [])
    for i in range(5):
        subir(pg)
        for _ in range(2): pg.evaluate("document.querySelector('#dlg-f .dos .prim')?.click()"); pg.wait_for_timeout(450)
        pg.wait_for_timeout(300)
        if i > 0 and abierto(pg): clic(pg, '#dlg-f [data-dup-d=conservar]'); pg.wait_for_timeout(400)
    ok('cinco subidas con doble toque en Guardar = un solo gasto (la segunda foto abre el diálogo y el segundo toque no lo salta)', vivos(pg) == 1, vivos(pg))
    c.close()

    print('LED-276 · contenido: otra foto del mismo recibo (otros bytes) y sin conexión')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos'); pon(pg, 'pagos', [])
    subir(pg, b'foto-A'); guardar(pg)
    c.set_offline(True); pg.wait_for_timeout(300)
    subir(pg, b'foto-B'); guardar(pg)
    vista = pg.evaluate("document.querySelector('#dlg-f .gt-dupvista')?.innerText || ''")
    ok('sin conexión, otra foto del mismo gasto (otros bytes) se compara contra lo que hay en memoria y avisa (nivel contenido)', abierto(pg) and 'Same place, amount and day' in vista and vivos(pg) == 1, (vista, vivos(pg)))
    clic(pg, '#dlg-f [data-dup-d=conservar]'); pg.wait_for_timeout(300); c.set_offline(False); c.close()

    print('LED-276 · origen cruzado: aviso del banco y pago a mano')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos')
    hoy = pg.evaluate("new Date().toLocaleDateString('sv')")
    pon(pg, 'pagos', [P(id='ban', monto=23.4, fuente='banco', comercio=None, fecha=hoy + 'T10:00:00Z')])
    subir(pg); guardar(pg); vista = pg.evaluate("document.querySelector('#dlg-f .gt-dupvista')?.innerText || ''")
    ok('un recibo fotografiado frente al aviso del banco del mismo importe y día pregunta (nivel origen) y no guarda solo', abierto(pg) and 'Bank alert' in vista and 'came another way' in vista and vivos(pg) == 1, (vista, vivos(pg)))
    clic(pg, '#dlg-f [data-dup-d=conservar]'); pg.wait_for_timeout(300); cerrar(pg)
    pon(pg, 'pagos', [P(id='man', monto=23.4, fuente='manual', comercio='Bar Sole', fecha=hoy + 'T10:00:00Z')])
    subir(pg); pg.fill('#dlg-f [name=comercio]', 'bar sole'); guardar(pg); vista = pg.evaluate("document.querySelector('#dlg-f .gt-dupvista')?.innerText || ''")
    ok('frente a un pago capturado a mano del mismo gasto también pregunta', abierto(pg) and 'Entered by hand' in vista, vista)
    cerrar(pg)
    pon(pg, 'pagos', [P(id='otro', monto=23.4, fuente='manual', comercio='Gelateria Sole', fecha=hoy + 'T10:00:00Z'), P(id='otro2', monto=9.9, fuente='ticket', comercio='Bar Sole', fecha=hoy + 'T10:00:00Z')])
    subir(pg); pg.fill('#dlg-f [name=comercio]', 'Bar Sole'); guardar(pg)
    ok('otro comercio u otro importe: se guarda sin preguntar', not abierto(pg) and vivos(pg) == 3, (abierto(pg), vivos(pg)))
    ok('sin errores de JavaScript', not errs, errs[:2]); c.close()

    print('G45-02 · fecha fuera de un periodo razonable pide confirmación con la fecha a la vista')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos'); pon(pg, 'pagos', [])
    subir(pg); pg.fill('#dlg-f [name=fecha]', '2004-03-09'); guardar(pg)
    av = pg.evaluate("document.querySelector('#dlg-f [role=alert]')?.innerText || ''")
    ok('un recibo de 2004 no se guarda de golpe: el aviso muestra la fecha', abierto(pg) and '2004' in av and 'long before the trip' in av and vivos(pg) == 0, (av, vivos(pg)))
    guardar(pg)
    ok('al confirmar (segundo toque) se guarda', vivos(pg) == 1 and not abierto(pg), vivos(pg))
    subir(pg, b'otro'); pg.fill('#dlg-f [name=fecha]', '2032-05-10'); guardar(pg)
    ok('una fecha dentro del viaje se guarda sin preguntar', vivos(pg) == 2 and not abierto(pg), vivos(pg))
    c.close()

    print('G45-03 · el tipo de cambio se ve junto al movimiento')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos')
    pon(pg, 'pagos', [P(id='m1', monto=410, moneda='MXN', monto_eur=20.5, tc_eur=20, reparto='mitad', comercio='Taqueria', fuente='ticket'), P(id='m2', monto=100, moneda='USD', reparto='mitad', comercio='Diner'), P(id='e1', monto=9, reparto='mitad', comercio='Cafe')])
    tcs = pg.locator('.pago .gt-tc').all_inner_texts()
    ok('un pago en pesos dice «1 EUR = 20 MXN» y de dónde sale', len(tcs) == 2 and '1 EUR = 20 MXN' in tcs[0] and 'ECB' in tcs[0] and '€20.50' in tcs[0], tcs)
    ok('si no hay tipo de cambio guardado, lo dice y no inventa uno', 'No exchange rate was saved' in tcs[1] and '1 EUR =' not in tcs[1], tcs)
    ok('un pago en euros no lleva línea de cambio', pg.locator('.pago').count() == 3 and pg.locator('.pago .gt-tc').count() == 2)
    foto(pg, 'gastos_tipo_cambio'); c.close()

    print('G45-04 · el recibo leído explica por qué propone pagador y reparto')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos'); subir(pg)
    por = pg.inner_text('#gt-porque') if pg.locator('#gt-porque').count() else ''
    ok('una línea dice que figura como pagador porque subió el recibo y por qué parte a partes iguales', 'you uploaded the receipt' in por and 'split evenly' in por, por)
    ok('el pagador y el reparto se pueden cambiar antes de guardar', pg.evaluate("document.querySelector('#dlg-f [name=reparto]').options.length >= 3 && document.querySelector('#dlg-f [name=pagado_por]').options.length == 2"))
    pg.select_option('#dlg-f [name=pagado_por]', 'lau'); pg.select_option('#dlg-f [name=reparto]', 'osv'); guardar(pg)
    p = pg.evaluate("window.__it27.E.pagos.filter(p => !p.borrado).slice(-1)[0]")
    ok('lo elegido (pagó Mia, es de Teo) es lo que se guarda', p['pagado_por'] == 'lau' and p['reparto'] == 'osv', p)
    foto(pg, 'gastos_recibo_porque'); c.close()

    print('LED-251 / LED-252 · total del viaje: cada cosa una vez, pagado y estimado a la vista')
    c, pg, errs = abrir(b); ir(pg); tab(pg, 'gastos')
    pon(pg, 'pagos', [P(id='a', monto=450, reparto='mitad', comercio='Aurora', previo=True, bruto={'hotel_id': 'h1'}), P(id='b', monto=20, reparto='mitad')])
    pon(pg, 'hoteles', [{'id': 'h1', 'ciudad': 'Roma', 'nombre': 'Hotel Aurora', 'desde': 3, 'hasta': 6, 'costo_eur': 450}, {'id': 'h2', 'ciudad': 'Siena', 'nombre': 'Hotel Dos', 'desde': 7, 'hasta': 10, 'costo_eur': 100}])
    pon(pg, 'traslados', [])
    pg.evaluate("document.querySelector('#gt-presu').open = true"); pg.wait_for_timeout(200); t = pg.inner_text('#gt-presu').replace('\n', ' | ')
    ok('un hotel ya pagado cuenta una vez: pagado €470, por pagar €100, total del viaje €570 (no €1,020)', 'Paid so far: €470' in t and 'Known so far: €570' in t and '€1,020' not in t, t[:600])
    ok('cada línea dice si está pagada o estimada', 'paid' in t.split('Hotel Aurora')[1][:40] and 'estimated' in t.split('Hotel Dos')[1][:40], t)
    pon(pg, 'plan', [{'id': 'a1', 'd': 4, 'h': '10:00', 'txt': 'Museo de prueba', 'costo_eur': 25}, {'id': 'a2', 'd': 4, 'h': '12:00', 'txt': 'Paseo', 'costo_eur': None}])
    pg.evaluate("document.querySelector('#gt-presu').open = true"); t = pg.inner_text('#gt-presu').replace('\n', ' | ')
    ok('las actividades con costo entran al estimado (total €595) y se listan', 'Activities' in t and 'Museo de prueba' in t and 'Known so far: €595' in t and 'Paseo' not in t, t[:700])
    ok('dice qué incluye y qué no, en una línea: comidas y actividades sin costo', 'Counts what you paid plus costs entered for hotels, transfers and activities. Not included: meals and activities without a cost.' in t, t[-300:])
    foto(pg, 'gastos_costos_ola3')
    pg.evaluate("window.__it27.E.plan.forEach(x => delete x.costo_eur); window.__it27.pintar()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#gt-presu').open = true"); t = pg.inner_text('#gt-presu').replace('\n', ' | ')
    ok('sin la columna de costo en las actividades no se muestran ni se inventan', 'Activities' not in t.split('Trip total')[0].split('Still to pay')[1] and 'cost isn\'t tracked yet' in t, t[-300:])
    pon(pg, 'pagos', []); pon(pg, 'hoteles', []); pon(pg, 'traslados', []); pon(pg, 'plan', [])
    t = pg.inner_text('#gt-presu summary').replace('\n', ' ')
    ok('sin datos, el resumen dice «no data», no €0', 'no data' in t and '€0' not in t.split('still to pay')[1], t)
    c.close()

    print('I45-02 · euros como «9 €» en español y «€9» en inglés')
    for idioma, esp, dev in [('es', ' €', 'EUR'), ('en', '€', 'EUR')]:
        c, pg, errs = abrir(b, idioma=idioma); ir(pg); tab(pg, 'gastos')
        pon(pg, 'pagos', [P(id='a', monto=9, reparto='mitad', comercio='Cafe'), P(id='m', monto=410, moneda='MXN', monto_eur=20.5, tc_eur=20, reparto='mitad')])
        t = texto(pg)
        if idioma == 'es': ok('en español: «9 €» (el saldo y la lista), sin «EUR 9»', re.search(r'\b9 €', t) and not re.search(r'EUR\s?\d', t), t[:300])
        else: ok('en inglés: «€9», sin «EUR 9»', '€9' in t and not re.search(r'EUR\s?\d', t), t[:300])
        c.close()

    print('G45-01 (propio del lector) · la fecha del recibo de hoy no se corre por la zona horaria')
    c, pg, errs = abrir(b, timezone_id='America/Mexico_City', locale='es-MX')
    pg.clock.set_fixed_time('2032-04-20T03:00:00Z')  # en Ciudad de México todavía es el 19 de abril (fuera del viaje: dentro, la fecha por omisión es la de Italia, D1)
    ir(pg); tab(pg, 'gastos'); pon(pg, 'pagos', []); subir(pg); guardar(pg)
    f = pg.evaluate("window.__it27.E.pagos.filter(p => !p.borrado)[0]?.fecha")
    ok('el recibo de hoy (19 de abril, hora local, fuera del viaje) se guarda con fecha del 19 y no del 20', f and f.startswith('2032-04-19'), f)
    c.close(); b.close()
print(f'\n{ok_n} ok, {fallas} fallas'); sys.exit(1 if fallas else 0)
