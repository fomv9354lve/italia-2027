# Ola 1 · paquete 6 (integridad y seguridad), en la demo: choque de ediciones (LED-004), pintado seguro (LED-022/023),
# aviso sin conexión (LED-070), cierre durante un guardado (LED-017), compartir (LED-116), foto (LED-191).
# Correr SOLO: BASE=http://localhost:8776 python3 scripts/prueba_ola1_integridad.py   (FOTOS=carpeta para capturas)
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8776'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, ancho=390, alto=844, yo='osv', idioma='en', extra=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', device_scale_factor=2)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else '') + extra); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def toca(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
FILA = "id => JSON.parse(JSON.stringify(window.__it27.E.plan.find(p => p.id === id)))"
# El otro viajero (Mia) cambia la fila «en el servidor» (en la demo, la memoria de la pestaña) con su propio sello `editado`.
# En la demo la memoria de la pestaña hace de servidor: Mia parte de la fila como estaba ANTES de la edición de Teo (como en el servidor real).
OTRO = "([antes, cambios]) => window.__it27.cambio({ table: 'plan', eventType: 'UPDATE', new: { ...antes, ...cambios, editado: new Date(Date.now() + 1000).toISOString(), editado_por: 'lau' } })"
SELLAR = "id => { const p = window.__it27.E.plan.find(x => x.id === id); window.__it27.cambio({ table: 'plan', eventType: 'UPDATE', new: { ...p, editado: '2032-05-01T10:00:00.000001+00:00', editado_por: 'osv' } }); }"
def editar_hora(pg, pid, hora):
    global ANTES; ANTES = pg.evaluate(FILA, pid)
    pg.evaluate(f"document.querySelector('[data-plan=\"{pid}\"]').click()"); pg.wait_for_timeout(300)
    pg.fill('#dlg-f input[name=h]', hora); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(500)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---------------- LED-004 ----------------
    print('LED-004 · edición simultánea: nada se pisa en silencio')
    c, pg, errs = abrir(b); dia(pg, 3)
    pid = 'p5'; pg.evaluate(SELLAR, pid); h0 = pg.evaluate(FILA, pid)
    c.set_offline(True); pg.wait_for_timeout(200)
    editar_hora(pg, pid, '15:20')
    cola = pg.evaluate("window.__it27.outbox().lista().then(xs => xs.map(e => ({ modo: e.modo, base: e.base, fila: e.fila })))")
    ok('sin señal, la cola guarda el `editado` leído al editar', bool(cola) and cola[-1]['base'] and cola[-1]['base']['editado'] == h0['editado'], cola)
    pg.evaluate(OTRO, [ANTES, {'lugar': 'Piazza Ficticia', 'dur_min': 120}])
    c.set_offline(False); pg.wait_for_timeout(2500)
    f = pg.evaluate(FILA, pid)
    ok('MU-01 caso Fable: la hora de Teo y el lugar y minutos de Mia sobreviven', f['h'] == '15:20' and f['lugar'] == 'Piazza Ficticia' and f['dur_min'] == 120, f)
    ok('el aviso dice que se conservaron los cambios de los dos', 'both changes are kept' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    ok('sin diálogo cuando no hay choque real', not pg.evaluate("document.querySelector('#dlg').open"))
    # choque real en el mismo campo
    c.set_offline(True); pg.wait_for_timeout(200)
    editar_hora(pg, pid, '16:10')
    pg.evaluate(OTRO, [ANTES, {'h': '18:00'}])
    c.set_offline(False); pg.wait_for_timeout(2500)
    abierto = pg.evaluate("document.querySelector('#dlg').open"); txt = pg.inner_text('#dlg') if abierto else ''
    ok('MU-01 choque: se abre el aviso «Mia also changed this» con las dos horas', abierto and 'also changed this' in txt and '16:10' in txt and '18:00' in txt, txt)
    ok('mientras se decide, nada pisó la hora de Mia', pg.evaluate(FILA, pid)['h'] == '18:00')
    ok('el aviso tiene role=alert y opciones de al menos 44 px', pg.evaluate("(() => { const r = [...document.querySelectorAll('#dlg .ola1-op')].map(e => e.getBoundingClientRect().height); return !!document.querySelector('#dlg [role=alert]') && r.length === 2 && r.every(h => h >= 44); })()"))
    foto(pg, 'i004_choque')
    pg.evaluate("document.querySelector('#dlg button[value=no]').click()"); pg.wait_for_timeout(500)
    ok('«Cancelar» no decide por la persona: queda pendiente y lo dice', 'waiting for your decision' in pg.inner_text('#toast') and pg.evaluate(FILA, pid)['h'] == '18:00', pg.inner_text('#toast'))
    ok('el contador «Pending» sigue a la vista', pg.evaluate("!document.querySelector('#pendientes').hidden"))
    pg.evaluate("document.querySelector('#pendientes').click()"); pg.wait_for_timeout(1200)
    ok('tocar «Pending» vuelve a abrir la decisión', pg.evaluate("document.querySelector('#dlg').open") and 'also changed this' in pg.inner_text('#dlg'))
    pg.evaluate("document.querySelector('#dlg input[value=mio]').click()"); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(1500)
    ok('elegir «Mine» guarda 16:10 y vacía la cola', pg.evaluate(FILA, pid)['h'] == '16:10' and pg.evaluate("window.__it27.outbox().pendientes()") == 0, pg.evaluate(FILA, pid))
    # MU-02: el otro lo quitó
    c.set_offline(True); pg.wait_for_timeout(200)
    editar_hora(pg, pid, '17:45')
    pg.evaluate(OTRO, [ANTES, {'borrado': '2032-05-03T11:00:00.000Z'}])
    c.set_offline(False); pg.wait_for_timeout(2500)
    txt = pg.inner_text('#dlg') if pg.evaluate("document.querySelector('#dlg').open") else ''
    ok('MU-02: editar lo que Mia quitó avisa «Mia removed this» y enseña el cambio', 'removed this' in txt and '17:45' in txt, txt)
    ok('mientras se decide, sigue quitado y sin mi hora', pg.evaluate(FILA, pid)['borrado'] and pg.evaluate(FILA, pid)['h'] != '17:45')
    foto(pg, 'i004_quitado')
    pg.evaluate("document.querySelector('#dlg input[value=restaurar]').click()"); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(1500)
    f = pg.evaluate(FILA, pid)
    ok('«Restore it with my changes» lo devuelve con la hora nueva', f['borrado'] is None and f['h'] == '17:45', f)
    c.set_offline(True); pg.wait_for_timeout(200)
    editar_hora(pg, pid, '09:05')
    pg.evaluate(OTRO, [ANTES, {'borrado': '2032-05-03T12:00:00.000Z'}])
    c.set_offline(False); pg.wait_for_timeout(2500)
    pg.evaluate("document.querySelector('#dlg input[value=dejar]').click()"); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(1200)
    f = pg.evaluate(FILA, pid)
    ok('«Leave it removed» lo deja quitado y descarta lo mío', f['borrado'] and f['h'] == '17:45' and pg.evaluate("window.__it27.outbox().pendientes()") == 0, f)
    ok('sin errores de página', not errs, errs); c.close()

    # ---------------- F01 / LED-070 ----------------
    print('F01 / LED-070 · el aviso de una escritura dice su estado real')
    c, pg, errs = abrir(b); dia(pg, 3)
    c.set_offline(True); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('[data-plan=\"p5\"]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#dlg-f [value=borrar]').click()"); pg.wait_for_timeout(900)
    t = pg.inner_text('#toast')
    ok('sin señal, «Removed from the plan…» añade «Pending: it will be sent when you have signal.»', 'Removed from the plan' in t and 'Pending: it will be sent' in t, t)
    ok('y conserva «Undo» (deshacer en cola sí sirve)', 'Undo' in t, t)
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=actividad]').click()"); pg.wait_for_timeout(400); toca(pg, '#d-quitados [data-rest]'); pg.wait_for_timeout(900); t = pg.inner_text('#toast')
    ok('«Restore» sin señal no dice solo «Restored.»: dice que está pendiente', 'Pending' in t, t)
    tab(pg, 'dia'); dia(pg, 3)
    estado = pg.evaluate("window.__it27.outbox().lista().then(xs => xs.length)")
    ok('lo pendiente queda en la cola (2 cambios)', estado >= 2, estado)
    c.set_offline(False); pg.wait_for_timeout(2500)
    pg.evaluate("document.querySelector('[data-plan=\"p5\"]')?.click()"); pg.wait_for_timeout(300)
    if pg.evaluate("document.querySelector('#dlg').open"):
        pg.evaluate("document.querySelector('#dlg-f [value=borrar]').click()"); pg.wait_for_timeout(900); t = pg.inner_text('#toast')
        ok('con señal el aviso queda como estaba (confirmado, sin «Pending»)', 'Removed from the plan' in t and 'Pending' not in t, t)
    else: ok('con señal el punto restaurado vuelve al día', False, 'no se encontró p5')
    ok('sin errores de página', not errs, errs); c.close()

    # ---------------- LED-022 / LED-023 ----------------
    print('LED-022/023 · pintado seguro: cargas en cada entrada')
    c, pg, errs = abrir(b); dia(pg, 3)
    pg.evaluate(r"""() => { const X = '"><img src=x onerror="window.__xss=(window.__xss||0)+1"><svg onload="window.__xss=9"><script>window.__xss=7</script>';
      const URLS = ['javascript:window.__xss=2//', 'data:text/html,<script>parent.__xss=3</script>', ' JaVaScRiPt:window.__xss=4', 'vbscript:x'];
      const TXT = ['txt', 'txt_en', 'lugar', 'nota', 'alerta', 'reservado', 'nombre', 'direccion', 'confirmacion', 'comercio', 'de', 'a', 'de_en', 'a_en', 'medio', 'medio_en', 'texto', 'texto_en', 'motivo', 'recorte', 'etiqueta', 'por_que', 'compra_nota', 'cierra_txt', 'foto_autor', 'horario', 'veredicto', 'valor', 'fragmento'];
      const URL = ['boleto', 'web', 'fuente', 'url', 'fuente_url', 'foto_pagina', 'reserva', 'canal', 'compra_oficial'];
      const E = window.__it27.E; let k = 0;
      for (const [t, xs] of Object.entries(E)) if (Array.isArray(xs)) for (const r of xs) {
        for (const c of TXT) if (typeof r[c] === 'string') r[c] = r[c].slice(0, 12) + X;
        for (const c of URL) if (c in r) r[c] = URLS[k++ % URLS.length];
        if (t === 'traslados' || t === 'plan') { r.boleto = URLS[k++ % URLS.length]; r.nota = 'nota' + X; }
        if (t === 'hoteles') { r.confirmacion = 'C' + X; r.nota = 'n' + X; }
      }
      E.miembros.forEach(m => m.nombre = m.nombre); window.__it27.pintar(); }""")
    pg.wait_for_timeout(600)
    for d in range(3, 9): dia(pg, d)
    for t in ['dia', 'falta', 'comer', 'gastos', 'mas']:
        tab(pg, t); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
    tab(pg, 'dia'); dia(pg, 3)
    pg.evaluate("document.querySelector('[data-plan]')?.click()"); pg.wait_for_timeout(400); pg.keyboard.press('Escape')
    caja = pg.locator('#t-dia input[type=search], #t-dia input[placeholder]').first
    try: caja.fill('<img src=x onerror="window.__xss=5">'); pg.wait_for_timeout(800)
    except Exception as x: print('    (sin caja de búsqueda visible:', str(x)[:80], ')')
    malos = pg.evaluate("[...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:|tel:|geo:|#|\\/|\\.|\\?)/i.test(h.trim()) && /^[a-z][a-z0-9+.-]*:/i.test(h.replace(/[\\u0000-\\u0020]/g, '')))")
    ok('ninguna carga se ejecutó (img onerror, svg onload, script)', pg.evaluate("window.__xss") is None, pg.evaluate("window.__xss"))
    ok('ningún enlace con javascript:, data: ni vbscript: queda en la página', not malos, malos)
    sinrel = pg.evaluate("[...document.querySelectorAll('a[target=_blank]')].filter(a => !/noopener/.test(a.rel) || !/noreferrer/.test(a.rel)).map(a => a.outerHTML.slice(0, 120))")
    ok('todo enlace que abre otra pestaña lleva rel="noopener noreferrer"', not sinrel, sinrel)
    bloq = pg.evaluate("(() => { const a = document.createElement('a'); a.href = 'javascript:window.__xss=6'; a.textContent = 'x'; document.body.append(a); a.click(); return [a.hasAttribute('href'), window.__xss]; })()")
    ok('un enlace peligroso añadido después pierde su href y no corre al tocarlo', bloq == [False, None], bloq)
    ok('el texto con < y > se ve como texto (escapado), no como etiquetas', pg.evaluate("document.body.innerText.includes('<img src=x')") or pg.evaluate("document.body.innerHTML.includes('&lt;img src=x')"))
    ok('sin errores de página', not errs, errs); c.close()

    # ---------------- LED-017 / O04 ----------------
    print('LED-017 · cerrar la app con un guardado en cola y abrirla otra vez (código nuevo leyendo la cola vieja)')
    c, pg, errs = abrir(b); dia(pg, 3); n0 = pg.evaluate("window.__it27.E.plan.length")
    c.set_offline(True); pg.wait_for_timeout(200); editar_hora(pg, 'p5', '13:13')
    ok('la edición quedó en la cola (IndexedDB) antes de cerrar', pg.evaluate("window.__it27.outbox().pendientes()") == 1)
    pg.close(); c.set_offline(False)
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:160])); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(2500)
    f = pg.evaluate(FILA, 'p5')
    ok('al reabrir, el cambio sigue ahí y sale solo (cola vacía)', f['h'] == '13:13' and pg.evaluate("window.__it27.outbox().pendientes()") == 0, f)
    ok('sin duplicados: el plan tiene las mismas filas', pg.evaluate("window.__it27.E.plan.length") == n0)
    ok('sin errores de página', not errs, errs); c.close()

    # ---------------- LED-116 / LED-191 ----------------
    print('LED-116 · compartir · LED-191 · foto del ticket')
    c, pg, errs = abrir(b)
    man = pg.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
    ok('el manifiesto ya no ofrece «Compartir → Insieme» (no había quién lo atendiera)', 'share_target' not in man, list(man))
    pg.set_input_files('#foto', files=[{'name': 'notas.txt', 'mimeType': 'text/plain', 'buffer': b'hola'}]); pg.wait_for_timeout(400)
    ok('un archivo que no es foto se rechaza con aviso claro', "isn't a photo" in pg.inner_text('#toast') and not pg.evaluate("document.querySelector('#dlg').open"), pg.inner_text('#toast'))
    pg.set_input_files('#foto', files=[{'name': 'enorme.jpg', 'mimeType': 'image/jpeg', 'buffer': b'0' * 26_000_000}]); pg.wait_for_timeout(600)
    ok('una foto de más de 25 MB se rechaza con aviso claro', 'too large' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    pg.set_input_files('#foto', files=[{'name': 'ticket.jpg', 'mimeType': 'image/jpeg', 'buffer': b'\xff\xd8\xff' + b'0' * 1000}]); pg.wait_for_timeout(600)
    ok('una foto normal sigue su camino (en la demo abre el gasto a mano)', pg.evaluate("document.querySelector('#dlg').open"))
    ok('sin errores de página', not errs, errs); c.close()

    # ---------------- LED-020 ----------------
    print('LED-020 · la CSP propuesta, APLICADA (no solo informe), no rompe la demo')
    hdr = open(os.path.join(os.path.dirname(__file__), 'despliegue', '_headers'), encoding='utf-8').read()
    csp = re.search(r'Content-Security-Policy-Report-Only: (.+)', hdr).group(1)
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); viol = []; errs = []
    pg.on('console', lambda m: viol.append(m.text[:160]) if 'Content Security Policy' in m.text else None); pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    def con_csp(r):
        res = r.fetch(); r.fulfill(response=res, headers={**res.headers, 'content-security-policy': csp + "; frame-ancestors 'none'"})
    pg.route(re.compile(r'.*/web/(\?.*)?$'), con_csp)
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1500)
    for t in ['dia', 'falta', 'comer', 'gastos', 'mas']: tab(pg, t)
    otras = [v for v in viol if 'inline event handler' not in v]
    ok('con la CSP aplicada la app arranca, recorre las 5 pestañas y no hay violaciones de origen (Supabase, mapa, clima, fotos)', not otras and not errs, (otras[:3], errs[:2]))
    # Pendiente conocido (fuera de esta zona): recos.js:151 onerror= y hoteles_eval_ui.js:101 onsubmit= en línea; hay que pasarlos a addEventListener antes de aplicar la CSP.
    print(f'    (aviso: {len(viol) - len(otras)} manejadores en línea bloqueados: recos.js onerror y hoteles_eval_ui.js onsubmit; por eso la CSP va en modo informe)')
    c.close()

    print(f'\n{ok_n} de {ok_n + fallas} pruebas pasaron'); b.close()
sys.exit(1 if fallas else 0)
