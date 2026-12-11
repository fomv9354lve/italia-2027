# Auditoría funcional de ChatGPT (9-dic-2026) y revisión independiente de la tanda 4: lo corregido que se comprueba en la demo.
# Quitar dice qué se quitó y se puede restaurar desde Más (F027, H-04) · la recomendación que pide reserva entra al plan pidiendo
# entrada, y lo que ya estaba en el plan lo avisa (F014, F136, F010) · el hotel conserva el «Ir» y su pin al corregir la dirección.
# Correr SOLO: python3 scripts/prueba_ronda5.py   (BASE=... para otra dirección; sirve con scripts/servidor_pruebas.py)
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
QUITADOS = "(() => { const d = document.querySelector('#d-quitados'); return d ? { resumen: d.querySelector('h3').innerText, filas: [...d.querySelectorAll('.hall')].map(f => [...f.querySelectorAll('b, small')].map(e => e.textContent).join(' · ')) } : null })()"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('Día · quitar dice qué se quitó, y Más lo deja restaurar')
    c, pg, errs = abrir(b); dia(pg, 3)
    ok('antes de quitar nada, Más no muestra la lista de quitados', (tab(pg, 'mas'), pg.evaluate("document.querySelector('#t-mas [data-sub=actividad]').click()"), pg.wait_for_timeout(400), pg.evaluate(QUITADOS))[3] is None); tab(pg, 'dia'); dia(pg, 3)
    pg.evaluate("document.querySelector('[data-plan=\"p5\"]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#dlg-f [value=borrar]').click()"); pg.wait_for_timeout(400)
    t = pg.inner_text('#toast')
    ok('el aviso nombra lo que se quitó («Removed from the plan: Drink Kong…») y ofrece deshacer', 'Removed from the plan: ' in t and 'Drink Kong' in t and 'Undo' in t, t)
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=actividad]').click()"); pg.wait_for_timeout(400); q = pg.evaluate(QUITADOS)
    ok('Más → «Removed in the last 30 days (1)» con el punto quitado', bool(q) and '(1)' in q['resumen'] and 'Drink Kong' in q['filas'][0] and 'Plan' in q['filas'][0], q)
    caja = pg.evaluate("(() => { const b = document.querySelector('#d-quitados [data-rest]'); document.querySelector('#d-quitados').open = true; const r = b.getBoundingClientRect(); return { alto: Math.round(r.height), ancho: Math.round(r.width), nombre: b.getAttribute('aria-label') }; })()")
    ok('el botón «Restore» mide al menos 44 px y dice qué restaura', caja['alto'] >= 44 and caja['ancho'] >= 44 and 'Drink Kong' in caja['nombre'], caja); foto(pg, 'r5_quitados')
    toca(pg, '#d-quitados [data-rest]'); pg.wait_for_timeout(500)
    ok('«Restore» avisa «Restored.» y la lista se vacía', 'Restored' in pg.inner_text('#toast') and pg.evaluate(QUITADOS) is None, pg.inner_text('#toast'))
    tab(pg, 'dia'); dia(pg, 3)
    ok('el punto vuelve al día', 'Drink Kong' in pg.inner_text('#dia'))
    tab(pg, 'gastos'); n0 = pg.evaluate("document.querySelectorAll('#t-gastos [data-edp]').length")
    pg.evaluate("document.querySelector('#t-gastos [data-edp]').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#dlg-f [value=borrar]').click()"); pg.wait_for_timeout(400)
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=actividad]').click()"); pg.wait_for_timeout(400); q = pg.evaluate(QUITADOS)
    ok('un pago quitado también aparece ahí, con su monto', bool(q) and '(1)' in q['resumen'] and 'Payment' in q['filas'][0] and re.search(r'\d', q['filas'][0]) is not None, q)
    toca(pg, '#d-quitados [data-rest]'); pg.wait_for_timeout(500); tab(pg, 'gastos')
    ok('y al restaurarlo vuelve a Gastos', pg.evaluate("document.querySelectorAll('#t-gastos [data-edp]').length") == n0 and n0 > 0, n0)
    ok('sin errores', not errs, errs[:3]); c.close()

    print('Día · una recomendación que pide reserva entra al plan pidiendo entrada')
    c, pg, errs = abrir(b); dv = None
    for d in range(3, 19):
        dia(pg, d)
        if pg.evaluate("!!document.querySelector('#t-dia [data-reco=\"peggy-guggenheim\"]')"): dv = d; break
    ok('la demo ofrece la recomendación con «book ahead» en algún día', dv is not None, dv)
    if dv:
        # primero: algo que YA estaba en el plan sin la casilla marcada (como el Coliseo o los Uffizi de la auditoría)
        pg.evaluate("d => { const a = window.__it27; a.cambio({ table: 'plan', eventType: 'INSERT', new: { id: 'r5-viejo', d, h: '16:00', quien: 'ambos', txt: 'Peggy Guggenheim Collection', lugar: 'Peggy Guggenheim Collection', dur_min: 90 } }); a.pintar(); }", dv); pg.wait_for_timeout(400)
        fila = pg.evaluate("[...document.querySelectorAll('#dia .paso')].filter(e => e.innerText.includes('Peggy')).map(e => ({ t: e.innerText.replace(/\\n/g, ' · '), ligas: [...e.querySelectorAll('a.liga')].map(a => [a.innerText, a.href, a.rel]) }))")
        ok('un punto ya en el plan, sin entrada marcada, avisa «Usually needs booking»', len(fila) == 1 and 'Usually needs booking' in fila[0]['t'] and 'Ticket needed' not in fila[0]['t'], fila)
        of = [l for f in fila for l in f['ligas'] if 'Official tickets' in l[0]]
        ok('si la guía trae compra oficial, el enlace es https y no pasa datos al sitio (noopener noreferrer)', not of or (of[0][1].startswith('https://') and 'noreferrer' in of[0][2] and 'noopener' in of[0][2]), of); foto(pg, 'r5_suele_pedir_reserva')
        pg.evaluate("() => { const a = window.__it27; a.cambio({ table: 'plan', eventType: 'DELETE', old: { id: 'r5-viejo' } }); a.E.plan = a.E.plan.filter(p => p.id !== 'r5-viejo'); a.pintar(); }"); pg.wait_for_timeout(300)
        if not pg.evaluate("!!document.querySelector('#t-dia [data-reco=\"peggy-guggenheim\"]')"): dia(pg, dv)
        toca(pg, '#t-dia [data-reco="peggy-guggenheim"]'); pg.wait_for_timeout(600)
        fila = pg.evaluate("[...document.querySelectorAll('#dia .paso')].filter(e => e.innerText.includes('Peggy')).map(e => e.innerText.replace(/\\n/g, ' · '))")
        ok('al agregarla desde la recomendación, el punto trae «Ticket needed»', len(fila) == 1 and 'Ticket needed' in fila[0], fila)
        marcada = pg.evaluate("window.__it27.E.plan.filter(p => !p.borrado && p.txt === 'Peggy Guggenheim Collection').map(p => p.boleto_obligatorio)")
        ok('y la fila guardada lleva la entrada obligatoria (así cuenta en Pendientes y en el aviso de compra)', marcada == [True], marcada)
        pg.evaluate("document.querySelector('#dia .paso [data-plan]') && [...document.querySelectorAll('#dia .paso')].find(e => e.innerText.includes('Peggy')).querySelector('[data-plan]').click()"); pg.wait_for_timeout(350)
        ok('y al editarla la casilla «Needs a ticket» sale marcada', pg.evaluate("document.querySelector('#dlg-f [name=boleto_obligatorio]')?.checked") is True)
    ok('sin errores', not errs, errs[:3]); c.close()

    print('Más · el hotel conserva el «Ir» y el pin')
    c, pg, errs = abrir(b); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(400)
    ir = pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].filter(e => e.querySelector('[data-hot=\"h1\"]')).map(e => e.querySelector('a.boton')?.href || null)")
    ok('un hotel con dirección pero sin pin ofrece «Go» por dirección escrita', len(ir) == 1 and bool(ir[0]) and 'destination=' in ir[0] and 'Via%20di%20prova%201' in ir[0], ir)
    pg.evaluate("() => { const a = window.__it27; Object.assign(a.E.hoteles.find(h => h.id === 'h1'), { lat: 41.9, lng: 12.5 }); a.pintar(); }"); pg.wait_for_timeout(300)
    toca(pg, '[data-hot="h1"]'); pg.fill('#dlg-f [name=direccion]', '  VIA DI PROVA 1 '); pg.evaluate("document.querySelector('#dlg-f button.prim').click()"); pg.wait_for_timeout(600)
    if pg.evaluate("document.querySelector('#dlg').open"): pg.evaluate("document.querySelector('#dlg-f button.prim').click()"); pg.wait_for_timeout(600)
    h = pg.evaluate("(h => ({ lat: h.lat, dir: h.direccion }))(window.__it27.E.hoteles.find(h => h.id === 'h1'))")
    ok('corregir mayúsculas o espacios de la dirección no borra el pin', h['lat'] == 41.9, h)
    toca(pg, '[data-hot="h1"]'); pg.fill('#dlg-f [name=direccion]', 'Via Nuova 22'); pg.evaluate("document.querySelector('#dlg-f button.prim').click()"); pg.wait_for_timeout(600)
    if pg.evaluate("document.querySelector('#dlg').open"): pg.evaluate("document.querySelector('#dlg-f button.prim').click()"); pg.wait_for_timeout(600)
    h = pg.evaluate("(h => ({ lat: h.lat, dir: h.direccion }))(window.__it27.E.hoteles.find(h => h.id === 'h1'))")
    ir = pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].filter(e => e.querySelector('[data-hot=\"h1\"]')).map(e => e.querySelector('a.boton')?.href || null)")
    ok('otra dirección sí quita el pin viejo, y «Go» sigue ahí con la dirección nueva', h['lat'] is None and h['dir'] == 'Via Nuova 22' and len(ir) == 1 and bool(ir[0]) and 'Via%20Nuova%2022' in ir[0], (h, ir))
    ok('sin errores', not errs, errs[:3]); c.close()
    b.close()
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
