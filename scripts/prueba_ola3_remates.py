# Ola 3 · paquete remates (v47): una comprobación por punto (H2, H4, D1, D2, H1, H5, H10, H8, H6, H7, D3).
# Correr SOLO, en demo: BASE=http://localhost:8777 nice -n 15 python3 scripts/prueba_ola3_remates.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8777')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, idioma='en', yo='', zona=None, reloj=None):
    kw = {'timezone_id': zona} if zona else {}
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', **kw)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: d.accept())
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente{yo}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def clic(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def tab(pg, t): clic(pg, f'#tabs [data-t="{t}"]')
def hay(pg, sel): return pg.evaluate("s => !!document.querySelector(s)", sel)
def texto(pg, sel): return pg.evaluate("s => document.querySelector(s)?.innerText.trim() || ''", sel)
def abre_reserva(pg):
    tab(pg, 'mas'); clic(pg, '#t-mas [data-sub=reservas]'); clic(pg, '#t-mas [data-plan-ed]')
def valor(pg, sel): return pg.evaluate("s => document.querySelector(s)?.value", sel)

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('H2 · Registrar un pago desde la ficha de una actividad no pierde cambios en silencio')
    for nombre, accion, check in [
        ('casilla «ya está reservado» y número', "f.querySelector('[name=reservado_si]').click(); const n = f.querySelector('[name=reservado]'); n.value = 'ABC123'", "f.querySelector('[name=reservado]').value === 'ABC123' && f.querySelector('[name=reservado_si]').checked"),
        ('solo la casilla «necesita entrada»', "f.querySelector('[name=boleto_obligatorio]').click()", "f.querySelector('[name=boleto_obligatorio]').checked !== f0"),
        ('solo el enlace', "f.querySelector('[name=enlace]').value = 'https://example.com/x'", "f.querySelector('[name=enlace]').value === 'https://example.com/x'"),
    ]:
        c, pg = abrir(b); abre_reserva(pg)
        pg.evaluate("(() => { const f = document.querySelector('#dlg-f'); window.__f0 = f.querySelector('[name=boleto_obligatorio]').checked; " + accion + "; })()")
        clic(pg, '#dlg-f #fp-pago')
        ok(f'{nombre}: la ficha sigue abierta con aviso y no se abre el pago', hay(pg, '#dlg-f .fp-real-aviso') and not hay(pg, '#dlg-f [name=monto]'), texto(pg, '#dlg'))
        ok(f'{nombre}: lo capturado sigue ahí', pg.evaluate("(() => { const f = document.querySelector('#dlg-f'); const f0 = window.__f0; return !!f && !!f.querySelector('[name=reservado_si]') && (%s); })()" % check))
        c.close()
    c, pg = abrir(b); abre_reserva(pg); clic(pg, '#dlg-f #fp-pago')
    ok('sin cambios: sí abre el formulario de pago', hay(pg, '#dlg-f [name=monto]'), texto(pg, '#dlg'))
    c.close()
    c, pg = abrir(b)
    pg.evaluate("(() => { const p = window.__it27.E.plan.find(x => x.h && /^\\d{2}:\\d{2}$/.test(x.h) && !x.borrado && x.boleto_obligatorio); p.h = p.h.replace(/^0/, '').replace(/^(\\d):/, '$1:'); if (!/^\\d:/.test(p.h)) p.h = '9:30'; window.__it27.pintar(); })()")
    abre_reserva(pg); h = valor(pg, '#dlg-f [name=h]'); clic(pg, '#dlg-f #fp-pago')
    ok('hora guardada como «9:30» frente a «09:30» del campo: no cuenta como cambio', hay(pg, '#dlg-f [name=monto]') and not hay(pg, '#dlg-f .fp-real-aviso'), (h, texto(pg, '#dlg')))
    c.close()

    print('H4 · la tarjeta Traslados cuenta los tramos entre ciudades, como Pendientes')
    c, pg = abrir(b); tab(pg, 'mas')
    t = texto(pg, '#t-mas [data-sub=transport]')
    tr = pg.evaluate("""(() => { const E = window.__it27.E; const ciu = E.ciudades || null; return JSON.stringify(E.traslados.length); })()""")
    tab(pg, 'falta'); falta = texto(pg, '#t-falta')
    m = re.search(r'Transfers: (\d+)', falta); pend = int(m.group(1)) if m else 0
    m2 = re.search(r'(\d+) of (\d+)', t)
    ok('N de la tarjeta = tramos del viaje (los pendientes de traslado + los resueltos); n = con boleto', bool(m2) and int(m2.group(2)) >= pend and int(m2.group(2)) > int(tr), (t, falta[:200], tr))
    ok('con 2 pendientes y 1 traslado sin boleto la tarjeta dice «0 of 3»', '0 of 3' in t, t)
    pg.evaluate("window.__it27.E.traslados.forEach(x => x.boleto = 'X1'); window.__it27.pintar()"); tab(pg, 'mas')
    ok('con boleto en el único traslado capturado ya no dice «1 of 1» (faltan 2 tramos)', '1 of 3' in texto(pg, '#t-mas [data-sub=transport]'), texto(pg, '#t-mas [data-sub=transport]'))
    c.close()

    print('D1 · durante el viaje la fecha por omisión es la de Italia')
    def fecha_pago(reloj):
        c, pg = abrir(b, zona='America/Monterrey', reloj=reloj); tab(pg, 'gastos'); clic(pg, '#n-pago')
        v = valor(pg, '#dlg-f [name=fecha]'); c.close(); return v
    ok('Roma 00:30 del 9 (Monterrey sigue en el 8): propone 2032-05-09', fecha_pago('2032-05-08T22:30:00Z') == '2032-05-09', fecha_pago('2032-05-08T22:30:00Z'))
    ok('Roma 00:30 del 3 (primer día; Monterrey en el 2): propone 2032-05-03', fecha_pago('2032-05-02T22:30:00Z') == '2032-05-03', fecha_pago('2032-05-02T22:30:00Z'))
    ok('Monterrey 23:30 del 8 (Roma 07:30 del 9): propone 2032-05-09', fecha_pago('2032-05-09T05:30:00Z') == '2032-05-09', fecha_pago('2032-05-09T05:30:00Z'))
    ok('fuera del viaje se queda la fecha local (Monterrey)', fecha_pago('2032-04-20T03:00:00Z') == '2032-04-19', fecha_pago('2032-04-20T03:00:00Z'))

    print('D2 · en el día de cambio de ciudad el traslado entra al hilo en su hora')
    c, pg = abrir(b); clic(pg, '#dias [data-d="7"]')
    pg.evaluate("""(() => { const E = window.__it27.E; for (const [h, t] of [['12:00', 'Cert comida Florencia'], ['14:00', 'Cert tarde Florencia']]) E.plan.push({ id: 'cert-' + h, d: 7, h, txt: t, quien: 'ambos', dur_min: 60 }); window.__it27.pintar(); })()""")
    # l_logistica S04.3: el bloque «Día de cambio» repite los nombres de la primera actividad; el orden se mide sin él (igual que prueba_ola5_dia_ficha)
    pos = pg.evaluate("""() => { const cl = document.querySelector('#dia .hilo').cloneNode(true); cl.querySelectorAll('.cadena-cambio').forEach(x => x.remove()); document.body.append(cl); const h = cl.innerText; cl.remove(); const i = h.search(/Rome → Florence/i), j = h.indexOf('Cert comida Florencia'), k = h.indexOf('Cert tarde Florencia'); return { traslado: i, comida: j, tarde: k }; }""")
    ok('el traslado de las 10:00 sale dentro del hilo y antes de la comida de las 12:00', 0 <= pos['traslado'] < pos['comida'], pos)
    ok('y antes de la actividad de las 14:00', 0 <= pos['traslado'] < pos['tarde'], pos)
    ok('el traslado ya no se repite en el pie del día', not re.search(r'Rome to Florence', texto(pg, '#dia .base')), texto(pg, '#dia .base'))
    c.close()

    print('H1 · ningún texto manda a «More / Más»')
    codigo = open(os.path.join(os.path.dirname(__file__), '..', 'web', 'app.js'), encoding='utf-8').read() + open(os.path.join(os.path.dirname(__file__), '..', 'web', 'reglas.js'), encoding='utf-8').read()
    malos = []
    for ln in codigo.split('\n'):
        com = ln.find(' // ')
        for m_ in re.finditer(r'in More\b|en Más\b|More →|\(More, Agreements\)|\(Más, Acuerdos\)|Más → Acuerdos|Préndelo en Más', ln):
            if com < 0 or m_.start() < com: malos.append(m_.group(0))
    ok('el código ya no menciona «More» ni «Más» como lugar', not malos, malos)
    c, pg = abrir(b); tab(pg, 'gastos'); g = texto(pg, '#t-gastos')
    ok('Gastos manda a la cuenta, Connections', 'your account, under Connections' in g and 'in More' not in g, g[-400:])
    clic(pg, '#yo')
    ok('«Connections and data» y «Privacy» existen en la cuenta', 'Connections and data' in texto(pg, '#t-cuenta') and 'Privacy' in texto(pg, '#t-cuenta'))
    c.close()
    c, pg = abrir(b, idioma='es'); tab(pg, 'gastos'); g = texto(pg, '#t-gastos')
    ok('en español: «tu cuenta, en Conexiones»', 'tu cuenta, en Conexiones' in g, g[-400:])
    tab(pg, 'comer'); cm = texto(pg, '#t-comer')
    ok('Comer: reglas en «Viaje → Juntos»', 'Más' not in cm.replace('Más tarde', '') or 'Viaje → Juntos' in cm, cm[:300])
    c.close()

    print('H5 · «‹ Viaje» siempre va al inicio de Viaje')
    c, pg = abrir(b); tab(pg, 'comer')
    if hay(pg, '[data-acc=acuerdos]'):
        clic(pg, '[data-acc=acuerdos]'); n0 = pg.evaluate("history.length")
        ok('desde Comer llegamos a Juntos', hay(pg, '#t-mas [data-volver]') and pg.evaluate("document.body.dataset.tab") == 'mas')
        clic(pg, '#t-mas [data-volver]')
        ok('«‹ Viaje» deja el inicio de Viaje (tarjetas), no Comer', hay(pg, '#t-mas [data-sub=stays]') and pg.evaluate("document.body.dataset.tab") == 'mas', pg.evaluate("document.body.dataset.tab"))
        ok('no deja entradas duplicadas en el historial', pg.evaluate("history.length") == n0, (n0, pg.evaluate("history.length")))
        pg.go_back(); pg.wait_for_timeout(500)
        ok('Atrás del navegador desde ahí regresa a Comer', pg.evaluate("document.body.dataset.tab") == 'comer', pg.evaluate("document.body.dataset.tab"))
    else: ok('hay un botón «Review the agreements» en Comer', False, texto(pg, '#t-comer')[:300])
    c.close()
    c, pg = abrir(b); tab(pg, 'falta'); tab(pg, 'mas'); clic(pg, '#t-mas [data-sub=juntos]'); n0 = pg.evaluate("history.length"); clic(pg, '#t-mas [data-volver]')
    ok('desde el inicio de Viaje sigue usando Atrás (sin entradas nuevas)', hay(pg, '#t-mas [data-sub=stays]') and pg.evaluate("history.length") == n0, (n0, pg.evaluate("history.length")))
    pg.go_back(); pg.wait_for_timeout(500)
    ok('y Atrás regresa a Pendientes', pg.evaluate("document.body.dataset.tab") == 'falta', pg.evaluate("document.body.dataset.tab"))
    c.close()

    print('H10 · Escape en el aviso de pago duplicado vuelve al formulario con lo escrito')
    c, pg = abrir(b); tab(pg, 'gastos')
    def captura():
        clic(pg, '#n-pago'); pg.fill('#dlg-f [name=monto]', '12.5'); pg.fill('#dlg-f [name=comercio]', 'Bar Remate'); clic(pg, '#dlg-f .dos .prim')
    captura(); captura()
    ok('el segundo pago igual abre el aviso de duplicado', hay(pg, '#dlg-f .gt-dupvista'), texto(pg, '#dlg'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    ok('Escape cierra solo el aviso: el diálogo sigue abierto', pg.evaluate("document.querySelector('#dlg').open") and not hay(pg, '#dlg-f .gt-dupvista'))
    ok('y lo capturado sigue en el formulario', valor(pg, '#dlg-f [name=comercio]') == 'Bar Remate' and valor(pg, '#dlg-f [name=monto]') == '12.5', (valor(pg, '#dlg-f [name=comercio]'), valor(pg, '#dlg-f [name=monto]')))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    ok('un segundo Escape (ya sin aviso) sí cierra el formulario', not pg.evaluate("document.querySelector('#dlg').open"))
    c.close()

    print('H8 · tocar apariencia no deja borrador del perfil')
    c, pg = abrir(b); clic(pg, '#yo')
    clic(pg, '#t-cuenta [data-op=vista][data-v=Night]'); pg.wait_for_timeout(400)
    bor = pg.evaluate("window.__it27.borrador ? window.__it27.borrador() : 'sin-gancho'")
    ok('tras Día/Noche no queda borrador', bor is None, bor)
    clic(pg, '#t-cuenta [data-op=moneda]'); pg.wait_for_timeout(300)
    ok('tras moneda tampoco', pg.evaluate("window.__it27.borrador()") is None, pg.evaluate("window.__it27.borrador()"))
    pg.evaluate("(() => { const f = document.querySelector('#f-perfil'); const i = f.querySelector('input[type=text], textarea'); if (i) { i.value = 'algo'; i.dispatchEvent(new Event('input', { bubbles: true })); } })()")
    ok('control: escribir en el perfil sí crea borrador', pg.evaluate("window.__it27.borrador()") is not None)
    clic(pg, '#t-cuenta [data-op=vista][data-v=Day]')
    ok('y tocar apariencia después no borra lo escrito', pg.evaluate("window.__it27.borrador()") is not None)
    c.close()

    print('H6 · la inicial del avatar queda centrada en todas las pieles')
    c, pg = abrir(b); clic(pg, '#yo')
    for piel in [x for x in ['Olivetti', 'Memphis', 'Italia'] if hay(pg, f'#t-cuenta [data-op=piel][data-v={x}]')]:
        clic(pg, f'#t-cuenta [data-op=piel][data-v={piel}]')
        d = pg.evaluate("""() => { const a = document.querySelector('header #yo .avatar'), r = a.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(a); const t = g.getBoundingClientRect();
          return { dx: Math.abs((t.left + t.right) / 2 - (r.left + r.right) / 2), dy: Math.abs((t.top + t.bottom) / 2 - (r.top + r.bottom) / 2), jc: getComputedStyle(a).justifyContent }; }""")
        ok(f'piel {piel}: letra centrada (dx {d["dx"]:.1f}, dy {d["dy"]:.1f})', d['dx'] < 2 and d['dy'] < 4, d)
    clic(pg, '#t-cuenta [data-op=vista][data-v=Night]')
    d = pg.evaluate("() => { const a = document.querySelector('header #yo .avatar'), r = a.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(a); const t = g.getBoundingClientRect(); return Math.abs((t.left + t.right) / 2 - (r.left + r.right) / 2); }")
    ok('noche: letra centrada', d < 2, d)
    c.close()

    print('H7 · concordancia de «no las has/ha/han aceptado»')
    def frase(idioma, yo, acs):
        c, pg = abrir(b, idioma=idioma, yo=yo)
        pg.evaluate("(a => { const E = window.__it27.E; E.acuerdos.forEach((x, i) => { x.osv = a[0]; x.lau = a[1]; }); window.__it27.pintar(); })(%s)" % ('[%s,%s]' % acs).lower())
        tab(pg, 'comer'); t = texto(pg, '#t-comer'); c.close(); return t
    t = frase('es', '&yo=lau', (True, False)); ok('falta solo tú: «no las has aceptado tú»', 'no las has aceptado tú' in t, t[:400])
    t = frase('es', '', (True, False)); ok('falta solo la otra persona: «no las ha aceptado Mia»', 'no las ha aceptado Mia' in t, t[:400])
    t = frase('es', '&yo=lau', (False, False)); ok('faltan los dos: «no las han aceptado»', re.search(r'no las han aceptado (tú y Teo|Teo y tú)', t), t[:400])
    t = frase('en', '&yo=lau', (False, False)); ok('en inglés: «have not been accepted by»', re.search(r'have not been accepted by (you and Teo|Teo and you)', t), t[:400])

    print('D3 · si el otro quita un pago que tengo abierto en «Editar pago», hay aviso antes de guardar')
    c, pg = abrir(b); tab(pg, 'gastos'); clic(pg, '#t-gastos [data-edp]')
    pid = pg.evaluate("window.__it27.E.pagos.find(p => !p.borrado).id")
    pg.evaluate("document.querySelector('#toast').hidden = true")
    pg.evaluate("(id => { window.__it27.alRealtime({ table: 'pagos', eventType: 'UPDATE', new: { id, borrado: new Date().toISOString(), editado_por: 'lau' }, old: { id } }); })(%r)" % pid)
    pg.wait_for_timeout(300)
    ok('aparece el aviso «removed … from the payments»', re.search(r'removed|quitó', texto(pg, '#toast'), re.I) is not None and not pg.evaluate("document.querySelector('#toast').hidden"), texto(pg, '#toast'))
    c.close()
    c, pg = abrir(b); tab(pg, 'gastos'); pid = pg.evaluate("window.__it27.E.pagos.find(p => !p.borrado).id")
    pg.evaluate("(id => { window.__it27.alRealtime({ table: 'pagos', eventType: 'UPDATE', new: { ...window.__it27.E.pagos.find(p => p.id === id), comercio: 'otro nombre', editado_por: 'lau' }, old: { id } }); })(%r)" % pid); pg.wait_for_timeout(300)
    ok('un cambio normal del otro no avisa de «quitado»', pg.evaluate("document.querySelector('#toast').hidden") or 'removed' not in texto(pg, '#toast'))
    c.close()

    b.close()
print(f'\n{ok_n} pasan, {fallas} fallan de {ok_n + fallas}')
raise SystemExit(1 if fallas else 0)
