# El buscador de lugares debe dar resultados aunque el servidor de búsqueda falle (9-dic-2026: en producción TODA búsqueda devolvía
# 502 «Nominatim 403» y la app decía «Search isn't available»). Con el servidor caído la búsqueda sale del teléfono a Photon (OpenStreetMap).
# Contra un Supabase LOCAL real (Docker, puerto 55421) con la cuenta de prueba a@prueba.local; mismos requisitos que prueba_red_vuelve.py.
# El servidor de búsqueda se simula caído (502) y Photon responde con una muestra fija; con REAL=1 la consulta a Photon sale de verdad a internet.
# Con ESCRIBE=1 además añade el lugar al plan de la base local y lo quita al terminar.
# Correr SOLO: BASE=http://localhost:8767 python3 scripts/prueba_buscador_respaldo.py "$PWD"
import json, os, re, sys, time, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
RAIZ, API = sys.argv[1], 'http://127.0.0.1:55421'
BASE = os.environ.get('BASE', 'http://localhost:8728'); REAL = os.environ.get('REAL') == '1'; ESCRIBE = os.environ.get('ESCRIBE') == '1'
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = re.search(r"CLAVE = '([^']+)'", open(f'{RAIZ}/scripts/prueba_dos_cuentas_ui.py', encoding='utf-8').read()).group(1)
def sesion(email):
    r = urllib.request.Request(API + '/auth/v1/token?grant_type=password', data=json.dumps({'email': email, 'password': CLAVE}).encode(), headers={'apikey': ANON, 'content-type': 'application/json'})
    j = json.load(urllib.request.urlopen(r)); j['expires_at'] = int(time.time()) + j['expires_in']; return j
def rest(s, metodo, ruta, cuerpo=None):
    r = urllib.request.Request(API + '/rest/v1/' + ruta, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers={'apikey': ANON, 'authorization': 'Bearer ' + s['access_token'], 'content-type': 'application/json', 'prefer': 'return=representation'})
    return json.load(urllib.request.urlopen(r))
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:300])
F = lambda name, key, t, i, lon, lat, **x: {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [lon, lat]}, 'properties': {'name': name, 'osm_key': key, 'osm_type': t, 'osm_id': i, 'countrycode': 'IT', **x}}
MUESTRA = {'features': [F('Montemartini', 'natural', 'N', 1537046245, 11.4736705, 43.4142385, city='Gaiole in Chianti'), F('Centrale Montemartini', 'tourism', 'W', 130039228, 12.478015, 41.8665472, street='Via Ostiense', housenumber='106', city='Rome', postcode='00154'), F('Palazzo Montemartini', 'building', 'W', 1063131455, 12.5001615, 41.9038489, city='Rome')]}
CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
URL = f'{BASE}/web/'; NOMBRE = 'Centrale Montemartini'
LISTA = "[...document.querySelectorAll('#res-hj li')].map(li => li.textContent.trim().replace(/\\s+/g, ' '))"
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; srv = []; pho = []; estado = {'photon': 'ok'}
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US')
    ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
    def servidor(r): srv.append(r.request.url); r.fulfill(status=502, content_type='application/json', body='{"error":"Nominatim 403"}')
    ctx.route(re.compile(r'.*/functions/v1/lugares/.*'), servidor)
    def photon(r):
        pho.append(r.request.url)
        if estado['photon'] == 'caido': return r.abort('internetdisconnected')
        if REAL: return r.continue_()
        r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(MUESTRA))
    ctx.route(re.compile(r'https://photon\.komoot\.io/.*'), photon)
    s = sesion('a@prueba.local')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(URL); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", s)
    pg.goto(URL); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_selector('#q-hj', timeout=15000); pg.wait_for_timeout(1200)
    def busca(q, ms=9000):
        pg.fill('#q-hj', q); pg.dispatch_event('#q-hj', 'input')
        try: pg.wait_for_function("() => { const u = document.querySelector('#res-hj'); return u && !u.hidden && u.children.length > 0; }", timeout=ms)
        except Exception: pass
        pg.wait_for_timeout(500); return pg.evaluate(LISTA)
    print('R1 el servidor de búsqueda responde 502 (como en producción): los resultados llegan por el respaldo')
    t0 = time.time(); r = busca('Montemartini'); dt = round(time.time() - t0, 1)
    chk(f'hay resultados y el primero es «{NOMBRE}» ({dt} s)', bool(r) and r[0].startswith(NOMBRE), r)
    chk('no dice que la búsqueda no está disponible', not any("isn't available" in x for x in r), r)
    chk('dice de dónde salen los lugares (OpenStreetMap)', any('OpenStreetMap' in x for x in r), r)
    chk('se intentó el servidor una vez y Photon una vez', len(srv) == 1 and len(pho) == 1, (len(srv), len(pho)))
    q = urllib.parse.parse_qs(urllib.parse.urlparse(pho[0]).query) if pho else {}
    chk('a Photon solo viaja el texto, el recuadro y el idioma: nada del viaje ni de la persona', set(q) <= {'q', 'limit', 'lang', 'bbox', 'lat', 'lon'} and q.get('q') == ['Montemartini'] and 'authorization' not in json.dumps(q).lower(), pho[:1])
    print('R2 siguiente búsqueda: el servidor caído ya no hace esperar')
    r = busca('Monte'); chk('la segunda búsqueda no vuelve a esperar al servidor y sí trae resultados', len(srv) == 1 and len(pho) == 2 and bool(r), (len(srv), len(pho), r))
    print('R3 abrir un resultado: la ficha sale de lo que ya se trajo, sin otra consulta al servidor')
    r = busca('Montemartini'); n_srv = len(srv)
    pg.locator('#res-hj button[data-res]').first.click(); pg.wait_for_selector('#hoja .hj-panel', timeout=8000); pg.wait_for_timeout(600)
    hoja = pg.evaluate("(() => { const h = document.querySelector('#hoja'); return { t: h.innerText.replace(/\\s+/g, ' ').slice(0, 400), agregar: !!h.querySelector('[data-hj=agregar]'), osm: [...h.querySelectorAll('a')].some(a => /google\\.com\\/maps\\/search\\/\\?api=1&query=41\\.8665472(%2C|,)12\\.478015/.test(a.href)) }; })()")
    chk('la ficha abre con el nombre, sin «no se pudo cargar», y deja agregar al día', NOMBRE in hoja['t'] and "Couldn't load" not in hoja['t'] and hoja['agregar'], hoja)
    chk('no inventa horario, precio ni calificación, y «Abrir en Maps» lleva a las coordenadas del lugar', hoja['osm'] and not re.search(r'★|€€|\d\.\d ?/ ?5', hoja['t']), hoja)
    chk('abrir la ficha no llamó al servidor', len(srv) == n_srv, len(srv) - n_srv)
    if ESCRIBE:
        print('R4 agregar al día: se guarda en el servidor, con coordenadas')
        pg.locator('#hoja [data-hj=agregar]').click(); pg.wait_for_timeout(2500)
        filas = rest(s, 'GET', 'plan?select=id,d,h,txt,lugar,lat,lng,lugar_id,borrado&txt=eq.' + urllib.parse.quote(NOMBRE) + '&borrado=is.null')
        chk('la actividad quedó en la base con sus coordenadas', len(filas) == 1 and abs(float(filas[0]['lat'] or 0) - 41.8665472) < 1e-4 and abs(float(filas[0]['lng'] or 0) - 12.478015) < 1e-4, filas)
        chk('y aparece en el Día sin quedar en cola', pg.evaluate(f"[...document.querySelectorAll('#t-dia .paso')].some(p => p.textContent.includes({json.dumps(NOMBRE)}))") and pg.evaluate("document.querySelector('#pendientes')?.hidden !== false"), '')
        for f in filas: rest(s, 'PATCH', 'plan?id=eq.' + f['id'], {'borrado': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
        pg.wait_for_timeout(800)
    else:
        pg.locator('#hoja .hj-cerrar').click(); pg.wait_for_timeout(300)
    print('R5 si también falla Photon: se avisa y queda la salida de agregar a mano')
    estado['photon'] = 'caido'; r = busca('Colosseo')
    chk('avisa que la búsqueda no está disponible', any("isn't available" in x for x in r), r)
    chk('y deja «Agregar a mano»', any('Add by hand' in x for x in r), r)
    chk('sin errores de página', not errs, errs[:3])
    b.close()
print(f'{ok} de {ok + fallas}'); sys.exit(1 if fallas else 0)
