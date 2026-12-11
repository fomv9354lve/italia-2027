# Certificación ola 3 · BORRAR MIENTRAS EL OTRO EDITA (base local, dos cuentas reales a@ y b@prueba.local).
# A abre el formulario de editar; B quita el mismo elemento; A guarda. Criterio: A recibe un aviso claro, y nada se pierde ni se resucita
# EN SILENCIO (ni A cree que guardó algo que ya no existe, ni el elemento quitado vuelve a aparecer sin que nadie lo decida).
# Dos casos: una actividad del plan y un pago. Cada caso registra lo que de verdad pasa (pantalla de A, de B y base) aunque no sea lo esperado.
# No arregla nada. Correr solo: nice -n 15 python3 scripts/prueba_cert_borrar_mientras_edita.py "$PWD"       (PUERTO_LOCAL=8797)
import json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
API, PUERTO = 'http://127.0.0.1:55421', int(os.environ.get('PUERTO_LOCAL', '8797'))
EVID = os.path.join(RAIZ, 'evidencia_cert'); os.makedirs(EVID, exist_ok=True)
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = 'clave-prueba-123'
ok = fallas = 0; HALLAZGOS = []
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; HALLAZGOS.append(n); print('  ✗', n, '|', str(extra)[:360])
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def pide(ruta, cuerpo=None, token=None):
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers={'apikey': ANON, 'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})})
    return json.load(urllib.request.urlopen(r))
def sesion(email):
    j = pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE}); j['expires_at'] = int(time.time()) + j['expires_in']; return j
TXT = 'Cert borra-edita'
def limpia(): sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%'; delete from public.pagos where comercio like '{TXT}%'")
limpia()
tmp = tempfile.mkdtemp(prefix='cert_be_'); shutil.copytree(f'{RAIZ}/web', f'{tmp}/web')
open(f'{tmp}/web/config.js', 'w').write(f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n")
srv = subprocess.Popen(['python3', f'{RAIZ}/scripts/servidor_pruebas.py', str(PUERTO), tmp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = f'http://127.0.0.1:{PUERTO}/web/'
def abrir(b, email):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US'); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(URL); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", sesion(email))
    pg.goto(URL); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2000); return ctx, pg, errs
def espera(pg, js, arg=None, ms=12000):
    t0 = time.time()
    try: pg.wait_for_function(js, arg=arg, timeout=ms); return round(time.time() - t0, 1)
    except Exception: return None
# todo lo que la persona puede haber leído tras guardar: avisos, toast, diálogo abierto
CAPTURA = """() => ({
  toast: (document.querySelector('#toast') && !document.querySelector('#toast').hidden) ? document.querySelector('#toast').innerText : '',
  alertas: [...document.querySelectorAll('[role=alert]:not(:empty), [role=status]:not(:empty)')].filter(e => e.getBoundingClientRect().width > 0 && e.id !== 'compromiso').map(e => e.innerText.trim()).filter(t => t && !/^\\d/.test(t)).slice(0, 6),
  dialogo_abierto: !!document.querySelector('#dlg[open]'), dialogo: document.querySelector('#dlg[open]') ? document.querySelector('#dlg').innerText.slice(0, 500) : '',
})"""
AVISO_QUITADO = re.compile(r'removed|deleted|no longer|doesn.t exist|already gone|quit[oó]|eliminó|ya no existe', re.I)  # ojo: «Delete» (el botón del formulario) NO cuenta como aviso
def lee_aviso(pg, ms=4000):
    # junta lo que se vea durante unos segundos (el toast dura poco)
    visto = {'toast': [], 'alertas': [], 'dialogo': ''}; t0 = time.time()
    while time.time() - t0 < ms / 1000:
        c = pg.evaluate(CAPTURA)
        if c['toast'] and c['toast'] not in visto['toast']: visto['toast'].append(c['toast'])
        for a in c['alertas']:
            if a not in visto['alertas']: visto['alertas'].append(a)
        if c['dialogo_abierto']: visto['dialogo'] = c['dialogo']
        pg.wait_for_timeout(200)
    return visto
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    cA, A, errA = abrir(b, 'a@prueba.local'); cB, B, errB = abrir(b, 'b@prueba.local')
    dia = A.evaluate("+document.querySelector('#dias .on').dataset.d")
    chk('D0 A y B abren el mismo día', dia == B.evaluate("+document.querySelector('#dias .on').dataset.d"), dia)
    # ══════════════ Caso 1: una actividad ══════════════
    print('\nCASO 1 · actividad')
    A.click('#nuevo-item'); A.fill('#dlg-f input[name=h]', '17:20'); A.fill('#dlg-f input[name=txt]', TXT + ' actividad'); A.click('#dlg-f button.prim[value=si]')
    s = espera(B, "t => document.querySelector('#dia').innerText.includes(t)", TXT + ' actividad'); chk('1.0 B ve la actividad nueva por tiempo real', s is not None)
    fila = lambda pg: pg.locator('#dia .paso-cab', has_text=TXT + ' actividad').first
    fila(A).locator('button.editar').click(); A.wait_for_timeout(500)
    chk('1.1 A abre el formulario de editar', A.evaluate("!!document.querySelector('#dlg[open]')"))
    A.fill('#dlg-f input[name=txt]', TXT + ' actividad EDITADA POR A')
    fila(B).locator('button.editar').click(); B.wait_for_timeout(500); B.click('#dlg-f button.peligro'); B.wait_for_timeout(800)
    id_act = sql(f"select id from public.plan where txt = '{TXT} actividad'")
    chk('1.2 B la quitó (borrado suave en el servidor)', sql(f"select count(*) from public.plan where txt = '{TXT} actividad' and borrado is not null") == '1', sql(f"select borrado from public.plan where txt = '{TXT} actividad'"))
    s = espera(A, "t => !document.querySelector('#dia').innerText.includes(t)", TXT + ' actividad', 12000)
    pasa = A.evaluate("!!document.querySelector('#dlg[open]')")
    print(f'  (la actividad desaparece del fondo de A en {s} s; su formulario sigue abierto: {pasa})')
    sin_aviso_previo = A.evaluate(CAPTURA); print('  lo que A ve ANTES de guardar:', {k: v for k, v in sin_aviso_previo.items() if k != 'dialogo_abierto'})
    A.screenshot(path=f'{EVID}/borrar_edita_1_actividad_A_antes_de_guardar.png')
    chk('1.3 A es avisada de que B la quitó ANTES de guardar (mientras tiene el formulario abierto)', bool(AVISO_QUITADO.search(json.dumps({k: v for k, v in sin_aviso_previo.items() if k != 'dialogo'}, ensure_ascii=False))), sin_aviso_previo)
    if pasa:
        A.click('#dlg-f button.prim[value=si]'); visto = lee_aviso(A, 4500)
    else: visto = {'toast': [], 'alertas': [], 'dialogo': ''}
    print('  lo que A ve al guardar:', visto)
    A.screenshot(path=f'{EVID}/borrar_edita_1_actividad_A_al_guardar.png')
    A.wait_for_timeout(1500); B.wait_for_timeout(500)
    estado = sql(f"select coalesce(txt,'') || '|' || (borrado is not null) from public.plan where id = '{id_act}'") if id_act else 'sin fila'
    filas = sql(f"select count(*) from public.plan where txt like '{TXT}%'")
    print('  base tras guardar A:', estado, '· filas con ese texto:', filas)
    texto_visible_A = A.evaluate("document.querySelector('#dia').innerText"); texto_visible_B = B.evaluate("document.querySelector('#dia').innerText")
    chk('1.4 al guardar, A recibe un aviso claro de que la actividad ya no existe (toast, alerta o el propio diálogo)', bool(AVISO_QUITADO.search(json.dumps(visto, ensure_ascii=False))), visto)
    chk('1.5 la actividad NO resucita en silencio: sigue quitada en el servidor', estado.endswith('|true') or estado == 'sin fila', estado)
    chk('1.6 y no reaparece en la pantalla de A ni en la de B', 'actividad' not in texto_visible_A.replace(TXT, '').lower().replace('cert borra-edita', '') or (TXT not in texto_visible_A and TXT not in texto_visible_B), (TXT in texto_visible_A, TXT in texto_visible_B))
    chk('1.7 lo que A tecleó no se da por guardado en silencio: o se le dice, o no se tira en la base como si nada', not (estado.startswith(TXT + ' actividad EDITADA POR A') and not AVISO_QUITADO.search(json.dumps(visto, ensure_ascii=False))), (estado, visto))
    chk('1.8 no se crea una fila duplicada', filas == '1', filas)
    A.screenshot(path=f'{EVID}/borrar_edita_1_actividad_A_dialogo_conflicto.png')
    # la persona decide: dejarla quitada (la decisión es explícita)
    try:
        A.get_by_text('Leave it removed', exact=True).first.click(timeout=5000); A.click('#dlg-f button.prim[value=si]'); A.wait_for_timeout(2000)
        listo = True
    except Exception: listo = False
    print('  tras «Leave it removed»:', A.evaluate(CAPTURA), '| pendientes:', A.evaluate("[document.querySelector('#pendientes').hidden, document.querySelector('#pendientes').textContent]")); A.screenshot(path=f'{EVID}/borrar_edita_1_actividad_A_tras_dejarla_quitada.png')
    estado2 = sql(f"select coalesce(txt,'') || '|' || (borrado is not null) from public.plan where id = '{id_act}'")
    chk('1.9 al elegir «Leave it removed» la actividad sigue quitada, el aviso se cierra y la cola queda vacía', listo and estado2.endswith('|true') and A.evaluate("document.querySelector('#pendientes').hidden") and not A.evaluate("!!document.querySelector('#dlg[open]')"), (listo, estado2, A.evaluate("document.querySelector('#pendientes').hidden")))
    A.keyboard.press('Escape'); A.wait_for_timeout(300)
    # ══════════════ Caso 2: un pago ══════════════
    print('\nCASO 2 · pago')
    sql(f"insert into public.pagos (monto, moneda, comercio, pagado_por, reparto, monto_eur, tc_eur, fecha) values (12.50, 'EUR', '{TXT} pago', 'osv', 'mitad', 12.50, 1, now())")
    for pg in (A, B): pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(2000); pg.click('#tabs [data-t="gastos"]'); pg.wait_for_timeout(700)
    pago = lambda pg: pg.locator('#t-gastos .pago', has_text=TXT + ' pago').first
    chk('2.0 A y B ven el pago en Gastos', pago(A).count() > 0 and pago(B).count() > 0, (pago(A).count(), pago(B).count()))
    id_pago = sql(f"select id from public.pagos where comercio = '{TXT} pago'")
    pago(A).locator('button[data-edp]').click(); A.wait_for_timeout(600)
    chk('2.1 A abre el formulario de editar pago', A.evaluate("!!document.querySelector('#dlg[open]')"))
    A.fill('#dlg-f input[name=monto]', '99'); A.fill('#dlg-f input[name=comercio]', TXT + ' pago EDITADO POR A')
    pago(B).locator('button[data-edp]').click(); B.wait_for_timeout(600); B.click('#dlg-f button.peligro'); B.wait_for_timeout(900)
    chk('2.2 B lo quitó (borrado suave en el servidor)', sql(f"select count(*) from public.pagos where id = '{id_pago}' and borrado is not null") == '1')
    s = espera(A, "t => !document.querySelector('#t-gastos').innerText.includes(t)", TXT + ' pago', 12000)
    pasa = A.evaluate("!!document.querySelector('#dlg[open]')"); previo = A.evaluate(CAPTURA)
    print(f'  (el pago desaparece del fondo de A en {s} s; su formulario sigue abierto: {pasa}); A ve antes de guardar:', {k: v for k, v in previo.items() if k != 'dialogo_abierto'})
    A.screenshot(path=f'{EVID}/borrar_edita_2_pago_A_antes_de_guardar.png')
    chk('2.3 A es avisada de que B quitó el pago ANTES de guardar', bool(AVISO_QUITADO.search(json.dumps({k: v for k, v in previo.items() if k != 'dialogo'}, ensure_ascii=False))), previo)
    if pasa: A.click('#dlg-f button.prim[value=si]'); visto = lee_aviso(A, 4500)
    else: visto = {'toast': [], 'alertas': [], 'dialogo': ''}
    print('  lo que A ve al guardar:', visto)
    A.screenshot(path=f'{EVID}/borrar_edita_2_pago_A_al_guardar.png'); A.wait_for_timeout(1500)
    estado = sql(f"select monto || '|' || coalesce(comercio,'') || '|' || (borrado is not null) from public.pagos where id = '{id_pago}'")
    print('  base tras guardar A:', estado)
    chk('2.4 al guardar, A recibe un aviso claro de que el pago ya no existe', bool(AVISO_QUITADO.search(json.dumps(visto, ensure_ascii=False))), visto)
    chk('2.5 el pago NO resucita en silencio: hasta que A decide, sigue quitado en el servidor', estado.endswith('|true'), estado)
    chk('2.7 lo que A tecleó (99) no se da por guardado en silencio', not (estado.startswith('99') and not AVISO_QUITADO.search(json.dumps(visto, ensure_ascii=False))), (estado, visto))
    try: A.get_by_text('Restore it with my changes', exact=True).first.click(timeout=4000); A.click('#dlg-f button.prim[value=si]'); A.wait_for_timeout(3000); restauro = True
    except Exception: restauro = False
    final = sql(f"select monto || '|' || coalesce(comercio,'') || '|' || (borrado is not null) from public.pagos where id = '{id_pago}'")
    chk('2.6 si A elige «Restore it with my changes», el pago vuelve CON lo que A tecleó (99), una sola vez, y B lo ve', restauro and final == f'99.00|{TXT} pago EDITADO POR A|false' or restauro and final.startswith('99') and final.endswith('|false'), (restauro, final))
    B.wait_for_timeout(2000); chk('2.6b B ve el pago restaurado sin recargar', TXT in B.inner_text('#t-gastos'), B.inner_text('#t-gastos')[:200])
    chk('2.8 no se crea un pago duplicado', sql(f"select count(*) from public.pagos where comercio like '{TXT}%'") == '1')
    chk('sin errores de JavaScript en A ni en B', not errA and not errB, (errA[:2], errB[:2]))
    for c in (cA, cB): c.close()
    b.close()
finally:
    srv.terminate(); shutil.rmtree(tmp, ignore_errors=True); limpia()
print(f'\n{ok} pasan, {fallas} fallan de {ok + fallas}')
for h in HALLAZGOS: print('  HALLAZGO:', h)
sys.exit(1 if fallas else 0)
