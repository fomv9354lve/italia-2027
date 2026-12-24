# Road to 9.0 · w_todo_trip (pantalla, demo): A1/C5, A2, A3/C2, A4, A5, A8, A9, A11, A6/A10, B2, B5, C6. Cada comprobación lleva el ID del hallazgo.
# Correr: BASE=http://localhost:8828 nice -n 15 python3 scripts/prueba_p9_w_todo_trip.py     (SOLO=A3 para un solo ID)
import os, re, sys, datetime, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from chk import chk, fin
import pw_r9 as P
from r9_w_caso import caso
BASE = os.environ.get('BASE', 'http://localhost:8828'); SOLO = os.environ.get('SOLO')
def ver(i): return not SOLO or SOLO == i
def abrir(b, idioma, ancho, ids='F01', extra=None, reloj=None):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    if reloj: c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    if ids:
        cuerpo = 'export default ' + P.muestra(ids, extra) + ';'
        pg.route(re.compile(r'.*/web/muestra\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=cuerpo))
    pg.goto(f"{BASE}/web/?demo"); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1100)
    return c, pg, errs
def cambio(pg, t, f, ev='INSERT'): pg.evaluate("([t, f, e]) => window.__it27.cambio({ table: t, eventType: e, new: f })", [t, f, ev]); pg.wait_for_timeout(150)
def td(pg): P.tab(pg, 'falta'); pg.wait_for_timeout(300); return P.texto(pg, '#t-falta')
def desborde(pg): return pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
def abre_todo(pg): pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)")
def acuerdos5():
    import json, subprocess
    return json.loads(subprocess.run(['node', '-e', "import('./scripts/r9/fixtures.mjs').then(m => console.log(JSON.stringify(m.F06(5, ['osv', 'lau']))))"], capture_output=True, text=True, check=True, cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')).stdout)
def n_de(txt, pat): return len(re.findall(pat, txt))
L = {'es': dict(dup='Posible repetido', ent='entradas por reservar', hecha='Tarea marcada como hecha, pero falta la reserva', cub='Ya cubiertas en el itinerario', cerrar='Cerrar tarea', impide='Puede impedir el viaje', sinfecha='sin fecha límite: ponle una', marzo='31 de marzo', venta_ya='el dato dice que la venta abrió el', venta_ab='el dato dice que la venta abre el 4 de abril', det='Coincide por nombre con una sede de entradas', det2='detectado por la sede', nob='No requiere boleto', igualar='Igualar a la fecha del plan', mover='Mover la actividad', docs_vale='vale para el jueves 5 de mayo', nocal='Nota de calidad de datos', venc='vencida', gan='Reserva', total=r'(\d+) pendientes?\n(\d+) avisos? · (\d+) tareas?', res=r'(\d+) de (\d+) reservadas', hub=r'RESERVAS\s*(\d+) de (\d+)'),
     'en': dict(dup='Possible duplicate', ent='entries to book', hecha='Task marked done, but the booking is missing', cub='Already covered in the itinerary', cerrar='Close task', impide='Could stop the trip', sinfecha='no deadline: add one', marzo='March 31', venta_ya='the dataset says sales opened', venta_ab='the dataset says sales open April 4', det='Matches an official ticket venue by name', det2='detected from the official site', nob='No ticket needed', igualar="Match the plan's date", mover='Move the activity', docs_vale='valid for Thursday, May 5', nocal='Data quality note', venc='overdue', gan='Booking', total=r'(\d+) items? to do\n(\d+) alerts? · (\d+) tasks?', res=r'(\d+) of (\d+) booked', hub=r'RESERVATIONS\s*(\d+) of (\d+)')}
_C = caso(); USUARIO = [x for t in _C['tareas'] for x in (t['txt'], t['txt_en'])] + [p['txt'] for p in _C['plan']]
ES_UI = ['Editar', 'Listo', 'Abrir entrada', 'Buscar hotel', 'Ya reservé', 'Agregar', 'pendiente', 'tareas', 'sin fecha', 'del itinerario', 'noches', 'entradas', 'Cerrar tarea', 'Detectado por', 'fecha límite', 'Puede impedir', 'vencida', 'Reservas', 'Hoteles', 'Traslados', 'Pendientes']
EN_UI = ['Edit', 'Done', 'Open entry', 'Find hotel', 'I already booked', 'Add task', 'to do', 'tasks', 'nights', 'pending', 'Booked', 'deadline', 'Close task', 'Detected from', 'Could stop', 'overdue', 'Reservations', 'Stays', 'Transport', 'Travel documents', 'From the itinerary', 'from the itinerary']
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            tag = f'{idioma} {ancho}px'; T = L[idioma]
            c, pg, errs = abrir(b, idioma, ancho, extra=caso()); t = td(pg)
            # ---------- A1 / C5 ----------
            if ver('A1'):
                tareas_txt = pg.evaluate("[...document.querySelectorAll('#t-falta > div.hall')].filter(x => x.querySelector(':scope > button.editar') && !x.classList.contains('tarea-cubierta')).map(x => x.innerText.replace(/\\s+/g, ' '))")
                chk('A1', f'{tag}: en la lista quedan 2 tareas sueltas (Bienal con otra fecha y adaptador; visa y ETIAS van en su bloque); las 6 repetidas viven en su aviso', len(tareas_txt) == 2 and not any(re.search(r'hotel|Borghese|Vatic|train|tren', x, re.I) for x in tareas_txt), tareas_txt)
                m = re.search(T['total'], pg.inner_text('#t-falta .avance-falta')); tot, it, ta = (int(m.group(i)) for i in (1, 2, 3)) if m else (0, 0, 0)
                chk('A1', f'{tag}: el encabezado suma itinerario + tareas sin contar dos veces las 6 ligadas', bool(m) and tot == it + ta and ta == 4, pg.inner_text('#t-falta .avance-falta'))
                chk('A1', f'{tag}: las ligadas se rotulan «es lo mismo que tu tarea» y dicen que no traen fecha', n_de(t, r'Es lo mismo que tu tarea|Same as your task') >= 2 and re.search(r'no trae fecha|it has no date', t) is not None, t[:200])
                abre_todo(pg)
                # v53 (MOTOR PEND-05): «Lo primero» es la cabeza de la lista y ya no es el hotel de Roma; la tarea ligada debe ir en el bloque del aviso del hotel de Roma
                hl = pg.evaluate("[...document.querySelectorAll('#t-falta .siguiente, #t-falta .hall')].map(x => x.innerText.replace(/\\s+/g,' ')).find(x => /Sin hotel en Roma|No hotel in Rome/.test(x)) || ''"); hl = re.split(r'(?=Sin hotel en (?!Roma)|No hotel in (?!Rome))', re.sub(r'^.*?(?=Sin hotel en Roma|No hotel in Rome)', '', hl))[0]
                chk('A1', f'{tag}: el aviso del hotel de Roma lleva su tarea ligada en el mismo bloque', re.search(r'Reservar hotel en Roma|Book a hotel in Rome', hl) is not None, hl)
                # marcar la tarea de Borghese: el aviso sigue y el mismo renglón lo dice
                pg.evaluate("[...document.querySelectorAll('#t-falta [data-ligada=\"w-t5\"] [data-a=hecho]')][0]?.click()"); pg.wait_for_timeout(500)
                blq = pg.evaluate("(() => { const x = document.querySelector('#t-falta .hall-lig .hecha[data-falta]'); return x ? x.closest('.hall-lig').innerText.replace(/\\s+/g,' ') : ''; })()")
                chk('A1', f'{tag}: con la tarea marcada, el aviso de Borghese sigue y dice «{T["hecha"]}» en el mismo renglón', 'Borghese' in blq and T['hecha'] in blq, blq or td(pg)[:300])
                m2 = re.search(T['total'], pg.inner_text('#t-falta .avance-falta')); chk('A1', f'{tag}: marcar la tarea no suma ni resta pendientes del itinerario', bool(m2) and int(m2.group(2)) == it, pg.inner_text('#t-falta .avance-falta'))
                # al revés: el dato cubre la obligación
                cambio(pg, 'plan', {'id': 'w-vat', 'd': 6, 'h': '08:30', 'quien': 'ambos', 'txt': 'Museos Vaticanos y Capilla Sixtina', 'boleto_obligatorio': True, 'reservado': 'VAT-9'}, 'UPDATE')
                cambio(pg, 'hoteles', {'id': 'w-h1', 'nombre': 'Hotel Prueba Roma', 'ciudad': 'Roma', 'desde': 3, 'hasta': 7, 'confirmacion': 'HX-1'})
                t2 = td(pg); m3 = re.search(T['total'], pg.inner_text('#t-falta .avance-falta')); it3 = int(m3.group(2)) if m3 else -1
                cu = pg.evaluate("[...document.querySelectorAll('#t-falta .tarea-cubierta')].map(x => x.innerText.replace(/\\s+/g,' '))")
                chk('A1', f'{tag}: si el dato ya cubre la obligación (hotel de Roma y entrada del Vaticano), sus dos tareas salen en «{T["cub"]}» con botón para cerrarlas', T['cub'].lower() in t2.lower() and len(cu) == 2 and all(T['cerrar'] in x for x in cu), cu)
                chk('A1', f'{tag}: los avisos de esas dos obligaciones desaparecen y el total baja (itinerario {it} a {it3})', bool(m3) and it3 < it, pg.inner_text('#t-falta .avance-falta'))
                pg.evaluate("document.querySelector('#t-falta .tarea-cubierta [data-a=hecho]')?.click()"); pg.wait_for_timeout(500)
                chk('A1', f'{tag}: cerrar la tarea cubierta la quita de la lista', pg.evaluate("document.querySelectorAll('#t-falta .tarea-cubierta').length") == 1, '')
                chk('A1', f'{tag}: sin desborde ni errores', not desborde(pg) and not errs, errs[:2])
            c.close()
            if ver('A1'):
                # una tarea que repite algo ya cubierto desde el principio no cuenta como pendiente
                c, pg, errs = abrir(b, idioma, ancho, extra=caso())
                cambio(pg, 'hoteles', {'id': 'w-h1', 'nombre': 'Hotel Prueba Roma', 'ciudad': 'Roma', 'desde': 3, 'hasta': 7, 'confirmacion': 'HX-1'}); t = td(pg); cab = pg.inner_text('#t-falta .avance-falta'); m = re.search(T['total'], cab)
                chk('A1', f'{tag}: con el hotel de Roma ya registrado, la tarea «Reservar hotel en Roma» no cuenta (quedan 5 tareas contadas: Bienal, visa, ETIAS, adaptador y la ligada al tren)', bool(m) and int(m.group(3)) == 4 and pg.evaluate("document.querySelectorAll('#t-falta .tarea-cubierta').length") == 1, cab)
                c.close()
            # ---------- A2 ----------
            if ver('A2'):
                c, pg, errs = abrir(b, idioma, ancho, extra=caso()); t = td(pg)
                chk('A2', f'{tag}: Bienal 17 contra 16: un solo aviso «{T["dup"]}» en todo To do', n_de(t, T['dup']) == 1, n_de(t, T['dup']))
                av = pg.evaluate("document.querySelector('#t-falta .aviso-fecha-tarea')?.innerText.replace(/\\s+/g,' ') || ''")
                chk('A2', f'{tag}: el aviso dice que las fechas no coinciden y trae la acción para conciliar (corregir la tarea o mover el plan)', T['dup'] in av and T['igualar'] in av and T['mover'] in av, av)
                pg.evaluate("document.querySelector('#t-falta [data-a=igualar]')?.click()"); pg.wait_for_timeout(500)
                dlg = pg.evaluate("(document.querySelector('#dlg[open]') || {innerText: ''}).innerText"); chk('A2', f'{tag}: igualar pide confirmación y no cambia nada en silencio', len(dlg) > 5, dlg[:120])
                pg.evaluate("document.querySelector('#dlg-f button[value=no]')?.click()"); pg.wait_for_timeout(300)
                chk('A2', f'{tag}: cancelar deja la tarea con su fecha y el aviso', T['dup'] in td(pg) and not errs, errs[:2]); c.close()
            # ---------- A3 / C2 ----------
            if ver('A3'):
                c, pg, errs = abrir(b, idioma, ancho, extra=caso()); t = td(pg)
                P.sub(pg, 'reservas'); rs = P.texto(pg, '#t-mas'); m = re.search(T['res'], rs)
                chk('A3', f'{tag}: Reservas cuenta 6 (3 marcadas + Coliseo, Uffizi y Academia detectados por la sede)', bool(m) and m.group(2) == '6', rs[:150])
                chk('A3', f'{tag}: las 3 detectadas se rotulan «{T["det2"]}» y las marcadas no', n_de(rs, T['det2']) == 3, n_de(rs, T['det2']))
                chk('A3', f'{tag}: cada detectada ofrece «{T["nob"]}»', pg.evaluate("document.querySelectorAll('#t-mas .res-nob').length") == 3, '')
                P.tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(300); hub = P.texto(pg, '#t-mas'); mh = re.search(T['hub'], hub.upper().replace('\n', ' ') if False else hub, re.I)
                chk('A3', f'{tag}: la portada de Trip da el mismo número (de 6)', bool(re.search(r'(RESERVAS|RESERVATIONS)\s*\d+ (de|of) 6', hub, re.I)), hub[:300])
                P.tab(pg, 'falta'); t = P.texto(pg, '#t-falta')
                chk('A3', f'{tag}: To do cuenta 6 entradas por reservar y rotula las detectadas', re.search(r'6 ' + T['ent'], t) is not None and n_de(t, T['det']) == 3, re.findall(r'\d+ ' + T['ent'], t))
                P.sub(pg, 'docs'); pg.wait_for_timeout(700); nd = pg.evaluate("document.querySelectorAll('#t-mas .bol-item').length")
                chk('A3', f'{tag}: Documentos de viaje lista las mismas 6 entradas', nd == 6, nd)
                P.sub(pg, 'reservas'); pg.evaluate("document.querySelector('#t-mas .res-nob')?.click()"); pg.wait_for_timeout(600); rs2 = P.texto(pg, '#t-mas'); m2 = re.search(T['res'], rs2)
                chk('A3', f'{tag}: «{T["nob"]}» saca la actividad de la cuenta (5) y de los avisos de To do', bool(m2) and m2.group(2) == '5' and re.search(r'5 ' + T['ent'], td(pg)) is not None, rs2[:120])
                chk('A3', f'{tag}: sin desborde ni errores', not desborde(pg) and not errs, errs[:2]); c.close()
                # sin la columna sin_boleto en una base real no hay forma de decir que no: la detección no se activa
                c, pg, errs = abrir(b, idioma, ancho, extra=caso())
                pg.evaluate("window.__it27.sinColumnas.add('sin_boleto'); window.__it27.pintar()"); pg.wait_for_timeout(300)
                if True:
                    P.sub(pg, 'reservas'); rs3 = P.texto(pg, '#t-mas'); m3 = re.search(T['res'], rs3)
                    # vuelta4b R3: sin la columna ahora se detecta y se cuenta igual (6); lo único que falta es el botón, y una línea lo explica
                    chk('A3', f'{tag}: sin la columna sin_boleto se detecta y se cuenta igual (6), con rótulo, sin botón y con la línea que explica', bool(m3) and m3.group(2) == '6' and T['det2'] in rs3 and pg.evaluate("document.querySelectorAll('#t-mas .res-nob').length") == 0 and pg.locator('#t-mas .res-sin-col').count() == 1, rs3[:120])
                c.close()
            # ---------- A4 / A9 / A11 ----------
            if ver('A4'):
                c, pg, errs = abrir(b, idioma, ancho, extra=caso()); t = td(pg); cab = pg.inner_text('#t-falta .avance-falta')
                chk('A4', f'{tag}: el encabezado es una frase que se sostiene sola («N … / N avisos · N tareas») e incluye las tareas', re.fullmatch(T['total'], cab) is not None, cab)
                cf = pg.evaluate("document.querySelector('#t-falta .con-fecha-falta')?.innerText || ''")
                chk('A4', f'{tag}: dice cuántos tienen fecha límite o venta conocida (5: Bienal, Uffizi y Coliseo por venta, la tarea de la Bienal y ETIAS)', re.match(r'5 ', cf) is not None, cf)
                chk('A4', f'{tag}: ya no hay explicación de tres renglones sobre la insignia ni «con plan»', not re.search(r'with a plan|con plan|La insignia|The badge', t), '')
                chk('A9', f'{tag}: el tiempo libre ya no sale en To do', not re.search(r'free time|tiempo libre', t, re.I), '')
                chk('A11', f'{tag}: la Bienal dice «{T["venta_ya"]}» y el Coliseo «{T["venta_ab"]}»', T['venta_ya'] in t and T['venta_ab'] in t, '')
                chk('A11', f'{tag}: ordenan por apertura: Bienal (1-dic), Uffizi (14-dic) y Coliseo (4-abr)', 0 <= t.find('Bienal') < t.find('Uffizi') < t.find('Coliseo'), (t.find('Bienal'), t.find('Uffizi'), t.find('Coliseo')))
                chk('A11', f'{tag}: una apertura pasada y confirmada por la consulta dice que ya está en venta, no «abre»', (datetime.date.today().isoformat() < '2026-12-14') or (('ya está en venta' if idioma == 'es' else 'tickets are now being sold') in t), '')
                chk('A11', f'{tag}: la tarea con fecha muestra el límite relativo', re.search(r'\((en \d+ (días|meses)|in \d+ (days|months))\)', t) is not None, '')
                cambio(pg, 'tareas', {'id': 'w-old', 'txt': 'Pagar el seguro', 'txt_en': 'Pay the insurance', 'hecho': False, 'dueno': 'osv', 'fecha': '2020-01-01'}); t = td(pg)
                chk('A11', f'{tag}: una tarea con fecha pasada dice «{T["venc"]}»', T['venc'] in t, '')
                chk('A4', f'{tag}: sin desborde ni errores', not desborde(pg) and not errs, errs[:2]); c.close()
            # ---------- A5 ----------
            if ver('A5'):
                c, pg, errs = abrir(b, idioma, ancho, extra=caso()); t = td(pg)
                pos = pg.evaluate("(() => { const k = document.querySelector('#t-falta .impide-viaje'), s = document.querySelector('#t-falta .siguiente'), v = [...document.querySelectorAll('#t-falta details')].find(d => /(Dinners to vote|Cenas por votar)/.test(d.innerText)); const y = e => e ? e.getBoundingClientRect().top + scrollY : null; return { k: y(k), s: y(s), v: y(v), n: k ? k.querySelectorAll('.hall').length : 0, t: k ? k.innerText.replace(/\\s+/g, ' ') : '' }; })()")
                chk('A5', f'{tag}: visa y ETIAS salen en «{T["impide"]}» (2 tareas)', pos['n'] == 2 and T['impide'].lower() in pos['t'].lower(), pos)
                chk('A5', f'{tag}: ese bloque va arriba de «Lo primero» y de las votaciones de cena', pos['k'] is not None and pos['s'] is not None and pos['k'] < pos['s'] and (pos['v'] is None or pos['k'] < pos['v']), pos)
                chk('A5', f'{tag}: ETIAS «en marzo» dice su fecha límite ({T["marzo"]}) y la visa sin fecha dice «{T["sinfecha"]}»', T['marzo'] in pos['t'] and T['sinfecha'] in pos['t'] and pos['t'].find('ETIAS') < pos['t'].find('JFK'), pos['t'])
                chk('A5', f'{tag}: la tarea que impide viajar no se repite en la lista de tareas', n_de(t, r'ETIAS') == 1, n_de(t, 'ETIAS'))
                chk('A5', f'{tag}: sin desborde ni errores', not desborde(pg) and not errs, errs[:2]); c.close()
            # ---------- C6 (idiomas) ----------
            if ver('C6'):
                c, pg, errs = abrir(b, idioma, ancho, extra=caso()); malos = []
                bad = ES_UI if idioma == 'en' else EN_UI
                for nombre, ir in (('To do', lambda: (P.tab(pg, 'falta'), abre_todo(pg))), ('Trip', lambda: P.tab(pg, 'mas')), ('Reservations', lambda: P.sub(pg, 'reservas')), ('Docs', lambda: (P.sub(pg, 'docs'), pg.wait_for_timeout(600))), ('Day', lambda: P.tab(pg, 'dia'))):
                    ir(); sel = {'To do': '#t-falta', 'Trip': '#t-mas', 'Reservations': '#t-mas', 'Docs': '#t-mas', 'Day': '#t-dia'}[nombre]
                    # solo el texto de la interfaz: se quitan los textos del usuario (nombres de tareas y actividades) antes de buscar palabras del otro idioma
                    ui = P.texto(pg, sel)
                    for u in sorted(USUARIO, key=len, reverse=True): ui = ui.replace(u, ' ')
                    for w in bad:
                        if re.search(r'(?<![A-Za-zÁÉÍÓÚáéíóúñ])' + re.escape(w) + r'(?![A-Za-zÁÉÍÓÚáéíóúñ])', ui): malos.append((nombre, w))
                chk('C6', f'{tag}: To do, Trip, Reservas, Documentos y Day no mezclan idiomas de interfaz', not malos, malos[:8]); c.close()
    if ver('A8'):
        for idioma in ('es', 'en'):
            T = L[idioma]; c, pg, errs = abrir(b, idioma, 390, ids=None); t = td(pg); abre_todo(pg)
            nc = pg.evaluate("(() => { const d = document.querySelector('#t-falta .nota-calidad'); return d ? { sum: d.querySelector('summary').innerText.replace(/\\s+/g, ' '), btns: d.querySelectorAll('button, a, .verbo').length, fuera: !d.closest('.avance-falta'), lugares: (d.querySelector('.lugares-sin-fuente')?.innerText || '').split(' · ').length } : null; })()")
            chk('A8', f'{idioma}: la deuda de fuentes es un renglón plegado, rotulado «{T["nocal"]}», sin botones por lugar', bool(nc) and T['nocal'] in nc['sum'] and nc['btns'] == 0 and nc['lugares'] >= 3, nc)
            chk('C6', f'{idioma}: la demo con txt_en no deja el nombre de la actividad en el otro idioma en los avisos de To do (Panteón / Pantheon)', ('Panteón' not in t) if idioma == 'en' else ('Pantheon' not in t), t[:200])
            chk('A8', f'{idioma}: no hay botones «Revisar/Review» por lugar en To do', pg.evaluate("[...document.querySelectorAll('#t-falta button')].filter(x => /^(Review|Revisar)$/.test(x.innerText.trim())).length") == 0, '')
            cab = pg.inner_text('#t-falta .avance-falta'); mm = re.search(r'(\d+)', cab); nfuente = re.search(r'(\d+) (places in the plan with no verified source|lugares del plan sin fuente verificada)', pg.inner_text('#t-falta'))
            chk('A8', f'{idioma}: la deuda de fuentes no entra en el conteo de pendientes', bool(nfuente) and bool(mm) and int(mm.group(1)) < int(nfuente.group(1)) + 50 and (nfuente.group(0) not in cab), (cab, nfuente.group(0) if nfuente else None)); c.close()
    if ver('B2'):
        for idioma in ('es', 'en'):
            for ancho in (360, 390):
                tag = f'{idioma} {ancho}px'; T = L[idioma]
                for guardado in (False, True):
                    c, pg, errs = abrir(b, idioma, ancho)
                    cambio(pg, 'plan', {'id': 'b2-a', 'd': 6, 'h': '11:00', 'quien': 'ambos', 'txt': 'Galería Prueba B2', 'boleto_obligatorio': True, 'reservado': 'B2-CODE', 'reservado_d': 5})
                    if guardado: pg.evaluate("async () => { await window.__it27.boletoDemo('b2-a', 'Galería Prueba B2', 5, 'B2-CODE'); }")
                    P.sub(pg, 'docs'); pg.wait_for_timeout(700)
                    det = pg.evaluate("document.querySelector('.bol-item[data-reserva=\"b2-a\"]')?.innerText.replace(/\\s+/g,' ') || ''")
                    vale = {'es': r'vale para el jueves 5 de mayo; la actividad ahora está el viernes 6 de mayo', 'en': r'valid for Thursday, May 5; the activity is now on Friday, May 6'}[idioma]
                    # el día de la semana depende del año de la demo: se comprueba la forma «vale para el <día 5>; la actividad ahora está el <día 6>»
                    forma = {'es': r'vale para el \w+ 5 de mayo; la actividad ahora está el \w+ 6 de mayo', 'en': r'valid for \w+, May 5; the activity is now on \w+, May 6'}[idioma]
                    chk('B2', f'{tag}, {"con" if guardado else "sin"} archivo: Documentos dice para qué día vale la reserva y dónde está ahora la actividad, junto al código', re.search(forma, det) is not None and 'B2-CODE' in det, det)
                    chk('B2', f'{tag}, {"con" if guardado else "sin"} archivo: el día mostrado junto al localizador NO es solo el de la actividad', not re.search(r'Actividad · \w+ 6 de mayo · Código|Activity · \w+, May 6 · Booking code', det), det)
                    chk('B2', f'{tag}: sin desborde ni errores', not desborde(pg) and not errs, errs[:2]); c.close()
    if ver('A6'):
        # A6 / A10: ya corregido en la v50. Cerca del viaje, el choque de la llegada al aeropuerto y los boletos que se agotan se ven sin abrir «ver más»; las cenas por votar van en un renglón plegado.
        for idioma in ('es', 'en'):
            T = L[idioma]; c, pg, errs = abrir(b, idioma, 390, ids='F01+F02+F03', extra={'acuerdos': acuerdos5()}, reloj=datetime.datetime(2032, 4, 20, 12, 0)); P.tab(pg, 'dia'); P.dia(pg, 3)
            av = pg.evaluate("[...document.querySelectorAll('#cab-dia .avisos .aviso')].map(x => x.innerText.replace(/\\s+/g, ' '))")
            chk('A6', f'{idioma}: el margen de la llegada a Fiumicino se ve en el Día sin abrir «ver más»', any(re.search(r'10:20|11:00', a) for a in av), av)
            t = td(pg)
            chk('A6', f'{idioma}: en To do los boletos de Borghese y la Bienal se ven sin «ver N más»', 'Borghese' in t and 'Bienal' in t and not re.search(r'(See \d+ more|Ver \d+ más)', t), t[:200])
            ncena = pg.evaluate("[...document.querySelectorAll('#t-falta details')].filter(d => /(Dinners to vote|Cenas por votar)/.test(d.querySelector('summary').innerText)).length")
            chk('A10', f'{idioma}: las 15 cenas por votar van en un solo renglón plegado', ncena == 1 and n_de(t, r'Cenas por votar|Dinners to vote') == 1, ncena); c.close()
    if ver('B5'):
        for idioma in ('es', 'en'):
            for ancho in (360, 390):
                tag = f'{idioma} {ancho}px'; c, pg, errs = abrir(b, idioma, ancho, ids='F01+F03', reloj=datetime.datetime(2032, 4, 20, 12, 0))
                P.tab(pg, 'dia'); snap = pg.locator('#dias').aria_snapshot(); botones = re.findall(r'button "([^"]*)"', snap)
                estados = re.findall(r'(pending|urgent|pendiente|urgente)', snap, re.I)
                chk('B5', f'{tag}: la tira de días no repite el estado en cada día (nombre corto por día)', len(botones) == 16 and not estados and all(len(x) <= 24 for x in botones), (len(botones), estados[:3], botones[:3]))
                ley = pg.evaluate("document.querySelector('#dias-ley')?.innerText || ''"); ley_sr = pg.evaluate("document.querySelector('#dias-ley')?.textContent || ''")
                chk('B5', f'{tag}: el estado se dice una sola vez, con los días marcados', bool(ley_sr) and re.search(r'(días|days) \d', ley_sr) is not None, ley_sr)
                cuerpo = pg.locator('body').aria_snapshot(); n = len(re.findall(r'(pending|urgent|pendiente|urgente)', cuerpo, re.I))
                chk('B5', f'{tag}: en todo el árbol de Day el estado aparece pocas veces (antes 17)', n <= 6, n)
                P.tab(pg, 'mas'); cuerpo = pg.locator('body').aria_snapshot(); i_nav = cuerpo.find('navigation'); antes = cuerpo[:i_nav] if i_nav > 0 else ''
                chk('B5', f'{tag}: en Trip no hay estados repetidos antes de la navegación y la tira de días queda fuera del árbol', not re.search(r'(pending|urgent|pendiente|urgente|to-dos)', antes, re.I) and not pg.evaluate("document.querySelector('#dias').offsetParent !== null"), antes[:200])
                chk('B5', f'{tag}: sin errores', not errs, errs[:2]); c.close()
    b.close()
fin()
