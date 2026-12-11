# Road to 9.0 · vuelta 2 · paquete s_vuelta2b: pantalla en la demo (Chromium real), es y en, 360 y 390 px.
# Correr SOLO: BASE=http://localhost:8833 nice -n 15 python3 scripts/prueba_p9_vuelta2b.py
# Para ver que FALLA contra la base: BASE=http://localhost:<puerto de la base> (misma prueba).
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8833')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
REAL = [["Roma", 4], ["Nápoles", 3], ["Florencia", 4], ["Siena", 2], ["Venecia", 2]]
def abrir(b, ancho, idioma, yo='osv', vacio=False):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    if vacio:
        def rw(route):
            r = route.fetch(); t = r.text()
            # ruta real de cuatro tramos (sustituida en la prueba, sin tocar código): Roma 4, Nápoles 3, Florencia 4, Siena 2, Venecia 3 días
            i = t.index('"viaje": ['); j = t.index('"evidencias"', i)
            t = t[:i] + '"viaje": [{"id":1,"inicio":"2032-05-03","fin":"2032-05-18","tramos":[["Roma",4],["Nápoles",3],["Florencia",4],["Siena",2],["Venecia",3]]}],\n "' + t[j + 1:]
            for k in ['hoteles', 'traslados', 'plan', 'tareas', 'pagos']:
                t = re.sub(r'"%s": \[.*?\n \],' % k, '"%s": [],' % k, t, flags=re.S)
            route.fulfill(response=r, body=t)
        pg.route(re.compile(r'.*/muestra\.js.*'), rw)
    for _ in range(3):
        try: pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=40000); break
        except Exception as x: print('REINTENTO', str(x)[:60])
    pg.wait_for_timeout(900); return c, pg, errs
def cambio(pg, t, f, ev='INSERT'): pg.evaluate("([t, f, e]) => window.__it27.cambio({ table: t, eventType: e, new: f })", [t, f, ev]); pg.wait_for_timeout(120)
def sub(pg, s):
    pg.evaluate("document.querySelector('#tabs [data-t=\"mas\"]').click()"); pg.wait_for_timeout(300)
    if pg.evaluate("!!document.querySelector('#t-mas [data-volver]')"): pg.evaluate("document.querySelector('#t-mas [data-volver]').click()"); pg.wait_for_timeout(200)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub=\"{s}\"]').click()"); pg.wait_for_timeout(1100)
def portada(pg):
    pg.evaluate("document.querySelector('#tabs [data-t=\"mas\"]').click()"); pg.wait_for_timeout(300)
    if pg.evaluate("!!document.querySelector('#t-mas [data-volver]')"): pg.evaluate("document.querySelector('#t-mas [data-volver]').click()"); pg.wait_for_timeout(400)
def tarjeta(pg, s): return pg.evaluate(f"(document.querySelector('#t-mas [data-sub=\"{s}\"]')||{{innerText:''}}).innerText")
def cuenta(txt):
    m = re.search(r'(\d+)\s+(?:de|of)\s+(\d+)', txt); return (int(m.group(1)), int(m.group(2))) if m else None
def clic(pg, sel):
    try: pg.click(sel, timeout=4000); return True
    except Exception: return False
def sin_desborde(pg): return pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
def itin_real(pg): cambio(pg, 'viaje', {'id': 1, 'inicio': '2032-05-03', 'fin': '2032-05-18', 'tramos': REAL}, 'UPDATE'); pg.wait_for_timeout(500)
def cuerpo(pg): return pg.evaluate("document.querySelector('#t-mas').innerText")
def doc_det(pg, clave): return pg.evaluate("(k) => { const i = document.querySelector(`.bol-item[data-reserva=\"${k}\"]`); return i ? i.innerText : null; }", clave)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ancho, idioma in [(390, 'es'), (360, 'en'), (360, 'es'), (390, 'en')]:
        es = idioma == 'es'; T = lambda a, e: e if es else a
        print(f'--- {ancho}px · {idioma}')

        # ---------- D-R1: filas de prueba y una sola cuenta ----------
        c, pg, errs = abrir(b, ancho, idioma)
        cambio(pg, 'plan', {'id': 'q1', 'd': 6, 'h': '10:00', 'txt': 'Entrada QA', 'boleto_obligatorio': True, 'origen': 'prueba'})
        cambio(pg, 'plan', {'id': 'q2', 'd': 7, 'h': '10:00', 'txt': 'Entrada QA fuente', 'boleto_obligatorio': True, 'fuente': 'prueba', 'reservado': 'QA-9'})
        portada(pg); hub = cuenta(tarjeta(pg, 'reservas')); sub(pg, 'reservas')
        sec = cuenta(pg.evaluate("(document.querySelector('.res-cuenta')||{innerText:''}).innerText"))
        ok('D-R1 · la portada y la sección dan el mismo número con filas de prueba', hub is not None and hub == sec, (hub, sec))
        # w_todo_trip (A3): el Panteón de la demo empareja con una sede oficial de entradas y cuenta como requisito detectado: el denominador es 2 (Borghese y el Panteón); las filas de prueba siguen sin contar.
        ok('D-R1 · las filas de prueba no cuentan: 0 de 2 (Borghese y el Panteón detectado por la sede)', sec == (0, 2), sec)
        ok('D-R1 · las filas de prueba siguen visibles con su rótulo «Prueba»', pg.evaluate("[...document.querySelectorAll('#t-mas .res-fila.es-prueba')].filter(f => /Prueba|Test/.test(f.querySelector('.chip.prueba')?.innerText || '')).length") == 2)
        ok('D-R1 · no entran a la lista de reservas contables (solo Borghese y el Panteón llevan «Ya reservé»)', pg.evaluate("document.querySelectorAll('#t-mas .res-ya').length") == 2)
        # cancelada y de otro día: la portada y la sección coinciden
        cambio(pg, 'plan', {'id': 'k1', 'd': 9, 'h': '10:00', 'txt': 'Museo cancelado', 'boleto_obligatorio': True, 'reservado': 'K-1', 'cancelada': True})
        cambio(pg, 'plan', {'id': 'o1', 'd': 12, 'h': '10:00', 'txt': 'Museo otro día', 'boleto_obligatorio': True, 'reservado': 'O-1', 'reservado_d': 11})
        portada(pg); hub2 = cuenta(tarjeta(pg, 'reservas')); sub(pg, 'reservas')
        sec2 = cuenta(pg.evaluate("(document.querySelector('.res-cuenta')||{innerText:''}).innerText"))
        ok('D-R1 · con canceladas y de otro día, portada y sección siguen iguales', hub2 is not None and hub2 == sec2, (hub2, sec2))
        # Documentos: sin filas de prueba
        sub(pg, 'docs'); pg.wait_for_timeout(500); docs = pg.evaluate("document.querySelector('#t-mas').innerText")
        ok('D-R1 · el índice de Documentos no indexa filas de prueba', 'Entrada QA' not in docs, docs[:300])
        # D-R4: textos redundantes
        sub(pg, 'reservas'); rs = cuerpo(pg)
        ok('D-R4 · ya no dice «Reserva sin reservar» ni «Cancelación cancelada»', not re.search(r'Reserva\s+sin reservar|Booking\s+not booked yet', rs) and not re.search(r'Cancelaci[oó]n\s+cancelada|Cancellation\s+cancelled', rs), rs[:400])
        ok('D-R1/R4 · sin desborde y sin errores', sin_desborde(pg) and not errs, errs); c.close()

        # ---------- D-D1 y D-D2: archivo obsoleto y quitar con confirmación ----------
        c, pg, errs = abrir(b, ancho, idioma)
        cambio(pg, 'plan', {'id': 'vd-a', 'd': 5, 'h': '11:00', 'txt': 'Galería Vuelta Dos', 'boleto_obligatorio': True, 'reservado': 'AAA111'})
        cambio(pg, 'plan', {'id': 'vd-old', 'd': 6, 'h': '11:00', 'txt': 'Museo Viejo', 'boleto_obligatorio': True, 'reservado': 'OLD1'})
        cambio(pg, 'plan', {'id': 'vd-viejo-sin', 'd': 6, 'h': '12:00', 'txt': 'Museo Viejo Sin Codigo', 'boleto_obligatorio': True})
        cambio(pg, 'traslados', {'id': 'vd-t', 'd': 7, 'de': 'Roma', 'a': 'Florencia', 'boleto': 'TT1'})
        cambio(pg, 'hoteles', {'id': 'vd-h', 'nombre': 'Hotel Vuelta Dos', 'ciudad': 'Roma', 'desde': 10, 'hasta': 12, 'confirmacion': 'HH1'})
        pg.evaluate("async () => { const u = window.__it27; await u.boletoDemo('vd-a', 'Galería', 5, 'AAA111'); await u.boletoDemo('vd-t', 'Tren', 7, 'TT1'); await u.boletoDemo('hotel:vd-h', 'Hotel', 10, 'HH1'); await u.boletoDemo('vd-old', 'Viejo', 6); await u.boletoDemo('vd-viejo-sin', 'Viejo sin código', 6); }")
        sub(pg, 'docs'); pg.wait_for_timeout(600)
        ok('D-D1 · sin cambios no hay aviso de obsoleto (actividad, traslado y hotel)', all(not re.search(r'obsoleto|out of date', doc_det(pg, k) or '') for k in ['vd-a', 'vd-t', 'hotel:vd-h']), [doc_det(pg, k) for k in ['vd-a', 'vd-t', 'hotel:vd-h']])
        ok('D-D1 · archivo viejo sin código anotado, con código hoy: «no se puede saber si sigue vigente»', re.search(r'no se puede saber si sigue vigente|cannot tell if it is still current', doc_det(pg, 'vd-old') or '') is not None, doc_det(pg, 'vd-old'))
        ok('D-D1 · archivo viejo sin código anotado y sin código hoy: sin falso aviso', not re.search(r'obsoleto|out of date|saber|tell', doc_det(pg, 'vd-viejo-sin') or ''), doc_det(pg, 'vd-viejo-sin'))
        cambio(pg, 'plan', {'id': 'vd-a', 'd': 5, 'h': '11:00', 'txt': 'Galería Vuelta Dos', 'boleto_obligatorio': True, 'reservado': 'ZZZ999'}, 'UPDATE'); sub(pg, 'docs'); pg.wait_for_timeout(500)
        ok('D-D1 · cambia el código de reserva: avisa que el archivo puede estar obsoleto', re.search(r'(código de reserva cambió|booking code changed).*(obsoleto|out of date)', doc_det(pg, 'vd-a') or '', re.S) is not None, doc_det(pg, 'vd-a'))
        cambio(pg, 'plan', {'id': 'vd-a', 'd': 8, 'h': '11:00', 'txt': 'Galería Vuelta Dos', 'boleto_obligatorio': True, 'reservado': 'AAA111'}, 'UPDATE'); sub(pg, 'docs'); pg.wait_for_timeout(500)
        ok('D-D1 · cambia el día de la actividad (5 a 8): avisa', re.search(r'(día cambió|day changed)', doc_det(pg, 'vd-a') or '') is not None, doc_det(pg, 'vd-a'))
        cambio(pg, 'traslados', {'id': 'vd-t', 'd': 9, 'de': 'Roma', 'a': 'Florencia', 'boleto': 'TT1'}, 'UPDATE'); sub(pg, 'docs'); pg.wait_for_timeout(500)
        ok('D-D1 · cambia el día del traslado (7 a 9): avisa', re.search(r'(día cambió|day changed)', doc_det(pg, 'vd-t') or '') is not None, doc_det(pg, 'vd-t'))
        cambio(pg, 'hoteles', {'id': 'vd-h', 'nombre': 'Hotel Vuelta Dos', 'ciudad': 'Roma', 'desde': 11, 'hasta': 13, 'confirmacion': 'HH1'}, 'UPDATE'); sub(pg, 'docs'); pg.wait_for_timeout(500)
        ok('D-D1 · cambia el día del hotel (10 a 11): avisa', re.search(r'(día cambió|day changed)', doc_det(pg, 'hotel:vd-h') or '') is not None, doc_det(pg, 'hotel:vd-h'))
        # guardar de verdad desde la pantalla anota el código vigente
        cambio(pg, 'plan', {'id': 'vd-n', 'd': 5, 'h': '13:00', 'txt': 'Museo Nuevo', 'boleto_obligatorio': True, 'reservado': 'NEW7'}); sub(pg, 'docs'); pg.wait_for_timeout(500)
        import tempfile, struct, zlib
        ar = os.path.join(tempfile.mkdtemp(prefix='vd2_'), 'b.png')
        ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
        open(ar, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(b'\x00\x01\x02\x03')) + ch(b'IEND', b''))
        pg.set_input_files('.bol-item[data-reserva="vd-n"] input[type=file]', ar); pg.wait_for_timeout(700)
        cod = pg.evaluate("async () => { const m = await import('./offline/boletos.js'); const g = (await m.listarBoletos({})).find(x => x.reserva_id === 'vd-n'); return g ? g.codigo : 'NO-HAY-ARCHIVO'; }")
        ok('D-D1 · al guardar el archivo se anota el código vigente (NEW7)', cod == 'NEW7', cod)
        cambio(pg, 'plan', {'id': 'vd-n', 'd': 5, 'h': '13:00', 'txt': 'Museo Nuevo', 'boleto_obligatorio': True, 'reservado': 'NEW8'}, 'UPDATE'); sub(pg, 'docs'); pg.wait_for_timeout(500)
        ok('D-D1 · y luego un cambio de código se detecta', re.search(r'(código de reserva cambió|booking code changed)', doc_det(pg, 'vd-n') or '') is not None, doc_det(pg, 'vd-n'))
        # quitar con confirmación
        clic(pg, '.bol-item[data-reserva="vd-n"] .bol-borrar'); pg.wait_for_timeout(400)
        dlg = pg.evaluate("(document.querySelector('#dlg[open]')||{innerText:''}).innerText")
        ok('D-D2 · «Quitar de este teléfono» pide confirmación dicha en palabras (única copia)', re.search(r'única copia|only copy', dlg) is not None, dlg)
        clic(pg, '#dlg-f button[value=no]'); pg.wait_for_timeout(500)
        ok('D-D2 · cancelar la confirmación conserva el archivo', 'Open ticket' in (doc_det(pg, 'vd-n') or '') or 'Abrir boleto' in (doc_det(pg, 'vd-n') or ''), doc_det(pg, 'vd-n'))
        clic(pg, '.bol-item[data-reserva="vd-n"] .bol-borrar'); pg.wait_for_timeout(400); clic(pg, '#dlg-f button[value=si]'); pg.wait_for_timeout(700)
        ok('D-D2 · confirmar sí lo quita', not re.search(r'Abrir boleto|Open ticket', doc_det(pg, 'vd-n') or ''), doc_det(pg, 'vd-n'))
        ok('D-D1/D2 · sin desborde y sin errores', sin_desborde(pg) and not errs, errs); c.close()

        # ---------- D-T1, D-T2, D-T3: Transport ----------
        c, pg, errs = abrir(b, ancho, idioma, vacio=True)
        cambio(pg, 'traslados', {'id': 'vt1', 'd': 6, 'de': 'Roma', 'a': 'Nápoles', 'boleto': 'Q1', 'pagado': False, 'medio': 'Bus'})
        portada(pg); h1 = cuenta(tarjeta(pg, 'transport')); sub(pg, 'transport'); tx = cuerpo(pg)
        rn = len(re.findall(r'Roma a Nápoles|Rome to Naples', tx))
        ok('D-T1 · el traslado del día 6 cubre el tramo del 7: un solo renglón Roma a Nápoles, sin «Sin registrar» duplicado', rn == 1 and not re.search(r'Roma a N[aá]poles[^\n]*\n[^\n]*7 de mayo[^\n]*previsto', tx), (rn, tx[:500]))
        ok('D-T1 · lo dice: registrado para el día 6, el itinerario cambia de ciudad el 7', re.search(r'Registrado para el (?:6|jueves 6)|Logged for (?:May 6|6 May)', tx) is not None and re.search(r'cambia de ciudad el|changes city on', tx) is not None, tx[:600])
        ok('D-T1 · la portada dice «1 de 4», no «0 de 4»', h1 == (1, 4), h1)
        ok('D-T2 · sin precio dice «precio sin anotar», no «pago pendiente»', re.search(r'precio sin anotar|price not noted', tx) is not None and not re.search(r'pago pendiente|payment pending', tx), tx[:500])
        try: pg.click('[data-tras-dia]', timeout=4000)
        except Exception: pass
        pg.wait_for_timeout(600)
        d7 = pg.evaluate("window.__it27.E.traslados.find(t => t.id === 'vt1').d"); tx = cuerpo(pg)
        ok('D-T1 · «Poner el 7» mueve el traslado al día del itinerario y el aviso desaparece', d7 == 7 and not re.search(r'cambia de ciudad el|changes city on', tx), (d7, tx[:300]))
        # dos candidatos: se pregunta
        cambio(pg, 'traslados', {'id': 'vt1', 'd': 6, 'de': 'Roma', 'a': 'Nápoles', 'boleto': 'Q1'}, 'UPDATE')
        cambio(pg, 'traslados', {'id': 'vt2', 'd': 8, 'de': 'Roma', 'a': 'Nápoles', 'boleto': 'Q2'}); sub(pg, 'transport'); tx = cuerpo(pg)
        botones = pg.evaluate("[...document.querySelectorAll('[data-tras-dia]')].map(b => b.innerText)")
        ok('D-T1 · con dos candidatos lo muestra como «posible» y pregunta (un botón por candidato)', re.search(r'Posible|Possible', tx) is not None and len(botones) == 2, (botones, tx[:400]))
        portada(pg); h2 = cuenta(tarjeta(pg, 'transport'))
        ok('D-T1 · y no lo da por cubierto: la portada no dice «1 de 4»', h2 is not None and h2[0] == 0, h2)
        # D-T3: abrir y guardar sin cambios conserva «Bus»
        cambio(pg, 'traslados', {'id': 'vt2', 'borrado': '2032-04-01'}, 'UPDATE'); cambio(pg, 'traslados', {'id': 'vt1', 'd': 7, 'de': 'Roma', 'a': 'Nápoles', 'boleto': 'Q1', 'medio': 'Bus'}, 'UPDATE'); sub(pg, 'transport')
        pg.click('[data-tras="vt1"]'); pg.wait_for_timeout(500)
        pg.click('#dlg-f button.prim'); pg.wait_for_timeout(1200)
        fila_t = pg.evaluate("window.__it27.E.traslados.find(t => t.id === 'vt1')")
        ok('D-T3 · abrir y guardar sin cambios (el guardado sí ocurrió) no reescribe «Bus» como «Autobús»', 'nota' in fila_t and fila_t['medio'] == 'Bus', fila_t)
        # precio negativo: texto visible
        pg.click('[data-tras="vt1"]'); pg.wait_for_timeout(500); pg.fill('#dlg-f [name=costo_eur]', '-5'); pg.dispatch_event('#dlg-f [name=costo_eur]', 'input'); pg.wait_for_timeout(200)
        vis = pg.evaluate("(document.querySelector('#ft-val')||{innerText:''}).innerText")
        ok('D-T1b · el aviso de precio negativo es un texto visible del formulario', re.search(r'negativ', vis) is not None, vis)
        ok('D-T1/T2/T3 · sin desborde y sin errores', sin_desborde(pg) and not errs, errs); c.close()

        # ---------- D-G1: quién elige primero ----------
        c, pg, errs = abrir(b, ancho, idioma)
        EMP = {'id': 'empate', 'texto': 'En empate, se turnan para elegir.', 'osv': True, 'lau': True, 'version': 1, 'primer_turno': None, 'primer_turno_osv': None, 'primer_turno_lau': None}
        cambio(pg, 'acuerdos', EMP, 'UPDATE'); sub(pg, 'juntos'); pg.wait_for_timeout(300)
        est = lambda: pg.evaluate("(document.querySelector('#pt-estado')||{innerText:'(no está)'}).innerText")
        ok('D-G1 · antes de elegir: «Todavía no está acordado»', re.search(r'Todav[ií]a no est[aá] acordado|Not agreed yet', est()) is not None, est())
        pg.click('[data-pt="lau"]'); pg.wait_for_timeout(700); e1 = est()
        pt = pg.evaluate("window.__it27.E.acuerdos.find(a => a.id === 'empate').primer_turno")
        ok('D-G1 · al tocar una persona dice lo que elegiste y que falta la otra, no «Elige primero»', re.search(r'Elegiste a Mia\. Falta que Mia confirme|You picked Mia\. Waiting for Mia to confirm', e1) is not None and not re.search(r'^Elige primero|chooses first;', e1), e1)
        ok('D-G1 · la elección propia queda marcada y primer_turno NO se escribe en local', pg.evaluate("document.querySelector('[data-pt=lau]').getAttribute('aria-pressed')") == 'true' and pt in (None, ''), (pt,))
        cambio(pg, 'acuerdos', {**EMP, 'primer_turno_osv': 'lau', 'primer_turno_lau': 'osv'}, 'UPDATE'); pg.wait_for_timeout(300)
        ok('D-G1 · si eligen distinto lo dice y no hay acuerdo', re.search(r'eligi[oó] a Teo|picked Teo', est()) is not None and re.search(r'solo cuando los dos elijan|only when you both pick', est()) is not None, est())
        cambio(pg, 'acuerdos', {**EMP, 'primer_turno_osv': 'lau', 'primer_turno_lau': 'lau'}, 'UPDATE'); pg.wait_for_timeout(300)
        ok('D-G1 · si coinciden pero el servidor aún no lo dice, sigue sin darse por acordado', re.search(r'servidor|server', est()) is not None and not re.search(r'^Elige primero', est()), est())
        cambio(pg, 'acuerdos', {**EMP, 'primer_turno_osv': 'lau', 'primer_turno_lau': 'lau', 'primer_turno': 'lau'}, 'UPDATE'); pg.wait_for_timeout(300)
        ok('D-G1 · cuando el servidor lo dice: «Elige primero Mia»', re.search(r'Elige primero Mia|Mia chooses first', est()) is not None, est())
        # la demo simula las dos firmas con el mismo criterio
        cambio(pg, 'acuerdos', {**EMP, 'primer_turno_osv': None, 'primer_turno_lau': 'lau', 'primer_turno': None}, 'UPDATE'); pg.wait_for_timeout(300)
        ok('D-G1 · Mia ya eligió a Mia: se ve que falta que tú confirmes', re.search(r'Mia eligi[oó] a Mia\. Falta que t[uú] confirmes|Mia picked Mia\. Waiting for you', est()) is not None, est())
        pg.click('[data-pt="lau"]'); pg.wait_for_timeout(900); e2 = est()
        ok('D-G1 · en la demo, con las dos firmas iguales (la simulada y la tuya) queda acordado', re.search(r'Elige primero Mia|Mia chooses first', e2) is not None, e2)
        ok('D-G1 · sin desborde y sin errores', sin_desborde(pg) and not errs, errs); c.close()

        # ---------- D-M1 a D-M4: Getting around ----------
        c, pg, errs = abrir(b, ancho, idioma); sub(pg, 'moverse'); tm = pg.evaluate("document.querySelector('#t-mas').textContent")
        ok('D-M1 · ninguna marca de «no oficial» es un asterisco suelto', pg.evaluate("[...document.querySelectorAll('.noof-m')].length") > 0 and pg.evaluate("[...document.querySelectorAll('.noof-m')].every(e => e.textContent.trim() !== '*')"), pg.evaluate("[...document.querySelectorAll('.noof-m')].map(e => e.textContent)"))
        ok('D-M2 · «Fiumicino a dentro de las Murallas» ya no está así (ni en inglés «to inside»)', not re.search(r'a dentro de las Murallas|to inside the Aurelian', tm), re.findall(r'.{30}dentro de las Murallas.{20}|.{30}inside the Aurelian.{20}', tm)[:2])
        ok('D-M3 · el precio de Pompeya no repite «Sin confirmar. Sin confirmar»', not re.search(r'(Sin confirmar|Unconfirmed)\.?\s*(Sin confirmar|Unconfirmed)', tm), re.findall(r'.{60}(?:Sin confirmar|Unconfirmed)\.?\s*(?:Sin confirmar|Unconfirmed).{40}', tm)[:2])
        cab = re.search(r'(Páginas leídas|Pages read)[^.]*\.', tm)
        fechas_filas = set(re.findall(r'(?:consultada|read) (\d+ \w+ \d{4}|\w+ \d+, \d{4})', tm))
        ok('D-M4 · el encabezado y las filas no se contradicen: el encabezado cubre el rango de fechas de lectura (9 y 10 dic)', cab is not None and re.search(r'9', cab.group(0)) and re.search(r'10', cab.group(0)), cab.group(0) if cab else tm[:200])
        ok('D-M1..4 · sin desborde y sin errores', sin_desborde(pg) and not errs, errs); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
