# Certificación ola 3 · PRIMER USO de la segunda cuenta (base local: Supabase en Docker, API 55421). Requiere las cuentas a@, b@ y c@prueba.local
# (mismos requisitos que scripts/prueba_dos_cuentas_ui.py). b@ es la segunda viajera («lau»); c@ es una cuenta ajena al viaje.
# Recorrido: la segunda cuenta abre la app con el navegador VACÍO (sin las llaves locales de bienvenida): qué ve, que ve el MISMO plan que la
# primera, que su rol es el de acompañante, que los acuerdos le aparecen como pendientes y puede aceptarlos, qué paneles ve, y que una
# tercera cuenta ajena no ve nada. Capturas a 390 px en evidencia_cert/.
# Deja la base como estaba: guarda y restaura el estado de los acuerdos, y borra la credencial de prueba que crea.
# Correr solo: nice -n 15 python3 scripts/prueba_cert_primer_uso.py "$PWD"       (PUERTO_LOCAL=8798)
import json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
API, PUERTO = 'http://127.0.0.1:55421', int(os.environ.get('PUERTO_LOCAL', '8798'))
EVID = os.path.join(RAIZ, 'evidencia_cert'); os.makedirs(EVID, exist_ok=True)
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = 'clave-prueba-123'
ok = fallas = 0; HALLAZGOS = []
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; HALLAZGOS.append(n); print('  ✗', n, '|', str(extra)[:320])
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def pide(ruta, cuerpo=None, token=None, metodo=None):
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, method=metodo, headers={'apikey': ANON, 'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as x: return {'http': x.code, 'cuerpo': x.read().decode()[:200]}
    except Exception as e: return {'error': str(e)[:100]}
def sesion(email):
    j = pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE}); j['expires_at'] = int(time.time()) + j['expires_in']; return j
if 'c@prueba.local' not in sql("select email from auth.users"):
    pide('/auth/v1/signup', {'email': 'c@prueba.local', 'password': CLAVE}); sql("update auth.users set email_confirmed_at = now() where email = 'c@prueba.local'")
# osv y lau de «acuerdos» los deriva un disparador de la tabla «aprobaciones»: se guarda esa tabla y se deja a la segunda cuenta sin aprobaciones
ESTADO_AC = sql("select objeto_id || '|' || rol || '|' || ronda || '|' || creado from public.aprobaciones where objeto = 'acuerdo' order by objeto_id, rol").split('\n')
ESTADO_AC = [x for x in ESTADO_AC if x]
# la primera cuenta ya aceptó: base_local.sh deja la base sin firmas, así que se le pone su sí a cada acuerdo (se restaura al final)
sql("insert into public.aprobaciones (objeto, objeto_id, rol, ronda) select 'acuerdo', id, 'osv', version from public.acuerdos on conflict do nothing")
sql("delete from public.aprobaciones where objeto = 'acuerdo' and rol = 'lau'; update public.acuerdos set texto = texto")  # estado de «primer uso»: la primera cuenta ya aceptó, la segunda no
SEMBRADO = [(4, '09:00', 'ambos'), (5, '10:30', 'osv'), (6, '12:00', 'lau')]
for d, h, q in SEMBRADO: sql(f"insert into public.plan (d, h, quien, txt) values ({d}, '{h}', '{q}', 'Cert primer uso semilla {d}')")
N_AC = int(sql("select count(*) from public.acuerdos"))
tmp = tempfile.mkdtemp(prefix='cert_pu_'); shutil.copytree(f'{RAIZ}/web', f'{tmp}/web')
open(f'{tmp}/web/config.js', 'w').write(f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n")
srv = subprocess.Popen(['python3', f'{RAIZ}/scripts/servidor_pruebas.py', str(PUERTO), tmp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = f'http://127.0.0.1:{PUERTO}/web/'
TXT_CRED = 'cert primer uso'
def abrir(b, email, claves_de_bienvenida=False, esperar_app=True):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US'); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(URL); pg.evaluate("([s, bien]) => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); if (bien) { localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); } }", [sesion(email), claves_de_bienvenida])
    pg.goto(URL)
    if esperar_app: pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2500)
    return ctx, pg, errs
def por_dia(pg):
    dias = pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].map(b => +b.dataset.d)"); r = {}
    for d in dias:
        pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(250)
        r[d] = sorted(pg.evaluate("[...document.querySelectorAll('#dia .hj-nombre')].map(e => e.textContent.trim())"))
    return r
SUBS = ['stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad']
def viaje_inicio(pg):
    # v47: la pestaña «Viaje» (data-t=mas) abre tarjetas; si quedó dentro de una pantalla, «Viaje» arriba vuelve a las tarjetas
    pg.click('#tabs [data-t="mas"]'); pg.wait_for_timeout(400)
    if pg.evaluate("!!document.querySelector('#t-mas [data-volver]')"): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(400)
def viaje_sub(pg, sub):
    viaje_inicio(pg); pg.click(f'#t-mas [data-sub="{sub}"]'); pg.wait_for_timeout(500)
def cuenta_texto(pg):
    pg.click('#yo'); pg.wait_for_timeout(500); pg.evaluate("document.querySelectorAll('#t-cuenta details').forEach(d => d.open = true)"); pg.wait_for_timeout(500); return pg.inner_text('body')
def todas_las_pestanas(pg):
    t = {}
    for k in ['dia', 'falta', 'comer', 'gastos']:
        pg.click(f'#tabs [data-t="{k}"]'); pg.wait_for_timeout(500); t[k] = pg.inner_text('body')
    viaje_inicio(pg); t['mas'] = pg.inner_text('body')
    # lo que antes estaba todo en «Más» ahora está repartido: cada pantalla de Viaje y la cuenta cuentan como parte de la revisión
    for sub in SUBS: viaje_sub(pg, sub); t['mas:' + sub] = pg.inner_text('body')
    t['cuenta'] = cuenta_texto(pg)
    return t
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    # ───────── B entra por primera vez ─────────
    print('P1 la segunda cuenta entra por primera vez (navegador vacío)')
    cB, B, errB = abrir(b, 'b@prueba.local')
    llaves = B.evaluate("Object.keys(localStorage).filter(k => k.startsWith('it27-bienvenida'))")
    cab = B.inner_text('#cab-dia')
    chk('P1 entra sin pedir inicio de sesión de nuevo y sin pantalla de error', B.evaluate("document.querySelector('#entrar').hidden && !document.querySelector('#app').hidden"))
    chk('P1 ve la tarjeta de bienvenida (primera vez) con el nombre de su acompañante', B.locator('.bienv-card').count() == 1 and 'Ana' in B.inner_text('.bienv-card'), B.inner_text('#cab-dia')[:200])
    chk('P1 la bienvenida se marca como vista para no repetirse (llave local de su rol)', 'it27-bienvenida-lau' in llaves, llaves)
    # v47: el avatar de la cabecera muestra solo la inicial; el nombre completo va en la tarjeta de bienvenida y en el nombre accesible del avatar
    # m_seguridad_cuenta B04.9: #yo ahora es un botón con la inicial y el texto visible «Account», no solo la inicial
    chk('P1 el saludo usa su nombre (Beto) y la cuenta de días', 'Hi, Beto' in B.inner_text('.bienv-card') and B.inner_text('#yo').split()[0] == 'B' and 'Account' in B.inner_text('#yo') and 'Beto' in (B.get_attribute('#yo', 'aria-label') or '') and 'GO' in B.inner_text('#sub').upper(), (B.inner_text('.bienv-card')[:80], B.inner_text('#yo'), B.get_attribute('#yo', 'aria-label'), B.inner_text('#sub')))
    B.screenshot(path=f'{EVID}/primer_uso_1_bienvenida.png')
    B.reload(); B.wait_for_selector('#app:not([hidden])', timeout=30000); B.wait_for_timeout(2000)
    chk('P1 al recargar la bienvenida ya no vuelve a salir', B.locator('.bienv-card').count() == 0)
    # ───────── mismo plan ─────────
    print('P2 ve el plan compartido, igual que la primera cuenta')
    cA, A, errA = abrir(b, 'a@prueba.local', claves_de_bienvenida=True)
    pB, pA = por_dia(B), por_dia(A)
    n_serv = int(sql("select count(*) from public.plan where borrado is null"))
    n_vis = sum(len(v) for v in pB.values())
    comp = {d: (pA[d], pB[d]) for d in pA if pA[d] != pB.get(d)}
    chk(f'P2 los {len(pB)} días de B pintan las mismas actividades que los de A (A: {sum(len(v) for v in pA.values())}, B: {n_vis}, filas en el servidor: {n_serv})', not comp and n_vis > 0, comp)
    tb = pide('/rest/v1/plan?select=id&borrado=is.null', token=sesion('b@prueba.local')['access_token'])
    chk('P2 por la API, B lee todas las filas vivas del plan (las mismas que hay en el servidor)', isinstance(tb, list) and len(tb) == n_serv, (len(tb) if isinstance(tb, list) else tb, n_serv))
    B.click('#dias [data-d="3"]'); B.wait_for_timeout(300); B.screenshot(path=f'{EVID}/primer_uso_2_plan.png')
    # ───────── rol ─────────
    print('P3 su rol es el de acompañante')
    m = pide('/rest/v1/miembros?select=email,rol,nombre', token=sesion('b@prueba.local')['access_token'])
    yo_b = [x for x in m if x['email'] == 'b@prueba.local'] if isinstance(m, list) else []
    chk('P3 el servidor la reconoce como miembro con el rol de acompañante (lau) y su nombre', len(yo_b) == 1 and yo_b[0]['rol'] == 'lau' and yo_b[0]['nombre'] == 'Beto', m)
    B.click('#dias [data-d="3"]'); B.wait_for_timeout(300)
    chk('P3 el tono para ella: ningún aviso en rojo (la regla de tono del rol lau)', B.evaluate("document.querySelectorAll('#cab-dia .aviso.rojo, #t-falta .rojo').length") == 0)
    B.click('#nuevo-item'); B.fill('#dlg-f input[name=h]', '09:10'); B.fill('#dlg-f input[name=txt]', 'Cert primer uso B'); B.click('#dlg-f button.prim[value=si]'); B.wait_for_timeout(1500)
    fila = sql("select quien || '|' || coalesce(editado_por, '') from public.plan where txt = 'Cert primer uso B' and borrado is null")
    chk('P3 lo que ella agrega queda como compartido (ambos) en el servidor', fila.startswith('ambos'), fila)
    sql("set session_replication_role = replica; delete from public.plan where txt = 'Cert primer uso B'")
    # ───────── acuerdos ─────────
    print('P4 los acuerdos le aparecen pendientes y los puede aceptar')
    B.reload(); B.wait_for_selector('#app:not([hidden])', timeout=30000); B.wait_for_timeout(2000)
    viaje_inicio(B)
    # v47: ya no hay un resumen «N waiting for you»; el avance de cada quien vive en la tarjeta Together («Beto 0/N») y, dentro de Juntos, en «Accepted: ... Beto 0 of N»
    res = B.evaluate("document.querySelector('#t-mas [data-sub=juntos]')?.innerText.replace(/\\s+/g, ' ')")
    # H2 (vuelta 2c): la tarjeta da una cifra por los dos; el avance de cada quien vive dentro de Juntos (siguiente comprobación)
    chk(f'P4 la tarjeta Together dice «0 of {N_AC}» aceptados por los dos', res and f'0 of {N_AC}' in res, res)
    B.click('#t-mas [data-sub="juntos"]'); B.wait_for_timeout(500)
    res = B.evaluate("document.querySelector('#t-mas .vj-avance')?.innerText.replace(/\\s+/g, ' ')")
    chk(f'P4 la pantalla Juntos dice «Beto 0 of {N_AC}»', res and f'Beto 0 of {N_AC}' in res, res)
    chk(f'P4 cada acuerdo ofrece «I agree» ({N_AC} botones)', B.locator('#t-mas button[data-ac]').count() == N_AC and all('agree' in t.lower() for t in B.locator('#t-mas button[data-ac]').all_inner_texts()), B.locator('#t-mas button[data-ac]').all_inner_texts())
    chk('P4 cada acuerdo dice que ella está «pending» y Ana ya dijo que sí', B.evaluate("[...document.querySelectorAll('#t-mas [data-ac]')].every(b => /Beto pending/.test(b.parentElement.innerText) && /Ana yes/.test(b.parentElement.innerText))"), B.inner_text('#t-mas')[:600])
    B.screenshot(path=f'{EVID}/primer_uso_3_acuerdos_pendientes.png')
    for i in range(N_AC):
        B.locator('#t-mas button[data-ac]', has_text='I agree').first.click(); B.wait_for_timeout(500)
    t0 = time.time(); n = '0'
    while time.time() - t0 < 15 and n != str(N_AC): n = sql("select count(*) from public.acuerdos where lau"); time.sleep(0.4)
    chk(f'P4 al aceptar, el servidor guarda su sí en los {N_AC} acuerdos', n == str(N_AC), n)
    B.wait_for_timeout(800)
    res = B.evaluate("document.querySelector('#t-mas .vj-avance')?.innerText.replace(/\\s+/g, ' ')")
    chk(f'P4 el avance pasa a «Beto {N_AC} of {N_AC}» (todo aceptado por ella)', res and f'Beto {N_AC} of {N_AC}' in res, res)
    B.screenshot(path=f'{EVID}/primer_uso_4_acuerdos_aceptados.png')
    A.reload(); A.wait_for_selector('#app:not([hidden])', timeout=30000); A.wait_for_timeout(2000); viaje_sub(A, 'juntos')
    chk('P4 la primera cuenta ve que Beto dijo que sí', A.evaluate("[...document.querySelectorAll('#t-mas [data-ac]')].every(b => /Beto yes/.test(b.parentElement.innerText))"), A.inner_text('#t-mas')[:500])
    # ───────── paneles ─────────
    print('P5 qué paneles ve y qué no debería ver')
    viaje_inicio(B)
    paneles = B.evaluate("[...document.querySelectorAll('#t-mas [data-sub]')].map(s => s.dataset.sub)")
    print('  pantallas de «Trip» para ella:', paneles)
    pest = todas_las_pestanas(B)
    todo = '\n'.join(pest.values())
    chk('P5 no se le ve el correo de la otra persona (a@prueba.local) en ninguna pestaña', 'a@prueba.local' not in todo)
    chk('P5 ningún valor interno a la vista (osv, lau, tablas) en las cinco pestañas', not re.search(r'\bosv\b|\blau\b|no_acepta|service_role|token_ingesta', todo), re.findall(r'\bosv\b|\blau\b|no_acepta|service_role|token_ingesta', todo)[:5])
    chk('P5 ningún identificador interno (UUID) a la vista', not re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', todo), re.findall(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', todo)[:2])
    tA = sesion('a@prueba.local')['access_token']; tB = sesion('b@prueba.local')['access_token']; tC = sesion('c@prueba.local')['access_token']
    secreto = pide('/rest/v1/rpc/emitir_credencial', {'p_alcance': 'calendario', 'p_nombre': TXT_CRED}, token=tA)
    cb = pide('/rest/v1/rpc/mis_credenciales', {}, token=tB); cc = pide('/rest/v1/rpc/mis_credenciales', {}, token=tC)
    chk('P5 la credencial de A no aparece en la lista de credenciales de B', isinstance(cb, list) and not any(x.get('nombre') == TXT_CRED for x in cb), cb)
    chk('P5 una cuenta ajena no puede pedir credenciales ni emitir una', (isinstance(cc, dict) and cc.get('http')) or cc == [], cc)
    emi_c = pide('/rest/v1/rpc/emitir_credencial', {'p_alcance': 'calendario'}, token=tC)
    chk('P5 una cuenta ajena NO puede emitir una credencial', isinstance(emi_c, dict) and emi_c.get('http') in (400, 401, 403), emi_c)
    chk('P5 el secreto de la credencial de A no está en el texto de las pestañas de B', not (isinstance(secreto, str) and secreto[-12:] in todo))
    viaje_inicio(B); B.screenshot(path=f'{EVID}/primer_uso_5_mas_paneles.png', full_page=True)
    cuenta_texto(B); B.screenshot(path=f'{EVID}/primer_uso_5_cuenta.png', full_page=True)
    # ───────── cuenta ajena ─────────
    print('P6 una tercera cuenta que no es del viaje')
    cC, C, errC = abrir(b, 'c@prueba.local', esperar_app=False); C.wait_for_timeout(5000)
    visible = C.evaluate("!document.querySelector('#app').hidden"); msg = C.inner_text('#m-entrar') if C.evaluate("!document.querySelector('#entrar').hidden") else ''
    cuerpo = C.inner_text('body')
    chk('P6 la app NO se abre para la cuenta ajena', not visible, cuerpo[:200])
    chk('P6 le dice con claridad que no está en la lista de este viaje (y a quién pedir acceso, C5)', "isn't on this trip's list. Ask the person who organizes" in msg, msg)
    chk('P6 no se le cuela ninguna actividad ni nombre del viaje en la pantalla', not re.search(r'Ana|Beto|Cert|Fiumicino|Rome|Roma', cuerpo), cuerpo[:200])
    cache = C.evaluate("Object.keys(localStorage).filter(k => /it27cache/.test(k)).map(k => localStorage[k].length)")
    chk('P6 no guarda una copia de los datos del viaje en su navegador', not cache or all(x < 100 for x in cache), cache)
    C.screenshot(path=f'{EVID}/primer_uso_6_cuenta_ajena.png')
    leaks = {}
    for t in ['plan', 'hoteles', 'traslados', 'pagos', 'tareas', 'acuerdos', 'miembros', 'perfil', 'lugares', 'slots', 'candidatas', 'votos', 'presupuesto', 'posiciones', 'bitacora', 'por_confirmar', 'sugerencias', 'viaje', 'entorno', 'evidencias', 'aprobaciones', 'cuotas', 'duelos', 'respuestas_duelo', 'trenes_vigilados', 'vigia_corridas', 'votos_enviados']:
        r = pide(f'/rest/v1/{t}?select=*&limit=3', token=tC)
        if isinstance(r, list) and r: leaks[t] = len(r)
    chk('P6 por la API, la cuenta ajena no lee ni una fila de ninguna de las 27 tablas', not leaks, leaks)
    chk('P6 por la API, la cuenta ajena no puede escribir una tarea', (pide('/rest/v1/tareas', {'txt': 'intruso', 'dueno': 'ambos'}, token=tC) or {}).get('http') in (401, 403) and sql("select count(*) from public.tareas where txt = 'intruso'") == '0')
    rr = pide('/rest/v1/rpc/aprobar_acuerdo', {'p_id': 'veto', 'p_version': 1, 'p_acepto': False}, token=tC)
    chk('P6 por la API, la cuenta ajena no puede quitar el sí de nadie en un acuerdo', isinstance(rr, dict) and rr.get('http') in (400, 401, 403, 404) and sql("select count(*) from public.acuerdos where osv and lau") == str(N_AC), rr)
    chk('P sin errores de JavaScript en B ni en A', not errB and not errA, (errB[:2], errA[:2]))
    for c in (cA, cB, cC): c.close()
    b.close()
finally:
    srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    sql("delete from public.aprobaciones where objeto = 'acuerdo'")
    for linea in ESTADO_AC:
        i, r, ronda, cr = linea.split('|'); sql(f"insert into public.aprobaciones (objeto, objeto_id, rol, ronda, creado) values ('acuerdo', '{i}', '{r}', {ronda}, '{cr}')")
    sql("update public.acuerdos set texto = texto")
    sql(f"delete from private.credenciales where nombre = '{TXT_CRED}'"); sql("set session_replication_role = replica; delete from public.tareas where txt = 'intruso'; delete from public.plan where txt like 'Cert primer uso%'")
print(f'\n{ok} pasan, {fallas} fallan de {ok + fallas}')
for h in HALLAZGOS: print('  HALLAZGO:', h)
sys.exit(1 if fallas else 0)
