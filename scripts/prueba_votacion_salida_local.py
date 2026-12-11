# Hallazgo H3 (v47, 10-dic-2026): callejón sin salida en la votación sellada de la cena.
# Dos cuentas reales (a@ = osv «Ana», b@ = lau «Beto») contra el Supabase LOCAL (Docker, API 55421), por la interfaz.
# Cada caso usa su propio slot de cena (sin ancla marcada, como en producción) en un día distinto y se borra al final.
# La prueba exige que, con los dos votos enviados, siempre quede una acción real para alguien (o un texto que diga la verdad),
# sin que nadie vea el voto del otro antes de enviar el suyo.
# Correr SOLO (ningún otro Playwright a la vez): nice -n 15 python3 scripts/prueba_votacion_salida_local.py "$PWD"
import json, os, re, subprocess, sys, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
RAIZ, API, PUERTO = sys.argv[1], 'http://127.0.0.1:55421', int(sys.argv[2]) if len(sys.argv) > 2 else 8792
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = 'clave-prueba-123'
def sql(q): return subprocess.run(['docker', 'exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def pide(ruta, cuerpo=None, token=None):
    r = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers={'apikey': ANON, 'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as x: return {'http': x.code, 'cuerpo': x.read().decode()[:300]}
def sesion(email):
    j = pide('/auth/v1/token?grant_type=password', {'email': email, 'password': CLAVE}); j['expires_at'] = int(time.time()) + j['expires_in']; return j
ok = fallas = 0
FOTOS = os.environ.get('FOTOS')  # carpeta opcional para capturas y textos de las tarjetas
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])

# ---------- Datos de prueba (prefijo h3-) ----------
LUG = {f'h3-l{i}': f'Salida {n}' for i, n in enumerate(['Uno', 'Dos', 'Tres', 'Cuatro'], 1)}
# caso: (día, ancla en el servidor, candidatas [(lugar, quién la propuso)])
CASOS = {
    'a': (4, False, [('h3-l1', 'osv'), ('h3-l2', 'lau')]),
    'b': (5, False, [('h3-l1', 'osv'), ('h3-l2', 'lau'), ('h3-l3', 'osv')]),
    'c': (6, False, [('h3-l1', 'osv'), ('h3-l2', 'lau')]),
    'd': (7, False, [('h3-l1', 'osv'), ('h3-l2', 'lau')]),
    'e': (8, False, [('h3-l1', 'lau'), ('h3-l2', 'osv')]),
    'f': (9, False, [('h3-l1', 'osv'), ('h3-l2', 'lau')]),
    'g': (10, True, [('h3-l1', 'osv'), ('h3-l2', 'lau')]),
    'h': (11, False, [('h3-l1', 'osv'), ('h3-l2', 'lau')]),
}
SID = lambda k: f'h3-{k}-cena'
def limpiar():
    sql("set session_replication_role = replica; delete from public.votos where slot_id like 'h3-%'; delete from public.votos_enviados where slot_id like 'h3-%';"
        " delete from public.aprobaciones where objeto_id like 'h3-%'; delete from public.candidatas where slot_id like 'h3-%';"
        " delete from public.slots where id like 'h3-%'; delete from public.lugares where id like 'h3-%';"
        " delete from public.bitacora where fila like '%h3-%' or coalesce(antes, despues) ->> 'slot_id' like 'h3-%';")
def sembrar():
    limpiar()
    q = ["set session_replication_role = replica;"]
    q += [f"insert into public.lugares (id, nombre, tipo, ciudad) values ('{i}', '{n}', 'comida', null);" for i, n in LUG.items()]
    for k, (d, anc, cs) in CASOS.items():
        q.append(f"insert into public.slots (id, d, momento, h, ancla, estado, ronda) values ('{SID(k)}', {d}, 'cena', '20:30', {str(anc).lower()}, 'abierto', 1);")
        q += [f"insert into public.candidatas (slot_id, lugar_id, propuesta_por) values ('{SID(k)}', '{l}', '{p}');" for l, p in cs]
    sql(' '.join(q))
def esperar(q, valor, ms=10000):
    t0 = time.time(); v = None
    while time.time() - t0 < ms / 1000:
        v = sql(q)
        if v == valor: return True
        time.sleep(0.3)
    return v

srv = None
try:
    acuerdos = sql("select count(*) from public.acuerdos where id in ('veto','elige','empate') and osv and lau")
    if acuerdos != '3': print('La base local no tiene las reglas de voto aceptadas por los dos:', acuerdos); sys.exit(2)
    turno0 = sql("select private.turno_empate()")
    sembrar()
    srv = subprocess.Popen(['python3', f'{RAIZ}/scripts/servidor_pruebas.py', str(PUERTO), RAIZ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
    URL = f'http://127.0.0.1:{PUERTO}/web/'
    sA, sB = sesion('a@prueba.local'), sesion('b@prueba.local')
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = {'A': [], 'B': []}
        def abrir(quien, s, idioma):
            ctx = b.new_context(viewport={'width': 390, 'height': 900}, service_workers='block', locale='en-US')
            ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs[quien].append(str(e)[:160]))
            pg.goto(URL); pg.evaluate("([s, i]) => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', i); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", [s, idioma])
            pg.goto(URL); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(1500); return ctx, pg
        ca, A = abrir('A', sA, 'es'); cb, B = abrir('B', sB, 'en')
        def ir(pg, d):
            pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(250)
            pg.evaluate("document.querySelector('#tabs [data-t=\"comer\"]').click()"); pg.wait_for_timeout(350)
        def slot_js(sid): return f"[...document.querySelectorAll('#t-comer .slot')].find(x => x.querySelector('[data-slot=\"{sid}\"]'))"
        def texto(pg, sid): return pg.evaluate(f"(() => {{ const s = {slot_js(sid)}; return s ? s.innerText : '' }})()")
        def acciones(pg, sid):
            """Botones útiles del slot (no deshabilitados): votar, enviar, decidir o aceptar. «Sugerir» no cuenta: solo agrega opciones."""
            return pg.evaluate(f"(() => {{ const s = {slot_js(sid)}; if (!s) return []; return [...s.querySelectorAll('button:not([disabled])')].map(b => b.dataset.v ? 'v:' + b.dataset.v + ':' + b.dataset.lugar : b.dataset.acc === 'elegir' ? 'elegir:' + b.dataset.lugar : b.dataset.acc).filter(a => a && a !== 'proponer' && a !== 'dia' && a !== 'acuerdos'); }})()")
        def esperar_acc(pg, sid, cond, ms=12000):
            t0 = time.time(); a = []
            while time.time() - t0 < ms / 1000:
                a = acciones(pg, sid)
                if cond(a): return a
                pg.wait_for_timeout(300)
            return a
        def clic(pg, sel): pg.evaluate(f"document.querySelector('#t-comer {sel}')?.click()"); pg.wait_for_timeout(700)
        def vota(pg, sid, lugar, v): clic(pg, f'[data-slot="{sid}"][data-lugar="{lugar}"][data-v="{v}"]')
        def envia(pg, sid, rol):
            clic(pg, f'[data-slot="{sid}"][data-acc="enviar"]')
            return esperar(f"select count(*) from public.votos_enviados where slot_id = '{sid}' and rol = '{rol}'", '1')
        def sugiere(pg, sid, lugar):
            clic(pg, f'[data-slot="{sid}"][data-acc="proponer"]')
            pg.select_option('#dlg-f select[name=lugar_id]', lugar); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(500)
            return esperar(f"select count(*) from public.candidatas where slot_id = '{sid}' and lugar_id = '{lugar}'", '1')
        def los_dos_envian(k, votosA, votosB):
            sid = SID(k); d = CASOS[k][0]; ir(A, d); ir(B, d)
            for l, v in votosA: vota(A, sid, l, v)
            r1 = envia(A, sid, 'osv')
            ojo = texto(A, sid)
            for l, v in votosB: vota(B, sid, l, v)
            r2 = envia(B, sid, 'lau')
            chk(f'({k}) los dos envían su voto (servidor)', r1 is True and r2 is True, (r1, r2))
            chk(f'({k}) antes de que Beto envíe, Ana no ve su voto', 'Beto ♥' not in ojo and 'Beto ✕' not in ojo, ojo[:300])
            A.reload(); B.reload(); A.wait_for_selector('#app:not([hidden])', timeout=20000); B.wait_for_selector('#app:not([hidden])', timeout=20000); A.wait_for_timeout(1200); ir(A, d); ir(B, d)
            return sid
        MENTIRAS = ['esperando los votos', 'waiting for the votes', 'Te toca votar', 'Your turn to vote', 'Te falta un ♥', 'You still need a ♥', 'todavía sin votos', 'no votes yet']
        def sin_mentiras(k, pg, sid):
            t = texto(pg, sid); m = [x for x in MENTIRAS if x in t]
            chk(f'({k}) con los dos votos enviados, el texto no promete votar ni esperar votos', t and not m, (m, t[:400]))
        def foto(pg, sid, n):
            if not FOTOS: return
            os.makedirs(FOTOS, exist_ok=True); pg.evaluate(f"(() => {{ const s = {slot_js(sid)}; s && s.scrollIntoView(); }})()")
            pg.screenshot(path=os.path.join(FOTOS, n + '.png')); open(os.path.join(FOTOS, n + '.txt'), 'w').write(texto(pg, sid))
        def elegido(sid, lugar): return esperar(f"select estado || ':' || coalesce(elegido, '') from public.slots where id = '{sid}'", f'elegido:{lugar}')

        print('(a) cada quien ♥ uno distinto y ✕ el del otro → ninguna')
        sid = los_dos_envian('a', [('h3-l1', 'si'), ('h3-l2', 'veto')], [('h3-l2', 'si'), ('h3-l1', 'veto')])
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(a) nadie puede decidir un lugar descartado', not any(x.startswith('elegir') for x in aA + aB), (aA, aB))
        sin_mentiras('a', A, sid); sin_mentiras('a', B, sid)
        tA = texto(A, sid); chk('(a) Ana lee la salida: sugerir otro lugar que el otro acepte', 'Sugiere otro lugar' in tA and 'acepta' in tA, tA[:400])
        chk('(a) Ana sugiere Salida Tres después del voto (servidor)', sugiere(A, sid, 'h3-l3') is True)
        aB = esperar_acc(B, sid, lambda a: 'elegir:h3-l3' in a)
        chk('(a) Beto puede aceptar lo que sugirió Ana', 'elegir:h3-l3' in aB, (aB, texto(B, sid)[:400]))
        A.wait_for_timeout(800); aA = acciones(A, sid)
        chk('(a) Ana no puede aceptar su propia sugerencia', not any(x.startswith('elegir') for x in aA), aA)
        tA = texto(A, sid); chk('(a) Ana lee que falta que Beto la acepte', 'Beto' in tA and 'acept' in tA, tA[:400])
        sin_mentiras('a', A, sid); sin_mentiras('a', B, sid)
        foto(A, sid, 'a_ana_espera'); foto(B, sid, 'a_beto_acepta')
        clic(B, f'[data-slot="{sid}"][data-acc="elegir"][data-lugar="h3-l3"]')
        r = elegido(sid, 'h3-l3'); chk('(a) Beto acepta: el servidor deja la cena elegida en Salida Tres', r is True, r)
        A.wait_for_timeout(1500); chk('(a) Ana lo ve elegido sin recargar', 'Elegido' in texto(A, sid), texto(A, sid)[:200])

        print('(b) los dos solo ✕')
        sid = los_dos_envian('b', [('h3-l1', 'veto')], [('h3-l2', 'veto')])
        sin_mentiras('b', A, sid); sin_mentiras('b', B, sid)
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(b) Beto puede aceptar Salida Tres (la sugirió Ana y nadie la descartó)', 'elegir:h3-l3' in aB and len([x for x in aB if x.startswith('elegir')]) == 1, aB)
        chk('(b) Ana no tiene qué aceptar (todo lo vivo lo propuso ella)', not any(x.startswith('elegir') for x in aA), aA)
        chk('(b) Ana puede sugerir otro lugar', A.locator(f'#t-comer [data-slot="{sid}"][data-acc="proponer"]').count() == 1)
        clic(B, f'[data-slot="{sid}"][data-acc="elegir"][data-lugar="h3-l3"]')
        r = elegido(sid, 'h3-l3'); chk('(b) Beto acepta: el servidor la deja elegida', r is True, r)

        print('(c) uno envía y el otro nunca')
        sid = SID('c'); ir(A, 6); ir(B, 6)
        vota(A, sid, 'h3-l1', 'si'); r1 = envia(A, sid, 'osv'); A.wait_for_timeout(500)
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(c) Ana ya no puede votar ni decidir: espera', not aA, aA)
        tA = texto(A, sid); chk('(c) Ana lee que espera el voto de Beto (verdad)', 'Esperando el voto de Beto' in tA, tA[:300])
        chk('(c) Beto conserva su salida: ♥ y ✕ en cada opción', all(f'v:{v}:{l}' in aB for v in ('si', 'veto') for l in ('h3-l1', 'h3-l2')), aB)
        chk('(c) Beto no ve el voto de Ana', 'Ana ♥' not in texto(B, sid), texto(B, sid)[:300])
        chk('(c) Beto no puede aceptar nada sin enviar el suyo', not any(x.startswith('elegir') for x in aB), aB)
        r = pide('/rest/v1/votos?select=rol,lugar_id&slot_id=eq.' + sid, token=sB['access_token'])
        chk('(c) el servidor tampoco le da a Beto el voto de Ana', r == [], r)

        print('(d) coinciden: sigue igual')
        sid = los_dos_envian('d', [('h3-l1', 'si')], [('h3-l1', 'si'), ('h3-l2', 'veto')])
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(d) los dos pueden «Decidir entre los dos» en Salida Uno y solo ahí', aA == ['elegir:h3-l1'] and aB == ['elegir:h3-l1'], (aA, aB))
        tA = texto(A, sid); chk('(d) Ana lee coincidencia', 'coincidencia' in tA and 'Decidir entre los dos' in tA, tA[:300])
        chk('(d) no aparece «Acepto» en una coincidencia', 'Acepto' not in tA, tA[:300])
        clic(A, f'[data-slot="{sid}"][data-acc="elegir"][data-lugar="h3-l1"]')
        r = elegido(sid, 'h3-l1'); chk('(d) decidir deja la cena elegida en el servidor', r is True, r)

        print('(e) veto: lo descartado nunca se acepta')
        sid = los_dos_envian('e', [('h3-l1', 'si')], [('h3-l1', 'veto')])
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(e) nadie tiene botón sobre Salida Uno (vetada)', not any(x.endswith('h3-l1') for x in aA + aB), (aA, aB))
        chk('(e) Beto puede aceptar Salida Dos (la propuso Ana y nadie la votó)', aB == ['elegir:h3-l2'], aB)
        chk('(e) Ana no puede aceptar su propia propuesta', aA == [], aA)
        sin_mentiras('e', A, sid); sin_mentiras('e', B, sid)
        r = pide('/rest/v1/rpc/elegir_slot', {'p_slot': sid, 'p_lugar': 'h3-l1'}, token=sA['access_token'])
        chk('(e) el servidor rechaza decidir el lugar vetado', isinstance(r, dict) and 'veto' in str(r.get('cuerpo', '')), r)
        chk('(e) la cena sigue abierta', sql(f"select estado from public.slots where id = '{sid}'") == 'abierto')

        # R9 (S03.1) y u_votos: un ♥ distinto cada uno ya NO es empate (antes lo decidía el turno): es «sin decisión». Nadie tiene turno;
        # cada quien puede aceptar el ♥ del otro (o lo que el otro sugiera), y la salida no gasta el turno del empate. Expectativa vieja cambiada.
        print('(f) cada quien ♥ un lugar distinto: sin coincidencia, no empate; se sale aceptando lo que puso el otro')
        turno = sql("select coalesce(private.turno_empate(), '-')")
        sid = los_dos_envian('f', [('h3-l1', 'si')], [('h3-l2', 'si')])
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(f) nadie tiene «Decidir» por turno: Ana puede aceptar el ♥ de Beto y solo ese', aA == ['elegir:h3-l2'], aA)
        chk('(f) Beto puede aceptar el ♥ de Ana y solo ese', aB == ['elegir:h3-l1'], aB)
        t = texto(A, sid) + texto(B, sid); chk('(f) la tarjeta dice por qué: ningún ♥ en común (a los dos, en su idioma)', 'ningún lugar tiene el ♥ de los dos' in t and 'no place has a ♥ from both' in t, t[:500])
        sin_mentiras('f', A, sid); sin_mentiras('f', B, sid)
        chk('(f) Beto sugiere Salida Tres después del voto (servidor)', sugiere(B, sid, 'h3-l3') is True)
        aA = esperar_acc(A, sid, lambda a: 'elegir:h3-l3' in a)
        chk('(f) Ana puede aceptar el ♥ de Beto o lo que sugirió', sorted(aA) == ['elegir:h3-l2', 'elegir:h3-l3'], aA)
        B.wait_for_timeout(800); aB = acciones(B, sid)
        chk('(f) Beto no puede aceptar su propia sugerencia', aB == ['elegir:h3-l1'], aB)
        clic(A, f'[data-slot="{sid}"][data-acc="elegir"][data-lugar="h3-l2"]')
        r = elegido(sid, 'h3-l2'); chk('(f) Ana acepta Salida Dos: el servidor la deja elegida', r is True, r)
        chk('(f) la salida no gasta el turno del empate (decidido_por vacío, turno igual)', sql(f"select coalesce(decidido_por, '-') from public.slots where id = '{sid}'") == '-' and sql("select coalesce(private.turno_empate(), '-')") == turno, turno)
        chk('(f) queda registrado quién aceptó (Ana) en su ronda', sql(f"select string_agg(rol || ':' || ronda, ',') from public.aprobaciones where objeto = 'salida' and objeto_id = '{sid}'") == 'osv:1')

        # u_votos: antes, en la comida marcada como principal no había salida (elegir_slot la rechazaba y la app mandaba a Día).
        # Ahora el servidor acepta la misma salida en toda comida que se decide entre los dos. Expectativa vieja cambiada.
        print('(g) comida marcada como principal en el servidor (ancla): la misma salida que la cena')
        sid = los_dos_envian('g', [('h3-l1', 'si'), ('h3-l2', 'veto')], [('h3-l2', 'si'), ('h3-l1', 'veto')])
        chk('(g) ofrece «Sugerir otro lugar» a los dos', A.locator(f'#t-comer [data-slot="{sid}"][data-acc="proponer"]').count() == 1 and B.locator(f'#t-comer [data-slot="{sid}"][data-acc="proponer"]').count() == 1)
        chk('(g) ya no manda a planearla desde Día', B.locator(f'#t-comer .slot:has([data-slot="{sid}"]) [data-acc="dia"]').count() == 0)
        sql(f"insert into public.candidatas (slot_id, lugar_id, propuesta_por) values ('{sid}', 'h3-l3', 'osv')")  # sugerida desde otro aparato
        B.reload(); B.wait_for_selector('#app:not([hidden])', timeout=20000); B.wait_for_timeout(1200); ir(B, CASOS['g'][0])
        A.reload(); A.wait_for_selector('#app:not([hidden])', timeout=20000); A.wait_for_timeout(1200); ir(A, CASOS['g'][0])
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(g) Beto puede aceptar Salida Tres y nada vetado', aB == ['elegir:h3-l3'], aB)
        chk('(g) Ana no puede aceptar lo que ella sugirió', not any(x.startswith('elegir') for x in aA), aA)
        sin_mentiras('g', A, sid); sin_mentiras('g', B, sid)
        foto(B, sid, 'g_beto')
        r = pide('/rest/v1/rpc/elegir_slot', {'p_slot': sid, 'p_lugar': 'h3-l3'}, token=sA['access_token'])
        chk('(g) el servidor rechaza que Ana acepte lo propio', isinstance(r, dict) and r.get('http') == 400 and 'puso el otro' in r.get('cuerpo', ''), r)
        clic(B, f'[data-slot="{sid}"][data-acc="elegir"][data-lugar="h3-l3"]')
        r = elegido(sid, 'h3-l3'); chk('(g) Beto acepta: el servidor la deja elegida', r is True, r)

        print('(h) empate de verdad sin primer turno acordado: nadie decide solo; se sale con lo que el otro sugiere')
        chk('(h) premisa: no hay primer turno acordado ni historia de empates', sql("select coalesce(private.turno_empate(), '-')") == '-')
        sid = los_dos_envian('h', [('h3-l1', 'si'), ('h3-l2', 'si')], [('h3-l1', 'si'), ('h3-l2', 'si')])
        aA, aB = acciones(A, sid), acciones(B, sid)
        chk('(h) nadie tiene «Decidir» ni «Aceptar» sobre los empatados', not any(x.startswith('elegir') for x in aA + aB), (aA, aB))
        t = texto(A, sid) + texto(B, sid); chk('(h) la tarjeta dice por qué: falta acordar quién elige primero (en los dos idiomas)', 'no han acordado quién elige primero' in t and "haven't agreed who chooses first" in t, t[:500])
        sin_mentiras('h', A, sid); sin_mentiras('h', B, sid)
        chk('(h) Ana sugiere Salida Tres (servidor)', sugiere(A, sid, 'h3-l3') is True)
        aB = esperar_acc(B, sid, lambda a: 'elegir:h3-l3' in a)
        chk('(h) Beto puede aceptar Salida Tres y solo esa', aB == ['elegir:h3-l3'], aB)
        r = pide('/rest/v1/rpc/elegir_slot', {'p_slot': sid, 'p_lugar': 'h3-l1'}, token=sB['access_token'])
        chk('(h) el servidor rechaza que Beto decida solo uno de los empatados', isinstance(r, dict) and 'elige primero' in r.get('cuerpo', ''), r)
        clic(B, f'[data-slot="{sid}"][data-acc="elegir"][data-lugar="h3-l3"]')
        r = elegido(sid, 'h3-l3'); chk('(h) Beto acepta: elegida sin fijar ni gastar el turno', r is True and sql("select coalesce(private.turno_empate(), '-')") == '-', r)

        chk('sin errores de JavaScript en A ni en B', not errs['A'] and not errs['B'], errs)
        ca.close(); cb.close(); b.close()
finally:
    if srv: srv.terminate()
    limpiar()
    print('turno de empate restaurado:', sql("select private.turno_empate()"))
print(f'{ok} de {ok + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
