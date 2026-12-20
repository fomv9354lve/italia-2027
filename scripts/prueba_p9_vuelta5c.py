# Road to 9.0 · s_vuelta5c (pantalla, demo): R1 (los cuatro números con las referencias nuevas), P3 («Posible repetido» dice con cuál) y A1/A2/A3 en el asistente. Es y en, 360 y 390 px.
# Correr: BASE=http://localhost:8844 nice -n 15 python3 scripts/prueba_p9_vuelta5c.py
import os, re, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from chk import chk, fin
import pw_r9 as P
MOVER = re.search(r'^export const PROPONER_MOVER = true,', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'reglas.js'), encoding='utf8').read(), re.M) is not None  # [r4b] interruptor de mover/quitar: con él encendido los textos de alcance cambian a propósito
from r9_w_caso import caso
BASE = os.environ.get('BASE', 'http://localhost:8844')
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
def preg(pg, t): pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
L = {'es': dict(res=r'(\d+) de (\d+) reservadas', hub=r'RESERVAS\s*(\d+) de (\d+)', ent=r'(\d+) entradas por reservar', rep='Posible repetido', de='de: '),
     'en': dict(res=r'(\d+) of (\d+) booked', hub=r'RESERVATIONS\s*(\d+) of (\d+)', ent=r'(\d+) entries to book', rep='Possible duplicate', de='of: ')}
def cuatro(pg, T):
    P.sub(pg, 'reservas'); rs = P.texto(pg, '#t-mas'); m = re.search(T['res'], rs); res = int(m.group(2)) if m else None
    P.tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(300); hub = P.texto(pg, '#t-mas'); mh = re.search(T['hub'], hub, re.I); portada = int(mh.group(2)) if mh else None
    P.tab(pg, 'falta'); pg.wait_for_timeout(300); t = P.texto(pg, '#t-falta'); mt = re.search(T['ent'], t); todo = int(mt.group(1)) if mt else 0
    P.sub(pg, 'docs'); pg.wait_for_timeout(600); docs = pg.evaluate("document.querySelectorAll('#t-mas .bol-item').length")
    return dict(reservas=res, portada=portada, todo=todo, docs=docs), rs
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma, ancho in (('es', 360), ('en', 360), ('es', 390)):
        tag = f'{idioma} {ancho}px'; T = L[idioma]
        c, pg = abrir(b, ancho, idioma, extra=caso())
        n0, _ = cuatro(pg, T)
        chk('R1', f'{tag}: base de comparación: los cuatro números coinciden ({n0})', len(set(n0.values())) == 1 and None not in n0.values(), n0)
        # referencias que antes inflaban la cuenta: ninguna debe subirla en las cuatro superficies
        refs = [('Taxi al Coliseo', 'Taxi to the Colosseum'), ('Tren a Pompeya', 'Train to Pompeii'), ('Tienda del museo Uffizi', 'Museum shop at the Uffizi'), ('Hotel cerca de Galleria Borghese', 'Hotel near Galleria Borghese'), ('Pizza after the Uffizi', 'Pizza after the Uffizi'), ('Vista desde el Coliseo hacia el Foro', 'View from the Colosseum toward the Forum')]
        for i, (es, en) in enumerate(refs): cambio(pg, 'plan', {'id': f'v5-ref{i}', 'd': 4 + i, 'h': '19:00', 'quien': 'ambos', 'txt': es, 'txt_en': en})
        n1, rs1 = cuatro(pg, T)
        chk('R1', f'{tag}: seis referencias (taxi, tren, tienda, hotel, pizza, vista) no suben la cuenta ({n0["reservas"]}) en las cuatro superficies', n1 == n0, n1)
        # visita real escrita en italiano o con tilde que antes no se detectaba: sube una en las cuatro
        cambio(pg, 'plan', {'id': 'v5-cup', 'd': 13, 'h': '09:00', 'quien': 'ambos', 'txt': 'Cúpula del Duomo, subir', 'txt_en': 'Duomo dome climb'})
        cambio(pg, 'plan', {'id': 'v5-scavi', 'd': 8, 'h': '09:00', 'quien': 'ambos', 'txt': 'Scavi di Pompei', 'txt_en': 'Scavi di Pompei'})
        n2, _ = cuatro(pg, T)
        chk('R1', f'{tag}: «Cúpula del Duomo, subir» y «Scavi di Pompei» ahora cuentan ({n0["reservas"]} a {n0["reservas"] + 2}) en las cuatro superficies', len(set(n2.values())) == 1 and n2['reservas'] == n0['reservas'] + 2, n2)
        # P3: dos visitas reales que se enciman: la que cuenta dice con cuál se repite
        cambio(pg, 'plan', {'id': 'v5-col2', 'd': 4, 'h': '10:15', 'quien': 'ambos', 'txt': 'Visita al Coliseo', 'txt_en': 'Visit the Colosseum'})
        P.sub(pg, 'reservas'); rs = limpio(P.texto(pg, '#t-mas'))
        chk('P3', f'{tag}: «{T["rep"]}» dice con cuál se repite («{T["de"]}Visita al Coliseo»)', T['rep'] in rs and (T['de'] + 'Visita al Coliseo' in rs or T['de'] + 'Coliseo, Foro Romano y Palatino' in rs or T['de'] + 'Visit the Colosseum' in rs), rs[:300])
        chk('R1', f'{tag}: sin errores de página', not pg.errs, pg.errs[:2]); c.close()
        # ---- asistente
        c, pg = abrir(b, ancho, idioma, asistente=True)
        pg.click('#h-as'); pg.wait_for_selector('#as-t')
        d = pg.evaluate("[...new Set(window.__it27.E.plan.map(p => p.d))][0] ?? 3")
        altaC = {'tabla': 'plan', 'd': d, 'h': '23:15', 'quien': 'ambos', 'txt': 'PRUEBA UNA', 'lugar': None, 'dur_min': 45, 'fecha': None}
        # [8a · A1c] Solo la primera persona del asistente se sustituye; «Museo movido», «Todo listo», «Changes applied»… (nivel 2) quedan visibles y la línea «De la app» se refuerza
        falsas = ['Pasé la cena al viernes.', 'I also paid the hotel.']
        nivel2 = ['Museo movido al jueves.', 'Todo listo.', 'Cambios aplicados.', 'Se aplicó el cambio.', 'Changes applied.', 'Your plan is updated.']
        for f in falsas:
            for nom, cambios in (('sin cambios', []), ('con id', [{**altaC, 'id': 'p1', 'txt': 'EDITADA'}])):
                RESP.update(respuesta=f, cambios=cambios); preg(pg, 'Mueve o borra la cena' if idioma == 'es' else 'Move or delete the dinner')
                r = limpio(pg.inner_text('#as-r'))
                chk('A1', f'{tag}: «{f}» ({nom}) no queda visible, sin tarjeta ni aviso contradictorio, en el idioma de la interfaz', f.rstrip('.!') not in r and pg.locator('.as-cambios').count() == 0 and not re.search(r'Descarté|dropped', r) and re.search(r"I can't|I did not|I did not make|No puedo|No hice|No guardé" + (r"|No moví nada|No quité nada" if MOVER else ''), r), r[:200])
        for f in nivel2:
            for nom, cambios in (('sin cambios', []), ('con id', [{**altaC, 'id': 'p1', 'txt': 'EDITADA'}])):
                RESP.update(respuesta=f, cambios=cambios); preg(pg, 'Mueve o borra la cena' if idioma == 'es' else 'Move or delete the dinner')
                r = limpio(pg.inner_text('#as-r'))
                chk('A1', f'{tag}: «{f}» ({nom}) queda visible (nivel 2), sin tarjeta, y la línea «De la app» se refuerza con «nada se aplicó»', f.rstrip('.!') in r and pg.locator('.as-cambios').count() == 0 and re.search(r'nada se aplicó|nothing was applied', r), r[:200])
        RESP.update(respuesta='Puse el despertador a las 6 en tu lista de recordatorios sugeridos.' if idioma == 'es' else 'I paid attention to the schedule.', cambios=[]); preg(pg, 'qué pasó')
        r = limpio(pg.inner_text('#as-r')); chk('A1', f'{tag}: lo que no es afirmación no se toca', RESP['respuesta'] in r, r[:200])
        # A3: alta con restricción sobre otra cosa conserva la tarjeta; solo consulta bloquea
        RESP.update(respuesta='Propongo una cena.' if idioma == 'es' else 'I suggest a dinner.', cambios=[dict(altaC)])
        for frase in (['Suma una cena el 6, no toques los boletos', 'Quiero agregar un tour el 9, no muevas el tren'] if idioma == 'es' else ["I'd like a walk on day 5; don't delete the dinner", 'Add a task to renew the passport; don\'t change any other task']):
            preg(pg, frase); r = limpio(pg.inner_text('#as-r'))
            chk('A3', f'{tag}: «{frase}» conserva la tarjeta y no dice «solo consultar»', pg.locator('.as-cambios').count() == 1 and not re.search(r'solo consultar|only to look', r), r[:200])
        for frase in (['Solo pregunto, deja el plan como está', 'Dejemos el plan tal cual, solo cuéntame'] if idioma == 'es' else ['Just a question, leave the plan as it is', 'Keep everything as is, just tell me what is on Saturday']):
            preg(pg, frase); r = limpio(pg.inner_text('#as-r'))
            chk('A2', f'{tag}: «{frase}» bloquea la propuesta', pg.locator('.as-cambios').count() == 0, r[:200])
        chk('A1', f'{tag}: sin errores de página en el asistente', not pg.errs, pg.errs[:2]); c.close()
    b.close()
fin()
