# El aviso «Sin señal: mostrando lo guardado» debe quitarse solo cuando el servidor vuelve a contestar, aunque el navegador
# nunca avise «online» (auditoría funcional de ChatGPT, 9-dic-2026: el aviso seguía puesto mientras el asistente contestaba).
# Contra un Supabase LOCAL real (Docker, puerto 55421) con la cuenta de prueba a@prueba.local; mismos requisitos que
# scripts/prueba_dos_cuentas_ui.py. La falla se simula cortando las peticiones al servidor, sin tocar navigator.onLine.
# Correr SOLO: BASE=http://localhost:8767 python3 scripts/prueba_red_vuelve.py "$PWD"
import json, os, re, sys, time, urllib.request
from playwright.sync_api import sync_playwright
RAIZ, API = sys.argv[1], 'http://127.0.0.1:55421'
BASE = os.environ.get('BASE', 'http://localhost:8728')
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = re.search(r"CLAVE = '([^']+)'", open(f'{RAIZ}/scripts/prueba_dos_cuentas_ui.py', encoding='utf-8').read()).group(1)
def sesion(email):
    r = urllib.request.Request(API + '/auth/v1/token?grant_type=password', data=json.dumps({'email': email, 'password': CLAVE}).encode(), headers={'apikey': ANON, 'content-type': 'application/json'})
    j = json.load(urllib.request.urlopen(r)); j['expires_at'] = int(time.time()) + j['expires_in']; return j
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:260])
CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
URL = f'{BASE}/web/'
AVISO = "(() => { const o = document.querySelector('#offline'); return { visto: !!o && !o.hidden, txt: o ? o.textContent : '' }; })()"
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; corte = {'on': False}
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US')
    ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
    ctx.route(re.compile(r'http://127\.0\.0\.1:55421/(rest|auth)/v1/.*'), lambda r: r.abort('internetdisconnected') if corte['on'] else r.continue_())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(URL); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", sesion('a@prueba.local'))
    pg.goto(URL); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1500)
    print('R0 con servidor: sin aviso'); a = pg.evaluate(AVISO)
    chk('al abrir con conexión no hay aviso de «sin señal»', not a['visto'], a)
    def espera_aviso(visible, ms):
        t0 = time.time()
        try: pg.wait_for_function("v => { const o = document.querySelector('#offline'); return !!o && (!o.hidden) === v; }", arg=visible, timeout=ms); return round(time.time() - t0, 1)
        except Exception: return None

    print('R1 el servidor deja de contestar con la app abierta (el navegador sigue «online»)')
    corte['on'] = True; pg.evaluate("window.dispatchEvent(new Event('online'))")  # fuerza una relectura: falla por red
    s = espera_aviso(True, 15000); a = pg.evaluate(AVISO)
    chk(f'aparece el aviso de «sin señal» ({s} s) y navigator.onLine sigue en true', s is not None and pg.evaluate('navigator.onLine') is True, a)
    corte['on'] = False  # vuelve el servidor; a propósito NO se dispara ningún evento
    s = espera_aviso(False, 45000); a = pg.evaluate(AVISO)
    chk(f'el aviso se quita solo al volver el servidor, sin evento del navegador ({s} s; tope 45)', s is not None, a)

    print('R2 la app se abre con el servidor caído y después vuelve')
    corte['on'] = True; pg.goto(URL)
    try: pg.wait_for_selector('#app:not([hidden])', timeout=30000); abierta = True
    except Exception: abierta = False
    chk('abre con la copia guardada en el aparato', abierta, pg.inner_text('body')[:160])
    s = espera_aviso(True, 15000); a = pg.evaluate(AVISO)
    chk(f'y avisa que muestra lo guardado ({s} s)', s is not None, a)
    corte['on'] = False
    s = espera_aviso(False, 45000); a = pg.evaluate(AVISO)
    chk(f'al volver el servidor termina de conectar y quita el aviso solo ({s} s; tope 45)', s is not None, a)
    pg.wait_for_timeout(800)
    chk('sin errores de página', not errs, errs[:3])
    b.close()
print(f'{ok} de {ok + fallas}'); sys.exit(1 if fallas else 0)
