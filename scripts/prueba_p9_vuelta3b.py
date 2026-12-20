# Road to 9.0 · vuelta 3b (Stays, Trip activity, Cuenta, transversal): pantalla, demo y servidor simulado, es y en, 360 y 390 px.
# Correr: BASE=http://localhost:8834 nice -n 15 python3 scripts/prueba_p9_vuelta3b.py
import os, re, json, sys
from collections import Counter
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8834'); fallas = []; hechas = 0
SOLO = set(sys.argv[1:])
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {str(extra)[:300]}'), flush=True)
    if not c: fallas.append(n)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
REF = 'iocoxsgjfnqkmfogwadz'
SES = {'access_token': 'x.y.z', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': 9999999999, 'refresh_token': 'r', 'user': {'id': 'u-1', 'email': 'teo@prueba.invalid', 'aud': 'authenticated', 'role': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
MIEM = {'email': 'teo@prueba.invalid', 'rol': 'osv', 'nombre': 'Teo', 'user_id': 'u-1', 'creado': '2026-01-01T00:00:00Z'}
BLOQ = re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*')
def quiere(*ks): return not SOLO or any(k in SOLO for k in ks)

# ---------- demo ----------
def abrir(b, idioma, ancho, extra='', alto=844):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='{idioma}'; localStorage['it27d-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(BLOQ, lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo{extra}'); pg.wait_for_selector('#app:not([hidden])', timeout=15000); pg.wait_for_timeout(1200)
    return c, pg, errs
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(350)
def sub(pg, s):
    tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    pg.evaluate("__it27.pintar()"); pg.wait_for_timeout(300)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(450)
def abrir_details(pg): pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); pg.wait_for_timeout(350)
def desborda(pg): return pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1')

ROLES = {'button', 'link', 'textbox', 'combobox', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'searchbox', 'spinbutton', 'slider', 'option'}
VIS = """() => { window.__vis = []; document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=radio],[role=tab],[role=link]').forEach(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (r.width < 1 || r.height < 1 || s.visibility === 'hidden') return; let n = e; while (n) { if (getComputedStyle(n).display === 'none') return; n = n.parentElement; } window.__vis.push(e); }); }"""
def duplicados(c, pg, cdp):
    pg.evaluate(VIS); cdp.send('DOM.getDocument', {'depth': 0})
    h = cdp.send('Runtime.evaluate', {'expression': 'window.__vis'})['result']['objectId']
    res = []
    for pr in cdp.send('Runtime.getProperties', {'objectId': h, 'ownProperties': True})['result']:
        if not pr['name'].isdigit(): continue
        oid = pr['value']['objectId']; n = cdp.send('DOM.describeNode', {'objectId': oid})['node']
        a = cdp.send('Accessibility.getPartialAXTree', {'backendNodeId': n['backendNodeId'], 'fetchRelatives': False})['nodes']
        if not a: continue
        role = a[0].get('role', {}).get('value'); name = a[0].get('name', {}).get('value', '')
        if role in ROLES and name.strip(): res.append((role, name))
    return [(k, v) for k, v in Counter(res).items() if v > 1]

JSCONTR = """() => {
 const parse = c => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
 const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
 const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
 const fondo = e => { const cap = []; for (let x = e; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c.a > 0) { cap.push(c); if (c.a >= 1) break; } } let b = { r: 255, g: 255, b: 255, a: 1 }; for (const c of cap.reverse()) b = over(c, b); return b; };
 const cr = (f, b) => { const L1 = lum(over(f, b)), L2 = lum(b); return (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); };
 const out = [];
 for (const e of document.querySelectorAll('.pin, .pin-n')) { const r = e.getBoundingClientRect(); if (!r.width) continue; out.push(['pin ' + (e.textContent || '').trim(), +cr(parse(getComputedStyle(e).color), fondo(e)).toFixed(2)]); }
 for (const e of document.querySelectorAll('input[placeholder], textarea[placeholder]')) { const r = e.getBoundingClientRect(); if (!r.width) continue; const f = parse(getComputedStyle(e, '::placeholder').color); f.a *= +getComputedStyle(e, '::placeholder').opacity; out.push(['placeholder ' + (e.id || e.name || ''), +cr(f, fondo(e)).toFixed(2)]); }
 return out; }"""

with sync_playwright() as p:
    b = p.chromium.launch()
    # ================= N1, T5: nombres accesibles únicos en cada pantalla =================
    if quiere('N1', 'T5'):
        for idioma, ancho in (('es', 390), ('en', 360)):
            L = f'[{idioma} {ancho}]'
            c, pg, errs = abrir(b, idioma, ancho)
            cdp = c.new_cdp_session(pg); cdp.send('Accessibility.enable'); cdp.send('DOM.enable')
            for t in ('dia', 'falta', 'comer', 'gastos'):
                tab(pg, t); abrir_details(pg); d = duplicados(c, pg, cdp)
                ok(f'{L} T5 pantalla {t}: ningún par de controles con el mismo nombre accesible', not d, d)
            for s in ('stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'):
                sub(pg, s); abrir_details(pg); d = duplicados(c, pg, cdp)
                ok(f'{L} T5 Trip/{s}: ningún par con el mismo nombre', not d, d)
            pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos'); abrir_details(pg); pg.wait_for_timeout(300)
            em = pg.evaluate("[...document.querySelectorAll('[data-cred=emitir]')].filter(b => b.getBoundingClientRect().width > 0).map(b => b.getAttribute('aria-label') || b.innerText)")
            ok(f'{L} N1 los botones de «Conectar» de Cuenta se llaman distinto ({len(em)})', len(em) >= 5 and len(set(em)) == len(em), em)
            ok(f'{L} N1 cada «Conectar» nombra su propia conexión (y no la primera)', len(em) >= 2 and all(x.lower().startswith(('conectar', 'connect', 'secreto nuevo', 'new secret')) for x in em) and len({x.split(':', 1)[-1] for x in em}) == len(em), em)
            d = duplicados(c, pg, cdp); ok(f'{L} T5 Cuenta (todo abierto): ningún par con el mismo nombre', not d, d)
            c.close()
    # ================= N2: escalas del perfil =================
    if quiere('N2'):
        for idioma, ancho in (('es', 390), ('en', 360)):
            L = f'[{idioma} {ancho}]'
            c, pg, errs = abrir(b, idioma, ancho)
            pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos'); abrir_details(pg)
            g = pg.evaluate("[...document.querySelectorAll('#t-cuenta .opciones.escala')].map(g => ({ role: g.getAttribute('role'), nombre: g.getAttribute('aria-label'), n: g.querySelectorAll('[role=radio]').length, marcados: g.querySelectorAll('[aria-checked=true]').length, tab0: g.querySelectorAll('[role=radio][tabindex=\"0\"]').length, etq: [...g.querySelectorAll('[role=radio]')].map(r => r.getAttribute('aria-label')) }))")
            ok(f'{L} N2 hay dos escalas y cada una es un radiogroup con el nombre de su pregunta', len(g) == 2 and all(x['role'] == 'radiogroup' and x['nombre'] and len(x['nombre']) > 8 for x in g), g)
            ok(f'{L} N2 cada escala tiene 5 opciones que dicen su valor y una sola parada de Tab', all(x['n'] == 5 and x['tab0'] == 1 and all(re.search(r'[1-5] (de|of) 5', e or '') for e in x['etq']) for x in g), g)
            ok(f'{L} N2 el nombre de cada opción incluye su pregunta (no hay «3 de 5» repetido entre escalas)', all((x['nombre'] or '') in (e or '') for x in g for e in x['etq']), g)
            pg.focus('#t-cuenta .opciones.escala [role=radio][tabindex="0"]')
            pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(200)
            r1 = pg.evaluate("(() => { const g = document.querySelector('#t-cuenta .opciones.escala'); const a = [...g.querySelectorAll('[role=radio]')]; return { marcado: a.findIndex(x => x.getAttribute('aria-checked') === 'true'), foco: a.indexOf(document.activeElement), valor: g.querySelector('input[type=hidden]').value }; })()")
            ok(f'{L} N2 la flecha derecha mueve el foco y elige (marcado = foco, valor guardado en el campo)', r1['marcado'] == r1['foco'] and r1['marcado'] >= 0 and r1['valor'] == str(r1['marcado'] + 1), r1)
            pg.keyboard.press('End'); pg.wait_for_timeout(150)
            r2 = pg.evaluate("(() => { const a = [...document.querySelector('#t-cuenta .opciones.escala').querySelectorAll('[role=radio]')]; return [a.findIndex(x => x.getAttribute('aria-checked') === 'true'), a.indexOf(document.activeElement), a.filter(x => x.tabIndex === 0).length]; })()")
            ok(f'{L} N2 Fin elige la quinta y deja una sola parada de Tab', r2 == [4, 4, 1], r2)
            ok(f'{L} N2 sin desborde', not desborda(pg))
            c.close()
    # ================= T3, T6: contraste =================
    if quiere('T3', 'T6'):
        for piel in ('memphis', 'olivetti', 'italia'):
            for noche in (False, True):
                c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
                c.add_init_script("localStorage['it27-bienvenida-osv']='1';localStorage['it27-idioma']='es'")
                pg = c.new_page(); pg.route(BLOQ, lambda r: r.abort())
                pg.goto(f'{BASE}/web/?demo&piel={piel}&vista={"noche" if noche else "dia"}'); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(1800)
                res = pg.evaluate(JSCONTR)
                pg.click('#yo'); pg.wait_for_timeout(700); abrir_details(pg)
                res += pg.evaluate(JSCONTR)
                pins = [v for k, v in res if k.startswith('pin')]; phs = [v for k, v in res if k.startswith('placeholder')]
                L = f'[{piel} {"noche" if noche else "día"}]'
                ok(f'{L} T3 hay números de pin medidos y todos pasan 4,5:1', len(pins) >= 2 and min(pins) >= 4.5, sorted(set(pins)))
                ok(f'{L} T6 hay placeholders medidos y todos pasan 4,5:1', len(phs) >= 3 and min(phs) >= 4.5, sorted(set(phs)))
                c.close()
    # ================= T7: zoom 200 % =================
    if quiere('T7'):
        for idioma in ('es', 'en'):
            for ancho in (180, 190, 195):
                L = f'[{idioma} {ancho}]'
                c, pg, errs = abrir(b, idioma, ancho, alto=700)
                mal = []
                for t in ('dia', 'falta', 'comer', 'gastos'):
                    tab(pg, t)
                    if desborda(pg): mal.append(t)
                tab(pg, 'mas')
                if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
                if desborda(pg): mal.append('trip-portada')
                for s in ('stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'):
                    sub(pg, s)
                    if desborda(pg): mal.append('trip:' + s)
                pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos'); pg.wait_for_timeout(300)
                if desborda(pg): mal.append('cuenta')
                abrir_details(pg)
                if desborda(pg): mal.append('cuenta-abierta')
                ok(f'{L} T7 sin desplazamiento horizontal en Día, Pendientes, Comer, Gastos, Trip (portada y secciones) y Cuenta', not mal, mal)
                c.close()
        c, pg, errs = abrir(b, 'es', 320)
        mal = []
        for t in ('dia', 'falta', 'comer', 'gastos'):
            tab(pg, t)
            if desborda(pg): mal.append(t)
        ok('[es 320] T7 a 320 px sigue sin desborde (nada cambia por arriba de 260 px)', not mal, mal)
        reglas = pg.evaluate("[...document.styleSheets].filter(s => /r9_s_vuelta3b/.test(s.href || '')).flatMap(s => [...s.cssRules]).filter(r => r.type === 4).map(r => r.conditionText)")
        # s_vuelta9b (N16): una sola consulta de 340 px (la barra de servidor en el flujo entre 261 y 340 px); todas las demás siguen en 260 px; ninguna alcanza 360 px
        ok('T7 las reglas de desborde viven solo bajo max-width 260 px (más la barra de servidor, N16, bajo 340 px)', reglas and all(('260px' in x) or ('340px' in x) for x in reglas) and sum('340px' in x for x in reglas) == 1, reglas)
        c.close()
    # ================= A5, S6, S7, S8, T8 (demo) =================
    for idioma, ancho in (('es', 360), ('en', 390), ('es', 390), ('en', 360)):
        L = f'[{idioma} {ancho}]'; en = idioma == 'en'
        if quiere('A5'):
            c, pg, errs = abrir(b, idioma, ancho)
            sub(pg, 'actividad')
            filas = [dict(tabla='tareas', fila='t%d' % i, accion='INSERT', quien='osv', t='2026-12-01T%02d:%02d:00Z' % (10 + (120 - i) // 60, (120 - i) % 60), antes=None, despues=dict(id='t%d' % i, txt='Tarea %d' % i)) for i in range(120)]
            pg.evaluate("(f) => __it27.histPrueba(f, 120)", filas); pg.wait_for_timeout(300)
            cuenta = lambda: pg.locator('#bit .r9-h').count()
            ok(f'{L} A5 arranca con 25 filas', cuenta() == 25, cuenta())
            for _ in range(4): pg.click('#hist-mas'); pg.wait_for_timeout(200)
            ok(f'{L} A5 tras 4 «Ver más» se ven las 120 cargadas (las filas 101 a 120 aparecen)', cuenta() == 120, cuenta())
            pg.click('#hist-mas'); pg.wait_for_timeout(300)
            aviso = pg.inner_text('#bit .r9-h-msg') if pg.locator('#bit .r9-h-msg').count() else ''
            ok(f'{L} A5 sin servidor pedir más dice que no hay conexión, y el botón sigue activo', re.search(r'No connection|Sin conexión', aviso) and pg.locator('#hist-mas:not([disabled])').count() == 1 and cuenta() == 120, [aviso, cuenta()])
            pg.click('#hist-mas'); pg.wait_for_timeout(300)
            ok(f'{L} A5 se puede reintentar tantas veces como se quiera', pg.locator('#hist-mas:not([disabled])').count() == 1 and cuenta() == 120)
            c.close()
        if quiere('S6'):
            c, pg, errs = abrir(b, idioma, ancho)
            sub(pg, 'stays')
            pg.evaluate("document.querySelector('#t-mas .acc-hotel button')?.click()"); pg.wait_for_selector('#bh-mano', timeout=5000)
            pg.click('#bh-mano'); pg.wait_for_selector('#fh-a', timeout=5000); pg.wait_for_timeout(300)
            ok(f'{L} S6 el formulario a mano de hotel abre', pg.locator('#fh-a').count() == 1)
            if pg.locator('#fh-a').count():
                vals = {}
                for ciudad in ('Roma', 'Florencia', 'Venecia'):
                    pg.select_option('select[name=ciudad]', ciudad); pg.wait_for_timeout(250)
                    vals[ciudad] = pg.evaluate("[+document.querySelector('#fh-a').value, +document.querySelector('#fh-b').value]")
                ok(f'{L} S6 al cambiar de ciudad las fechas son las de esa base (Roma 3-7, Florencia 7-11, Venecia 13-18)', vals == {'Roma': [3, 7], 'Florencia': [7, 11], 'Venecia': [13, 18]}, vals)
            c.close()
        if quiere('S7'):
            c, pg, errs = abrir(b, idioma, ancho)
            pg.evaluate("""() => { const E = __it27.E; E.pagos.splice(0); E.hoteles.splice(0, E.hoteles.length, { id: 's7', ciudad: 'Florencia', nombre: 'Hotel Lejano', desde: 7, hasta: 9, lat: 44.196, lng: 11.2478 }, { id: 's7b', ciudad: 'Roma', nombre: 'Hotel Cerca', desde: 3, hasta: 5, lat: 41.9028, lng: 12.5000 }); __it27.pintar(); }""")
            sub(pg, 'stays')
            t = pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].map(n => n.innerText).filter(t => /Hotel Lejano/.test(t)).join('|')")
            ok(f'{L} S7 a 47 km de la estación la distancia se da con la advertencia de que queda lejos de la ciudad', re.search(r'(?i)far from the city center|queda lejos del centro', t) and re.search(r'4\d km', t), t)
            t2 = pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].map(n => n.innerText).filter(t => /Hotel Cerca/.test(t)).join('|')")
            ok(f'{L} S7 un hotel cerca de la estación da su distancia sin advertencia', re.search(r'(\d+|\d,\d|\d\.\d) ?(m|km)', t2) and not re.search(r'(?i)far from the city|queda lejos', t2), t2)
            c.close()
        if quiere('S8'):
            c, pg, errs = abrir(b, idioma, ancho)
            sub(pg, 'stays')
            pg.evaluate("document.querySelector('#t-mas .acc-hotel button')?.click()"); pg.wait_for_selector('#bh-a', timeout=5000); pg.wait_for_timeout(500)
            txt = pg.inner_text('#dlg-f')
            if not en:
                ok(f'{L} S8 el día de la semana va en minúscula a mitad de frase («del viernes 7 al martes 11»)', re.search(r'del (lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d', txt) and not re.search(r'(del|al|para|ahí) (Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo)\b', txt), txt[-500:])
            else:
                ok(f'{L} S8 en inglés conserva la forma «Friday, May 7»', re.search(r'(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), ', txt), txt[-400:])
            c.close()
        if quiere('T8'):
            c, pg, errs = abrir(b, idioma, ancho)
            tab(pg, 'dia'); pg.wait_for_timeout(1500)
            pg.evaluate("document.querySelector('#mapa')?.scrollIntoView()"); pg.wait_for_function("!!document.querySelector('#mapa .maplibregl-ctrl-zoom-in')", timeout=15000); pg.wait_for_timeout(300)  # v53 (UX-05): MapLibre se baja al llegar al mapa
            nom = pg.evaluate("document.querySelector('canvas.maplibregl-canvas')?.getAttribute('aria-label')")
            ok(f'{L} T8 la región del mapa se llama «{"Map" if en else "Mapa"}» en el idioma activo', nom == ('Map' if en else 'Mapa'), nom)
            c.close()

    # ================= servidor simulado: T4, T9, C4, C5, A5 con servidor =================
    def servidor(pg, estado):
        def srv(r):
            q = r.request; u = q.url
            if q.method == 'OPTIONS': return r.fulfill(status=204, headers=CORS)
            m = re.search(r'/rest/v1/([a-z_]+)', u)
            if '/rpc/' in u:
                if estado.get('vincular') and 'vincular_miembro' in u: return r.fulfill(status=403, headers=CORS, content_type='application/json', body=json.dumps({'code': '42501', 'message': 'no es miembro'}))
                return r.fulfill(status=200, headers=CORS, content_type='application/json', body='null')
            if m:
                t = m.group(1)
                if t == 'miembros':
                    if estado.get('sinmiembro'): return r.fulfill(status=200, headers=CORS, content_type='application/json', body='null' if 'pgrst.object' in (q.headers.get('accept') or '') else '[]')
                    obj = 'pgrst.object' in (q.headers.get('accept') or '')
                    return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(MIEM if obj else [MIEM]))
                if estado.get('falla') == 'todas' or t in (estado.get('falla') or ()): return r.fulfill(status=500, headers=CORS, content_type='application/json', body='{"message":"boom"}')
                if t == 'bitacora' and estado.get('bitacora'):
                    lim = int(re.search(r'limit=(\d+)', u).group(1)) if re.search(r'limit=(\d+)', u) else 120; filas = estado['bitacora'][:lim]
                    return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(filas))
                return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(estado.get('datos', {}).get(t, [])))
            if '/auth/v1/user' in u: return r.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(SES['user']))
            return r.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
        pg.route('https://*.supabase.co/**', srv)
    def con_servidor(idioma, ancho, estado, ruta='/web/', sesion=True):
        c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
        c.add_init_script(f"localStorage.setItem('it27-idioma','{idioma}');localStorage.setItem('it27-bienvenida-osv','1');" + (f"localStorage.setItem('sb-{REF}-auth-token',{json.dumps(json.dumps(SES))});" if sesion else ''))
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.route(BLOQ, lambda r: r.abort()); servidor(pg, estado)
        cons = []; pg.on('console', lambda m: cons.append(m.text))
        pg.goto(BASE + ruta)
        if sesion:
            try: pg.wait_for_selector('#app:not([hidden])', timeout=20000)
            except Exception: pass
        else: pg.wait_for_selector('#entrar:not([hidden])', timeout=15000)
        pg.wait_for_timeout(2200)
        return c, pg, errs, cons
    VIAJE_TAB = lambda pg, s: (pg.click('#tabs [data-t=mas]'), pg.wait_for_timeout(300), pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"), pg.wait_for_timeout(150), pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]')?.click()"), pg.wait_for_timeout(500))
    if quiere('T4', 'T9'):
        for idioma, ancho in (('es', 360), ('en', 390)):
            L = f'[{idioma} {ancho}]'; en = idioma == 'en'
            est = {'falla': {'viaje', 'hoteles', 'pagos', 'traslados'}}
            c, pg, errs, cons = con_servidor(idioma, ancho, est)
            av = pg.evaluate("document.querySelector('#r9-carga')?.innerText || ''")
            ok(f'{L} T4 con 4 de 20 tablas en 500 sale un aviso que nombra cuáles partes no cargaron', all(re.search(x, av, re.I) for x in (['hotels', 'payments', 'transfers', 'trip dates'] if en else ['hoteles', 'pagos', 'traslados', 'fechas del viaje'])), av)
            ok(f'{L} T4 el aviso trae el botón «{"Retry" if en else "Reintentar"}»', pg.locator('#r9-carga button').count() == 1 and re.search(r'Retry|Reintentar', pg.inner_text('#r9-carga button')))
            sub_ = lambda s: VIAJE_TAB(pg, s)
            sub_('stays'); t = pg.inner_text('#t-mas')
            ok(f'{L} T4 Stays dice que no se pudo cargar, no «Todavía no hay hoteles»', re.search(r"(Couldn't load|No se pudo cargar)[^.]*(hotels|hoteles)", t) and not re.search(r'No hotels yet|Todavía no hay hoteles', t), t[:200])
            tab(pg, 'gastos'); t = pg.inner_text('#t-gastos')
            ok(f'{L} T4 Gastos dice que no se pudo cargar pagos y no «nada que saldar»', re.search(r"(Couldn't load|No se pudo cargar)[^.]*(payments|pagos)", t) and not re.search(r'(?i)nothing to settle|nada que saldar|all even|van parejos', t), t[:200])
            sub_('transport'); t = pg.inner_text('#t-mas')
            ok(f'{L} T4 Traslados dice que no se pudo cargar', re.search(r"Couldn't load|No se pudo cargar", t) and not re.search(r'No transfers yet|Todavía no hay traslados', t), t[:200])
            tab(pg, 'dia'); t = pg.inner_text('#t-dia')
            ok(f'{L} T4 Día no afirma «nada planeado» sin conocer las fechas del viaje', re.search(r"Couldn't load trip dates|No se pudo cargar fechas del viaje", t) and not re.search(r'Nothing planned|nada planeado', t), t[:200])
            tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(300)
            tarj = pg.evaluate("[...document.querySelectorAll('#t-mas .vj-tarjeta')].map(x => x.innerText.replace(/\\n/g, ' '))")
            ok(f'{L} T4 la portada de Trip no dice «0 de 15 noches» ni cifras vacías en las tarjetas que no cargaron', not any(re.search(r'0 (de|of) 15|todavía sin|no hotels|no transfers|sin cambios de ciudad', x, re.I) for x in tarj[:2]) and all(re.search(r"Couldn't load|No se pudo cargar", x) for x in tarj[:2]), tarj)
            ok(f'{L} T4 sin desborde', not desborda(pg))
            # reintento: ahora el servidor contesta bien
            est['falla'] = set(); est['datos'] = {'hoteles': [dict(id='h1', ciudad='Florencia', nombre='Hotel Duomo', desde=7, hasta=9)]}
            pg.click('#r9-carga button'); pg.wait_for_timeout(2500)
            ok(f'{L} T4 «Reintentar» con el servidor bueno quita el aviso', pg.locator('#r9-carga').count() == 0, pg.evaluate("document.querySelector('#r9-carga')?.innerText"))
            VIAJE_TAB(pg, 'stays'); t = pg.inner_text('#t-mas')
            ok(f'{L} T4 tras reintentar aparece el hotel', 'Hotel Duomo' in t, t[:200])
            c.close()
            # con copia previa: se muestra la copia y la hora es la de la copia
            est = {'datos': {'hoteles': [dict(id='h1', ciudad='Florencia', nombre='Hotel Duomo', desde=7, hasta=9)]}}
            c, pg, errs, cons = con_servidor(idioma, ancho, est)
            ok(f'{L} T4 sin fallas no hay aviso', pg.locator('#r9-carga').count() == 0)
            est['falla'] = {'hoteles'}
            pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
            tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()")
            # fuerza otra lectura completa con el servidor ya fallando en hoteles
            pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(3000)
            av = pg.evaluate("document.querySelector('#r9-carga')?.innerText || ''")
            ok(f'{L} T9 con copia previa el aviso dice «no se pudo actualizar» y la hora real de la copia', re.search(r"Couldn't update: hotels|No se pudo actualizar: hoteles", av) and re.search(r'\d{1,2}:\d\d', av), av)
            VIAJE_TAB(pg, 'stays'); t = pg.inner_text('#t-mas')
            ok(f'{L} T9 con copia previa se sigue viendo la copia (el hotel), no un vacío', 'Hotel Duomo' in t and not re.search(r"Couldn't load hotels|No se pudo cargar hoteles", t), t[:200])
            c.close()
            # todo en 500 y sin copia: no dice «mostrando lo guardado a las…»
            c, pg, errs, cons = con_servidor(idioma, ancho, {'falla': 'todas'})
            of = pg.evaluate("document.querySelector('#offline')?.innerText || ''")
            ok(f'{L} T9 con todo en 500 y sin copia el aviso no dice «mostrando lo guardado a las HH:MM»', not re.search(r'\d{1,2}:\d\d', of) and not re.search(r'(?i)showing what was saved|mostrando lo guardado', of), of)
            ok(f'{L} T9 y en cambio dice que aún no hay nada guardado', re.search(r'nothing saved|nada guardado', of), of)
            c.close()
    if quiere('C4', 'C5'):
        for idioma, ancho in (('es', 360), ('en', 390)):
            L = f'[{idioma} {ancho}]'; en = idioma == 'en'
            c, pg, errs, cons = con_servidor(idioma, ancho, {}, ruta='/web/?error=server_error&error_description=Unable+to+exchange+external+code', sesion=False)
            m = pg.inner_text('#m-entrar')
            ok(f'{L} C4 error desconocido de Google: mensaje general con acción, sin texto crudo', not re.search(r'Unable|exchange|external|server_error', m) and re.search(r'código por correo|code by email', m), m)
            ok(f'{L} C4 el texto crudo va a la consola', any('Unable to exchange external code' in x for x in cons), cons[-3:])
            c.close()
            c, pg, errs, cons = con_servidor(idioma, ancho, {'vincular': True})
            m = pg.inner_text('#m-entrar') if pg.locator('#entrar:not([hidden])').count() else ''
            ok(f'{L} C5 cuenta no admitida: dice el correo, qué hacer y a quién pedir acceso', 'teo@prueba.invalid' in m and re.search(r'(Ask the person who organizes|Pide a quien organiza)', m), m)
            ok(f'{L} C5 sin nombres reales', not re.search('|'.join(['Os' + 'valdo', 'La' + 'ura', 'La' + 'u' + r'\b']), m))
            c.close()
    if quiere('A5'):
        c, pg, errs, cons = con_servidor('es', 390, {'bitacora': [dict(tabla='tareas', fila='x%d' % i, accion='INSERT', quien='osv', t='2026-12-01T%02d:%02d:00Z' % (10 + (240 - i) // 60, (240 - i) % 60), antes=None, despues=dict(id='x%d' % i, txt='Tarea %d' % i)) for i in range(240)]})
        VIAJE_TAB(pg, 'actividad'); pg.wait_for_timeout(1200)
        cuenta = lambda: pg.locator('#bit .r9-h').count()
        ok('[servidor] A5 arranca con 25 y pide más al servidor cuando se acaba lo cargado', cuenta() == 25, cuenta())
        for _ in range(4): pg.click('#hist-mas'); pg.wait_for_timeout(250)
        ok('[servidor] A5 tras 4 «Ver más» se ven las 120 cargadas y el botón sigue activo', cuenta() == 120 and pg.locator('#hist-mas:not([disabled])').count() == 1, cuenta())
        pg.click('#hist-mas'); pg.wait_for_timeout(1200)
        ok('[servidor] A5 el siguiente pide 120 más al servidor y los muestra', cuenta() > 120, cuenta())
        pg.context.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))")
        for _ in range(4): 
            if pg.locator('#hist-mas:not([disabled])').count(): pg.click('#hist-mas'); pg.wait_for_timeout(250)
        ok('[servidor] A5 sin señal el botón nunca queda desactivado para siempre', pg.locator('#hist-mas:not([disabled])').count() == 1 or pg.locator('#hist-mas').count() == 0, pg.locator('#hist-mas').count())
        c.close()
    b.close()
print(f'\n{hechas - len(fallas)} pasan, {len(fallas)} fallan, de {hechas} comprobaciones')
sys.exit(1 if fallas else 0)
