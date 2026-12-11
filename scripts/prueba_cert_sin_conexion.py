# Certificación ola 3 · SIN CONEXIÓN con el service worker ACTIVO (no bloqueado).
# Parte A (demo): abre la app, espera a que el service worker controle la página y a que su caché esté llena, corta la red
#   (context.set_offline) y comprueba: recarga completa, los 16 días pintan su plan, las cinco pestañas, una ficha, crear sin red
#   (cola visible), y al volver la red la cola se vacía sin duplicar.
# Parte B (base local, cuenta real a@prueba.local): lo esencial otra vez (recarga sin red, recorrer días, escribir y sincronizar).
#   Como con el service worker activo context.route no intercepta config.js, la parte B sirve una COPIA temporal de web/ con su propio config.js.
# No arregla nada: un defecto se reporta con ✗ y se documenta en ENTREGA.md.
# Correr (solo, un navegador a la vez): nice -n 15 python3 scripts/prueba_cert_sin_conexion.py "$PWD"
#   Variables: BASE (demo, por omisión http://localhost:8775), PUERTO_LOCAL (8797), SIN_LOCAL=1 para saltar la parte B.
import json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, urllib.error
CACHE_SW = __import__('re').search(r"it27-v\d+", open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'web', 'sw.js'), encoding='utf-8').read()).group(0)  # la versión de caché se lee de web/sw.js: la prueba no se queda atrás cuando sube
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
BASE = os.environ.get('BASE', 'http://localhost:8775')
API, PUERTO = 'http://127.0.0.1:55421', int(os.environ.get('PUERTO_LOCAL', '8797'))
EVID = os.path.join(RAIZ, 'evidencia_cert'); os.makedirs(EVID, exist_ok=True)
ok = fallas = 0; HALLAZGOS = []
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; HALLAZGOS.append(n); print('  ✗', n, '|', str(extra)[:300])
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
INIT = "localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';"
def espera_sw(pg):
    pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller", timeout=30000)
    pg.wait_for_function("caches.open('" + CACHE_SW + "').then(c => c.keys()).then(k => k.length > 40)", timeout=30000)  # el cascarón completo ya está en caché
def cola(pg): return pg.evaluate("document.querySelector('#pendientes') && !document.querySelector('#pendientes').hidden ? document.querySelector('#pendientes').textContent.trim() : ''")
def visibles(pg, txt): return pg.evaluate("t => [...document.querySelectorAll('#dia .hj-nombre')].filter(e => e.textContent.includes(t)).length", txt)

def recorrer(pg, etiqueta, plan_de_dia, errs):
    dias = pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].map(b => +b.dataset.d)")
    chk(f'{etiqueta}: hay {len(dias)} días en la tira (esperados 16 en demo)', len(dias) > 0 and (len(dias) == 16 or 'local' in etiqueta), dias)
    malos = []
    for d in dias:
        pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(250)
        on = pg.evaluate("+document.querySelector('#dias .on')?.dataset.d")
        cab = pg.inner_text('#cab-dia')
        esperados = plan_de_dia(d)
        pintados = pg.evaluate("document.querySelectorAll('#dia .hj-nombre, #dia .tras-fila, #dia .tras-hilo').length")
        vacio = pg.evaluate("document.querySelectorAll('#dia .vacio').length")
        if on != d or not cab.strip() or (esperados and pintados < esperados) or (not esperados and not vacio and not pintados): malos.append((d, on, esperados, pintados, vacio, cab[:30]))
    chk(f'{etiqueta}: cada uno de los {len(dias)} días se selecciona, pinta su cabecera y TODAS sus actividades del servidor/copia', not malos, malos)
    chk(f'{etiqueta}: sin errores de JavaScript al recorrer los días', not errs, errs[:3])

def pestanas(pg, etiqueta, errs):
    malos = []
    for t in ['dia', 'falta', 'comer', 'gastos', 'mas']:
        pg.click(f'#tabs [data-t="{t}"]'); pg.wait_for_timeout(500)
        vis = pg.evaluate("t => { const s = document.querySelector('#t-' + t); return !!s && !s.hidden && s.innerText.trim().length > 20; }", t)
        if not vis: malos.append(t)
    chk(f'{etiqueta}: las cinco pestañas abren y muestran contenido sin red', not malos, malos)
    pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch()
    # ───────────────────────── Parte A · demo ─────────────────────────
    print('A · demo con service worker activo')
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-US')  # service_workers por omisión = 'allow'
    ctx.add_init_script(INIT)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=30000)
    try: espera_sw(pg); sw = True
    except Exception as e: sw = False
    chk('A0 el service worker controla la página y su caché está llena', sw, pg.evaluate("[!!navigator.serviceWorker.controller]"))
    datos = pg.evaluate("window.__it27.E.plan.filter(x => !x.borrado).map(x => x.d)")
    plan_de_dia = lambda d: datos.count(d)
    ctx.set_offline(True)
    print('A1 recarga completa sin red')
    pg.reload(); abierta = True
    try: pg.wait_for_selector('#app:not([hidden])', timeout=30000)
    except Exception: abierta = False
    chk('A1 la recarga sin red abre la app (no la página de error del navegador)', abierta, pg.inner_text('body')[:150])
    pg.wait_for_timeout(1500)
    chk('A1 sigue controlada por el service worker tras recargar', pg.evaluate("!!navigator.serviceWorker.controller"))
    chk('A1 muestra el aviso de «sin conexión»', pg.evaluate("!document.querySelector('#offline').hidden"))
    chk('A1 muestra el título y la cuenta del viaje (#sub)', len(pg.inner_text('#sub').strip()) > 0, pg.inner_text('#sub'))
    chk('A1 el día de hoy del plan se pinta con sus actividades', pg.evaluate("document.querySelectorAll('#dia .hj-nombre').length") > 0 or pg.evaluate("document.querySelectorAll('#dia .vacio').length") > 0)
    pg.screenshot(path=f'{EVID}/sin_conexion_1_recarga_demo.png')
    datos = pg.evaluate("window.__it27.E.plan.filter(x => !x.borrado).map(x => x.d)"); plan_de_dia = lambda d: datos.count(d)
    print('A2 recorrer los 16 días sin red'); errs.clear(); recorrer(pg, 'A2 demo', plan_de_dia, errs)
    print('A3 las cinco pestañas sin red'); errs.clear(); pestanas(pg, 'A3 demo', errs)
    chk('A3 sin errores de JavaScript en las pestañas', not errs, errs[:3])
    print('A4 ficha de lugar sin red')
    pg.click('#dias [data-d="3"]'); pg.wait_for_timeout(300)
    try:
        pid = pg.evaluate("(window.__it27.E.plan.find(x => !x.borrado && x.d === 3 && x.lugar_id) || {}).id")
        pg.click(f'#dia [data-ficha="{pid}"]' if pid else '#dia [data-ficha]', timeout=8000); pg.wait_for_timeout(1200)
        hoja = pg.evaluate("(() => { const h = document.querySelector('#hoja'); return h ? h.innerText.length : 0; })()")
        chk('A4 la ficha abre con contenido sin red', hoja > 20, hoja)
        pg.screenshot(path=f'{EVID}/sin_conexion_2_ficha_demo.png')
        pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(500)
        chk('A4 la ficha se cierra', pg.evaluate("!document.querySelector('#hoja') || !document.querySelector('#hoja').innerText.trim()"))
    except Exception as e: chk('A4 la ficha abre sin red', False, str(e)[:160])
    print('A5 crear actividades sin red')
    for i, h in ((1, '16:40'), (2, '17:10')):
        pg.click('#nuevo-item'); pg.fill('#dlg-f input[name=h]', h); pg.fill('#dlg-f input[name=txt]', f'Cert sin red {i}'); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(900)
    chk('A5 las dos actividades se ven en el día sin red', visibles(pg, 'Cert sin red 1') == 1 and visibles(pg, 'Cert sin red 2') == 1, (visibles(pg, 'Cert sin red 1'), visibles(pg, 'Cert sin red 2')))
    chk('A5 el indicador de la cola dice 2 pendientes', '2' in cola(pg), cola(pg))
    pg.screenshot(path=f'{EVID}/sin_conexion_3_cola_demo.png')
    enq = pg.evaluate("window.__it27.E.plan.filter(x => x.txt.startsWith('Cert sin red')).length")
    chk('A5 el estado local tiene exactamente 2 filas nuevas (no se duplican al escribir)', enq == 2, enq)
    print('A6 vuelve la red')
    ctx.set_offline(False); pg.evaluate("window.dispatchEvent(new Event('online'))")
    t0 = time.time()
    try: pg.wait_for_function("document.querySelector('#pendientes').hidden", timeout=30000); vacia = True
    except Exception: vacia = False
    chk(f'A6 la cola se vacía al volver la red ({round(time.time() - t0, 1)} s)', vacia, cola(pg))
    pg.wait_for_timeout(1500)
    chk('A6 cada actividad queda UNA sola vez (estado)', pg.evaluate("window.__it27.E.plan.filter(x => x.txt === 'Cert sin red 1').length") == 1 and pg.evaluate("window.__it27.E.plan.filter(x => x.txt === 'Cert sin red 2').length") == 1)
    chk('A6 cada actividad se ve UNA sola vez (pantalla)', visibles(pg, 'Cert sin red 1') == 1 and visibles(pg, 'Cert sin red 2') == 1, (visibles(pg, 'Cert sin red 1'), visibles(pg, 'Cert sin red 2')))
    chk('A6 el aviso «sin conexión» desaparece', pg.evaluate("document.querySelector('#offline').hidden"))
    pg.wait_for_timeout(6000)
    chk('A6 a los 6 s más sigue sin duplicarse', pg.evaluate("window.__it27.E.plan.filter(x => x.txt.startsWith('Cert sin red')).length") == 2)
    idb = pg.evaluate("""new Promise(r => { const q = indexedDB.open('it27-outbox-demo'); q.onerror = () => r(-1); q.onsuccess = () => { const db = q.result; const nombres = [...db.objectStoreNames]; if (!nombres.length) return r(0); let n = 0, falta = nombres.length; nombres.forEach(s => { const c = db.transaction(s).objectStore(s).count(); c.onsuccess = () => { n += c.result; if (!--falta) r(n); }; }); }; })""")
    chk('A6 la cola persistente (IndexedDB) quedó vacía', idb == 0, idb)
    chk('A sin errores de JavaScript en toda la parte A', not errs, errs[:3])
    ctx.close()

    # ───────────────────────── Parte B · base local ─────────────────────────
    if os.environ.get('SIN_LOCAL') != '1':
        print('B · base local con cuenta real y service worker activo')
        ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
        CLAVE = 'clave-prueba-123'
        def pide(ruta, cuerpo):
            r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode(), headers={'apikey': ANON, 'content-type': 'application/json'}); return json.load(urllib.request.urlopen(r))
        TXT = 'Cert sin red local'
        sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%';")
        tmp = tempfile.mkdtemp(prefix='cert_sc_'); shutil.copytree(f'{RAIZ}/web', f'{tmp}/web')
        # En producción el service worker no guarda las lecturas de supabase.co; la API local (127.0.0.1) no termina así y sin red el SW le contestaría desde su caché
        # (la app lo toma como «el servidor contestó» y apaga el aviso, a veces). La copia temporal excluye también la API local, como hace el SW con supabase.co.
        sw_tmp = open(f'{tmp}/web/sw.js', encoding='utf-8').read(); assert "u.hostname.endsWith('supabase.co')" in sw_tmp
        open(f'{tmp}/web/sw.js', 'w', encoding='utf-8').write(sw_tmp.replace("u.hostname.endsWith('supabase.co')", "u.hostname.endsWith('supabase.co') || u.origin === 'http://127.0.0.1:55421'"))
        open(f'{tmp}/web/config.js', 'w').write(f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n")
        if os.path.isdir(f'{RAIZ}/datos'): shutil.copytree(f'{RAIZ}/datos', f'{tmp}/datos')
        srv = subprocess.Popen(['python3', f'{RAIZ}/scripts/servidor_pruebas.py', str(PUERTO), tmp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        try:
            URL = f'http://127.0.0.1:{PUERTO}/web/'
            j = pide('/auth/v1/token?grant_type=password', {'email': 'a@prueba.local', 'password': CLAVE}); j['expires_at'] = int(time.time()) + j['expires_in']
            ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-US')
            pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            pg.goto(URL); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", j)
            pg.goto(URL); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2000)
            try: espera_sw(pg); sw = True
            except Exception: sw = False
            chk('B0 con cuenta real el service worker controla y su caché está llena', sw)
            filas_serv = sql("select d from public.plan where borrado is null")
            datos = [int(x) for x in filas_serv.split()] if filas_serv else []
            plan_de_dia = lambda d: datos.count(d)
            ctx.set_offline(True); pg.reload(); abierta = True
            try: pg.wait_for_selector('#app:not([hidden])', timeout=30000)
            except Exception: abierta = False
            chk('B1 con cuenta real, la recarga sin red abre la app con la copia guardada', abierta, pg.inner_text('body')[:150])
            pg.wait_for_timeout(2500)
            chk('B1 sigue en sesión (no pide iniciar sesión)', pg.evaluate("document.querySelector('#entrar').hidden"))
            chk('B1 avisa que muestra lo guardado', pg.evaluate("!document.querySelector('#offline').hidden"), pg.evaluate("[navigator.onLine, document.querySelector('#offline').hidden, document.querySelector('#offline').textContent, document.querySelector('#sub')?.textContent]"))
            pg.screenshot(path=f'{EVID}/sin_conexion_4_recarga_local.png')
            errs.clear(); recorrer(pg, 'B2 local', plan_de_dia, errs)
            errs.clear(); pestanas(pg, 'B3 local', errs)
            dia = pg.evaluate("+document.querySelector('#dias [data-d]').dataset.d"); pg.click(f'#dias [data-d="{dia}"]'); pg.wait_for_timeout(400)
            pg.click('#nuevo-item'); pg.fill('#dlg-f input[name=h]', '16:40'); pg.fill('#dlg-f input[name=txt]', TXT + ' 1'); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(1000)
            chk('B4 la actividad escrita sin red se ve en el día', visibles(pg, TXT + ' 1') == 1, visibles(pg, TXT + ' 1'))
            chk('B4 queda en la cola (1 pendiente) y el servidor aún no la tiene', '1' in cola(pg) and sql(f"select count(*) from public.plan where txt = '{TXT} 1'") == '0', (cola(pg), sql(f"select count(*) from public.plan where txt = '{TXT} 1'")))
            pg.screenshot(path=f'{EVID}/sin_conexion_5_cola_local.png')
            ctx.set_offline(False); pg.evaluate("window.dispatchEvent(new Event('online'))")
            try: pg.wait_for_function("document.querySelector('#pendientes').hidden", timeout=40000); vacia = True
            except Exception: vacia = False
            chk('B5 al volver la red la cola se vacía', vacia, cola(pg))
            t0 = time.time(); n = '0'
            while time.time() - t0 < 15 and n != '1': n = sql(f"select count(*) from public.plan where txt = '{TXT} 1' and borrado is null"); time.sleep(0.5)
            chk('B5 el servidor tiene EXACTAMENTE una fila', n == '1', n)
            pg.wait_for_timeout(5000)
            chk('B5 tras 5 s más sigue exactamente una fila en el servidor', sql(f"select count(*) from public.plan where txt like '{TXT}%' and borrado is null") == '1')
            chk('B5 se ve una sola vez en pantalla', visibles(pg, TXT + ' 1') == 1, visibles(pg, TXT + ' 1'))
            pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2500)
            pg.click(f'#dias [data-d="{dia}"]'); pg.wait_for_timeout(500)
            chk('B5 recargado con red sigue siendo una sola', visibles(pg, TXT + ' 1') == 1, visibles(pg, TXT + ' 1'))
            chk('B sin errores de JavaScript', not errs, errs[:3])
            ctx.close()
        finally:
            srv.terminate(); sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%';"); shutil.rmtree(tmp, ignore_errors=True)
    b.close()
print(f'{ok} pasan, {fallas} fallan de {ok + fallas}')
for h in HALLAZGOS: print('  HALLAZGO:', h)
sys.exit(1 if fallas else 0)
