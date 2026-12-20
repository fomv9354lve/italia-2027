# Road to 9.0 · s_vuelta8a (pantalla). Asistente: A1c (línea reforzada), A10 (varias propuestas del mismo día), A11, A12, A13, A14, A15, A6b, A6c, A8; Reservations: R2b (botón de la nota).
# v53 (ENTREGA_V53_MOTOR, ASI-01 punto 4): el asistente ya no propone encima de una actividad no reservada; las propuestas de prueba van a huecos libres del día 6 (18:00, 14:45).
# Modelo siempre simulado (ninguna petición real). Correr: BASE=http://localhost:8857 nice -n 15 python3 scripts/prueba_p9_vuelta8a.py   (SOLO=a1c|a10|a11|a12|a13|a14|a15|a6|a8|r2)
import os, re, json, sys
from playwright.sync_api import sync_playwright
MOVER = re.search(r'^export const PROPONER_MOVER = true,', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'reglas.js'), encoding='utf8').read(), re.M) is not None  # [r4b] interruptor de mover/quitar: con él encendido los textos de alcance cambian a propósito
BASE = os.environ.get('BASE', 'http://localhost:8857'); SOLO = os.environ.get('SOLO', '')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ok', n)
    else: fallas += 1; print('  FALLA', n, '|', str(extra)[:600])
RESP = {'respuesta': 'OK', 'cambios': []}; ESTADO = {'codigo': 200}; PEND = []
def servidor(route):
    if ESTADO.get('colgar'): PEND.append(route); return
    route.fulfill(status=ESTADO['codigo'], content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP if ESTADO['codigo'] == 200 else {'error': 'x'}))
def nuevo(b, w, h, idioma='es', extra='', yo=''):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    c.add_init_script(f"if(!sessionStorage.getItem('v8a')){{ localStorage.clear(); sessionStorage.setItem('v8a','1'); }} localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-guia-osv']='1'; localStorage['it27-guia-lau']='1';")
    pg = c.new_page(); pg.errs = []; pg.fallos = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200])); pg.on('requestfailed', lambda r: pg.fallos.append(r.url))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red&piel=memphis{extra}{yo}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
    return c, pg
def abrir(pg): pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(250)
def linea(pg): return pg.evaluate("() => { const l = [...document.querySelectorAll('#as-r .as-estado .as-estado-txt')].pop(); return l ? l.innerText : ''; }")
def hist(pg): return pg.evaluate("() => [...document.querySelectorAll('#as-h .as-estado .as-estado-txt')].map(x => x.innerText)")
def filas_as(pg): return pg.evaluate("() => window.__it27.E.plan.filter(p => p.origen === 'asistente').map(p => ({ d: p.d, h: p.h, txt: p.txt })).concat(window.__it27.E.tareas.filter(p => p.origen === 'asistente').map(p => ({ tarea: true, txt: p.txt })))")
def alta(txt, d=6, h='20:30', dur=90, quien='ambos', **k): return {'tabla': 'plan', 'd': d, 'h': h, 'quien': quien, 'txt': txt, 'lugar': 'Lugar', 'dur_min': dur, **k}
TAREA = {'tabla': 'tareas', 'txt': 'Llamar al hotel', 'quien': 'osv', 'fecha': None}
MIDE = """() => {
  const d = document.getElementById('dlg'), r = document.getElementById('as-r'); if (!d || !r) return { err: 'sin dialogo' };
  const lins = [...r.querySelectorAll('.as-estado')], lin = lins[lins.length - 1]; if (!lin) return { err: 'sin linea' };
  const dr = d.getBoundingClientRect(), top = Math.max(0, dr.top + d.clientTop), bot = Math.min(innerHeight, dr.top + d.clientTop + d.clientHeight), lr = lin.getBoundingClientRect();
  return { dentro: lr.top >= top - 0.5 && lr.bottom <= bot + 0.5, linTop: Math.round(lr.top), linBot: Math.round(lr.bottom), visTop: Math.round(top), visBot: Math.round(bot) };
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---- A1c · la línea «De la app» se refuerza solo cuando el texto podría sonar a cambio hecho
    if SOLO in ('', 'a1c'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 390, 844, idioma); abrir(pg)
            ESTADO.update(codigo=200, colgar=False)
            verdad = 'Mañana tienes el Vaticano a las 8:30; la entrada ya está reservada.' if idioma == 'es' else 'Tomorrow you have the Vatican at 8:30; the ticket is already booked.'
            RESP.update(respuesta=verdad, cambios=[]); preguntar(pg, 'Q1')
            txt = pg.evaluate("() => document.querySelector('#as-r .as-resp').innerText"); lin = linea(pg)
            ok(f'A1c {idioma} · una respuesta verdadera con «reservada» NO se sustituye: «{txt}»', txt == verdad, txt)
            ok(f'A1c {idioma} · y la línea «De la app» se refuerza con la frase fija: «{lin}»', ('Sin cambios en tu viaje' in lin or 'No changes to your trip' in lin) and (('no mueve, quita, reserva ni paga por su cuenta' in lin or 'does not move, remove, book or pay on its own' in lin) if MOVER else ('no puede mover, borrar, reservar ni pagar' in lin or 'cannot move, delete, book or pay' in lin)) and ('nada se aplicó' in lin or 'nothing was applied' in lin), lin)
            RESP.update(respuesta=('Mañana a las 8:30 tienes el Vaticano y a las 13:00 la comida.' if idioma == 'es' else 'Tomorrow at 8:30 you have the Vatican and at 1pm lunch.'), cambios=[]); preguntar(pg, 'Q2')
            lin2 = linea(pg)
            ok(f'A1c {idioma} · una respuesta sin marca deja la línea como hoy: «{lin2}»', lin2 in ('Sin cambios en tu viaje', 'No changes to your trip'), lin2)
            RESP.update(respuesta=('Moví tu cena a las 21:00.' if idioma == 'es' else 'I moved your dinner to 9pm.'), cambios=[]); preguntar(pg, 'Q3')
            txt3 = pg.evaluate("() => document.querySelector('#as-r .as-resp').innerText"); lin3 = linea(pg)
            ok(f'A1c {idioma} · una afirmación en primera persona SÍ se sustituye por la verdad: «{txt3[:50]}»', (('No moví nada' in txt3 or 'I did not move anything' in txt3) if MOVER else ('No puedo mover' in txt3 or "can't move" in txt3)) and 'Moví' not in txt3 and 'I moved' not in txt3, txt3)
            ok(f'A1c {idioma} · y la línea no repite el aviso reforzado (la verdad ya está arriba): «{lin3}»', lin3 in ('Sin cambios en tu viaje', 'No changes to your trip'), lin3)
            # con una propuesta confirmada, la frase no dice «nada se aplicó»
            RESP.update(respuesta=verdad, cambios=[alta('Paseo', h='18:00', dur=60)]); preguntar(pg, 'Q4'); pg.click('#as-ok'); pg.wait_for_timeout(900)
            abrir(pg); hh = hist(pg)[-1] if hist(pg) else ''
            ok(f'A1c {idioma} · con una alta confirmada y texto «reservada»: la línea lista lo guardado y no dice «nada se aplicó»: «{hh[:120]}»', ('Agregado al día 6' in hh or 'Added to day 6' in hh) and 'nada se aplicó' not in hh and 'nothing was applied' not in hh and ((('solo se aplicó lo que confirmaste con su botón' in hh or 'only what you confirmed with its button was applied' in hh)) if MOVER else ('solo se guardó lo que confirmaste' in hh or 'only what you confirmed was saved' in hh)), hh)
            c.close()
    # ---- A10 · varias propuestas del mismo día: se guardan todas, en serie
    if SOLO in ('', 'a10'):
        ESTADO.update(codigo=200, colgar=False)
        casos = [('dos del mismo día, sin choque', [alta('Cena', h='20:30', dur=90), alta('Paseo', h='18:00', dur=60)], 2),
                 ('tres del mismo día, sin choque', [alta('Cena', h='20:30', dur=90), alta('Paseo', h='18:00', dur=60), alta('Gelato', h='14:45', dur=30)], 3),
                 ('plan y tarea', [alta('Cena', h='20:30'), TAREA], 2), ('días distintos', [alta('Cena', d=6), alta('Paseo', d=5, h='10:00')], 2)]
        for idioma in ('es', 'en'):
            for nom, cs, esperadas in casos:
                c, pg = nuevo(b, 360, 740, idioma); abrir(pg); RESP.update(respuesta='Va.', cambios=cs); preguntar(pg, 'Q')
                pg.click('#as-ok'); pg.wait_for_timeout(1200)
                fs = filas_as(pg); abrir(pg); hh = hist(pg); l = hh[-1] if hh else ''
                ok(f'A10 {idioma} · {nom}: se guardan las {esperadas} (filas del asistente: {len(fs)})', len(fs) == esperadas, fs)
                ok(f'A10 {idioma} · {nom}: la línea lista exactamente lo guardado y nada «cambió»: «{l[:140]}»', all(x['txt'] in l for x in fs if not x.get('tarea')) and ('Eso cambió' not in l and 'That changed' not in l) and l.count('Agregado') + l.count('Added') == esperadas and 'No se agregó' not in l and 'Not added' not in l, l)
                c.close()
        # choque real entre las dos propuestas: se guarda la primera y la segunda se avisa, no se guarda a ciegas
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); RESP.update(respuesta='Va.', cambios=[alta('Cena', h='20:30', dur=90), alta('Paseo', h='21:00', dur=60)]); preguntar(pg, 'Q')
            pg.click('#as-ok'); pg.wait_for_timeout(1200)
            fs = filas_as(pg); l = linea(pg); panel = pg.evaluate("() => document.getElementById('as-r').innerText")
            ok(f'A10 {idioma} · choque entre las dos propuestas: se guarda solo la primera ({len(fs)} fila) y se avisa del choque: «{l[:140]}»', len(fs) == 1 and fs[0]['txt'] == 'Cena' and ('Se encima' in l or 'overlaps' in l) and 'Paseo' in l, (fs, l))
            ok(f'A10 {idioma} · y el panel sigue abierto con el motivo del choque', ('Se encima' in panel or 'overlaps' in panel), panel[:200])
            c.close()
        # un cambio ajeno entre las dos escrituras SÍ se detecta
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); RESP.update(respuesta='Va.', cambios=[alta('Cena', h='20:30', dur=90), alta('Paseo', h='18:00', dur=60)]); preguntar(pg, 'Q')
            pg.evaluate("""() => { const E = window.__it27.E, orig = E.plan.push.bind(E.plan); let hecho = false;
              E.plan.push = (...a) => { const r = orig(...a); if (!hecho && a[0] && a[0].origen === 'asistente') { hecho = true; orig({ id: 'ajeno-1', d: a[0].d, h: '07:00', quien: 'lau', txt: 'Cambio ajeno', dur_min: 30 }); } return r; }; }""")
            pg.click('#as-ok'); pg.wait_for_timeout(1200)
            fs = filas_as(pg); l = linea(pg)
            ok(f'A10 {idioma} · un cambio real de otra persona entre las dos escrituras: la segunda no se guarda a ciegas ({len(fs)} fila): «{l[:140]}»', len(fs) == 1 and ('cambió' in l or 'changed' in l) and 'Paseo' in l, (fs, l))
            c.close()
        # una por una (dos preguntas seguidas, mismo día): las dos entran
        c, pg = nuevo(b, 360, 740, 'es'); abrir(pg)
        RESP.update(respuesta='Va.', cambios=[alta('Cena', h='20:30')]); preguntar(pg, 'Q1'); pg.click('#as-ok'); pg.wait_for_timeout(1000)
        abrir(pg); RESP.update(respuesta='Va.', cambios=[alta('Paseo', h='18:00', dur=60)]); preguntar(pg, 'Q2'); pg.click('#as-ok'); pg.wait_for_timeout(1000)
        ok('A10 es · una por una (dos preguntas, mismo día): las dos se guardan', len(filas_as(pg)) == 2, filas_as(pg)); c.close()
        # sin conexión: las dos quedan pendientes y la línea lo dice de las dos
        c, pg = nuevo(b, 360, 740, 'es'); abrir(pg); RESP.update(respuesta='Va.', cambios=[alta('Cena', h='20:30'), alta('Paseo', h='18:00', dur=60)]); preguntar(pg, 'Q')
        c.set_offline(True); pg.evaluate("() => window.dispatchEvent(new Event('offline'))"); pg.click('#as-ok'); pg.wait_for_timeout(8000)
        fs = filas_as(pg); abrir(pg); l = (hist(pg) or [''])[-1]
        ok(f'A10 es · sin conexión, dos propuestas del mismo día: se guardan las dos en la cola ({len(fs)}) y la línea dice «pendiente de enviar» de cada una: «{l[:160]}»', len(fs) == 2 and l.count('pendiente de enviar') == 2 and 'cambió' not in l, (fs, l))
        c.close()
    # ---- A11 · al reabrir con varios turnos, el historial abre en el último
    if SOLO in ('', 'a11'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg)
            for n in range(1, 6): RESP.update(respuesta=f'Respuesta número {n}. ' + 'Detalle del viaje. ' * 6, cambios=[]); preguntar(pg, f'Pregunta {n}')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300); abrir(pg); pg.wait_for_timeout(300)
            m = pg.evaluate("""() => { const l = document.querySelector('#as-h .as-hist'), u = [...l.querySelectorAll('.as-estado')].pop(), lr = l.getBoundingClientRect(), ur = u.getBoundingClientRect(), d = document.getElementById('dlg'), dr = d.getBoundingClientRect();
              return { alFinal: Math.abs(l.scrollTop + l.clientHeight - l.scrollHeight) < 3, scroll: Math.round(l.scrollTop), total: Math.round(l.scrollHeight), ultimaDentroDelRegistro: ur.top >= lr.top - 1 && ur.bottom <= lr.bottom + 1, ultimaDentroDelDialogo: ur.top >= dr.top && ur.bottom <= dr.bottom }; }""")
            ok(f'A11 {idioma} · al reabrir con 5 turnos el registro está en el último turno y su línea a la vista', m['alFinal'] and m['ultimaDentroDelRegistro'] and m['ultimaDentroDelDialogo'], m)
            c.close()
    # ---- A12 · tope de espera, texto que se conserva y foco
    if SOLO in ('', 'a12'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma, '&as_tope=1500'); abrir(pg); ESTADO.update(codigo=200, colgar=True); PEND.clear()
            pg.fill('#as-t', 'Pregunta que no contestan'); pg.click('#as-ir'); pg.wait_for_timeout(300)
            ok(f'A12 {idioma} · mientras espera, el campo queda libre (la pregunta salió)', pg.input_value('#as-t') == '', pg.input_value('#as-t'))
            pg.fill('#as-t', 'Lo que escribo mientras espero')
            pg.wait_for_timeout(2200)
            r = pg.evaluate("() => document.getElementById('as-r').innerText"); btn = pg.evaluate("() => !!document.getElementById('as-reint')")
            ok(f'A12 {idioma} · pasado el tope sale un mensaje claro y un botón para reintentar (no «Pensando…» sin fin): «{r[:90]}»', ('tardó demasiado' in r or 'took too long' in r) and btn and 'Pensando' not in r and 'Thinking' not in r, r)
            ok(f'A12 {idioma} · «Preguntar» vuelve a estar disponible', pg.evaluate("() => !document.getElementById('as-ir').disabled"), '')
            ok(f'A12 {idioma} · la petición se canceló (el navegador la dio por fallida)', any('agente/chat' in u for u in pg.fallos), pg.fallos)
            ok(f'A12 {idioma} · lo que la persona escribió mientras esperaba sigue en el campo', pg.input_value('#as-t') == 'Lo que escribo mientras espero', pg.input_value('#as-t'))
            ESTADO.update(codigo=200, colgar=False); RESP.update(respuesta='Ya llegó.', cambios=[]); pg.fill('#as-t', 'Pregunta 2'); pg.click('#as-reint' if False else '#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])'); pg.wait_for_timeout(300)
            foco = pg.evaluate("() => document.activeElement && document.activeElement.id"); ok(f'A12 {idioma} · tras responder el foco queda en el campo (no en BODY)', foco == 'as-t', foco)
            # escribir mientras llega la respuesta: la respuesta no lo borra
            ESTADO.update(colgar=True); PEND.clear(); pg.fill('#as-t', 'Otra'); pg.click('#as-ir'); pg.wait_for_timeout(300); pg.fill('#as-t', 'Siguiente pregunta a medias'); 
            rt = PEND[0]; ESTADO.update(colgar=False); rt.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'respuesta': 'Respuesta tardía.', 'cambios': []})); pg.wait_for_selector('#as-ir:not([disabled])'); pg.wait_for_timeout(300)
            ok(f'A12 {idioma} · al llegar la respuesta no se borra lo que se escribió mientras tanto', pg.input_value('#as-t') == 'Siguiente pregunta a medias', pg.input_value('#as-t'))
            # el botón reintentar reenvía la pregunta
            ESTADO.update(colgar=True); PEND.clear(); pg.fill('#as-t', 'Reintentable'); pg.click('#as-ir'); pg.wait_for_selector('#as-reint', timeout=6000)
            ESTADO.update(colgar=False); RESP.update(respuesta='Respuesta del reintento.', cambios=[]); pg.click('#as-reint'); pg.wait_for_selector('#as-ir:not([disabled])'); pg.wait_for_timeout(300)
            ok(f'A12 {idioma} · «Reintentar» manda la misma pregunta y llega la respuesta', 'Respuesta del reintento' in pg.evaluate("() => document.getElementById('as-r').innerText"), '')
            ok(f'A12 {idioma} · sin errores en la página', not pg.errs, pg.errs)
            for r in PEND:
                try: r.abort()
                except Exception: pass
            PEND.clear(); c.close()
    # ---- A13 · al girar el teléfono, la línea vuelve a quedar a la vista
    if SOLO in ('', 'a13'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); ESTADO.update(codigo=200, colgar=False)
            RESP.update(respuesta=('Una respuesta larga con varios detalles del viaje. ' * 10), cambios=[alta('Cena', h='20:30')]); preguntar(pg, 'Q')
            m0 = pg.evaluate(MIDE); pg.set_viewport_size({'width': 740, 'height': 360}); pg.wait_for_timeout(500); m1 = pg.evaluate(MIDE)
            pg.set_viewport_size({'width': 360, 'height': 740}); pg.wait_for_timeout(500); m2 = pg.evaluate(MIDE)
            ok(f'A13 {idioma} · antes de girar la línea está a la vista', m0.get('dentro'), m0)
            ok(f'A13 {idioma} · al girar a horizontal la línea se vuelve a anclar', m1.get('dentro'), m1)
            ok(f'A13 {idioma} · al volver a vertical también', m2.get('dentro'), m2)
            c.close()
    # ---- A14 · tipos y rangos de un alta
    if SOLO in ('', 'a14'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); ESTADO.update(codigo=200, colgar=False)
            RESP.update(respuesta='Mira.', cambios=[alta('Cena', h=2030)]); preguntar(pg, 'Q')
            ok(f'A14 {idioma} · un `h` numérico no lanza error en la página y no pinta tarjeta', not pg.errs and pg.evaluate("() => document.querySelectorAll('#as-r [data-cambio]').length") == 0, pg.errs)
            for nom, mala in [('d fuera del viaje', alta('X', d=99)), ('h 25:99', alta('X', h='25:99')), ('quien desconocido', alta('X', quien='zzz')), ('dur_min negativo', alta('X', dur=-5)), ('txt vacío', alta('')), ('txt enorme', alta('x' * 5000))]:
                RESP.update(respuesta='Mira.', cambios=[mala]); preguntar(pg, 'Q')
                ok(f'A14 {idioma} · {nom}: no pinta tarjeta', pg.evaluate("() => document.querySelectorAll('#as-r [data-cambio]').length") == 0, nom)
            RESP.update(respuesta='Mira.', cambios=[alta(f'Alta {i}', d=3 + (i % 5), h=f'{8 + i}:00', dur=30) for i in range(9)]); preguntar(pg, 'Q')
            n = pg.evaluate("() => document.querySelectorAll('#as-r [data-cambio]').length"); l = linea(pg)
            ok(f'A14 {idioma} · 9 altas buenas: tope de 6 tarjetas y la línea lo dice: «{l[:120]}»', n == 6 and ('primeras 6' in l or 'first 6' in l), (n, l))
            c.close()
    # ---- A15 · una sola región con nombre, sin alert dentro de la zona cortés
    if SOLO in ('', 'a15'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); ESTADO.update(codigo=200, colgar=False)
            for n in range(1, 5): RESP.update(respuesta=f'Respuesta {n}.', cambios=[]); preguntar(pg, f'P{n}')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200); abrir(pg)
            nombres = pg.evaluate("() => [...document.querySelectorAll('#dlg [role=region][aria-label]')].map(x => x.getAttribute('aria-label'))")
            ok(f'A15 {idioma} · con 4 turnos en el historial no se repite el nombre de la región (hay {len(nombres)}, únicos {len(set(nombres))})', len(nombres) == len(set(nombres)) and len(nombres) <= 1, nombres)
            RESP.update(respuesta='Nueva.', cambios=[alta('Cena', h='20:30')]); preguntar(pg, 'P5')
            nombres = pg.evaluate("() => [...document.querySelectorAll('#dlg [role=region][aria-label]')].map(x => x.getAttribute('aria-label'))")
            ok(f'A15 {idioma} · el turno vigente conserva su región con nombre (una)', len(nombres) == 1, nombres)
            pg.evaluate("() => { document.querySelectorAll('#as-r [data-cf]').forEach(x => x.value = ''); }")
            RESP.update(respuesta='Nueva.', cambios=[alta('Cena', h=None, quien=None)]); preguntar(pg, 'P6'); pg.click('#as-ok')
            alertas = pg.evaluate("() => document.querySelectorAll('#as-r [role=alert], #dlg [aria-live=polite] [role=alert]').length")
            ok(f'A15 {idioma} · ningún role=alert dentro de la zona cortés (aviso de hora o participante que faltan)', alertas == 0, alertas)
            c.set_offline(True); pg.evaluate("() => window.dispatchEvent(new Event('offline'))"); pg.fill('#as-t', 'Sin red'); pg.click('#as-ir'); pg.wait_for_timeout(500)
            ok(f'A15 {idioma} · y tampoco en el aviso de sin conexión', pg.evaluate("() => document.querySelectorAll('#as-r [role=alert]').length") == 0, '')
            c.close()
    # ---- A6b y A6c · el historial abierto se actualiza; el motivo del rechazo es de persona
    if SOLO in ('', 'a6'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); ESTADO.update(codigo=200, colgar=False)
            RESP.update(respuesta='Va.', cambios=[alta('Cena de prueba', h='20:30')]); preguntar(pg, 'Q1')
            c.set_offline(True); pg.evaluate("() => window.dispatchEvent(new Event('offline'))"); pg.click('#as-ok'); pg.wait_for_timeout(5200)
            abrir(pg); t0 = (hist(pg) or [''])[-1]
            ok(f'A6b {idioma} · reabierto sin conexión, la línea del historial dice «pendiente de enviar»: «{t0[:80]}»', 'pendiente de enviar' in t0 or 'waiting to send' in t0, t0)
            c.set_offline(False); pg.evaluate("() => window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(5000)
            t1 = (hist(pg) or [''])[-1]; abierto = pg.evaluate("() => document.getElementById('dlg').open")
            ok(f'A6b {idioma} · con el diálogo abierto, al enviarse la línea del historial pasa sola a su estado final: «{t1[:80]}»', abierto and ('pendiente de enviar' not in t1 and 'waiting to send' not in t1) and ('Agregado' in t1 or 'Added' in t1), t1)
            c.close()
        c, pg = nuevo(b, 360, 740, 'es')
        for crudo, esp in [('new row violates row-level security policy for table "plan"', 'permiso'), ('duplicate key value violates unique constraint', 'ya existía'), ('TypeError: Failed to fetch', 'conexión'), ('Algo raro pasó en el servidor', 'el servidor no lo aceptó')]:
            t = pg.evaluate("(m) => window.__it27.textoRechazoAs(m)", crudo)
            ok(f'A6c es · rechazo «{crudo[:40]}» se dice en lenguaje de persona: «{t}»', esp in t and crudo[:15] not in t and 'row' not in t, t)
        c.close()
        c, pg = nuevo(b, 360, 740, 'en')
        for crudo, esp in [('new row violates row-level security policy for table "plan"', 'permission'), ('Algo raro pasó en el servidor', 'did not accept')]:
            t = pg.evaluate("(m) => window.__it27.textoRechazoAs(m)", crudo)
            ok(f'A6c en · rechazo «{crudo[:40]}» se dice en lenguaje de persona, en inglés: «{t}»', esp in t and 'row-level' not in t and 'pasó' not in t, t)
        c.close()
    # ---- A8 · 429 y 401 dicen cosas distintas
    if SOLO in ('', 'a8'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg); msgs = {}
            for cod in (429, 401, 500):
                ESTADO.update(codigo=cod, colgar=False); pg.fill('#as-t', 'Q'); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])'); pg.wait_for_timeout(250)
                msgs[cod] = pg.evaluate("() => document.getElementById('as-r').innerText")
            ok(f'A8 {idioma} · 429, 401 y 500 dan tres mensajes distintos', len(set(msgs.values())) == 3, msgs)
            ok(f'A8 {idioma} · 429 dice que es el límite y que se intente más tarde: «{msgs[429][:90]}»', ('límite' in msgs[429] or 'limit' in msgs[429]) and ('más tarde' in msgs[429] or 'later' in msgs[429]), msgs[429])
            ok(f'A8 {idioma} · 401 dice que la sesión terminó y qué hacer: «{msgs[401][:90]}»', ('sesión' in msgs[401] or 'session' in msgs[401]) and ('entrar' in msgs[401] or 'sign in' in msgs[401].lower()), msgs[401])
            ok(f'A8 {idioma} · ninguno muestra texto técnico', all(not re.search(r'\b(401|429|500|undefined|Error|HTTP)\b', m) for m in msgs.values()), msgs)
            c.close()
    # ---- R2b · el botón de la nota de la casilla manual lleva a donde dice
    if SOLO in ('', 'r2'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 390, 844, idioma)
            pg.click('#tabs [data-t="mas"]'); pg.wait_for_timeout(300); pg.click('#t-mas [data-sub="reservas"]'); pg.wait_for_timeout(500)
            btn = pg.evaluate("() => { const n = document.querySelector('#t-mas .res-nota-manual, #t-mas [data-ir-tab=\"dia\"]'); const b = [...document.querySelectorAll('#t-mas [data-ir-tab]')].find(x => x.dataset.irTab === 'dia'); return b ? b.innerText : null; }")
            ok(f'R2b {idioma} · el botón de la nota dice adónde lleva: «{btn}»', btn is not None and (('actividad' in btn.lower() and 'Día' in btn) or ('activity' in btn.lower() and 'Day' in btn)), btn)
            pg.evaluate("() => [...document.querySelectorAll('#t-mas [data-ir-tab]')].find(x => x.dataset.irTab === 'dia').click()"); pg.wait_for_timeout(500)
            ok(f'R2b {idioma} · un toque abre la pestaña Día', pg.evaluate("() => document.querySelector('#tabs [data-t=\"dia\"]').getAttribute('aria-selected') === 'true' || document.querySelector('#t-dia') && !document.querySelector('#t-dia').hidden"), '')
            c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas')
sys.exit(1 if fallas else 0)
