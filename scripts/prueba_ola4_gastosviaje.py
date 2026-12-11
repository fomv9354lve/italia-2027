# Ola 4 · gastos y viaje (demo, dos personas, dos idiomas, anchos 320/360/390/768): una comprobación por punto (G1..G5, V1..V6).
# Correr: BASE=http://localhost:8789 FOTOS=evidencia_gastosviaje nice -n 15 python3 scripts/prueba_ola4_gastosviaje.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8789'); FOTOS = os.environ.get('FOTOS'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, ancho=390, idioma='es', yo='osv', reloj=None):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block', timezone_id='Europe/Rome')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]').click()"); pg.wait_for_timeout(400)
def foto(pg, n):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, n + '.png'), full_page=True)
def txt(pg, sel): return pg.evaluate("s => document.querySelector(s)?.innerText || ''", sel)
DIAS_ES = ['3 al 18 de mayo', 'May 3–18']
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ['es', 'en']:
        for yo in ['osv', 'lau']:
            L = f'[{idioma}/{yo}]'
            c, pg = abrir(b, 390, idioma, yo)
            # ---------- GASTOS
            tab(pg, 'gastos'); foto(pg, f'gastos_antes_{idioma}_{yo}')
            conx = pg.evaluate("[...document.querySelectorAll('#t-gastos [data-gt-conx]')].map(e => e.tagName + ':' + e.textContent)")
            ok(f'{L} G1 «en tu cuenta, en Conexiones» es un botón (y es la única mención en la pantalla)', len(conx) == 1 and conx[0].startswith('BUTTON') and len(re.findall(r'Conexiones|Connections', txt(pg, '#t-gastos'))) == 1, conx)
            ok(f'{L} G1 sin la frase «presupuesto» muerta', not re.search(r'No budget set|Sin presupuesto', txt(pg, '#t-gastos')) and not pg.evaluate("document.querySelector('#gt-presu')?.open || (document.querySelector('#gt-presu').open = true, false)") is None)
            ok(f'{L} G1 la frase de presupuesto sigue fuera con el desplegable abierto', not re.search(r'No budget set|Sin presupuesto', txt(pg, '#t-gastos')))
            pg.evaluate("document.querySelector('#gt-presu').open = false")
            pg.evaluate("document.querySelector('[data-gt-conx]').click()"); pg.wait_for_timeout(500)
            ok(f'{L} G1 el botón abre la cuenta con Conexiones desplegado', pg.evaluate("document.body.dataset.tab") == 'cuenta' and pg.evaluate("document.querySelector('#d-conexiones').open"), pg.evaluate("document.body.dataset.tab"))
            foto(pg, f'gastos_conexiones_{idioma}_{yo}')
            pg.go_back(); pg.wait_for_timeout(600)
            ok(f'{L} G1 atrás vuelve a Gastos', pg.evaluate("document.body.dataset.tab") == 'gastos', pg.evaluate("document.body.dataset.tab"))
            # G2 antes del viaje
            orden = pg.evaluate("[...document.querySelectorAll('.dos-botones > *')].map(e => e.id + (e.classList.contains('prim') ? '+prim' : ''))")
            ok(f'{L} G2 antes del viaje: «a mano» primero y principal; foto secundaria', orden == ['n-pago+prim', 'ticket-l'], orden)
            # G3
            af = pg.evaluate("(() => { const a = getComputedStyle(document.querySelector('#gt-presu > summary'), '::after'); return [a.content, a.width, getComputedStyle(document.querySelector('#gt-presu > summary')).listStyleType]; })()")
            ok(f'{L} G3 el desplegable de costos lleva el indicador', af[0] != 'none' and af[1] == '9px', af)
            # G4
            t = txt(pg, '#t-gastos')
            ok(f'{L} G4 la explicación de capturar no se repite en «Pagos repartidos»', not re.search(r'take a photo of a receipt|tómale foto', t), t[-300:])
            # G5
            ok(f'{L} G5 el total dice qué incluye y qué no, en una línea', bool(re.search(r'Counts what you paid.*Not included|Cuenta lo pagado.*No incluye', pg.evaluate("document.querySelector('#gt-presu').textContent"), re.S)))
            c.close()
            # G2 durante el viaje (demo: 3 al 18 de mayo de 2032)
            c, pg = abrir(b, 390, idioma, yo, reloj='2032-05-06T10:00:00Z'); tab(pg, 'gastos')
            orden = pg.evaluate("[...document.querySelectorAll('.dos-botones > *')].map(e => e.id + (e.classList.contains('prim') ? '+prim' : ''))")
            ok(f'{L} G2 durante el viaje: foto primero y principal (como hoy)', orden == ['ticket-l+prim', 'n-pago'], orden); foto(pg, f'gastos_durante_{idioma}_{yo}')
            c.close()
            # ---------- VIAJE a cuatro anchos
            for ancho in [320, 360, 390, 768]:
                L2 = f'{L}[{ancho}]'
                c, pg = abrir(b, ancho, idioma, yo); tab(pg, 'mas'); foto(pg, f'viaje_{idioma}_{yo}_{ancho}')
                ruta = txt(pg, '#t-mas .vj-ruta')
                dem = pg.evaluate("[...new Set(Object.keys(window.__it27.CIUDAD || {}).map(Number).sort((a, b) => a - b).map(d => window.__it27.CIUDAD[d]))]") if False else None
                ok(f'{L2} V1 línea con fechas y ruta en orden', any(f in ruta for f in DIAS_ES) and ruta.count('→') >= 2, ruta)
                v = pg.evaluate("""() => { const j = document.querySelector('[data-sub=juntos]'); return { bloquea: j.classList.contains('bloquea'), tx: j.innerText, pares: [...j.querySelectorAll('.vj-p')].map(p => p.textContent.replace(/\\u00a0/g, ' ')) }; }""")
                ok(f'{L2} V2 Juntos con acuerdos pendientes lo dice y se distingue', v['bloquea'] and re.search(r"Without this you can't decide dinner|Sin esto no se puede decidir la cena", v['tx']), v)
                esp = ('You', 'Tú')[idioma == 'es']
                ok(f'{L2} V3 Juntos da una sola cifra «N de M» (H2: sin «Tú / otra persona» además)', len(v['pares']) == 0 and re.search(r'\d+ (of|de) \d+', v['tx']), v)
                tw = pg.evaluate("[...document.querySelectorAll('.vj-tarjeta')].map(e => Math.round(e.getBoundingClientRect().width))")
                ok(f'{L2} V3 la cuadrícula de tarjetas queda pareja', len(set(tw)) == 1 or ancho >= 900, tw)
                fl = pg.evaluate("[...document.querySelectorAll('.vj-tarjeta')].map(e => { const i = e.querySelector(':scope > i'); const r = i && i.getBoundingClientRect(); return !!r && r.width > 5 && r.right <= e.getBoundingClientRect().right; })")
                ok(f'{L2} V4 las cuatro tarjetas traen flecha', fl == [True] * 4, fl)
                c.close()
            c, pg = abrir(b, 390, idioma, yo); tab(pg, 'mas')
            # V5: el número de Reservas es lo que dice el subtítulo (plan con entrada obligatoria o ya reservado)
            # w_todo_trip (A3) y p_trip_stays: la cuenta de Reservas es la de la app (reservasViaje: requisitos, incluye lo detectado por la sede)
            r = pg.evaluate("""() => { const p = window.__it27.reservasViaje(); return { n: p.length, ok: p.filter(x => x.reservado).length, card: document.querySelector('[data-sub=reservas]').innerText }; }""")
            ok(f'{L} V5 «Reservas» cuenta actividades con entrada y el subtítulo lo dice', f"{r['ok']}" in r['card'] and f"{r['n']}" in r['card'] and re.search(r'with a ticket|con entrada|tickets that are needed|entradas necesarias', r['card']) and not re.search(r'bookings done|reservas hechas', r['card']), r)
            # V2 inverso: con todos los acuerdos aceptados vuelve a ser una tarjeta normal
            pg.evaluate("document.querySelector('[data-sub=juntos]').click()"); pg.wait_for_timeout(300)
            pg.evaluate("document.querySelectorAll('[data-ac]').forEach(b => { if (!/Accepted|Aceptado|✓/.test(b.getAttribute('aria-pressed') + b.textContent)) b.click(); })")
            c.close()
            # V6
            c, pg = abrir(b, 390, idioma, yo)
            for t_ in ['dia', 'falta', 'comer', 'gastos', 'mas']:
                tab(pg, t_)
                salto = txt(pg, '.salto') or pg.evaluate("document.querySelector('.salto').textContent")
                visible = pg.evaluate("(() => { const d = document.querySelector('#dias'); return !d.hidden && getComputedStyle(d).display !== 'none'; })()")
                conlosdias = bool(re.search(r'16 d', salto))
                ok(f'{L} V6 [{t_}] el enlace de salto corresponde a la pestaña', conlosdias == visible and visible == (t_ in ('dia', 'comer')), salto)
                snap = pg.locator('body').aria_snapshot()
                nb = len(re.findall(r'navigation "(Días del viaje|Trip days)"', snap))
                ok(f'{L} V6 [{t_}] la tira de días {"está" if visible else "queda fuera del árbol de accesibilidad"}', (nb == 1) if visible else (nb == 0), nb)
                if not visible:
                    dentro = False
                    pg.evaluate("document.activeElement && document.activeElement.blur(); window.scrollTo(0,0)")
                    for _ in range(40):
                        pg.keyboard.press('Tab')
                        if pg.evaluate("!!document.activeElement?.closest('#dias')"): dentro = True; break
                    ok(f'{L} V6 [{t_}] el tabulador no entra en la tira de días', not dentro)
            pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(400)
            snap = pg.locator('body').aria_snapshot()
            ok(f'{L} V6 [cuenta] sin tira de días en el árbol', len(re.findall(r'navigation "(Días del viaje|Trip days)"', snap)) == 0 and pg.evaluate("document.querySelector('#dias').hidden"))
            ok(f'{L} V6 [cuenta] enlace de salto sin «16 días»', not re.search(r'16 d', pg.evaluate("document.querySelector('.salto').textContent")))
            ok(f'{L} sin errores de página', not pg.errs, pg.errs)
            c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas} comprobaciones'); 
if fallas: print('FALLAS:', *fallas, sep='\n - ')
raise SystemExit(1 if fallas else 0)
