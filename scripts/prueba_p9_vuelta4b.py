# Road to 9.0 · s_vuelta4b (pantalla, demo): R1, R2, R3 (entradas detectadas por sede) y A1, A3, A4 (asistente). Es y en, 360 y 390 px.
# Correr: BASE=http://localhost:8838 nice -n 15 python3 scripts/prueba_p9_vuelta4b.py
import os, re, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from chk import chk, fin
import pw_r9 as P
MOVER = re.search(r'^export const PROPONER_MOVER = true,', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'reglas.js'), encoding='utf8').read(), re.M) is not None  # [r4b] interruptor de mover/quitar: con él encendido los textos de alcance cambian a propósito
from r9_w_caso import caso
BASE = os.environ.get('BASE', 'http://localhost:8838')
PET = []; RESP = {'respuesta': 'OK', 'cambios': []}
def servidor(route):
    PET.append(json.loads(route.request.post_data or '{}'))
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def abrir(b, ancho, idioma, extra=None, asistente=False):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    if asistente: pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    if extra:
        cuerpo = 'export default ' + P.muestra('F01', extra) + ';'
        pg.route(re.compile(r'.*/web/muestra\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=cuerpo))
    pg.goto(f"{BASE}/web/?demo" + ('&asistente=red' if asistente else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg
def cambio(pg, t, f, ev='INSERT'): pg.evaluate("([t, f, e]) => window.__it27.cambio({ table: t, eventType: e, new: f })", [t, f, ev]); pg.wait_for_timeout(200)
def limpio(x): return re.sub(r'\s+', ' ', x.replace('\xa0', ' ')).strip()
def desborde(pg): return pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
def preg(pg, t): pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
L = {'es': dict(res=r'(\d+) de (\d+) reservadas', hub=r'RESERVAS\s*(\d+) de (\d+)', ent=r'(\d+) entradas por reservar', det='detectado por la sede', nob='No requiere boleto', nota='llega con la actualización de la base'),
     'en': dict(res=r'(\d+) of (\d+) booked', hub=r'RESERVATIONS\s*(\d+) of (\d+)', ent=r'(\d+) entries to book', det='detected from the official site', nob='No ticket needed', nota='can be saved once the database is updated')}
def cuatro(pg, T):
    P.sub(pg, 'reservas'); rs = P.texto(pg, '#t-mas'); m = re.search(T['res'], rs); res = int(m.group(2)) if m else None
    P.tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(300); hub = P.texto(pg, '#t-mas'); mh = re.search(T['hub'], hub, re.I); portada = int(mh.group(2)) if mh else None
    P.tab(pg, 'falta'); pg.wait_for_timeout(300); t = P.texto(pg, '#t-falta'); mt = re.search(T['ent'], t); todo = int(mt.group(1)) if mt else 0
    P.sub(pg, 'docs'); pg.wait_for_timeout(600); docs = pg.evaluate("document.querySelectorAll('#t-mas .bol-item').length")
    return dict(reservas=res, portada=portada, todo=todo, docs=docs), rs
def base_plan(pg): return pg.evaluate("window.__it27.E.plan.filter(p => !p.borrado).length")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            tag = f'{idioma} {ancho}px'; T = L[idioma]
            # ---- R1 / R2: la demo trae Coliseo, Uffizi, Academia, Panteón y Borghese; se miden los cuatro números antes y después
            c, pg = abrir(b, ancho, idioma, extra=caso())
            n0, rs0 = cuatro(pg, T)
            chk('R1', f'{tag}: base de comparación: los cuatro números coinciden ({n0})', len(set(n0.values())) == 1 and None not in n0.values(), n0)
            tot = n0['reservas']
            cambio(pg, 'plan', {'id': 'v4-cena', 'd': 4, 'h': '20:00', 'quien': 'ambos', 'txt': 'Cena cerca del Coliseo', 'txt_en': 'Dinner near the Colosseum'})
            cambio(pg, 'plan', {'id': 'v4-paseo', 'd': 12, 'h': '16:00', 'quien': 'ambos', 'txt': 'Paseo por fuera de la Academia', 'txt_en': 'Walk outside the Accademia'})
            n1, rs1 = cuatro(pg, T)
            chk('R1', f'{tag}: «Cena cerca del Coliseo» y «Paseo por fuera de la Academia» no suben el denominador ({tot} se queda en {tot}) en las cuatro superficies', n1 == n0, n1)
            P.sub(pg, 'reservas'); rs = P.texto(pg, '#t-mas')
            chk('R1', f'{tag}: ninguna de las dos referencias aparece en Reservas como «{T["det"]}»', 'cerca del Coliseo' not in rs and 'near the Colosseum' not in rs and 'por fuera de la Academia' not in rs and 'outside the Accademia' not in rs, rs[:200])
            chk('R2', f'{tag}: con la referencia al lado, el Coliseo y la Academia reales siguen contando (rótulo «{T["det"]}» presente: {rs0.count(T["det"])} = {rs.count(T["det"])})', rs.count(T['det']) == rs0.count(T['det']) and rs.count(T['det']) >= 2, rs.count(T['det']))
            # dos visitas reales: cuentan las dos
            cambio(pg, 'plan', {'id': 'v4-col2', 'd': 8, 'h': '10:00', 'quien': 'ambos', 'txt': 'Visita al Coliseo', 'txt_en': 'Visit the Colosseum'})
            n2, rs2 = cuatro(pg, T)
            chk('R2', f'{tag}: una segunda visita real al Coliseo en otro día suma una entrada en las cuatro superficies ({tot} a {tot + 1}); no desaparecen las dos', len(set(n2.values())) == 1 and n2['reservas'] == tot + 1, n2)
            chk('R1', f'{tag}: sin desborde ni errores', not desborde(pg) and not pg.errs, pg.errs[:2]); c.close()
            # ---- R3: sin la columna sin_boleto se detecta y se cuenta igual, y se dice por qué falta el botón
            c, pg = abrir(b, ancho, idioma, extra=caso())
            pg.evaluate("window.__it27.sinColumnas.add('sin_boleto'); window.__it27.pintar()"); pg.wait_for_timeout(300)
            n3, rs3 = cuatro(pg, T)
            chk('R3', f'{tag}: sin la columna las cuatro superficies dan lo mismo que con ella ({n0["reservas"]})', n3 == n0, n3)
            P.sub(pg, 'reservas'); rs3 = P.texto(pg, '#t-mas')
            chk('R3', f'{tag}: sigue el rótulo «{T["det"]}», no hay botón «{T["nob"]}» y una línea explica que llega con la actualización de la base', rs3.count(T['det']) >= 2 and pg.evaluate("document.querySelectorAll('#t-mas .res-nob').length") == 0 and T['nota'] in rs3 and pg.locator('#t-mas .res-sin-col').count() == 1, rs3[:200])
            chk('R3', f'{tag}: sin desborde ni errores', not desborde(pg) and not pg.errs, pg.errs[:2]); c.close()
            # con la columna: hay botón y no hay línea de aviso
            c, pg = abrir(b, ancho, idioma, extra=caso()); P.sub(pg, 'reservas')
            chk('R3', f'{tag}: con la columna hay botón «{T["nob"]}» y no hay la línea de aviso', pg.evaluate("document.querySelectorAll('#t-mas .res-nob').length") >= 2 and pg.locator('#t-mas .res-sin-col').count() == 0, ''); c.close()
            # ---- Assistant: A1 (pasiva e impersonal en pantalla), A3 (mensaje), A4 (idioma)
            c, pg = abrir(b, ancho, idioma, asistente=True)
            pg.click('#h-as'); pg.wait_for_selector('#as-t')
            d = pg.evaluate("[...new Set(window.__it27.E.plan.map(p => p.d))][0] ?? 3")
            alta = {'tabla': 'plan', 'd': d, 'h': '23:15', 'quien': 'ambos', 'txt': 'PRUEBA UNA', 'lugar': None, 'dur_min': 45, 'fecha': None}
            falsas = ['Se movió la cena al 7.', 'La cena fue eliminada del plan.', 'Dinner was deleted from day 6.', 'Se canceló la reserva.', 'Cena del 6 borrada.', 'Moved!', "Done, it's gone."]
            for f in falsas:
                for nom, cambios in (('sin cambios', []), ('con id', [{**alta, 'id': 'p1', 'txt': 'EDITADA'}])):
                    RESP.update(respuesta=f, cambios=cambios); preg(pg, 'Mueve o borra la cena' if idioma == 'es' else 'Move or delete the dinner')
                    r = limpio(pg.inner_text('#as-r'))
                    # [8a · A1c] pasivas e impersonales (nivel 2): el texto no se toca y la línea «De la app» se refuerza; solo la primera persona del asistente se sustituye
                    chk('A1', f'{tag}: «{f}» ({nom}) queda visible (nivel 2), sin tarjeta, y la línea «De la app» se refuerza', f.rstrip('.!') in r and pg.locator('.as-cambios').count() == 0 and pg.locator('#as-ok').count() == 0 and re.search(r'nada se aplicó|nothing was applied', r), r[:200])
            RESP.update(respuesta='Ayer cenaron en Roscioli. El vuelo fue reprogramado por la aerolínea. Puse atención al horario.' if idioma == 'es' else 'The flight was rescheduled by the airline. I paid attention to the schedule.', cambios=[]); preg(pg, 'qué pasó')
            r = limpio(pg.inner_text('#as-r'))
            chk('A1', f'{tag}: descripciones del pasado del viaje no se tocan', RESP['respuesta'] in r, r[:200])
            # A3
            RESP.update(respuesta='Propongo un paseo.' if idioma == 'es' else 'I suggest a walk.', cambios=[dict(alta)])
            frase = 'Quiero que agregues un paseo por Trastevere, sin cambiar nada del día 5' if idioma == 'es' else "Please add a gelato stop on day 3, don't modify anything else on that day"
            preg(pg, frase); r = limpio(pg.inner_text('#as-r'))
            chk('A3', f'{tag}: una alta con restricción sobre otra cosa conserva la tarjeta y NO dice «pediste solo consultar»', pg.locator('.as-cambios').count() == 1 and not re.search(r'solo consultar|only to look', r), r[:200])
            frase = 'Agrega una cena, sin cambiar nada' if idioma == 'es' else 'Add a dinner, without changing anything'
            preg(pg, frase); r = limpio(pg.inner_text('#as-r'))
            chk('A3', f'{tag}: pidió alta y «no cambies nada» tras ella (se entiende: nada más): la tarjeta se conserva y el mensaje no dice que pidió solo consultar [expectativa cambiada en 5c]', pg.locator('.as-cambios').count() == 1 and not re.search(r'solo consultar|only to look', r), r[:200])
            preg(pg, 'No modifiques nada, ¿qué hay hoy?' if idioma == 'es' else "Don't modify anything, what's on today?"); r = limpio(pg.inner_text('#as-r'))
            chk('A3', f'{tag}: una consulta de verdad sí dice «pediste solo consultar»', re.search(r'pediste solo consultar|only to look', r), r[:200])
            # A4: respuesta del modelo en el otro idioma
            otra = 'I moved your dinner to day 7. Enjoy Rome!' if idioma == 'es' else 'Moví la cena al 7. ¡Disfruta Roma!'
            RESP.update(respuesta=otra, cambios=[{**alta, 'id': 'p1', 'txt': 'EDITADA'}]); preg(pg, 'hola')
            r = limpio(pg.inner_text('#as-r'))
            chk('A4', f'{tag}: interfaz y modelo en idiomas distintos: la corrección sale en el idioma de la interfaz y no hay aviso en otro idioma', re.search((r"I did not move anything" if idioma == 'en' else r'No moví nada') if MOVER else (r"I can't move" if idioma == 'en' else r'No puedo mover'), r) and not re.search(r'Descarté|dropped', r), r[:240])
            chk('A1', f'{tag}: sin errores de consola en el asistente', not pg.errs, pg.errs[:2]); c.close()
    b.close()
fin()
