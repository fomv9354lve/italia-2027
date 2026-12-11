# Ola 4 · «Rutas» en el navegador (demo; la función `rutas` se SIMULA con page.route: nada sale a internet).
# Con ruta real: la simulación de margen llega a A, B y C sin el fixture interno y los tramos del Día pasan de «~N min a pie» (línea recta) a «unos N min a pie» (ruta).
# Con respaldo:true o sin red: se queda la capa 0 (estado D), sin mensajes de error. Una sola petición por día visible. Dos idiomas, 360 y 390 px.
# Correr SOLO: BASE=http://localhost:8793 nice -n 15 python3 scripts/prueba_ola4_rutas.py
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8793')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
SIT = '.mg-sitio[data-mg-id="p9"]'
RUTAS_URL = re.compile(r'.*/functions/v1/rutas.*')

def matriz(cuerpo, minutos):
    # La función simulada: todos los elementos con la misma duración (segundos), formato de leerMatriz.
    return [{'originIndex': i, 'destinationIndex': j, 'duration': f'{int(minutos * 60)}s', 'distanceMeters': 700, 'condition': 'ROUTE_EXISTS'}
            for i in range(len(cuerpo['origins'])) for j in range(len(cuerpo['destinations']))]

def abrir(b, idioma, ancho, flag=True, modo='ruta', minutos=8):
    """modo: 'ruta' (se contesta a mano con responder()), 'respaldo', 'caida' (aborta), 'nada'."""
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.cuerpos = []; pg.pend = []; pg.minutos = minutos
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|wa\.me|upload\.wikimedia).*'), lambda r: r.abort())
    def h(r):
        cuerpo = json.loads(r.request.post_data or '{}'); pg.cuerpos.append(cuerpo)
        if modo == 'caida': return r.abort()
        if modo == 'respaldo':
            return r.fulfill(status=200, content_type='application/json', body=json.dumps({'estimado': True, 'fuente': 'linea_recta', 'respaldo': True, 'modo': 'WALK', 'motivo': 'tiempo agotado',
                'min': [{'originIndex': i, 'destinationIndex': j, 'min': 9.0} for i in range(len(cuerpo['origins'])) for j in range(len(cuerpo['destinations']))]}))
        pg.pend.append((r, cuerpo))   # modo ruta: la respuesta se entrega a mano, para ver antes la capa 0
    pg.route(RUTAS_URL, h)
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(600)
    if flag: pg.evaluate('window.__rutasDemo = true')   # después de arrancar: así el día de arranque no gasta una petición y la prueba mide solo el día 6
    return c, pg
def js(pg, code, arg=None): return pg.evaluate(code, arg) if arg is not None else pg.evaluate(code)
def preparar_dia6(pg):
    # Caso propio de la prueba (no se toca muestra.js): el café de las 16:30 pasa a las 14:50 y a ~0.4 km de Montemartini, para que el traslado decida el veredicto.
    js(pg, "() => { const p = window.__it27.E.plan.find(x => x.id === 'p10'); p.h = '14:50'; p.lat = 41.8700; p.lng = 12.4800; }")
    js(pg, "d => document.querySelector(`#dias [data-d=\"${d}\"]`).click()", 6); pg.wait_for_timeout(500)
def tramo_p9(pg): return js(pg, "() => { const n = [...document.querySelectorAll('#dia [data-rt]')].find(x => x.dataset.rt.startsWith('41.8676,12.4778>')); return n ? n.textContent.trim() : null }")
def responder(pg, minutos=None):
    m = pg.minutos if minutos is None else minutos
    for _ in range(4):   # primero lo que ya espera (p. ej. el día de arranque), luego lo que esa respuesta destape
        pg.wait_for_timeout(450)
        while pg.pend:
            r, cuerpo = pg.pend.pop(0); r.fulfill(status=200, content_type='application/json', body=json.dumps(matriz(cuerpo, m)))
    pg.wait_for_timeout(300)
def abrir_cajon(pg):
    if not js(pg, "s => !!document.querySelector(s + ' details.mg')?.open", SIT): pg.locator(SIT + ' summary').scroll_into_view_if_needed(); pg.click(SIT + ' summary'); pg.wait_for_timeout(250)
def est(pg): return js(pg, "s => document.querySelector(s + ' .mg-salida')?.dataset.est || ''", SIT)
def cajon(pg): return js(pg, "s => [...document.querySelectorAll(s + ' .mg-cuerpo p')].map(e => e.innerText.replace(/\\s+/g, ' ').trim()).join(' | ')", SIT)
def atrib(pg): return js(pg, "() => { const a = document.querySelector('#rutas-atrib'); return a && !a.hidden && getComputedStyle(a).display !== 'none' ? a.textContent.trim() : '' }")
def del_dia6(pg): return [c for c in pg.cuerpos if any(abs(o['waypoint']['location']['latLng']['latitude'] - 41.8676) < 1e-6 for o in c['origins'])]
def sin_desborde(pg): return js(pg, "document.documentElement.scrollWidth <= window.innerWidth + 1")

with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma, ancho in (('es', 360), ('en', 390)):
        L = f'[{idioma} {ancho}] '
        es = idioma == 'es'
        # ---- 1. ruta real: A, B y C sin el fixture interno + tramos del Día ----
        for T, esperado in ((8, 'A'), (25, 'B'), (40, 'C')):
            c, pg = abrir(b, idioma, ancho, minutos=T); preparar_dia6(pg)
            ok(L + f'T={T}: sin fixture interno (no existe margenFixture)', js(pg, "() => !window.__it27.margenFixture"))
            antes = tramo_p9(pg)
            ok(L + f'T={T}: antes de la respuesta el tramo es capa 0 («~N min a pie», línea recta)', bool(antes) and (re.match(r'^~\d+ min a pie$', antes) if es else re.match(r'^~\d+ min walk$', antes)), antes)
            ok(L + f'T={T}: sin respuesta no hay atribución de rutas', atrib(pg) == '')
            alto0 = js(pg, "() => document.querySelector('#dia .hilo').getBoundingClientRect().height")
            responder(pg)
            ok(L + f'T={T}: UNA petición para el día visible', len(del_dia6(pg)) == 1 and all(len(c['origins']) * len(c['destinations']) <= 100 for c in pg.cuerpos), len(del_dia6(pg)))
            despues = tramo_p9(pg)
            ok(L + f'T={T}: el tramo cambia a ruta («unos {T} min a pie» / «about {T} min walk»)', despues == (f'unos {T} min a pie' if es else f'about {T} min walk'), despues)
            ok(L + f'T={T}: atribución una sola vez', atrib(pg) == ('Rutas: © colaboradores de OpenStreetMap' if es else 'Routes: © OpenStreetMap contributors') and js(pg, "document.querySelectorAll('#rutas-atrib').length") == 1, atrib(pg))
            alto1 = js(pg, "() => document.querySelector('#dia .hilo').getBoundingClientRect().height")
            ok(L + f'T={T}: sin salto de diseño al actualizar (alto del hilo {alto0:.0f} → {alto1:.0f})', abs(alto1 - alto0) <= 2)
            abrir_cajon(pg); e = est(pg); t = cajon(pg)
            ok(L + f'T={T}: la simulación llega a {esperado} con la ruta ({e})', e == esperado, (e, t))
            clave = f'{T} min' if esperado == 'A' else '%02d:%02d' % divmod(14 * 60 + 30 + T + max(2, -(-T // 10)), 60)   # A dice los minutos a pie; B y C, la hora de llegada (sale 14:30 + T + colchón de ola 5: lo mayor entre 10 % y 2 min)
            ok(L + f'T={T}: el veredicto usa el traslado de ruta ({clave}), no «línea recta»', clave in t and not re.search(r'línea recta|straight', t, re.I), t)
            ok(L + f'T={T}: cero mensajes de error al viajero', not re.search(r'error|failed|falló|no se pudo', js(pg, "document.body.innerText"), re.I))
            js(pg, "() => { for (let i = 0; i < 3; i++) window.__it27.pintar(); }")
            js(pg, "d => document.querySelector(`#dias [data-d=\"${d}\"]`).click()", 3)
            js(pg, "d => document.querySelector(`#dias [data-d=\"${d}\"]`).click()", 6)
            pg.wait_for_timeout(700)
            ok(L + f'T={T}: una sola petición en total para el día 6 tras repintar y cambiar de día', len(del_dia6(pg)) == 1, len(del_dia6(pg)))
            ok(L + f'T={T}: sin desborde horizontal y sin errores de página', sin_desborde(pg) and not pg.errs, pg.errs)
            if T == 8:
                # Solo coordenadas de lugares del plan: nada de nombres, ids ni textos.
                cuerpo = del_dia6(pg)[0]; txt = json.dumps(cuerpo)
                ok(L + 'lo que sale del teléfono: solo travelMode y coordenadas', set(cuerpo) == {'origins', 'destinations', 'travelMode'} and cuerpo['travelMode'] == 'WALK'
                   and all(set(w) == {'waypoint'} and set(w['waypoint']) == {'location'} and set(w['waypoint']['location']['latLng']) == {'latitude', 'longitude'} for w in cuerpo['origins'] + cuerpo['destinations']), txt[:300])
                ok(L + 'ningún nombre de lugar ni identificador en la petición', not re.search(r'Montemartini|Navona|Farnesina|osv|lau|Teo|Mia|demo-|p9|p10', txt), txt[:300])
            c.close()
        # ---- 2. respaldo:true → capa 0 y estado D ----
        c, pg = abrir(b, idioma, ancho, modo='respaldo'); preparar_dia6(pg); pg.wait_for_timeout(600)
        t = tramo_p9(pg)
        ok(L + 'respaldo: el tramo sigue en capa 0 («~N min…»)', bool(t) and t.startswith('~'), t)
        ok(L + 'respaldo: sin atribución de rutas (no hay ruta real)', atrib(pg) == '')
        abrir_cajon(pg); e = est(pg); tx = cajon(pg)
        ok(L + f'respaldo: la simulación queda en D ({e})', e == 'D', (e, tx))
        ok(L + 'respaldo: dice que es estimado en línea recta', bool(re.search(r'línea recta|straight', tx, re.I)), tx)
        ok(L + 'respaldo: sin mensajes de error y sin errores de página', not re.search(r'error|failed|falló', js(pg, "document.body.innerText"), re.I) and not pg.errs, pg.errs)
        ok(L + 'respaldo: no insiste (una sola petición del día)', len(del_dia6(pg)) == 1, len(del_dia6(pg)))
        c.close()
        # ---- 3. sin red (la petición falla) ----
        c, pg = abrir(b, idioma, ancho, modo='caida'); preparar_dia6(pg); pg.wait_for_timeout(600)
        t = tramo_p9(pg); abrir_cajon(pg)
        ok(L + 'sin red: capa 0 en el tramo', bool(t) and t.startswith('~'), t)
        ok(L + 'sin red: la simulación en D, sin atribución, sin errores', est(pg) == 'D' and atrib(pg) == '' and not pg.errs and not re.search(r'error|failed|falló', js(pg, "document.body.innerText"), re.I), (est(pg), pg.errs))
        c.context.set_offline(True) if hasattr(c, 'context') else c.set_offline(True)
        js(pg, "() => window.__it27.pintar()"); pg.wait_for_timeout(300)
        ok(L + 'navegador sin conexión: sigue funcionando en capa 0', bool(tramo_p9(pg)) and not pg.errs, pg.errs)
        c.close()
        # ---- 4. demo sin __rutasDemo: no se llama a nada ----
        c, pg = abrir(b, idioma, ancho, flag=False); preparar_dia6(pg); pg.wait_for_timeout(600)
        t = tramo_p9(pg)
        ok(L + 'demo sin sesión: no se llama a la función rutas', len(pg.cuerpos) == 0, len(pg.cuerpos))
        ok(L + 'demo sin sesión: capa 0 como hoy', bool(t) and t.startswith('~') and atrib(pg) == '', t)
        c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} mal')
raise SystemExit(1 if fallas else 0)
