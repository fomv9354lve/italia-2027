# Road to 9.0 · j_dinero en la demo: Spending sin pagos, con F04 y con liquidación; es y en; 360 y 390 px; dos personas; reembolso; captura (T02, T17, T18, T19).
import sys
# Correr: BASE=http://localhost:8812 nice -n 15 python3 scripts/prueba_p9_dinero.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8812'); ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho, idioma, yo='osv'):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    pg.evaluate("document.querySelector('#tabs [data-t=\"gastos\"]')?.click()"); pg.wait_for_timeout(400)
    return c, pg, errs
def pon(pg, fs):
    pg.evaluate("(fs) => { const E = window.__it27.E; E.pagos.splice(0, E.pagos.length, ...fs); window.__it27.pintar(); }", fs); pg.wait_for_timeout(300)
def P(i, m, por, rep, **k): return {'id': i, 'monto': m, 'moneda': 'EUR', 'pagado_por': por, 'reparto': rep, 'fecha': '2032-05-04T10:00:00Z', **k}
F04 = [P('a', 600, 'osv', 'mitad', categoria='hospedaje', comercio='Hotel'), P('b', 80, 'lau', 'mitad', categoria='comida', comercio='Cena'), P('c', 30, 'lau', 'osv', categoria='entradas', comercio='Entrada')]
LIQ = {**P('liq', 230, 'lau', 'osv'), 'bruto': {'tipo': 'liquidacion'}}
def t(pg): pg.evaluate("document.querySelector('#t-gastos .gt-presu')?.setAttribute('open','')"); return pg.inner_text('#t-gastos').replace('\n', ' | ')
def desborde(pg): return pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('en', 'es'):
        for ancho in (360, 390):
            L = f'{idioma} {ancho}px'
            c, pg, errs = abrir(b, ancho, idioma)
            pon(pg, [])
            x = t(pg)
            ok(f'{L} T02 sin pagos: no hay «Total del viaje 0 €»; dice que no se sabe', not re.search(r'(Trip total|Total del viaje): (€|0|\d)', x) and re.search(r'not known yet|todavía no se sabe', x), x[:500])
            ok(f'{L} T02 sin pagos: cobertura en palabras (noches sin precio)', re.search(r'\d+ nights? ha(s|ve) no price|faltan \d+ noches? sin precio', x), x[:500])
            ok(f'{L} T02 las comidas se dicen fuera', re.search(r'meals are left out|las comidas quedan fuera', x), x[:500])
            ok(f'{L} sin desbordes (sin pagos)', not desborde(pg))
            pon(pg, F04); x = t(pg)
            ok(f'{L} T17 F04 costo por persona: 370 y 340 a la vista', pg.evaluate("document.querySelector('.gt-persona')?.innerText.replace(/\\s+/g,' ')") and '370' in pg.inner_text('.gt-persona') and '340' in pg.inner_text('.gt-persona'), pg.inner_text('.gt-persona'))
            ok(f'{L} T17 F04 Teo ve que Mia le debe 230', re.search(r'owes you €?230|te debe.*230', x), x[:300])
            ok(f'{L} T17 F04 hay botón de liquidar', pg.locator('[data-gt-liq]').count() == 1)
            ok(f'{L} sin desbordes (F04)', not desborde(pg))
            if idioma == 'en' and ancho == 390:
                pg.click('[data-gt-liq]'); pg.wait_for_timeout(400)
                ok('T17 abre el formulario de liquidar con 230', pg.input_value('#dlg-f [name=monto]') in ('230', '230.00'), pg.input_value('#dlg-f [name=monto]'))
                pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(700)
                filas = pg.evaluate("window.__it27.E.pagos.filter(p => p.bruto && p.bruto.tipo === 'liquidacion')")
                x = t(pg)
                ok('T17 la liquidación se guardó como tipo liquidación, de B a A', len(filas) == 1 and filas[0]['pagado_por'] == 'lau' and filas[0]['reparto'] == 'osv' and filas[0]['monto'] == 230, filas)
                ok('T17 tras liquidar: saldo parejo y gasto sigue en 710', re.search(r'All even', x) and 'Spent €710' in x.replace(' ', ' ').replace('\xa0', ' ') or re.search(r'All even', x) and '710' in x, x[:400])
                ok('T17 la liquidación aparece como «Settlement» y «not counted as spending»', 'Settlement' in x and 'not counted as spending' in x, x[-500:])
            pon(pg, F04 + [LIQ]); x = t(pg)
            ok(f'{L} T17 con liquidación: parejo, sin botón de liquidar, 710 de gasto', re.search(r'All even|Van parejos', x) and pg.locator('[data-gt-liq]').count() == 0 and '710' in x, x[:400])
            ok(f'{L} sin desbordes (liquidación)', not desborde(pg))
            ok(f'{L} sin errores de página', not errs, errs)
            c.close()
    # Dos personas: signo opuesto
    for idioma, pat in (('en', r'You owe .*230'), ('es', r'Le debes .*230')):
        c, pg, errs = abrir(b, 390, idioma, 'lau'); pon(pg, F04); x = t(pg)
        ok(f'{idioma} T17 Mia ve el signo opuesto: debe 230', re.search(pat, x), x[:300]); c.close()
    # T18 reembolso en pantalla
    c, pg, errs = abrir(b, 390, 'en'); pon(pg, F04)
    pg.click('button[data-refp="b"]'); pg.wait_for_timeout(400)
    pg.fill('#dlg-f [name=monto]', '30'); pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(700)
    r = pg.evaluate("window.__it27.E.pagos.filter(p => p.bruto && p.bruto.reembolsa)"); x = t(pg)
    ok('T18 reembolso parcial: queda ligado al pago original, importe positivo', len(r) == 1 and r[0]['bruto']['reembolsa'] == 'b' and r[0]['monto'] == 30, r)
    ok('T18 reembolso: el gasto baja de 710 a 680 y el saldo cambia 230 → 245 (B recibe menos de lo que pagó)', '680' in x and '245' in x, x[:400])
    pg.fill('#dlg-f [name=monto]', '-5') if pg.evaluate("document.querySelector('#dlg').open") else None
    ok('T18 sin errores de página', not errs, errs); c.close()
    # T19 captura: manual, foto, aviso
    c, pg, errs = abrir(b, 390, 'en'); import datetime
    hoy = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    pon(pg, [P('m', 23.4, 'osv', 'mitad', comercio='Bar Test', fuente='manual', fecha=hoy)])
    pg.set_input_files('#ticket', {'name': 'r.jpg', 'mimeType': 'image/jpeg', 'buffer': b'recibo-j'}); pg.wait_for_timeout(800)
    pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(700)
    if not pg.evaluate("!!document.querySelector('#dlg-f .gt-dupvista')"): pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(700)
    vista = pg.evaluate("document.querySelector('#dlg-f .gt-dupvista')?.innerText || ''")
    ok('T19 la foto de una compra ya hecha a mano abre el aviso de posible duplicado (no se junta sola)', 'already saved' in vista.lower() or 'may already be saved' in vista.lower(), vista[:200])
    pg.click('[data-dup-d=conservar]'); pg.wait_for_timeout(500)
    ok('T19 «Conservar el existente»: sigue una sola fila', pg.evaluate("window.__it27.E.pagos.filter(p => !p.borrado).length") == 1)
    alerta = P('al', 23.4, 'osv', None, comercio='BAR TEST SRL', fuente='banco')
    pon(pg, [P('m', 23.4, 'osv', 'mitad', comercio='Bar Test', fuente='manual', fecha=hoy), {**alerta, 'fecha': hoy}]); x = t(pg)
    ok('T19 el aviso del banco igual a la captura se señala con «Same one» / «No, they are different»', 'Same one' in x and 'different' in x, x[:500])
    ok('T19 una compra ajena se puede excluir (botón) y no vuelve', pg.locator('button[data-ajena="al"]').count() == 1)
    pg.click('button[data-ajena="al"]'); pg.wait_for_timeout(500)
    fila = pg.evaluate("window.__it27.E.pagos.find(p => p.id === 'al')")
    ok('T19 la compra ajena queda borrada y marcada ajena (la huella impide que vuelva)', fila and fila.get('borrado') and fila['bruto']['ajena'] is True, fila)
    ok('T19 sin errores de página', not errs, errs); c.close()
    b.close()
print(f'\n{ok_n} ok, {fallas} fallas')
sys.exit(1 if fallas else 0)  # ARQ triage: antes terminaba con 0 aunque hubiera fallas
