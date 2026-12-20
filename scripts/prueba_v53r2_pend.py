# v53 ronda 2 · pantalla: PEND-06 (hotel tentativo en Pendientes y Hoteles) y FIN-08 (formulario del ticket cuando el lector devuelve monto y moneda vacíos).
# Correr SOLO: BASE=http://localhost:8896 nice -n 15 python3 scripts/prueba_v53r2_pend.py
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from r9.chk import chk, seguro, fin
BASE = os.environ.get('BASE', 'http://localhost:8896')
def ir(b, idioma='es'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000); return c, pg
def pon(pg, tabla, filas):
    pg.evaluate("([t, fs]) => { const E = window.__it27.E; E[t].splice(0, E[t].length, ...fs); window.__it27.pintar(); }", [tabla, filas]); pg.wait_for_timeout(300)
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(500)
with sync_playwright() as pw:
    b = pw.chromium.launch(); c, pg = ir(b)
    ciudad = pg.evaluate("window.__it27.E.hoteles.length ? null : null") or 'Roma'
    pon(pg, 'hoteles', [{'id': 'hx1', 'ciudad': 'Roma', 'nombre': 'Casa Tentativa', 'desde': 3, 'hasta': 7}])
    tab(pg, 'falta'); t = pg.inner_text('#t-falta')
    seguro('PEND-06', 'Pendientes: «Confirma la reserva de Casa Tentativa: falta el número de confirmación»', lambda: ('Confirma la reserva de Casa Tentativa: falta el número de confirmación' in t, t[:300]))
    seguro('PEND-06', 'esas noches ya no salen como «no tiene hotel» en Roma', lambda: (not re.search(r'noche del (3|4|5|6) de mayo no tiene hotel en Roma', t, re.I), t[:300]))
    def abre():
        pg.locator('#t-falta button.hall[data-a=hotel-ed][data-id=hx1]').first.click(); pg.wait_for_timeout(500)
        return (pg.evaluate("document.querySelector('#dlg').open") and pg.input_value('#dlg-f [name=nombre]') == 'Casa Tentativa', pg.inner_text('#dlg')[:200])
    seguro('PEND-06', 'su acción abre ese hotel para editarlo', abre)
    pg.evaluate("document.querySelector('#dlg').close()")
    tab(pg, 'mas')
    pg.evaluate("document.querySelector('[data-ir-tab=viaje], #tabs [data-t=viaje]')?.click()"); pg.wait_for_timeout(500)
    txt = pg.evaluate("window.__it27.coberturaActual()")
    seguro('PEND-06', 'cobertura del viaje: 4 noches registradas, 0 confirmadas, 4 tentativas', lambda: (txt['nochesCubiertas'] == 4 and txt['nochesConfirmadas'] == 0 and txt['nochesTentativas'] == 4, txt))
    pon(pg, 'hoteles', [{'id': 'hx1', 'ciudad': 'Roma', 'nombre': 'Casa Tentativa', 'desde': 3, 'hasta': 7, 'confirmacion': 'AB12'}])
    tab(pg, 'falta'); t2 = pg.inner_text('#t-falta')
    seguro('PEND-06', 'con número de confirmación el pendiente desaparece', lambda: ('Confirma la reserva de Casa Tentativa' not in t2, t2[:300]))
    # Decisión del dueño (16-dic-2026): pagado sin número sigue pidiendo el número; y el hospedaje va antes que las entradas
    pon(pg, 'hoteles', [{'id': 'hx1', 'ciudad': 'Roma', 'nombre': 'Casa Tentativa', 'desde': 3, 'hasta': 7, 'costo_eur': 300}])
    pg.evaluate("window.__it27.E.pagos.push({ id: 'px1', monto: 300, moneda: 'EUR', monto_eur: 300, pagado_por: 'osv', fecha: '2032-01-10', comercio: 'Casa Tentativa', bruto: { hotel_id: 'hx1' } }); window.__it27.pintar()"); pg.wait_for_timeout(300)
    t3 = pg.inner_text('#t-falta')
    seguro('PEND-06', 'hotel pagado por completo sin número: la app sigue pidiendo el número', lambda: ('Confirma la reserva de Casa Tentativa: falta el número de confirmación' in t3, t3[:300]))
    pg.evaluate("(() => { const E = window.__it27.E; E.pagos.splice(E.pagos.findIndex(p => p.id === 'px1'), 1); window.__it27.pintar(); })()"); pg.wait_for_timeout(200)
    # FIN-08: el lector devuelve monto y moneda vacíos
    pg.evaluate("window.__it27.formPago({ monto: null, moneda: null, comercio: 'Bar Sole', fecha: null, confianza: { monto: 'baja', moneda: 'baja', comercio: 'alta', fecha: 'baja' }, leido: true })"); pg.wait_for_timeout(500)
    f = pg.evaluate("""() => { const q = n => document.querySelector('#dlg-f [name=' + n + ']'); return { abierto: document.querySelector('#dlg').open, monto: q('monto').value, montoReq: q('monto').required, moneda: q('moneda').value, monedaReq: q('moneda').required, opcion0: q('moneda').options[0].textContent, validoVacio: document.querySelector('#dlg-f').checkValidity() }; }""")
    seguro('FIN-08', 'el borrador deja monto y moneda vacíos y obligatorios (sin inventar 0 ni EUR)', lambda: (f['abierto'] and f['monto'] == '' and f['montoReq'] and f['moneda'] == '' and f['monedaReq'] and f['opcion0'] == 'Elige' and not f['validoVacio'], f))
    antes = pg.evaluate("window.__it27.E.pagos.filter(p => !p.borrado).length")
    pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(600)
    despues = pg.evaluate("[document.querySelector('#dlg').open, window.__it27.E.pagos.filter(p => !p.borrado).length]")
    seguro('FIN-08', 'tocar Guardar con eso vacío no guarda nada y el formulario sigue abierto', lambda: (despues[0] and despues[1] == antes, despues))
    pg.fill('#dlg-f [name=monto]', '12.5'); pg.select_option('#dlg-f [name=moneda]', 'EUR')
    pg.click('#dlg-f .dos .prim', force=True); pg.wait_for_timeout(900)
    fin_ = pg.evaluate("[document.querySelector('#dlg').open, window.__it27.E.pagos.filter(p => !p.borrado && p.comercio === 'Bar Sole').map(p => [p.monto, p.moneda])]")
    seguro('FIN-08', 'con monto y moneda puestos por la persona sí se guarda: 12.5 EUR', lambda: (fin_[1] == [[12.5, 'EUR']], fin_))
    b.close()
fin()
