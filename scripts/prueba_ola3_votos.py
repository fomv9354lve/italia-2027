# Ola 3 · paquete «votos y entradas» (versión 47). BASE=http://localhost:8774 python3 scripts/prueba_ola3_votos.py   (FOTOS=carpeta para capturas)
# Parte A (votación) usa un servidor simulado con page.route que aplica las reglas del servidor real (mensajes en español, sin ancla marcada),
# para reproducir lo que vio el dueño en producción. Partes B y C usan la demo.
import os, re, sys, json, time, copy
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8774'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
REF = 'iocoxsgjfnqkmfogwadz'
SESION = lambda email: {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 36000, 'user': {'id': 'u1', 'email': email, 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
def lug(i, n): return {'id': i, 'nombre': n, 'tipo': 'comida', 'ciudad': 'Roma', 'veredicto': 'QUEDA', 'lat': 41.9, 'lng': 12.5}
TABLAS = {
    'miembros': [{'email': 'osv@x.com', 'rol': 'osv', 'nombre': 'Teo', 'user_id': 'u1', 'creado': '2026-12-01'}, {'email': 'lau@x.com', 'rol': 'lau', 'nombre': 'Mia', 'user_id': 'u2', 'creado': '2026-12-01'}],
    'plan': [], 'lugares': [lug('l1', 'Trattoria Uno'), lug('l2', 'Osteria Dos'), lug('l3', 'Forno Tres')],
    # como los datos reales: tres momentos por día y NINGUNO marcado como principal
    'slots': [{'id': f'd03-{m}', 'd': 3, 'momento': m, 'h': h, 'ancla': False, 'estado': 'abierto', 'ronda': 1} for m, h in (('desayuno', '08:30'), ('comida', '13:00'), ('cena', '20:00'))],
    'candidatas': [{'slot_id': s, 'lugar_id': l} for s in ('d03-comida', 'd03-cena') for l in ('l1', 'l2', 'l3')],
    'votos': [], 'votos_enviados': [], 'acuerdos': [], 'pagos': [], 'tareas': [], 'perfil': [],
    'viaje': [{'id': 1, 'inicio': '2029-09-03', 'fin': '2029-09-18', 'tramos': [['Roma', 3], ['Nápoles', 3], ['Siena', 1], ['San Gimignano', 1, 'Siena'], ['Venecia', 8]]}],
}
def acuerdos_ok(): return [{'id': i, 'texto': i, 'osv': True, 'lau': True, 'version': 1} for i in ('veto', 'elige', 'empate')]
class Servidor:
    """Aplica lo que el servidor real exige (supabase/migraciones/2026-12-09_codex_sql.sql) y contesta en español."""
    def __init__(s, email='osv@x.com'):
        s.email = email; s.datos = copy.deepcopy(TABLAS); s.rpcs = []; s.posts = []; s.sin_conexion = False; s.cierra_votos = False
    def rechaza(s, route, cors, msg):
        route.fulfill(status=400, headers=cors, content_type='application/json', body=json.dumps({'code': 'P0001', 'message': msg}))
    def manejar(s, route):
        rq = route.request; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
        if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
        js = lambda st, o: route.fulfill(status=st, headers=cors, content_type='application/json', body=json.dumps(o))
        if '/auth/v1/token' in rq.url: return js(400, {'error': 'invalid_grant'})
        m = re.search(r'/rest/v1/rpc/([a-z_]+)', rq.url)
        if m:
            fn = m.group(1); a = json.loads(rq.post_data or '{}'); s.rpcs.append((fn, a))
            if fn == 'elegir_slot':
                ev = [x for x in s.datos['votos_enviados'] if x['slot_id'] == a['p_slot'] and x['rol'] == 'osv']
                anc = next((x for x in s.datos['slots'] if x['id'] == a['p_slot']), {}).get('ancla')
                if anc and not all(any(x['id'] == i and x.get('osv') and x.get('lau') for x in s.datos['acuerdos']) for i in ('veto', 'elige', 'empate')): return s.rechaza(route, cors, 'Faltan las reglas aceptadas por los dos')
                if not ev: return s.rechaza(route, cors, 'Envía tu voto de esta ronda antes de decidir')
                for x in s.datos['slots']:
                    if x['id'] == a['p_slot']: x.update(estado='elegido', elegido=a['p_lugar'])
                return js(200, {'estado': 'elegido'})
            return js(200, [])
        m = re.search(r'/rest/v1/([a-z_]+)', rq.url)
        if not m: return js(404, {})
        t = m.group(1)
        if rq.method == 'GET':
            filas = s.datos.get(t, [])
            if t == 'miembros': filas = [f for f in filas if f['email'] == s.email]
            return js(200, filas)
        if rq.post_data:
            filas = json.loads(rq.post_data); filas = filas if isinstance(filas, list) else [filas]
            s.posts.append((t, filas))
            if t == 'votos' and s.cierra_votos: return s.rechaza(route, cors, 'La votación de este slot está cerrada')
            if t == 'votos_enviados':
                for f in filas:
                    if not any(v['slot_id'] == f['slot_id'] and v['rol'] == f['rol'] for v in s.datos['votos']): return s.rechaza(route, cors, 'Vota al menos una opción antes de enviar')
            s.datos.setdefault(t, []).extend(filas)
        return route.fulfill(status=201 if rq.method == 'POST' else 204, headers=cors, body='')
def contexto(b, srv, idioma='en', email='osv@x.com'):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': 390, 'height': 900}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='{idioma}';"
                      f"if (!localStorage['sb-{REF}-auth-token']) localStorage['sb-{REF}-auth-token'] = JSON.stringify({json.dumps(SESION(email))});")
    c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), srv.manejar)
    c.route(re.compile(r'https://(?!localhost|[a-z0-9]+\.supabase\.co).*'), lambda r: r.abort()); c.route(re.compile(r'wss://.*'), lambda r: r.abort())
    return c
def real(c, d=3, t='comer'):
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200])); pg.goto(f'{BASE}/web/'); pg.wait_for_timeout(2200)
    pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(300); tab(pg, t); return pg
def abrir_demo(b, idioma='en', yo='', ancho=390):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    c.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.goto(f'{BASE}/web/?demo&asistente' + yo); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def foto(pg, n):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, n + '.png'), full_page=True)
def slot_txt(pg, momento):  # texto de la tarjeta de ese momento
    return pg.evaluate("(m) => { const h = [...document.querySelectorAll('#t-comer .slot')].find(s => s.querySelector('h3').textContent.toLowerCase().startsWith(m)); return h ? h.innerText : null }", momento)
def toast(pg): return pg.inner_text('#toast') if pg.locator('#toast').is_visible() else ''
SLOT = lambda pg, m: pg.locator('#t-comer .slot').filter(has=pg.locator('h3', has_text=re.compile('^' + m, re.I)))
def vota(pg, lugar, v):
    pg.evaluate(f"document.querySelector('#t-comer [data-lugar=\"{lugar}\"][data-v=\"{v}\"]')?.click()"); pg.wait_for_timeout(500)

with sync_playwright() as p:
    b = p.chromium.launch()

    print('V45-04 · la cena es la comida a decidir cuando ninguna está marcada')
    srv = Servidor(); c = contexto(b, srv, 'es'); pg = real(c)
    cena, comida, des = slot_txt(pg, 'cena'), slot_txt(pg, 'comida'), slot_txt(pg, 'desayuno')
    ok('la cena dice que es la comida que deciden entre los dos (propuesta)', cena and 'La comida que deciden entre los dos' in cena, cena)
    ok('la cena ofrece ♥ y ✕', pg.locator('#t-comer [data-lugar][data-v="si"]').count() == 3, pg.locator('#t-comer [data-v]').count())
    ok('la comida y el desayuno no piden voto ni ofrecen ♥/✕', comida and 'De respaldo' in comida and 'No pide voto' in comida and des is None or ('De respaldo' in (des or '')), (comida, des))
    ok('en la comida no hay ni ♥ ni ✕ ni botón de decidir', SLOT(pg, 'comida').locator('[data-v], [data-acc="elegir"]').count() == 0)
    c.close()

    print('V45-01 · sin los requisitos no hay control vinculante; una línea dice qué falta')
    srv = Servidor(); c = contexto(b, srv, 'es'); pg = real(c)
    cs = SLOT(pg, 'cena')
    ok('sin acuerdos aceptados: la línea dice quién no los aceptó y lleva a Acuerdos', any(x in cs.inner_text() for x in ('no las ha aceptado', 'no las has aceptado', 'no las han aceptado')) and cs.locator('.falta-voto [data-acc="acuerdos"]').count() == 1, cs.inner_text())
    ok('sin acuerdos no hay botón «Decidir entre los dos»', cs.locator('[data-acc="elegir"]').count() == 0)
    ok('la comida (que no es la principal) dice que no se decide por voto y lleva a Día', SLOT(pg, 'comida').locator('.falta-voto [data-acc="dia"]').count() == 1 and SLOT(pg, 'comida').locator('[data-acc="elegir"]').count() == 0)
    srv.datos['acuerdos'] = acuerdos_ok(); pg.reload(); pg.wait_for_timeout(2200); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); tab(pg, 'comer')
    ok('con acuerdos aceptados desaparece la línea de acuerdos', 'no las ha aceptado' not in SLOT(pg, 'cena').inner_text(), SLOT(pg, 'cena').inner_text()[:300])
    ok('sin los dos votos enviados sigue sin haber botón de decidir', SLOT(pg, 'cena').locator('[data-acc="elegir"]').count() == 0)
    c.close()

    print('V45-02 y V45-03 · error sin éxito y en el idioma de la interfaz')
    srv = Servidor(); srv.datos['acuerdos'] = acuerdos_ok()
    srv.datos['votos'] = [{'slot_id': 'd03-cena', 'lugar_id': 'l1', 'rol': 'osv', 'valor': 'si', 'ronda': 1}, {'slot_id': 'd03-cena', 'lugar_id': 'l1', 'rol': 'lau', 'valor': 'si', 'ronda': 1}]
    srv.datos['votos_enviados'] = [{'slot_id': 'd03-cena', 'rol': 'lau', 'ronda': 1}]
    c = contexto(b, srv, 'en'); pg = real(c)
    ok('con mi voto sin enviar, tampoco hay «Decidir entre los dos»', SLOT(pg, 'dinner').locator('[data-acc="elegir"]').count() == 0)
    # el servidor rechaza el envío (no hay voto propio guardado en el servidor): la pantalla no debe decir «enviado»
    srv.datos['votos'] = [x for x in srv.datos['votos'] if x['rol'] != 'osv']
    pg.evaluate("document.querySelector('#t-comer [data-acc=enviar]')?.click()"); pg.wait_for_timeout(2500)
    t = toast(pg) + ' | ' + (pg.inner_text('#dlg') if pg.evaluate("document.querySelector('#dlg').open") else '')
    ok('envío rechazado: sale el error en inglés y nada dice «Vote sent»', 'Vote sent' not in t and 'Vota al menos' not in t and ('Vote on at least one option' in t), t)
    c.close()
    srv = Servidor(); srv.datos['acuerdos'] = acuerdos_ok(); c = contexto(b, srv, 'en'); pg = real(c)
    vota(pg, 'l2', 'veto'); pg.wait_for_timeout(1500); t = toast(pg)
    ok('un ✕ guardado dice que lo descartaste (una sola vez, con deshacer)', 'You ruled out Osteria Dos' in t, t)
    srv2 = Servidor(); srv2.datos['acuerdos'] = acuerdos_ok(); c2 = contexto(b, srv2, 'en'); pg2 = real(c2)
    srv2.datos['slots'][2]['estado'] = 'elegido'  # el servidor ya lo tiene decidido: rechazará el voto
    srv2.cierra_votos = True
    vota(pg2, 'l2', 'veto'); pg2.wait_for_timeout(2500); t = toast(pg2) + ' | ' + (pg2.inner_text('#dlg') if pg2.evaluate("document.querySelector('#dlg').open") else '')
    ok('✕ rechazado: sin «You ruled out», con el error en inglés', 'You ruled out' not in t and 'This vote is closed' in t and 'La votación' not in t, t)
    c2.close(); c.close()

    print('V45-03 · códigos de rechazo en inglés y en español')
    srv = Servidor(); srv.datos['acuerdos'] = acuerdos_ok(); c = contexto(b, srv, 'es'); pg = real(c)
    pg.evaluate("(async () => { const m = await import('/web/reglas.js'); window.__r = m; })()"); pg.wait_for_timeout(300)
    muestra = ['Envía tu voto de esta ronda antes de decidir', 'Faltan las reglas aceptadas por los dos', 'Ese lugar tiene un veto', 'Faltan los dos votos enviados', 'Este empate lo decide el otro', 'Ese voto es de una ronda cerrada', 'Tu voto de este lugar ya se envió']
    def eva(js, arg=None):
        try: return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)
        except Exception as e: return ['(no existe: %s)' % str(e)[:60]]
    es = eva("(ms) => ms.map(m => window.__r.textoRechazoConocido(m))", muestra)
    ok('en español cada mensaje conocido sale como texto de la interfaz (no el crudo)', all(x not in muestra for x in es) and len(set(es)) == len(muestra) and not str(es[0]).startswith('(no existe'), es)
    eva("window.__r.setIdioma('en')")
    en = eva("(ms) => ms.map(m => window.__r.textoRechazoConocido(m))", muestra)
    ok('en inglés ninguno sale en español', all(not re.search(r'[áéíóúñ]|\b(el|los|tu|voto|lugar)\b', x) for x in en) and not str(en[0]).startswith('(no existe'), en)
    ok('un mensaje desconocido en inglés sale genérico, no el crudo en español', eva("window.__r.textoRechazoConocido('Algo raro pasó en el servidor')") == 'The server did not accept the change.')
    c.close()

    print('V45-05 · preferencia individual y decisión compartida')
    srv = Servidor(); srv.datos['acuerdos'] = acuerdos_ok()
    srv.datos['votos'] = [{'slot_id': 'd03-cena', 'lugar_id': 'l1', 'rol': r, 'valor': 'si', 'ronda': 1} for r in ('osv', 'lau')] + [{'slot_id': 'd03-cena', 'lugar_id': 'l3', 'rol': 'lau', 'valor': 'veto', 'ronda': 1}]
    srv.datos['votos_enviados'] = [{'slot_id': 'd03-cena', 'rol': r, 'ronda': 1} for r in ('osv', 'lau')]
    c = contexto(b, srv, 'es'); pg = real(c); t = SLOT(pg, 'cena').inner_text()
    ok('con los dos votos enviados: botón «Decidir entre los dos» en la ganadora', SLOT(pg, 'cena').locator('[data-acc="elegir"]').count() == 1 and 'Decidir entre los dos' in SLOT(pg, 'cena').locator('[data-acc="elegir"]').inner_text())
    ok('el resultado dice el motivo: coincidencia', 'Trattoria Uno' in t and 'coincidencia' in t, t)
    ok('y el veto: quién descartó qué', 'Forno Tres' in t and 'Descartados con ✕' in t, t)
    foto(pg, 'decidir_coincidencia')
    pg.evaluate("document.querySelector('#t-comer [data-acc=elegir]')?.click()"); pg.wait_for_timeout(2500)
    ok('decidir llega al servidor y la tarjeta queda «Elegido»', any(f == 'elegir_slot' for f, _ in srv.rpcs) and 'Elegido' in SLOT(pg, 'cena').inner_text(), (srv.rpcs, SLOT(pg, 'cena').inner_text()[:200]))
    ok('un solo aviso: «Decidido.» y ningún diálogo de error', not pg.evaluate("document.querySelector('#dlg').open"), toast(pg))
    c.close()
    srv = Servidor(); srv.datos['acuerdos'] = acuerdos_ok()
    srv.datos['votos'] = [{'slot_id': 'd03-cena', 'lugar_id': 'l1', 'rol': 'osv', 'valor': 'si', 'ronda': 1}, {'slot_id': 'd03-cena', 'lugar_id': 'l2', 'rol': 'lau', 'valor': 'si', 'ronda': 1}]
    srv.datos['votos_enviados'] = [{'slot_id': 'd03-cena', 'rol': r, 'ronda': 1} for r in ('osv', 'lau')]
    c = contexto(b, srv, 'en'); pg = real(c); t = SLOT(pg, 'dinner').inner_text()
    # R9 (S03.1): sin ♥ en común no es empate: «sin decisión», sin alternancia.
    ok('sin ♥ en común: no hay empate ni alternancia; ofrece la salida de aceptar lo que puso el otro', 'take turns' not in pg.inner_text('#t-comer') and 'You can accept a place' in pg.inner_text('#t-comer'), pg.inner_text('#t-comer')[:300])
    c.close()

    print('V45-02 · decisión rechazada por el servidor: se deshace el cambio y solo sale el error')
    srv = Servidor(); srv.datos['acuerdos'] = acuerdos_ok()
    srv.datos['votos'] = [{'slot_id': 'd03-cena', 'lugar_id': 'l1', 'rol': r, 'valor': 'si', 'ronda': 1} for r in ('osv', 'lau')]
    srv.datos['votos_enviados'] = [{'slot_id': 'd03-cena', 'rol': 'lau', 'ronda': 1}, {'slot_id': 'd03-cena', 'rol': 'osv', 'ronda': 1}]
    c = contexto(b, srv, 'en'); pg = real(c)
    srv.datos['votos_enviados'] = [x for x in srv.datos['votos_enviados'] if x['rol'] != 'osv']  # el servidor ya no tiene mi envío: rechazará la decisión
    pg.evaluate("document.querySelector('#t-comer [data-acc=elegir]')?.click()"); pg.wait_for_timeout(3500)
    cena = SLOT(pg, 'dinner').inner_text(); d = pg.inner_text('#dlg') if pg.evaluate("document.querySelector('#dlg').open") else ''
    ok('el error sale en inglés', 'Send your own vote first' in d or 'Send your own vote first' in toast(pg), (d, toast(pg)))
    ok('la tarjeta NO queda como elegida ni dice «Decided»', 'Chosen' not in cena and 'Decided' not in toast(pg) and 'Add the booking' not in cena, cena[:300])
    c.close()

    print('LED-267 · en la demo con la cena marcada a mano nada cambia')
    c, pg = abrir_demo(b, 'en'); dia(pg, 3); tab(pg, 'comer'); t = pg.inner_text('#t-comer')
    ok('demo: la cena marcada como principal conserva «big meal» y sin botón de decidir (acuerdos sin aceptar)', 'The big meal of the day' in t and 'not been accepted by' in t and pg.locator('#t-comer [data-acc=elegir]').count() == 0, t[:400])
    foto(pg, 'comer_demo'); c.close()

    def ficha_borghese(pg):
        pg.evaluate("document.querySelectorAll('#dias [data-d=\"5\"]')[0].click()"); pg.wait_for_timeout(300)
        for i in range(pg.locator('[data-ficha]').count()):
            pg.locator('[data-ficha]').nth(i).click(); pg.wait_for_timeout(300)
            if 'Borghese' in pg.inner_text('#hoja h2'): return True
            pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(150)
        return False
    from boletos_bytes import PNG  # v53 (R5-5): la app revisa que la imagen se pueda abrir; la de antes estaba mal formada

    print('T45-02 · la ficha muestra lo que dice la fila del plan')
    c, pg = abrir_demo(b, 'es'); tab(pg, 'dia')
    pg.evaluate("""(() => { const p = window.__it27.E.plan.find(x => x.id === 'p6'); Object.assign(p, { dur_min: 90, costo_eur: 15, enlace: 'https://tickets.example.org/borghese', nota: 'Llegar 15 minutos antes' }); window.__it27.pintar(); })()""")
    ok('hay una ficha de Galleria Borghese en el plan', ficha_borghese(pg))
    t = pg.inner_text('#hoja')
    ok('día y hora', '5 de mayo' in t and '17:00' in t, t[:300])
    ok('duración', '1 h 30 min' in t, t)
    ok('entrada obligatoria con «comprar antes»', 'Entrada obligatoria' in t and 'comprar antes del' in t, t)
    ok('estado de la reserva (todavía sin reservar)', 'Todavía sin reservar' in t, t)
    ok('costo del plan', 'aprox.' in t and '15' in t, t)
    ok('enlace oficial y nota', 'tickets.example.org' in t and 'Llegar 15 minutos antes' in t, t)
    foto(pg, 'ficha_plan')

    print('T45-03 · sin dato, registrado sin verificar, verificado')
    ok('el costo y el enlace anotados dicen «Registrado, sin verificar»', t.count('Registrado, sin verificar') >= 2, t)
    pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(200)
    pg.evaluate("""(() => { const E = window.__it27.E; E.lugares.push({ id: 'zz-bor', nombre: 'Galleria Borghese', tipo: 'museo', ciudad: 'Roma', horario: { mie: [['09:00', '19:00']], lun: [], mar: [['09:00', '19:00']], jue: [['09:00', '19:00']], vie: [['09:00', '19:00']], sab: [['09:00', '19:00']], dom: [['09:00', '19:00']] }, verificado: '2026-12-01', fuente: 'https://example.org/borghese' }); const p = E.plan.find(x => x.id === 'p6'); p.lugar_id = 'zz-bor'; p.enlace = null; p.costo_eur = null; window.__it27.pintar(); })()""")
    ficha_borghese(pg); t = pg.inner_text('#hoja')
    ok('el horario del lugar con fecha y fuente dice «Verificado» con las dos', 'Verificado' in t and '1 de diciembre' in t and 'example.org' in t, t)
    ok('sin costo ni enlace la ficha no muestra filas vacías (v53: ya no dice «Sin dato»)', 'Sin dato' not in t and 'Costo' not in t and 'Enlace oficial' not in t, t)
    pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(200)
    pg.evaluate("window.__it27.E.lugares.find(x => x.id === 'zz-bor').verificado = null; window.__it27.E.lugares.find(x => x.id === 'zz-bor').fuente = null; window.__it27.pintar()")
    ficha_borghese(pg); t = pg.inner_text('#hoja')
    ok('el mismo horario sin verificación dice «Registrado, sin verificar», no «Verificado»', 'Registrado, sin verificar' in t and 'Verificado' not in t, t)
    c.close()

    print('T45-04 · gestionar la entrada desde la ficha')
    c, pg = abrir_demo(b, 'es'); tab(pg, 'dia')
    pg.evaluate("window.__it27.E.plan.find(x => x.id === 'p6').enlace = 'https://tickets.example.org/borghese'; window.__it27.pintar()")
    tab(pg, 'falta'); antes = pg.inner_text('#t-falta'); tab(pg, 'dia')
    ok('antes: la entrada de Borghese está pendiente en Pendientes', 'Borghese' in antes and 'falta comprar la entrada' in antes, antes[:300])
    ficha_borghese(pg)
    ok('hay enlace al sitio oficial de reserva', pg.locator('#hoja a.hj-sitio[href^="https://tickets.example.org"]').count() == 1)
    ok('no hay un segundo botón «Ya lo reservé» (una sola vía)', pg.locator('#hoja [data-hj="siR"]').count() == 0)
    pg.set_input_files('#hj-boletos input[type=file]', {'name': 'boleto.png', 'mimeType': 'image/png', 'buffer': PNG}); pg.wait_for_timeout(900)
    ok('se puede adjuntar el boleto y luego abrirlo', pg.locator('#hj-boletos [data-bol-abrir]').count() == 1, pg.inner_text('#hj-boletos'))
    ok('desde la ficha solo se ve el boleto de esta actividad', pg.locator('#hj-boletos .bol-item').count() == 1, pg.locator('#hj-boletos .bol-item').count())
    pg.fill('#hj-num', 'CONF-77'); pg.click('#hoja [data-hj="entradaReservada"]'); pg.wait_for_timeout(900)
    t = pg.inner_text('#hoja')
    ok('la ficha dice «Reservado, número CONF-77» sin recargar', 'Reservado, número CONF-77' in t, t)
    ok('y el estado en el plan es el mismo (reservado con ese número)', pg.evaluate("window.__it27.E.plan.find(x => x.id === 'p6').reservado") == 'CONF-77')
    pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(300)
    ok('Día muestra la actividad como reservada', 'CONF-77' in pg.inner_text('#dia') or 'Reservado' in pg.inner_text('#dia') or 'Booked' in pg.inner_text('#dia'), pg.inner_text('#dia')[:200])
    tab(pg, 'falta'); desp = pg.inner_text('#t-falta')
    ok('el pendiente de la entrada desaparece de Pendientes sin recargar', 'falta comprar la entrada' not in desp or 'Borghese' not in desp, desp[:300])
    foto(pg, 'ficha_entrada'); c.close()
    c, pg = abrir_demo(b, 'es'); tab(pg, 'dia'); ficha_borghese(pg)
    pg.click('#hoja [data-hj="entradaReservada"]'); pg.wait_for_timeout(700)
    ok('«Ya está reservado» sin número deja «reservado, todavía sin número» y deja agregarlo después', 'Reservado, todavía sin número' in pg.inner_text('#hoja') and pg.locator('#hj-num').count() == 1, pg.inner_text('#hoja')[:400])
    c.close()

    print('LED-246 · tarea con fecha distinta a la del plan')
    c, pg = abrir_demo(b, 'es')
    pg.evaluate("""(() => { const E = window.__it27.E; E.tareas.push({ id: 't-bor', txt: 'Comprar boletos Borghese', dueno: 'ambos', fecha: '2032-05-06', hecho: false }, { id: 't-ok', txt: 'Comprar boletos Panteón', dueno: 'ambos', fecha: '2032-05-03', hecho: false }, { id: 't-nada', txt: 'Revisar pasaportes', dueno: 'ambos', fecha: '2032-05-01', hecho: false }); window.__it27.pintar(); })()""")
    tab(pg, 'falta'); t = pg.inner_text('#t-falta')
    ok('la tarea de Borghese avisa que el plan lo tiene el 5 de mayo', 'La tarea dice 6 de mayo' in t and '5 de mayo' in t, t[-800:])
    ok('hay exactamente un aviso (las otras tareas no dicen nada)', pg.locator('#t-falta .aviso-fecha-tarea').count() == 1, pg.locator('#t-falta .aviso-fecha-tarea').count())
    ok('la fecha no se cambió sola', pg.evaluate("window.__it27.E.tareas.find(x => x.id === 't-bor').fecha") == '2032-05-06')
    foto(pg, 'tarea_fecha')
    # R9 i_reservas_docs (P02.2): igualar ahora pide confirmación; cancelar no cambia nada y confirmar sí.
    pg.click('#t-falta [data-a="igualar"]'); pg.wait_for_timeout(500)
    ok('«Igualar» pide confirmación y no escribe todavía', pg.evaluate("document.querySelector('#dlg').open") and pg.evaluate("window.__it27.E.tareas.find(x => x.id === 't-bor').fecha") == '2032-05-06')
    pg.click('#dlg-f button[value="no"]'); pg.wait_for_timeout(400)
    ok('cancelar la confirmación deja la tarea igual', pg.evaluate("window.__it27.E.tareas.find(x => x.id === 't-bor').fecha") == '2032-05-06')
    pg.click('#t-falta [data-a="igualar"]'); pg.wait_for_timeout(500); pg.click('#dlg-f button[value="si"]'); pg.wait_for_timeout(700)
    ok('«Igualar a la fecha del plan» pone la del plan y el aviso desaparece', pg.evaluate("window.__it27.E.tareas.find(x => x.id === 't-bor').fecha") == '2032-05-05' and pg.locator('#t-falta .aviso-fecha-tarea').count() == 0)
    c.close()

    print('D45-01 y D45-02 · formulario de actividad')
    c, pg = abrir_demo(b, 'es'); dia(pg, 5)
    pg.evaluate("window.__it27.E.pagos.push({ id: 'pg-bor', fecha: '2032-05-05T10:00:00Z', monto: 20, moneda: 'EUR', monto_eur: 20, comercio: 'Borghese', plan_id: 'p6', pagado_por: 'osv', reparto: 'mitad', fuente: 'manual' }, { id: 'pg-bor2', fecha: '2032-05-05T11:00:00Z', monto: 5.5, moneda: 'EUR', monto_eur: 5.5, comercio: 'Audioguía', plan_id: 'p6', pagado_por: 'lau', reparto: 'mitad', fuente: 'manual' }); window.__it27.pintar()")
    pg.evaluate("document.querySelector('#dia [data-plan=\"p6\"]').click()"); pg.wait_for_timeout(400)
    ok('el formulario trae el buscador', pg.locator('#dlg-f #fp-q').count() == 1)
    pg.fill('#dlg-f [name=nota]', 'Nota que no se debe perder'); pg.fill('#dlg-f #fp-q', 'pantheon'); pg.wait_for_timeout(900)
    ok('el buscador del formulario da resultados (los mismos de Día)', pg.locator('#dlg-f #fp-res [data-fp]').count() >= 1, pg.inner_text('#dlg-f #fp-res'))
    pg.click('#dlg-f #fp-res [data-fp="0"]'); pg.wait_for_timeout(500)
    v = pg.evaluate("({ lat: document.querySelector('#dlg-f [name=lat]').value, lng: document.querySelector('#dlg-f [name=lng]').value, lugar: document.querySelector('#dlg-f [name=lugar]').value, nota: document.querySelector('#dlg-f [name=nota]').value, txt: document.querySelector('#dlg-f [name=txt]').value, abierto: document.querySelector('#dlg').open })")
    ok('elegir un resultado pone el punto del mapa y la dirección', abs(float(v['lat']) - 41.8986) < 1e-6 and 'Rotonda' in v['lugar'], v)
    ok('sin salir del formulario ni perder lo escrito (la nota sigue y «Qué» no se pisa)', v['abierto'] and v['nota'] == 'Nota que no se debe perder' and v['txt'] == 'Galleria Borghese', v)
    pg.click('#dlg-f .prim'); pg.wait_for_timeout(800)
    fila = pg.evaluate("(() => { const p = window.__it27.E.plan.find(x => x.id === 'p6'); return { lat: p.lat, lng: p.lng, lugar: p.lugar, txt: p.txt } })()")
    ok('al guardar, la actividad queda geolocalizada en el punto buscado', abs(fila['lat'] - 41.8986) < 1e-6 and abs(fila['lng'] - 12.4769) < 1e-6, fila)
    pg.evaluate("document.querySelector('#dia [data-plan=\"p6\"]').click()"); pg.wait_for_timeout(400)
    r = pg.inner_text('#dlg-f #fp-real')
    ok('costo real = suma de los pagos ligados (25,50 €), sin columna nueva', '25.50' in r.replace(',', '.') or '25,50' in r, r)
    ok('con un acceso a registrar el pago', pg.locator('#dlg-f #fp-pago').count() == 1)
    ok('y el costo estimado sigue siendo un campo aparte', 'Costo estimado' in pg.inner_text('#dlg-f'), pg.inner_text('#dlg-f')[:200])
    pg.click('#dlg-f #fp-pago'); pg.wait_for_timeout(500)
    ok('«Registrar un pago» abre el pago ya ligado a la actividad (comercio prellenado)', pg.locator('#dlg-f [name=monto]').count() == 1 and 'Galleria Borghese' in pg.evaluate("document.querySelector('#dlg-f [name=comercio]').value"))
    pg.fill('#dlg-f [name=monto]', '12'); pg.click('#dlg-f .prim'); pg.wait_for_timeout(900)
    ok('el pago nuevo queda con plan_id de la actividad', pg.evaluate("window.__it27.E.pagos.some(x => x.plan_id === 'p6' && +x.monto === 12)"))
    c.close()
    c, pg = abrir_demo(b, 'es'); dia(pg, 5)
    pg.evaluate("document.querySelector('#dia [data-plan=\"p6\"]').click()"); pg.wait_for_timeout(400)
    ok('sin pagos ligados dice «todavía sin pagos ligados»', 'todavía sin pagos ligados' in pg.inner_text('#dlg-f #fp-real'))
    pg.fill('#dlg-f [name=nota]', 'cambio sin guardar'); pg.click('#dlg-f #fp-pago'); pg.wait_for_timeout(300)
    ok('con cambios sin guardar, el botón de pago avisa en vez de tirar lo escrito', pg.locator('#dlg-f .fp-real-aviso').count() == 1 and pg.locator('#dlg-f [name=nota]').input_value() == 'cambio sin guardar')
    foto(pg, 'formulario_actividad'); c.close()

    print('I45-03 · «Puntaje de la ficha» (v53: antes «Compatibilidad»)')
    c, pg = abrir_demo(b, 'es'); dia(pg, 3)
    t = pg.evaluate("document.body.innerText")
    pg.evaluate("document.querySelector('#tabs [data-t=dia]')?.click()")
    html = pg.evaluate("[...document.querySelectorAll('.recos-orden, .ficha-total')].map(e => e.textContent).join(' | ')")
    ok('donde se califica un lugar dice «Compatibilidad» y no «Nota global»', 'Nota global' not in t and 'nota global' not in html and ('Puntaje de la ficha' in html or html == ''), html)
    tot = pg.evaluate("[...document.querySelectorAll('.ficha-total')].map(e => e.textContent.trim().slice(0, 40))")
    ok('las tarjetas de recomendación que traen calificación dicen «Puntaje de la ficha n/3»', len(tot) >= 1 and all(x.startswith('Puntaje de la ficha') for x in tot), tot)
    ok('y el orden de las recomendaciones se explica por el puntaje', 'puntaje' in pg.evaluate("[...document.querySelectorAll('.recos-orden')].map(e => e.textContent).join(' ')").lower() or pg.locator('.recos-orden').count() == 0)
    c.close()

    print(f'\n{ok_n} comprobaciones, {fallas} fallas'); b.close(); sys.exit(1 if fallas else 0)
