# Road to 9.0 · o_moverse_recos (demo): Getting around con guía breve primero y detalle bajo demanda (C05.1),
# vigencia y elegibilidad junto al precio (Q08, C05.2, T08). Es y en; 360 y 390 px.
# Correr: BASE=http://localhost:8815 nice -n 15 python3 scripts/prueba_p9_moverse_recos.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8815'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, idioma, w, dia=None):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': w, 'height': 740}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1500)
    if dia is not None:
        pg.evaluate(f"document.querySelector('#tabs [data-t=dia]').click()"); pg.wait_for_timeout(200)
        pg.evaluate(f"(() => {{ const b = [...document.querySelectorAll('#dias [data-d], #selector-dias [data-d], [data-dia]')].find(x => (x.dataset.d || x.dataset.dia) == '{dia}'); if (b) b.click(); }})()"); pg.wait_for_timeout(300)
    pg.click('#tabs [data-t=mas]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#t-mas [data-sub=moverse]').click()"); pg.wait_for_timeout(900)
    return c, pg, errs
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma in ('es', 'en'):
        es = idioma == 'es'
        for w in (360, 390):
            c, pg, errs = abrir(b, idioma, w)
            alto = pg.evaluate("document.querySelector('#t-mas').scrollHeight"); pant = alto / 740
            print(f'  alto de la sección [{idioma} {w}x740]: {alto} px = {pant:.2f} pantallas')
            if w == 360: ok(f'[{idioma} 360] C05.1: la sección no pasa de 1,6 pantallas antes de desplegar nada', pant <= 1.6, f'{pant:.2f}')
            ok(f'[{idioma} {w}] C05.1: siete bloques de ciudad', pg.locator('details.mv-ciudad').count() == 7, pg.locator('details.mv-ciudad').count())
            ok(f'[{idioma} {w}] C05.1: solo la ciudad del día está abierta y el detalle está plegado', pg.locator('details.mv-ciudad[open]').count() == 1 and pg.evaluate("[...document.querySelectorAll('details.mv-ciudad details.transp')].every(d => !d.open)"))
            ok(f'[{idioma} {w}] sin desborde horizontal', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('#t-mas').scrollWidth <= innerWidth + 1"))
            ok(f'[{idioma} {w}] sin errores de página', not errs, errs)
            if w == 360:
                # abre todo: ninguna acción pequeña, filas sin texto repetido entre ciudades
                pg.evaluate("document.querySelectorAll('details.mv-ciudad, details.transp').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
                filas = pg.evaluate("[...document.querySelectorAll('.mv-fila > span')].map(s => s.innerText.trim())")
                ok(f'[{idioma}] C05.1: no hay renglones repetidos entre ciudades', len(filas) >= 10 and len(set(filas)) == len(filas), filas)
                accs = pg.evaluate("[...document.querySelectorAll('.mv-fila')].map(f => f.querySelectorAll('a.liga').length)")
                ok(f'[{idioma}] C05.1: una acción por renglón de la guía', accs and all(a == 1 for a in accs), accs)
                chicos = pg.evaluate("[...document.querySelectorAll('.mv-fila a.liga, details.mv-ciudad > summary')].filter(e => e.getBoundingClientRect().height < 43).length")
                ok(f'[{idioma}] accesibilidad: acciones y resúmenes de la guía de 44 px o más', chicos == 0, chicos)
                lis = pg.evaluate("[...document.querySelectorAll('details.transp li')].map(l => l.innerText)")
                tar = pg.evaluate("[...document.querySelectorAll('details.transp .tr-fila')].filter(f => /^(Boletos|Tickets)/i.test(f.querySelector('small').innerText)).flatMap(f => [...f.querySelectorAll('li')].map(l => l.innerText))")
                fij = pg.evaluate("[...document.querySelectorAll('details.transp .tr-fila')].filter(f => /^(Tarifas fijas|Fixed fares)/i.test(f.querySelector('small').innerText)).map(f => f.innerText)")
                ok(f'[{idioma}] Q08: cada tabla de tarifas fijas de taxi dice para quién y por qué unidad, y su vigencia', len(fij) >= 3 and all(re.search(r'Cualquier pasajero|Any passenger', x) and re.search(r'por viaje|per ride', x) and re.search(r'Tabla|Table', x) and re.search(r'desde|from|vigencia|validity', x) for x in fij), fij[:1])
                para = re.compile(r'Cualquier|Solo titulares|Any traveler|Only Venezia' )
                ok(f'[{idioma}] Q08: cada tarifa con precio dice para quién vale, unidad y vigencia ({len(tar)})', len(tar) >= 15 and all(para.search(l) and re.search(r'por |per ', l) and re.search(r'Vigencia|In force', l) for l in tar), [l for l in tar if not (para.search(l) and re.search(r'Vigencia|In force', l))][:3])
                flo = [l for l in lis if re.search(r'1[.,]70', l)]
                ok(f'[{idioma}] Q08: Florencia 1.70 va como «sin confirmar», con fecha de intento y motivo, no como cifra firme', bool(flo) and re.search(r'Sin confirmar|Unconfirmed', flo[0]) and '<b>' not in flo[0] and re.search(r'intento|tried', flo[0]) and re.search(r'403', flo[0]), flo)
                bold = pg.evaluate("[...document.querySelectorAll('details.transp li')].filter(l => /1[.,]70/.test(l.innerText)).map(l => l.querySelectorAll('b').length)")
                ok(f'[{idioma}] Q08: la cifra sin confirmar no va en negritas de cifra firme', bold and all(x == 0 for x in bold), bold)
                ven = pg.evaluate("[...document.querySelectorAll('details.transp li')].filter(l => /Venezia Unica/.test(l.innerText)).map(l => l.innerText)")
                ok(f'[{idioma}] Q08/T08: el 1.50 de red completa dice «solo titulares de Venezia Unica, no es para visitantes»', bool(ven) and re.search(r'No es para visitantes|Not for visitors', ven[0]) and re.search(r'Solo titulares|Only Venezia', ven[0]), ven)
                pom = pg.evaluate("[...document.querySelectorAll('details.transp')].find(d => /Pompe/.test(d.querySelector('summary').innerText)).innerText")
                ok(f'[{idioma}] Q08: Pompeya: precio sin confirmar con salida accionable (enlace oficial) y fecha de intento', re.search(r'Sin confirmar|Unconfirmed', pom) and re.search(r'intento|tried', pom) and pg.evaluate("[...document.querySelectorAll('details.transp')].find(d => /Pompe/.test(d.querySelector('summary').innerText)).querySelectorAll('a[href*=unicocampania]').length") >= 1, pom[:300])
                t = pg.evaluate("document.querySelector('#t-mas').innerText")
                ok(f'[{idioma}] C05.2: dato oficial frente a no oficial rotulado y aviso de que no son precios en vivo', re.search(r'No oficial|Unofficial', t) and re.search(r'no son precios en vivo|not live prices', t))
                if not es: ok('[en] sin frases en español en la guía', not re.search(r'\b(Toca tu|Desde Florencia|Cómo llegar|Sin confirmar|Cualquier viajero|por persona)\b', t), t[:200])
            c.close()
    # día de Venecia: la guía del día abre y trae la tarifa de 1.50 a la vista
    for idioma in ('es', 'en'):
        c, pg, errs = abrir(b, idioma, 360, dia=17)
        t = pg.evaluate("document.querySelector('#t-mas').innerText"); es = idioma == 'es'
        ven = pg.evaluate("[...document.querySelectorAll('details.mv-ciudad[open] > summary')].map(s => s.innerText)")
        ok(f'[{idioma}] C05.1: el día de Venecia abre la guía de Venecia', any(re.search(r'Venecia|Venice', s) for s in ven), ven)
        ok(f'[{idioma}] T08: sin abrir nada, la guía de Venecia dice que el 1.50 no es para visitantes', bool(re.search(r'Venezia Unica', t)) and bool(re.search(r'no es para visitantes|not for visitors', t)), t[:300])
        alto = pg.evaluate("document.querySelector('#t-mas').scrollHeight")
        ok(f'[{idioma}] C05.1: el día de Venecia, sin desplegar nada, tampoco pasa de 1,6 pantallas ({alto} px)', alto / 740 <= 1.6, alto)
        c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas}')
if fallas: print('FALLAS:', *fallas, sep='\n - '); raise SystemExit(1)
