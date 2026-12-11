# Dos cuentas a la vez, por la interfaz, contra un Supabase LOCAL real (Docker, puerto 55421). Cierra el hueco E2E-05 / MU-18 / X22
# de la auditoría del 9-dic-2026: «un cambio hecho por una cuenta aparece en la otra».
# A y B abren la app en dos navegadores independientes; lo que hace uno tiene que verse en el otro SIN recargar (tiempo real),
# seguir ahí al recargar (servidor) y no ser visible para una tercera cuenta C que no es del viaje.
# Requisitos: los mismos de scripts/prueba_contrato_local.py (base local con esquema, semilla y cuentas a@ y b@prueba.local).
# Correr SOLO (ningún otro Playwright a la vez): python3 scripts/prueba_dos_cuentas_ui.py "$PWD"
import json, re, subprocess, sys, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
RAIZ, API, PUERTO = sys.argv[1], 'http://127.0.0.1:55421', 8796
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = 'clave-prueba-123'
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def pide(ruta, cuerpo=None, token=None):
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers={'apikey': ANON, 'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as x: return {'http': x.code, 'cuerpo': x.read().decode()[:200]}
def sesion(email):
    j = pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE}); j['expires_at'] = int(time.time()) + j['expires_in']; return j
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:260])
TXT = 'Prueba dos cuentas'
sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%';")
if 'c@prueba.local' not in sql("select email from auth.users"):
    pide('/auth/v1/signup', {'email': 'c@prueba.local', 'password': CLAVE}); sql("update auth.users set email_confirmed_at = now() where email = 'c@prueba.local'")
srv = subprocess.Popen(['python3', f'{RAIZ}/scripts/servidor_pruebas.py', str(PUERTO), RAIZ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
URL = f'http://127.0.0.1:{PUERTO}/web/'
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = {'A': [], 'B': []}
        def abrir(quien, email):
            ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US')
            ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs[quien].append(str(e)[:160]))
            pg.goto(URL); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", sesion(email))
            pg.goto(URL); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(1500); return ctx, pg
        ca, A = abrir('A', 'a@prueba.local'); cb, B = abrir('B', 'b@prueba.local')
        def aparece(pg, texto, ms=10000):
            t0 = time.time()
            try: pg.wait_for_function("t => document.querySelector('#t-dia').innerText.includes(t)", arg=texto, timeout=ms); return round(time.time() - t0, 1)
            except Exception: return None
        def desaparece(pg, texto, ms=10000):
            t0 = time.time()
            try: pg.wait_for_function("t => !document.querySelector('#t-dia').innerText.includes(t)", arg=texto, timeout=ms); return round(time.time() - t0, 1)
            except Exception: return None
        fila = lambda pg, texto: pg.locator('#t-dia [class*="paso"]').filter(has_text=texto).last
        print('U0 las dos cuentas abren el mismo día')
        dA, dB = A.evaluate("document.querySelector('#dias .on')?.dataset.d"), B.evaluate("document.querySelector('#dias .on')?.dataset.d")
        chk('A y B están en el mismo día del viaje', dA and dA == dB, (dA, dB))
        print('U1 A agrega una actividad compartida')
        A.click('#nuevo-item'); A.fill('#dlg-f input[name=h]', '16:40'); A.fill('#dlg-f input[name=txt]', TXT + ' 1'); A.click('#dlg-f button.prim[value=si]')
        chk('A la ve en su día', aparece(A, TXT + ' 1') is not None)
        t0 = time.time(); n = '0'
        while time.time() - t0 < 10 and n != '1': n = sql(f"select count(*) from public.plan where txt = '{TXT} 1' and borrado is null"); time.sleep(0.3)
        chk('el servidor tiene UNA fila', n == '1', n)
        print('U2 B la ve sin recargar')
        s = aparece(B, TXT + ' 1'); chk(f'B la ve por tiempo real ({s} s)', s is not None, B.inner_text('#t-dia')[:200])
        print('U3 B recarga y sigue ahí')
        B.reload(); B.wait_for_selector('#app:not([hidden])', timeout=20000); chk('tras recargar, B la sigue viendo (viene del servidor)', aparece(B, TXT + ' 1') is not None)
        print('U4 B la edita y A ve el cambio sin recargar')
        fila(B, TXT + ' 1').get_by_text('Edit', exact=True).first.click(); B.fill('#dlg-f input[name=txt]', TXT + ' 1 editada por B'); B.click('#dlg-f button.prim[value=si]')
        s = aparece(A, TXT + ' 1 editada por B'); chk(f'A ve la edición de B por tiempo real ({s} s)', s is not None, A.inner_text('#t-dia')[:200])
        chk('sigue habiendo UNA fila (se editó, no se duplicó)', sql(f"select count(*) from public.plan where txt like '{TXT}%' and borrado is null") == '1')
        print('U5 A la quita y B deja de verla')
        fila(A, TXT + ' 1 editada por B').get_by_text('Edit', exact=True).first.click(); A.click('#dlg-f button.peligro')
        chk('A deja de verla', desaparece(A, TXT) is not None)
        s = desaparece(B, TXT); chk(f'B deja de verla sin recargar ({s} s)', s is not None, B.inner_text('#t-dia')[:200])
        chk('en el servidor queda marcada como borrada, no perdida', sql(f"select count(*) from public.plan where txt like '{TXT}%' and borrado is not null") == '1')
        print('U6 A deshace y B la vuelve a ver')
        A.locator('#toast button').first.click(); s = aparece(B, TXT + ' 1 editada por B'); chk(f'tras «Undo» de A, B la vuelve a ver ({s} s)', s is not None)
        print('U7 una tercera cuenta que no es del viaje')
        tc = sesion('c@prueba.local').get('access_token'); r = pide('/rest/v1/plan?select=id,txt', token=tc)
        chk('C, con sesión válida, no lee ni una actividad', r == [], r)
        r2 = pide('/rest/v1/plan', {'d': int(dA), 'h': '09:00', 'quien': 'ambos', 'txt': TXT + ' intruso'}, token=tc)
        chk('C no puede escribir una actividad', isinstance(r2, dict) and r2.get('http') in (401, 403) and sql(f"select count(*) from public.plan where txt = '{TXT} intruso'") == '0', r2)
        chk('sin errores de JavaScript en A ni en B', not errs['A'] and not errs['B'], errs)
        ca.close(); cb.close(); b.close()
finally:
    srv.terminate(); sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%';")
print(f'{ok} de {ok + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
