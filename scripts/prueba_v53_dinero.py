# v53 · DINERO en la demo: reembolso que sigue al original (FIN-01/02), liga explícita en el formulario (FIN-03), importes (FIN-05), folio visible (FIN-09), tasa validada (ARQ-03).
# Correr: BASE=http://localhost:8883 nice -n 15 python3 scripts/prueba_v53_dinero.py   (sale con código 1 si algo falla)
import os, re, json, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8883'); ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, idioma='es', rutas=None):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort())
    pg.route(re.compile(r'https://api\.frankfurter.*'), rutas or (lambda r: r.abort()))
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    pg.evaluate("document.querySelector('#tabs [data-t=\"gastos\"]')?.click()"); pg.wait_for_timeout(400)
    return c, pg, errs
def pon(pg, fs):
    pg.evaluate("(fs) => { const E = window.__it27.E; E.pagos.splice(0, E.pagos.length, ...fs); window.__it27.pintar(); }", fs); pg.wait_for_timeout(300)
def P(i, m, por='osv', rep='mitad', **k): return {'id': i, 'monto': m, 'moneda': 'EUR', 'pagado_por': por, 'reparto': rep, 'fecha': '2032-05-04T10:00:00Z', **k}
def txt(pg): pg.evaluate("document.querySelector('#t-gastos .gt-presu')?.setAttribute('open','')"); return pg.inner_text('#t-gastos').replace('\n', ' | ')
def guardar(pg): pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(700)
def pagos(pg): return pg.evaluate("window.__it27.E.pagos.map(p => JSON.parse(JSON.stringify(p)))")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---- FIN-01 y FIN-02: el reembolso sigue al original
    c, pg, errs = abrir(b)
    pon(pg, [P('a', 100), P('r', 40, bruto={'reembolsa': 'a'})]); x = txt(pg)
    ok('FIN-01 base: original 100 mitad y reembolso 40: la otra persona debe 30', re.search(r'te debe 30', x), x[:300])
    pg.click('button[data-p="a"][data-r="lau"]'); pg.wait_for_timeout(500); x = txt(pg)
    ok('FIN-01 el original pasa a «solo de la otra persona»: debe 60 (no 80)', re.search(r'te debe 60', x) and not re.search(r'te debe 80', x), x[:300])
    pon(pg, [P('a', 100, rep=None), P('r', 20, rep=None, bruto={'reembolsa': 'a'})]); x = txt(pg)
    ok('FIN-02 original sin repartir con reembolso: «1 pago por repartir» (no 2) y el reembolso se ve', re.search(r'(?<!\d)1 pago por repartir', x) and 'Reembolso' in x, x[:300])
    ok('FIN-02 el reembolso no pide reparto: su fila no trae botones de reparto', pg.locator('.gt-liqfila button[data-p]').count() == 0)
    pg.click('button[data-p="a"][data-r="mitad"]'); pg.wait_for_timeout(500); x = txt(pg)
    ok('FIN-02 al repartir el original, el reembolso lo sigue: debe 40 y aparece Liquidar', re.search(r'te debe 40', x) and pg.locator('[data-gt-liq]').count() == 1, x[:300])
    # ---- FIN-01: no se puede bajar el original por debajo de lo devuelto
    pon(pg, [P('a', 100), P('r', 40, bruto={'reembolsa': 'a'})])
    pg.click('button[data-edp="a"]'); pg.wait_for_selector('#dlg-f [name=monto]'); pg.fill('#dlg-f [name=monto]', '30'); guardar(pg)
    aviso = pg.evaluate("document.querySelector('#dlg-f')?.innerText || ''")
    ok('FIN-01 bajar el original a 30 con 40 devueltos: se avisa y no se guarda', re.search(r'Ya se reembolsaron', aviso) and [p['monto'] for p in pagos(pg) if p['id'] == 'a'] == [100], aviso[-300:])
    pg.fill('#dlg-f [name=monto]', '60'); guardar(pg)
    ok('FIN-01 subirlo o dejarlo sobre lo devuelto sí se guarda', [p['monto'] for p in pagos(pg) if p['id'] == 'a'] == [60], pagos(pg))
    ok('FIN-01 sin errores de página', not errs, errs); c.close()
    # ---- FIN-03 liga explícita + FIN-05 + FIN-09
    c, pg, errs = abrir(b)
    pon(pg, [P('x', 45, categoria='transporte', comercio='Taxi')]); x = txt(pg)
    ok('FIN-03 un pago de transporte sin liga se dice «no ligado» en el total', re.search(r'45[^|]*no están ligados a una reserva|45[^|]*pagos?\) no están ligados', x) or 'no están ligados' in x, x[:600])
    pg.click('#n-pago'); pg.wait_for_selector('#dlg-f [name=monto]')
    n_op = pg.evaluate("document.querySelectorAll('#dlg-f [name=liga] option').length"); h_op = pg.evaluate("[...document.querySelectorAll('#dlg-f [name=liga] option')].find(o => o.value.startsWith('h:'))?.value || ''")
    ok('FIN-03 el formulario de pago ofrece ligar a un hotel o traslado de la demo', n_op > 1 and h_op.startswith('h:'), n_op)
    pg.fill('#dlg-f [name=monto]', '0.001'); ok('FIN-05 0.001 no es un importe válido', pg.evaluate("!document.querySelector('#dlg-f [name=monto]').checkValidity()"))
    pg.fill('#dlg-f [name=monto]', '120'); pg.fill('#dlg-f [name=comercio]', 'Anticipo'); pg.select_option('#dlg-f [name=liga]', h_op); guardar(pg)
    nuevo = [p for p in pagos(pg) if p.get('comercio') == 'Anticipo']
    ok('FIN-03 al guardar, el pago lleva hotel_id y no manda la columna «liga»', len(nuevo) == 1 and nuevo[0].get('bruto', {}).get('hotel_id') == h_op[2:] and 'liga' not in nuevo[0], nuevo)
    pg.click(f'button[data-edp="{nuevo[0]["id"]}"]'); pg.wait_for_selector('#dlg-f [name=liga]')
    ok('FIN-03 al editar, la liga se ve elegida', pg.evaluate("document.querySelector('#dlg-f [name=liga]').value") == h_op)
    pg.select_option('#dlg-f [name=liga]', ''); guardar(pg)
    ok('FIN-03 quitar la liga la borra del pago', 'hotel_id' not in (pagos(pg)[[p['id'] for p in pagos(pg)].index(nuevo[0]['id'])].get('bruto') or {}))
    pon(pg, [P('t', 30, bruto={'folio': 'F-77'})]); pg.click('button[data-edp="t"]'); pg.wait_for_selector('#dlg-f [name=monto]')
    ok('FIN-09 el folio guardado se ve en el formulario, no oculto', pg.evaluate("document.querySelector('#dlg-f [name=folio]')?.type") == 'text' and pg.evaluate("document.querySelector('#dlg-f [name=folio]').value") == 'F-77')
    ok('FIN-03/09 sin errores de página', not errs, errs); c.close()
    # ---- ARQ-03: la tasa del cliente cumple la regla del servidor
    def tasa(valor, fecha=None):
        def h(r):
            m = re.search(r'/v1/(\d{4}-\d{2}-\d{2}|latest)', r.request.url); d = fecha or (m.group(1) if m and m.group(1) != 'latest' else '2032-05-04')
            r.fulfill(status=200, content_type='application/json', body=json.dumps({'amount': 1, 'base': 'EUR', 'date': d, 'rates': {'MXN': valor}}))
        return h
    for etiqueta, valor, fecha, espera in (('en banda y del día', 20.0, None, True), ('fuera de banda (900)', 900.0, None, False), ('de otra fecha (20 días antes)', 20.0, '2032-04-10', False)):
        c, pg, errs = abrir(b, rutas=tasa(valor, fecha))
        pon(pg, []); pg.click('#n-pago'); pg.wait_for_selector('#dlg-f [name=monto]')
        pg.fill('#dlg-f [name=monto]', '400'); pg.select_option('#dlg-f [name=moneda]', 'MXN'); pg.fill('#dlg-f [name=comercio]', 'Taqueria ' + etiqueta[:3]); pg.fill('#dlg-f [name=fecha]', '2032-05-04'); guardar(pg)
        g = [p for p in pagos(pg) if (p.get('comercio') or '').startswith('Taqueria')]
        bien = len(g) == 1 and ((g[0].get('tc_eur') == valor and g[0].get('monto_eur') == 20 and g[0].get('bruto', {}).get('tc_fuente') == 'bce') if espera else (g[0].get('tc_eur') is None and g[0].get('monto_eur') is None))
        ok(f'ARQ-03 tasa {etiqueta}: ' + ('se guarda con su fecha y fuente' if espera else 'NO se guarda tc_eur ni monto_eur (queda sin convertir)'), bien, g)
        ok(f'ARQ-03 {etiqueta}: sin errores de página', not errs, errs); c.close()
    b.close()
print(f'{ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
