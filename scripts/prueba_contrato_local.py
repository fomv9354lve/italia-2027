# Prueba de contrato de web/app.js contra un Supabase LOCAL (Docker). Cómo correrla:
#   1) supabase start con la API en 127.0.0.1:55421 y el contenedor supabase_db_insieme_ronda_app;
#   2) aplicar schema.sql → endurecer → funciones_codex → codex_sql y scripts/fixtures/semilla_contrato_local.sql;
#   3) crear las cuentas a@prueba.local y b@prueba.local (clave-prueba-123, correo confirmado);
#   4) python3 scripts/prueba_contrato_local.py "$PWD". Nada remoto.
# Prueba de contrato contra Supabase LOCAL (Docker, puerto 55421): dos cuentas, A1/A2/A3/A4/A6 (A→B→A sin perder ni duplicar un pago).
import json, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright
RAIZ, API = sys.argv[1], 'http://127.0.0.1:55421'
ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0'
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def sesion(email):
    r = urllib.request.Request(f'{API}/auth/v1/token?grant_type=password', data=json.dumps({'email': email, 'password': 'clave-prueba-123'}).encode(), headers={'apikey': ANON, 'content-type': 'application/json'})
    j = json.load(urllib.request.urlopen(r)); j['expires_at'] = int(time.time()) + j['expires_in']; return j
ok = fallas = 0
print('reinicio:', sql("set session_replication_role = replica; delete from public.votos_enviados; delete from public.votos; delete from public.pagos where comercio='Cola A'; update public.slots set estado='abierto', elegido=null, decidido_por=null, desbloqueo='{}', ronda=1 where id='d03-cena'; delete from public.aprobaciones; update public.acuerdos set osv=false, lau=false; insert into public.aprobaciones(objeto, objeto_id, rol, ronda) select 'acuerdo', a.id, r, a.version from public.acuerdos a, (values ('osv'), ('lau')) x(r) where a.id in ('veto', 'elige', 'empate'); set session_replication_role = origin; update public.acuerdos set version = version where id in ('veto', 'elige', 'empate'); select 'ok';"))   # r9 (k): sin los tres acuerdos de voto firmados por los dos el servidor rechaza votar en la cena; A4 los borra y los firma por la interfaz
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, extra)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8793', '--bind', '127.0.0.1'], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='es-MX')
        ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        def entrar(email):
            pg.goto('http://127.0.0.1:8793/web/'); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'es'); }", sesion(email))
            pg.goto('http://127.0.0.1:8793/web/')
            try: pg.wait_for_selector('#app:not([hidden])', timeout=20000)
            except Exception: print('NO ENTRA', pg.inner_text('#m-entrar') if pg.query_selector('#m-entrar') else '', errs[:3]); raise
            pg.wait_for_timeout(1500)
        print('A1 vincular_miembro')
        entrar('a@prueba.local')
        chk('A1: tras entrar, miembros.user_id quedó ligado por el servidor', sql("select user_id is not null from miembros where email='a@prueba.local'") == 't')
        chk('B: el itinerario sale de la tabla viaje (día con ciudad)', 'Roma' in pg.inner_text('#cab-dia'), pg.inner_text('#cab-dia')[:120])
        print('A3 votos con ronda')
        pg.click('#tabs button[data-t="comer"]'); pg.wait_for_timeout(500)
        chk('F: «Enviar mi voto» deshabilitado y con la línea «Elige al menos una opción» sin votos', pg.is_disabled('button[data-acc="enviar"]') and 'Elige al menos una opción' in pg.inner_text('#t-comer'))
        pg.click('button.voto.si[data-lugar="l1"]'); pg.wait_for_timeout(1500)
        chk('A3: voto guardado con ronda 1', sql("select ronda from votos where slot_id='d03-cena' and rol='osv' and lugar_id='l1'") == '1')
        pg.click('button[data-acc="enviar"]'); pg.wait_for_timeout(1500)
        chk('A3: envío = insert en votos_enviados con ronda', sql("select count(*) from votos_enviados where slot_id='d03-cena' and rol='osv' and ronda=1") == '1')
        print('A2 conexiones')
        pg.click('#yo'); pg.wait_for_timeout(700); pg.click('#d-conexiones summary'); pg.wait_for_timeout(1200)
        pg.click('button[data-cred="emitir"][data-alcance="calendario"]'); pg.wait_for_timeout(500); pg.click('#dlg-f [value=si]'); pg.wait_for_timeout(1500)  # ola 5: Conectar pide confirmar
        liga = pg.input_value('#conexiones .secreto input') if pg.query_selector('#conexiones .secreto input') else ''
        chk('A2: el secreto del calendario se muestra una vez (?t=)', '/functions/v1/ingest/calendario?t=' in liga, liga[:80])
        sec = liga.split('?t=')[-1] if '?t=' in liga else 'zzz'
        chk('A2: el secreto no queda en localStorage', sec not in pg.evaluate("JSON.stringify(Object.assign({}, localStorage))"))
        chk('A2: mis_credenciales lista la credencial activa', 'Activa' in pg.inner_text('#conexiones'))
        pg.click('#tabs button[data-t="dia"]'); pg.wait_for_timeout(300); pg.click('#tabs button[data-t="mas"]'); pg.wait_for_timeout(800)
        chk('A2: al salir de la cuenta el secreto ya no se ve', pg.query_selector('#conexiones .secreto') is None or not pg.is_visible('#conexiones .secreto'))   # r9: vive en la cuenta (#t-cuenta), que queda oculta al cambiar de pestaña; ver ENTREGA.md por si conviene repintarla
        print('A4 decidir por RPC')
        sql("set session_replication_role = replica; update public.acuerdos set osv=false, lau=false; delete from public.aprobaciones; update public.slots set estado='abierto', elegido=null, decidido_por=null, desbloqueo='{}', ronda=1 where id='d03-cena';")
        def firmar():
            pg.click('#tabs button[data-t="mas"]'); pg.wait_for_timeout(600)
            if pg.query_selector('#t-mas [data-sub="juntos"]'): pg.click('#t-mas [data-sub="juntos"]'); pg.wait_for_timeout(600)   # r9: los acuerdos viven en Viaje → Juntos
            n = len(pg.query_selector_all('button[data-ac]'))
            for i in range(n):
                bs = [x for x in pg.query_selector_all('button[data-ac]') if 'acuerdo' in x.inner_text().lower() or 'agree' in x.inner_text().lower()]
                if not bs: break
                bs[0].click(); pg.wait_for_timeout(900)
        firmar()
        chk('A4: aprobar_acuerdo (con versión) firma por RPC', sql("select count(*) from public.aprobaciones where objeto='acuerdo' and rol='osv'") == sql("select count(*) from public.acuerdos"), sql("select count(*) from public.aprobaciones where rol='osv'"))
        entrar('b@prueba.local'); firmar()
        pg.click('#tabs button[data-t="comer"]'); pg.wait_for_timeout(500); pg.click('button.voto.si[data-lugar="l1"]'); pg.wait_for_timeout(1200); pg.click('button[data-acc="enviar"]'); pg.wait_for_timeout(1500)
        entrar('a@prueba.local'); pg.click('#tabs button[data-t="comer"]'); pg.wait_for_timeout(800)
        el = pg.query_selector('button[data-acc="elegir"][data-lugar="l1"]')
        chk('A4: con reglas aceptadas y los dos votos enviados aparece «Elegir»', el is not None, pg.inner_text('#t-comer')[-300:])
        if el: el.click(); pg.wait_for_timeout(2000)
        chk('A4: elegir_slot dejó el slot elegido en el servidor', sql("select estado||':'||elegido from public.slots where id='d03-cena'") == 'elegido:l1', sql("select estado||':'||coalesce(elegido,'-') from public.slots where id='d03-cena'"))
        tok = sesion('a@prueba.local')['access_token']
        q = urllib.request.Request(f'{API}/rest/v1/slots?id=eq.d03-cena', data=b'{"estado":"abierto"}', method='PATCH', headers={'apikey': ANON, 'Authorization': 'Bearer ' + tok, 'content-type': 'application/json', 'Prefer': 'return=representation'})
        try: r = urllib.request.urlopen(q).read()
        except Exception as e: r = b'rechazado'
        chk('A4: escribir slots a mano no cambia nada (solo RPC)', sql("select estado from public.slots where id='d03-cena'") == 'elegido', r[:80])
        pg.click('button[data-acc="desbloquear"]'); pg.wait_for_timeout(1500)
        chk('A4: reabrir con una sola firma no reabre y la UI dice «Falta la firma de Beto»', sql("select estado from public.slots where id='d03-cena'") == 'elegido' and 'Falta la firma de Beto' in pg.inner_text('#t-comer'), pg.inner_text('#t-comer')[-200:])
        print('A6 A→B→A')
        n0 = sql("select count(*) from pagos where comercio='Cola A'")
        ctx.set_offline(True)
        pg.click('#tabs button[data-t="gastos"]'); pg.wait_for_timeout(300); pg.click('#n-pago')
        pg.fill('#dlg-f input[name=monto]', '12.5'); pg.fill('#dlg-f input[name=comercio]', 'Cola A'); pg.click('#dlg-f button.prim'); pg.wait_for_timeout(1200)
        chk('A6: sin señal el pago queda en la cola (pendiente)', 'Pendiente' in (pg.inner_text('#pendientes') or ''))
        pg.evaluate("localStorage.removeItem('sb-127-auth-token')")  # A deja el teléfono sin señal: su sesión se va antes de que vuelva la red
        pg.goto('about:blank'); ctx.set_offline(False)
        entrar('b@prueba.local'); pg.wait_for_timeout(2500)
        chk('A6: con B la cola de A no sale', sql("select count(*) from pagos where comercio='Cola A'") == n0)
        entrar('a@prueba.local'); pg.wait_for_timeout(3500)
        chk('A6: al volver A, el pago sale UNA vez y es de A', sql("select count(*)||':'||max(pagado_por) from pagos where comercio='Cola A'") == '1:osv', sql("select count(*)||':'||max(pagado_por) from pagos where comercio='Cola A'"))
        entrar('a@prueba.local'); pg.wait_for_timeout(2500)
        chk('A6: recargar no lo duplica', sql("select count(*) from pagos where comercio='Cola A'") == '1')
        chk('sin errores de JavaScript', not errs, errs[:3])
        b.close()
finally:
    srv.terminate()
print(f'{ok} de {ok + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
