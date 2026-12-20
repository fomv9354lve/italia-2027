# Road to 9.0 · paquete i_reservas_docs: Reservas y Documentos de viaje en la demo (Chromium real).
# Correr SOLO: BASE=http://localhost:8810 nice -n 15 python3 scripts/prueba_p9_reservas_docs.py
import os, re, sys, json, zlib, struct, tempfile
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8810'); RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEDES = json.load(open(os.path.join(RAIZ, 'datos/entradas_oficial.json'), encoding='utf-8'))['sedes']
URLS_DATOS = {s['compra_oficial'] for s in SEDES}
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def png():
    w = h = 8; raw = b''.join(b'\x00' + b''.join(bytes([x * 30, y * 30, 90]) for x in range(w)) for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
ARCH = os.path.join(tempfile.mkdtemp(prefix='p9rd_'), 'boleto.png'); open(ARCH, 'wb').write(png())
def abrir(b, ancho, idioma, yo='osv', sw=False):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='allow' if sw else 'block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    ir(pg, yo); return c, pg, errs
def ir(pg, yo='osv'):
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
def cambio(pg, tabla, fila): pg.evaluate("([t, f]) => window.__it27.cambio({ table: t, eventType: 'INSERT', new: f })", [tabla, fila])
def sub(pg, s):
    pg.evaluate("document.querySelector('#tabs [data-t=\"mas\"]').click()"); pg.wait_for_timeout(300)
    if pg.evaluate("!!document.querySelector('#t-mas [data-volver]')"): pg.evaluate("document.querySelector('#t-mas [data-volver]').click()"); pg.wait_for_timeout(200)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub=\"{s}\"]').click()"); pg.wait_for_timeout(1200)
def sin_desborde(pg): return pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#t-mas *')].every(e => { const r = e.getBoundingClientRect(); return r.width === 0 || (r.left >= -1 && r.right <= innerWidth + 1); })")
SEMILLA = [
  ('rd-cole', {'id': 'rd-cole', 'd': 4, 'h': '09:30', 'quien': 'ambos', 'txt': 'Coliseo, Foro Romano y Palatino', 'boleto_obligatorio': True, 'compra_antes': '2032-04-04', 'costo_eur': 18}),
  ('rd-uff', {'id': 'rd-uff', 'd': 11, 'h': '09:00', 'quien': 'ambos', 'txt': 'Galería Uffizi', 'boleto_obligatorio': True, 'reservado': 'UF-77', 'costo_eur': 25}),
  ('rd-acc', {'id': 'rd-acc', 'd': 12, 'h': '09:00', 'quien': 'ambos', 'txt': 'Galería de la Academia (David)', 'boleto_obligatorio': True, 'reservado': 'AC-1', 'costo_eur': 0}),
  ('rd-bie', {'id': 'rd-bie', 'd': 16, 'h': '15:00', 'quien': 'ambos', 'txt': 'Bienal de Arquitectura: Giardini y Arsenale', 'boleto_obligatorio': True}),
  ('rd-mann1', {'id': 'rd-mann1', 'd': 8, 'h': '09:30', 'quien': 'ambos', 'txt': 'Museo Arqueológico Nacional (Nápoles)', 'boleto_obligatorio': True}),
  ('rd-mann2', {'id': 'rd-mann2', 'd': 8, 'h': '10:00', 'quien': 'ambos', 'txt': 'Museo Arqueológico Nacional de Nápoles (MANN)', 'boleto_obligatorio': True}),
  ('rd-mar', {'id': 'rd-mar', 'd': 17, 'h': '09:30', 'quien': 'ambos', 'txt': 'Basílica de San Marcos y Palacio Ducal', 'boleto_obligatorio': True, 'reservado': 'sí', 'costo_eur': 40}),
  ('rd-can', {'id': 'rd-can', 'd': 13, 'h': '10:00', 'quien': 'ambos', 'txt': 'Museo Novecento', 'boleto_obligatorio': True, 'reservado': 'NV-9', 'costo_eur': 10, 'cancelada': True}),
]
def sembrar(pg):
    for _, f in SEMILLA: cambio(pg, 'plan', f)
    cambio(pg, 'pagos', {'id': 'rd-pg1', 'plan_id': 'rd-uff', 'monto': 10, 'moneda': 'EUR', 'monto_eur': 10, 'comercio': 'Uffizi', 'pagador': 'osv', 'fecha': '2032-04-01'})
    cambio(pg, 'pagos', {'id': 'rd-pg2', 'plan_id': 'rd-mar', 'monto': 40, 'moneda': 'EUR', 'monto_eur': 40, 'comercio': 'San Marcos', 'pagador': 'osv', 'fecha': '2032-04-01'})
    pg.wait_for_timeout(300)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ancho, idioma in [(390, 'es'), (360, 'en')]:
        es = idioma == 'es'; print(f'--- Reservas y Documentos · {ancho}px · {idioma}')
        c, pg, errs = abrir(b, ancho, idioma); sembrar(pg); sub(pg, 'reservas')
        filas = pg.evaluate("[...document.querySelectorAll('#t-mas .res-fila')].map(f => ({ id: f.dataset.res, t: f.innerText, links: [...f.querySelectorAll('a.res-oficial')].map(a => a.href), ya: !!f.querySelector('.res-ya') }))")
        por = {f['id']: f for f in filas}
        # w_todo_trip (A3): una actividad que empareja con una sede oficial de entradas cuenta aunque nadie la marcó; la demo trae una más (de 9 a 10).
        ok(f'Q11 · hay una fila por requisito del plan ({len(filas)} = 10: 8 sembrados + Borghese de la demo + una de la demo detectada por la sede)', len(filas) == 10, [f['id'] for f in filas])
        links = [u for f in filas for u in f['links']]
        ok('Q11 · todo enlace es https y sale de entradas_oficial.json', links and all(u.startswith('https://') and u in URLS_DATOS for u in links), links)
        ok('Q11 · Coliseo trae su enlace oficial y dice que es parcial', len(por['rd-cole']['links']) == 1 and ('Enlace parcial' in por['rd-cole']['t'] or 'enlace parcial' in por['rd-cole']['t'] or 'partial link' in por['rd-cole']['t']), por['rd-cole']['t'])
        ok('Q11 · Bienal: sitio oficial', len(por['rd-bie']['links']) == 1 and ('sitio oficial' in por['rd-bie']['t'] or 'official site' in por['rd-bie']['t']))
        ok('Q11 · el MANN duplicado (emparejamiento dudoso) NO trae enlace', not por['rd-mann1']['links'] and not por['rd-mann2']['links'])
        ok('Q11 · Borghese (no confirmado) no trae enlace y lo dice', not por['rd-mann1']['links'] and not [f for f in filas if 'Borghese' in f['t']][0]['links'] and ('Sin enlace oficial confirmado' in [f for f in filas if 'Borghese' in f['t']][0]['t'] or 'No confirmed official link' in [f for f in filas if 'Borghese' in f['t']][0]['t'] or 'sin enlace oficial confirmado' in [f for f in filas if 'Borghese' in f['t']][0]['t'] or 'no confirmed official link' in [f for f in filas if 'Borghese' in f['t']][0]['t']))
        ok('Q11 · una reserva ya hecha no ofrece comprar', not por['rd-uff']['links'] and not por['rd-uff']['ya'])
        ok('C01.2 · orden: plazo conocido primero (Borghese 5-feb, Coliseo 4-abr), luego desconocido, reservadas al final', [f['id'] for f in filas][:2] == [[f for f in filas if 'Borghese' in f['t']][0]['id'], 'rd-cole'], [f['id'] for f in filas])
        ok('C01.2 · lo ya reservado va al final', [f['id'] for f in filas][-2:] == ['rd-acc', 'rd-uff'] or {f['id'] for f in filas[-3:]} >= {'rd-uff', 'rd-acc'}, [f['id'] for f in filas])
        ok('C01.2 · plazo desconocido se dice desconocido', ('Plazo desconocido' if es else 'Deadline unknown') in por['rd-bie']['t'])
        ok('C01.2 · «Ya reservé» en cada pendiente', por['rd-cole']['ya'] and por['rd-bie']['ya'] and por['rd-can']['ya'])
        T = lambda i: por[i]['t']
        ok('T15 · gratis', ('gratis' if es else 'free') in T('rd-acc'), T('rd-acc'))
        ok('T15 · impaga', ('sin pagar' if es else 'not paid yet') in T('rd-cole'), T('rd-cole'))
        ok('T15 · pagada en parte', ('pagado en parte' if es else 'partly paid') in T('rd-uff'), T('rd-uff'))
        ok('T15 · pagada y reservada sin código', (re.search(r'Pago\W+pagado', T('rd-mar')) if es else re.search(r'Payment\W+paid', T('rd-mar'))) and ('sin código' in T('rd-mar') or 'no code' in T('rd-mar')), T('rd-mar'))
        ok('T15 · cancelada: se lee aparte y sigue pendiente', re.search(r'Cancelada\s+sí' if es else r'Cancelled\s+yes', T('rd-can')) and re.search(r'Cancelada\s+no' if es else r'Cancelled\s+no', T('rd-cole')) and por['rd-can']['ya'], T('rd-can'))
        ok('C01.1 · confirmación, pago y cancelación en tres renglones distintos', pg.evaluate("[...document.querySelectorAll('.res-fila')].every(f => f.querySelectorAll('.res-estados li').length === 3)"))
        ok('P02.2 · «posible repetido» solo en las dos filas del MANN', pg.evaluate("[...document.querySelectorAll('.res-repetido')].map(e => e.closest('.res-fila').dataset.res).sort().join()") == 'rd-mann1,rd-mann2')
        ok('S01.2 · el denominador sale del plan: 10 (los marcados, los reservados y lo detectado por la sede)', re.search(r'(\d+) (de|of) 10', pg.inner_text('.res-cuenta')) is not None, pg.inner_text('.res-cuenta'))
        ok('Q11 · sin desborde horizontal', sin_desborde(pg))
        # «Ya reservé» lleva a registrar la reserva existente
        pg.click('[data-plan-ya="rd-cole"]'); pg.wait_for_timeout(500)
        ok('C01.2 · «Ya reservé» abre el formulario con la casilla marcada y el foco en el código', pg.evaluate("document.querySelector('#dlg').open && document.querySelector('#dlg-f [name=reservado_si]').checked && document.activeElement.name === 'reservado'"))
        pg.fill('#dlg-f [name=reservado]', 'COL-123'); pg.click('#dlg-f button.prim'); pg.wait_for_timeout(700)
        ok('C01.2 · al guardar queda reservada con su código', pg.evaluate("window.__it27.E.plan.find(p => p.id === 'rd-cole').reservado") == 'COL-123' and not pg.evaluate("!!document.querySelector('[data-plan-ya=\"rd-cole\"]')"))
        # cancelar desde el formulario
        pg.click('[data-plan-ed="rd-uff"]'); pg.wait_for_timeout(400)
        ok('T15 · el formulario ofrece «La reserva se canceló»', pg.locator('#dlg-f [name=reserva_cancelada]').count() == 1)
        pg.check('#dlg-f [name=reserva_cancelada]'); pg.click('#dlg-f button.prim'); pg.wait_for_timeout(700)
        ok('T15 · al cancelar se escribe cancelada y el pago registrado no desaparece', pg.evaluate("window.__it27.E.plan.find(p => p.id === 'rd-uff').cancelada") is True and (('pagado en parte' if es else 'partly paid') in pg.inner_text('[data-res=\"rd-uff\"]')))
        # Documentos (el hotel de la muestra trae número de confirmación desde la v53: se le quita para que exista un renglón sin código ni archivo)
        pg.evaluate("window.__it27.E.hoteles.forEach(h => { h.confirmacion = null; })")
        sub(pg, 'docs')
        d = pg.evaluate("[...document.querySelectorAll('#docs-indice .bol-item')].map(i => ({ id: i.dataset.reserva, t: i.innerText }))")
        ids = [x['id'] for x in d]
        ok('C02.1 · el índice tiene estancia, traslado y actividades', 'h1' not in ids and any(i.startswith('hotel:') for i in ids) and 't1' in ids and 'rd-uff' in ids, ids)
        ok('C02.2 · cada fila separa código de reserva y archivo', all(('Código de reserva' if es else 'Booking code') in x['t'] or ('Sin código de reserva' if es else 'No booking code') in x['t'] for x in d))
        ok('C02.2 · archivo no guardado aquí / sin archivo, nunca «guardado» sin serlo', not any(('Guardado en este' if es else 'Saved on this') in x['t'] for x in d) and any(('No guardado aquí' if es else 'Not saved here') in x['t'] for x in d) and any(('Sin archivo' if es else 'No file') in x['t'] for x in d))
        ok('C02.3 · el texto dice que el archivo es de este teléfono y esta cuenta', ('solo en este teléfono' if es else 'only on this phone') in pg.inner_text('.docs-nota'))
        ok('C02.2 · Documentos sin desborde horizontal', sin_desborde(pg))
        pg.set_input_files('input[data-bol-archivo="rd-uff"]', ARCH); pg.wait_for_timeout(900)
        ok('C02.2 · guardar desde el índice marca «guardado en este teléfono» y ofrece abrir', pg.locator('.bol-item[data-reserva="rd-uff"] .bol-ok').count() == 1 and pg.locator('.bol-item[data-reserva="rd-uff"] [data-bol-abrir]').count() == 1)
        # huérfano: archivo de una reserva que ya no existe
        pg.evaluate("async () => { const B = await import('./offline/boletos.js'); await B.abrirBoletos('demo-osv'); const a = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGNQSFiAFTEMLQkAAmxIAbLcbYIAAAAASUVORK5CYII='), c => c.charCodeAt(0)); await B.guardarBoleto({ reserva_id: 'fantasma', d: 4, titulo: 'Reserva vieja', archivo: new Blob([a], { type: 'image/png' }), tipo: 'image/png' }); }")
        sub(pg, 'docs')
        ok('S05.5 · el archivo de una reserva que ya no existe se señala como huérfano, no desaparece', pg.locator('.bol-item[data-reserva="fantasma"] .bol-huerfano').count() == 1 and pg.locator('.bol-item[data-reserva="fantasma"] [data-bol-borrar]').count() == 1)
        ok('S05.5 · una reserva con archivo que sigue viva no se marca huérfana', pg.locator('.bol-item[data-reserva="rd-uff"] .bol-huerfano').count() == 0)
        ok(f'{ancho}/{idioma} · sin errores de JavaScript', not errs, errs[:3]); c.close()
    # estado vacío accionable
    print('--- estado vacío')
    c, pg, errs = abrir(b, 390, 'es')
    pg.evaluate("() => { const E = window.__it27.E; E.plan.length = 0; E.hoteles.length = 0; E.traslados.length = 0; }"); sub(pg, 'docs')
    ok('C02.2 · vacío con acción clara (agregar estancia o traslado)', pg.locator('#docs-indice [data-sub="stays"]').count() == 1 and pg.locator('#docs-indice [data-sub="transport"]').count() == 1)
    pg.click('#docs-indice [data-sub="stays"]'); pg.wait_for_timeout(500)
    ok('C02.2 · la acción lleva a Hoteles', 'Hoteles' in pg.inner_text('#t-mas h2')); c.close()
    # sin conexión, recarga, otra persona
    print('--- archivo sintético: guardar, recargar sin conexión, cambio de persona')
    c, pg, errs = abrir(b, 390, 'es', 'osv', sw=True)
    pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller", timeout=30000) if False else None
    pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1500)
    sub(pg, 'reservas'); sub(pg, 'docs'); pg.wait_for_timeout(500)
    pg.set_input_files('input[data-bol-archivo="t1"]', ARCH); pg.wait_for_timeout(900)
    ok('T26 · guardado en este teléfono', pg.locator('.bol-item[data-reserva="t1"] .bol-ok').count() == 1)
    pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller", timeout=30000); pg.wait_for_timeout(1500)
    c.set_offline(True); pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1500); sub(pg, 'docs')
    ok('T26 · sin conexión y tras recargar el archivo sigue guardado y se abre', pg.locator('.bol-item[data-reserva="t1"] .bol-ok').count() == 1)
    pg.click('.bol-item[data-reserva="t1"] [data-bol-abrir]'); pg.wait_for_timeout(500)
    ok('T26 · se abre sin red (visor con imagen blob)', pg.evaluate("document.querySelector('.bol-visor img')?.src.startsWith('blob:')"))
    pg.keyboard.press('Escape'); c.set_offline(False)
    ir(pg, 'lau'); sub(pg, 'docs')
    ok('T26 · otra persona en el mismo teléfono NO ve el archivo como guardado', pg.locator('.bol-item[data-reserva="t1"] .bol-ok').count() == 0 and pg.locator('.bol-item[data-reserva="t1"] .bol-no').count() == 1)
    ir(pg, 'osv'); sub(pg, 'docs')
    ok('T26 · al volver la primera persona el archivo sigue ahí (nada se borró)', pg.locator('.bol-item[data-reserva="t1"] .bol-ok').count() == 1)
    c.close(); b.close()
print(f'\n{ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
