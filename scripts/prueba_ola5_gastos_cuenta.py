# Ola 5 · gastos y cuenta (H1, H3, H4, acuerdos, LED-249, LED-252). Demo. Correr SOLO:
#   BASE=http://localhost:8805 nice -n 15 python3 scripts/prueba_ola5_gastos_cuenta.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8805')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, idioma='en', zona=None, reloj=None):
    kw = {'timezone_id': zona} if zona else {}
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', **kw)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def clic(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(350)
def tab(pg, t): clic(pg, f'#tabs [data-t="{t}"]')
def texto(pg, sel): return pg.evaluate("s => document.querySelector(s)?.innerText.trim() || ''", sel)

with sync_playwright() as p:
    b = p.chromium.launch()
    print('H1 · la fecha del pago nuevo es la de Italia (ya resuelto en v49; control)')
    c, pg = abrir(b, zona='America/Monterrey', reloj='2032-05-08T22:30:00Z'); tab(pg, 'gastos'); clic(pg, '#n-pago')
    ok('Monterrey con Roma 00:30 del 9: propone 2032-05-09', pg.evaluate("document.querySelector('#dlg-f').elements.fecha.value") == '2032-05-09', pg.evaluate("document.querySelector('#dlg-f').elements.fecha.value")); c.close()

    print('H3 · aviso si el otro quita el pago que tengo abierto (ya resuelto en v49; control)')
    c, pg = abrir(b); tab(pg, 'gastos'); clic(pg, '#t-gastos [data-edp]')
    pid = pg.evaluate("window.__it27.E.pagos.find(p => !p.borrado).id")
    pg.evaluate("document.querySelector('#toast').hidden = true")
    pg.evaluate("(id => window.__it27.alRealtime({ table: 'pagos', eventType: 'UPDATE', new: { id, borrado: new Date().toISOString(), editado_por: 'lau' }, old: { id } }))(%r)" % pid); pg.wait_for_timeout(300)
    ok('sale «removed … from the payments»', 'removed' in texto(pg, '#toast') and 'payments' in texto(pg, '#toast'), texto(pg, '#toast')); c.close()

    print('H4 · diálogo de conflicto de un pago: cada campo una vez, con nombre, sin internos')
    def conflicto(pg, tipo, choques, enviar):
        pg.evaluate("""([t, ch, en]) => { const p = window.__it27.E.pagos.find(p => !p.borrado);
          window.__it27.dialogoConflicto({ cid: 'c1', tabla: 'pagos', fila: { id: p.id, comercio: p.comercio }, conflicto: { tipo: t, servidor: { comercio: p.comercio, editado_por: 'lau' }, enviar: en, choques: ch } }); }""", [tipo, choques, enviar]); pg.wait_for_timeout(400)
    c, pg = abrir(b)
    conflicto(pg, 'campos', [{ 'campo': 'monto', 'mio': 99, 'suyo': 50 }, { 'campo': 'monto_eur', 'mio': 99, 'suyo': 50 }], {})
    t = texto(pg, '#dlg-f')
    ok('no sale «Another detail»', 'Another detail' not in t and 'Otro dato' not in t, t)
    ok('«Amount» sale una sola vez', t.count('Amount') == 1, t)
    c.close()
    c, pg = abrir(b)
    conflicto(pg, 'borrado', [], {'monto': 99, 'monto_eur': 99, 'tc_eur': 1, 'huella': 'h'})
    t = texto(pg, '#dlg-f')
    ok('«Your changes»: monto una vez, sin internos', t.count('Amount') == 1 and 'Another detail' not in t, t); c.close()

    print('Acuerdos · en inglés con la app en inglés (los cinco)')
    c, pg = abrir(b, 'en'); tab(pg, 'mas'); clic(pg, '#t-mas [data-sub=juntos]'); t = texto(pg, '#t-mas')
    ok('ningún acuerdo con texto en español', not re.search(r'descarta|queda elegida|Empate|reabre|ancla', t), t[:500])
    n_en = pg.evaluate("window.__it27.E.acuerdos.filter(a => a.texto_en).length"); ok('todos los acuerdos de la demo traen texto_en y se ve en inglés', n_en == pg.evaluate('window.__it27.E.acuerdos.length') and n_en >= 3 and 'drops the candidate' in t, (n_en, t[:300]))
    pg.evaluate("window.__it27.E.acuerdos.forEach(a => { delete a.texto_en; })"); pg.evaluate("window.__it27.pintar()")
    ok('sin texto_en (base real hoy) no se rompe: sale el texto en español', 'descarta la candidata' in texto(pg, '#t-mas') and not pg.errs, (pg.errs, texto(pg, '#t-mas')[:300])); c.close()

    print('LED-249 · traslado: ciudades en el idioma de la app, se guarda el nombre canónico')
    c, pg = abrir(b, 'en'); tab(pg, 'mas'); clic(pg, '#t-mas [data-sub=transport]'); clic(pg, '#n-tras')
    de, a = pg.input_value('#dlg-f [name=de]'), pg.input_value('#dlg-f [name=a]')
    ok('el formulario muestra «Rome»/«Florence» (no «Roma»/«Florencia»)', (de, a) != ('Roma', 'Florencia') and 'Roma' not in de and 'Florencia' not in a and (de or a), (de, a))
    # l_logistica T14: el campo libre «medio» ahora es modalidad + operador; sin modalidad, el operador se guarda tal cual en `medio`
    pg.fill('#dlg-f [name=de]', 'Naples'); pg.fill('#dlg-f [name=a]', 'Rome'); pg.fill('#dlg-f [name=d]', '9'); pg.fill('#dlg-f [name=operador]', 'PruebaOla5')
    pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(500)
    f = pg.evaluate("window.__it27.E.traslados.find(t => t.medio === 'PruebaOla5')")
    ok('lo guardado es «Nápoles» → «Roma»', f and f['de'] == 'Nápoles' and f['a'] == 'Roma', f); c.close()
    c, pg = abrir(b, 'es'); tab(pg, 'mas'); clic(pg, '#t-mas [data-sub=transport]'); clic(pg, '#n-tras')
    ok('en español sigue saliendo «Roma»/«Florencia»', pg.input_value('#dlg-f [name=de]') in ('Roma', 'Nápoles', 'Pompeya', 'Florencia', 'Venecia', ''), pg.input_value('#dlg-f [name=de]')); c.close()

    print('LED-252 · fijar el presupuesto desde Gastos')
    c, pg = abrir(b, 'en'); tab(pg, 'gastos')
    ok('hay botón «Change budget»', 'Change budget' in texto(pg, '#t-gastos'), texto(pg, '#t-gastos')[:200])
    clic(pg, '#t-gastos [data-gt-meta]'); pg.fill('#dlg-f [name=total_eur]', '7300'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(500)
    ok('el presupuesto quedó en 7300', pg.evaluate("window.__it27.E.presupuesto[0].total_eur") == 7300 and '7,300' in texto(pg, '#t-gastos').replace(' ', ','), texto(pg, '#t-gastos')[:300])
    clic(pg, '#t-gastos [data-gt-meta]'); pg.fill('#dlg-f [name=total_eur]', ''); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(500)
    ok('vacío lo quita y el botón pasa a «Set budget»', pg.evaluate("window.__it27.E.presupuesto[0].total_eur") is None and 'Set budget' in texto(pg, '#t-gastos')); 
    ok('sin errores de página', not pg.errs, pg.errs); c.close()
    b.close()
print(f'\n{ok_n} pasan, {fallas} fallan de {ok_n + fallas}')
raise SystemExit(1 if fallas else 0)
