# Ola 1 · paquete 6 (integridad), contra el Supabase LOCAL real (Docker, API 127.0.0.1:55421), con dos cuentas de prueba.
# LED-004 (MU-01, MU-02) por la interfaz con supabase-js real · LED-019/027 (extraño recién registrado, anónimo y funciones)
# · LED-016 (sin señal y reconectar; 401/403/409/429/5xx simulados) · LED-018 (código inválido, sesión vencida o revocada, otra cuenta).
# Requisitos: los de scripts/prueba_contrato_local.py (cuentas a@ y b@prueba.local) y la app servida en BASE (servidor_pruebas.py).
# Correr SOLO (un navegador): BASE=http://localhost:8776 python3 scripts/prueba_ola1_integridad_local.py "$PWD"
import json, os, re, subprocess, sys, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1] if len(sys.argv) > 1 else '.'
API, BASE = 'http://127.0.0.1:55421', os.environ.get('BASE', 'http://localhost:8776')
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = 'clave-prueba-123'
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def pide(ruta, cuerpo=None, token=None, metodo=None, extra=None):
    h = {'apikey': ANON, 'content-type': 'application/json', 'Prefer': 'return=representation', **({'authorization': 'Bearer ' + token} if token else {}), **(extra or {})}
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers=h, method=metodo)
    try:
        x = urllib.request.urlopen(r); t = x.read().decode(); return {'http': x.status, 'j': json.loads(t) if t else None}
    except urllib.error.HTTPError as x: return {'http': x.code, 'cuerpo': x.read().decode()[:200]}
def sesion(email):
    j = pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE})['j']; j['expires_at'] = int(time.time()) + j['expires_in']; return j
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:300])
TXT = 'Prueba ola1 integridad'
sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%';")
SA, SB = sesion('a@prueba.local'), sesion('b@prueba.local')
CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
fila = lambda pid: pide(f'/rest/v1/plan?id=eq.{pid}&select=*', token=SA['access_token'])['j'][0]

# ---------------- LED-019 / LED-027: un extraño recién registrado no ve ni escribe nada ----------------
print('LED-019/027 · registro abierto: extraño y anónimo, contra el servidor')
# m_seguridad_cuenta B04.2: el registro ya no es abierto (candado: solo correos de miembros). El «extraño» es c@prueba.local (creada antes del candado, sin ser miembro);
# un correo nuevo ajeno debe ser rechazado al registrarse.
correo = 'c@prueba.local'
alta = pide('/auth/v1/signup', {'email': f'extrano{int(time.time())}@prueba.invalid', 'password': CLAVE})
ok('el candado de registro rechaza a un correo ajeno que se intenta registrar (B04.2)', alta['http'] >= 400, alta)
sql(f"update auth.users set email_confirmed_at = now() where email = '{correo}'")
TX = sesion(correo)['access_token']
tablas = sql("select string_agg(tablename, ',') from pg_tables where schemaname = 'public'").split(',')
vistas = {t: len(r['j']) for t in tablas if (r := pide(f'/rest/v1/{t}?select=*&limit=5', token=TX))['http'] == 200 and r['j']}
ok(f'el extraño lee 0 filas en las {len(tablas)} tablas', not vistas, vistas)
huella = sql("select md5(string_agg(t::text, '' order by t::text)) from public.plan t")
pid0 = sql("select id from public.plan where borrado is null limit 1")
w = [pide('/rest/v1/plan', {'d': 3, 'h': '09:00', 'txt': TXT + ' intruso'}, token=TX)['http'],
     pide(f'/rest/v1/plan?id=eq.{pid0}', {'txt': 'pisado'}, token=TX, metodo='PATCH'),
     pide(f'/rest/v1/plan?id=eq.{pid0}', token=TX, metodo='DELETE')]
ok('el extraño no inserta, no cambia y no borra en plan (la tabla queda idéntica)', w[0] >= 400 and w[1].get('j') in ([], None) and huella == sql("select md5(string_agg(t::text, '' order by t::text)) from public.plan t"), w)
fns = sql("select string_agg(p.proname, ',') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute')").split(',')
fns = [f for f in fns if f]
exitos = [f for f in fns if pide(f'/rest/v1/rpc/{f}', {}, token=TX)['http'] < 300 and f not in ('mis_credenciales',)]
ok(f'ninguna de las {len(fns)} funciones públicas hace algo para el extraño', not exitos, exitos)
mc = pide('/rest/v1/rpc/mis_credenciales', {}, token=TX)
ok('mis_credenciales del extraño no devuelve nada ajeno', mc['http'] >= 400 or not mc.get('j'), mc)
anon = {t: r['http'] for t in tablas if (r := pide(f'/rest/v1/{t}?select=*&limit=1'))['http'] == 200 and r['j']}
ok('el anónimo (solo la llave pública) lee 0 filas', not anon, anon)
srv = [f for f in ['ingresar_pago_verificado', 'cuota_consumir', 'agregar_evidencias', 'vigia_aplicar', 'emitir_credencial'] if pide(f'/rest/v1/rpc/{f}', {}, token=TX)['http'] < 300]
ok('las operaciones de servidor (pagos verificados, cuotas, evidencias, vigía, credenciales) están cerradas al extraño', not srv, srv)
for ruta in ['/api/postgres', '/api/debug', '/api/admin', '/web/api/postgres']:
    try: st = urllib.request.urlopen(BASE + ruta).status
    except urllib.error.HTTPError as x: st = x.code
    ok(f'no existe un punto «{ruta}» en el sitio (respuesta {st})', st == 404, st)

# ---------------- LED-113: conexiones (credenciales por alcance) ----------------
print('LED-113 · conexiones: alta, falla, revocación, alcance individual, sin secretos guardados')
TA, TB = SA['access_token'], SB['access_token']
pide('/rest/v1/rpc/revocar_credencial', {'p_alcance': 'calendario'}, token=TA)
alta = pide('/rest/v1/rpc/emitir_credencial', {'p_alcance': 'calendario'}, token=TA); sec = alta.get('j') or ''
ok('alta: A obtiene un secreto para «calendario»', alta['http'] == 200 and isinstance(sec, str) and len(sec) >= 20, alta)
mA = pide('/rest/v1/rpc/mis_credenciales', {}, token=TA)['j']; mB = pide('/rest/v1/rpc/mis_credenciales', {}, token=TB)['j']
ok('A ve la suya solo por su pista (sin el secreto)', any(x['alcance'] == 'calendario' and not x['revocada'] for x in mA) and sec not in json.dumps(mA), mA)
ok('alcance individual: B no ve la credencial de A', not any(x['alcance'] == 'calendario' and x.get('pista') == sec[-4:] for x in (mB or [])), mB)
ok('falla: un alcance que no existe se rechaza', pide('/rest/v1/rpc/emitir_credencial', {'p_alcance': 'todo'}, token=TA)['http'] >= 400)
ok('B no puede revocar la de A (revoca 0 de A)', (pide('/rest/v1/rpc/revocar_credencial', {'p_alcance': 'calendario'}, token=TB), any(x['alcance'] == 'calendario' and not x['revocada'] for x in pide('/rest/v1/rpc/mis_credenciales', {}, token=TA)['j']))[1])
ok('sin secretos en los registros del servidor (postgres y API) tras emitirla', sec not in subprocess.run(['docker', 'logs', '--since', '5m', 'supabase_db_insieme_ronda_app'], capture_output=True, text=True).stderr + subprocess.run(['docker', 'logs', '--since', '5m', 'supabase_rest_insieme_ronda_app'], capture_output=True, text=True).stdout)
guardado = sql("select coalesce(string_agg(hash || ' ' || coalesce(pista, ''), ' '), '') from private.credenciales") + sql("select coalesce(string_agg(coalesce(antes::text, '') || coalesce(despues::text, ''), ' '), '') from public.bitacora where t > now() - interval '10 minutes'")
ok('sin secretos guardados: la tabla de credenciales (hash y pista) y la bitácora no tienen el secreto en claro', sec not in guardado and len(guardado) > 0, len(guardado))  # se compara aquí, sin mandar el secreto en ninguna consulta
rv = pide('/rest/v1/rpc/revocar_credencial', {'p_alcance': 'calendario'}, token=TA)
ok('revocación: A revoca y ya no queda activa', rv['http'] == 200 and not any(x['alcance'] == 'calendario' and not x['revocada'] for x in pide('/rest/v1/rpc/mis_credenciales', {}, token=TA)['j']), rv)

with sync_playwright() as p:
    b = p.chromium.launch(); errs = {'A': [], 'B': [], 'C': []}
    def abrir(quien, s, idioma='en'):
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US')
        ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
        ctx.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs[quien].append(str(e)[:160]))
        pg.goto(BASE + '/web/'); pg.evaluate("([s, i]) => { localStorage.clear(); if (s) localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', i); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", [s, idioma])
        pg.goto(BASE + '/web/'); return ctx, pg
    ca, A = abrir('A', SA); A.wait_for_selector('#app:not([hidden])', timeout=25000); A.wait_for_timeout(1500)
    d = int(A.evaluate("document.querySelector('#dias .on')?.dataset.d") or 3)
    nuevo = pide('/rest/v1/plan', {'d': d, 'h': '15:00', 'quien': 'ambos', 'txt': TXT + ' museo', 'lugar': 'Centro', 'dur_min': 60}, token=SB['access_token'])
    pid = nuevo['j'][0]['id']; A.wait_for_timeout(2500)
    if not A.evaluate(f"!!document.querySelector('[data-plan=\"{pid}\"]')"): A.reload(); A.wait_for_selector('#app:not([hidden])', timeout=25000); A.wait_for_timeout(2000) # el tiempo real no es lo que se prueba aquí
    def editar_hora(hora):
        A.evaluate(f"document.querySelector('[data-plan=\"{pid}\"]').click()"); A.wait_for_timeout(400)
        A.fill('#dlg-f input[name=h]', hora); A.click('#dlg-f button.prim[value=si]'); A.wait_for_timeout(600)
    print('LED-004 · dos cuentas reales: A edita sin señal, B edita con señal')
    ok('A ve la actividad que creó B', A.evaluate(f"!!document.querySelector('[data-plan=\"{pid}\"]')"))
    e0 = fila(pid)['editado']
    ok('el servidor devuelve `editado` con microsegundos', re.search(r'\.\d{4,6}', e0 or '') is not None, e0)
    ca.set_offline(True); A.wait_for_timeout(300); editar_hora('15:20')
    base = A.evaluate("window.__it27 ? null : null")
    pide(f'/rest/v1/plan?id=eq.{pid}', {'lugar': 'Duomo', 'dur_min': 120}, token=SB['access_token'], metodo='PATCH')
    ca.set_offline(False); A.evaluate("dispatchEvent(new Event('online'))"); A.wait_for_timeout(4000)
    f = fila(pid)
    ok('MU-01: la hora de A y el lugar y minutos de B sobreviven en el servidor', f['h'] in ('15:20', '15:20:00') and f['lugar'] == 'Duomo' and f['dur_min'] == 120, {k: f[k] for k in ('h', 'lugar', 'dur_min')})
    ok('el aviso de A dice que se conservaron los cambios de los dos', 'both changes are kept' in A.inner_text('#toast'), A.inner_text('#toast'))
    ca.set_offline(True); A.wait_for_timeout(300); editar_hora('16:10')
    pide(f'/rest/v1/plan?id=eq.{pid}', {'h': '18:00'}, token=SB['access_token'], metodo='PATCH')
    ca.set_offline(False); A.evaluate("dispatchEvent(new Event('online'))"); A.wait_for_timeout(4000)
    txt = A.inner_text('#dlg') if A.evaluate("document.querySelector('#dlg').open") else ''
    ok('MU-01 choque: A ve «… also changed this» con 16:10 y 18:00', 'also changed this' in txt and '16:10' in txt and '18:00' in txt, txt)
    ok('mientras A decide, el servidor conserva la hora de B', fila(pid)['h'] in ('18:00', '18:00:00'))
    A.evaluate("document.querySelector('#dlg input[value=mio]').click()"); A.click('#dlg-f button.prim[value=si]'); A.wait_for_timeout(2500)
    ok('A elige la suya: el servidor queda con 16:10', fila(pid)['h'] in ('16:10', '16:10:00'), fila(pid)['h'])
    ca.set_offline(True); A.wait_for_timeout(300); editar_hora('17:45')
    pide(f'/rest/v1/plan?id=eq.{pid}', {'borrado': '2032-05-03T11:00:00Z'}, token=SB['access_token'], metodo='PATCH')
    ca.set_offline(False); A.evaluate("dispatchEvent(new Event('online'))"); A.wait_for_timeout(4000)
    txt = A.inner_text('#dlg') if A.evaluate("document.querySelector('#dlg').open") else ''
    ok('MU-02: editar lo que B quitó: A ve «… removed this» y su cambio, y nada se escribió', 'removed this' in txt and '17:45' in txt and fila(pid)['h'] in ('16:10', '16:10:00'), txt)
    A.evaluate("document.querySelector('#dlg input[value=restaurar]').click()"); A.click('#dlg-f button.prim[value=si]'); A.wait_for_timeout(2500)
    f = fila(pid); ok('«Restore it with my changes»: vuelve con 17:45', f['borrado'] is None and f['h'] in ('17:45', '17:45:00'), f)
    ok('la cola de A quedó vacía', not A.evaluate("!document.querySelector('#pendientes').hidden"))

    print('LED-016 · respuestas del servidor: estado honesto, sin éxito falso')
    for st, espera in [(503, 'pend'), (429, 'pend'), (401, 'pend'), (403, 'fallo'), (409, 'fallo')]:
        hora = f'0{st % 10}:{st % 60:02d}' if st % 10 else '08:08'
        ruta = lambda r, *_, st=st: r.fulfill(status=st, content_type='application/json', body=json.dumps({'message': f'simulado {st}', 'code': 'PGRST301' if st == 401 else ('42501' if st == 403 else '')})) if r.request.method == 'PATCH' else r.continue_()
        A.route('**/rest/v1/plan*', ruta); h0 = fila(pid)['h']
        editar_hora(hora); A.wait_for_timeout(2500)
        pend = A.evaluate("!document.querySelector('#pendientes').hidden"); dlg = A.inner_text('#dlg') if A.evaluate("document.querySelector('#dlg').open") else ''
        if espera == 'pend': ok(f'{st}: queda «Pending», el servidor no cambió', pend and fila(pid)['h'] == h0, (pend, dlg))
        else: ok(f'{st}: dice qué cambio no se guardó, lo conserva y el servidor no cambió', 'This change was not saved' in dlg and hora in dlg and fila(pid)['h'] == h0 and pend, (pend, dlg[:200])); A.click('[data-fallo=descartar]'); A.wait_for_timeout(800); ok(f'{st}: al descartarlo no queda nada pendiente', A.evaluate("document.querySelector('#pendientes').hidden"))
        if A.evaluate("document.querySelector('#dlg').open"): A.evaluate("document.querySelector('#dlg').close()")
        A.unroute('**/rest/v1/plan*'); A.evaluate("document.querySelector('#pendientes')?.click()"); A.wait_for_timeout(2500)
        if espera == 'pend': ok(f'{st}: al volver el servidor sale solo y el servidor tiene la hora', fila(pid)['h'][:5] == hora, (fila(pid)['h'], hora))

    print('LED-018 · sesión: otra cuenta, código inválido, sesión vencida')
    cc, C = abrir('C', None)
    C.wait_for_selector('#entrar:not([hidden])', timeout=15000)
    C.fill('#correo', 'b@prueba.local'); C.click('#f-entrar button'); C.wait_for_timeout(2500)
    vis = C.evaluate("!document.querySelector('#codigo').hidden")
    if not vis: # en local no hay correo saliente: el envío falla y la app lo dice; se abre el campo del código para probar el rechazo
        ok('si el código no se pudo mandar, lo dice («Couldn\'t send the code»)', "Couldn't send the code" in C.inner_text('#m-entrar'), C.inner_text('#m-entrar'))
        C.evaluate("document.querySelector('#codigo').hidden = false"); vis = True
    if vis:
        C.fill('#codigo input', '000000'); C.click('#f-entrar button'); C.wait_for_timeout(2500)
        # s_vuelta2c (C1): el aviso de código malo ahora dice «That code expired or is wrong…» (en palabras, sin texto crudo)
        ok('código inválido: «That code expired or is wrong…» y sigue fuera', "expired or is wrong" in C.inner_text('#m-entrar') and C.evaluate("document.querySelector('#app').hidden"), C.inner_text('#m-entrar'))
    else: ok('código inválido (no se pudo pedir el código en local)', False, C.inner_text('#m-entrar'))
    ok('pedir otro código no deja entrar ni muestra datos', C.evaluate("document.querySelector('#app').hidden") and TXT not in C.inner_text('body'))
    # sesión de A caducada y revocada en el servidor (cerrar sesión en todas partes): al recargar no se muestra la copia.
    vieja = A.evaluate("JSON.parse(localStorage.getItem('sb-127-auth-token'))")
    pide('/auth/v1/logout?scope=global', {}, token=vieja['access_token'], metodo='POST')
    A.evaluate("s => { s.expires_at = Math.floor(Date.now() / 1000) - 60; localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); }", vieja)
    A.reload(); A.wait_for_timeout(6000)
    ok('sesión vencida y revocada: pide entrar otra vez y no enseña la copia del viaje', A.evaluate("document.querySelector('#app').hidden") and not A.evaluate("document.querySelector('#entrar').hidden"), A.inner_text('#m-entrar'))
    ok('la copia de la identidad sigue en el teléfono solo para esa cuenta (no se borra lo escrito)', A.evaluate("!!localStorage.it27cache"))
    # otra cuenta (el extraño) en el mismo navegador: no ve la copia de A.
    A.evaluate("s => localStorage.setItem('sb-127-auth-token', JSON.stringify(s))", sesion(correo)); A.reload(); A.wait_for_timeout(5000)
    ok('otra cuenta en el mismo teléfono: «no está en la lista» y nada del viaje de A', 'list' in A.inner_text('#m-entrar') and TXT not in A.inner_text('body') and A.evaluate("document.querySelector('#app').hidden"), A.inner_text('#m-entrar'))
    ok('sin errores de página', not errs['A'] and not errs['C'], errs)
    b.close()
sql(f"set session_replication_role = replica; delete from public.plan where txt like '{TXT}%'; delete from auth.users where email like 'extrano%@prueba.invalid';")
print(f'\n{ok_n} de {ok_n + fallas} pruebas pasaron')
sys.exit(1 if fallas else 0)
