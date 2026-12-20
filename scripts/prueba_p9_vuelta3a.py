# Road to 9.0 · s_vuelta3a (pantalla, demo): D-A1, D-A2, A4 (sin conexión), S-P3a/b/c (Spending), G1 (Getting around), TG1 (Together), TR1 (Transport). Es y en, 360 y 390 px.
# Correr: BASE=http://localhost:8833 nice -n 15 python3 scripts/prueba_p9_vuelta3a.py
import os, re, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9'))
from playwright.sync_api import sync_playwright
from chk import chk, fin
import pw_r9 as P
MOVER = re.search(r'^export const PROPONER_MOVER = true,', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'reglas.js'), encoding='utf8').read(), re.M) is not None  # [r4b] interruptor de mover/quitar: con él encendido los textos de alcance cambian a propósito
BASE = os.environ.get('BASE', 'http://localhost:8833')
PET = []; RESP = {'respuesta': 'OK', 'cambios': []}
def servidor(route):
    PET.append(json.loads(route.request.post_data or '{}'))
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def abrir(b, ancho, idioma, ids=None, extra=None, asistente=False, reloj=None, yo=None, alto=844):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    if reloj: c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    if asistente: pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    if ids:
        cuerpo = 'export default ' + P.muestra(ids, extra) + ';'
        pg.route(re.compile(r'.*/web/muestra\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=cuerpo))
    pg.goto(f"{BASE}/web/?demo" + ('&asistente=red' if asistente else '') + (f"&yo={yo}" if yo else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def preg(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
def cam(pg, t, f, ev='UPDATE'): pg.evaluate("([t,f,e])=>window.__it27.cambio({table:t,eventType:e,new:f})", [t, f, ev]); pg.wait_for_timeout(250)
def pon(pg, fs): pg.evaluate("(fs) => { const E = window.__it27.E; E.pagos.splice(0, E.pagos.length, ...fs); window.__it27.pintar(); }", fs); pg.wait_for_timeout(300)
def PG(i, m, **k): return {'id': i, 'monto': m, 'moneda': 'EUR', 'pagado_por': 'osv', 'reparto': 'mitad', 'fecha': '2032-05-04T10:00:00Z', **k}
def desborde(pg): return pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
def limpio(x): return re.sub(r'\s+', ' ', x.replace('\xa0', ' ')).strip()
def numeros(x): return re.findall(r'\d+(?:[.,]\d+)?', x)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            T = f'{idioma} {ancho}px'
            # ---- Assistant: D-A1, D-A2, A4
            c, pg = abrir(b, ancho, idioma, asistente=True)
            pg.click('#h-as'); pg.wait_for_selector('#as-t')
            pg.evaluate("document.querySelectorAll('#dlg details').forEach(d => d.open = true)"); pg.wait_for_timeout(200)
            al = limpio(pg.inner_text('.as-alcance')) if pg.locator('.as-alcance').count() else ''
            chk('D-A1', f'{T}: el panel «Qué toma en cuenta» dice qué puede y qué no puede hacer', ((re.search(r'can suggest adding things to the plan, or moving or removing a plan activity', al) and re.search(r'does not cancel a booking', al) and re.search(r"can't edit other details, book or pay", al)) if idioma == 'en' else (re.search(r'Puede proponerte agregar cosas al plan, o mover o quitar una actividad del plan', al) and re.search(r'no cancela una reserva', al) and re.search(r'No puede editar otros datos, reservar ni pagar', al))) if MOVER else ((re.search(r'only suggest adding', al) and re.search(r"can't edit, move, delete, book or pay", al)) if idioma == 'en' else (re.search(r'Solo puede proponerte agregar', al) and re.search(r'No puede editar, mover, borrar, reservar ni pagar', al))), al)
            d = pg.evaluate("[...new Set(window.__it27.E.plan.map(p => p.d))][0] ?? 3")
            alta = {'tabla': 'plan', 'd': d, 'h': '23:15', 'quien': 'ambos', 'txt': 'PRUEBA UNA', 'lugar': None, 'dur_min': 45, 'fecha': None}
            borre = 'Listo, borré la cena del 6.' if idioma == 'es' else 'Done, I deleted the dinner on the 6th.'
            RESP.update(respuesta=borre, cambios=[]); preg(pg, 'Borra la cena del 6' if idioma == 'es' else 'Delete the dinner on the 6th')
            r = limpio(pg.inner_text('#as-r'))
            chk('D-A1', f'{T}: «{borre}» no se muestra tal cual; dice que no puede y cómo hacerlo a mano', borre not in r and re.search(r"I did not remove anything from the plan.*by hand|No quité nada del plan.*a mano" if MOVER else r"can't delete anything.*by hand|No puedo borrar nada.*a mano", r) and pg.locator('.as-cambios').count() == 0, r)
            mov = 'Moví la cena.' if idioma == 'es' else 'I moved the dinner.'
            RESP.update(respuesta=mov, cambios=[{**alta, 'id': 'p1', 'txt': 'EDITADA'}]); preg(pg, 'Mueve la cena a las 8' if idioma == 'es' else 'Move the dinner to 8')
            r = limpio(pg.inner_text('#as-r'))
            chk('D-A1', f'{T}: «{mov}» con un cambio con id no pinta tarjeta de alta ni el botón «Agregar esto»', pg.locator('.as-cambios').count() == 0 and pg.locator('#as-ok').count() == 0 and mov not in r and 'EDITADA' not in r, r)
            n0 = pg.evaluate("window.__it27.E.plan.filter(p => p.txt === 'EDITADA').length")
            chk('D-A1', f'{T}: no se creó ningún duplicado en el plan', n0 == 0, n0)
            RESP.update(respuesta='Te propongo mover la cena a las 21:00: hazlo desde Día.' if idioma == 'es' else 'I suggest moving the dinner to 9 pm: do it from the Day screen.', cambios=[])
            preg(pg, 'qué opinas'); r = limpio(pg.inner_text('#as-r'))
            chk('D-A1', f'{T}: una propuesta hablada («te propongo mover…») no se toca', RESP['respuesta'] in r, r)
            RESP.update(respuesta='Te propongo agregar esto.' if idioma == 'es' else 'I suggest adding this.', cambios=[dict(alta)]); preg(pg, 'Agrega PRUEBA UNA a las 23:15')
            chk('D-A1', f'{T}: una alta normal sigue pintando su tarjeta con «Agregar»/«Add»', pg.locator('.as-cambios').count() == 1 and pg.locator('#as-ok').count() == 1, pg.inner_text('#as-r'))
            # D-A2
            for frase, esperado in (('No pongas nada en el plan, ¿qué hay hoy?', True), ('no me agendes nada', True), ('No quiero cambios', True), ('no me hagas ningún cambio al plan', True), ('ni agregues ni cambies nada', True), ("Don't put anything in the plan, what is on today?", True), ('Agrega cena; no modifiques el hotel', False), ('Add dinner; do not modify the hotel', False)):
                RESP.update(respuesta='Mira.', cambios=[{**alta, 'txt': 'COLADA'}]); preg(pg, frase)
                sc = PET[-1].get('sin_cambios'); n = pg.locator('.as-cambios').count()
                chk('D-A2', f'{T}: «{frase}» va con sin_cambios={esperado} y {"cero" if esperado else "una"} tarjeta', sc is esperado and n == (0 if esperado else 1), f'sin_cambios={sc} tarjetas={n}')
            chk('D-A1', f'{T}: sin errores de consola en el asistente', not pg.errs, pg.errs[:2])
            # A4: sin conexión
            pg.unroute(re.compile(r'.*/functions/v1/agente/chat.*')); pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), lambda r: r.abort())
            pg.fill('#as-t', '¿qué hay hoy?'); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
            r = limpio(pg.inner_text('#as-r'))
            chk('A4', f'{T}: con la ruta caída dice que no hay conexión y que la pregunta no se envió', re.search(r'no connection.*was not sent', r) if idioma == 'en' else re.search(r'No hay conexión.*no se envió', r), r)
            c.set_offline(True)
            pg.fill('#as-t', '¿qué hay mañana?'); pg.click('#as-ir'); pg.wait_for_timeout(500)
            r = limpio(pg.inner_text('#as-r'))
            chk('A4', f'{T}: sin red dice lo mismo y el botón queda activo', (re.search(r'no connection.*was not sent', r) if idioma == 'en' else re.search(r'No hay conexión.*no se envió', r)) and not pg.evaluate("document.querySelector('#as-ir').disabled"), r)
            chk('A4', f'{T}: sin desborde en el asistente', not desborde(pg), '')
            c.close()
            # ---- Spending: S-P3a, S-P3b, S-P3c
            casos = (('sobrepagado', [PG('h1p', 500, categoria='hospedaje', comercio='Hotel de prueba', bruto={'hotel_id': 'h1'})], True),
                     ('pago_sin_costo', [PG('h1p', 150, categoria='hospedaje', comercio='Hotel de prueba', bruto={'hotel_id': 'h1'})], False),
                     ('parcial', [PG('h1p', 150, categoria='hospedaje', comercio='Hotel de prueba', bruto={'hotel_id': 'h1'})], True),
                     ('pagado', [PG('h1p', 400, categoria='hospedaje', comercio='Hotel de prueba', bruto={'hotel_id': 'h1'})], True))
            for nombre, pagos, con_costo in casos:
                c, pg = abrir(b, ancho, idioma)
                if con_costo: cam(pg, 'hoteles', {'id': 'h1', 'ciudad': 'Roma', 'nombre': 'Hotel de prueba', 'desde': 3, 'hasta': 7, 'costo_eur': 400, 'checkin': '14:00'})
                else: cam(pg, 'hoteles', {'id': 'h1', 'ciudad': 'Roma', 'nombre': 'Hotel de prueba', 'desde': 3, 'hasta': 7, 'checkin': '14:00'}, 'INSERT')
                pon(pg, pagos)
                P.tab(pg, 'gastos'); pg.evaluate("document.querySelectorAll('#t-gastos details').forEach(d => d.open = true)"); pg.wait_for_timeout(200); g = pg.evaluate("[...document.querySelectorAll('#t-gastos .gt-lin li')].filter(x => /Hotel de prueba/.test(x.innerText)).map(x => x.innerText.replace(/\\s+/g,' ')).join(' || ')")
                P.sub(pg, 'stays'); s = pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].filter(x => /Hotel de prueba/.test(x.innerText)).map(x => x.innerText.replace(/\\s+/g,' ')).join(' || ')")
                g, s = limpio(g), limpio(s)
                if nombre == 'sobrepagado':
                    ex = re.search(r'100.{0,3}(más que el costo|more than the cost)', g.replace(' ', '')) or re.search(r'100.{0,12}(más que el costo|more than the cost)', g)
                    ex2 = re.search(r'100.{0,12}(más que el costo|more than the cost)', s)
                    chk('S-P3a', f'{T}: hotel sobrepagado (500 sobre 400): Spending y Stays nombran el excedente de 100', ex and ex2, f'GASTOS: {g} | STAYS: {s}')
                elif nombre == 'pago_sin_costo':
                    pat = r'150.{0,3}pagados, total sin anotar' if idioma == 'es' else r'150.{0,3}paid, total not noted'
                    chk('S-P3b', f'{T}: pago ligado a un hotel sin costo: las dos pantallas dicen «150 € pagados, total sin anotar»', re.search(pat, g) and re.search(pat, s), f'GASTOS: {g} | STAYS: {s}')
                elif nombre == 'parcial':
                    chk('S-P3a', f'{T}: parcial sigue igual en las dos pantallas (150 pagados, faltan 250)', re.search(r'150', g) and re.search(r'250', g) and re.search(r'150', s) and re.search(r'400', s), f'GASTOS: {g} | STAYS: {s}')
                else:
                    chk('S-P3a', f'{T}: pagado exacto sin excedente en las dos pantallas', not re.search(r'más que el costo|more than the cost', g + s) and re.search(r'pagado|paid', g) and re.search(r'pagado|paid', s), f'GASTOS: {g} | STAYS: {s}')
                chk('S-P3a', f'{T} {nombre}: sin desborde ni errores', not desborde(pg) and not pg.errs, pg.errs[:2]); c.close()
            c, pg = abrir(b, ancho, idioma)
            base = PG('c1', 100, categoria='comida', comercio='Cena de prueba')
            pon(pg, [base, PG('c2', 60, categoria='comida', comercio='Otra cena')]); P.tab(pg, 'gastos')
            chk('S-P3c', f'{T}: un pago sin devolver ofrece «Reembolso»', pg.locator('[data-refp="c1"]').count() == 1, '')
            pon(pg, [base, PG('r1', 40, categoria='comida', comercio='Cena de prueba', bruto={'reembolsa': 'c1'})]); P.tab(pg, 'gastos')
            chk('S-P3c', f'{T}: con devolución parcial (40 de 100) el botón sigue', pg.locator('[data-refp="c1"]').count() == 1, '')
            pon(pg, [base, PG('r1', 100, categoria='comida', comercio='Cena de prueba', bruto={'reembolsa': 'c1'})]); P.tab(pg, 'gastos')
            chk('S-P3c', f'{T}: con el 100 % devuelto el botón «Reembolso» ya no se ofrece', pg.locator('[data-refp="c1"]').count() == 0, pg.inner_text('#t-gastos')[:300])
            chk('S-P3c', f'{T}: sin desborde', not desborde(pg), ''); c.close()
            # ---- Getting around: G1
            c, pg = abrir(b, ancho, idioma, ids='F01', reloj='2026-12-10T15:00:00')
            P.sub(pg, 'moverse'); pg.evaluate("document.querySelectorAll('#t-mas details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
            f = limpio(pg.inner_text('.tr-fecha')) if pg.locator('.tr-fecha').count() else ''
            rango = re.search(r'(\d+ de \w+ al \d+ de \w+|\w+ \d+ to \w+ \d+)', f)
            chk('G1', f'{T}: el encabezado de lecturas no dice «hace 0 días» junto a un rango de fechas', rango and not re.search(r'hace 0|0 days ago', f), f)
            chk('G1', f'{T}: sin desborde en Getting around', not desborde(pg), ''); c.close()
            # ---- Together: TG1
            c, pg = abrir(b, ancho, idioma, ids='F01', extra={'acuerdos': json.loads(__import__('subprocess').run(['node', '-e', "import('./scripts/r9/fixtures.mjs').then(m => console.log(JSON.stringify(m.F06(5, ['osv','lau']))))"], capture_output=True, text=True, check=True).stdout)})
            P.sub(pg, 'juntos'); pt = pg.evaluate("(() => { const e = document.querySelector('#pt-bloque'); return e ? e.innerText.replace(/\\s+/g, ' ') : null })()")
            chk('TG1', f'{T}: sin la columna primer_turno el bloque «Quién elige primero» no desaparece y dice que todavía no se puede elegir', pt and re.search(r'cannot be chosen here yet' if idioma == 'en' else r'Todavía no se puede elegir aquí', pt), pt)
            chk('TG1', f'{T}: ese aviso no ofrece botones para elegir', pg.locator('[data-pt]').count() == 0, '')
            chk('TG1', f'{T}: sin desborde en Together', not desborde(pg), ''); c.close()
            # ---- Transport: TR1
            c, pg = abrir(b, ancho, idioma, ids='F01')
            cam(pg, 'traslados', {'id': 'x1', 'd': 7, 'de': 'Roma', 'a': 'Napoles', 'sale': '10:00', 'medio': 'Tren', 'boleto': 'Q1'}, 'INSERT')
            P.sub(pg, 'transport'); x = limpio(P.texto(pg, '#t-mas'))
            chk('TR1', f'{T}: un traslado con boleto, sin precio y sin la columna `pagado` dice «precio sin anotar»', re.search(r'price not noted' if idioma == 'en' else r'precio sin anotar', x), x[:300])
            cam(pg, 'traslados', {'id': 'x1', 'd': 7, 'de': 'Roma', 'a': 'Napoles', 'sale': '10:00', 'medio': 'Tren', 'boleto': 'Q1', 'costo_eur': 45}); P.sub(pg, 'transport'); x = limpio(P.texto(pg, '#t-mas'))
            chk('TR1', f'{T}: con precio y sin la columna `pagado` no dice «precio sin anotar»', not re.search(r'price not noted|precio sin anotar', x), x[:300])
            chk('TR1', f'{T}: sin desborde en Transport', not desborde(pg), ''); c.close()
    b.close()
fin()
