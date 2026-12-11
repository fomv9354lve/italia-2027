# Prueba de estrés de Insieme: dos contextos a la vez (?demo = el organizador, ?demo&yo=lau) en un teléfono de 390x844.
# Requiere: python3 con playwright y un servidor en la raíz del proyecto (python3 -m http.server 8728 --bind 127.0.0.1).
# Correr: python3 scripts/estres.py   (BASE=http://127.0.0.1:8728 por omisión). Imprime caso -> ok/FALLA con evidencia.
# En ?demo los dos contextos no se sincronizan (cada uno guarda en su memoria); por eso los votos de los dos se juntan
# aquí y se pasan a resultado() de web/reglas.js dentro del navegador, que es la regla real de la app.
import os, re, sys, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:8728')
FILAS = []  # (caso, ok, evidencia)
RATES = json.dumps({'rates': {'CAD': 1.5, 'MXN': 20.5, 'USD': 1.08}})
RUIDO = ('Failed to load resource', 'net::ERR', 'maplibre', 'ERR_INTERNET_DISCONNECTED', 'Failed to fetch')

def caso(nombre):
    def deco(fn):
        try:
            r = fn()
            ok, ev = (r if isinstance(r, tuple) else (True, ''))
        except Exception as e:
            ok, ev = False, 'EXCEPCION ' + str(e).splitlines()[0][:160]
        FILAS.append((nombre, bool(ok), str(ev)[:170].replace('\n', ' ')))
        return fn
    return deco

def abrir(b, yo='osv', idioma='en'):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                      is_mobile=True, has_touch=True, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body=RATES))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|unpkg\.com).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_timeout(1200)
    # el perfil de la demo (osv = en) pisa localStorage: se cambia el idioma por la interfaz, como lo haría la persona
    if pg.evaluate("document.documentElement.lang") != idioma:
        pg.click('#tabs [data-t=mas]'); pg.wait_for_timeout(200)
        pg.locator(f'button[data-idioma="{idioma}"]').first.click(); pg.wait_for_timeout(500)
        pg.click('#tabs [data-t=dia]'); pg.wait_for_timeout(200)
    return c, pg, errs

def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(200)
def dia(pg, d): pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(200)
def limpios(errs): return [e for e in errs if not any(r.lower() in e.lower() for r in RUIDO)]
def abierto(pg): return pg.evaluate("document.querySelector('#dlg').open")
def cerrar_dlg(pg):
    if abierto(pg): pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
def votos_de(pg, rol):
    # lee los votos propios del DOM: botones .on dentro de cada candidata
    return pg.evaluate("""(rol) => [...document.querySelectorAll('button.voto.on')].map(b => ({slot_id: b.dataset.slot, lugar_id: b.dataset.lugar, rol, valor: b.dataset.v}))""", rol)
def resultado(pg, votos):
    return pg.evaluate("""async (v) => { const m = await import('/web/reglas.js');
      const slot = {id: 'd03-cena'}, cands = ['arm','col','tav'].map(l => ({slot_id: 'd03-cena', lugar_id: l}));
      return m.resultado(slot, cands, v, 'lau'); }""", votos)
def clic_voto(pg, lugar, v):
    pg.click(f'button.voto.{"veto" if v == "veto" else "si"}[data-lugar="{lugar}"]'); pg.wait_for_timeout(150)
def fijar_voto(pg, lugar, v):
    # en demo, tocar de nuevo el mismo voto lo quita: solo toca si no está puesto
    on = pg.locator(f'button.voto.{"veto" if v == "veto" else "si"}[data-lugar="{lugar}"].on').count()
    if not on: clic_voto(pg, lugar, v)
def swipe(pg, dx):
    pg.evaluate("""(dx) => { const z = document.querySelector('#dia'); const mk = (x, t) => new Touch({identifier: 1, target: z, clientX: x, clientY: 300});
      z.dispatchEvent(new TouchEvent('touchstart', {bubbles: true, touches: [mk(200)], changedTouches: [mk(200)]}));
      z.dispatchEvent(new TouchEvent('touchend', {bubbles: true, touches: [], changedTouches: [mk(200 + dx)]})); }""", dx)
    pg.wait_for_timeout(250)
def dia_actual(pg): return pg.evaluate("+(document.querySelector('#dias .on, #dias [aria-current], #dias .sel')?.dataset.d || 0)")
def n_pagos(pg): return pg.locator('#t-gastos .pago').count()

with sync_playwright() as p:
    b = p.chromium.launch()
    co, po, eo = abrir(b, 'osv'); cl, pl, el = abrir(b, 'lau')  # los dos a la vez

    # ---------- votos: desacuerdos y empates ----------
    tab(po, 'comer'); dia(po, 3); tab(pl, 'comer'); dia(pl, 3)

    @caso('voto: Teo de inicio (♥ arm, ✕ tav) llega tal cual')
    def _():
        v = votos_de(po, 'osv'); return ({(x['lugar_id'], x['valor']) for x in v} == {('arm', 'si'), ('tav', 'veto')}, v)

    # ola 4 (i_comer2, C1): sin las reglas de voto aceptadas por los dos, ♥ y ✕ están apagados y un toque no escribe nada
    @caso('voto: con las reglas sin aceptar, ♥ y ✕ están apagados y un toque (incluso forzado) no escribe ningún voto')
    def _():
        antes = (po.evaluate("window.__it27.E.votos.length"), sorted((x['lugar_id'], x['valor']) for x in votos_de(po, 'osv')))
        apagados = po.evaluate("[...document.querySelectorAll('button.voto')].every(b => b.disabled)")
        po.evaluate("(() => { const b = document.querySelector('button.voto.si[data-lugar=col]'); b.disabled = false; b.click(); })()"); po.wait_for_timeout(500)
        despues = (po.evaluate("window.__it27.E.votos.length"), sorted((x['lugar_id'], x['valor']) for x in votos_de(po, 'osv')))
        po.evaluate("window.__it27.pintar()")
        return (apagados and antes == despues, (apagados, antes, despues))
    # las reglas se aceptan antes de votar (en los dos contextos), como en la pantalla «Ver los acuerdos»
    for pg_ in (po, pl): pg_.evaluate("window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); window.__it27.pintar()"); pg_.wait_for_timeout(300)

    @caso('voto: un solo lado votó -> «esperando»')
    def _():
        r = resultado(po, votos_de(po, 'osv')); return (r['tipo'] == 'esperando' and r['falta'] == 'lau', r)

    @caso('voto: desacuerdo (Mia ♥ col, Teo ♥ arm) -> empate con las dos opciones')
    def _():
        fijar_voto(pl, 'col', 'si')
        r = resultado(po, votos_de(po, 'osv') + votos_de(pl, 'lau'))
        return (r['tipo'] == 'empate' and set(r['opciones']) == {'arm', 'col'}, r)

    @caso('voto: coinciden en uno (Mia ♥ arm) -> elegida arm')
    def _():
        fijar_voto(pl, 'arm', 'si'); fijar_voto(pl, 'col', 'si')
        r = resultado(po, votos_de(po, 'osv') + votos_de(pl, 'lau'))
        return (r['tipo'] == 'empate' and r['opciones'] == ['arm'] or r['tipo'] == 'elegida', r)

    @caso('voto: empate doble (los dos ♥ en arm y col) decide quien toca')
    def _():
        fijar_voto(po, 'col', 'si')
        r = resultado(po, votos_de(po, 'osv') + votos_de(pl, 'lau'))
        return (r['tipo'] == 'empate' and set(r['opciones']) == {'arm', 'col'} and r['decide'] == 'lau', r)

    @caso('voto: veto de Mia a arm lo saca del empate')
    def _():
        fijar_voto(pl, 'arm', 'veto')
        v = votos_de(po, 'osv') + votos_de(pl, 'lau'); r = resultado(po, v)
        return (r['tipo'] in ('elegida', 'empate') and 'arm' not in json.dumps(r), r)

    @caso('voto: todo vetado -> «None left», sin «Tie» ni «No votes yet»')
    def _():
        for l in ('arm', 'col', 'tav'): fijar_voto(po, l, 'veto')
        est = po.inner_text('.slot .estado'); return ('None left' in est and 'Tie' not in est, est)

    @caso('voto: doble toque en ✕ no deja el voto en un estado raro (0 o 1 voto por candidata)')
    def _():
        po.reload(); po.wait_for_timeout(1000); tab(po, 'comer'); dia(po, 3)
        po.evaluate("window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); window.__it27.pintar()"); po.wait_for_timeout(300)  # ola 4 (C1): recargar la demo borra las reglas aceptadas
        po.dblclick('button.voto.veto[data-lugar="col"]'); po.wait_for_timeout(300)
        n = po.locator('button.voto.on[data-lugar="col"]').count(); return (n <= 1, f'{n} botones encendidos en col')

    @caso('voto: doble toque en ♥ no duplica ni rompe la tarjeta')
    def _():
        po.dblclick('button.voto.si[data-lugar="col"]'); po.wait_for_timeout(300)
        n = po.locator('button.voto.on[data-lugar="col"]').count(); c = po.locator('.cand').count()
        return (n <= 1 and c == 3, f'on={n} cand={c}')

    @caso('voto: 20 toques rápidos alternando ♥/✕ terminan sin error de consola')
    def _():
        for i in range(20): clic_voto(po, 'col', 'si' if i % 2 else 'veto')
        return (po.locator('button.voto.on[data-lugar="col"]').count() <= 1, limpios(eo))

    # ---------- doble toque en Guardar ----------
    tab(po, 'gastos')
    @caso('Guardar: doble toque en «Guardar» de un pago crea exactamente 1')
    def _():
        n0 = n_pagos(po); po.click('#n-pago'); po.fill('#dlg-f [name=monto]', '42')
        po.evaluate("const b=document.querySelector('#dlg-f button[value=si]'); b.click(); b.click();"); po.wait_for_timeout(500)
        return (n_pagos(po) == n0 + 1 and not abierto(po), f'antes {n0}, ahora {n_pagos(po)}')

    @caso('Guardar: doble toque en «Guardar» de un renglón del día crea exactamente 1')
    def _():
        tab(po, 'dia'); dia(po, 4); n0 = po.locator('#dia .paso').count(); po.click('#nuevo-item')
        po.fill('#dlg-f [name=h]', '11:00'); po.fill('#dlg-f [name=txt]', 'Prueba doble toque')
        po.evaluate("const b=document.querySelector('#dlg-f button[value=si]'); b.click(); b.click();"); po.wait_for_timeout(500)
        k = po.inner_text('#dia').count('Prueba doble toque'); return (k == 1 and po.locator('#dia .paso').count() == n0 + 1, f'veces {k}, pasos {n0}->{po.locator("#dia .paso").count()}')

    # ---------- Escape y fondo del diálogo con datos (C1) ----------
    @caso('Escape con datos escritos en un pago: no guarda y no deja diálogo abierto')
    def _():
        tab(po, 'gastos'); n0 = n_pagos(po); po.click('#n-pago'); po.fill('#dlg-f [name=monto]', '77'); po.fill('#dlg-f [name=comercio]', 'Fantasma')
        po.keyboard.press('Escape'); po.wait_for_timeout(500)
        return (not abierto(po) and n_pagos(po) == n0 and 'Fantasma' not in po.inner_text('#t-gastos'), f'abierto={abierto(po)} pagos {n0}->{n_pagos(po)}')

    @caso('Escape y volver a abrir: el formulario nuevo está limpio y Cancelar tampoco guarda lo viejo')
    def _():
        n0 = n_pagos(po); po.click('#n-pago'); v = po.input_value('#dlg-f [name=monto]')
        po.click('#dlg-f button[value=no]'); po.wait_for_timeout(400)
        return (v == '' and n_pagos(po) == n0, f'monto al reabrir={v!r}, pagos {n0}->{n_pagos(po)}')

    @caso('clic en el fondo (backdrop) del diálogo con datos: no guarda')
    def _():
        n0 = n_pagos(po); po.click('#n-pago'); po.fill('#dlg-f [name=monto]', '88')
        po.mouse.click(5, 5); po.wait_for_timeout(500)  # fuera del cuadro = sobre el ::backdrop
        cerrado = not abierto(po); guardo = n_pagos(po) != n0
        cerrar_dlg(po); po.wait_for_timeout(300)
        return (not guardo and n_pagos(po) == n0, f'cerró con el fondo={cerrado}, guardó={guardo or n_pagos(po) != n0}')

    @caso('Escape con datos escritos en un renglón del día (editar): no cambia el renglón')
    def _():
        tab(po, 'dia'); dia(po, 3); antes = po.inner_text('#dia'); po.click('[data-plan="p5"]'); po.fill('#dlg-f [name=txt]', 'NO DEBE QUEDAR')
        po.keyboard.press('Escape'); po.wait_for_timeout(500)
        return ('NO DEBE QUEDAR' not in po.inner_text('#dia') and not abierto(po), f'abierto={abierto(po)}')

    @caso('Escape en el asistente y luego abrir un formulario: no dispara guardado viejo')
    def _():
        n0 = po.locator('#dia .paso').count(); po.click('#h-as'); po.wait_for_timeout(200); po.keyboard.press('Escape'); po.wait_for_timeout(300)
        po.click('#nuevo-item'); po.keyboard.press('Escape'); po.wait_for_timeout(300)
        return (po.locator('#dia .paso').count() == n0 and not abierto(po), f'pasos {n0}->{po.locator("#dia .paso").count()}')

    # ---------- sin señal ----------
    @caso('sin señal: aparece «Offline», el pago queda en la cola del teléfono (chip «Pending (N)», aviso «Pending to send») y no se dice «guardado»')
    def _():
        tab(po, 'gastos'); n0 = n_pagos(po); po.context.set_offline(True); po.evaluate("dispatchEvent(new Event('offline'))")
        po.click('#n-pago'); po.fill('#dlg-f [name=monto]', '9'); po.click('#dlg-f button[value=si]'); po.wait_for_timeout(700)
        vis = po.locator('#offline').is_visible(); chip = po.locator('#pendientes').is_visible() and 'Pending (' in po.inner_text('#pendientes') and 'Pending to send' in (po.get_attribute('#pendientes', 'title') or '') and 'Pending to send' in po.inner_text('#toast'); toast = po.inner_text('#toast')
        ok_ = not abierto(po) and n_pagos(po) == n0 + 1 and 'saved' not in toast.lower()
        return (ok_ and vis and chip, f'banner={vis} chip={chip} toast={toast[:60]!r} pagos {n0}->{n_pagos(po)}')


    @caso('sin señal: cambiar de pestaña y de día sigue funcionando')
    def _():
        for t in ('dia', 'falta', 'gastos', 'mas', 'comer'): tab(po, t)
        dia(po, 5) if po.locator('#dias [data-d="5"]').count() else None; return (po.locator('#t-comer').is_visible(), '')

    @caso('vuelve la señal: banner desaparece y se puede guardar')
    def _():
        po.context.set_offline(False); po.evaluate("dispatchEvent(new Event('online'))"); po.wait_for_timeout(500)
        tab(po, 'gastos'); n0 = n_pagos(po); po.click('#n-pago'); po.fill('#dlg-f [name=monto]', '3'); po.click('#dlg-f button[value=si]'); po.wait_for_timeout(500)
        return (not po.locator('#offline').is_visible() and not po.locator('#pendientes').is_visible() and n_pagos(po) == n0 + 1, f'banner={po.locator("#offline").is_visible()} pagos {n0}->{n_pagos(po)}')

    # ---------- montos raros ----------
    def monto(valor, moneda='EUR'):
        tab(po, 'gastos'); po.click('#n-pago'); po.fill('#dlg-f [name=monto]', valor)
        po.select_option('#dlg-f [name=moneda]', moneda); n0 = n_pagos(po); eb = len(eo)
        po.click('#dlg-f button[value=si]'); po.wait_for_timeout(500)
        guardo = n_pagos(po) == n0 + 1; cerrado = not abierto(po)
        if abierto(po): po.keyboard.press('Escape'); po.wait_for_timeout(200)
        txt = po.inner_text('#t-gastos'); return guardo, cerrado, txt, limpios(eo[eb:])

    @caso('monto 0: se rechaza (no se guarda), sin NaN ni error')
    def _():
        g, c, t, e = monto('0'); return ('NaN' not in t and not e and not g, f'guardó={g} cerró={c} {e}')
    @caso('monto -25: se rechaza (los reembolsos no se registran), sin NaN')
    def _():
        g, c, t, e = monto('-25'); return ('NaN' not in t and 'Infinity' not in t and not e and not g, f'guardó={g} cerró={c} {e}')
    @caso('monto 1e9: se rechaza (tope 100 000), la pantalla sigue legible y sin NaN/Infinity')
    def _():
        g, c, t, e = monto('1e9'); desborda = po.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
        return ('NaN' not in t and 'Infinity' not in t and not e and not desborda and not g, f'guardó={g} desborde-horizontal={desborda} {e}')
    @caso('monto 12,50 con coma: se rechaza o se lee 12.50, nunca 12 ni NaN')
    def _():
        # input type=number en Chromium no admite coma: fill falla o queda vacío. Cualquiera de las dos es válida.
        tab(po, 'gastos'); po.click('#n-pago'); n0 = n_pagos(po); eb = len(eo)
        try: po.fill('#dlg-f [name=monto]', '12,50'); v = po.input_value('#dlg-f [name=monto]')
        except Exception as x: v = 'rechazado:' + str(x).splitlines()[0][:50]
        po.click('#dlg-f button[value=si]'); po.wait_for_timeout(400)
        guardo = n_pagos(po) == n0 + 1; t = po.inner_text('#t-gastos'); cerrar_dlg(po)
        return ('NaN' not in t and not limpios(eo[eb:]) and not (guardo and v not in ('12.50', '12,50')), f'campo={v!r} guardó={guardo}')
    @caso('monto con letras «abc»: no se guarda')
    def _():
        tab(po, 'gastos'); po.click('#n-pago'); n0 = n_pagos(po)
        try: po.fill('#dlg-f [name=monto]', 'abc')
        except Exception: pass
        po.type('#dlg-f [name=monto]', 'abc'); po.click('#dlg-f button[value=si]'); po.wait_for_timeout(400)
        r = (n_pagos(po) == n0, f'pagos {n0}->{n_pagos(po)}'); cerrar_dlg(po); return r
    @caso('montos decimales largos (0.001 y 99999.999): el saldo no muestra NaN')
    def _():
        monto('0.001'); monto('99999.999', 'MXN'); s = po.inner_text('#t-gastos'); return ('NaN' not in s and 'undefined' not in s, s[-80:])

    # ---------- cambio de día deslizando ----------
    @caso('deslizar a la izquierda avanza un día; a la derecha retrocede')
    def _():
        tab(po, 'dia'); dia(po, 5); d0 = po.inner_text('#cab-dia'); swipe(po, -150); d1 = po.inner_text('#cab-dia'); swipe(po, 150); d2 = po.inner_text('#cab-dia')
        return (d0 != d1 and d0 == d2, f'{d0[:25]!r} -> {d1[:25]!r} -> {d2[:25]!r}')
    @caso('deslizar en el borde: no pasa del 3 ni del 18 de mayo')
    def _():
        dia(po, 3); swipe(po, 150); a = po.inner_text('#cab-dia'); dia(po, 3); b3 = po.inner_text('#cab-dia')
        dia(po, 18); swipe(po, -150); z = po.inner_text('#cab-dia'); dia(po, 18); b18 = po.inner_text('#cab-dia')
        return (a == b3 and z == b18, f'3: {a[:20]!r}; 18: {z[:20]!r}')
    @caso('deslizar poco (30 px) no cambia de día; 20 deslizamientos seguidos sin error')
    def _():
        dia(po, 6); d0 = po.inner_text('#cab-dia'); swipe(po, -30); d1 = po.inner_text('#cab-dia')
        for i in range(20): swipe(po, -120 if i % 2 else 120)
        return (d0 == d1 and not limpios(eo), f'{limpios(eo)}')

    # ---------- textos muy largos ----------
    LARGO = 'Supercalifragilisticoespialidoso ' * 12 + 'X' * 300
    @caso('texto muy largo en un renglón del día: sin desborde horizontal y se guarda')
    def _():
        tab(po, 'dia'); dia(po, 7); po.click('#nuevo-item'); po.fill('#dlg-f [name=h]', '09:00'); po.fill('#dlg-f [name=txt]', LARGO)
        po.fill('#dlg-f [name=lugar]', 'L' * 400); po.click('#dlg-f button[value=si]'); po.wait_for_timeout(500)
        d = po.evaluate("document.documentElement.scrollWidth - innerWidth")
        quien = po.evaluate("[...document.querySelectorAll('#dia *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2).slice(0, 3).map(e => e.tagName + '.' + e.className).join(',')")
        return (d <= 2 and 'Supercali' in po.inner_text('#dia'), f'desborde={d}px por {quien}')
    @caso('comercio larguísimo en un pago: sin desborde horizontal en Gastos')
    def _():
        po.reload(); po.wait_for_timeout(1000); tab(po, 'gastos'); po.click('#n-pago'); po.fill('#dlg-f [name=monto]', '10'); po.fill('#dlg-f [name=comercio]', 'Trattoria ' + 'Z' * 400)
        po.click('#dlg-f button[value=si]'); po.wait_for_timeout(500); d = po.evaluate("document.documentElement.scrollWidth - innerWidth"); return (d <= 2, f'desborde={d}px')
    @caso('texto con HTML y comillas («<img onerror>», «"») se escapa, no se ejecuta')
    def _():
        po.reload(); po.wait_for_timeout(1000); tab(po, 'dia'); dia(po, 8); po.click('#nuevo-item'); po.fill('#dlg-f [name=h]', '10:00')
        po.fill('#dlg-f [name=txt]', '<img src=x onerror="window.__xss=1"> "q" \'a\''); po.click('#dlg-f button[value=si]'); po.wait_for_timeout(500)
        return (po.evaluate("!window.__xss") and po.locator('#dia img[src="x"]').count() == 0, 'xss=' + str(po.evaluate("!!window.__xss")))
    @caso('diálogo con texto largo cabe en 390 px (no se sale de la pantalla)')
    def _():
        po.reload(); po.wait_for_timeout(1000); tab(po, 'gastos'); po.click('#n-pago'); po.fill('#dlg-f [name=comercio]', 'W' * 500)
        bb = po.evaluate("(() => { const r = document.querySelector('#dlg').getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()")
        cerrar_dlg(po); return (bb[0] >= -1 and bb[1] <= bb[2] + 1, bb)

    # ---------- los dos idiomas, 5 pestañas, los dos roles ----------
    EN_MARC = re.compile(r'\b(Agregar|Guardar|Cancelar|Pendientes|Gastos|Comer|Borrar|Preguntarle|Compartir|Sin señal|Reservado|Descartado|Te toca)\b')
    ES_MARC = re.compile(r'\b(Save|Cancel|Delete|Spending|Offline|Add to|Add by hand|Ask the assistant|Share my|Booked|Ruled out|Your turn|To do|Eat|More)\b')
    def chrome_ui(pg):  # solo texto de interfaz: botones, etiquetas, títulos y pestañas (no los datos del viaje)
        return pg.evaluate("[...document.querySelectorAll('button, label, h2, h3, summary, .tipo, .estado, .chip, #tabs *, #dias *')].filter(e => e.offsetParent !== null).map(e => e.innerText).join(' | ')")
    for idioma, marc, otro in (('en', EN_MARC, 'español'), ('es', ES_MARC, 'inglés')):
        for yo in ('osv', 'lau'):
            @caso(f'idioma {idioma.upper()} / {yo}: 5 pestañas sin mezcla de {otro} ni errores')
            def _(idioma=idioma, yo=yo, marc=marc):
                c, pg, errs = abrir(b, yo, idioma); mezcla = []
                for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
                    tab(pg, t); txt = chrome_ui(pg)
                    mezcla += [f'{t}:{m}' for m in set(marc.findall(txt))]
                lang = pg.evaluate("document.documentElement.lang")
                e = limpios(errs); c.close()
                return (not mezcla and not e, f'mezcla={sorted(mezcla)[:6]} errores={e[:2]} lang={lang}')
        @caso(f'idioma {idioma.upper()}: diálogo de pago y de renglón sin mezcla')
        def _(idioma=idioma, marc=marc):
            c, pg, errs = abrir(b, 'osv', idioma); tab(pg, 'gastos'); pg.click('#n-pago'); a = pg.inner_text('#dlg'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            tab(pg, 'dia'); pg.click('#nuevo-item'); a += ' ' + pg.inner_text('#dlg'); c.close()
            m = set(marc.findall(a)); return (not m, f'mezcla={sorted(m)}')

    @caso('cambiar de idioma en vivo (Más) deja las 5 pestañas en un solo idioma')
    def _():
        c, pg, errs = abrir(b, 'osv', 'en'); pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(400)
        btn = pg.locator('button[data-idioma="es"]').first
        if btn.count() == 0: c.close(); return (False, 'no hay botón de idioma visible en la cuenta')
        btn.click(); pg.wait_for_timeout(600); mezcla = []
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
            tab(pg, t); mezcla += [f'{t}:{m}' for m in set(ES_MARC.findall(chrome_ui(pg)))]
        e = limpios(errs); c.close(); return (not mezcla and not e, f'mezcla={mezcla[:6]} errores={e[:2]}')

    # ---------- consola al final, con los dos contextos que seguían abiertos ----------
    @caso('consola Teo (contexto de larga vida): sin errores propios')
    def _(): e = limpios(eo); return (not e, e[:3])
    @caso('consola Mia (contexto de larga vida): sin errores propios')
    def _(): e = limpios(el); return (not e, e[:3])

    co.close(); cl.close(); b.close()

# ---------- tabla ----------
ancho = max(len(f[0]) for f in FILAS)
print('\n' + 'caso'.ljust(ancho) + '  resultado  evidencia'); print('-' * (ancho + 40))
for n, ok_, ev in FILAS: print(n.ljust(ancho) + '  ' + ('ok     ' if ok_ else 'FALLA  ') + '  ' + ('' if ok_ and not ev else ev))
pasan = sum(1 for f in FILAS if f[1]); print(f'\n{pasan} de {len(FILAS)} casos')
sys.exit(0 if pasan == len(FILAS) else 1)
