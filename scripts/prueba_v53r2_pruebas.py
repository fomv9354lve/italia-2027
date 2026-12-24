# v53 ronda 2 · paquete PRUEBAS, parte de PANTALLA: pruebas de CONDUCTA (navegador, demo de Teo y Mia, reloj fijo 2032-04-20, sin red) para hallazgos
# que se habían cerrado con una prueba de texto o sin prueba. Un solo navegador, un contexto tras otro.
# Cubre: SEG-03/ARQ-10, DIA-07, UX-14, UX-15, UX-03/UX-04 (numeración del auditor), COMER-05, COMER-08, COMER-09, COMER-10, PEND-03, PEND-04, DAT-09, OFF-INS005, OFF-06 (lo corre prueba_v53_sync.py), ASI-02.
# Correr SOLO: BASE=http://localhost:8897 nice -n 15 python3 scripts/prueba_v53r2_pruebas.py   (sale con código 1 si algo falla)
import os, re, sys, json, threading, functools, time, urllib.request
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
ThreadingHTTPServer.request_queue_size = 128  # el navegador pide decenas de archivos a la vez; con 5 en espera, macOS corta conexiones
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); sys.path.insert(0, os.path.join(AQUI, 'r9'))
from chk import chk, fin
import prueba_v53_sync as SY   # el servidor falso de Supabase y el servidor que aplica scripts/despliegue/_headers (solo se importan definiciones)
BASE = os.environ.get('BASE', 'http://localhost:8897')
INIT = "localStorage['it27-idioma']='{i}';localStorage['it27-bienvenida-osv']='1';localStorage['it27-bienvenida-lau']='1'"
ESTILO_VACIO = '{"version":8,"sources":{},"layers":[]}'   # estilo de mapa mínimo y local: así el mapa carga sin red y se puede mirar su objeto
# Guarda cada mapa que se crea en window.__mapas (envuelve maplibregl.Map cuando el vendor lo asigna).
GANCHO_MAPA = """(() => { let v; Object.defineProperty(window, 'maplibregl', { configurable: true, get() { return v; }, set(x) { v = x; if (x && x.Map && !x.Map.__w) { const O = x.Map; const W = class extends O { constructor(o) { super(o); (window.__mapas = window.__mapas || []).push(this); } }; W.__w = 1; x.Map = W; } } }); })()"""
VIOLACIONES = "window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));"
PNG = SY.PNG

def contexto(b, ancho=390, alto=844, idioma='en', fijo=True, mapa=False, extra_init='', sw='block'):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers=sw, locale='en-US')
    if fijo: c.clock.set_fixed_time('2032-04-20T12:00:00')
    c.add_init_script(INIT.format(i=idioma) + ';' + extra_init)
    if mapa: c.add_init_script(GANCHO_MAPA)
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|photon).*'), lambda r: r.abort())
    if mapa: c.route(re.compile(r'https://tiles\.openfreemap\.org/styles/.*'), lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=ESTILO_VACIO))
    return c
def abrir(c, base=BASE, query='?demo'):
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.goto(f'{base}/web/{query}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1200); return pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(500)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(350)
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))
def texto_modulo(nombre): return urllib.request.urlopen(f'{BASE}/web/{nombre}').read().decode()

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--host-resolver-rules=MAP *.supabase.co 127.0.0.1:9'])

    # ------------------------------------------------------------------ SEG-03 / ARQ-10
    print('SEG-03 / ARQ-10 · la app entera con las cabeceras de scripts/despliegue/_headers aplicadas')
    srvh = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(SY.ConCabeceras, directory=SY.RAIZ)); threading.Thread(target=srvh.serve_forever, daemon=True).start()
    BH = f'http://localhost:{srvh.server_address[1]}'
    try:
        c = contexto(b, mapa=True, extra_init=VIOLACIONES)
        c.route(re.compile(r'https://upload\.wikimedia\.org/.*'), lambda r: r.fulfill(status=200, content_type='image/png', body=PNG, headers={'access-control-allow-origin': '*'}))
        consola = []; pg = c.new_page(); pg.on('console', lambda m: consola.append(m.text) if 'Content Security Policy' in m.text or 'Refused' in m.text else None); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        resp = pg.goto(f'{BH}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1500)
        csp = resp.headers.get('content-security-policy', '')
        chk('SEG-03', 'el servidor manda Content-Security-Policy (no Report-Only) con script-src \'self\' y sin unsafe-inline en scripts', "script-src 'self'" in csp and 'report-only' not in ' '.join(resp.headers).lower() and "script-src 'self' 'unsafe-inline'" not in csp, csp[:200])
        pg.evaluate("document.querySelector('#mapa').scrollIntoView()"); pg.wait_for_timeout(2500)
        mapa_ok = pg.evaluate("!!document.querySelector('#mapa canvas.maplibregl-canvas')"); pines = pg.evaluate("document.querySelectorAll('#mapa .maplibregl-marker').length")
        chk('SEG-03', 'con la CSP aplicada el mapa carga (canvas de MapLibre con su worker blob:) y los pines están', mapa_ok and pines > 0, (mapa_ok, pines))
        for t in ['falta', 'comer', 'gastos', 'mas', 'dia']: tab(pg, t); pg.wait_for_timeout(300)
        pg.click('#nuevo-item'); pg.wait_for_timeout(400); pg.keyboard.press('Escape'); pg.click('#yo'); pg.wait_for_timeout(500); tab(pg, 'dia')
        chk('SEG-03', 'cero violaciones de CSP (evento y consola) en las cinco pestañas, un diálogo y Cuenta', not pg.evaluate('window.__csp') and not consola, (pg.evaluate('window.__csp'), consola[:3]))
        chk('SEG-03', 'sin errores de página con la CSP aplicada', not errs, errs[:3])
        pg.evaluate("""() => { const f = (src, id) => { const i = new Image(); i.id = id; i.src = src; document.body.append(i); }; f('https://upload.wikimedia.org/prueba-v53.png', 'img-wiki'); f('https://evil.example/x.png', 'img-mala'); }"""); pg.wait_for_timeout(800)
        wiki = pg.evaluate("document.getElementById('img-wiki').naturalWidth"); n_antes = len(pg.evaluate('window.__csp'))
        locales = pg.evaluate("[...document.querySelectorAll('img')].filter(i => i.src.includes('/web/')).map(i => [i.src.split('/').pop(), i.naturalWidth])")
        chk('SEG-03', 'una foto de Wikimedia (origen permitido) carga y las imágenes propias de la app no están rotas', wiki == 1 and all(w > 0 for _, w in locales), (wiki, locales[:6]))
        chk('SEG-03', 'una imagen de un origen NO permitido sí es bloqueada (la CSP muerde)', pg.evaluate("document.getElementById('img-mala').naturalWidth") == 0 and any('img-src' in v and 'evil.example' in v for v in pg.evaluate('window.__csp')), pg.evaluate('window.__csp'))
        r = pg.evaluate("""() => { window.__inl = 0; const s = document.createElement('script'); s.textContent = 'window.__inl = 1'; document.head.append(s); return window.__inl; }"""); pg.wait_for_timeout(300)
        v = pg.evaluate('window.__csp')
        chk('SEG-03', 'un <script> en línea inyectado NO se ejecuta y la CSP lo reporta (script-src)', r == 0 and pg.evaluate('window.__inl') == 0 and any(x.startswith('script-src') and 'inline' in x for x in v), (r, v))
        pg.evaluate("""() => { const d = document.createElement('div'); d.innerHTML = '<img src=x onerror="window.__inl2 = 1">'; document.body.append(d); }"""); pg.wait_for_timeout(500)
        chk('SEG-03', 'un manejador en línea (onerror) inyectado tampoco se ejecuta', pg.evaluate('window.__inl2') is None, pg.evaluate('window.__inl2'))
        c.close()
        # Control: en el servidor SIN cabeceras el mismo script en línea SÍ corre (así se sabe que lo de arriba lo hizo la CSP y no la prueba).
        c = contexto(b, extra_init=VIOLACIONES); pg = abrir(c)
        r = pg.evaluate("""() => { window.__inl = 0; const s = document.createElement('script'); s.textContent = 'window.__inl = 1'; document.head.append(s); return window.__inl; }""")
        chk('SEG-03', 'control: sin las cabeceras (servidor de pruebas) ese mismo <script> en línea SÍ corre', r == 1, r); c.close()
    finally: srvh.shutdown()

    # ------------------------------------------------------------------ DIA-07
    print('DIA-07 · el mapa ya no dibuja rectas entre pines')
    c = contexto(b, mapa=True); pg = abrir(c)
    pg.evaluate("document.querySelector('#mapa').scrollIntoView()"); pg.wait_for_timeout(2500)
    for d in (3, 6): dia(pg, d); pg.evaluate("document.querySelector('#mapa').scrollIntoView()"); pg.wait_for_timeout(1500)
    est = pg.evaluate("(() => { const m = (window.__mapas || [])[0]; if (!m) return null; const s = m.getStyle(); return { capas: s.layers.map(l => l.id + ':' + l.type), fuentes: Object.keys(s.sources), r: !!m.getLayer('r'), rs: !!m.getSource('r') }; })()")
    chk('DIA-07', 'el objeto del mapa existe y su estilo cargó (la prueba mira de verdad)', est is not None and isinstance(est.get('capas'), list), est)
    chk('DIA-07', 'el mapa no tiene capa de líneas ni la fuente de rectas (ni «r»)', est and not any(x.endswith(':line') for x in est['capas']) and not est['r'] and not est['rs'] and not est['fuentes'], est)
    pines = pg.evaluate("document.querySelectorAll('#mapa .maplibregl-marker').length")
    chk('DIA-07', 'los pines del día siguen en el mapa', pines > 0, pines)
    chk('DIA-07', 'sin errores de página', not pg.errs, pg.errs[:3]); c.close()

    # ------------------------------------------------------------------ UX-14 y UX-03 (Eat)
    for idioma, ir in (('en', 'Go'), ('es', 'Ir')):
        print(f'UX-14 · Eat ({idioma}): cada enlace «{ir}» dice a qué lugar lleva')
        c = contexto(b, idioma=idioma); pg = abrir(c); tab(pg, 'comer')
        pg.evaluate("document.querySelectorAll('#t-comer details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
        enl = pg.evaluate("[...document.querySelectorAll('#t-comer a.boton')].filter(a => a.textContent.trim() === '%s').map(a => ({ l: a.getAttribute('aria-label'), n: a.closest('article')?.querySelector('h4')?.textContent.trim() }))" % ir)
        chk('UX-14', f'hay enlaces «{ir}» (incluidos los de «Ver más» y «Otros lugares») y todos llevan el nombre del lugar de su tarjeta', len(enl) >= 4 and all(e['n'] and e['l'] == f"{ir}: {e['n']}" for e in enl), enl)
        chk('UX-14', 'los nombres accesibles no se repiten entre tarjetas distintas', len({e['l'] for e in enl}) == len(enl), enl); c.close()

    print('UX-03 (auditor) · Eat menos denso a 390 px')
    c = contexto(b); pg = abrir(c); tab(pg, 'comer')
    m = pg.evaluate("""() => { const q = s => document.querySelector(s), v = e => !!e && e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true });
      const o = q('.orden-comida'); return { alto: q('#t-comer').scrollHeight, ordenVisible: v(o), ordenDentro: !!o?.closest('details.orden-por-que'), abierto: !!q('details.orden-por-que')?.open, unaVez: document.querySelectorAll('.aviso-sin-verificar').length,
        primera: Math.round(q('.op-comida')?.getBoundingClientRect().top || -1), repetidos: (q('#t-comer').innerText.match(/Place not checked|Menu not checked|Hours not confirmed/g) || []).length }; }""")
    chk('UX-03', 'el párrafo largo del orden no se ve hasta abrir «¿Por qué este orden?» (está dentro del plegable, cerrado)', m['ordenDentro'] and not m['abierto'] and not m['ordenVisible'], m)
    chk('UX-03', 'la primera tarjeta de lugar empieza dentro de la primera pantalla (844 px)', 0 < m['primera'] < 700, m)
    chk('UX-03', 'el «sin verificar» sale una vez arriba y ninguna tarjeta lo repite', m['unaVez'] == 1 and m['repetidos'] == 0, m)
    chk('UX-03', 'la página de Eat mide menos que los 3172 px de la v52 (tope 2700 px)', m['alto'] < 2700, m['alto'])
    pg.evaluate("document.querySelector('details.orden-por-que > summary').click()"); pg.wait_for_timeout(200)
    chk('UX-03', 'al abrir el plegable el orden se lee entero', 'Order: first places that work for both' in pg.inner_text('details.orden-por-que'), pg.inner_text('details.orden-por-que')[:200]); c.close()

    # ------------------------------------------------------------------ UX-15
    print('UX-15 · «Account» no se encima con el aro del avatar (cajas medidas)')
    for w, h in ((320, 700), (390, 844), (768, 1024)):
        c = contexto(b, ancho=w, alto=h); pg = abrir(c); pg.click('#yo'); pg.wait_for_timeout(700)
        caja = pg.evaluate("""() => { const r = e => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom }; }, yo = document.querySelector('#yo'), a = yo.querySelector('.avatar'), t = yo.querySelector('.yo-txt');
          if (!a || !t) return { falta: true, cta: yo.className };
          const A = r(a), T = r(t), ix = Math.min(A.r, T.r) - Math.max(A.l, T.l), iy = Math.min(A.b, T.b) - Math.max(A.t, T.t); return { cta: yo.classList.contains('cta-on'), txt: t.textContent.trim(), A, T, solape: ix > 0.5 && iy > 0.5 ? [ix, iy] : null, txtVisible: T.r <= innerWidth && T.l >= 0 && getComputedStyle(t).display !== 'none', aro: getComputedStyle(a).borderTopWidth, sombra: getComputedStyle(a).boxShadow }; }""")
        chk('UX-15', f'{w} px: en Cuenta el botón está activo y la etiqueta «Account» es visible', caja.get('cta') is True and caja.get('txt') == 'Account' and caja.get('txtVisible'), caja)
        chk('UX-15', f'{w} px: la caja de la etiqueta y la del avatar no se tocan', caja.get('solape') is None and 'falta' not in caja, caja)
        chk('UX-15', f'{w} px: el avatar de Cuenta no lleva aro doble (sin sombra)', caja.get('sombra') == 'none', caja); c.close()

    # ------------------------------------------------------------------ UX-04 (auditor): ficha sin filas vacías, con los datos que existen
    print('UX-04 (auditor) · la ficha de actividad: sin filas vacías, pero SÍ dice si la entrada es obligatoria y si hay reserva cuando el dato existe')
    def ficha(pg, nombre_act, cambios):
        it(pg, "const p = I.E.plan.find(x => x.txt === a[0]); Object.assign(p, a[1]); I.pintar();", nombre_act, cambios); dia(pg, 3)
        pg.evaluate("(n) => [...document.querySelectorAll('button.hj-nombre')].find(b => b.textContent.includes(n))?.click()", nombre_act); pg.wait_for_timeout(600)
        t = pg.inner_text('#hoja'); pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(200); return t
    c = contexto(b); pg = abrir(c)
    PROHIBIDO = r'No data|no data|Sin dato|No photo|Not recorded|Sin registrar|Hours not confirmed|Not marked as required'
    t = ficha(pg, 'Drink Kong', {})
    chk('UX-04', 'actividad sin datos: no hay filas «No data», «Not recorded», «No photo» ni botones deshabilitados', not re.search(PROHIBIDO, t) and 'Ticket required' not in t and 'Booking' not in t, t[:400])
    t = ficha(pg, 'Drink Kong', {'boleto_obligatorio': True, 'compra_antes': '2032-04-30'})
    chk('UX-04', 'entrada obligatoria con fecha de compra: la ficha dice «Ticket required: Yes, buy before…» y «Booking: Not booked yet»', re.search(r'Ticket required\s*Yes, buy before', t) and re.search(r'Booking\s*Not booked yet', t), t[:500])
    t = ficha(pg, 'Drink Kong', {'boleto_obligatorio': False, 'compra_antes': None, 'sin_boleto': True})
    chk('UX-04', 'marcada «sin entrada»: la ficha dice que la entrada NO es obligatoria (el dato existe)', re.search(r'Ticket required\s*No', t) and 'Not recorded' not in t, t[:500])
    t = ficha(pg, 'Drink Kong', {'sin_boleto': False, 'boleto_obligatorio': False, 'reservado': 'ABC123', 'estado': 'reservado'})
    chk('UX-04', 'con reserva firme: la ficha dice «Booking: Booked…»', re.search(r'Booking\s*Booked', t), t[:500])
    chk('UX-04', 'sin errores de página', not pg.errs, pg.errs[:3]); c.close()

    # ------------------------------------------------------------------ PEND-04 y DAT-09
    print('PEND-04 / DAT-09 · lo que la persona LEE sobre la apertura de venta y sobre «detectada por nombre»')
    datos = texto_modulo('datos_publicos.js')
    def con_sede(js):
        c = contexto(b); c.route(re.compile(r'.*/web/datos_publicos\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=datos + '\n' + js))
        pg = abrir(c); tab(pg, 'falta'); pg.wait_for_timeout(500)
        r = (pg.evaluate("[...document.querySelectorAll('.venta-falta')].map(e => e.textContent.trim())"), pg.evaluate("[...document.querySelectorAll('.detectada-falta')].map(e => e.textContent.trim())"), pg.errs[:2]); c.close(); return r
    mut = "const s = ENTRADAS.sedes.find(x => x.id === 'borghese'); s.estado = 'oficial'; s.compra_oficial = 'https://galleriaborghese.cultura.gov.it/'; %s"
    ventas, det, errs = con_sede(mut % "s.venta_dias_antes = 30;")
    chk('PEND-04', 'fecha «tantos días antes» (calculada): consultada antes de la apertura, dice «…la venta debía abrir… (fecha habitual, sin confirmar)», no que abrió', len(ventas) >= 1 and re.search(r'As checked on December \d+(, 2026)?, the dataset says sales were due to open .*check the official page.*\(usual date, not confirmed\)', ventas[0]), ventas)
    abierta, _, _ = con_sede(mut % "s.venta_desde = '2026-12-01'; delete s.venta_dias_antes;")
    chk('PEND-04', 'consultada después de la apertura: dice «según lo consultado el…, el dato dice que la venta abrió…»', len(abierta) >= 1 and re.search(r'As checked on December \d+(, 2026)?, the dataset says sales opened December 1(, 2026)? and tickets are now being sold', abierta[0]), abierta)
    chk('PEND-04', 'ninguna línea afirma «ya está a la venta» / «tickets are on sale»', not any(re.search(r'on sale|already|ya está a la venta', v, re.I) for v in ventas), ventas)
    ventas, det, errs = con_sede(mut % "s.venta_desde = '2032-06-01'; delete s.venta_dias_antes;")
    chk('PEND-04', 'fecha fija en el futuro: dice «el dato dice que la venta abre…» y NO lleva «fecha habitual»', len(ventas) >= 1 and 'the dataset says sales open June 1' in ventas[0].replace('  ', ' ') and 'usual date' not in ventas[0], ventas)
    def en_reservas(js):  # la misma fecha, leída en Viaje → Reservas: tiene que decir lo mismo que Pendientes
        c = contexto(b); c.route(re.compile(r'.*/web/datos_publicos\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=datos + '\n' + js))
        pg = abrir(c); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=\"reservas\"]')?.click()"); pg.wait_for_timeout(500)
        t = ' '.join(pg.evaluate("[...document.querySelectorAll('.res-enl-e')].map(e => e.textContent)")); c.close(); return t
    for js, frase in (("s.venta_desde = '2026-12-01'; delete s.venta_dias_antes;", 'sales opened December 1(, 2026)?: tickets are now being sold'), ("s.venta_desde = '2026-12-01'; delete s.venta_dias_antes; s.venta_consultado = '2026-11-20';", 'sales were due to open December 1'), ("s.venta_desde = '2032-06-01'; delete s.venta_dias_antes;", 'sales open June 1')):
        t = en_reservas(mut % js); chk('PEND-04', f'Reservas usa el mismo tiempo verbal que Pendientes: «{frase}»', re.search(frase, t) is not None, t[:300])
    ventas, det, errs = con_sede(mut % "s.venta_desde = '2032-03-01'; s.estado = 'parcial';")
    chk('PEND-04', 'sede con datos parciales: avisa «dato parcial: revísalo en el sitio oficial»', len(ventas) >= 1 and 'partial data: check the official site' in ventas[0], ventas)
    chk('DAT-09', 'una actividad emparejada solo por nombre dice «coincide por nombre con una sede de entradas», no «detectada del sitio oficial»', det and all(d == 'Matches an official ticket venue by name' for d in det), det)
    chk('DAT-09', 'sin errores de página', not errs, errs)

    # ------------------------------------------------------------------ PEND-03
    print('PEND-03 · el buscador de hotel: 1 a 4 huéspedes con enlaces; 5 o más dicen el motivo real')
    c = contexto(b); pg = abrir(c); tab(pg, 'falta')
    pg.evaluate("[...document.querySelectorAll('#t-falta button[data-a=\"hotel\"]')][0]?.click()"); pg.wait_for_selector('#bh-h', timeout=8000); pg.wait_for_timeout(500)
    chk('PEND-03', 'el selector de huéspedes ofrece 1, 2, 3 y 4 (ya no 5 y 6, que el proveedor no acepta)', pg.evaluate("[...document.querySelector('#bh-h').options].map(o => o.value)") == ['1', '2', '3', '4'])
    for n in (1, 2, 3, 4):
        pg.select_option('#bh-h', str(n)); pg.wait_for_timeout(450)
        info = pg.inner_text('#bh-info'); links = pg.evaluate("document.querySelectorAll('#bh-enlaces a[href]').length")
        chk('PEND-03', f'{n} huésped(es): hay enlaces de búsqueda y ningún aviso de error ({links} enlaces)', links >= 1 and not re.search(r'Check-out has to be|search works for', info), (links, info))
    pg.evaluate("() => { const s = document.querySelector('#bh-h'); s.insertAdjacentHTML('beforeend', '<option value=\"5\">5</option>'); }"); pg.select_option('#bh-h', '5'); pg.wait_for_timeout(450)
    info = pg.inner_text('#bh-info'); links = pg.evaluate("document.querySelectorAll('#bh-enlaces a[href]').length")
    chk('PEND-03', 'forzando 5 huéspedes, el aviso dice «1 a 4 huéspedes» (no «la salida tiene que ser después…») y no hay enlaces', 'works for 1 to 4 guests' in info and 'Check-out has to be' not in info and links == 0, (info, links))
    chk('PEND-03', 'sin errores de página', not pg.errs, pg.errs[:3]); c.close()

    # ------------------------------------------------------------------ COMER-05
    print('COMER-05 · las recomendaciones visibles no dependen del idioma')
    res = {}
    for idioma in ('es', 'en'):
        c = contexto(b, idioma=idioma); pg = abrir(c); res[idioma] = {}
        for d in (3, 4, 5, 6): dia(pg, d); res[idioma][d] = pg.evaluate("[...document.querySelectorAll('.recos .reco h3')].map(e => e.textContent.trim())")
        c.close()
    chk('COMER-05', 'días 3 a 6: la misma lista en español y en inglés', res['es'] == res['en'], res)
    for idioma in ('es', 'en'):
        chk('COMER-05', f'[{idioma}] el día 3 (con «Panteón, Navona y Trevi» en el plan) NO ofrece Pantheon duplicado, y el día 4 (sin él) SÍ', 'Pantheon' not in res[idioma][3] and 'Pantheon' in res[idioma][4], res[idioma])

    # ------------------------------------------------------------------ COMER-10
    print('COMER-10 · una excursión (Siena desde Florencia) que no cabe hoy ofrece otro día de Florencia, no «ningún otro día»')
    c = contexto(b, idioma='es'); pg = abrir(c)
    RECO = {'id': 'siena-prueba', 'nombre': 'Duomo de Siena', 'ciudad': 'Siena', 'lat': 43.318, 'lng': 11.329, 'tipo': 'iglesia', 'para': 'ambos', 'dur_min': 120, 'reserva': False, 'cierra': None,
            'criterios': {'fit_lau': 3, 'fit_osv': 3, 'singularidad': 2, 'esfuerzo': 1, 'foto': 3, 'mayo_2027': 2, 'total': 2.5}, 'por_que': {'en': 'A test.', 'es': 'Una prueba.'}, 'foto': 'https://x.example/a.jpg', 'foto_autor': 'a', 'foto_licencia': 'l', 'foto_pagina': 'https://x.example', 'para_lau': {'en': 'x', 'es': 'x'}, 'para_osv': {'en': 'x', 'es': 'x'}}
    it(pg, "I.E.recomendaciones.push(a[0]); I.E.plan.push({ id: 'ocupado-7', d: 7, h: '07:00', quien: 'ambos', txt: 'Todo el día lleno', dur_min: 900 }); I.pintar();", RECO); dia(pg, 7)
    pg.locator('.reco', has_text='Duomo de Siena').locator('[data-reco]').click(); pg.wait_for_timeout(700)
    toast = pg.inner_text('#toast')
    chk('COMER-10', 'el día 7 está lleno: no se guarda y el aviso ofrece OTRO día de Florencia («Cabe el 8 de mayo…»)', 'No se guardó' in toast and re.search(r'Cabe el (8|9|10) de mayo a las \d\d:\d\d', toast) and 'Ningún otro día' not in toast, toast)
    n_antes = it(pg, "return I.E.plan.filter(p => p.txt === 'Duomo de Siena').length")
    chk('COMER-10', 'y nada se escribió en el plan', n_antes == 0, n_antes)
    chk('COMER-10', 'el aviso trae el botón «Ver el …» que lleva a ese día', pg.locator('#toast button').count() >= 1 and 'Ver el' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    chk('COMER-10', 'sin errores de página', not pg.errs, pg.errs[:3]); c.close()

    # ------------------------------------------------------------------ COMER-09 y COMER-08 (modo real con Supabase falso)
    print('COMER-09 · buscador: la petición vieja se cancela y su respuesta no pisa a la nueva')
    srv = SY.Servidor(); srv.datos['plan'][0].update({'fuente': None, 'fuente_id': None, 'consultado': None})
    c = SY.contexto(b, srv); held = {}; vistas = []; fallos = []
    def feat(i, nombre, lon, lat): return {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [lon, lat]}, 'properties': {'name': nombre, 'osm_type': 'N', 'osm_id': i, 'city': 'Roma', 'countrycode': 'IT', 'osm_key': 'amenity'}}
    def photon(r):
        q = re.search(r'[?&]q=([^&]+)', r.request.url); q = (q.group(1) if q else '').lower(); vistas.append(q)
        cuerpo = lambda nombre, i: json.dumps({'features': [feat(i, nombre, 12.48, 41.89)]})
        if q.startswith('pizza'): held['pizza'] = r; return   # se queda esperando: la respuesta llegará DESPUÉS de la búsqueda siguiente
        r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=cuerpo('Trattoria Pasta Nueva', 222))
    c.route(re.compile(r'https://photon\.komoot\.io/.*'), photon)
    pg = SY.abrir(c); pg.on('requestfailed', lambda rq: fallos.append((rq.url, rq.failure)) if 'photon' in rq.url else None)
    pg.wait_for_selector('#q-hj', timeout=15000)
    pg.fill('#q-hj', 'pizza vieja'); pg.dispatch_event('#q-hj', 'input'); pg.wait_for_timeout(900)
    pg.fill('#q-hj', 'pasta nueva'); pg.dispatch_event('#q-hj', 'input'); pg.wait_for_timeout(1500)
    LISTA = "[...document.querySelectorAll('#res-hj li')].map(li => li.textContent.trim().replace(/\\s+/g, ' '))"
    chk('COMER-09', 'la búsqueda nueva muestra su resultado', any('Trattoria Pasta Nueva' in x for x in pg.evaluate(LISTA)), pg.evaluate(LISTA))
    chk('COMER-09', 'la petición vieja fue CANCELADA por el navegador (no solo ignorada)', any('pizza' in u.lower() and f for u, f in fallos), (fallos, vistas))
    if 'pizza' in held:
        try: held['pizza'].fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'features': [feat(111, 'Pizzeria Vieja Tardía', 12.5, 41.9)]}))
        except Exception: pass
    pg.wait_for_timeout(800)
    chk('COMER-09', 'aunque la respuesta vieja llegue tarde, la lista sigue siendo la nueva', not any('Vieja' in x for x in pg.evaluate(LISTA)) and any('Pasta Nueva' in x for x in pg.evaluate(LISTA)), pg.evaluate(LISTA))
    print('COMER-08 · al agregar un resultado del buscador se guarda de dónde viene')
    pg.locator('#res-hj button[data-res]').first.click(); pg.wait_for_selector('#hoja .hj-panel', timeout=8000); pg.wait_for_timeout(500)
    pg.locator('#hoja [data-hj=agregar]').click(); pg.wait_for_timeout(2500)
    ins = [a for a in srv.escrituras('plan') if a[0] in ('INSERT', 'UPSERT-UPD') and (a[3] or {}).get('txt') == 'Trattoria Pasta Nueva']
    fila = ins[0][3] if ins else {}
    chk('COMER-08', 'la fila guardada lleva fuente «osm», el id de OpenStreetMap y el día de la consulta', fila.get('fuente') == 'osm' and 'osm' in str(fila.get('fuente_id', '')).lower() and re.match(r'^\d{4}-\d{2}-\d{2}$', str(fila.get('consultado', ''))), fila)
    chk('COMER-08', 'sin errores de página', not pg.errs, pg.errs[:3]); c.close()
    # sin la migración (las filas cargadas no traen las columnas) la app NO manda columnas que no existen
    srv = SY.Servidor(); c = SY.contexto(b, srv)
    c.route(re.compile(r'https://photon\.komoot\.io/.*'), lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'features': [feat(333, 'Trattoria Sin Migracion', 12.48, 41.89)]})))
    pg = SY.abrir(c); pg.wait_for_selector('#q-hj', timeout=15000); pg.fill('#q-hj', 'sin migracion'); pg.dispatch_event('#q-hj', 'input'); pg.wait_for_timeout(1500)
    pg.locator('#res-hj button[data-res]').first.click(); pg.wait_for_selector('#hoja .hj-panel', timeout=8000); pg.wait_for_timeout(500); pg.locator('#hoja [data-hj=agregar]').click(); pg.wait_for_timeout(2500)
    ins = [a for a in srv.escrituras('plan') if a[0] in ('INSERT', 'UPSERT-UPD') and (a[3] or {}).get('txt') == 'Trattoria Sin Migracion']
    chk('COMER-08', 'sin la migración v53_recos la fila se guarda igual y sin las columnas nuevas (no rompe)', len(ins) == 1 and not any(k in ins[0][3] for k in ('fuente', 'fuente_id', 'consultado')), ins); c.close()

    # ------------------------------------------------------------------ OFF-INS005
    print('OFF-INS005 · con conexión no se ve ninguna etiqueta «Offline»; sin ella la barra dice la verdad')
    srv = SY.Servidor(); c = SY.contexto(b, srv, sw='allow'); pg = SY.abrir(c)
    vis = pg.evaluate("[...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.getBoundingClientRect().height > 0 && /offline|last saved data/i.test(e.textContent)).map(e => e.textContent.trim())")
    chk('OFF-INS005', 'con conexión: ningún texto visible dice «Offline» ni «last saved data»', not vis and SY.barra(pg) is None, (vis, SY.barra(pg)))
    SY.sin_red(c, srv, True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(1500)
    barra = SY.barra(pg) or ''
    chk('OFF-INS005', 'sin conexión: aparece la barra con el motivo (señal) y no es el viejo texto fijo «Offline · last saved data»', barra != '' and barra != 'Offline · last saved data' and re.search(r'Offline|saved|queue', barra), barra)
    SY.sin_red(c, srv, False); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(2500)
    chk('OFF-INS005', 'al volver la conexión la barra desaparece', SY.barra(pg) is None, SY.barra(pg)); c.close()

    # ------------------------------------------------------------------ ASI-02 (lo que ve la persona; lo que ve el modelo lo prueba prueba_v53_asis.mjs)
    print('ASI-02 · el panel del asistente dice lo que de verdad ve')
    for idioma in ('en', 'es'):
        c = contexto(b, idioma=idioma); pg = abrir(c, query='?demo&asistente'); pg.click('#h-as'); pg.wait_for_selector('#as-t'); pg.wait_for_timeout(500)
        t = pg.evaluate("(document.querySelector('#as-panel, dialog[open], #asistente') || document.body).innerText")
        chk('ASI-02', f'[{idioma}] el panel abierto NO dice «lee todo el viaje»', not re.search(r'reads the whole trip|lee todo el viaje', t, re.I), t[:300])
        chk('ASI-02', f'[{idioma}] y dice que ve un resumen de todos los días y el detalle del día que miras', re.search(r'summary of every day|resumen de todos los días', t, re.I) and re.search(r'full detail|detalle completo', t, re.I), t[:400]); c.close()
    b.close()
fin()
