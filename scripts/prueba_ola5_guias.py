# Ola 5 · c_guias (demo): guías de Siena, Pompeya y San Gimignano en Viaje > Moverse; vigencia junto al precio; tarifa de visitante en Venecia;
# recomendación por desplazamiento; sin desbordes a 360 y 390 px; sin frases en español en la vista en inglés.
# Correr: BASE=http://localhost:8803 nice -n 15 python3 scripts/prueba_ola5_guias.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8803'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, idioma, w=390):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': w, 'height': 740}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1500)
    pg.click('#tabs [data-t=mas]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#t-mas [data-sub=moverse]').click()"); pg.wait_for_timeout(900)
    return c, pg, errs
def texto(pg):
    return pg.evaluate("document.querySelector('#t-mas').innerText")
def abrirtodo(pg):
    pg.evaluate("document.querySelectorAll('details.mv-ciudad, details.transp').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
ESP = re.compile(r'\b(Cómo llegar|Comprar y pagar|Validar|Dentro|Precio|Entre ciudades|Tabla |desde \d|sin fecha|sin confirmar|Revisado|Boletos|Pompeya|Páginas leídas|boleto|baja en|se camina|Se camina|regreso|tarifa 20)\b', re.I)
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma in ('es', 'en'):
        es = idioma == 'es'
        for w in (360, 390):
            c, pg, errs = abrir(b, idioma, w); abrirtodo(pg)
            t = texto(pg)
            alto = pg.evaluate("document.querySelector('#t-mas').scrollHeight")
            if es and w == 360: print('  alto de Moverse con todo abierto a 360x740:', alto)
            if True:  # se mide en los dos anchos
                sumarios = pg.evaluate("[...document.querySelectorAll('details.transp > summary')].map(s => s.innerText)")
                for ciudad, nombre in (('Siena', 'Siena'), ('Pompeya', 'Pompeya' if es else 'Pompeii'), ('San Gimignano', 'San Gimignano')):
                    ok(f'[{idioma} {w}] guía de {nombre} aparece', any(nombre in s for s in sumarios), sumarios)
            ok(f'[{idioma} {w}] sin desborde horizontal', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('#t-mas').scrollWidth <= innerWidth + 1"))
            ok(f'[{idioma} {w}] sin errores de página', not errs, errs)
            if w == 390:
                # vigencia junto al precio
                lis = pg.evaluate("[...document.querySelectorAll('details.transp li')].map(l => l.innerText)")
                nap = [l for l in lis if re.search(r'1[.,]90', l)]
                ok(f'[{idioma}] Nápoles: el precio lleva su vigencia al lado', bool(nap) and ('desde' in nap[0] if es else 'from' in nap[0]), nap)
                fl = [l for l in lis if re.search(r'1[.,]70', l)]
                ok(f'[{idioma}] Florencia: tarifa de 2025 lo dice junto al precio', bool(fl) and ('2025' in fl[0]), fl)
                ven = [l for l in lis if re.search(r'9[.,]50', l)]
                ok(f'[{idioma}] Venecia: sencillo de visitante 9.50 con vigencia', bool(ven) and bool(re.search(r'sin fecha|no date', ven[0])), ven)
                uno50 = [l for l in lis if re.search(r'1[.,]50', l) and re.search(r'People Mover', l)]
                ok(f'[{idioma}] Venecia: el 1.50 dice que es sin vaporetto', bool(uno50) and bool(re.search(r'sin vaporetto|no vaporetto', uno50[0])), uno50)
                vb = pg.evaluate("[...document.querySelectorAll('details.transp')].find(d => /Venecia|Venice/.test(d.querySelector('summary').innerText)).innerText")
                ok(f'[{idioma}] Venecia: el pago contactless ya no dice «no verificado»', 'ontactless' in vb and not re.search(r'no verificado|not verified', re.split(r'Boletos|Tickets', vb)[0]), vb[:400])
                ok(f'[{idioma}] la nota de arriba dice «páginas leídas», no «datos revisados»', (('Páginas leídas' in t) if es else ('Pages read' in t)) and 'Datos revisados' not in t and 'Data checked' not in t)
                # recomendación por desplazamiento
                entre = pg.evaluate("[...document.querySelectorAll('.tr-entre li')].map(l => l.innerText)")
                ok(f'[{idioma}] hay recomendación para los 9 desplazamientos', len(entre) == 9, len(entre))
                pares = ['Roma → Nápoles' if es else 'Rome → Naples', 'Siena → Venecia' if es else 'Siena → Venice', 'Siena → San Gimignano', 'San Gimignano → Siena']
                ok(f'[{idioma}] incluye Roma a Nápoles, Siena a Venecia y la excursión a San Gimignano', all(any(x in e for e in entre) for x in pares), entre)
                ok(f'[{idioma}] cada recomendación nombra el medio y dónde se compra', all(re.search(r'trenitalia|italotreno|Unico|at-bus|Trenitalia|EAV', e) for e in entre), entre)
                if not es:
                    resto = ESP.findall(t)
                    ok('[en] ninguna frase en español en la vista en inglés', not resto, resto[:10])
                    # frases españolas largas: palabras vacías comunes
                    palabras = re.findall(r'\b(el|la|los|las|para|con|desde|sin|una|del|que|por)\b', t)
                    ok('[en] sin palabras funcionales del español', len(palabras) <= 3, palabras[:15])
            c.close()
    b.close()
print(f'\n{hechas - len(fallas)} de {hechas}')
raise SystemExit(1 if fallas else 0)
